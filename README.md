# Atricent v3.0 — Editorial AI Personal Stylist & Digital Wardrobe

Free, local-only, mobile-first PWA (built for **Samsung Galaxy S24** and desktop). Zero sign-in and zero mandatory API keys — all photos, wardrobe items, outfits, and learned preferences stay privately inside your browser (`localStorage` + `IndexedDB`).

## What's New in v3.0
- **Self-Learning AI Brain (`js/ai-brain.js`)** — Learns directly from **👍 Love**, **👎 Skip**, **Wear Today**, **Swaps**, and **Tag Corrections** (k-NN prototype memory). Tracks item & pair affinities, color/fabric/aesthetic weights, avoided combinations, and occasion formality preferences.
- **7-Pillar Stylist Ranker (`js/ai-engine.js`)** — Scores dozens of candidate outfits across **60-30-10 Palette Ratio**, **Sandwich Rule**, **Proportion Balance**, **Texture Contrast**, **Weather & Fabric Physics** (including rain-safe shoe awareness), **Formality Cohesion**, and **Your Learned AI Taste**.
- **Zero-Shot CLIP Fashion Vision (`js/vision-ai.js`)** — Opt-in on-device **`Xenova/clip-vit-base-patch32`** (50+ Western & Indian wear labels including *Kurta, Saree, Lehenga, Nehru Jacket, Oxford Shirt, Wide-Leg Trousers, Loafers, Court Sneakers* + fabric detection), plus fast **MobileNet v2** fallback and optional personal **Gemini 2.5 Flash / OpenAI GPT-4o mini / OpenRouter** API key settings.
- **Editorial Magazine UI** — *Instrument Serif* + *Plus Jakarta Sans* typography, **Daily AI Pick Hero Card** on Feed, overlapping proportional **Magazine Flat-Lay Collages**, 5-bar stylist critique breakdown, and interactive cutout sensitivity slider.
- **AI Brain Tab & Closet Superpowers** — **Screenshot-to-Match** (upload an Instagram/Pinterest look to recreate from your own closet), **10-Piece Capsule Wardrobe Builder**, and **Power Pairings** inside every wardrobe item modal.

## Live App & Galaxy S24 Install
1. Open **https://vishnu5063.github.io/atricent-app/** in **Chrome** on your Galaxy S24.
2. Tap **⋮** → **Add to Home screen** → **Install**.
3. Launch **Atricent** full-screen from your home screen with the teal **A** icon.
