import {
  ColorPalette,
  PosterDimension,
  PosterEditorState,
  ProductAnalysisResult,
  SocialKitResponse,
} from "../types/poster";

export function localReadImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 800, height: img.naturalHeight || 800 });
    img.onerror = () => reject(new Error("Could not decode uploaded image."));
    img.src = url;
  });
}

/**
 * Lightweight in-browser background removal for solid/light studio backgrounds
 * when no Python rembg backend is running. Preserves existing alpha if already PNG.
 */
export function localIsolateProduct(imageUrl: string): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || 800;
      const h = img.naturalHeight || 800;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas not supported"));
      ctx.drawImage(img, 0, 0, w, h);

      const frame = ctx.getImageData(0, 0, w, h);
      const data = frame.data;

      // Check if image already has transparency
      let hasAlpha = false;
      for (let i = 3; i < data.length; i += 16) {
        if (data[i] < 245) {
          hasAlpha = true;
          break;
        }
      }

      if (!hasAlpha) {
        // Sample corner pixels as background reference
        const corners = [
          0,
          (w - 1) * 4,
          (h - 1) * w * 4,
          ((h - 1) * w + (w - 1)) * 4,
        ];
        let br = 0, bg = 0, bb = 0;
        for (const idx of corners) {
          br += data[idx];
          bg += data[idx + 1];
          bb += data[idx + 2];
        }
        br /= corners.length;
        bg /= corners.length;
        bb /= corners.length;

        const threshold = 42;
        for (let i = 0; i < data.length; i += 4) {
          const dist = Math.sqrt(
            (data[i] - br) ** 2 + (data[i + 1] - bg) ** 2 + (data[i + 2] - bb) ** 2
          );
          if (dist < threshold) {
            data[i + 3] = 0;
          } else if (dist < threshold + 18) {
            data[i + 3] = Math.round(((dist - threshold) / 18) * 255);
          }
        }
        ctx.putImageData(frame, 0, 0);
      }

      resolve({ dataUrl: canvas.toDataURL("image/png"), width: w, height: h });
    };
    img.onerror = () => reject(new Error("Failed to process image locally."));
    img.src = imageUrl;
  });
}

export function localAnalyzeProduct(productName: string, productDescription: string): ProductAnalysisResult {
  const text = `${productName} ${productDescription}`.toLowerCase();
  let category = "Product Advertisement";
  let style = "Professional Studio";
  if (/(shoe|sneaker|boot|trainer|footwear)/.test(text)) {
    category = "Shoe Advertisement";
    style = "Bold Commercial";
  } else if (/(watch|perfume|jewelry|luxury|gold)/.test(text)) {
    category = "Luxury Product Advertisement";
    style = "Premium Luxury";
  } else if (/(serum|cream|lipstick|cosmetic|skincare)/.test(text)) {
    category = "Cosmetics Advertisement";
    style = "Modern Minimal";
  } else if (/(phone|laptop|headphone|camera|tech|rc|car)/.test(text)) {
    category = "Electronics Advertisement";
    style = "3D Advertising";
  } else if (/(shirt|jacket|dress|hoodie|fashion)/.test(text)) {
    category = "Fashion Advertisement";
    style = "Cinematic";
  } else if (/(coffee|burger|drink|snack|food)/.test(text)) {
    category = "Food Advertisement";
    style = "Colorful Creative";
  }

  return {
    product_category: category,
    dominant_colors: ["#1E40AF", "#F8FAFC", "#F59E0B"],
    product_shape: "Balanced silhouette",
    visual_features: ["In-memory browser studio cutout", "Color-matched backdrop ready"],
    recommended_style: style,
    suggested_headline: (productName || "NEW ARRIVAL").trim().toUpperCase().slice(0, 28),
    suggested_subtitle: productDescription.trim().slice(0, 64) || "Designed to stand out in every detail.",
    provider: "browser_local_memory",
  };
}

export function localGenerateBackgroundDataUrl(params: {
  width: number;
  height: number;
  palette: ColorPalette;
  mode: string;
  userPrompt?: string;
  customBgUrl?: string | null;
}): Promise<string> {
  return new Promise((resolve) => {
    const { width: W, height: H, palette, mode, userPrompt = "", customBgUrl } = params;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d")!;

    if (mode === "custom" && customBgUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, W, H);
        resolve(canvas.toDataURL("image/png"));
      };
      img.onerror = () => {
        ctx.fillStyle = palette.primary;
        ctx.fillRect(0, 0, W, H);
        resolve(canvas.toDataURL("image/png"));
      };
      img.src = customBgUrl;
      return;
    }

    if (mode === "solid") {
      ctx.fillStyle = palette.primary;
      ctx.fillRect(0, 0, W, H);
      resolve(canvas.toDataURL("image/png"));
      return;
    }

    // Gradient or AI-studio procedural in-memory backdrop
    const grad = ctx.createRadialGradient(W * 0.5, H * 0.44, W * 0.05, W * 0.5, H * 0.5, W * 0.72);
    grad.addColorStop(0, palette.secondary);
    grad.addColorStop(1, palette.primary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const p = userPrompt.toLowerCase();
    if (/(toy|shop|store|shelf|mall)/.test(p)) {
      ctx.save();
      ctx.filter = "blur(12px)";
      const cols = ["rgba(239,68,68,0.28)", "rgba(250,204,21,0.28)", "rgba(56,189,248,0.28)", "rgba(168,85,247,0.28)"];
      for (const sy of [0.22, 0.38, 0.54]) {
        ctx.fillStyle = "rgba(255,235,190,0.16)";
        ctx.fillRect(W * 0.05, H * sy, W * 0.28, 8);
        ctx.fillRect(W * 0.67, H * sy, W * 0.28, 8);
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = cols[i % cols.length];
          ctx.fillRect(W * (0.07 + i * 0.06), H * sy - 38, 28, 36);
          ctx.fillRect(W * (0.69 + i * 0.06), H * sy - 38, 28, 36);
        }
      }
      ctx.restore();
    }

    if (/(dull|dark|dim|moody|muted)/.test(p)) {
      ctx.fillStyle = "rgba(8, 10, 16, 0.45)";
      ctx.fillRect(0, 0, W, H);
    }

    if (/(spot|sopt|spotlight|beam|focus)/.test(p)) {
      ctx.save();
      ctx.fillStyle = "rgba(255, 252, 235, 0.24)";
      ctx.beginPath();
      ctx.moveTo(W * 0.43, 0);
      ctx.lineTo(W * 0.57, 0);
      ctx.lineTo(W * 0.84, H * 0.78);
      ctx.lineTo(W * 0.16, H * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Horizon line
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.69);
    ctx.lineTo(W, H * 0.69);
    ctx.stroke();

    resolve(canvas.toDataURL("image/png"));
  });
}

export function localGenerateSocialKit(params: {
  productName: string;
  brandName: string;
  productDescription: string;
  category: string;
  style: string;
  headline: string;
  discountPercentage: string;
  price: string;
  ctaText: string;
  websiteOrContact: string;
  dimension: PosterDimension;
  targetAudience: string;
  audiencePainPoint: string;
}): SocialKitResponse {
  const prod = params.productName.trim() || params.headline.trim() || "our latest release";
  const brand = params.brandName.trim();
  const desc = params.productDescription.trim();
  const offer = [params.discountPercentage.trim(), params.price.trim() ? `Now ${params.price.trim()}` : ""]
    .filter(Boolean)
    .join(" • ");
  const cta = (params.ctaText || "SHOP NOW").trim();

  const caption = [
    params.headline ? `${params.headline.trim()} ✨` : "",
    `Meet ${prod}${brand ? ` by ${brand}` : ""}${desc ? ` — ${desc}` : "."}`,
    offer ? `🔥 ${offer}` : "",
    params.websiteOrContact
      ? `👉 ${cta} at ${params.websiteOrContact.trim()}`
      : `👉 ${cta} — link in bio / DM to order!`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const slug = (s: string) => `#${s.replace(/[^a-zA-Z0-9]/g, "")}`;
  const hashtags = [
    "#NewArrival",
    "#ProductLaunch",
    "#ShopNow",
    "#TrendingNow",
    "#BestDeals",
    brand ? slug(brand) : "",
    params.productName ? slug(params.productName) : "",
    params.discountPercentage ? "#SpecialOffer" : "#MustHave",
  ].filter((t) => t.length > 2);

  const audience =
    params.targetAudience.trim() ||
    `Shoppers interested in ${params.category.replace(" Advertisement", "").toLowerCase()} looking for ${params.style.toLowerCase()} quality.`;

  return {
    caption,
    hashtags,
    target_audience_summary: audience,
    audience_questions: [
      { question: "Who is your primary buyer (age, lifestyle, location)?", suggestion: audience },
      {
        question: "What key problem or desire does this product solve?",
        suggestion: params.audiencePainPoint.trim() || desc || "Delivers standout design and everyday value.",
      },
      {
        question: "What motivates them to click today?",
        suggestion: params.discountPercentage
          ? `Urgency from '${params.discountPercentage}' and '${cta}' CTA.`
          : `Visual appeal + direct '${cta}' call-to-action.`,
      },
      {
        question: "Which format & placement fits best?",
        suggestion: `${params.dimension.label} (${params.dimension.width}×${params.dimension.height}px)`,
      },
    ],
    posting_steps: [
      `Download your poster as PNG (${params.dimension.width}×${params.dimension.height}) for crisp typography.`,
      "Paste the generated description and keep the hook in the first 2 lines.",
      "Add the hashtags at the end of the caption (or first comment on Instagram).",
      "Reply to early comments within 30 minutes to boost organic reach.",
    ],
    posting_options_to_enable: [
      { option: "Alt Text / Accessibility", setting: "Turn ON", reason: `Add '${prod}' description for search & accessibility.` },
      { option: "Tag Products / Shop", setting: params.price ? "Turn ON" : "Optional", reason: "Lets viewers tap directly to view price." },
      { option: "High-Quality Upload (HD)", setting: "Turn ON", reason: "Keeps poster text sharp after upload." },
      { option: "Location Tag", setting: "Turn ON", reason: "Boosts local feed discovery." },
    ],
    provider: "browser_local_memory",
  };
}

export function localComposePosterDataUrl(params: {
  dimension: PosterDimension;
  cutoutUrl: string;
  backgroundUrl: string;
  palette: ColorPalette;
  editorState: PosterEditorState;
}): Promise<string> {
  return new Promise((resolve) => {
    const { width: W, height: H } = params.dimension;
    const minDim = Math.min(W, H);
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d")!;

    const bg = new Image();
    const prod = new Image();
    let loaded = 0;

    const render = () => {
      loaded += 1;
      if (loaded < 2) return;
      ctx.drawImage(bg, 0, 0, W, H);

      const cx = W * params.editorState.product_x;
      const cy = H * params.editorState.product_y;
      const box = minDim * params.editorState.product_scale;
      const s = Math.min(box / Math.max(prod.width, 1), box / Math.max(prod.height, 1));
      const pw = prod.width * s;
      const ph = prod.height * s;

      if (params.editorState.show_contact_shadow) {
        ctx.save();
        ctx.filter = "blur(14px)";
        ctx.fillStyle = "rgba(0,0,0,0.55)";
        ctx.beginPath();
        ctx.ellipse(cx, cy + ph / 2, pw * 0.36, Math.max(10, ph * 0.055), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.drawImage(prod, cx - pw / 2, cy - ph / 2, pw, ph);

      const mx = W * 0.065;
      const my = H * 0.055;
      if (params.editorState.brand_name) {
        ctx.fillStyle = params.palette.accent;
        ctx.font = `700 ${Math.max(18, Math.round(minDim * 0.026))}px Inter, sans-serif`;
        ctx.textBaseline = "top";
        ctx.fillText(params.editorState.brand_name.toUpperCase(), mx, my);
      }

      ctx.fillStyle = params.palette.text;
      ctx.font = `800 ${Math.max(28, Math.round(minDim * 0.065))}px Inter, sans-serif`;
      ctx.fillText(params.editorState.headline || "NEW ARRIVAL", mx, my + minDim * 0.075);

      if (params.editorState.subtitle) {
        ctx.globalAlpha = 0.88;
        ctx.font = `500 ${Math.max(16, Math.round(minDim * 0.027))}px Inter, sans-serif`;
        ctx.fillText(params.editorState.subtitle, mx, my + minDim * 0.16);
        ctx.globalAlpha = 1;
      }

      resolve(canvas.toDataURL("image/png"));
    };

    bg.onload = render;
    bg.onerror = render;
    prod.onload = render;
    prod.onerror = render;
    bg.src = params.backgroundUrl;
    prod.src = params.cutoutUrl;
  });
}
