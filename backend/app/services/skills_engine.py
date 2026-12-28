"""Deterministic skill extraction. No external AI or API keys are required.

Skills are only extracted when a known skill name or alias appears in supplied text.
The engine never invents skills from unrelated words.
"""

from __future__ import annotations

import re
from typing import Any

# (canonical name, category, aliases)
_T = [
    ("Python", "Programming Languages", ["python", "python3"]),
    ("JavaScript", "Programming Languages", ["javascript", "js", "es6", "ecmascript"]),
    ("TypeScript", "Programming Languages", ["typescript", "ts"]),
    ("Java", "Programming Languages", ["java"]),
    ("C++", "Programming Languages", ["c++", "cpp"]),
    ("C#", "Programming Languages", ["c#", "csharp"]),
    ("Go", "Programming Languages", ["golang", "go language"]),
    ("Rust", "Programming Languages", ["rust", "rustlang"]),
    ("Kotlin", "Programming Languages", ["kotlin"]),
    ("Swift", "Programming Languages", ["swift"]),
    ("PHP", "Programming Languages", ["php"]),
    ("Ruby", "Programming Languages", ["ruby", "ruby on rails", "rails"]),
    ("Dart", "Programming Languages", ["dart"]),
    ("Scala", "Programming Languages", ["scala"]),
    ("R", "Programming Languages", ["r language", "rstudio", "r programming"]),
    ("Bash", "Programming Languages", ["bash", "shell scripting", "shell script"]),
    ("SQL", "Databases", ["sql"]),
    ("HTML", "Web Development", ["html", "html5"]),
    ("CSS", "Web Development", ["css", "css3"]),
    ("React", "Web Development", ["react", "react.js", "reactjs"]),
    ("Next.js", "Web Development", ["next.js", "nextjs", "next js"]),
    ("Vue.js", "Web Development", ["vue", "vue.js", "vuejs"]),
    ("Angular", "Web Development", ["angular"]),
    ("Node.js", "Web Development", ["node.js", "nodejs", "node js"]),
    ("Express.js", "Web Development", ["express.js", "expressjs", "express js"]),
    ("Django", "Web Development", ["django"]),
    ("Flask", "Web Development", ["flask"]),
    ("FastAPI", "Web Development", ["fastapi"]),
    ("REST APIs", "Web Development", ["rest api", "rest apis", "restful", "restful api", "restful apis"]),
    ("GraphQL", "Web Development", ["graphql"]),
    ("Tailwind CSS", "Web Development", ["tailwind", "tailwindcss", "tailwind css"]),
    ("Bootstrap", "Web Development", ["bootstrap"]),
    ("Redux", "Web Development", ["redux", "redux toolkit"]),
    ("Spring Boot", "Web Development", ["spring boot", "springboot"]),
    ("WebSockets", "Web Development", ["websocket", "websockets"]),
    ("MySQL", "Databases", ["mysql"]),
    ("PostgreSQL", "Databases", ["postgresql", "postgres", "psql"]),
    ("SQLite", "Databases", ["sqlite", "sqlite3"]),
    ("MongoDB", "Databases", ["mongodb", "mongo"]),
    ("Redis", "Databases", ["redis"]),
    ("Firebase", "Databases", ["firebase", "firestore"]),
    ("Supabase", "Databases", ["supabase"]),
    ("Machine Learning", "Data & AI", ["machine learning", "ml models", "supervised learning", "unsupervised learning"]),
    ("Deep Learning", "Data & AI", ["deep learning", "neural networks", "neural network"]),
    ("Data Analysis", "Data & AI", ["data analysis", "data analytics", "exploratory data analysis"]),
    ("Data Visualization", "Data & AI", ["data visualization", "data visualisation", "matplotlib", "seaborn"]),
    ("Pandas", "Data & AI", ["pandas"]),
    ("NumPy", "Data & AI", ["numpy"]),
    ("scikit-learn", "Data & AI", ["scikit-learn", "sklearn", "scikit learn"]),
    ("TensorFlow", "Data & AI", ["tensorflow"]),
    ("PyTorch", "Data & AI", ["pytorch"]),
    ("NLP", "Data & AI", ["nlp", "natural language processing", "text mining"]),
    ("Computer Vision", "Data & AI", ["computer vision", "opencv", "image recognition"]),
    ("Generative AI", "Data & AI", ["generative ai", "llm", "llms", "large language model", "large language models", "rag", "prompt engineering"]),
    ("Power BI", "Data & AI", ["power bi", "powerbi"]),
    ("Tableau", "Data & AI", ["tableau"]),
    ("Excel", "Data & AI", ["excel", "advanced excel", "spreadsheets"]),
    ("Docker", "Cloud & DevOps", ["docker", "containerization", "containers"]),
    ("Kubernetes", "Cloud & DevOps", ["kubernetes", "k8s"]),
    ("AWS", "Cloud & DevOps", ["aws", "amazon web services"]),
    ("Azure", "Cloud & DevOps", ["azure", "microsoft azure"]),
    ("Google Cloud", "Cloud & DevOps", ["gcp", "google cloud", "google cloud platform"]),
    ("Linux", "Cloud & DevOps", ["linux", "ubuntu"]),
    ("CI/CD", "Cloud & DevOps", ["ci/cd", "cicd", "continuous integration", "github actions", "jenkins"]),
    ("Git", "Cloud & DevOps", ["git", "github", "gitlab", "version control"]),
    ("Terraform", "Cloud & DevOps", ["terraform"]),
    ("Flutter", "Mobile Development", ["flutter"]),
    ("React Native", "Mobile Development", ["react native"]),
    ("Android", "Mobile Development", ["android", "android studio"]),
    ("iOS", "Mobile Development", ["ios", "xcode", "swiftui"]),
    ("Figma", "Design", ["figma"]),
    ("UI/UX Design", "Design", ["ui/ux", "ui ux", "user experience", "user interface", "wireframing", "prototyping"]),
    ("Adobe Photoshop", "Design", ["photoshop"]),
    ("Canva", "Design", ["canva"]),
    ("Testing", "Quality Assurance", ["unit testing", "pytest", "jest", "test automation", "automated testing", "selenium", "cypress"]),
    ("API Testing", "Quality Assurance", ["postman", "api testing"]),
    ("Agile", "Project & Collaboration", ["agile", "scrum", "kanban", "jira"]),
    ("Project Management", "Project & Collaboration", ["project management", "project planning", "project coordinator"]),
    ("Communication", "Professional Skills", ["communication", "presentation", "public speaking", "technical writing"]),
    ("Teamwork", "Professional Skills", ["teamwork", "collaboration", "cross-functional", "cross functional"]),
    ("Problem Solving", "Professional Skills", ["problem solving", "problem-solving", "critical thinking", "analytical thinking"]),
    ("Leadership", "Professional Skills", ["leadership", "team lead", "team leadership", "mentoring"]),
    ("Time Management", "Professional Skills", ["time management", "prioritization"]),
    ("Adaptability", "Professional Skills", ["adaptability", "quick learner", "fast learner"]),
    ("Creativity", "Professional Skills", ["creativity", "creative thinking", "ideation"]),
    ("Research", "Professional Skills", ["research", "literature review", "user research"]),
]

TAXONOMY: list[dict[str, Any]] = [
    {"name": name, "category": category, "aliases": aliases} for name, category, aliases in _T
]
SKILL_BY_KEY: dict[str, dict[str, Any]] = {}
for _item in TAXONOMY:
    for _alias in [_item["name"], *_item["aliases"]]:
        SKILL_BY_KEY[re.sub(r"\s+", " ", _alias.strip().lower())] = _item


def _build_pattern(alias: str) -> re.Pattern[str]:
    escaped = re.escape(alias.lower()).replace(r"\ ", r"\s+")
    return re.compile(rf"(?<![a-z0-9+#]){escaped}(?![a-z0-9+#])", re.IGNORECASE)


_PATTERNS: list[tuple[dict[str, Any], str, re.Pattern[str]]] = []
for _item in TAXONOMY:
    _seen: set[str] = set()
    for _alias in [_item["name"], *_item["aliases"]]:
        _key = _alias.lower()
        if _key in _seen:
            continue
        _seen.add(_key)
        _PATTERNS.append((_item, _alias, _build_pattern(_alias)))


def canonicalize_skill(raw: str) -> tuple[str, str]:
    """Return (canonical_name, category) for a raw skill string."""
    cleaned = re.sub(r"\s+", " ", (raw or "").strip())
    if not cleaned:
        return "", "Other"
    key = cleaned.lower()
    if key in SKILL_BY_KEY:
        item = SKILL_BY_KEY[key]
        return item["name"], item["category"]
    # Try extracting a known skill from the string.
    found = extract_skills(cleaned, limit=1)
    if found:
        return found[0]["name"], found[0]["category"]
    label = cleaned if any(c.isupper() for c in cleaned[1:]) else cleaned[:1].upper() + cleaned[1:]
    return label[:120], "Other"


def split_skills(raw: list[str] | str | None) -> list[str]:
    if raw is None:
        return []
    if isinstance(raw, str):
        parts = re.split(r"[,;\n]", raw)
    else:
        parts = []
        for entry in raw:
            parts.extend(re.split(r"[,;\n]", str(entry)))
    result: list[str] = []
    seen: set[str] = set()
    for part in parts:
        name, _ = canonicalize_skill(part)
        key = name.lower()
        if name and key not in seen:
            seen.add(key)
            result.append(name)
    return result


def extract_skills(text: str, limit: int | None = None) -> list[dict[str, Any]]:
    """Extract known skills from text. Returns canonical names, categories and mentions."""
    if not text:
        return []
    text = text[:120_000]
    found: dict[str, dict[str, Any]] = {}
    for item, alias, pattern in _PATTERNS:
        matches = pattern.findall(text)
        if not matches:
            continue
        entry = found.setdefault(
            item["name"], {"name": item["name"], "category": item["category"], "mentions": 0}
        )
        entry["mentions"] += len(matches)
    ordered = sorted(
        found.values(),
        key=lambda entry: (-entry["mentions"], entry["name"]),
    )
    if limit is not None:
        ordered = ordered[:limit]
    return ordered


def extract_skill_names(text: str) -> list[str]:
    return [entry["name"] for entry in extract_skills(text)]


def normalize_skill(raw: str) -> str:
    name, _ = canonicalize_skill(raw)
    return name


def skill_category(raw: str) -> str:
    name, category = canonicalize_skill(raw)
    if category != "Other":
        return category
    # Allow user-defined skills to be listed without falsely claiming a category guess.
    return "Other"


def seed_skill_catalog(db) -> None:
    from app.models import Skill

    existing = {row.name for row in db.query(Skill).all()}
    for item in TAXONOMY:
        if item["name"] not in existing:
            db.add(
                Skill(
                    name=item["name"],
                    category=item["category"],
                    aliases=item["aliases"],
                    description=f"{item['name']} ({item['category']})",
                )
            )
    db.commit()
