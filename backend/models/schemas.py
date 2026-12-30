from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class UploadResponse(BaseModel):
    image_id: str
    filename: str
    original_url: str
    width: int
    height: int
    format: str
    size_bytes: int


class RemoveBackgroundRequest(BaseModel):
    image_id: str
    model_name: str = "u2net"


class RemoveBackgroundResponse(BaseModel):
    image_id: str
    cutout_id: str
    cutout_url: str
    width: int
    height: int
    provider: str


class AnalyzeProductRequest(BaseModel):
    image_id: str
    cutout_id: Optional[str] = None
    product_name: Optional[str] = None
    brand_name: Optional[str] = None
    product_description: Optional[str] = None


class ProductAnalysisResult(BaseModel):
    product_category: str
    dominant_colors: List[str]
    product_shape: str
    visual_features: List[str]
    recommended_style: str
    suggested_headline: str
    suggested_subtitle: str
    provider: str


class GenerateBackgroundRequest(BaseModel):
    category: str = "Product Advertisement"
    style: str = "Premium Luxury"
    background_mode: str = "ai_generated"  # ai_generated | gradient | solid | custom
    color_name: str = "Blue"
    custom_color: Optional[str] = None
    custom_secondary_color: Optional[str] = None
    custom_background_id: Optional[str] = None
    size_key: str = "instagram_post"
    product_category_hint: Optional[str] = None
    product_colors: Optional[List[str]] = None
    user_prompt: Optional[str] = None
    seed: Optional[int] = None
    provider: Optional[str] = None


class GenerateBackgroundResponse(BaseModel):
    background_id: str
    background_url: str
    width: int
    height: int
    provider: str
    palette: Dict[str, str]


class ComposePosterRequest(BaseModel):
    cutout_id: str
    background_id: str
    size_key: str = "instagram_post"
    category: str = "Product Advertisement"
    style: str = "Premium Luxury"
    color_name: str = "Blue"
    custom_color: Optional[str] = None

    # Product & Promotional Text
    product_name: str = ""
    brand_name: str = ""
    product_description: str = ""
    headline: str = ""
    subtitle: str = ""
    discount_percentage: Optional[str] = None
    price: Optional[str] = None
    cta_text: str = "SHOP NOW"
    website_or_contact: Optional[str] = None
    brand_logo_id: Optional[str] = None

    # Layout & Visual Editor Overrides
    product_x: float = 0.5  # normalized 0..1 center X
    product_y: float = 0.56  # normalized 0..1 center Y
    product_scale: float = 0.52  # normalized relative to min(W, H)
    shadow_opacity: float = 0.55
    shadow_blur: int = 28
    shadow_offset_y: int = 24
    show_contact_shadow: bool = True
    show_decorations: bool = True
    decoration_style: str = "studio_glow"  # studio_glow | geometric | minimal | bold_badge
    design_template: str = "hero_center"  # hero_center | diagonal_dynamic | split_editorial | minimal_podium | sale_burst | neon_cyber
    font_family: str = "modern_sans"  # modern_sans | bold_impact | editorial_serif
    headline_color: Optional[str] = None
    subtitle_color: Optional[str] = None
    cta_bg_color: Optional[str] = None
    cta_text_color: Optional[str] = None
    badge_color: Optional[str] = None
    output_format: str = "png"  # png | jpeg


class ComposePosterResponse(BaseModel):
    poster_id: str
    poster_url: str
    download_url: str
    width: int
    height: int
    format: str
    created_at: str
    metadata: Dict[str, Any] = Field(default_factory=dict)


class RegeneratePosterRequest(BaseModel):
    poster_id: Optional[str] = None
    background_request: GenerateBackgroundRequest
    compose_request: ComposePosterRequest


class GenerateSocialKitRequest(BaseModel):
    product_name: str = ""
    brand_name: str = ""
    product_description: str = ""
    category: str = "Product Advertisement"
    style: str = "Premium Luxury"
    headline: str = ""
    subtitle: str = ""
    discount_percentage: Optional[str] = None
    price: Optional[str] = None
    cta_text: str = "SHOP NOW"
    website_or_contact: Optional[str] = None
    size_key: str = "instagram_post"
    target_audience: Optional[str] = None
    audience_pain_point: Optional[str] = None
    user_prompt: Optional[str] = None


class AudiencePromptItem(BaseModel):
    question: str
    suggestion: str


class PostingOptionItem(BaseModel):
    option: str
    setting: str
    reason: str


class GenerateSocialKitResponse(BaseModel):
    caption: str
    hashtags: List[str]
    target_audience_summary: str
    audience_questions: List[AudiencePromptItem]
    posting_steps: List[str]
    posting_options_to_enable: List[PostingOptionItem]
    provider: str

