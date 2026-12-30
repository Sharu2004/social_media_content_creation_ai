import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from config import HISTORY_FILE, POSTERS_DIR


def _read_history() -> List[Dict[str, Any]]:
    if not HISTORY_FILE.exists():
        return []
    try:
        return json.loads(HISTORY_FILE.read_text(encoding="utf-8"))
    except Exception:
        return []


def _write_history(items: List[Dict[str, Any]]) -> None:
    HISTORY_FILE.write_text(json.dumps(items, indent=2), encoding="utf-8")


def record_poster_history(
    poster_id: str,
    poster_url: str,
    download_url: str,
    width: int,
    height: int,
    fmt: str,
    metadata: Dict[str, Any],
) -> Dict[str, Any]:
    entry = {
        "poster_id": poster_id,
        "poster_url": poster_url,
        "download_url": download_url,
        "width": width,
        "height": height,
        "format": fmt,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "metadata": metadata,
    }
    items = _read_history()
    items.insert(0, entry)
    _write_history(items[:50])
    return entry


def list_poster_history() -> List[Dict[str, Any]]:
    return _read_history()


def resolve_poster_file(poster_id: str, requested_format: Optional[str] = None) -> Path:
    matches = list(POSTERS_DIR.glob(f"{poster_id}.*"))
    if not matches:
        raise FileNotFoundError(f"Poster '{poster_id}' not found.")
    source = matches[0]
    if not requested_format:
        return source

    fmt = requested_format.lower()
    if fmt in ("jpg", "jpeg"):
        target = POSTERS_DIR / f"{poster_id}.jpg"
        if not target.exists():
            from PIL import Image

            with Image.open(source) as img:
                img.convert("RGB").save(target, format="JPEG", quality=95)
        return target

    if fmt == "png":
        target = POSTERS_DIR / f"{poster_id}.png"
        if not target.exists():
            from PIL import Image

            with Image.open(source) as img:
                img.convert("RGBA").save(target, format="PNG")
        return target

    return source
