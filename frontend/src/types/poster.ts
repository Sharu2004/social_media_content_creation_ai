export interface PosterDimension {
  label: string;
  width: number;
  height: number;
}

export interface ColorPalette {
  primary: string;
  secondary: string;
  accent: string;
  text: string;
}

export interface DesignTemplate {
  label: string;
  desc: string;
  product_x: number;
  product_y: number;
  product_scale: number;
}

export interface PosterOptions {
  categories: string[];
  styles: string[];
  dimensions: Record<string, PosterDimension>;
  colors: string[];
  palettes: Record<string, ColorPalette>;
  templates?: Record<string, DesignTemplate>;
}

export interface UploadResponse {
  image_id: string;
  filename: string;
  original_url: string;
  width: number;
  height: number;
  format: string;
  size_bytes: number;
}

export interface RemoveBackgroundResponse {
  image_id: string;
  cutout_id: string;
  cutout_url: string;
  width: number;
  height: number;
  provider: string;
}

export interface ProductAnalysisResult {
  product_category: string;
  dominant_colors: string[];
  product_shape: string;
  visual_features: string[];
  recommended_style: string;
  suggested_headline: string;
  suggested_subtitle: string;
  provider: string;
}

export interface GenerateBackgroundResponse {
  background_id: string;
  background_url: string;
  width: number;
  height: number;
  provider: string;
  palette: ColorPalette;
}

export interface PosterEditorState {
  // Product placement
  product_x: number;
  product_y: number;
  product_scale: number;
  // Shadow
  shadow_opacity: number;
  shadow_blur: number;
  shadow_offset_y: number;
  show_contact_shadow: boolean;
  // Decorations
  show_decorations: boolean;
  decoration_style: "studio_glow" | "geometric" | "minimal" | "bold_badge";
  design_template: "hero_center" | "diagonal_dynamic" | "split_editorial" | "minimal_podium" | "sale_burst" | "neon_cyber";
  // Typography & Text
  headline: string;
  subtitle: string;
  brand_name: string;
  discount_percentage: string;
  price: string;
  cta_text: string;
  website_or_contact: string;
  font_family: "modern_sans" | "bold_impact" | "editorial_serif";
  headline_size_scale: number;
  headline_color: string;
  subtitle_color: string;
  cta_bg_color: string;
  cta_text_color: string;
  badge_color: string;
  // Background override
  background_color_override: string;
  color_name: string;
  custom_color: string;
}

export interface ComposePosterResponse {
  poster_id: string;
  poster_url: string;
  download_url: string;
  width: number;
  height: number;
  format: string;
  created_at: string;
  metadata: Record<string, unknown>;
}

export interface AudiencePromptItem {
  question: string;
  suggestion: string;
}

export interface PostingOptionItem {
  option: string;
  setting: string;
  reason: string;
}

export interface SocialKitResponse {
  caption: string;
  hashtags: string[];
  target_audience_summary: string;
  audience_questions: AudiencePromptItem[];
  posting_steps: string[];
  posting_options_to_enable: PostingOptionItem[];
  provider: string;
}

