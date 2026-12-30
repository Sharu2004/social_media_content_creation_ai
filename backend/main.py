import io
import uuid
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps

from config import (
    ALLOWED_EXTENSIONS,
    ALLOWED_MIME_TYPES,
    BG_PROVIDER,
    COLOR_PALETTES,
    DESIGN_TEMPLATES,
    GEMINI_API_KEY,
    MAX_UPLOAD_BYTES,
    OPENAI_API_KEY,
    ORIGINALS_DIR,
    POSTER_CATEGORIES,
    POSTER_DIMENSIONS,
    REMOVE_BG_API_KEY,
    STABILITY_API_KEY,
    STORAGE_DIR,
    VISUAL_STYLES,
)
from models.schemas import (
    AnalyzeProductRequest,
    ComposePosterRequest,
    ComposePosterResponse,
    GenerateBackgroundRequest,
    GenerateBackgroundResponse,
    GenerateSocialKitRequest,
    GenerateSocialKitResponse,
    ProductAnalysisResult,
    RegeneratePosterRequest,
    RemoveBackgroundRequest,
    RemoveBackgroundResponse,
    UploadResponse,
)
from services.background_generation import generate_background
from services.background_removal import remove_background
from services.image_export import list_poster_history, record_poster_history, resolve_poster_file
from services.poster_composition import compose_poster
from services.product_analysis import analyze_product
from services.social_kit import generate_social_kit

app = FastAPI(title="SocialGen AI - Poster Studio API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/storage", StaticFiles(directory=str(STORAGE_DIR)), name="storage")


@app.get("/api/health")
async def health_check():
    return {
        "status": "ok",
        "providers": {
            "background_removal": "remove.bg" if REMOVE_BG_API_KEY else "rembg (local u2net)",
            "product_analysis": "gemini_vision" if GEMINI_API_KEY else "local_vision_analyzer",
            "background_generation": BG_PROVIDER,
            "cloud_keys_configured": {
                "gemini": bool(GEMINI_API_KEY),
                "openai": bool(OPENAI_API_KEY),
                "stability": bool(STABILITY_API_KEY),
                "remove_bg": bool(REMOVE_BG_API_KEY),
            },
        },
    }


@app.get("/api/poster/options")
async def get_poster_options():
    return {
        "categories": POSTER_CATEGORIES,
        "styles": VISUAL_STYLES,
        "dimensions": POSTER_DIMENSIONS,
        "colors": list(COLOR_PALETTES.keys()) + ["Custom"],
        "palettes": COLOR_PALETTES,
        "templates": DESIGN_TEMPLATES,
    }


@app.post("/api/poster/upload", response_model=UploadResponse)
async def upload_product_image(file: UploadFile = File(...)):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file extension '{ext}'. Allowed: JPG, JPEG, PNG, WEBP.",
        )
    if file.content_type and file.content_type.lower() not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported MIME type '{file.content_type}'. Allowed: image/jpeg, image/png, image/webp.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum allowed size ({MAX_UPLOAD_BYTES // (1024 * 1024)} MB).",
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img_raw:
            img = ImageOps.exif_transpose(img_raw)
            width, height = img.size
            fmt = (img.format or ext.lstrip(".")).upper()
            image_id = f"img_{uuid.uuid4().hex[:12]}"
            save_ext = ".png" if ext == ".png" else (".webp" if ext == ".webp" else ".jpg")
            out_path = ORIGINALS_DIR / f"{image_id}{save_ext}"
            if save_ext == ".jpg":
                img.convert("RGB").save(out_path, format="JPEG", quality=95)
            elif save_ext == ".webp":
                img.save(out_path, format="WEBP", quality=95)
            else:
                img.save(out_path, format="PNG")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid or corrupted image file: {exc}")

    return UploadResponse(
        image_id=image_id,
        filename=file.filename or out_path.name,
        original_url=f"/storage/originals/{out_path.name}",
        width=width,
        height=height,
        format=fmt,
        size_bytes=len(raw_bytes),
    )


@app.post("/api/poster/remove-background", response_model=RemoveBackgroundResponse)
async def api_remove_background(req: RemoveBackgroundRequest):
    try:
        cutout_id, cutout_path, w, h, provider = await remove_background(req.image_id, req.model_name)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Background removal failed: {exc}")

    return RemoveBackgroundResponse(
        image_id=req.image_id,
        cutout_id=cutout_id,
        cutout_url=f"/storage/cutouts/{cutout_path.name}",
        width=w,
        height=h,
        provider=provider,
    )


@app.post("/api/poster/analyze-product", response_model=ProductAnalysisResult)
async def api_analyze_product(req: AnalyzeProductRequest):
    try:
        return await analyze_product(
            image_id=req.image_id,
            cutout_id=req.cutout_id,
            product_name=req.product_name,
            brand_name=req.brand_name,
            product_description=req.product_description,
        )
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Product analysis failed: {exc}")


@app.post("/api/poster/generate-background", response_model=GenerateBackgroundResponse)
async def api_generate_background(req: GenerateBackgroundRequest):
    try:
        bg_id, bg_path, w, h, provider, palette = await generate_background(req)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Background generation failed: {exc}")

    return GenerateBackgroundResponse(
        background_id=bg_id,
        background_url=f"/storage/backgrounds/{bg_path.name}",
        width=w,
        height=h,
        provider=provider,
        palette=palette,
    )


@app.post("/api/poster/compose", response_model=ComposePosterResponse)
async def api_compose_poster(req: ComposePosterRequest):
    try:
        poster_id, poster_path, w, h, fmt = compose_poster(req)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Poster composition failed: {exc}")

    poster_url = f"/storage/posters/{poster_path.name}"
    download_url = f"/api/poster/download/{poster_id}?format={fmt}"
    entry = record_poster_history(
        poster_id=poster_id,
        poster_url=poster_url,
        download_url=download_url,
        width=w,
        height=h,
        fmt=fmt,
        metadata={
            "product_name": req.product_name,
            "brand_name": req.brand_name,
            "headline": req.headline,
            "category": req.category,
            "style": req.style,
            "size_key": req.size_key,
            "cutout_id": req.cutout_id,
            "background_id": req.background_id,
        },
    )
    return ComposePosterResponse(**entry)


@app.post("/api/poster/regenerate", response_model=ComposePosterResponse)
async def api_regenerate_poster(req: RegeneratePosterRequest):
    try:
        bg_id, _, _, _, _, _ = await generate_background(req.background_request)
        compose_req = req.compose_request.model_copy(update={"background_id": bg_id})
        poster_id, poster_path, w, h, fmt = compose_poster(compose_req)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Poster regeneration failed: {exc}")

    poster_url = f"/storage/posters/{poster_path.name}"
    download_url = f"/api/poster/download/{poster_id}?format={fmt}"
    entry = record_poster_history(
        poster_id=poster_id,
        poster_url=poster_url,
        download_url=download_url,
        width=w,
        height=h,
        fmt=fmt,
        metadata={
            "product_name": compose_req.product_name,
            "brand_name": compose_req.brand_name,
            "headline": compose_req.headline,
            "category": compose_req.category,
            "style": compose_req.style,
            "size_key": compose_req.size_key,
            "cutout_id": compose_req.cutout_id,
            "background_id": bg_id,
        },
    )
    return ComposePosterResponse(**entry)


@app.get("/api/poster/history")
async def api_poster_history():
    return {"items": list_poster_history()}


@app.post("/api/poster/generate-social-kit", response_model=GenerateSocialKitResponse)
async def api_generate_social_kit(req: GenerateSocialKitRequest):
    try:
        return await generate_social_kit(req)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Social kit generation failed: {exc}")


@app.get("/api/poster/download/{poster_id}")
async def api_download_poster(poster_id: str, format: Optional[str] = Query(default=None)):
    try:
        file_path = resolve_poster_file(poster_id, format)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    media = "image/jpeg" if file_path.suffix.lower() in (".jpg", ".jpeg") else "image/png"
    return FileResponse(
        path=str(file_path),
        media_type=media,
        filename=f"{poster_id}{file_path.suffix}",
    )
