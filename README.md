# SocialGen AI — AI Poster Studio

Full-stack AI-powered Product Poster Generator that transforms ordinary product photographs into ready-to-use social media advertisements.

## Architecture

- **Backend (`d:\bot\backend`)**: FastAPI + Pillow + `rembg` (U2Net) + pluggable AI vision & background generation providers.
  - `services/background_removal.py`: Local `rembg` segmentation (with optional `remove.bg` API fallback) producing transparent PNG cutouts.
  - `services/product_analysis.py`: Gemini Vision (`GEMINI_API_KEY`) with local Pillow/NumPy visual analysis fallback.
  - `services/background_generation.py`: Pluggable background generator (`studio_procedural`, `gemini_imagen`, `openai`, `stability`, plus solid, gradient, and custom upload).
  - `services/poster_composition.py`: High-resolution Pillow compositor with contact shadows, ambient drop shadows, decorative elements, and crisp TrueType typography.
  - `services/image_export.py`: PNG/JPEG export and poster history persistence (`data/history.json`).
- **Frontend (`d:\bot\frontend`)**: React + TypeScript + Tailwind CSS + HTML5 Canvas interactive visual editor with three-stage workflow:
  1. **Upload Product**: Upload JPG/PNG/WEBP, preview original vs. transparent cutout, run AI product analysis.
  2. **Customize Design**: Choose category, visual style, background mode, color palette, promotional copy, and export dimensions.
  3. **Generate & Edit**: Interactive Canvas editor with drag-and-drop product positioning, shadow/typography/decoration controls, undo/redo, background regeneration, and PNG/JPEG download.

## Running Locally

### 1. Backend
```powershell
cd d:\bot\backend
copy .env.example .env   # Optional: add GEMINI_API_KEY, OPENAI_API_KEY, etc.
d:\bot\backend\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

### 2. Frontend
```powershell
cd d:\bot\frontend
npm run dev
```
Open `http://localhost:5173`.
