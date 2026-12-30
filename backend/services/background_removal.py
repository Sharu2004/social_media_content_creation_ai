import io
import uuid
from pathlib import Path
from typing import Tuple

import httpx
import numpy as np
from PIL import Image, ImageOps

from config import CUTOUTS_DIR, ORIGINALS_DIR, REMOVE_BG_API_KEY

# Lazy-loaded rembg session cache so the U2Net model is loaded once
_REMBG_SESSIONS = {}


def _get_rembg_session(model_name: str = "u2net"):
    if model_name not in _REMBG_SESSIONS:
        from rembg import new_session

        _REMBG_SESSIONS[model_name] = new_session(model_name)
    return _REMBG_SESSIONS[model_name]


def _find_original_file(image_id: str) -> Path:
    matches = list(ORIGINALS_DIR.glob(f"{image_id}.*"))
    if not matches:
        raise FileNotFoundError(f"Original image '{image_id}' not found.")
    return matches[0]


def _trim_transparent_padding(img: Image.Image, pad: int = 12) -> Image.Image:
    """Crop excess empty transparent border while preserving product proportions."""
    rgba = img.convert("RGBA")
    alpha = np.array(rgba.getchannel("A"))
    ys, xs = np.where(alpha > 10)
    if len(xs) == 0 or len(ys) == 0:
        return rgba
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(rgba.width, int(xs.max()) + pad + 1)
    y1 = min(rgba.height, int(ys.max()) + pad + 1)
    return rgba.crop((x0, y0, x1, y1))


async def remove_background(image_id: str, model_name: str = "u2net") -> Tuple[str, Path, int, int, str]:
    """
    Remove background from an uploaded product image and save a transparent PNG.
    Returns (cutout_id, cutout_path, width, height, provider_name).
    """
    orig_path = _find_original_file(image_id)
    with Image.open(orig_path) as raw_img:
        img = ImageOps.exif_transpose(raw_img).convert("RGBA")

    cutout_id = f"cut_{uuid.uuid4().hex[:12]}"
    cutout_path = CUTOUTS_DIR / f"{cutout_id}.png"

    # Optional cloud remove.bg API if explicitly configured
    if REMOVE_BG_API_KEY:
        try:
            buf = io.BytesIO()
            img.save(buf, format="PNG")
            async with httpx.AsyncClient(timeout=45.0) as client:
                resp = await client.post(
                    "https://api.remove.bg/v1.0/removebg",
                    files={"image_file": ("product.png", buf.getvalue(), "image/png")},
                    data={"size": "auto"},
                    headers={"X-Api-Key": REMOVE_BG_API_KEY},
                )
            if resp.status_code == 200:
                out_img = Image.open(io.BytesIO(resp.content)).convert("RGBA")
                out_img = _trim_transparent_padding(out_img)
                out_img.save(cutout_path, format="PNG")
                return cutout_id, cutout_path, out_img.width, out_img.height, "remove.bg"
        except Exception:
            # Fall back cleanly to local rembg
            pass

    # Primary local AI segmentation via rembg
    from rembg import remove

    session = _get_rembg_session(model_name or "u2net")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    result_bytes = remove(
        buf.getvalue(),
        session=session,
        alpha_matting=False,
        post_process_mask=True,
    )
    out_img = Image.open(io.BytesIO(result_bytes)).convert("RGBA")
    out_img = _trim_transparent_padding(out_img)
    out_img.save(cutout_path, format="PNG")
    return cutout_id, cutout_path, out_img.width, out_img.height, f"rembg ({model_name})"
