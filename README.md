# Atricent v2.0 — AI Personal Stylist & Digital Wardrobe

Free, local-only, mobile-first PWA (optimized for **Samsung Galaxy S24** and desktop). All photos, wardrobe items, outfits, calendars, packing lists, and settings stay privately inside your browser (`localStorage` + `IndexedDB`) with zero sign-in and zero mandatory API keys.

## What's New in v2.0
- **Hybrid AI Clothing Identifier (`js/vision-ai.js`)**
  - **On-Device Neural AI** via lazy-loaded **TensorFlow.js + MobileNet v2** (free, runs directly on your device with 120+ apparel/shoe/accessory mappings).
  - Extracts rich color names, **Warm / Cool / Neutral undertone**, and garment **pattern/texture** (`Solid`, `Striped`, `Check / Plaid`, `Textured / Knit`, `Print / Pattern`).
  - Optional **personal Gemini Vision API key** setting (stored only locally on your phone) for ultra-accurate fabric/ethnic-wear identification (`Kurta`, `Saree`, `Lehenga`, etc.) and conversational styling.
- **Bulk AI Smart Upload (1–15 Photos)** — pick multiple photos from your S24 gallery at once, review auto-detected categories/colors/patterns/values, toggle light-background cutout cleanup, and save all in one tap.
- **Smart Wardrobe Rearranger** — regroup your closet into shelves by **Color**, **Category**, **Occasion**, **Season**, **Formality**, or **Pattern**, plus a **My Clothes Only** toggle and **Clear / Restore Demo Items**.
- **Closet Intelligence & Personal Color Season** — palette match scoring (`Warm Spring`, `Cool Summer`, `Neutral Autumn`, `Deep Winter`), AI Wardrobe Gap Report, and **Underworn Gems** quick-styling.
- **5 Styles & Chat** — generate 5 coordinated looks at once with 1-tap **Rearrange** flat-lay variations, plus conversational **AI Stylist Chat** (e.g., *"Swap shoes for sneakers"*, *"Remove blazer"*, *"Rainy office day"*).
- **7-Day Outfit Calendar** — **Auto-Plan My Week** and **Mark Worn** to track real cost-per-wear across every garment.
- **Pack My Bag** — minimal capsule trip packing lists showing mix-and-match outfit counts with interactive checklists.
- **Live Local Weather** — free keyless **Open-Meteo** weather lookup to tailor daily outfit warmth.

## Core Features
- **Feed (`Social` & `Products`)**, **Digital Wardrobe**, **Outfits & AI**, **Virtual Try-On Studio**, **Personalized Shop & Demo Bag**, **Profile & Inspiration Lists**, **Style Quiz**, `INR ₹` / `USD $` currency toggle, and JSON backup export/import.

## Install on Samsung Galaxy S24
1. Open **https://vishnu5063.github.io/atricent-app/** in **Chrome** on your S24.
2. Tap **⋮** → **Add to Home screen** → **Install**.
3. Launch **Atricent** full-screen from your home screen with the teal **A** icon.
