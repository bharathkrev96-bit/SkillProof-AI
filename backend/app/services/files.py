"""Validated local file storage for evidence documents and resumes."""

from __future__ import annotations

import re
import uuid
from pathlib import Path

from app.core.config import settings

EVIDENCE_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".webp", ".txt", ".md"}
RESUME_EXTENSIONS = {".pdf", ".txt", ".md", ".docx"}


class UploadError(Exception):
    def __init__(self, detail: str, status_code: int = 400):
        super().__init__(detail)
        self.detail = detail
        self.status_code = status_code


def safe_filename(filename: str) -> str:
    name = Path(filename or "file").name
    name = re.sub(r"[^A-Za-z0-9._ -]", "_", name).strip(" .")
    return (name or "file")[:120]


def validate_upload(filename: str, content: bytes, allowed: set[str], label: str = "document") -> str:
    ext = Path(filename or "").suffix.lower()
    if ext not in allowed:
        raise UploadError(
            f"Unsupported {label} type '{ext or 'none'}'. Allowed: {', '.join(sorted(allowed))}.", 415
        )
    if not content:
        raise UploadError(f"The {label} is empty.", 400)
    if len(content) > settings.max_upload_bytes:
        raise UploadError(
            f"The {label} is too large. Maximum size is {settings.max_upload_bytes // (1024 * 1024)} MB.", 413
        )
    if ext == ".pdf" and not content.startswith(b"%PDF"):
        raise UploadError("The file does not look like a valid PDF document.", 400)
    if ext == ".png" and not content.startswith(b"\x89PNG\r\n\x1a\n"):
        raise UploadError("The file does not look like a valid PNG image.", 400)
    if ext in {".jpg", ".jpeg"} and not content.startswith(b"\xff\xd8\xff"):
        raise UploadError("The file does not look like a valid JPEG image.", 400)
    if ext == ".webp" and not (content[:4] == b"RIFF" and content[8:12] == b"WEBP"):
        raise UploadError("The file does not look like a valid WebP image.", 400)
    return ext


def save_file(content: bytes, folder: str, ext: str) -> str:
    directory = settings.upload_path / folder
    directory.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}{ext}"
    (directory / stored_name).write_bytes(content)
    return f"{folder}/{stored_name}"


def delete_stored_file(relative_path: str) -> None:
    if not relative_path:
        return
    base = settings.upload_path.resolve()
    target = (settings.upload_path / relative_path).resolve()
    if base in target.parents and target.exists() and target.is_file():
        target.unlink()


def extract_resume_text(content: bytes, ext: str) -> str:
    if ext in {".txt", ".md"}:
        return content.decode("utf-8", errors="replace")[:60_000]
    if ext == ".pdf":
        try:
            from io import BytesIO

            from pypdf import PdfReader

            reader = PdfReader(BytesIO(content))
            pages = []
            for page in reader.pages[:12]:
                pages.append(page.extract_text() or "")
                if sum(len(part) for part in pages) > 40_000:
                    break
            return "\n".join(pages)[:60_000]
        except Exception:
            return ""
    if ext == ".docx":
        try:
            from io import BytesIO
            from zipfile import ZipFile

            with ZipFile(BytesIO(content)) as archive:
                xml = archive.read("word/document.xml").decode("utf-8", errors="replace")
            text = re.sub(r"</w:p>", "\n", xml)
            text = re.sub(r"<[^>]+>", "", text)
            return text[:60_000]
        except Exception:
            return ""
    return ""
