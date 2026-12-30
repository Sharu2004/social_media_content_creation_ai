import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Hash,
  Loader2,
  Move,
  Palette,
  Redo2,
  RefreshCw,
  Share2,
  Sliders,
  Sparkles,
  Type,
  Undo2,
  Users,
} from "lucide-react";
import {
  ColorPalette,
  PosterDimension,
  PosterEditorState,
  SocialKitResponse,
} from "../types/poster";

interface StageEditorProps {
  dimension: PosterDimension;
  sizeKey: string;
  cutoutUrl: string;
  backgroundUrl: string;
  brandLogoUrl: string | null;
  palette: ColorPalette;
  editorState: PosterEditorState;
  canUndo: boolean;
  canRedo: boolean;
  isRegenerating: boolean;
  isSavingServer: boolean;
  generationStepText: string;
  onUpdateState: (patch: Partial<PosterEditorState>, recordHistory?: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  onRegenerateBackground: () => void;
  onChangeBgColor: (colorName: string, customColor?: string) => void;
  onSyncAndDownload: (format: "png" | "jpeg") => void;
  onBack: () => void;
  socialKit: SocialKitResponse | null;
  isGeneratingKit: boolean;
  targetAudience: string;
  audiencePainPoint: string;
  onChangeAudience: (field: "targetAudience" | "audiencePainPoint", value: string) => void;
  onRegenerateSocialKit: () => void;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, 2);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export const StageEditor: React.FC<StageEditorProps> = ({
  dimension,
  cutoutUrl,
  backgroundUrl,
  brandLogoUrl,
  palette,
  editorState,
  canUndo,
  canRedo,
  isRegenerating,
  isSavingServer,
  generationStepText,
  onUpdateState,
  onUndo,
  onRedo,
  onRegenerateBackground,
  onChangeBgColor,
  onSyncAndDownload,
  onBack,
  socialKit,
  isGeneratingKit,
  targetAudience,
  audiencePainPoint,
  onChangeAudience,
  onRegenerateSocialKit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const prodImgRef = useRef<HTMLImageElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const [imagesReady, setImagesReady] = useState(0);
  const [activeTab, setActiveTab] = useState<"product" | "text" | "style" | "postkit">("product");
  const [copiedField, setCopiedField] = useState<"caption" | "hashtags" | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      bgImgRef.current = img;
      setImagesReady((n) => n + 1);
    };
    img.src = backgroundUrl;
  }, [backgroundUrl]);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      prodImgRef.current = img;
      setImagesReady((n) => n + 1);
    };
    img.src = cutoutUrl;
  }, [cutoutUrl]);

  useEffect(() => {
    if (!brandLogoUrl) {
      logoImgRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      logoImgRef.current = img;
      setImagesReady((n) => n + 1);
    };
    img.src = brandLogoUrl;
  }, [brandLogoUrl]);

  const drawPoster = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = dimension.width;
    const H = dimension.height;
    const minDim = Math.min(W, H);
    const isLandscape = W > H;

    ctx.clearRect(0, 0, W, H);

    // 1. Background Layer
    if (bgImgRef.current) {
      ctx.drawImage(bgImgRef.current, 0, 0, W, H);
    } else {
      ctx.fillStyle = palette.primary;
      ctx.fillRect(0, 0, W, H);
    }

    // Optional live background tint override
    if (editorState.background_color_override) {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = editorState.background_color_override;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    const prodCx = W * editorState.product_x;
    const prodCy = H * editorState.product_y;

    // 2. Creative Decorative Elements & Design Template
    if (editorState.show_decorations && editorState.decoration_style !== "minimal") {
      ctx.save();
      const tpl = editorState.design_template || "hero_center";

      if (tpl === "diagonal_dynamic") {
        ctx.fillStyle = palette.accent;
        ctx.globalAlpha = 0.14;
        ctx.beginPath();
        ctx.moveTo(W * 0.12, H);
        ctx.lineTo(W * 0.36, H);
        ctx.lineTo(W * 0.88, 0);
        ctx.lineTo(W * 0.64, 0);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(W * 0.12, H);
        ctx.lineTo(W * 0.88, 0);
        ctx.stroke();

        const wmText = (editorState.brand_name || editorState.headline || "PRO").trim().toUpperCase().slice(0, 10);
        ctx.globalAlpha = 0.08;
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `800 ${Math.max(60, Math.round(minDim * 0.19))}px 'Inter', sans-serif`;
        ctx.textBaseline = "top";
        ctx.fillText(wmText, W * 0.06, H * 0.34);
      } else if (tpl === "split_editorial") {
        const divX = W * 0.44;
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        ctx.fillRect(0, 0, divX, H);
        ctx.strokeStyle = palette.accent;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(divX, H * 0.08);
        ctx.lineTo(divX, H * 0.92);
        ctx.stroke();
      } else if (tpl === "minimal_podium") {
        const pad = minDim * 0.035;
        ctx.strokeStyle = palette.accent;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 2;
        ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

        ctx.fillStyle = "rgba(255,255,255,0.11)";
        ctx.beginPath();
        ctx.ellipse(prodCx, prodCy + minDim * 0.22, W * 0.23, H * 0.032, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (tpl === "sale_burst") {
        ctx.fillStyle = palette.accent;
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(W * 0.28, 0);
        ctx.lineTo(0, H * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(W, H);
        ctx.lineTo(W * 0.72, H);
        ctx.lineTo(W, H * 0.78);
        ctx.closePath();
        ctx.fill();
      } else if (tpl === "neon_cyber") {
        const bLen = minDim * 0.08;
        const m = minDim * 0.04;
        ctx.strokeStyle = palette.accent;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 4;
        const corners: [number, number, number, number][] = [
          [m, m, 1, 1],
          [W - m, m, -1, 1],
          [m, H - m, 1, -1],
          [W - m, H - m, -1, -1],
        ];
        for (const [cx, cy, dx, dy] of corners) {
          ctx.beginPath();
          ctx.moveTo(cx + bLen * dx, cy);
          ctx.lineTo(cx, cy);
          ctx.lineTo(cx, cy + bLen * dy);
          ctx.stroke();
        }
        ctx.globalAlpha = 0.16;
        ctx.lineWidth = 2;
        const hy = H * 0.7;
        for (let i = -4; i <= 4; i++) {
          ctx.beginPath();
          ctx.moveTo(W / 2 + i * W * 0.08, hy);
          ctx.lineTo(W / 2 + i * W * 0.22, H);
          ctx.stroke();
        }
      }

      if (
        editorState.decoration_style === "studio_glow" ||
        editorState.decoration_style === "geometric"
      ) {
        ctx.strokeStyle = palette.accent;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(prodCx, prodCy, minDim * 0.3, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(prodCx, prodCy, minDim * 0.36, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
      if (
        editorState.decoration_style === "geometric" ||
        editorState.decoration_style === "bold_badge"
      ) {
        ctx.fillStyle = palette.accent;
        ctx.globalAlpha = 0.85;
        const barW = W * 0.012;
        ctx.fillRect(0, 0, barW, H * 0.22);
        ctx.fillRect(W - barW, H * 0.78, barW, H * 0.22);
      }
      ctx.restore();
    }

    // 3. Product Layer + Realistic Shadows
    if (prodImgRef.current) {
      const pImg = prodImgRef.current;
      const targetBox = minDim * Math.max(0.2, Math.min(0.95, editorState.product_scale));
      const scale = Math.min(targetBox / Math.max(pImg.width, 1), targetBox / Math.max(pImg.height, 1));
      const pw = pImg.width * scale;
      const ph = pImg.height * scale;
      const px = prodCx - pw / 2;
      const py = prodCy - ph / 2;

      // Grounded Contact Shadow
      if (editorState.show_contact_shadow && editorState.shadow_opacity > 0) {
        ctx.save();
        ctx.filter = `blur(${Math.max(8, Math.round(ph * 0.04))}px)`;
        ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.85, editorState.shadow_opacity)})`;
        ctx.beginPath();
        ctx.ellipse(prodCx, py + ph - ph * 0.02, pw * 0.36, Math.max(10, ph * 0.055), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Ambient Drop Shadow + Original Product Cutout
      ctx.save();
      if (editorState.shadow_opacity > 0) {
        ctx.shadowColor = `rgba(0, 0, 0, ${Math.min(0.9, editorState.shadow_opacity * 0.85)})`;
        ctx.shadowBlur = editorState.shadow_blur;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = editorState.shadow_offset_y;
      }
      ctx.drawImage(pImg, px, py, pw, ph);
      ctx.restore();
    }

    // 4. Typography & Promotional Elements
    const fontMap = {
      modern_sans: "'Inter', sans-serif",
      bold_impact: "'Oswald', Impact, sans-serif",
      editorial_serif: "'Playfair Display', Georgia, serif",
    };
    const fontFace = fontMap[editorState.font_family] || fontMap.modern_sans;
    const marginX = W * 0.065;
    const marginY = H * 0.055;

    // Brand Logo or Name
    if (logoImgRef.current) {
      const lImg = logoImgRef.current;
      const lh = minDim * 0.06;
      const lw = lImg.width * (lh / Math.max(lImg.height, 1));
      ctx.drawImage(lImg, marginX, marginY, lw, lh);
    } else if (editorState.brand_name.trim()) {
      ctx.save();
      ctx.font = `700 ${Math.max(18, Math.round(minDim * 0.026))}px ${fontFace}`;
      ctx.fillStyle = palette.accent;
      ctx.textBaseline = "top";
      ctx.fillText(editorState.brand_name.trim().toUpperCase(), marginX, marginY);
      ctx.restore();
    }

    // Discount Badge
    if (editorState.discount_percentage.trim()) {
      let disc = editorState.discount_percentage.trim();
      if (!disc.includes("%") && !disc.toLowerCase().includes("off")) {
        disc = `${disc}% OFF`;
      }
      ctx.save();
      const bSize = Math.max(18, Math.round(minDim * 0.028));
      ctx.font = `800 ${bSize}px ${fontFace}`;
      const tw = ctx.measureText(disc).width;
      const padX = minDim * 0.024;
      const padY = minDim * 0.014;
      const bw = tw + padX * 2;
      const bh = bSize + padY * 2;
      const bx = W - marginX - bw;
      const by = marginY;
      ctx.fillStyle = editorState.badge_color || "#EF4444";
      roundRect(ctx, bx, by, bw, bh, minDim * 0.018);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.textBaseline = "middle";
      ctx.fillText(disc, bx + padX, by + bh / 2);
      ctx.restore();
    }

    // Headline & Subtitle
    const headSize = Math.round(
      Math.max(28, minDim * (isLandscape ? 0.072 : 0.066)) * editorState.headline_size_scale
    );
    const subSize = Math.max(16, Math.round(minDim * 0.028));

    ctx.save();
    ctx.font = `800 ${headSize}px ${fontFace}`;
    ctx.textBaseline = "top";
    const headLines = wrapText(ctx, editorState.headline || "NEW ARRIVAL", W * (isLandscape ? 0.45 : 0.85));
    let curY = marginY + minDim * 0.075;
    for (const line of headLines) {
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.fillText(line, marginX + 2, curY + 3);
      ctx.fillStyle = editorState.headline_color || palette.text;
      ctx.fillText(line, marginX, curY);
      curY += headSize * 1.14;
    }

    if (editorState.subtitle.trim()) {
      curY += minDim * 0.01;
      ctx.font = `500 ${subSize}px ${fontFace}`;
      const subLines = wrapText(ctx, editorState.subtitle.trim(), W * (isLandscape ? 0.45 : 0.82));
      ctx.fillStyle = editorState.subtitle_color || palette.text;
      ctx.globalAlpha = 0.88;
      for (const line of subLines) {
        ctx.fillText(line, marginX, curY);
        curY += subSize * 1.3;
      }
    }
    ctx.restore();

    // Bottom Bar: CTA Button + Price + Website
    const bottomY = H - marginY;
    const ctaText = (editorState.cta_text || "SHOP NOW").trim().toUpperCase();
    ctx.save();
    const ctaFontSize = Math.max(18, Math.round(minDim * 0.027));
    ctx.font = `800 ${ctaFontSize}px ${fontFace}`;
    const cw = ctx.measureText(ctaText).width;
    const cpadX = minDim * 0.036;
    const cpadY = minDim * 0.018;
    const ctaW = cw + cpadX * 2;
    const ctaH = ctaFontSize + cpadY * 2;
    const ctaY = bottomY - ctaH - (editorState.website_or_contact.trim() ? minDim * 0.038 : 0);

    ctx.fillStyle = editorState.cta_bg_color || palette.accent;
    roundRect(ctx, marginX, ctaY, ctaW, ctaH, ctaH / 2);
    ctx.fill();

    ctx.fillStyle = editorState.cta_text_color || "#0F172A";
    ctx.textBaseline = "middle";
    ctx.fillText(ctaText, marginX + cpadX, ctaY + ctaH / 2);

    if (editorState.price.trim()) {
      const priceSize = Math.max(22, Math.round(minDim * 0.042));
      ctx.font = `800 ${priceSize}px ${fontFace}`;
      ctx.fillStyle = editorState.headline_color || palette.text;
      ctx.fillText(editorState.price.trim(), marginX + ctaW + minDim * 0.03, ctaY + ctaH / 2);
    }

    if (editorState.website_or_contact.trim()) {
      const webSize = Math.max(14, Math.round(minDim * 0.021));
      ctx.font = `500 ${webSize}px ${fontFace}`;
      ctx.fillStyle = editorState.subtitle_color || palette.text;
      ctx.globalAlpha = 0.85;
      ctx.textBaseline = "bottom";
      ctx.fillText(editorState.website_or_contact.trim(), marginX, bottomY);
    }
    ctx.restore();
  }, [dimension, editorState, palette]);

  useEffect(() => {
    drawPoster();
  }, [drawPoster, imagesReady]);

  // Drag-and-drop product positioning directly on canvas
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setIsDragging(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      origX: editorState.product_x,
      origY: editorState.product_y,
    };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDragging || !dragStartRef.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const dx = (e.clientX - dragStartRef.current.clientX) / rect.width;
    const dy = (e.clientY - dragStartRef.current.clientY) / rect.height;
    onUpdateState(
      {
        product_x: Math.max(0.1, Math.min(0.9, dragStartRef.current.origX + dx)),
        product_y: Math.max(0.1, Math.min(0.9, dragStartRef.current.origY + dy)),
      },
      false
    );
  };

  const handlePointerUp = () => {
    if (isDragging) {
      setIsDragging(false);
      // Commit final dragged position to undo stack
      onUpdateState({}, true);
    }
  };

  const handleClientExport = (fmt: "png" | "jpeg") => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const mime = fmt === "jpeg" ? "image/jpeg" : "image/png";
    const dataUrl = canvas.toDataURL(mime, 0.95);
    const link = document.createElement("a");
    link.download = `socialgen-poster-${dimension.width}x${dimension.height}.${fmt === "jpeg" ? "jpg" : "png"}`;
    link.href = dataUrl;
    link.click();
    // Also sync & save to backend history
    onSyncAndDownload(fmt);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Interactive Canvas Preview */}
      <div className="lg:col-span-7 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Move className="h-4 w-4 text-indigo-400" />
            <span>Drag product on canvas to reposition • {dimension.width}×{dimension.height}px</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo"
              className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo"
              className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
            >
              <Redo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onRegenerateBackground}
              disabled={isRegenerating}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/25 disabled:opacity-50"
            >
              {isRegenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Regenerate BG
            </button>
          </div>
        </div>

        <div className="relative flex items-center justify-center rounded-2xl border border-slate-800 bg-[#0d1017] p-4 min-h-[460px]">
          <canvas
            ref={canvasRef}
            width={dimension.width}
            height={dimension.height}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="max-h-[620px] max-w-full cursor-grab active:cursor-grabbing rounded-xl shadow-2xl border border-white/10"
            style={{ aspectRatio: `${dimension.width} / ${dimension.height}` }}
          />

          {isRegenerating && (
            <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-slate-950/75 backdrop-blur-sm">
              <Loader2 className="h-9 w-9 animate-spin text-indigo-400" />
              <p className="mt-3 text-sm font-medium text-white">{generationStepText || "Generating AI backdrop..."}</p>
            </div>
          )}
        </div>
      </div>

      {/* Right: Visual Editor Controls & Export */}
      <div className="lg:col-span-5 flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 h-fit">
        {/* Editor Tabs */}
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => setActiveTab("product")}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition-all ${
              activeTab === "product" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <Sliders className="h-3.5 w-3.5" /> Product
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("text")}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition-all ${
              activeTab === "text" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <Type className="h-3.5 w-3.5" /> Copy
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("style")}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition-all ${
              activeTab === "style" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <Palette className="h-3.5 w-3.5" /> Style
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("postkit")}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition-all ${
              activeTab === "postkit" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <Share2 className="h-3.5 w-3.5" /> Post Kit
          </button>
        </div>

        {activeTab === "product" && (
          <div className="space-y-4">
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-slate-300">Product Scale</span>
                <span className="font-mono text-slate-400">{Math.round(editorState.product_scale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.22}
                max={0.88}
                step={0.01}
                value={editorState.product_scale}
                onChange={(e) => onUpdateState({ product_scale: parseFloat(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-300">Position X</span>
                  <span className="font-mono text-slate-400">{Math.round(editorState.product_x * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={0.85}
                  step={0.01}
                  value={editorState.product_x}
                  onChange={(e) => onUpdateState({ product_x: parseFloat(e.target.value) })}
                  className="w-full accent-indigo-500"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-300">Position Y</span>
                  <span className="font-mono text-slate-400">{Math.round(editorState.product_y * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={0.85}
                  step={0.01}
                  value={editorState.product_y}
                  onChange={(e) => onUpdateState({ product_y: parseFloat(e.target.value) })}
                  className="w-full accent-indigo-500"
                />
              </div>
            </div>

            <div className="border-t border-slate-800 pt-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">Contact Shadow</span>
                <input
                  type="checkbox"
                  checked={editorState.show_contact_shadow}
                  onChange={(e) => onUpdateState({ show_contact_shadow: e.target.checked })}
                  className="h-4 w-4 accent-indigo-500"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-300">Shadow Opacity</span>
                  <span className="font-mono text-slate-400">{Math.round(editorState.shadow_opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={editorState.shadow_opacity}
                  onChange={(e) => onUpdateState({ shadow_opacity: parseFloat(e.target.value) })}
                  className="w-full accent-indigo-500"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-300">Shadow Blur</span>
                  <span className="font-mono text-slate-400">{editorState.shadow_blur}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={2}
                  value={editorState.shadow_blur}
                  onChange={(e) => onUpdateState({ shadow_blur: parseInt(e.target.value, 10) })}
                  className="w-full accent-indigo-500"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === "text" && (
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Headline</label>
              <input
                type="text"
                value={editorState.headline}
                onChange={(e) => onUpdateState({ headline: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Subtitle</label>
              <input
                type="text"
                value={editorState.subtitle}
                onChange={(e) => onUpdateState({ subtitle: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Discount Badge</label>
                <input
                  type="text"
                  value={editorState.discount_percentage}
                  onChange={(e) => onUpdateState({ discount_percentage: e.target.value })}
                  placeholder="30% OFF"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Price</label>
                <input
                  type="text"
                  value={editorState.price}
                  onChange={(e) => onUpdateState({ price: e.target.value })}
                  placeholder="$129"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs text-slate-300">CTA Text</label>
                <input
                  type="text"
                  value={editorState.cta_text}
                  onChange={(e) => onUpdateState({ cta_text: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Typography</label>
                <select
                  value={editorState.font_family}
                  onChange={(e) =>
                    onUpdateState({
                      font_family: e.target.value as PosterEditorState["font_family"],
                    })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm text-white"
                >
                  <option value="modern_sans">Modern Sans</option>
                  <option value="bold_impact">Bold Impact</option>
                  <option value="editorial_serif">Editorial Serif</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {activeTab === "style" && (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Ad Design Layout Template</label>
              <select
                value={editorState.design_template}
                onChange={(e) => {
                  const tpl = e.target.value as PosterEditorState["design_template"];
                  const presets: Record<string, { product_x: number; product_y: number; product_scale: number }> = {
                    hero_center: { product_x: 0.5, product_y: 0.56, product_scale: 0.52 },
                    diagonal_dynamic: { product_x: 0.56, product_y: 0.55, product_scale: 0.58 },
                    split_editorial: { product_x: 0.67, product_y: 0.53, product_scale: 0.52 },
                    minimal_podium: { product_x: 0.5, product_y: 0.54, product_scale: 0.48 },
                    sale_burst: { product_x: 0.52, product_y: 0.58, product_scale: 0.54 },
                    neon_cyber: { product_x: 0.5, product_y: 0.55, product_scale: 0.53 },
                  };
                  onUpdateState({ design_template: tpl, ...(presets[tpl] || {}) });
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                <option value="hero_center">Hero Spotlight</option>
                <option value="diagonal_dynamic">Dynamic Sport / Sneaker</option>
                <option value="split_editorial">Editorial Split</option>
                <option value="minimal_podium">Minimal Podium</option>
                <option value="sale_burst">Bold Promo Blast</option>
                <option value="neon_cyber">Tech & 3D Glow</option>
              </select>
            </div>

            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" /> Decorative Elements
              </span>
              <input
                type="checkbox"
                checked={editorState.show_decorations}
                onChange={(e) => onUpdateState({ show_decorations: e.target.checked })}
                className="h-4 w-4 accent-indigo-500"
              />
            </div>

            {editorState.show_decorations && (
              <div>
                <label className="mb-1 block text-xs text-slate-300">Decoration Style</label>
                <select
                  value={editorState.decoration_style}
                  onChange={(e) =>
                    onUpdateState({
                      decoration_style: e.target.value as PosterEditorState["decoration_style"],
                    })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="studio_glow">Studio Glow Rings</option>
                  <option value="geometric">Geometric + Accent Bars</option>
                  <option value="bold_badge">Bold Commercial Bars</option>
                  <option value="minimal">Minimal</option>
                </select>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs text-slate-300">Quick Background Color Theme</label>
              <div className="flex flex-wrap gap-2">
                {["Blue", "Black", "White", "Red", "Green", "Purple"].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onChangeBgColor(c)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      editorState.color_name === c
                        ? "border-indigo-500 bg-indigo-500/20 text-white"
                        : "border-slate-700 bg-slate-950 text-slate-300"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Headline</label>
                <input
                  type="color"
                  value={editorState.headline_color || palette.text}
                  onChange={(e) => onUpdateState({ headline_color: e.target.value })}
                  className="h-8 w-full cursor-pointer rounded border border-slate-700 bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">CTA Button</label>
                <input
                  type="color"
                  value={editorState.cta_bg_color || palette.accent}
                  onChange={(e) => onUpdateState({ cta_bg_color: e.target.value })}
                  className="h-8 w-full cursor-pointer rounded border border-slate-700 bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Badge</label>
                <input
                  type="color"
                  value={editorState.badge_color || "#EF4444"}
                  onChange={(e) => onUpdateState({ badge_color: e.target.value })}
                  className="h-8 w-full cursor-pointer rounded border border-slate-700 bg-slate-950"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === "postkit" && (
          <div className="space-y-4 max-h-[470px] overflow-y-auto pr-1">
            {/* Audience Input Refinement */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
                  <Users className="h-3.5 w-3.5" /> Product Audience Details
                </span>
                <button
                  type="button"
                  disabled={isGeneratingKit}
                  onClick={onRegenerateSocialKit}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/20 px-2.5 py-1 text-[11px] font-semibold text-indigo-300 hover:bg-indigo-500/30 disabled:opacity-50"
                >
                  {isGeneratingKit ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                  Update Kit
                </button>
              </div>
              <input
                type="text"
                value={targetAudience}
                onChange={(e) => onChangeAudience("targetAudience", e.target.value)}
                placeholder="Who is your target audience? (e.g., runners 18-35)"
                className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder-slate-500"
              />
              <input
                type="text"
                value={audiencePainPoint}
                onChange={(e) => onChangeAudience("audiencePainPoint", e.target.value)}
                placeholder="Key problem solved / buying trigger..."
                className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder-slate-500"
              />
            </div>

            {socialKit ? (
              <>
                {/* Caption / Description */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">Post Description (Caption)</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(socialKit.caption);
                        setCopiedField("caption");
                        setTimeout(() => setCopiedField(null), 1500);
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                    >
                      {copiedField === "caption" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      {copiedField === "caption" ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <p className="whitespace-pre-line text-xs leading-relaxed text-slate-300">
                    {socialKit.caption}
                  </p>
                </div>

                {/* Hashtags */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1 text-xs font-semibold text-white">
                      <Hash className="h-3.5 w-3.5 text-indigo-400" /> Hashtags
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(socialKit.hashtags.join(" "));
                        setCopiedField("hashtags");
                        setTimeout(() => setCopiedField(null), 1500);
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                    >
                      {copiedField === "hashtags" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      {copiedField === "hashtags" ? "Copied" : "Copy All"}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {socialKit.hashtags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Audience Questions */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2">
                  <span className="text-xs font-semibold text-white">Audience Targeting Checklist</span>
                  <div className="space-y-2">
                    {socialKit.audience_questions.map((item, idx) => (
                      <div key={idx} className="rounded-lg bg-slate-900/80 p-2 text-[11px]">
                        <div className="font-medium text-slate-200">{item.question}</div>
                        <div className="mt-0.5 text-slate-400">{item.suggestion}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* How to Post */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2">
                  <span className="text-xs font-semibold text-white">
                    How to Post ({dimension.label})
                  </span>
                  <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-slate-300">
                    {socialKit.posting_steps.map((step, i) => (
                      <li key={i} className="leading-relaxed">
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Which Options to Turn ON */}
                {socialKit.posting_options_to_enable?.length > 0 && (
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 space-y-2">
                    <span className="text-xs font-semibold text-emerald-300">
                      Options to Turn ON When Posting
                    </span>
                    <div className="space-y-1.5">
                      {socialKit.posting_options_to_enable.map((opt, idx) => (
                        <div key={idx} className="flex items-start justify-between gap-2 rounded-lg bg-slate-900/80 p-2 text-[11px]">
                          <div>
                            <div className="font-semibold text-white">{opt.option}</div>
                            <div className="text-slate-400">{opt.reason}</div>
                          </div>
                          <span className="shrink-0 rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            {opt.setting}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center text-xs text-slate-400">
                {isGeneratingKit ? "Generating social caption, hashtags & posting guide..." : "Click Update Kit to generate your post kit."}
              </div>
            )}
          </div>
        )}

        {/* Export & Navigation */}
        <div className="mt-2 border-t border-slate-800 pt-4 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isSavingServer}
              onClick={() => handleClientExport("png")}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <Download className="h-4 w-4" /> Download PNG
            </button>
            <button
              type="button"
              disabled={isSavingServer}
              onClick={() => handleClientExport("jpeg")}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Download className="h-4 w-4" /> Download JPEG
            </button>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Customize Design
          </button>
        </div>
      </div>
    </div>
  );
};
