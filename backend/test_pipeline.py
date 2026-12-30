import io
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from main import app

client = TestClient(app)


def _create_sample_product_jpg() -> bytes:
    """Create a realistic synthetic product photo (a stylized sneaker on a light gray tabletop)."""
    img = Image.new("RGB", (600, 600), (230, 232, 238))
    draw = ImageDraw.Draw(img)
    # Subtle tabletop gradient band
    draw.rectangle([0, 380, 600, 600], fill=(205, 210, 220))
    # Stylized sneaker body (blue & white with orange accent)
    draw.rounded_rectangle([120, 280, 480, 390], radius=32, fill=(245, 247, 250))  # sole
    draw.polygon([(140, 290), (220, 190), (350, 210), (460, 280), (460, 340), (140, 340)], fill=(20, 85, 210))
    draw.polygon([(260, 215), (340, 230), (380, 295), (275, 295)], fill=(255, 110, 40))  # accent swoosh
    draw.ellipse([190, 210, 215, 235], fill=(255, 255, 255))
    draw.ellipse([225, 215, 250, 240], fill=(255, 255, 255))

    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=95)
    return buf.getvalue()


def run_e2e_test():
    print("1. Checking /api/health and /api/poster/options...")
    h = client.get("/api/health")
    assert h.status_code == 200, h.text
    opts = client.get("/api/poster/options")
    assert opts.status_code == 200, opts.text

    print("2. Uploading sample product image...")
    sample_bytes = _create_sample_product_jpg()
    up = client.post(
        "/api/poster/upload",
        files={"file": ("sneaker_test.jpg", sample_bytes, "image/jpeg")},
    )
    assert up.status_code == 200, up.text
    up_data = up.json()
    image_id = up_data["image_id"]
    print(f"   Uploaded image_id={image_id} ({up_data['width']}x{up_data['height']})")

    print("3. Removing background with rembg...")
    rm = client.post("/api/poster/remove-background", json={"image_id": image_id})
    assert rm.status_code == 200, rm.text
    rm_data = rm.json()
    cutout_id = rm_data["cutout_id"]
    print(f"   Cutout cutout_id={cutout_id}, provider={rm_data['provider']}")

    # Verify cutout is actually a transparent RGBA PNG
    cutout_path = Path("d:/bot/backend/storage/cutouts") / f"{cutout_id}.png"
    assert cutout_path.exists()
    with Image.open(cutout_path) as cut_img:
        assert cut_img.mode == "RGBA"
        alpha_extrema = cut_img.getchannel("A").getextrema()
        assert alpha_extrema[0] < 50 and alpha_extrema[1] > 200, f"Unexpected alpha range: {alpha_extrema}"
        print(f"   Verified transparent PNG alpha extrema: {alpha_extrema}")

    print("4. Analyzing product...")
    an = client.post(
        "/api/poster/analyze-product",
        json={
            "image_id": image_id,
            "cutout_id": cutout_id,
            "product_name": "AeroPulse Running Sneaker",
            "brand_name": "STRIDE LABS",
            "product_description": "Lightweight breathable running shoe.",
        },
    )
    assert an.status_code == 200, an.text
    an_data = an.json()
    print(f"   Category={an_data['product_category']}, Colors={an_data['dominant_colors']}")

    print("5. Generating AI advertising background (Instagram Post 1080x1080)...")
    bg = client.post(
        "/api/poster/generate-background",
        json={
            "category": an_data["product_category"],
            "style": "Bold Commercial",
            "background_mode": "ai_generated",
            "color_name": "Blue",
            "size_key": "instagram_post",
        },
    )
    assert bg.status_code == 200, bg.text
    bg_data = bg.json()
    bg_id = bg_data["background_id"]
    assert bg_data["width"] == 1080 and bg_data["height"] == 1080
    print(f"   Background bg_id={bg_id} ({bg_data['width']}x{bg_data['height']}) via {bg_data['provider']}")

    print("6. Composing final poster...")
    comp = client.post(
        "/api/poster/compose",
        json={
            "cutout_id": cutout_id,
            "background_id": bg_id,
            "size_key": "instagram_post",
            "category": "Shoe Advertisement",
            "style": "Bold Commercial",
            "color_name": "Blue",
            "product_name": "AeroPulse Running Sneaker",
            "brand_name": "STRIDE LABS",
            "headline": "STEP INTO SPEED",
            "subtitle": "Engineered for all-day comfort and performance.",
            "discount_percentage": "30% OFF",
            "price": "$129",
            "cta_text": "SHOP NOW",
            "website_or_contact": "www.stridelabs.com",
            "design_template": "diagonal_dynamic",
        },
    )
    assert comp.status_code == 200, comp.text
    comp_data = comp.json()
    poster_id = comp_data["poster_id"]
    print(f"   Composed poster_id={poster_id} -> {comp_data['poster_url']}")

    print("7. Testing regeneration + history + PNG/JPEG download...")
    regen = client.post(
        "/api/poster/regenerate",
        json={
            "background_request": {
                "category": "Shoe Advertisement",
                "style": "Cinematic",
                "background_mode": "ai_generated",
                "color_name": "Red",
                "size_key": "instagram_story",
            },
            "compose_request": {
                "cutout_id": cutout_id,
                "background_id": bg_id,
                "size_key": "instagram_story",
                "category": "Shoe Advertisement",
                "style": "Cinematic",
                "color_name": "Red",
                "headline": "RUN BEYOND",
                "subtitle": "Limited edition drop.",
                "cta_text": "ORDER TODAY",
            },
        },
    )
    assert regen.status_code == 200, regen.text
    regen_data = regen.json()
    assert regen_data["width"] == 1080 and regen_data["height"] == 1920

    hist = client.get("/api/poster/history")
    assert hist.status_code == 200 and len(hist.json()["items"]) >= 2

    dl_png = client.get(f"/api/poster/download/{poster_id}?format=png")
    assert dl_png.status_code == 200 and dl_png.headers["content-type"] == "image/png"

    dl_jpg = client.get(f"/api/poster/download/{poster_id}?format=jpeg")
    assert dl_jpg.status_code == 200 and dl_jpg.headers["content-type"] == "image/jpeg"

    print("8. Testing social kit (description, hashtags, audience, how-to-post)...")
    kit = client.post(
        "/api/poster/generate-social-kit",
        json={
            "product_name": "AeroPulse Running Sneaker",
            "brand_name": "STRIDE LABS",
            "product_description": "Lightweight breathable running shoe.",
            "category": "Shoe Advertisement",
            "style": "Bold Commercial",
            "headline": "STEP INTO SPEED",
            "discount_percentage": "30% OFF",
            "price": "$129",
            "cta_text": "SHOP NOW",
            "website_or_contact": "www.stridelabs.com",
            "size_key": "instagram_post",
            "target_audience": "Daily runners and streetwear enthusiasts age 18-35",
        },
    )
    assert kit.status_code == 200, kit.text
    kit_data = kit.json()
    assert len(kit_data["hashtags"]) >= 5 and len(kit_data["posting_steps"]) >= 3
    assert len(kit_data["posting_options_to_enable"]) >= 4
    print(f"   Generated caption, {len(kit_data['hashtags'])} hashtags, & {len(kit_data['posting_options_to_enable'])} posting options via {kit_data['provider']}")

    print("ALL E2E PIPELINE CHECKS PASSED!")


if __name__ == "__main__":
    run_e2e_test()
