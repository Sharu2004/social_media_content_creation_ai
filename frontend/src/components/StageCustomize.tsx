import React, { useRef } from "react";
import { ArrowLeft, ImagePlus, Sparkles, Wand2 } from "lucide-react";
import { PosterOptions, ProductAnalysisResult } from "../types/poster";

interface StageCustomizeProps {
  options: PosterOptions;
  analysisData: ProductAnalysisResult | null;
  category: string;
  style: string;
  designTemplate: string;
  backgroundMode: string;
  colorName: string;
  customColor: string;
  customBgUrl: string | null;
  sizeKey: string;
  headline: string;
  subtitle: string;
  discountPercentage: string;
  price: string;
  ctaText: string;
  websiteOrContact: string;
  targetAudience: string;
  audiencePainPoint: string;
  onChange: (field: string, value: string) => void;
  onUploadCustomBg: (file: File) => void;
  onApplyAiSuggestions: () => void;
  onBack: () => void;
  onGenerate: () => void;
  isGenerating: boolean;
}

const BG_MODES = [
  { id: "ai_generated", label: "AI-Generated Backdrop", desc: "Studio-lit scene matched to product" },
  { id: "gradient", label: "Gradient Background", desc: "Smooth directional color blend" },
  { id: "solid", label: "Solid Color", desc: "Clean, minimal studio tone" },
  { id: "custom", label: "Custom Upload", desc: "Use your own background image" },
];

export const StageCustomize: React.FC<StageCustomizeProps> = ({
  options,
  analysisData,
  category,
  style,
  designTemplate,
  backgroundMode,
  colorName,
  customColor,
  customBgUrl,
  sizeKey,
  headline,
  subtitle,
  discountPercentage,
  price,
  ctaText,
  websiteOrContact,
  targetAudience,
  audiencePainPoint,
  onChange,
  onUploadCustomBg,
  onApplyAiSuggestions,
  onBack,
  onGenerate,
  isGenerating,
}) => {
  const customBgInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Visual Style, Category, Colors, Dimensions */}
      <div className="lg:col-span-7 space-y-5">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white">1. Advertisement Category & Style</h3>
            {analysisData && (
              <button
                type="button"
                onClick={onApplyAiSuggestions}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
              >
                <Sparkles className="h-3.5 w-3.5" /> Apply AI Suggestions
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Poster Category</label>
              <select
                value={category}
                onChange={(e) => onChange("category", e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                {options.categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Visual Style</label>
              <select
                value={style}
                onChange={(e) => onChange("style", e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                {options.styles.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {options.templates && (
            <div className="pt-2">
              <label className="mb-2 block text-xs font-medium text-slate-300">
                Ad Design Layout Template
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {Object.entries(options.templates).map(([key, tpl]) => {
                  const active = designTemplate === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onChange("designTemplate", key)}
                      className={`rounded-xl border p-3 text-left transition-all ${
                        active
                          ? "border-indigo-500 bg-indigo-500/15"
                          : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                      }`}
                    >
                      <div className="text-xs font-semibold text-white">{tpl.label}</div>
                      <div className="mt-1 text-[11px] leading-snug text-slate-400">{tpl.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Background Mode & Color */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
          <h3 className="text-base font-semibold text-white">2. Background & Color Palette</h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {BG_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChange("backgroundMode", m.id)}
                className={`rounded-xl border p-3 text-left transition-all ${
                  backgroundMode === m.id
                    ? "border-indigo-500 bg-indigo-500/15"
                    : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                }`}
              >
                <div className="text-xs font-semibold text-white">{m.label}</div>
                <div className="mt-1 text-[11px] text-slate-400">{m.desc}</div>
              </button>
            ))}
          </div>

          {backgroundMode === "custom" && (
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <input
                ref={customBgInputRef}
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
                onClick={() => customBgInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700"
              >
                <ImagePlus className="h-4 w-4 text-indigo-400" />
                {customBgUrl ? "Replace Custom Background" : "Upload Custom Background"}
              </button>
              {customBgUrl && (
                <img src={customBgUrl} alt="Custom background" className="h-10 w-16 rounded object-cover" />
              )}
            </div>
          )}

          <div>
            <label className="mb-2 block text-xs font-medium text-slate-300">Color Selection</label>
            <div className="flex flex-wrap items-center gap-2.5">
              {options.colors.map((c) => {
                const pal = options.palettes[c];
                const active = colorName === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onChange("colorName", c)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                      active
                        ? "border-indigo-400 bg-indigo-500/20 text-white"
                        : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/20"
                      style={{ backgroundColor: c === "Custom" ? customColor : pal?.primary || "#3B82F6" }}
                    />
                    {c}
                  </button>
                );
              })}

              {colorName === "Custom" && (
                <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5">
                  <input
                    type="color"
                    value={customColor}
                    onChange={(e) => onChange("customColor", e.target.value)}
                    className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent"
                  />
                  <span className="text-xs font-mono text-slate-300">{customColor}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Poster Dimensions */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
          <h3 className="text-base font-semibold text-white">3. Poster Dimensions</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {Object.entries(options.dimensions).map(([key, dim]) => {
              const active = sizeKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onChange("sizeKey", key)}
                  className={`rounded-xl border p-3 text-left transition-all ${
                    active
                      ? "border-indigo-500 bg-indigo-500/15"
                      : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  }`}
                >
                  <div className="text-xs font-semibold text-white">{dim.label}</div>
                  <div className="mt-1 text-[11px] font-mono text-slate-400">
                    {dim.width}×{dim.height}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Promotional Text */}
      <div className="lg:col-span-5 space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 h-fit">
        <h3 className="text-base font-semibold text-white">4. Promotional Copy</h3>
        <p className="text-xs text-slate-400">
          Rendered with crisp typography on top of your composed poster.
        </p>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Advertising Headline</label>
            <input
              type="text"
              value={headline}
              onChange={(e) => onChange("headline", e.target.value)}
              placeholder="e.g., STEP INTO SPEED"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Promotional Subtitle</label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => onChange("subtitle", e.target.value)}
              placeholder="e.g., Engineered for all-day comfort and street style."
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Discount <span className="text-slate-500">(Optional)</span>
              </label>
              <input
                type="text"
                value={discountPercentage}
                onChange={(e) => onChange("discountPercentage", e.target.value)}
                placeholder="e.g., 30% OFF"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Price <span className="text-slate-500">(Optional)</span>
              </label>
              <input
                type="text"
                value={price}
                onChange={(e) => onChange("price", e.target.value)}
                placeholder="e.g., $129"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">CTA Button Text</label>
            <input
              type="text"
              value={ctaText}
              onChange={(e) => onChange("ctaText", e.target.value)}
              placeholder="e.g., SHOP NOW"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Website or Contact Info <span className="text-slate-500">(Optional)</span>
            </label>
            <input
              type="text"
              value={websiteOrContact}
              onChange={(e) => onChange("websiteOrContact", e.target.value)}
              placeholder="e.g., www.stridelabs.com"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="pt-2 border-t border-slate-800/80 space-y-3">
            <div className="text-xs font-semibold text-indigo-300">
              Target Audience Details <span className="font-normal text-slate-500">(For Caption & Hashtags)</span>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Who is your target audience? <span className="text-slate-500">(Optional)</span>
              </label>
              <input
                type="text"
                value={targetAudience}
                onChange={(e) => onChange("targetAudience", e.target.value)}
                placeholder="e.g., Daily runners & streetwear fans, age 18-35"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                What problem or desire does it solve? <span className="text-slate-500">(Optional)</span>
              </label>
              <input
                type="text"
                value={audiencePainPoint}
                onChange={(e) => onChange("audiencePainPoint", e.target.value)}
                placeholder="e.g., Lightweight comfort for long runs & daily wear"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>

          <button
            type="button"
            disabled={isGenerating}
            onClick={onGenerate}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50"
          >
            <Wand2 className="h-4 w-4" />
            {isGenerating ? "Generating Poster..." : "Generate AI Poster"}
          </button>
        </div>
      </div>
    </div>
  );
};
