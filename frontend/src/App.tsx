import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Clock,
  History,
  Layers,
  Sparkles,
  Wand2,
} from "lucide-react";
import {
  analyzeProduct,
  composePoster,
  fetchPosterHistory,
  fetchPosterOptions,
  generateBackground,
  generateSocialKit,
  regeneratePoster,
  removeBackground,
  uploadProductImage,
} from "./api/posterApi";
import { StageCustomize } from "./components/StageCustomize";
import { StageEditor } from "./components/StageEditor";
import { StageUpload } from "./components/StageUpload";
import { SingleFormStudio } from "./components/SingleFormStudio";
import {
  localAnalyzeProduct,
  localComposePosterDataUrl,
  localGenerateBackgroundDataUrl,
  localGenerateSocialKit,
  localIsolateProduct,
  localReadImageDimensions,
} from "./utils/localStudio";
import {
  ColorPalette,
  ComposePosterResponse,
  GenerateBackgroundResponse,
  PosterEditorState,
  PosterOptions,
  ProductAnalysisResult,
  RemoveBackgroundResponse,
  SocialKitResponse,
  UploadResponse,
} from "./types/poster";

const DEFAULT_PALETTE: ColorPalette = {
  primary: "#0F3D91",
  secondary: "#1E6BFF",
  accent: "#5CE1E6",
  text: "#FFFFFF",
};

const FALLBACK_OPTIONS: PosterOptions = {
  categories: [
    "Product Advertisement",
    "Fashion Advertisement",
    "Food Advertisement",
    "Electronics Advertisement",
    "Cosmetics Advertisement",
    "Shoe Advertisement",
    "Festival Sale",
    "Promotional Offer",
    "Luxury Product Advertisement",
  ],
  styles: [
    "Premium Luxury",
    "Modern Minimal",
    "Bold Commercial",
    "Cinematic",
    "3D Advertising",
    "Colorful Creative",
    "Professional Studio",
  ],
  dimensions: {
    instagram_post: { label: "Instagram Post", width: 1080, height: 1080 },
    instagram_portrait: { label: "Instagram Portrait", width: 1080, height: 1350 },
    instagram_story: { label: "Instagram Story", width: 1080, height: 1920 },
    facebook_post: { label: "Facebook Post", width: 1200, height: 630 },
    linkedin_post: { label: "LinkedIn Post", width: 1200, height: 627 },
  },
  colors: ["Blue", "Black", "White", "Red", "Green", "Purple", "Custom"],
  palettes: {
    Blue: { primary: "#0F3D91", secondary: "#1E6BFF", accent: "#5CE1E6", text: "#FFFFFF" },
    Black: { primary: "#0B0D12", secondary: "#1B202C", accent: "#F59E0B", text: "#FFFFFF" },
    White: { primary: "#F4F6FA", secondary: "#E2E8F0", accent: "#111827", text: "#0F172A" },
    Red: { primary: "#8B0015", secondary: "#E11D48", accent: "#FDE047", text: "#FFFFFF" },
    Green: { primary: "#064E3B", secondary: "#10B981", accent: "#A7F3D0", text: "#FFFFFF" },
    Purple: { primary: "#3B0764", secondary: "#7C3AED", accent: "#F472B6", text: "#FFFFFF" },
  },
  templates: {
    hero_center: { label: "Hero Spotlight", desc: "Centered product on glowing studio stage", product_x: 0.5, product_y: 0.56, product_scale: 0.52 },
    diagonal_dynamic: { label: "Dynamic Sport / Sneaker", desc: "Kinetic diagonal slash & oversized watermark", product_x: 0.56, product_y: 0.55, product_scale: 0.58 },
    split_editorial: { label: "Editorial Split", desc: "Left-aligned luxury copy, right product showcase", product_x: 0.67, product_y: 0.53, product_scale: 0.52 },
    minimal_podium: { label: "Minimal Podium", desc: "Clean gallery frame & grounded pedestal", product_x: 0.5, product_y: 0.54, product_scale: 0.48 },
    sale_burst: { label: "Bold Promo Blast", desc: "High-impact corner ribbons & conversion focus", product_x: 0.52, product_y: 0.58, product_scale: 0.54 },
    neon_cyber: { label: "Tech & 3D Glow", desc: "Futuristic HUD brackets & horizon grid", product_x: 0.5, product_y: 0.55, product_scale: 0.53 },
  },
};

const INITIAL_EDITOR_STATE: PosterEditorState = {
  product_x: 0.5,
  product_y: 0.56,
  product_scale: 0.52,
  shadow_opacity: 0.55,
  shadow_blur: 28,
  shadow_offset_y: 24,
  show_contact_shadow: true,
  show_decorations: true,
  decoration_style: "studio_glow",
  design_template: "hero_center",
  headline: "",
  subtitle: "",
  brand_name: "",
  discount_percentage: "",
  price: "",
  cta_text: "SHOP NOW",
  website_or_contact: "",
  font_family: "modern_sans",
  headline_size_scale: 1,
  headline_color: "",
  subtitle_color: "",
  cta_bg_color: "",
  cta_text_color: "#0F172A",
  badge_color: "#EF4444",
  background_color_override: "",
  color_name: "Blue",
  custom_color: "#1E40AF",
};

export function App() {
  const [view, setView] = useState<"single" | "studio" | "history">("single");
  const [stage, setStage] = useState<1 | 2 | 3>(1);
  const [options, setOptions] = useState<PosterOptions>(FALLBACK_OPTIONS);
  const [backendConnected, setBackendConnected] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Stage 1 state
  const [uploadData, setUploadData] = useState<UploadResponse | null>(null);
  const [cutoutData, setCutoutData] = useState<RemoveBackgroundResponse | null>(null);
  const [analysisData, setAnalysisData] = useState<ProductAnalysisResult | null>(null);
  const [brandLogoId, setBrandLogoId] = useState<string | null>(null);
  const [brandLogoUrl, setBrandLogoUrl] = useState<string | null>(null);

  const [productName, setProductName] = useState("");
  const [brandName, setBrandName] = useState("");
  const [productDescription, setProductDescription] = useState("");

  const [isUploading, setIsUploading] = useState(false);
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Stage 2 state
  const [category, setCategory] = useState("Product Advertisement");
  const [style, setStyle] = useState("Premium Luxury");
  const [designTemplate, setDesignTemplate] = useState<PosterEditorState["design_template"]>("hero_center");
  const [backgroundMode, setBackgroundMode] = useState("ai_generated");
  const [colorName, setColorName] = useState("Blue");
  const [customColor, setCustomColor] = useState("#1E40AF");
  const [customBgId, setCustomBgId] = useState<string | null>(null);
  const [customBgUrl, setCustomBgUrl] = useState<string | null>(null);
  const [sizeKey, setSizeKey] = useState("instagram_post");

  const [headline, setHeadline] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [discountPercentage, setDiscountPercentage] = useState("");
  const [price, setPrice] = useState("");
  const [ctaText, setCtaText] = useState("SHOP NOW");
  const [websiteOrContact, setWebsiteOrContact] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [audiencePainPoint, setAudiencePainPoint] = useState("");
  const [userPrompt, setUserPrompt] = useState("");
  const [enableContactShadow, setEnableContactShadow] = useState(true);
  const [enableDecorations, setEnableDecorations] = useState(true);
  const [enableSocialKit, setEnableSocialKit] = useState(true);

  // Stage 3 state
  const [bgData, setBgData] = useState<GenerateBackgroundResponse | null>(null);
  const [composedPoster, setComposedPoster] = useState<ComposePosterResponse | null>(null);
  const [socialKit, setSocialKit] = useState<SocialKitResponse | null>(null);
  const [isGeneratingKit, setIsGeneratingKit] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSavingServer, setIsSavingServer] = useState(false);
  const [genStepText, setGenStepText] = useState("");
  const [editorState, setEditorState] = useState<PosterEditorState>(INITIAL_EDITOR_STATE);
  const [undoStack, setUndoStack] = useState<PosterEditorState[]>([]);
  const [redoStack, setRedoStack] = useState<PosterEditorState[]>([]);
  const [historyItems, setHistoryItems] = useState<ComposePosterResponse[]>([]);

  useEffect(() => {
    fetchPosterOptions()
      .then((opts) => {
        setOptions(opts);
        setBackendConnected(true);
      })
      .catch(() => {
        setOptions(FALLBACK_OPTIONS);
        setBackendConnected(false);
      });
  }, []);

  const loadHistory = async () => {
    try {
      const res = await fetchPosterHistory();
      setHistoryItems(res.items);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load history");
    }
  };

  const handleUploadFile = async (file: File) => {
    setErrorMsg(null);
    setIsUploading(true);
    setCutoutData(null);
    setAnalysisData(null);
    try {
      if (!backendConnected) {
        const localUrl = URL.createObjectURL(file);
        const dims = await localReadImageDimensions(localUrl);
        const imgId = `local_${Date.now()}`;
        setUploadData({
          image_id: imgId,
          filename: file.name,
          original_url: localUrl,
          width: dims.width,
          height: dims.height,
          format: file.type || "PNG",
          size_bytes: file.size,
        });
        setIsUploading(false);

        setIsRemovingBg(true);
        const iso = await localIsolateProduct(localUrl);
        setCutoutData({
          image_id: imgId,
          cutout_id: `cut_${Date.now()}`,
          cutout_url: iso.dataUrl,
          width: iso.width,
          height: iso.height,
          provider: "browser_local_memory",
        });
        setIsRemovingBg(false);

        setIsAnalyzing(true);
        const analysis = localAnalyzeProduct(productName, productDescription);
        setAnalysisData(analysis);
        setCategory(analysis.product_category);
        setStyle(analysis.recommended_style);
        setHeadline(analysis.suggested_headline);
        setSubtitle(analysis.suggested_subtitle);
        return;
      }

      const up = await uploadProductImage(file);
      setUploadData(up);
      setIsUploading(false);

      // Automatically trigger background removal & product analysis
      setIsRemovingBg(true);
      const cut = await removeBackground(up.image_id);
      setCutoutData(cut);
      setIsRemovingBg(false);

      setIsAnalyzing(true);
      const analysis = await analyzeProduct({
        image_id: up.image_id,
        cutout_id: cut.cutout_id,
        product_name: productName,
        brand_name: brandName,
        product_description: productDescription,
      });
      setAnalysisData(analysis);
      setCategory(analysis.product_category);
      setStyle(analysis.recommended_style);
      setHeadline(analysis.suggested_headline);
      setSubtitle(analysis.suggested_subtitle);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setIsUploading(false);
      setIsRemovingBg(false);
      setIsAnalyzing(false);
    }
  };

  const handleUploadLogo = async (file: File) => {
    try {
      if (!backendConnected) {
        const localUrl = URL.createObjectURL(file);
        const dims = await localReadImageDimensions(localUrl);
        const imgId = `local_${Date.now()}`;
        setUploadData({
          image_id: imgId,
          filename: file.name,
          original_url: localUrl,
          width: dims.width,
          height: dims.height,
          format: file.type || "PNG",
          size_bytes: file.size,
        });
        setIsUploading(false);

        setIsRemovingBg(true);
        const iso = await localIsolateProduct(localUrl);
        setCutoutData({
          image_id: imgId,
          cutout_id: `cut_${Date.now()}`,
          cutout_url: iso.dataUrl,
          width: iso.width,
          height: iso.height,
          provider: "browser_local_memory",
        });
        setIsRemovingBg(false);

        setIsAnalyzing(true);
        const analysis = localAnalyzeProduct(productName, productDescription);
        setAnalysisData(analysis);
        setCategory(analysis.product_category);
        setStyle(analysis.recommended_style);
        setHeadline(analysis.suggested_headline);
        setSubtitle(analysis.suggested_subtitle);
        return;
      }

      const up = await uploadProductImage(file);
      setBrandLogoId(up.image_id);
      setBrandLogoUrl(up.original_url);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Logo upload failed");
    }
  };

  const handleUploadCustomBg = async (file: File) => {
    try {
      if (!backendConnected) {
        const localUrl = URL.createObjectURL(file);
        const dims = await localReadImageDimensions(localUrl);
        const imgId = `local_${Date.now()}`;
        setUploadData({
          image_id: imgId,
          filename: file.name,
          original_url: localUrl,
          width: dims.width,
          height: dims.height,
          format: file.type || "PNG",
          size_bytes: file.size,
        });
        setIsUploading(false);

        setIsRemovingBg(true);
        const iso = await localIsolateProduct(localUrl);
        setCutoutData({
          image_id: imgId,
          cutout_id: `cut_${Date.now()}`,
          cutout_url: iso.dataUrl,
          width: iso.width,
          height: iso.height,
          provider: "browser_local_memory",
        });
        setIsRemovingBg(false);

        setIsAnalyzing(true);
        const analysis = localAnalyzeProduct(productName, productDescription);
        setAnalysisData(analysis);
        setCategory(analysis.product_category);
        setStyle(analysis.recommended_style);
        setHeadline(analysis.suggested_headline);
        setSubtitle(analysis.suggested_subtitle);
        return;
      }

      const up = await uploadProductImage(file);
      setCustomBgId(up.image_id);
      setCustomBgUrl(up.original_url);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Custom background upload failed");
    }
  };

  const handleManualRemoveBg = async () => {
    if (!uploadData) return;
    setErrorMsg(null);
    setIsRemovingBg(true);
    try {
      const cut = await removeBackground(uploadData.image_id);
      setCutoutData(cut);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Background removal failed");
    } finally {
      setIsRemovingBg(false);
    }
  };

  const handleManualAnalyze = async () => {
    if (!uploadData) return;
    setErrorMsg(null);
    setIsAnalyzing(true);
    try {
      const analysis = await analyzeProduct({
        image_id: uploadData.image_id,
        cutout_id: cutoutData?.cutout_id,
        product_name: productName,
        brand_name: brandName,
        product_description: productDescription,
      });
      setAnalysisData(analysis);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Analysis failed");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleApplyAiSuggestions = () => {
    if (!analysisData) return;
    setCategory(analysisData.product_category);
    setStyle(analysisData.recommended_style);
    setHeadline(analysisData.suggested_headline);
    setSubtitle(analysisData.suggested_subtitle);
  };

  const handleCustomizeChange = (field: string, value: string) => {
    const map: Record<string, (v: string) => void> = {
      category: setCategory,
      style: setStyle,
      designTemplate: (v) => setDesignTemplate(v as PosterEditorState["design_template"]),
      backgroundMode: setBackgroundMode,
      colorName: setColorName,
      customColor: setCustomColor,
      sizeKey: setSizeKey,
      headline: setHeadline,
      subtitle: setSubtitle,
      discountPercentage: setDiscountPercentage,
      price: setPrice,
      ctaText: setCtaText,
      websiteOrContact: setWebsiteOrContact,
      targetAudience: setTargetAudience,
      audiencePainPoint: setAudiencePainPoint,
      userPrompt: setUserPrompt,
      productName: setProductName,
      brandName: setBrandName,
      productDescription: setProductDescription,
    };
    map[field]?.(value);
  };

  const handleGeneratePoster = async (stayInSingleForm = false) => {
    if (!cutoutData) return;
    setErrorMsg(null);
    setIsGenerating(true);
    if (!stayInSingleForm) {
      setStage(3);
    }
    try {
      if (!backendConnected) {
        const dim = options.dimensions[sizeKey] || { label: "Instagram Post", width: 1080, height: 1080 };
        const pal = options.palettes[colorName] || DEFAULT_PALETTE;
        setGenStepText("Generating backdrop in browser memory...");
        const bgUrl = await localGenerateBackgroundDataUrl({
          width: dim.width,
          height: dim.height,
          palette: pal,
          mode: backgroundMode,
          userPrompt,
          customBgUrl,
        });
        const bgRes: GenerateBackgroundResponse = {
          background_id: `bg_${Date.now()}`,
          background_url: bgUrl,
          width: dim.width,
          height: dim.height,
          provider: "browser_local_memory",
          palette: pal,
        };
        setBgData(bgRes);

        const tplPreset = options?.templates?.[designTemplate];
        const nextEditor: PosterEditorState = {
          ...INITIAL_EDITOR_STATE,
          design_template: designTemplate,
          show_contact_shadow: enableContactShadow,
          show_decorations: enableDecorations,
          product_x: tplPreset?.product_x ?? INITIAL_EDITOR_STATE.product_x,
          product_y: tplPreset?.product_y ?? INITIAL_EDITOR_STATE.product_y,
          product_scale: tplPreset?.product_scale ?? INITIAL_EDITOR_STATE.product_scale,
          headline: headline || productName || "NEW ARRIVAL",
          subtitle,
          brand_name: brandName,
          discount_percentage: discountPercentage,
          price,
          cta_text: ctaText || "SHOP NOW",
          website_or_contact: websiteOrContact,
          color_name: colorName,
          custom_color: customColor,
          headline_color: pal.text,
          subtitle_color: pal.text,
          cta_bg_color: pal.accent,
        };
        setEditorState(nextEditor);
        setUndoStack([]);
        setRedoStack([]);

        setGenStepText("Composing poster in browser memory...");
        const posterDataUrl = await localComposePosterDataUrl({
          dimension: dim,
          cutoutUrl: cutoutData.cutout_url,
          backgroundUrl: bgUrl,
          palette: pal,
          editorState: nextEditor,
        });
        const composedLocal: ComposePosterResponse = {
          poster_id: `poster_${Date.now()}`,
          poster_url: posterDataUrl,
          download_url: posterDataUrl,
          width: dim.width,
          height: dim.height,
          format: "png",
          created_at: new Date().toISOString(),
          metadata: { headline: nextEditor.headline, brand_name: brandName },
        };
        setComposedPoster(composedLocal);

        if (enableSocialKit) {
          setSocialKit(
            localGenerateSocialKit({
              productName,
              brandName,
              productDescription,
              category,
              style,
              headline: nextEditor.headline,
              discountPercentage,
              price,
              ctaText: nextEditor.cta_text,
              websiteOrContact,
              dimension: dim,
              targetAudience,
              audiencePainPoint,
            })
          );
        }
        return;
      }

      setGenStepText("Generating advertising backdrop...");
      const bg = await generateBackground({
        category,
        style,
        background_mode: backgroundMode,
        color_name: colorName,
        custom_color: colorName === "Custom" ? customColor : undefined,
        custom_background_id: backgroundMode === "custom" && customBgId ? customBgId : undefined,
        size_key: sizeKey,
        product_category_hint: analysisData?.product_category,
        product_colors: analysisData?.dominant_colors,
        user_prompt: userPrompt || undefined,
      });
      setBgData(bg);

      const tplPreset = options?.templates?.[designTemplate];
      const nextEditor: PosterEditorState = {
        ...INITIAL_EDITOR_STATE,
        design_template: designTemplate,
        show_contact_shadow: enableContactShadow,
        show_decorations: enableDecorations,
        product_x: tplPreset?.product_x ?? INITIAL_EDITOR_STATE.product_x,
        product_y: tplPreset?.product_y ?? INITIAL_EDITOR_STATE.product_y,
        product_scale: tplPreset?.product_scale ?? INITIAL_EDITOR_STATE.product_scale,
        headline: headline || productName || "NEW ARRIVAL",
        subtitle,
        brand_name: brandName,
        discount_percentage: discountPercentage,
        price,
        cta_text: ctaText || "SHOP NOW",
        website_or_contact: websiteOrContact,
        color_name: colorName,
        custom_color: customColor,
        headline_color: bg.palette.text,
        subtitle_color: bg.palette.text,
        cta_bg_color: bg.palette.accent,
      };
      setEditorState(nextEditor);
      setUndoStack([]);
      setRedoStack([]);

      setGenStepText("Compositing final poster on server...");
      const composed = await composePoster({
        cutout_id: cutoutData.cutout_id,
        background_id: bg.background_id,
        size_key: sizeKey,
        category,
        style,
        color_name: colorName,
        custom_color: colorName === "Custom" ? customColor : undefined,
        product_name: productName,
        brand_name: brandName,
        product_description: productDescription,
        headline: nextEditor.headline,
        subtitle: nextEditor.subtitle,
        discount_percentage: nextEditor.discount_percentage || null,
        price: nextEditor.price || null,
        cta_text: nextEditor.cta_text,
        website_or_contact: nextEditor.website_or_contact || null,
        brand_logo_id: brandLogoId,
        design_template: designTemplate,
        show_contact_shadow: enableContactShadow,
        show_decorations: enableDecorations,
        product_x: nextEditor.product_x,
        product_y: nextEditor.product_y,
        product_scale: nextEditor.product_scale,
      });
      setComposedPoster(composed);

      if (enableSocialKit) {
        setIsGeneratingKit(true);
        generateSocialKit({
          product_name: productName,
          brand_name: brandName,
          product_description: productDescription,
          category,
          style,
          headline: nextEditor.headline,
          subtitle: nextEditor.subtitle,
          discount_percentage: nextEditor.discount_percentage || null,
          price: nextEditor.price || null,
          cta_text: nextEditor.cta_text,
          website_or_contact: nextEditor.website_or_contact || null,
          size_key: sizeKey,
          target_audience: targetAudience || null,
          audience_pain_point: audiencePainPoint || null,
          user_prompt: userPrompt || null,
        })
          .then(setSocialKit)
          .finally(() => setIsGeneratingKit(false));
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Poster generation failed");
    } finally {
      setIsGenerating(false);
      setGenStepText("");
    }
  };

  const handleUpdateEditorState = (patch: Partial<PosterEditorState>, recordHistory = true) => {
    setEditorState((prev) => {
      if (recordHistory) {
        setUndoStack((u) => [...u.slice(-24), prev]);
        setRedoStack([]);
      }
      return { ...prev, ...patch };
    });
  };

  const handleUndo = () => {
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, editorState]);
    setEditorState(prev);
  };

  const handleRedo = () => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, editorState]);
    setEditorState(next);
  };

  const handleRegenerateBackground = async (overrideColorName?: string) => {
    if (!cutoutData) return;
    const useColor = overrideColorName || editorState.color_name;
    setIsGenerating(true);
    setGenStepText("Regenerating background...");
    try {
      const bgReq = {
        category,
        style,
        background_mode: backgroundMode,
        color_name: useColor,
        custom_color: useColor === "Custom" ? editorState.custom_color : undefined,
        custom_background_id: backgroundMode === "custom" && customBgId ? customBgId : undefined,
        size_key: sizeKey,
        product_category_hint: analysisData?.product_category,
        product_colors: analysisData?.dominant_colors,
      };
      const bg = await generateBackground(bgReq);
      setBgData(bg);
      handleUpdateEditorState({
        color_name: useColor,
        headline_color: bg.palette.text,
        subtitle_color: bg.palette.text,
        cta_bg_color: bg.palette.accent,
      });

      await regeneratePoster({
        background_request: bgReq,
        compose_request: {
          cutout_id: cutoutData.cutout_id,
          background_id: bg.background_id,
          size_key: sizeKey,
          category,
          style,
          color_name: useColor,
          product_name: productName,
          brand_name: editorState.brand_name,
          product_description: productDescription,
          headline: editorState.headline,
          subtitle: editorState.subtitle,
          discount_percentage: editorState.discount_percentage || null,
          price: editorState.price || null,
          cta_text: editorState.cta_text,
          website_or_contact: editorState.website_or_contact || null,
          brand_logo_id: brandLogoId,
          product_x: editorState.product_x,
          product_y: editorState.product_y,
          product_scale: editorState.product_scale,
          shadow_opacity: editorState.shadow_opacity,
          shadow_blur: editorState.shadow_blur,
          shadow_offset_y: editorState.shadow_offset_y,
          show_contact_shadow: editorState.show_contact_shadow,
          show_decorations: editorState.show_decorations,
          decoration_style: editorState.decoration_style,
          design_template: editorState.design_template,
          font_family: editorState.font_family,
        },
      });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Regeneration failed");
    } finally {
      setIsGenerating(false);
      setGenStepText("");
    }
  };

  const handleSyncServer = async (format: "png" | "jpeg") => {
    if (!cutoutData || !bgData) return;
    setIsSavingServer(true);
    try {
      await composePoster({
        cutout_id: cutoutData.cutout_id,
        background_id: bgData.background_id,
        size_key: sizeKey,
        category,
        style,
        color_name: editorState.color_name,
        custom_color: editorState.color_name === "Custom" ? editorState.custom_color : undefined,
        product_name: productName,
        brand_name: editorState.brand_name,
        product_description: productDescription,
        headline: editorState.headline,
        subtitle: editorState.subtitle,
        discount_percentage: editorState.discount_percentage || null,
        price: editorState.price || null,
        cta_text: editorState.cta_text,
        website_or_contact: editorState.website_or_contact || null,
        brand_logo_id: brandLogoId,
        product_x: editorState.product_x,
        product_y: editorState.product_y,
        product_scale: editorState.product_scale,
        shadow_opacity: editorState.shadow_opacity,
        shadow_blur: editorState.shadow_blur,
        shadow_offset_y: editorState.shadow_offset_y,
        show_contact_shadow: editorState.show_contact_shadow,
        show_decorations: editorState.show_decorations,
        decoration_style: editorState.decoration_style,
        design_template: editorState.design_template,
        font_family: editorState.font_family,
        headline_color: editorState.headline_color || null,
        subtitle_color: editorState.subtitle_color || null,
        cta_bg_color: editorState.cta_bg_color || null,
        cta_text_color: editorState.cta_text_color || null,
        badge_color: editorState.badge_color || null,
        output_format: format,
      });
    } catch {
      // Client-side download already succeeded
    } finally {
      setIsSavingServer(false);
    }
  };

  const handleRegenerateSocialKit = async () => {
    setIsGeneratingKit(true);
    try {
      const kit = await generateSocialKit({
        product_name: productName,
        brand_name: editorState.brand_name,
        product_description: productDescription,
        category,
        style,
        headline: editorState.headline,
        subtitle: editorState.subtitle,
        discount_percentage: editorState.discount_percentage || null,
        price: editorState.price || null,
        cta_text: editorState.cta_text,
        website_or_contact: editorState.website_or_contact || null,
        size_key: sizeKey,
        target_audience: targetAudience || null,
        audience_pain_point: audiencePainPoint || null,
      });
      setSocialKit(kit);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to generate post kit");
    } finally {
      setIsGeneratingKit(false);
    }
  };

  const activeDim = options?.dimensions[sizeKey] || { label: "Instagram Post", width: 1080, height: 1080 };

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090B10]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/25">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-white">SocialGen AI</span>
              <span className="ml-2 rounded-md bg-indigo-500/15 px-2 py-0.5 text-[11px] font-semibold text-indigo-300">
                AI Poster Studio
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setView("single")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                view === "single" ? "bg-indigo-600 text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" /> Single Form
            </button>
            <button
              type="button"
              onClick={() => setView("studio")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                view === "studio" ? "bg-indigo-600 text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" /> 3-Step Studio
            </button>
            <button
              type="button"
              onClick={() => {
                setView("history");
                loadHistory();
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                view === "history" ? "bg-indigo-600 text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <History className="h-3.5 w-3.5" /> History
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {!backendConnected && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-xs text-indigo-200">
            <span>
              <strong>Local Browser Memory Mode:</strong> Running 100% locally in your browser with no external API keys required.
            </span>
          </div>
        )}
        {errorMsg && (
          <div className="mb-5 flex items-center justify-between rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-400" />
              <span>{errorMsg}</span>
            </div>
            <button type="button" onClick={() => setErrorMsg(null)} className="text-red-300 hover:text-white">
              Dismiss
            </button>
          </div>
        )}

        {view === "single" && options ? (
          <SingleFormStudio
            options={options}
            uploadData={uploadData}
            cutoutData={cutoutData}
            analysisData={analysisData}
            composedPoster={composedPoster}
            socialKit={socialKit}
            brandLogoUrl={brandLogoUrl}
            customBgUrl={customBgUrl}
            userPrompt={userPrompt}
            productName={productName}
            brandName={brandName}
            productDescription={productDescription}
            headline={headline}
            subtitle={subtitle}
            discountPercentage={discountPercentage}
            price={price}
            ctaText={ctaText}
            websiteOrContact={websiteOrContact}
            targetAudience={targetAudience}
            audiencePainPoint={audiencePainPoint}
            category={category}
            style={style}
            designTemplate={designTemplate}
            backgroundMode={backgroundMode}
            colorName={colorName}
            customColor={customColor}
            sizeKey={sizeKey}
            enableContactShadow={enableContactShadow}
            enableDecorations={enableDecorations}
            enableSocialKit={enableSocialKit}
            isUploading={isUploading}
            isRemovingBg={isRemovingBg}
            isGenerating={isGenerating}
            genStepText={genStepText}
            onUploadFile={handleUploadFile}
            onUploadLogo={handleUploadLogo}
            onUploadCustomBg={handleUploadCustomBg}
            onChangeField={handleCustomizeChange}
            onToggleOption={(field, val) => {
              if (field === "shadow") setEnableContactShadow(val);
              else if (field === "decorations") setEnableDecorations(val);
              else setEnableSocialKit(val);
            }}
            onGenerateAll={() => handleGeneratePoster(true)}
            onOpenFullEditor={() => {
              setView("studio");
              setStage(3);
            }}
          />
        ) : view === "studio" ? (
          <>
            {/* Three-Stage Workflow Stepper */}
            <div className="mb-6 grid grid-cols-3 gap-3">
              {[
                { num: 1, title: "Upload Product", desc: "Isolate & analyze product" },
                { num: 2, title: "Customize Design", desc: "Style, palette & copy" },
                { num: 3, title: "Generate & Edit", desc: "Visual editor & export" },
              ].map((s) => {
                const isDone = stage > s.num;
                const isCurrent = stage === s.num;
                return (
                  <button
                    key={s.num}
                    type="button"
                    disabled={(s.num === 2 && !cutoutData) || (s.num === 3 && !bgData)}
                    onClick={() => setStage(s.num as 1 | 2 | 3)}
                    className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all disabled:cursor-not-allowed disabled:opacity-45 ${
                      isCurrent
                        ? "border-indigo-500 bg-indigo-500/10"
                        : isDone
                        ? "border-emerald-500/40 bg-emerald-500/5"
                        : "border-slate-800 bg-slate-900/50"
                    }`}
                  >
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                        isDone
                          ? "bg-emerald-500 text-slate-950"
                          : isCurrent
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {isDone ? <Check className="h-4 w-4" /> : s.num}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-white">{s.title}</div>
                      <div className="truncate text-[11px] text-slate-400">{s.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {stage === 1 && (
              <StageUpload
                uploadData={uploadData}
                cutoutData={cutoutData}
                analysisData={analysisData}
                productName={productName}
                brandName={brandName}
                productDescription={productDescription}
                brandLogoUrl={brandLogoUrl}
                isUploading={isUploading}
                isRemovingBg={isRemovingBg}
                isAnalyzing={isAnalyzing}
                onUploadFile={handleUploadFile}
                onUploadLogo={handleUploadLogo}
                onRemoveBackground={handleManualRemoveBg}
                onAnalyzeProduct={handleManualAnalyze}
                onChangeProductName={setProductName}
                onChangeBrandName={setBrandName}
                onChangeProductDescription={setProductDescription}
                onNext={() => setStage(2)}
              />
            )}

            {stage === 2 && options && (
              <StageCustomize
                options={options}
                analysisData={analysisData}
                category={category}
                style={style}
                designTemplate={designTemplate}
                backgroundMode={backgroundMode}
                colorName={colorName}
                customColor={customColor}
                customBgUrl={customBgUrl}
                sizeKey={sizeKey}
                headline={headline}
                subtitle={subtitle}
                discountPercentage={discountPercentage}
                price={price}
                ctaText={ctaText}
                websiteOrContact={websiteOrContact}
                targetAudience={targetAudience}
                audiencePainPoint={audiencePainPoint}
                onChange={handleCustomizeChange}
                onUploadCustomBg={handleUploadCustomBg}
                onApplyAiSuggestions={handleApplyAiSuggestions}
                onBack={() => setStage(1)}
                onGenerate={() => handleGeneratePoster(false)}
                isGenerating={isGenerating}
              />
            )}

            {stage === 3 && cutoutData && bgData && (
              <StageEditor
                dimension={activeDim}
                sizeKey={sizeKey}
                cutoutUrl={cutoutData.cutout_url}
                backgroundUrl={bgData.background_url}
                brandLogoUrl={brandLogoUrl}
                palette={bgData.palette || DEFAULT_PALETTE}
                editorState={editorState}
                canUndo={undoStack.length > 0}
                canRedo={redoStack.length > 0}
                isRegenerating={isGenerating}
                isSavingServer={isSavingServer}
                generationStepText={genStepText}
                onUpdateState={handleUpdateEditorState}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onRegenerateBackground={() => handleRegenerateBackground()}
                onChangeBgColor={(c) => handleRegenerateBackground(c)}
                onSyncAndDownload={handleSyncServer}
                onBack={() => setStage(2)}
                socialKit={socialKit}
                isGeneratingKit={isGeneratingKit}
                targetAudience={targetAudience}
                audiencePainPoint={audiencePainPoint}
                onChangeAudience={(field, val) =>
                  field === "targetAudience" ? setTargetAudience(val) : setAudiencePainPoint(val)
                }
                onRegenerateSocialKit={handleRegenerateSocialKit}
              />
            )}
          </>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-indigo-400" />
                <h2 className="text-lg font-bold text-white">Generated Poster History</h2>
              </div>
              <button
                type="button"
                onClick={loadHistory}
                className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Refresh
              </button>
            </div>

            {historyItems.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-12 text-center text-sm text-slate-400">
                No posters generated yet. Create your first ad in AI Poster Studio!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {historyItems.map((item) => (
                  <div
                    key={item.poster_id}
                    className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-4 flex flex-col gap-3"
                  >
                    <div className="flex h-64 items-center justify-center overflow-hidden rounded-xl bg-slate-950">
                      <img
                        src={item.poster_url}
                        alt={String(item.metadata?.headline || item.poster_id)}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-white">
                          {String(item.metadata?.headline || "Untitled Poster")}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                          <Clock className="h-3 w-3" />
                          {item.width}×{item.height} • {item.format.toUpperCase()}
                        </div>
                      </div>
                      <a
                        href={item.download_url}
                        download
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                      >
                        Download
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
