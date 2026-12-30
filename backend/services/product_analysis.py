import base64
import io
import json
from pathlib import Path
from typing import Dict, List, Optional

import httpx
import numpy as np
from PIL import Image, ImageOps

from config import CUTOUTS_DIR, GEMINI_API_KEY, GEMINI_VISION_MODEL, ORIGINALS_DIR
from models.schemas import ProductAnalysisResult


def _rgb_to_hex(rgb: tuple) -> str:
    return "#{:02X}{:02X}{:02X}".format(int(rgb[0]), int(rgb[1]), int(rgb[2]))


def _extract_dominant_colors(img: Image.Image, k: int = 4) -> List[str]:
    """Extract dominant non-transparent product colors using quantized histogram."""
    rgba = img.convert("RGBA").resize((160, 160), Image.Resampling.LANCZOS)
    arr = np.array(rgba)
    alpha = arr[:, :, 3]
    mask = alpha > 40
    if mask.sum() < 20:
        pixels = arr[:, :, :3].reshape(-1, 3)
    else:
        pixels = arr[:, :, :3][mask]

    # Quantize to 32-step buckets to find top distinct colors cleanly
    quantized = (pixels // 32) * 32 + 16
    vals, counts = np.unique(quantized, axis=0, return_counts=True)
    order = np.argsort(-counts)
    colors = []
    for idx in order:
        c = _rgb_to_hex(tuple(vals[idx]))
        if c not in colors:
            colors.append(c)
        if len(colors) >= k:
            break
    return colors or ["#1F2937", "#E5E7EB"]


def _infer_shape_and_features(img: Image.Image) -> tuple[str, List[str]]:
    w, h = img.size
    ratio = w / max(h, 1)
    if ratio > 1.35:
        shape = "Horizontal / Wide silhouette"
    elif ratio < 0.75:
        shape = "Vertical / Tall silhouette"
    else:
        shape = "Balanced / Compact silhouette"

    arr = np.array(img.convert("RGBA"))
    alpha = arr[:, :, 3]
    opaque = arr[:, :, :3][alpha > 40]
    features = []
    if len(opaque) > 0:
        brightness = float(opaque.mean())
        saturation = float(opaque.max(axis=1).mean() - opaque.min(axis=1).mean())
        if brightness > 185:
            features.append("Bright, high-key product finish")
        elif brightness < 75:
            features.append("Dark, high-contrast product finish")
        else:
            features.append("Balanced mid-tone surface detail")
        if saturation > 70:
            features.append("Vibrant accent coloration")
        else:
            features.append("Neutral / refined color palette")
    features.append(f"Isolated foreground ({w}x{h}px)")
    return shape, features


def _heuristic_category(
    product_name: Optional[str],
    product_description: Optional[str],
    img: Image.Image,
) -> tuple[str, str]:
    text = f"{product_name or ''} {product_description or ''}".lower()
    mapping = [
        (["shoe", "sneaker", "boot", "trainer", "running", "footwear", "heel"], "Shoe Advertisement", "Bold Commercial"),
        (["watch", "perfume", "jewelry", "ring", "luxury", "gold", "diamond", "bag"], "Luxury Product Advertisement", "Premium Luxury"),
        (["serum", "cream", "lipstick", "cosmetic", "skincare", "beauty", "lotion"], "Cosmetics Advertisement", "Modern Minimal"),
        (["phone", "laptop", "headphone", "earbud", "camera", "speaker", "tech", "watch"], "Electronics Advertisement", "3D Advertising"),
        (["shirt", "jacket", "dress", "hoodie", "apparel", "fashion", "wear"], "Fashion Advertisement", "Cinematic"),
        (["coffee", "burger", "drink", "snack", "chocolate", "food", "tea", "cake"], "Food Advertisement", "Colorful Creative"),
    ]
    for keywords, category, style in mapping:
        if any(kw in text for kw in keywords):
            return category, style
    return "Product Advertisement", "Professional Studio"


async def _analyze_with_gemini(
    img: Image.Image,
    product_name: Optional[str],
    brand_name: Optional[str],
    product_description: Optional[str],
) -> Optional[Dict]:
    if not GEMINI_API_KEY:
        return None

    buf = io.BytesIO()
    preview = img.copy()
    preview.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
    preview.save(buf, format="PNG")
    b64_img = base64.b64encode(buf.getvalue()).decode("utf-8")

    prompt = (
        "Analyze this isolated product image for an advertising poster studio. "
        "Do NOT invent technical specs that are not visible or provided. "
        f"Context provided by user -> Product Name: {product_name or 'N/A'}, "
        f"Brand: {brand_name or 'N/A'}, Description: {product_description or 'N/A'}.\n"
        "Return ONLY valid JSON with keys:\n"
        "- product_category: one of [Product Advertisement, Fashion Advertisement, Food Advertisement, Electronics Advertisement, Cosmetics Advertisement, Shoe Advertisement, Festival Sale, Promotional Offer, Luxury Product Advertisement]\n"
        "- dominant_colors: array of 3-4 hex color strings\n"
        "- product_shape: short phrase describing the silhouette/orientation\n"
        "- visual_features: array of 3 short observed visual traits\n"
        "- recommended_style: one of [Premium Luxury, Modern Minimal, Bold Commercial, Cinematic, 3D Advertising, Colorful Creative, Professional Studio]\n"
        "- suggested_headline: punchy 2-4 word ad headline\n"
        "- suggested_subtitle: concise 5-9 word promotional subtitle"
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_VISION_MODEL}:generateContent"
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt},
                    {"inline_data": {"mime_type": "image/png", "data": b64_img}},
                ]
            }
        ],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.3},
    }
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(url, params={"key": GEMINI_API_KEY}, json=payload)
        if resp.status_code != 200:
            return None
        data = resp.json()
        raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
        return json.loads(raw_text)
    except Exception:
        return None


async def analyze_product(
    image_id: str,
    cutout_id: Optional[str] = None,
    product_name: Optional[str] = None,
    brand_name: Optional[str] = None,
    product_description: Optional[str] = None,
) -> ProductAnalysisResult:
    img_path: Optional[Path] = None
    if cutout_id:
        candidate = CUTOUTS_DIR / f"{cutout_id}.png"
        if candidate.exists():
            img_path = candidate
    if img_path is None:
        matches = list(ORIGINALS_DIR.glob(f"{image_id}.*"))
        if not matches:
            raise FileNotFoundError(f"Image '{image_id}' not found for analysis.")
        img_path = matches[0]

    with Image.open(img_path) as raw:
        img = ImageOps.exif_transpose(raw).convert("RGBA")

    gemini_result = await _analyze_with_gemini(img, product_name, brand_name, product_description)
    if gemini_result:
        return ProductAnalysisResult(
            product_category=gemini_result.get("product_category", "Product Advertisement"),
            dominant_colors=gemini_result.get("dominant_colors", _extract_dominant_colors(img)),
            product_shape=gemini_result.get("product_shape", "Balanced silhouette"),
            visual_features=gemini_result.get("visual_features", ["Studio-ready product cutout"]),
            recommended_style=gemini_result.get("recommended_style", "Professional Studio"),
            suggested_headline=gemini_result.get("suggested_headline", (product_name or "ELEVATE EVERYDAY").upper()),
            suggested_subtitle=gemini_result.get("suggested_subtitle", "Designed to stand out in every detail."),
            provider=f"gemini ({GEMINI_VISION_MODEL})",
        )

    # Local vision-based fallback (never invents specs)
    colors = _extract_dominant_colors(img)
    shape, features = _infer_shape_and_features(img)
    category, style = _heuristic_category(product_name, product_description, img)
    headline = (product_name or "PURE PERFORMANCE").strip().upper()[:28]
    subtitle = (
        product_description.strip()[:64]
        if product_description and product_description.strip()
        else "Crafted for bold presence and everyday excellence."
    )

    return ProductAnalysisResult(
        product_category=category,
        dominant_colors=colors,
        product_shape=shape,
        visual_features=features,
        recommended_style=style,
        suggested_headline=headline,
        suggested_subtitle=subtitle,
        provider="local_vision_analyzer",
    )
