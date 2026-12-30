import {
  ComposePosterResponse,
  GenerateBackgroundResponse,
  PosterOptions,
  ProductAnalysisResult,
  RemoveBackgroundResponse,
  SocialKitResponse,
  UploadResponse,
} from "../types/poster";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export function resolveApiUrl(path: string): string {
  if (!path) return path;
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("data:")) {
    return path;
  }
  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

async function handleResponse<T>(res: Response): Promise<T> {
  const ct = res.headers.get("content-type") || "";
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    if (ct.includes("application/json")) {
      try {
        const data = await res.json();
        if (data?.detail) message = data.detail;
      } catch {
        // ignore parse errors
      }
    }
    throw new Error(message);
  }
  if (!ct.includes("application/json")) {
    throw new Error("Backend API is not connected (received HTML instead of JSON).");
  }
  return res.json() as Promise<T>;
}

export async function fetchHealth() {
  const res = await fetch(resolveApiUrl("/api/health"));
  return handleResponse<{ status: string; providers: Record<string, unknown> }>(res);
}

export async function fetchPosterOptions(): Promise<PosterOptions> {
  const res = await fetch(resolveApiUrl("/api/poster/options"));
  return handleResponse<PosterOptions>(res);
}

export async function uploadProductImage(file: File): Promise<UploadResponse> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(resolveApiUrl("/api/poster/upload"), { method: "POST", body: form });
  const data = await handleResponse<UploadResponse>(res);
  return { ...data, original_url: resolveApiUrl(data.original_url) };
}

export async function removeBackground(imageId: string, modelName = "u2net"): Promise<RemoveBackgroundResponse> {
  const res = await fetch(resolveApiUrl("/api/poster/remove-background"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image_id: imageId, model_name: modelName }),
  });
  const data = await handleResponse<RemoveBackgroundResponse>(res);
  return { ...data, cutout_url: resolveApiUrl(data.cutout_url) };
}

export async function analyzeProduct(payload: {
  image_id: string;
  cutout_id?: string;
  product_name?: string;
  brand_name?: string;
  product_description?: string;
}): Promise<ProductAnalysisResult> {
  const res = await fetch(resolveApiUrl("/api/poster/analyze-product"), {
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
  const res = await fetch(resolveApiUrl("/api/poster/generate-background"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await handleResponse<GenerateBackgroundResponse>(res);
  return { ...data, background_url: resolveApiUrl(data.background_url) };
}

export async function composePoster(payload: Record<string, unknown>): Promise<ComposePosterResponse> {
  const res = await fetch(resolveApiUrl("/api/poster/compose"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await handleResponse<ComposePosterResponse>(res);
  return {
    ...data,
    poster_url: resolveApiUrl(data.poster_url),
    download_url: resolveApiUrl(data.download_url),
  };
}

export async function regeneratePoster(payload: {
  background_request: Record<string, unknown>;
  compose_request: Record<string, unknown>;
}): Promise<ComposePosterResponse> {
  const res = await fetch(resolveApiUrl("/api/poster/regenerate"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await handleResponse<ComposePosterResponse>(res);
  return {
    ...data,
    poster_url: resolveApiUrl(data.poster_url),
    download_url: resolveApiUrl(data.download_url),
  };
}

export async function fetchPosterHistory(): Promise<{ items: ComposePosterResponse[] }> {
  const res = await fetch(resolveApiUrl("/api/poster/history"));
  const data = await handleResponse<{ items: ComposePosterResponse[] }>(res);
  return {
    items: data.items.map((item) => ({
      ...item,
      poster_url: resolveApiUrl(item.poster_url),
      download_url: resolveApiUrl(item.download_url),
    })),
  };
}

export async function generateSocialKit(payload: Record<string, unknown>): Promise<SocialKitResponse> {
  const res = await fetch(resolveApiUrl("/api/poster/generate-social-kit"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<SocialKitResponse>(res);
}
