import os
import textwrap
import uuid
from pathlib import Path
from typing import Dict, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from config import BACKGROUNDS_DIR, CUTOUTS_DIR, ORIGINALS_DIR, POSTER_DIMENSIONS, POSTERS_DIR
from models.schemas import ComposePosterRequest
from services.background_generation import resolve_palette

FONT_CANDIDATES = {
    "modern_sans": {
        "bold": [
            r"C:\Windows\Fonts\segoeuib.ttf",
            r"C:\Windows\Fonts\arialbd.ttf",
            r"C:\Windows\Fonts\calibrib.ttf",
        ],
        "regular": [
            r"C:\Windows\Fonts\segoeui.ttf",
            r"C:\Windows\Fonts\arial.ttf",
            r"C:\Windows\Fonts\calibri.ttf",
        ],
    },
    "bold_impact": {
        "bold": [
            r"C:\Windows\Fonts\impact.ttf",
            r"C:\Windows\Fonts\arialbd.ttf",
        ],
        "regular": [
            r"C:\Windows\Fonts\segoeuib.ttf",
            r"C:\Windows\Fonts\arial.ttf",
        ],
    },
    "editorial_serif": {
        "bold": [
            r"C:\Windows\Fonts\georgiab.ttf",
            r"C:\Windows\Fonts\timesbd.ttf",
        ],
        "regular": [
            r"C:\Windows\Fonts\georgia.ttf",
            r"C:\Windows\Fonts\times.ttf",
        ],
    },
}


def _load_font(font_family: str, weight: str, size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    group = FONT_CANDIDATES.get(font_family, FONT_CANDIDATES["modern_sans"])
    for path in group.get(weight, []):
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size=max(10, size))
            except Exception:
                continue
    return ImageFont.load_default()


def _hex_to_rgba(hex_color: str, alpha: int = 255) -> Tuple[int, int, int, int]:
    h = hex_color.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        return (255, 255, 255, alpha)
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), alpha)


def _create_product_shadows(
    product_rgba: Image.Image,
    canvas_size: Tuple[int, int],
    px: int,
    py: int,
    shadow_opacity: float,
    shadow_blur: int,
    shadow_offset_y: int,
    show_contact_shadow: bool,
) -> Image.Image:
    w, h = canvas_size
    shadow_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    alpha = product_rgba.getchannel("A")

    # Ambient drop shadow from product silhouette
    if shadow_opacity > 0:
        sil = Image.new("RGBA", product_rgba.size, (0, 0, 0, int(255 * min(1.0, shadow_opacity * 0.75))))
        sil.putalpha(alpha.point(lambda a: int(a * min(1.0, shadow_opacity * 0.75))))
        shadow_layer.paste(sil, (px, py + shadow_offset_y), sil)
        shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=max(2, shadow_blur)))

    # Realistic grounded contact shadow directly beneath the product base
    if show_contact_shadow and shadow_opacity > 0:
        contact = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        cdraw = ImageDraw.Draw(contact)
        ew = int(product_rgba.width * 0.72)
        eh = max(12, int(product_rgba.height * 0.10))
        ex0 = px + (product_rgba.width - ew) // 2
        ey0 = py + product_rgba.height - eh // 2
        cdraw.ellipse(
            [ex0, ey0, ex0 + ew, ey0 + eh],
            fill=(0, 0, 0, int(210 * min(1.0, shadow_opacity))),
        )
        contact = contact.filter(ImageFilter.GaussianBlur(radius=max(8, eh // 2)))
        shadow_layer = Image.alpha_composite(shadow_layer, contact)

    return shadow_layer


def _draw_decorations(
    canvas: Image.Image,
    palette: Dict[str, str],
    decoration_style: str,
    design_template: str,
    brand_or_cat: str,
    font_family: str,
    prod_cx: int,
    prod_cy: int,
    min_dim: int,
) -> Image.Image:
    w, h = canvas.size
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    acc = _hex_to_rgba(palette["accent"], 90)
    acc_soft = _hex_to_rgba(palette["accent"], 40)

    if design_template == "diagonal_dynamic":
        # Kinetic diagonal slash & oversized faint background watermark
        slash_poly = [
            (int(w * 0.12), h),
            (int(w * 0.36), h),
            (int(w * 0.88), 0),
            (int(w * 0.64), 0),
        ]
        draw.polygon(slash_poly, fill=_hex_to_rgba(palette["accent"], 34))
        draw.line([(int(w * 0.12), h), (int(w * 0.88), 0)], fill=_hex_to_rgba(palette["accent"], 120), width=4)
        wm_text = (brand_or_cat or "PRO").strip().upper()[:10]
        wm_font = _load_font(font_family, "bold", max(60, int(min_dim * 0.19)))
        draw.text((int(w * 0.06), int(h * 0.34)), wm_text, font=wm_font, fill=(255, 255, 255, 22))
    elif design_template == "split_editorial":
        # Editorial vertical divider & left subtle tint panel
        div_x = int(w * 0.44)
        draw.rectangle([0, 0, div_x, h], fill=(0, 0, 0, 42))
        draw.line([(div_x, int(h * 0.08)), (div_x, int(h * 0.92))], fill=_hex_to_rgba(palette["accent"], 130), width=3)
    elif design_template == "minimal_podium":
        # Gallery border frame & clean pedestal disc
        pad = int(min_dim * 0.035)
        draw.rectangle([pad, pad, w - pad, h - pad], outline=_hex_to_rgba(palette["accent"], 85), width=2)
        pw = int(w * 0.46)
        ph = int(h * 0.065)
        px0 = prod_cx - pw // 2
        py0 = prod_cy + int(min_dim * 0.21)
        draw.ellipse([px0, py0, px0 + pw, py0 + ph], fill=(255, 255, 255, 28), outline=_hex_to_rgba(palette["accent"], 90), width=2)
    elif design_template == "sale_burst":
        # High-contrast diagonal corner ribbons
        draw.polygon([(0, 0), (int(w * 0.28), 0), (0, int(h * 0.22))], fill=_hex_to_rgba(palette["accent"], 55))
        draw.polygon([(w, h), (int(w * 0.72), h), (w, int(h * 0.78))], fill=_hex_to_rgba(palette["accent"], 55))
    elif design_template == "neon_cyber":
        # Futuristic HUD corner brackets + floor perspective lines
        b_len = int(min_dim * 0.08)
        m = int(min_dim * 0.04)
        col = _hex_to_rgba(palette["accent"], 180)
        for (x, y, dx, dy) in [(m, m, 1, 1), (w - m, m, -1, 1), (m, h - m, 1, -1), (w - m, h - m, -1, -1)]:
            draw.line([(x, y), (x + b_len * dx, y)], fill=col, width=4)
            draw.line([(x, y), (x, y + b_len * dy)], fill=col, width=4)
        hy = int(h * 0.70)
        for i in range(-4, 5):
            draw.line([(w // 2 + i * int(w * 0.08), hy), (w // 2 + i * int(w * 0.22), h)], fill=acc_soft, width=2)

    if decoration_style in ("studio_glow", "geometric"):
        r1 = int(min_dim * 0.30)
        r2 = int(min_dim * 0.36)
        draw.ellipse([prod_cx - r1, prod_cy - r1, prod_cx + r1, prod_cy + r1], outline=acc, width=3)
        draw.arc(
            [prod_cx - r2, prod_cy - r2, prod_cx + r2, prod_cy + r2],
            start=200,
            end=340,
            fill=_hex_to_rgba(palette["accent"], 130),
            width=4,
        )

    if decoration_style in ("geometric", "bold_badge"):
        # Corner accent bars
        bar_w = int(w * 0.012)
        draw.rectangle([0, 0, bar_w, int(h * 0.22)], fill=_hex_to_rgba(palette["accent"], 210))
        draw.rectangle([w - bar_w, int(h * 0.78), w, h], fill=_hex_to_rgba(palette["accent"], 210))
        # Subtle grid dots in top-right
        dot_r = max(2, min_dim // 260)
        for row in range(4):
            for col in range(5):
                dx = int(w * 0.84) + col * (dot_r * 6)
                dy = int(h * 0.06) + row * (dot_r * 6)
                draw.ellipse([dx - dot_r, dy - dot_r, dx + dot_r, dy + dot_r], fill=acc_soft)

    return Image.alpha_composite(canvas, layer)


def _match_subtle_tone(product_rgba: Image.Image, palette: Dict[str, str]) -> Image.Image:
    """Apply a very gentle 4% ambient tint on edges/highlights while preserving original product colors."""
    arr = np.array(product_rgba, dtype=np.float32)
    r, g, b, _ = _hex_to_rgba(palette["accent"])
    tint = np.array([r, g, b], dtype=np.float32)
    arr[:, :, :3] = np.clip(arr[:, :, :3] * 0.96 + tint * 0.04, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), mode="RGBA")


def compose_poster(req: ComposePosterRequest) -> Tuple[str, Path, int, int, str]:
    dims = POSTER_DIMENSIONS.get(req.size_key, POSTER_DIMENSIONS["instagram_post"])
    width, height = dims["width"], dims["height"]
    min_dim = min(width, height)
    is_landscape = width > height

    cutout_path = CUTOUTS_DIR / f"{req.cutout_id}.png"
    bg_path = BACKGROUNDS_DIR / f"{req.background_id}.png"
    if not cutout_path.exists():
        raise FileNotFoundError(f"Cutout '{req.cutout_id}' not found.")
    if not bg_path.exists():
        raise FileNotFoundError(f"Background '{req.background_id}' not found.")

    palette = resolve_palette(req.color_name, req.custom_color, None)

    with Image.open(bg_path) as bg_raw:
        canvas = bg_raw.convert("RGBA").resize((width, height), Image.Resampling.LANCZOS)

    with Image.open(cutout_path) as prod_raw:
        product = prod_raw.convert("RGBA")

    # Preserve exact product aspect ratio
    target_box = int(min_dim * max(0.20, min(0.95, req.product_scale)))
    scale = min(target_box / max(product.width, 1), target_box / max(product.height, 1))
    new_pw = max(1, int(product.width * scale))
    new_ph = max(1, int(product.height * scale))
    product_resized = product.resize((new_pw, new_ph), Image.Resampling.LANCZOS)
    product_toned = _match_subtle_tone(product_resized, palette)

    prod_cx = int(width * req.product_x)
    prod_cy = int(height * req.product_y)
    px = prod_cx - new_pw // 2
    py = prod_cy - new_ph // 2

    if req.show_decorations and req.decoration_style != "minimal":
        canvas = _draw_decorations(
            canvas,
            palette,
            req.decoration_style,
            req.design_template,
            req.brand_name or req.product_name or req.category,
            req.font_family,
            prod_cx,
            prod_cy,
            min_dim,
        )

    shadows = _create_product_shadows(
        product_toned,
        (width, height),
        px,
        py,
        req.shadow_opacity,
        req.shadow_blur,
        req.shadow_offset_y,
        req.show_contact_shadow,
    )
    canvas = Image.alpha_composite(canvas, shadows)
    canvas.paste(product_toned, (px, py), product_toned)

    # Typography & Graphic UI Layer
    text_layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(text_layer)

    head_color = _hex_to_rgba(req.headline_color or palette["text"])
    sub_color = _hex_to_rgba(req.subtitle_color or palette["text"], 220)
    cta_bg = _hex_to_rgba(req.cta_bg_color or palette["accent"])
    cta_fg = _hex_to_rgba(req.cta_text_color or ("#0F172A" if palette["accent"] != "#111827" else "#FFFFFF"))
    badge_bg = _hex_to_rgba(req.badge_color or "#EF4444")

    margin_x = int(width * 0.065)
    margin_y = int(height * 0.055)

    # Brand Name / Logo at top-left
    brand_font = _load_font(req.font_family, "bold", max(18, int(min_dim * 0.026)))
    if req.brand_logo_id:
        logo_matches = list(ORIGINALS_DIR.glob(f"{req.brand_logo_id}.*"))
        if logo_matches:
            with Image.open(logo_matches[0]) as lraw:
                logo = lraw.convert("RGBA")
                lh = int(min_dim * 0.06)
                lw = max(1, int(logo.width * (lh / max(logo.height, 1))))
                logo = logo.resize((lw, lh), Image.Resampling.LANCZOS)
                text_layer.paste(logo, (margin_x, margin_y), logo)
    elif req.brand_name.strip():
        draw.text((margin_x, margin_y), req.brand_name.strip().upper(), font=brand_font, fill=_hex_to_rgba(palette["accent"]))

    # Discount Badge at top-right
    if req.discount_percentage and req.discount_percentage.strip():
        disc_txt = req.discount_percentage.strip()
        if "%" not in disc_txt and "off" not in disc_txt.lower():
            disc_txt = f"{disc_txt}% OFF"
        badge_font = _load_font(req.font_family, "bold", max(18, int(min_dim * 0.028)))
        bbox = draw.textbbox((0, 0), disc_txt, font=badge_font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        pad_x, pad_y = int(min_dim * 0.024), int(min_dim * 0.014)
        bx1 = width - margin_x
        bx0 = bx1 - tw - pad_x * 2
        by0 = margin_y
        by1 = by0 + th + pad_y * 2
        draw.rounded_rectangle([bx0, by0, bx1, by1], radius=int(min_dim * 0.018), fill=badge_bg)
        draw.text((bx0 + pad_x, by0 + pad_y - 2), disc_txt, font=badge_font, fill=(255, 255, 255, 255))

    # Headline & Subtitle
    head_size = max(28, int(min_dim * (0.068 if not is_landscape else 0.075)))
    sub_size = max(16, int(min_dim * 0.028))
    head_font = _load_font(req.font_family, "bold", head_size)
    sub_font = _load_font(req.font_family, "regular", sub_size)

    headline = (req.headline or req.product_name or "NEW ARRIVAL").strip()
    wrap_chars = 18 if not is_landscape else 16
    head_lines = textwrap.wrap(headline, width=wrap_chars)[:2]

    text_x = margin_x
    head_y = margin_y + int(min_dim * 0.075)
    for line in head_lines:
        # Subtle text shadow for readability
        draw.text((text_x + 2, head_y + 3), line, font=head_font, fill=(0, 0, 0, 95))
        draw.text((text_x, head_y), line, font=head_font, fill=head_color)
        hb = draw.textbbox((0, 0), line, font=head_font)
        head_y += (hb[3] - hb[1]) + int(min_dim * 0.012)

    if req.subtitle.strip():
        sub_lines = textwrap.wrap(req.subtitle.strip(), width=34 if not is_landscape else 26)[:2]
        sub_y = head_y + int(min_dim * 0.012)
        for line in sub_lines:
            draw.text((text_x, sub_y), line, font=sub_font, fill=sub_color)
            sb = draw.textbbox((0, 0), line, font=sub_font)
            sub_y += (sb[3] - sb[1]) + int(min_dim * 0.008)

    # Bottom Bar: Price + CTA Button + Website/Contact
    bottom_y = height - margin_y
    cta_label = (req.cta_text or "SHOP NOW").strip().upper()
    cta_font = _load_font(req.font_family, "bold", max(18, int(min_dim * 0.028)))
    cb = draw.textbbox((0, 0), cta_label, font=cta_font)
    cw, ch = cb[2] - cb[0], cb[3] - cb[1]
    cpad_x, cpad_y = int(min_dim * 0.036), int(min_dim * 0.018)
    cta_h = ch + cpad_y * 2
    cta_w = cw + cpad_x * 2
    cta_y0 = bottom_y - cta_h - (int(min_dim * 0.038) if req.website_or_contact else 0)
    cta_x0 = margin_x

    draw.rounded_rectangle(
        [cta_x0, cta_y0, cta_x0 + cta_w, cta_y0 + cta_h],
        radius=cta_h // 2,
        fill=cta_bg,
    )
    draw.text((cta_x0 + cpad_x, cta_y0 + cpad_y - 2), cta_label, font=cta_font, fill=cta_fg)

    if req.price and req.price.strip():
        price_font = _load_font(req.font_family, "bold", max(22, int(min_dim * 0.042)))
        price_x = cta_x0 + cta_w + int(min_dim * 0.03)
        price_y = cta_y0 + (cta_h - int(min_dim * 0.042)) // 2 - 2
        draw.text((price_x, price_y), req.price.strip(), font=price_font, fill=head_color)

    if req.website_or_contact and req.website_or_contact.strip():
        web_font = _load_font(req.font_family, "regular", max(14, int(min_dim * 0.021)))
        draw.text(
            (margin_x, bottom_y - int(min_dim * 0.025)),
            req.website_or_contact.strip(),
            font=web_font,
            fill=sub_color,
        )

    final_poster = Image.alpha_composite(canvas, text_layer)
    poster_id = f"poster_{uuid.uuid4().hex[:12]}"
    fmt = "jpeg" if req.output_format.lower() in ("jpg", "jpeg") else "png"
    ext = "jpg" if fmt == "jpeg" else "png"
    poster_path = POSTERS_DIR / f"{poster_id}.{ext}"

    if fmt == "jpeg":
        final_poster.convert("RGB").save(poster_path, format="JPEG", quality=95)
    else:
        final_poster.save(poster_path, format="PNG")

    return poster_id, poster_path, width, height, fmt
