from pathlib import Path
from typing import List, Optional

import numpy as np
from PIL import Image, ImageOps

from config import CUTOUTS_DIR, ORIGINALS_DIR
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

    # Local vision-based analysis (runs in own memory, never invents specs)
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
