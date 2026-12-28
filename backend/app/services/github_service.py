"""Public GitHub repository analysis using the GitHub REST API.

Only public data is read. A successful analysis never proves repository authorship.
"""

from __future__ import annotations

import base64
import re
from typing import Any
from urllib.parse import urlparse

import httpx

from app.core.config import settings
from app.services.skills_engine import canonicalize_skill, extract_skills

ANALYSIS_NOTE = (
    "Public repository metadata, languages, README and root file names were analysed with the GitHub REST API. "
    "This analysis describes the repository contents. It does not confirm authorship, ownership or the candidate's role."
)

LANGUAGE_SKILL_MAP = {
    "jupyter notebook": "Python",
    "shell": "Bash",
    "dockerfile": "Docker",
    "vue": "Vue.js",
    "scss": "CSS",
    "sass": "CSS",
    "html": "HTML",
    "css": "CSS",
    "typescript": "TypeScript",
    "javascript": "JavaScript",
    "python": "Python",
    "java": "Java",
    "c++": "C++",
    "c#": "C#",
    "go": "Go",
    "rust": "Rust",
    "kotlin": "Kotlin",
    "swift": "Swift",
    "php": "PHP",
    "ruby": "Ruby",
    "dart": "Dart",
    "scala": "Scala",
    "r": "R",
    "sql": "SQL",
}


class GitHubError(Exception):
    def __init__(self, detail: str, status_code: int = 400):
        super().__init__(detail)
        self.detail = detail
        self.status_code = status_code


def parse_repo_url(repo_url: str) -> tuple[str, str]:
    raw = (repo_url or "").strip()
    if not raw:
        raise GitHubError("Repository URL is required.", 422)
    if "://" not in raw:
        raw = "https://" + raw
    parsed = urlparse(raw)
    if parsed.scheme not in {"http", "https"}:
        raise GitHubError("Repository URL must use http or https.", 422)
    host = (parsed.hostname or "").lower()
    if host not in {"github.com", "www.github.com"}:
        raise GitHubError("Only public github.com repository URLs are supported.", 422)
    parts = [part for part in parsed.path.split("/") if part]
    if len(parts) < 2:
        raise GitHubError("Repository URL must include an owner and a repository name.", 422)
    owner, repo = parts[0], parts[1]
    if repo.endswith(".git"):
        repo = repo[:-4]
    pattern = re.compile(r"^[A-Za-z0-9_.-]+$")
    if not pattern.match(owner) or not pattern.match(repo) or owner in {".", ".."} or repo in {".", ".."}:
        raise GitHubError("Repository URL contains an invalid owner or repository name.", 422)
    return owner, repo


def _headers(accept: str | None = None) -> dict[str, str]:
    headers = {
        "Accept": accept or "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "SkillProof-AI-Local",
    }
    if settings.github_token:
        headers["Authorization"] = f"Bearer {settings.github_token}"
    return headers


def _error_for_status(response: httpx.Response, owner: str, repo: str) -> GitHubError:
    status = response.status_code
    if status == 404:
        return GitHubError(
            f"Repository '{owner}/{repo}' was not found or is private. Only public repositories can be analysed.",
            404,
        )
    if status in {403, 429}:
        remaining = response.headers.get("x-ratelimit-remaining")
        if remaining == "0" or status == 429:
            reset = response.headers.get("x-ratelimit-reset", "")
            return GitHubError(
                "GitHub API rate limit reached. Try again later or set GITHUB_TOKEN in backend/.env for a higher limit."
                + (f" Rate limit resets at Unix time {reset}." if reset else ""),
                429,
            )
        return GitHubError("GitHub denied the request. The repository may be unavailable.", 403)
    if status == 451:
        return GitHubError("Repository is unavailable for legal reasons.", 451)
    return GitHubError(f"GitHub API returned an unexpected status ({status}).", 502)


def _language_skills(languages: dict[str, Any]) -> list[str]:
    skills: list[str] = []
    for language in languages:
        mapped = LANGUAGE_SKILL_MAP.get(language.lower())
        if mapped is None:
            mapped, _ = canonicalize_skill(language)
        if mapped and mapped not in skills and mapped != "Other":
            skills.append(mapped)
    return skills


def analyze_repository(repo_url: str) -> dict[str, Any]:
    owner, repo = parse_repo_url(repo_url)
    base = f"https://api.github.com/repos/{owner}/{repo}"
    try:
        with httpx.Client(timeout=12.0, follow_redirects=True) as client:
            repo_response = client.get(base, headers=_headers())
            if repo_response.status_code != 200:
                raise _error_for_status(repo_response, owner, repo)
            metadata = repo_response.json()

            if metadata.get("private"):
                raise GitHubError(
                    f"Repository '{owner}/{repo}' is private. Only public repositories can be analysed.", 422
                )
            if metadata.get("size", 0) == 0:
                raise GitHubError(
                    f"Repository '{owner}/{repo}' is empty. Add code and a README, then analyse it again.", 422
                )

            languages: dict[str, Any] = {}
            lang_response = client.get(f"{base}/languages", headers=_headers())
            if lang_response.status_code == 200:
                languages = lang_response.json() or {}
            elif lang_response.status_code in {403, 429}:
                raise _error_for_status(lang_response, owner, repo)

            readme_text = ""
            readme_response = client.get(
                f"{base}/readme", headers=_headers("application/vnd.github.raw+json")
            )
            if readme_response.status_code == 200:
                if "application/json" in readme_response.headers.get("content-type", ""):
                    payload = readme_response.json()
                    if payload.get("encoding") == "base64" and payload.get("content"):
                        try:
                            readme_text = base64.b64decode(payload["content"]).decode("utf-8", errors="replace")
                        except Exception:
                            readme_text = ""
                else:
                    readme_text = readme_response.text or ""
            elif readme_response.status_code in {403, 429}:
                raise _error_for_status(readme_response, owner, repo)
            # 404 means the repository has no README; analysis continues without it.

            structure: list[str] = []
            contents_response = client.get(f"{base}/contents", headers=_headers())
            if contents_response.status_code == 200:
                items = contents_response.json()
                if isinstance(items, list):
                    for item in items[:40]:
                        if isinstance(item, dict) and item.get("name"):
                            suffix = "/" if item.get("type") == "dir" else ""
                            structure.append(f"{item['name']}{suffix}")
            elif contents_response.status_code in {403, 429}:
                raise _error_for_status(contents_response, owner, repo)
    except GitHubError:
        raise
    except httpx.TimeoutException:
        raise GitHubError("GitHub request timed out. Check your internet connection and try again.", 504) from None
    except httpx.RequestError:
        raise GitHubError(
            "Could not reach GitHub. Check your internet connection and try again.", 503
        ) from None
    except ValueError:
        raise GitHubError("GitHub returned an unreadable response. Try again later.", 502) from None

    description = (metadata.get("description") or "").strip()
    default_branch = metadata.get("default_branch") or ""
    stars = int(metadata.get("stargazers_count") or 0)
    forks = int(metadata.get("forks_count") or 0)
    html_url = metadata.get("html_url") or f"https://github.com/{owner}/{repo}"
    readme_excerpt = readme_text[:5000]

    language_skills = _language_skills(languages)
    text = "\n".join([description, readme_excerpt, " ".join(structure)])
    detected = [item["name"] for item in extract_skills(text)]
    inferred: list[str] = []
    for skill in [*language_skills, *detected]:
        if skill not in inferred:
            inferred.append(skill)

    technologies: list[str] = list(languages.keys())
    for name in detected:
        if name not in technologies and name not in language_skills:
            technologies.append(name)

    note = ANALYSIS_NOTE
    if not languages:
        note += " GitHub reports no programming languages for this repository; skills come from metadata, README and file names only."
    if not readme_excerpt:
        note += " No README was found, so README text is not part of this analysis."

    return {
        "repo_url": f"https://github.com/{owner}/{repo}",
        "owner": owner,
        "repo_name": repo,
        "description": description,
        "languages": languages,
        "stars": stars,
        "forks": forks,
        "default_branch": default_branch,
        "html_url": html_url,
        "readme_excerpt": readme_excerpt,
        "structure": structure,
        "technologies": technologies,
        "inferred_skills": inferred,
        "analysis_note": note,
    }
