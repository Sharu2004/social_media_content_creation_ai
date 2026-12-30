import base64
import io
import math
import random
import uuid
from pathlib import Path
from typing import Dict, Optional, Tuple

import httpx
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

from config import (
    BACKGROUNDS_DIR,
    BG_PROVIDER,
    COLOR_PALETTES,
    GEMINI_API_KEY,
    GEMINI_IMAGE_MODEL,
    OPENAI_API_KEY,
    ORIGINALS_DIR,
    POSTER_DIMENSIONS,
    STABILITY_API_KEY,
)
from models.schemas import GenerateBackgroundRequest


def _hex_to_rgb(hex_color: str) -> Tuple[int, int, int]:
    h = hex_color.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        return (15, 61, 145)
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def _mix(c1: Tuple[int, int, int], c2: Tuple[int, int, int], t: float) -> Tuple[int, int, int]:
    t = max(0.0, min(1.0, t))
    return (
        int(c1[0] + (c2[0] - c1[0]) * t),
        int(c1[1] + (c2[1] - c1[1]) * t),
        int(c1[2] + (c2[2] - c1[2]) * t),
    )


def resolve_palette(color_name: str, custom_color: Optional[str], custom_secondary: Optional[str]) -> Dict[str, str]:
    if color_name.lower() == "custom" and custom_color:
        r, g, b = _hex_to_rgb(custom_color)
        luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
        sec = custom_secondary or _rgb_to_hex((max(0, r - 35), max(0, g - 35), max(0, b - 35)))
        return {
            "primary": custom_color,
            "secondary": sec,
            "accent": "#FDE047" if luminance < 0.55 else "#111827",
            "text": "#FFFFFF" if luminance < 0.6 else "#0F172A",
        }
    return COLOR_PALETTES.get(color_name, COLOR_PALETTES["Blue"])


def _rgb_to_hex(rgb: Tuple[int, int, int]) -> str:
    return "#{:02X}{:02X}{:02X}".format(*rgb)


def _render_solid(width: int, height: int, palette: Dict[str, str]) -> Image.Image:
    return Image.new("RGBA", (width, height), _hex_to_rgb(palette["primary"]) + (255,))


def _render_gradient(width: int, height: int, palette: Dict[str, str]) -> Image.Image:
    c1 = np.array(_hex_to_rgb(palette["primary"]), dtype=np.float32)
    c2 = np.array(_hex_to_rgb(palette["secondary"]), dtype=np.float32)
    y_grad = np.linspace(0.0, 1.0, height, dtype=np.float32)[:, None]
    x_grad = np.linspace(0.0, 1.0, width, dtype=np.float32)[None, :]
    t = (0.65 * y_grad + 0.35 * x_grad)[:, :, None]
    arr = np.clip(c1 * (1.0 - t) + c2 * t, 0, 255).astype(np.uint8)
    alpha = np.full((height, width, 1), 255, dtype=np.uint8)
    return Image.fromarray(np.concatenate([arr, alpha], axis=2), mode="RGBA")


def _draw_scene_from_prompt(
    width: int,
    height: int,
    prompt_lower: str,
    palette: Dict[str, str],
    rng: random.Random,
) -> Image.Image:
    """Render soft-focus environmental depth elements based on user prompt keywords."""
    scene = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(scene)
    acc_rgb = _hex_to_rgb(palette["accent"])
    sec_rgb = _hex_to_rgb(palette["secondary"])

    # Toy shop / store / shelf environment
    if any(k in prompt_lower for k in ("toy", "shop", "store", "shelf", "shelves", "mall", "market", "boutique")):
        # Blurred retail display shelves on left & right
        shelf_col = (245, 220, 175, 42)
        for sy_frac in (0.20, 0.36, 0.52):
            sy = int(height * sy_frac)
            draw.rectangle([int(width * 0.04), sy, int(width * 0.34), sy + 10], fill=shelf_col)
            draw.rectangle([int(width * 0.66), sy, int(width * 0.96), sy + 10], fill=shelf_col)
            # Soft colorful blurred display boxes/silhouettes on shelves
            box_colors = [(239, 68, 68, 55), (250, 204, 21, 55), (56, 189, 248, 55), (168, 85, 247, 55), (34, 197, 94, 55)]
            for bx in range(int(width * 0.06), int(width * 0.31), max(30, width // 14)):
                bw = rng.randint(max(18, width // 28), max(28, width // 16))
                bh = rng.randint(max(24, height // 18), max(48, height // 11))
                draw.rounded_rectangle([bx, sy - bh, bx + bw, sy], radius=6, fill=rng.choice(box_colors))
            for bx in range(int(width * 0.68), int(width * 0.93), max(30, width // 14)):
                bw = rng.randint(max(18, width // 28), max(28, width // 16))
                bh = rng.randint(max(24, height // 18), max(48, height // 11))
                draw.rounded_rectangle([bx, sy - bh, bx + bw, sy], radius=6, fill=rng.choice(box_colors))
        # Warm hanging shop ceiling lights
        for lx_frac in (0.22, 0.5, 0.78):
            lx = int(width * lx_frac)
            draw.ellipse([lx - 26, int(height * 0.04), lx + 26, int(height * 0.09)], fill=(255, 235, 180, 70))

    # Street / road / track / city environment
    elif any(k in prompt_lower for k in ("street", "road", "track", "city", "asphalt", "highway", "urban")):
        hy = int(height * 0.66)
        draw.polygon(
            [(int(width * 0.35), hy), (int(width * 0.65), hy), (width, height), (0, height)],
            fill=(15, 18, 25, 110),
        )
        draw.line([(width // 2, hy + 10), (width // 2, height)], fill=(250, 204, 21, 70), width=4)
        for _ in range(10):
            bx = rng.randint(0, width)
            by = rng.randint(int(height * 0.15), hy - 10)
            r = rng.randint(10, 28)
            draw.ellipse([bx - r, by - r, bx + r, by + r], fill=rng.choice([acc_rgb, sec_rgb, (255, 210, 120)]) + (45,))

    # Outdoor / beach / nature / sky
    elif any(k in prompt_lower for k in ("beach", "nature", "forest", "park", "sunset", "outdoor", "sky")):
        sun_x, sun_y = int(width * 0.72), int(height * 0.24)
        for r, a in ((140, 35), (90, 55), (45, 85)):
            draw.ellipse([sun_x - r, sun_y - r, sun_x + r, sun_y + r], fill=(255, 210, 120, a))

    # Blur scene for realistic depth-of-field so product pops
    return scene.filter(ImageFilter.GaussianBlur(radius=max(10, min(width, height) // 55)))


def _render_studio_procedural(
    width: int,
    height: int,
    palette: Dict[str, str],
    style: str,
    category: str,
    seed: Optional[int] = None,
    user_prompt: Optional[str] = None,
) -> Image.Image:
    """
    Generate a high-craft studio advertising backdrop with radial lighting,
    floor/pedestal horizon, subtle geometric energy, bokeh, and vignette.
    Contains NO competing products and NO text.
    """
    rng = random.Random(seed if seed is not None else uuid.uuid4().int & 0xFFFFFFFF)
    c_pri = np.array(_hex_to_rgb(palette["primary"]), dtype=np.float32)
    c_sec = np.array(_hex_to_rgb(palette["secondary"]), dtype=np.float32)
    c_acc = np.array(_hex_to_rgb(palette["accent"]), dtype=np.float32)

    # Base radial spotlight + vertical depth
    yy, xx = np.mgrid[0:height, 0:width].astype(np.float32)
    nx = xx / max(width - 1, 1)
    ny = yy / max(height - 1, 1)

    cx = 0.5 + rng.uniform(-0.06, 0.06)
    cy = 0.44 + rng.uniform(-0.04, 0.04)
    dist = np.sqrt(((nx - cx) * (width / max(height, 1))) ** 2 + (ny - cy) ** 2)
    spot = np.exp(- (dist ** 2) / 0.32)[:, :, None]

    dark_edge = c_pri * 0.45
    canvas = dark_edge * (1.0 - spot) + c_sec * spot

    # Add studio floor reflection horizon around y=0.68..0.74
    horizon = 0.69
    floor_mask = np.clip((ny - horizon) / 0.31, 0.0, 1.0)[:, :, None]
    floor_color = _mix(tuple(c_pri.astype(int)), (8, 10, 16), 0.55)
    canvas = canvas * (1.0 - floor_mask * 0.55) + np.array(floor_color, dtype=np.float32) * (floor_mask * 0.55)

    # Subtle accent rim glow behind product stage
    rim_dist = np.sqrt(((nx - 0.5) * 1.1) ** 2 + ((ny - 0.55) * 1.4) ** 2)
    rim = np.exp(- (rim_dist ** 2) / 0.09)[:, :, None]
    prompt_lower = (user_prompt or "").lower()
    glow_strength = 0.38 if style in ("Bold Commercial", "3D Advertising", "Colorful Creative", "Cinematic") else 0.22
    if any(k in prompt_lower for k in ("neon", "glow", "cyber", "bright", "party", "festival")):
        glow_strength = 0.52
    elif any(k in prompt_lower for k in ("minimal", "clean", "matte", "soft")):
        glow_strength = 0.16
    canvas = np.clip(canvas + c_acc * rim * glow_strength, 0, 255)

    # Subtle vignette
    vig_dist = np.sqrt((nx - 0.5) ** 2 + (ny - 0.5) ** 2)
    vig = np.clip(1.0 - (vig_dist ** 2) * 0.75, 0.45, 1.0)[:, :, None]
    canvas = np.clip(canvas * vig, 0, 255).astype(np.uint8)

    base = Image.fromarray(canvas, mode="RGB").convert("RGBA")

    # Add prompt-driven environmental depth (e.g., toy shop, street, nature)
    if prompt_lower:
        scene_layer = _draw_scene_from_prompt(width, height, prompt_lower, palette, rng)
        base = Image.alpha_composite(base, scene_layer)

    # If user asked for dull / dark / dim / moody background, subdue & darken the backdrop
    if any(k in prompt_lower for k in ("dull", "dark", "dim", "moody", "muted", "matte")):
        dim_overlay = Image.new("RGBA", (width, height), (8, 10, 16, 115))
        base = Image.alpha_composite(base, dim_overlay)

    # Overlay soft geometric lighting streaks / bokeh orbs / spotlight cone
    fx = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(fx)

    acc_rgb = tuple(int(v) for v in c_acc)
    sec_rgb = tuple(int(v) for v in c_sec)

    # Dramatic overhead cone spotlight when requested
    if any(k in prompt_lower for k in ("spot", "sopt", "spotlight", "cone", "beam", "focus")):
        cone = [
            (int(width * 0.43), 0),
            (int(width * 0.57), 0),
            (int(width * 0.84), int(height * 0.78)),
            (int(width * 0.16), int(height * 0.78)),
        ]
        draw.polygon(cone, fill=(255, 252, 235, 68))
        # Brighter pool directly under product
        draw.ellipse(
            [int(width * 0.24), int(height * 0.58), int(width * 0.76), int(height * 0.76)],
            fill=(255, 250, 225, 75),
        )

    if style in ("Bold Commercial", "3D Advertising", "Cinematic") or any(
        k in prompt_lower for k in ("spotlight", "beam", "dramatic", "sport", "dynamic", "street")
    ):
        # Diagonal volumetric light beams
        for _ in range(3):
            x0 = rng.randint(-int(width * 0.2), int(width * 0.8))
            beam_w = rng.randint(int(width * 0.08), int(width * 0.18))
            poly = [
                (x0, 0),
                (x0 + beam_w, 0),
                (x0 + beam_w + int(width * 0.28), height),
                (x0 + int(width * 0.28), height),
            ]
            draw.polygon(poly, fill=acc_rgb + (22,))

    if style in ("Colorful Creative", "3D Advertising", "Premium Luxury", "Festival Sale") or any(
        k in prompt_lower for k in ("bokeh", "sparkle", "luxury", "gold", "party", "summer", "neon")
    ):
        # Soft bokeh orbs
        for _ in range(14):
            r = rng.randint(int(min(width, height) * 0.015), int(min(width, height) * 0.065))
            bx = rng.randint(0, width)
            by = rng.randint(0, int(height * 0.78))
            col = acc_rgb if rng.random() > 0.4 else sec_rgb
            alpha = rng.randint(18, 45)
            draw.ellipse([bx - r, by - r, bx + r, by + r], fill=col + (alpha,))

    # Studio stage/pedestal ellipse highlight
    stage_w = int(width * 0.62)
    stage_h = int(height * 0.11)
    sx0 = (width - stage_w) // 2
    sy0 = int(height * 0.65)
    draw.ellipse([sx0, sy0, sx0 + stage_w, sy0 + stage_h], fill=acc_rgb + (34,))

    fx = fx.filter(ImageFilter.GaussianBlur(radius=max(12, min(width, height) // 45)))
    combined = Image.alpha_composite(base, fx)

    # Crisp subtle horizon line for studio depth
    line_layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    ldraw = ImageDraw.Draw(line_layer)
    hy = int(height * horizon)
    ldraw.line([(0, hy), (width, hy)], fill=(255, 255, 255, 24), width=2)
    combined = Image.alpha_composite(combined, line_layer)
    return combined


async def _try_cloud_ai_background(
    provider: str,
    prompt: str,
    width: int,
    height: int,
) -> Optional[Image.Image]:
    if provider in ("gemini_image", "gemini_imagen") and GEMINI_API_KEY:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_IMAGE_MODEL}:generateContent"
            payload = {
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"responseModalities": ["IMAGE", "TEXT"]},
            }
            async with httpx.AsyncClient(timeout=60.0) as client:
                resp = await client.post(url, params={"key": GEMINI_API_KEY}, json=payload)
            if resp.status_code == 200:
                candidates = resp.json().get("candidates", [])
                for cand in candidates:
                    for part in cand.get("content", {}).get("parts", []):
                        inline = part.get("inlineData") or part.get("inline_data")
                        if inline and inline.get("data"):
                            img = Image.open(io.BytesIO(base64.b64decode(inline["data"]))).convert("RGBA")
                            return ImageOps.fit(img, (width, height), method=Image.Resampling.LANCZOS)
            else:
                print(f"[background_generation] Gemini image API returned {resp.status_code}: {resp.text[:300]}")
        except Exception as exc:
            print(f"[background_generation] Gemini image generation error: {exc}")
            return None

    if provider == "openai" and OPENAI_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/images/generations",
                    headers={"Authorization": f"Bearer {OPENAI_API_KEY}"},
                    json={
                        "model": "gpt-image-1",
                        "prompt": prompt,
                        "size": "1024x1024",
                    },
                )
            if resp.status_code == 200:
                b64 = resp.json()["data"][0]["b64_json"]
                img = Image.open(io.BytesIO(base64.b64decode(b64))).convert("RGBA")
                return ImageOps.fit(img, (width, height), method=Image.Resampling.LANCZOS)
        except Exception:
            return None

    if provider == "stability" and STABILITY_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                resp = await client.post(
                    "https://api.stability.ai/v2beta/stable-image/generate/core",
                    headers={"Authorization": f"Bearer {STABILITY_API_KEY}", "Accept": "image/*"},
                    files={"none": ""},
                    data={"prompt": prompt, "output_format": "png"},
                )
            if resp.status_code == 200:
                img = Image.open(io.BytesIO(resp.content)).convert("RGBA")
                return ImageOps.fit(img, (width, height), method=Image.Resampling.LANCZOS)
        except Exception:
            return None

    return None


async def generate_background(req: GenerateBackgroundRequest) -> Tuple[str, Path, int, int, str, Dict[str, str]]:
    dims = POSTER_DIMENSIONS.get(req.size_key, POSTER_DIMENSIONS["instagram_post"])
    width, height = dims["width"], dims["height"]
    palette = resolve_palette(req.color_name, req.custom_color, req.custom_secondary_color)

    bg_id = f"bg_{uuid.uuid4().hex[:12]}"
    bg_path = BACKGROUNDS_DIR / f"{bg_id}.png"
    used_provider = req.background_mode

    if req.background_mode == "custom" and req.custom_background_id:
        matches = list(ORIGINALS_DIR.glob(f"{req.custom_background_id}.*")) + list(
            BACKGROUNDS_DIR.glob(f"{req.custom_background_id}.*")
        )
        if not matches:
            raise FileNotFoundError(f"Custom background '{req.custom_background_id}' not found.")
        with Image.open(matches[0]) as raw:
            img = ImageOps.fit(ImageOps.exif_transpose(raw).convert("RGBA"), (width, height), Image.Resampling.LANCZOS)
        used_provider = "custom_upload"
    elif req.background_mode == "solid":
        img = _render_solid(width, height, palette)
        used_provider = "solid_color"
    elif req.background_mode == "gradient":
        img = _render_gradient(width, height, palette)
        used_provider = "gradient"
    else:
        provider = (req.provider or BG_PROVIDER or "studio_procedural").lower()
        prompt = (
            f"Empty commercial advertising studio backdrop for {req.category}, "
            f"{req.style} aesthetic, color theme {req.color_name} ({palette['primary']}, {palette['secondary']}), "
            + (f"custom scene direction: {req.user_prompt.strip()}, " if req.user_prompt and req.user_prompt.strip() else "")
            + "dramatic studio lighting, empty central podium/stage for product placement, "
            "no products, no shoes, no bottles, no objects in center, no text, no letters, no watermark."
        )
        cloud_img = await _try_cloud_ai_background(provider, prompt, width, height)
        if cloud_img is not None:
            img = cloud_img
            used_provider = provider
        else:
            img = _render_studio_procedural(width, height, palette, req.style, req.category, req.seed, req.user_prompt)
            used_provider = "studio_procedural"

    img.save(bg_path, format="PNG")
    return bg_id, bg_path, width, height, used_provider, palette
