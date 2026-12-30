import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

STORAGE_DIR = BASE_DIR / "storage"
ORIGINALS_DIR = STORAGE_DIR / "originals"
CUTOUTS_DIR = STORAGE_DIR / "cutouts"
BACKGROUNDS_DIR = STORAGE_DIR / "backgrounds"
POSTERS_DIR = STORAGE_DIR / "posters"
DATA_DIR = BASE_DIR / "data"
HISTORY_FILE = DATA_DIR / "history.json"

for d in (ORIGINALS_DIR, CUTOUTS_DIR, BACKGROUNDS_DIR, POSTERS_DIR, DATA_DIR):
    d.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_MB", "15")) * 1024 * 1024

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_VISION_MODEL = os.getenv("GEMINI_VISION_MODEL", "gemini-2.0-flash").strip()
GEMINI_IMAGE_MODEL = os.getenv("GEMINI_IMAGE_MODEL", "gemini-2.5-flash-image").strip()

_raw_bg_provider = os.getenv("BG_PROVIDER", "").strip().lower()
if _raw_bg_provider and _raw_bg_provider != "studio_procedural":
    BG_PROVIDER = _raw_bg_provider
elif GEMINI_API_KEY:
    BG_PROVIDER = "gemini_image"
else:
    BG_PROVIDER = "studio_procedural"
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
STABILITY_API_KEY = os.getenv("STABILITY_API_KEY", "").strip()
REMOVE_BG_API_KEY = os.getenv("REMOVE_BG_API_KEY", "").strip()

POSTER_DIMENSIONS = {
    "instagram_post": {"label": "Instagram Post", "width": 1080, "height": 1080},
    "instagram_portrait": {"label": "Instagram Portrait", "width": 1080, "height": 1350},
    "instagram_story": {"label": "Instagram Story", "width": 1080, "height": 1920},
    "facebook_post": {"label": "Facebook Post", "width": 1200, "height": 630},
    "linkedin_post": {"label": "LinkedIn Post", "width": 1200, "height": 627},
}

POSTER_CATEGORIES = [
    "Product Advertisement",
    "Fashion Advertisement",
    "Food Advertisement",
    "Electronics Advertisement",
    "Cosmetics Advertisement",
    "Shoe Advertisement",
    "Festival Sale",
    "Promotional Offer",
    "Luxury Product Advertisement",
]

VISUAL_STYLES = [
    "Premium Luxury",
    "Modern Minimal",
    "Bold Commercial",
    "Cinematic",
    "3D Advertising",
    "Colorful Creative",
    "Professional Studio",
]

COLOR_PALETTES = {
    "Blue": {"primary": "#0F3D91", "secondary": "#1E6BFF", "accent": "#5CE1E6", "text": "#FFFFFF"},
    "Black": {"primary": "#0B0D12", "secondary": "#1B202C", "accent": "#F59E0B", "text": "#FFFFFF"},
    "White": {"primary": "#F4F6FA", "secondary": "#E2E8F0", "accent": "#111827", "text": "#0F172A"},
    "Red": {"primary": "#8B0015", "secondary": "#E11D48", "accent": "#FDE047", "text": "#FFFFFF"},
    "Green": {"primary": "#064E3B", "secondary": "#10B981", "accent": "#A7F3D0", "text": "#FFFFFF"},
    "Purple": {"primary": "#3B0764", "secondary": "#7C3AED", "accent": "#F472B6", "text": "#FFFFFF"},
}

DESIGN_TEMPLATES = {
    "hero_center": {
        "label": "Hero Spotlight",
        "desc": "Centered product on glowing studio stage",
        "product_x": 0.50,
        "product_y": 0.56,
        "product_scale": 0.52,
    },
    "diagonal_dynamic": {
        "label": "Dynamic Sport / Sneaker",
        "desc": "Kinetic diagonal slash & oversized watermark",
        "product_x": 0.56,
        "product_y": 0.55,
        "product_scale": 0.58,
    },
    "split_editorial": {
        "label": "Editorial Split",
        "desc": "Left-aligned luxury copy, right product showcase",
        "product_x": 0.67,
        "product_y": 0.53,
        "product_scale": 0.52,
    },
    "minimal_podium": {
        "label": "Minimal Podium",
        "desc": "Clean gallery frame & grounded pedestal",
        "product_x": 0.50,
        "product_y": 0.54,
        "product_scale": 0.48,
    },
    "sale_burst": {
        "label": "Bold Promo Blast",
        "desc": "High-impact corner ribbons & conversion focus",
        "product_x": 0.52,
        "product_y": 0.58,
        "product_scale": 0.54,
    },
    "neon_cyber": {
        "label": "Tech & 3D Glow",
        "desc": "Futuristic HUD brackets & horizon grid",
        "product_x": 0.50,
        "product_y": 0.55,
        "product_scale": 0.53,
    },
}
