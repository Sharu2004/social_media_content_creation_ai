import React, { useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Scissors,
  Sparkles,
  Upload,
} from "lucide-react";
import { ProductAnalysisResult, RemoveBackgroundResponse, UploadResponse } from "../types/poster";

interface StageUploadProps {
  uploadData: UploadResponse | null;
  cutoutData: RemoveBackgroundResponse | null;
  analysisData: ProductAnalysisResult | null;
  productName: string;
  brandName: string;
  productDescription: string;
  brandLogoUrl: string | null;
  isUploading: boolean;
  isRemovingBg: boolean;
  isAnalyzing: boolean;
  onUploadFile: (file: File) => void;
  onUploadLogo: (file: File) => void;
  onRemoveBackground: () => void;
  onAnalyzeProduct: () => void;
  onChangeProductName: (v: string) => void;
  onChangeBrandName: (v: string) => void;
  onChangeProductDescription: (v: string) => void;
  onNext: () => void;
}

export const StageUpload: React.FC<StageUploadProps> = ({
  uploadData,
  cutoutData,
  analysisData,
  productName,
  brandName,
  productDescription,
  brandLogoUrl,
  isUploading,
  isRemovingBg,
  isAnalyzing,
  onUploadFile,
  onUploadLogo,
  onRemoveBackground,
  onAnalyzeProduct,
  onChangeProductName,
  onChangeBrandName,
  onChangeProductDescription,
  onNext,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const f = e.dataTransfer.files?.[0];
    if (f) onUploadFile(f);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Upload & Preview */}
      <div className="lg:col-span-7 space-y-5">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`relative cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition-all ${
            dragActive
              ? "border-indigo-400 bg-indigo-500/10"
              : "border-slate-700/80 bg-slate-900/60 hover:border-indigo-500/60 hover:bg-slate-900/90"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadFile(f);
            }}
          />
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
            {isUploading ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}
          </div>
          <h3 className="text-base font-semibold text-white">
            {isUploading ? "Uploading product photo..." : "Upload Product Photograph"}
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Drag & drop or click to browse • JPG, PNG, WEBP up to 15 MB
          </p>
        </div>

        {/* Original vs Cutout Side-by-Side */}
        {uploadData && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Original Photo
                </span>
                <span className="text-[11px] text-slate-500">
                  {uploadData.width}×{uploadData.height}
                </span>
              </div>
              <div className="flex h-64 items-center justify-center overflow-hidden rounded-xl bg-slate-950/80 p-2">
                <img
                  src={uploadData.original_url}
                  alt="Original product"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Isolated Cutout (PNG)
                </span>
                {cutoutData && (
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                    {cutoutData.provider}
                  </span>
                )}
              </div>
              <div className="checkerboard-bg flex h-64 items-center justify-center overflow-hidden rounded-xl p-2">
                {isRemovingBg ? (
                  <div className="flex flex-col items-center gap-2 text-slate-300">
                    <Loader2 className="h-7 w-7 animate-spin text-indigo-400" />
                    <span className="text-xs">Removing background with AI...</span>
                  </div>
                ) : cutoutData ? (
                  <img
                    src={cutoutData.cutout_url}
                    alt="Isolated product cutout"
                    className="max-h-full max-w-full object-contain drop-shadow-xl"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={onRemoveBackground}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    <Scissors className="h-4 w-4" /> Remove Background
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* AI Vision Analysis Card */}
        {cutoutData && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-400" />
                <h4 className="text-sm font-semibold text-white">AI Product Vision Analysis</h4>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRemoveBackground}
                  disabled={isRemovingBg}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                >
                  Re-run Cutout
                </button>
                <button
                  type="button"
                  onClick={onAnalyzeProduct}
                  disabled={isAnalyzing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 disabled:opacity-50"
                >
                  {isAnalyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  {analysisData ? "Re-analyze" : "Analyze Product"}
                </button>
              </div>
            </div>

            {analysisData ? (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-slate-950/70 p-3">
                  <div className="text-slate-400">Detected Category</div>
                  <div className="mt-1 font-semibold text-white">{analysisData.product_category}</div>
                  <div className="mt-1 text-[11px] text-indigo-300">
                    Style: {analysisData.recommended_style}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/70 p-3">
                  <div className="text-slate-400">Dominant Colors</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {analysisData.dominant_colors.map((c) => (
                      <span
                        key={c}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-1.5 py-0.5 text-[11px] text-slate-200"
                      >
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c }} />
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/70 p-3">
                  <div className="text-slate-400">Shape & Features</div>
                  <div className="mt-1 font-medium text-slate-200">{analysisData.product_shape}</div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {analysisData.visual_features.slice(0, 2).join(" • ")}
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-400">
                {isAnalyzing
                  ? "Analyzing product shape, colors, and category..."
                  : "Click Analyze Product to detect category, dominant colors, and ad copy suggestions."}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Right: Product Info Form */}
      <div className="lg:col-span-5 space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 h-fit">
        <h3 className="text-base font-semibold text-white">Product Information</h3>
        <p className="text-xs text-slate-400">
          Enter your product details. Optional fields can be left blank.
        </p>

        <div className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Product Name</label>
            <input
              type="text"
              value={productName}
              onChange={(e) => onChangeProductName(e.target.value)}
              placeholder="e.g., AeroPulse Running Sneaker"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Brand Name</label>
            <input
              type="text"
              value={brandName}
              onChange={(e) => onChangeBrandName(e.target.value)}
              placeholder="e.g., STRIDE LABS"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Product Description</label>
            <textarea
              rows={3}
              value={productDescription}
              onChange={(e) => onChangeProductDescription(e.target.value)}
              placeholder="e.g., Ultra-lightweight breathable mesh upper with responsive foam cushioning."
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Brand Logo <span className="text-slate-500">(Optional)</span>
            </label>
            <div className="flex items-center gap-3">
              <input
                ref={logoInputRef}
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
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-300 hover:border-slate-600"
              >
                <ImagePlus className="h-4 w-4 text-indigo-400" />
                {brandLogoUrl ? "Change Logo" : "Upload Logo"}
              </button>
              {brandLogoUrl && (
                <img
                  src={brandLogoUrl}
                  alt="Brand logo"
                  className="h-9 w-9 rounded-lg border border-slate-700 bg-slate-950 object-contain p-1"
                />
              )}
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            {cutoutData ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span className="text-emerald-300">Cutout ready</span>
              </>
            ) : (
              <span>Upload & isolate product to continue</span>
            )}
          </div>
          <button
            type="button"
            disabled={!cutoutData || isRemovingBg}
            onClick={onNext}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Customize Design
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
