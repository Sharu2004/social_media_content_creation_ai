import {
  ComposePosterResponse,
  GenerateBackgroundResponse,
  PosterOptions,
  ProductAnalysisResult,
  RemoveBackgroundResponse,
  SocialKitResponse,
  UploadResponse,
} from "../types/poster";

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) message = data.detail;
    } catch {
      // ignore parse errors
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export async function fetchHealth() {
  const res = await fetch("/api/health");
  return handleResponse<{ status: string; providers: Record<string, unknown> }>(res);
}

export async function fetchPosterOptions(): Promise<PosterOptions> {
  const res = await fetch("/api/poster/options");
  return handleResponse<PosterOptions>(res);
}

export async function uploadProductImage(file: File): Promise<UploadResponse> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/poster/upload", { method: "POST", body: form });
  return handleResponse<UploadResponse>(res);
}

export async function removeBackground(imageId: string, modelName = "u2net"): Promise<RemoveBackgroundResponse> {
  const res = await fetch("/api/poster/remove-background", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image_id: imageId, model_name: modelName }),
  });
  return handleResponse<RemoveBackgroundResponse>(res);
}

export async function analyzeProduct(payload: {
  image_id: string;
  cutout_id?: string;
  product_name?: string;
  brand_name?: string;
  product_description?: string;
}): Promise<ProductAnalysisResult> {
  const res = await fetch("/api/poster/analyze-product", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<ProductAnalysisResult>(res);
}

export async function generateBackground(payload: {
  category: string;
  style: string;
  background_mode: string;
  color_name: string;
  custom_color?: string;
  custom_background_id?: string;
  size_key: string;
  product_category_hint?: string;
  product_colors?: string[];
  user_prompt?: string;
  seed?: number;
}): Promise<GenerateBackgroundResponse> {
  const res = await fetch("/api/poster/generate-background", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<GenerateBackgroundResponse>(res);
}

export async function composePoster(payload: Record<string, unknown>): Promise<ComposePosterResponse> {
  const res = await fetch("/api/poster/compose", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<ComposePosterResponse>(res);
}

export async function regeneratePoster(payload: {
  background_request: Record<string, unknown>;
  compose_request: Record<string, unknown>;
}): Promise<ComposePosterResponse> {
  const res = await fetch("/api/poster/regenerate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<ComposePosterResponse>(res);
}

export async function fetchPosterHistory(): Promise<{ items: ComposePosterResponse[] }> {
  const res = await fetch("/api/poster/history");
  return handleResponse<{ items: ComposePosterResponse[] }>(res);
}

export async function generateSocialKit(payload: Record<string, unknown>): Promise<SocialKitResponse> {
  const res = await fetch("/api/poster/generate-social-kit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<SocialKitResponse>(res);
}
