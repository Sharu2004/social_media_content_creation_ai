import React, { useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Hash,
  ImagePlus,
  Loader2,
  Sliders,
  Sparkles,
  ToggleRight,
  Upload,
  Wand2,
} from "lucide-react";
import { resolveApiUrl } from "../api/posterApi";
import {
  ComposePosterResponse,
  PosterEditorState,
  PosterOptions,
  ProductAnalysisResult,
  RemoveBackgroundResponse,
  SocialKitResponse,
  UploadResponse,
} from "../types/poster";

interface SingleFormStudioProps {
  options: PosterOptions;
  uploadData: UploadResponse | null;
  cutoutData: RemoveBackgroundResponse | null;
  analysisData: ProductAnalysisResult | null;
  composedPoster: ComposePosterResponse | null;
  socialKit: SocialKitResponse | null;
  brandLogoUrl: string | null;
  customBgUrl: string | null;
  // Form fields
  userPrompt: string;
  productName: string;
  brandName: string;
  productDescription: string;
  headline: string;
  subtitle: string;
  discountPercentage: string;
  price: string;
  ctaText: string;
  websiteOrContact: string;
  targetAudience: string;
  audiencePainPoint: string;
  category: string;
  style: string;
  designTemplate: PosterEditorState["design_template"];
  backgroundMode: string;
  colorName: string;
  customColor: string;
  sizeKey: string;
  // Toggles
  enableContactShadow: boolean;
  enableDecorations: boolean;
  enableSocialKit: boolean;
  // Loading states
  isUploading: boolean;
  isRemovingBg: boolean;
  isGenerating: boolean;
  genStepText: string;
  // Callbacks
  onUploadFile: (file: File) => void;
  onUploadLogo: (file: File) => void;
  onUploadCustomBg: (file: File) => void;
  onChangeField: (field: string, value: string) => void;
  onToggleOption: (field: "shadow" | "decorations" | "socialKit", value: boolean) => void;
  onGenerateAll: () => void;
  onOpenFullEditor: () => void;
}

export const SingleFormStudio: React.FC<SingleFormStudioProps> = ({
  options,
  uploadData,
  cutoutData,
  composedPoster,
  socialKit,
  brandLogoUrl,
  customBgUrl,
  userPrompt,
  productName,
  brandName,
  productDescription,
  headline,
  subtitle,
  discountPercentage,
  price,
  ctaText,
  websiteOrContact,
  targetAudience,
  audiencePainPoint,
  category,
  style,
  designTemplate,
  backgroundMode,
  colorName,
  customColor,
  sizeKey,
  enableContactShadow,
  enableDecorations,
  enableSocialKit,
  isUploading,
  isRemovingBg,
  isGenerating,
  genStepText,
  onUploadFile,
  onUploadLogo,
  onUploadCustomBg,
  onChangeField,
  onToggleOption,
  onGenerateAll,
  onOpenFullEditor,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const customBgRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState<"caption" | "hashtags" | null>(null);

  const selectedDim = options.dimensions[sizeKey] || { label: "Instagram Post", width: 1080, height: 1080 };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* LEFT: SINGLE UNIFIED FORM */}
      <div className="lg:col-span-6 space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-bold text-white">All-in-One Ad & Post Generator</h2>
            <p className="text-xs text-slate-400">
              Upload your product, write your prompt & content, and generate everything in one form.
            </p>
          </div>
        </div>

        {/* 1. Product Image Upload + Cutout Preview */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div
            onClick={() => fileRef.current?.click()}
            className="cursor-pointer rounded-xl border-2 border-dashed border-slate-700 bg-slate-950/60 p-4 text-center hover:border-indigo-500/70"
          >
            <input
              ref={fileRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadFile(f);
              }}
            />
            {isUploading ? (
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-indigo-400" />
            ) : (
              <Upload className="mx-auto h-6 w-6 text-indigo-400" />
            )}
            <div className="mt-2 text-xs font-semibold text-white">
              {uploadData ? "Change Product Image" : "Upload Product Photo"}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">JPG, PNG, WEBP</div>
          </div>

          <div className="checkerboard-bg flex h-28 items-center justify-center rounded-xl border border-slate-800 p-2 relative">
            {isRemovingBg ? (
              <div className="flex items-center gap-2 text-xs text-slate-200">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-400" /> Isolating...
              </div>
            ) : cutoutData ? (
              <>
                <img src={cutoutData.cutout_url} alt="Cutout" className="max-h-full max-w-full object-contain" />
                <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" /> Cutout Ready
                </span>
              </>
            ) : uploadData ? (
              <img src={uploadData.original_url} alt="Original" className="max-h-full max-w-full object-contain" />
            ) : (
              <span className="text-[11px] text-slate-400">Transparent cutout preview</span>
            )}
          </div>
        </div>

        {/* 2. User Custom Prompt */}
        <div>
          <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" /> Customize Image by Prompt
          </label>
          <textarea
            rows={2}
            value={userPrompt}
            onChange={(e) => onChangeField("userPrompt", e.target.value)}
            placeholder="e.g., Futuristic neon studio spotlight, dramatic dark podium with subtle bokeh glow, energetic sport vibe..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {/* 3. Product & Ad Content */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-300">Product Name</label>
            <input
              type="text"
              value={productName}
              onChange={(e) => onChangeField("productName", e.target.value)}
              placeholder="AeroPulse Sneaker"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-300">Brand Name</label>
            <input
              type="text"
              value={brandName}
              onChange={(e) => onChangeField("brandName", e.target.value)}
              placeholder="STRIDE LABS"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-300">Ad Headline</label>
            <input
              type="text"
              value={headline}
              onChange={(e) => onChangeField("headline", e.target.value)}
              placeholder="STEP INTO SPEED"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-300">Promotional Subtitle</label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => onChangeField("subtitle", e.target.value)}
              placeholder="Ultra-light comfort for every mile"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-300">Product Description</label>
            <input
              type="text"
              value={productDescription}
              onChange={(e) => onChangeField("productDescription", e.target.value)}
              placeholder="Breathable mesh & responsive foam"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-300">Target Audience</label>
            <input
              type="text"
              value={targetAudience}
              onChange={(e) => onChangeField("targetAudience", e.target.value)}
              placeholder="Runners & streetwear fans 18-35"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] text-slate-300">Discount</label>
            <input
              type="text"
              value={discountPercentage}
              onChange={(e) => onChangeField("discountPercentage", e.target.value)}
              placeholder="30% OFF"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-300">Price</label>
            <input
              type="text"
              value={price}
              onChange={(e) => onChangeField("price", e.target.value)}
              placeholder="$129"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-300">CTA Text</label>
            <input
              type="text"
              value={ctaText}
              onChange={(e) => onChangeField("ctaText", e.target.value)}
              placeholder="SHOP NOW"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-300">Website / Contact</label>
            <input
              type="text"
              value={websiteOrContact}
              onChange={(e) => onChangeField("websiteOrContact", e.target.value)}
              placeholder="stridelabs.com"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
            />
          </div>
        </div>

        {/* 4. Design & Format Options */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-800">
          <div>
            <label className="mb-1 block text-[11px] text-slate-300">Category</label>
            <select
              value={category}
              onChange={(e) => onChangeField("category", e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
            >
              {options.categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-300">Visual Style</label>
            <select
              value={style}
              onChange={(e) => onChangeField("style", e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
            >
              {options.styles.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-300">Ad Design Layout</label>
            <select
              value={designTemplate}
              onChange={(e) => onChangeField("designTemplate", e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
            >
              {options.templates &&
                Object.entries(options.templates).map(([k, t]) => (
                  <option key={k} value={k}>{t.label}</option>
                ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-300">Background</label>
            <select
              value={backgroundMode}
              onChange={(e) => onChangeField("backgroundMode", e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
            >
              <option value="ai_generated">AI-Generated</option>
              <option value="gradient">Gradient</option>
              <option value="solid">Solid Color</option>
              <option value="custom">Custom Upload</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-300">Color Theme</label>
            <div className="flex gap-1.5">
              <select
                value={colorName}
                onChange={(e) => onChangeField("colorName", e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
              >
                {options.colors.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              {colorName === "Custom" && (
                <input
                  type="color"
                  value={customColor}
                  onChange={(e) => onChangeField("customColor", e.target.value)}
                  className="h-8 w-9 cursor-pointer rounded border border-slate-700 bg-slate-950"
                />
              )}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-300">Poster Size</label>
            <select
              value={sizeKey}
              onChange={(e) => onChangeField("sizeKey", e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
            >
              {Object.entries(options.dimensions).map(([k, d]) => (
                <option key={k} value={k}>
                  {d.label} ({d.width}×{d.height})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Optional Brand Logo & Custom BG Upload */}
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={logoRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadLogo(f);
            }}
          />
          <button
            type="button"
            onClick={() => logoRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-[11px] text-slate-300 hover:border-slate-600"
          >
            <ImagePlus className="h-3.5 w-3.5 text-indigo-400" />
            {brandLogoUrl ? "Logo Added ✓" : "Optional Brand Logo"}
          </button>

          {backgroundMode === "custom" && (
            <>
              <input
                ref={customBgRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadCustomBg(f);
                }}
              />
              <button
                type="button"
                onClick={() => customBgRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-[11px] text-slate-300 hover:border-slate-600"
              >
                <ImagePlus className="h-3.5 w-3.5 text-emerald-400" />
                {customBgUrl ? "Custom BG Added ✓" : "Upload Custom BG"}
              </button>
            </>
          )}
        </div>

        {/* 5. Options / Toggles to Turn ON */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
            <ToggleRight className="h-3.5 w-3.5 text-emerald-400" /> Studio Options
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-slate-300">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={enableContactShadow}
                onChange={(e) => onToggleOption("shadow", e.target.checked)}
                className="accent-indigo-500"
              />
              Contact Shadow
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={enableDecorations}
                onChange={(e) => onToggleOption("decorations", e.target.checked)}
                className="accent-indigo-500"
              />
              Graphic Elements
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={enableSocialKit}
                onChange={(e) => onToggleOption("socialKit", e.target.checked)}
                className="accent-indigo-500"
              />
              Caption, Hashtags & Posting Guide
            </label>
          </div>
        </div>

        {/* Generate Button */}
        <button
          type="button"
          disabled={!cutoutData || isRemovingBg || isGenerating}
          onClick={onGenerateAll}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-600/25 hover:from-indigo-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
          {isGenerating ? genStepText || "Generating Poster & Post Kit..." : "Generate Ad Image + Post Description & Guide"}
        </button>
      </div>

      {/* RIGHT: UNIFIED RESULT VIEW */}
      <div className="lg:col-span-6 space-y-4">
        {/* Generated Poster Image Card */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">
              Generated Poster ({selectedDim.width}×{selectedDim.height})
            </span>
            {composedPoster && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenFullEditor}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-800"
                >
                  <Sliders className="h-3.5 w-3.5 text-indigo-400" /> Edit Layout / Drag
                </button>
                <a
                  href={
                    composedPoster.download_url.startsWith("data:")
                      ? composedPoster.download_url
                      : resolveApiUrl(`/api/poster/download/${composedPoster.poster_id}?format=png`)
                  }
                  download={`socialgen-poster-${composedPoster.width}x${composedPoster.height}.png`}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500"
                >
                  <Download className="h-3.5 w-3.5" /> PNG
                </a>
                <a
                  href={
                    composedPoster.download_url.startsWith("data:")
                      ? composedPoster.download_url
                      : resolveApiUrl(`/api/poster/download/${composedPoster.poster_id}?format=jpeg`)
                  }
                  download={`socialgen-poster-${composedPoster.width}x${composedPoster.height}.jpg`}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-500"
                >
                  <Download className="h-3.5 w-3.5" /> JPEG
                </a>
              </div>
            )}
          </div>

          <div className="flex min-h-[340px] items-center justify-center rounded-xl bg-[#0d1017] p-3 border border-slate-800/80">
            {isGenerating ? (
              <div className="flex flex-col items-center gap-2 text-slate-300">
                <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
                <span className="text-xs">{genStepText || "Composing poster..."}</span>
              </div>
            ) : composedPoster ? (
              <img
                src={composedPoster.poster_url}
                alt="Generated Advertisement Poster"
                className="max-h-[420px] max-w-full rounded-lg shadow-2xl object-contain"
              />
            ) : (
              <div className="text-center text-xs text-slate-500 max-w-xs">
                Upload a product image and click <strong>Generate Ad Image + Post Description & Guide</strong> to see your poster, caption, hashtags, and posting checklist here.
              </div>
            )}
          </div>
        </div>

        {/* Social Kit Results: Description, Hashtags, What to Do & Which Options to Turn ON */}
        {socialKit && (
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            {/* Post Description */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Post Description (Caption)</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(socialKit.caption);
                    setCopied("caption");
                    setTimeout(() => setCopied(null), 1500);
                  }}
                  className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                >
                  {copied === "caption" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copied === "caption" ? "Copied" : "Copy"}
                </button>
              </div>
              <p className="whitespace-pre-line text-xs leading-relaxed text-slate-300">{socialKit.caption}</p>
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
                    setCopied("hashtags");
                    setTimeout(() => setCopied(null), 1500);
                  }}
                  className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                >
                  {copied === "hashtags" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copied === "hashtags" ? "Copied" : "Copy All"}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {socialKit.hashtags.map((tag) => (
                  <span key={tag} className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* What to Do to Post */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1.5">
              <span className="text-xs font-semibold text-white">What to Do to Post ({selectedDim.label})</span>
              <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-300">
                {socialKit.posting_steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </div>

            {/* Which Options to Turn ON */}
            {socialKit.posting_options_to_enable?.length > 0 && (
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 space-y-2">
                <span className="text-xs font-semibold text-emerald-300">Which Options to Turn ON When Posting</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {socialKit.posting_options_to_enable.map((opt, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-2 rounded-lg bg-slate-900/80 p-2 text-[11px]">
                      <div>
                        <div className="font-semibold text-white">{opt.option}</div>
                        <div className="text-slate-400">{opt.reason}</div>
                      </div>
                      <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        {opt.setting}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
