// Atricent v3.0 Multimodal Fashion Vision Engine
// Tier 0: Optional User API Key (Gemini 2.5 Flash / OpenAI GPT-4o-mini / OpenRouter Vision)
// Tier 1: Real Zero-Shot CLIP ViT-B/32 (@xenova/transformers, custom 50+ Western + Indian fashion labels)
// Tier 2: Fast On-Device Neural Net (TensorFlow.js MobileNet v2)
// Tier 3: Personal k-NN Correction Memory + Rich Undertone Color & Pattern Vision
(function (global) {
  'use strict';

  const TFJS_URL = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.20.0/dist/tf.min.js';
  const MOBILENET_URL = 'https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js';
  const TRANSFORMERS_ESM = 'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js';

  let mobilenetModel = null, mobilenetPromise = null;
  let clipClassifier = null, clipPromise = null;
  let clipStatus = 'unloaded'; // unloaded | loading | ready | error

  // Curated Western + Indian Ethnic fashion labels for CLIP zero-shot classification
  const CLIP_GARMENT_PROMPTS = [
    { label: 'a photo of a plain crew-neck t-shirt', category: 'Tops', sub: 'Crew T-Shirt', formality: 1, warmth: 1, price: 28, fit: 'Relaxed' },
    { label: 'a photo of a crisp white button-down oxford or linen shirt', category: 'Tops', sub: 'Button-Down Shirt', formality: 3, warmth: 1, price: 82, fit: 'Relaxed' },
    { label: 'a photo of a striped cotton button-up shirt', category: 'Tops', sub: 'Striped Shirt', formality: 2, warmth: 2, price: 72, fit: 'Oversized' },
    { label: 'a photo of a polo shirt', category: 'Tops', sub: 'Polo Shirt', formality: 2, warmth: 1, price: 48, fit: 'Classic' },
    { label: 'a photo of a ribbed knit sweater or cashmere jumper', category: 'Tops', sub: 'Knit Sweater', formality: 3, warmth: 4, price: 120, fit: 'Relaxed' },
    { label: 'a photo of a pullover hoodie or sweatshirt', category: 'Tops', sub: 'Hoodie / Sweatshirt', formality: 1, warmth: 3, price: 65, fit: 'Oversized' },
    { label: 'a photo of a blouse or sleeveless top', category: 'Tops', sub: 'Blouse / Top', formality: 2, warmth: 1, price: 54, fit: 'Fitted' },
    { label: 'a photo of an Indian kurta or tunic top', category: 'Tops', sub: 'Kurta', formality: 3, warmth: 2, price: 62, fit: 'Relaxed' },
    { label: 'a photo of a tailored wool blazer or suit jacket', category: 'Outerwear', sub: 'Wool Blazer', formality: 4, warmth: 3, price: 210, fit: 'Tailored' },
    { label: 'a photo of a classic beige belted trench coat', category: 'Outerwear', sub: 'Trench Coat', formality: 3, warmth: 4, price: 320, fit: 'Relaxed' },
    { label: 'a photo of a denim trucker jacket', category: 'Outerwear', sub: 'Denim Jacket', formality: 2, warmth: 3, price: 110, fit: 'Relaxed' },
    { label: 'a photo of a black leather biker or bomber jacket', category: 'Outerwear', sub: 'Leather / Bomber Jacket', formality: 2, warmth: 3, price: 220, fit: 'Fitted' },
    { label: 'a photo of a quilted puffer winter jacket', category: 'Outerwear', sub: 'Puffer Jacket', formality: 1, warmth: 5, price: 165, fit: 'Oversized' },
    { label: 'a photo of an Indian Nehru jacket or ethnic waistcoat', category: 'Outerwear', sub: 'Nehru Jacket', formality: 4, warmth: 2, price: 95, fit: 'Tailored' },
    { label: 'a photo of a knit cardigan sweater', category: 'Outerwear', sub: 'Cardigan', formality: 2, warmth: 3, price: 85, fit: 'Relaxed' },
    { label: 'a photo of straight-leg blue denim jeans', category: 'Bottoms', sub: 'Denim Jeans', formality: 2, warmth: 3, price: 105, fit: 'Straight' },
    { label: 'a photo of wide-leg pleated tailored trousers', category: 'Bottoms', sub: 'Wide-Leg Trousers', formality: 3, warmth: 2, price: 125, fit: 'Wide-Leg' },
    { label: 'a photo of slim chino pants or dark formal slacks', category: 'Bottoms', sub: 'Chinos / Slacks', formality: 3, warmth: 2, price: 90, fit: 'Tailored' },
    { label: 'a photo of cargo pants or cotton joggers', category: 'Bottoms', sub: 'Cargo / Joggers', formality: 1, warmth: 2, price: 72, fit: 'Relaxed' },
    { label: 'a photo of shorts', category: 'Bottoms', sub: 'Shorts', formality: 1, warmth: 1, price: 46, fit: 'Relaxed' },
    { label: 'a photo of a midi or mini skirt', category: 'Bottoms', sub: 'Skirt', formality: 3, warmth: 1, price: 78, fit: 'Relaxed' },
    { label: 'a photo of a silk satin slip dress or evening dress', category: 'Dresses', sub: 'Slip / Evening Dress', formality: 4, warmth: 1, price: 190, fit: 'Fitted' },
    { label: 'a photo of a casual cotton summer sundress', category: 'Dresses', sub: 'Sundress', formality: 2, warmth: 1, price: 88, fit: 'Relaxed' },
    { label: 'a photo of an Indian saree or lehenga festive outfit', category: 'Dresses', sub: 'Saree / Lehenga', formality: 5, warmth: 2, price: 240, fit: 'Tailored' },
    { label: 'a photo of a salwar kameez or ethnic suit set', category: 'Dresses', sub: 'Ethnic Set', formality: 4, warmth: 2, price: 115, fit: 'Relaxed' },
    { label: 'a photo of clean white low-top leather court sneakers', category: 'Shoes', sub: 'Court Sneakers', formality: 2, warmth: 2, price: 125, fit: 'Classic' },
    { label: 'a photo of athletic running shoes or sporty sneakers', category: 'Shoes', sub: 'Running Sneakers', formality: 1, warmth: 2, price: 115, fit: 'Classic' },
    { label: 'a photo of polished black or brown leather penny loafers', category: 'Shoes', sub: 'Penny Loafers', formality: 4, warmth: 2, price: 155, fit: 'Classic' },
    { label: 'a photo of formal oxford or derby leather dress shoes', category: 'Shoes', sub: 'Dress Shoes', formality: 5, warmth: 2, price: 175, fit: 'Classic' },
    { label: 'a photo of leather ankle chelsea boots', category: 'Shoes', sub: 'Chelsea Boots', formality: 3, warmth: 4, price: 180, fit: 'Classic' },
    { label: 'a photo of sandals, slides, or flat footwear', category: 'Shoes', sub: 'Sandals', formality: 2, warmth: 1, price: 58, fit: 'Classic' },
    { label: 'a photo of heeled sandals or dress pumps', category: 'Shoes', sub: 'Heels', formality: 4, warmth: 1, price: 110, fit: 'Classic' },
    { label: 'a photo of a structured leather crossbody or shoulder bag', category: 'Accessories', sub: 'Crossbody Bag', formality: 3, warmth: 2, price: 220, fit: 'Classic' },
    { label: 'a photo of a canvas or leather tote bag', category: 'Accessories', sub: 'Tote Bag', formality: 2, warmth: 2, price: 115, fit: 'Classic' },
    { label: 'a photo of a backpack', category: 'Accessories', sub: 'Backpack', formality: 1, warmth: 2, price: 95, fit: 'Classic' },
    { label: 'a photo of sunglasses', category: 'Accessories', sub: 'Sunglasses', formality: 2, warmth: 1, price: 90, fit: 'Classic' },
    { label: 'a photo of a wristwatch', category: 'Accessories', sub: 'Watch', formality: 3, warmth: 2, price: 190, fit: 'Classic' },
    { label: 'a photo of a leather belt', category: 'Accessories', sub: 'Leather Belt', formality: 3, warmth: 2, price: 52, fit: 'Classic' },
    { label: 'a photo of a scarf, shawl, or dupatta', category: 'Accessories', sub: 'Scarf / Dupatta', formality: 3, warmth: 3, price: 58, fit: 'Classic' }
  ];

  const CLIP_FABRIC_PROMPTS = [
    'cotton fabric', 'linen fabric', 'silk satin shiny fabric', 'denim twill fabric',
    'wool tailored fabric', 'chunky ribbed knitwear fabric', 'smooth leather', 'velvet or embroidered fabric'
  ];

  const TAXONOMY = [
    { re: /trench|overcoat|cloak|poncho|cape|parka|raincoat/, category: 'Outerwear', sub: 'Coat / Trench', formality: 3, warmth: 4, price: 220, fit: 'Relaxed', fabric: 'Gabardine', seasons: ['Autumn', 'Winter', 'Spring'], occasions: ['Office', 'Travel', 'Date Night'] },
    { re: /suit|tuxedo|academic gown|blazer|lab coat|military uniform/, category: 'Outerwear', sub: 'Blazer / Jacket', formality: 4, warmth: 3, price: 195, fit: 'Tailored', fabric: 'Wool', seasons: ['Spring', 'Autumn', 'Winter'], occasions: ['Office', 'Summer Formal', 'Date Night'] },
    { re: /cardigan|windbreaker|bomber|leather jacket|denim jacket|vest|nehru/, category: 'Outerwear', sub: 'Jacket / Cardigan', formality: 2, warmth: 3, price: 120, fit: 'Relaxed', fabric: 'Cotton', seasons: ['Spring', 'Autumn', 'Winter'], occasions: ['Summer Casual', 'Travel', 'Streetwear'] },
    { re: /sweatshirt|hoodie|fleece|pullover|sweater|knit|jersey/, category: 'Tops', sub: 'Knitwear / Tee', formality: 2, warmth: 3, price: 72, fit: 'Relaxed', fabric: 'Knit', seasons: ['Autumn', 'Winter', 'Spring'], occasions: ['Summer Casual', 'Streetwear', 'Travel'] },
    { re: /t-shirt|tee|polo|tank|maillot|singlet/, category: 'Tops', sub: 'T-Shirt / Top', formality: 1, warmth: 1, price: 32, fit: 'Relaxed', fabric: 'Cotton', seasons: ['Spring', 'Summer', 'Autumn'], occasions: ['Summer Casual', 'Streetwear', 'Travel'] },
    { re: /shirt|blouse|tunic|kurta|oxford|flannel|poplin/, category: 'Tops', sub: 'Shirt / Kurta', formality: 3, warmth: 2, price: 78, fit: 'Relaxed', fabric: 'Linen', seasons: ['Spring', 'Summer', 'Autumn'], occasions: ['Office', 'Summer Casual', 'Date Night'] },
    { re: /jean|denim/, category: 'Bottoms', sub: 'Denim Jeans', formality: 2, warmth: 3, price: 98, fit: 'Straight', fabric: 'Denim', seasons: ['All'], occasions: ['Summer Casual', 'Streetwear', 'Travel'] },
    { re: /trouser|pant|slack|chino|pajama|sweatpant|jogger|legging|short/, category: 'Bottoms', sub: 'Trousers / Pants', formality: 3, warmth: 2, price: 92, fit: 'Wide-Leg', fabric: 'Wool Blend', seasons: ['All'], occasions: ['Office', 'Summer Casual', 'Travel'] },
    { re: /miniskirt|skirt|overskirt|sarong|kilt/, category: 'Bottoms', sub: 'Skirt', formality: 3, warmth: 1, price: 74, fit: 'Relaxed', fabric: 'Cotton', seasons: ['Spring', 'Summer'], occasions: ['Date Night', 'Summer Casual', 'Evening / Festive'] },
    { re: /gown|dress|saree|sari|lehenga|kimono|abaya|robe|slip|jumpsuit|kaftan/, category: 'Dresses', sub: 'Dress / Ethnic', formality: 4, warmth: 1, price: 165, fit: 'Fitted', fabric: 'Silk', seasons: ['Spring', 'Summer', 'Autumn'], occasions: ['Date Night', 'Evening / Festive', 'Summer Formal'] },
    { re: /running shoe|sneaker|tennis shoe|athletic|trainer/, category: 'Shoes', sub: 'Sneakers', formality: 1, warmth: 2, price: 115, fit: 'Classic', fabric: 'Leather', seasons: ['All'], occasions: ['Summer Casual', 'Streetwear', 'Travel'] },
    { re: /loafer|oxford|moccasin|dress shoe|boat shoe|clog/, category: 'Shoes', sub: 'Loafers', formality: 4, warmth: 2, price: 148, fit: 'Classic', fabric: 'Leather', seasons: ['All'], occasions: ['Office', 'Summer Formal', 'Date Night'] },
    { re: /boot|chelsea/, category: 'Shoes', sub: 'Boots', formality: 3, warmth: 4, price: 165, fit: 'Classic', fabric: 'Leather', seasons: ['Autumn', 'Winter'], occasions: ['Streetwear', 'Travel', 'Date Night'] },
    { re: /sandal|heel|pump|stiletto|slipper/, category: 'Shoes', sub: 'Sandals / Heels', formality: 3, warmth: 1, price: 88, fit: 'Classic', fabric: 'Leather', seasons: ['Spring', 'Summer'], occasions: ['Summer Casual', 'Date Night', 'Evening / Festive'] },
    { re: /handbag|purse|mailbag|tote|clutch|satchel|bag|wallet/, category: 'Accessories', sub: 'Handbag / Tote', formality: 3, warmth: 2, price: 185, fit: 'Classic', fabric: 'Leather', seasons: ['All'], occasions: ['Office', 'Summer Casual', 'Date Night'] },
    { re: /backpack|rucksack/, category: 'Accessories', sub: 'Backpack', formality: 1, warmth: 2, price: 95, fit: 'Classic', fabric: 'Canvas', seasons: ['All'], occasions: ['Travel', 'Streetwear', 'Office'] },
    { re: /sunglass|dark glass|spectacle/, category: 'Accessories', sub: 'Sunglasses', formality: 2, warmth: 1, price: 90, fit: 'Classic', fabric: 'Acetate', seasons: ['Spring', 'Summer'], occasions: ['Summer Casual', 'Travel'] },
    { re: /watch|bracelet|necklace|ring|earring/, category: 'Accessories', sub: 'Watch / Jewelry', formality: 3, warmth: 2, price: 135, fit: 'Classic', fabric: 'Metal', seasons: ['All'], occasions: ['Office', 'Date Night', 'Evening / Festive'] },
    { re: /scarf|stole|shawl|dupatta|tie|belt|hat|cap|beret|beanie/, category: 'Accessories', sub: 'Scarf / Belt / Hat', formality: 2, warmth: 3, price: 55, fit: 'Classic', fabric: 'Wool', seasons: ['Autumn', 'Winter', 'Spring'], occasions: ['Office', 'Travel', 'Summer Casual'] }
  ];

  const RICH_COLORS = [
    { name: 'Jet Black', hex: '#181A1D', tone: 'Neutral' }, { name: 'Charcoal', hex: '#3F444A', tone: 'Cool' },
    { name: 'Slate Gray', hex: '#687179', tone: 'Cool' }, { name: 'Heather Gray', hex: '#9EA5AA', tone: 'Cool' },
    { name: 'Ivory', hex: '#F3F0E8', tone: 'Warm' }, { name: 'Pure White', hex: '#F8F9FA', tone: 'Neutral' },
    { name: 'Cream', hex: '#EAE2D3', tone: 'Warm' }, { name: 'Oatmeal', hex: '#CFC4B4', tone: 'Warm' },
    { name: 'Stone Taupe', hex: '#B4A796', tone: 'Neutral' }, { name: 'Camel', hex: '#C2A37E', tone: 'Warm' },
    { name: 'Cognac Tan', hex: '#9E6642', tone: 'Warm' }, { name: 'Espresso', hex: '#523A2E', tone: 'Warm' },
    { name: 'Terracotta', hex: '#B87253', tone: 'Warm' }, { name: 'Rust', hex: '#9D4B34', tone: 'Warm' },
    { name: 'Mustard', hex: '#C69A3D', tone: 'Warm' }, { name: 'Dusty Rose', hex: '#C99699', tone: 'Cool' },
    { name: 'Blush Pink', hex: '#E4C4C5', tone: 'Cool' }, { name: 'Burgundy', hex: '#6B2A36', tone: 'Cool' },
    { name: 'Crimson Red', hex: '#A52B2D', tone: 'Warm' }, { name: 'Sage Olive', hex: '#7A8564', tone: 'Warm' },
    { name: 'Forest Green', hex: '#2F523D', tone: 'Cool' }, { name: 'Mint Teal', hex: '#5AAAB1', tone: 'Cool' },
    { name: 'Deep Teal', hex: '#1F6D75', tone: 'Cool' }, { name: 'Sky Blue', hex: '#96B8D8', tone: 'Cool' },
    { name: 'Indigo Denim', hex: '#446485', tone: 'Cool' }, { name: 'Midnight Navy', hex: '#23344D', tone: 'Cool' },
    { name: 'Lavender', hex: '#A69FC0', tone: 'Cool' }, { name: 'Champagne', hex: '#E1CEBA', tone: 'Warm' }
  ];

  function hexToRgb(hex) {
    const c = (hex || '#888888').replace('#', '');
    const n = parseInt(c.length === 3 ? c.split('').map(x => x + x).join('') : c, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbDist(a, b) {
    const rm = (a[0] + b[0]) / 2;
    const dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
    return Math.sqrt(((512 + rm) * dr * dr) / 256 + 4 * dg * dg + ((767 - rm) * db * db) / 256);
  }

  function mapRichColor(rgb) {
    let best = RICH_COLORS[0], bd = Infinity;
    for (const c of RICH_COLORS) {
      const d = rgbDist(rgb, hexToRgb(c.hex));
      if (d < bd) { bd = d; best = c; }
    }
    const hex = '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    return { name: best.name, hex, tone: best.tone, refHex: best.hex };
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Failed loading ' + src));
      document.head.appendChild(s);
    });
  }

  function loadImg(src) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = src;
    });
  }

  // Lazy-load real Zero-Shot CLIP ViT-B/32 via @xenova/transformers (runs privately in browser CacheStorage)
  async function ensureClipModel(onStatus) {
    if (clipClassifier) return clipClassifier;
    if (clipPromise) return clipPromise;
    clipStatus = 'loading';
    if (onStatus) onStatus('Downloading CLIP Fashion AI (~85MB once, cached offline)...');
    clipPromise = (async () => {
      try {
        const mod = await import(TRANSFORMERS_ESM);
        if (mod.env) {
          mod.env.allowLocalModels = false;
          mod.env.useBrowserCache = true;
        }
        clipClassifier = await mod.pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32', {
          quantized: true
        });
        clipStatus = 'ready';
        if (onStatus) onStatus('CLIP Zero-Shot Fashion AI ready!');
        return clipClassifier;
      } catch (err) {
        console.warn('CLIP load fallback:', err.message);
        clipStatus = 'error';
        clipPromise = null;
        return null;
      }
    })();
    return clipPromise;
  }

  async function ensureNeuralModel(onStatus) {
    if (mobilenetModel) return mobilenetModel;
    if (mobilenetPromise) return mobilenetPromise;
    if (onStatus) onStatus('Loading fast on-device MobileNet v2...');
    mobilenetPromise = (async () => {
      try {
        await loadScript(TFJS_URL);
        await loadScript(MOBILENET_URL);
        if (!window.mobilenet) throw new Error('mobilenet missing');
        mobilenetModel = await window.mobilenet.load({ version: 2, alpha: 1.0 });
        return mobilenetModel;
      } catch {
        mobilenetPromise = null;
        return null;
      }
    })();
    return mobilenetPromise;
  }

  async function analyzeVisualFeatures(src) {
    const img = await loadImg(src);
    const size = 112;
    const cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0, size, size);
    const d = ctx.getImageData(0, 0, size, size).data;

    const corners = [
      [d[0], d[1], d[2]],
      [d[(size - 1) * 4], d[(size - 1) * 4 + 1], d[(size - 1) * 4 + 2]],
      [d[size * (size - 1) * 4], d[size * (size - 1) * 4 + 1], d[size * (size - 1) * 4 + 2]],
      [d[(size * size - 1) * 4], d[(size * size - 1) * 4 + 1], d[(size * size - 1) * 4 + 2]]
    ];
    const bg = [0, 1, 2].map(k => Math.round(corners.reduce((s, c) => s + c[k], 0) / 4));

    const buckets = new Map();
    const gray = new Float32Array(size * size);
    let fgCount = 0;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        const rgb = [d[i], d[i + 1], d[i + 2]];
        gray[y * size + x] = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
        if (d[i + 3] < 120) continue;
        const inCenter = x > size * 0.18 && x < size * 0.82 && y > size * 0.15 && y < size * 0.85;
        if (!inCenter && rgbDist(rgb, bg) < 28) continue;
        if (rgbDist(rgb, bg) < 16) continue;
        fgCount++;
        const key = `${Math.round(rgb[0] / 26) * 26},${Math.round(rgb[1] / 26) * 26},${Math.round(rgb[2] / 26) * 26}`;
        const prev = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0 };
        prev.r += rgb[0]; prev.g += rgb[1]; prev.b += rgb[2]; prev.n++;
        buckets.set(key, prev);
      }
    }

    const topColors = [];
    for (const b of Array.from(buckets.values()).sort((a, b) => b.n - a.n)) {
      const rgb = [b.r / b.n, b.g / b.n, b.b / b.n];
      if (topColors.every(tc => rgbDist(rgb, tc.rgb) > 48)) {
        topColors.push({ ...mapRichColor(rgb), rgb, n: b.n });
        if (topColors.length >= 4) break;
      }
    }

    let gxSum = 0, gySum = 0, samples = 0;
    for (let y = Math.floor(size * 0.3); y < Math.floor(size * 0.7); y++) {
      for (let x = Math.floor(size * 0.3); x < Math.floor(size * 0.7); x++) {
        const idx = y * size + x;
        gxSum += Math.abs(gray[idx + 1] - gray[idx - 1]);
        gySum += Math.abs(gray[idx + size] - gray[idx - size]);
        samples++;
      }
    }
    const mgx = gxSum / Math.max(1, samples), mgy = gySum / Math.max(1, samples);
    const totalEdge = (mgx + mgy) / 2, ratioHV = mgx / Math.max(0.5, mgy);

    let pattern = 'Solid';
    if (totalEdge > 22 && (ratioHV > 1.75 || ratioHV < 0.57)) pattern = 'Striped';
    else if (totalEdge > 25 && topColors.length >= 2 && topColors[1].n > fgCount * 0.14) pattern = 'Check / Plaid';
    else if (totalEdge > 19) pattern = 'Textured / Knit';
    else if (topColors.length >= 3 && topColors[2].n > fgCount * 0.12) pattern = 'Print / Pattern';

    return {
      primary: topColors[0] || { name: 'Oatmeal', hex: '#CFC4B4', tone: 'Warm' },
      secondary: topColors[1] || null,
      palette: topColors,
      pattern,
      aspect: img.width / Math.max(1, img.height)
    };
  }

  // Interactive Smart Background Cutout with tunable threshold & soft feather
  async function createSmartCutout(src, threshold = 34, feather = 1) {
    const img = await loadImg(src);
    const maxDim = 540;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    const corners = [
      [d[0], d[1], d[2]],
      [d[(w - 1) * 4], d[(w - 1) * 4 + 1], d[(w - 1) * 4 + 2]],
      [d[w * (h - 1) * 4], d[w * (h - 1) * 4 + 1], d[w * (h - 1) * 4 + 2]],
      [d[(w * h - 1) * 4], d[(w * h - 1) * 4 + 1], d[(w * h - 1) * 4 + 2]]
    ];
    const bg = [0, 1, 2].map(k => corners.reduce((s, c) => s + c[k], 0) / 4);
    const visited = new Uint8Array(w * h);
    const stack = [];
    const push = (x, y) => {
      const idx = y * w + x;
      if (visited[idx]) return;
      const p = idx * 4;
      if (Math.hypot(d[p] - bg[0], d[p + 1] - bg[1], d[p + 2] - bg[2]) <= threshold) {
        visited[idx] = 1;
        stack.push(x, y);
      }
    };
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
    while (stack.length) {
      const y = stack.pop(), x = stack.pop();
      d[(y * w + x) * 4 + 3] = 0;
      if (x > 0) push(x - 1, y);
      if (x < w - 1) push(x + 1, y);
      if (y > 0) push(x, y - 1);
      if (y < h - 1) push(x, y + 1);
    }
    if (feather > 0) {
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const p = (y * w + x) * 4;
          if (d[p + 3] === 255) {
            let zeroAdj = 0;
            if (d[p - 4 + 3] === 0) zeroAdj++;
            if (d[p + 4 + 3] === 0) zeroAdj++;
            if (d[p - w * 4 + 3] === 0) zeroAdj++;
            if (d[p + w * 4 + 3] === 0) zeroAdj++;
            if (zeroAdj > 0) d[p + 3] = zeroAdj >= 2 ? 110 : 185;
          }
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
    return cv.toDataURL('image/png');
  }

  // Multi-provider frontier Vision LLM caller (optional user API key stored locally)
  async function identifyWithCloudVLM(dataUrl, aiSettings = {}) {
    const prompt = `Analyze this garment photo and return ONLY valid JSON:
{"name":"short title max 5 words","category":"Tops|Bottoms|Outerwear|Dresses|Shoes|Accessories","subCategory":"exact type e.g. Kurta, Saree, Oxford Shirt, Wide Trousers, Blazer, Court Sneakers","colorName":"fashion color","colorHex":"#rrggbb","undertone":"Warm|Cool|Neutral","pattern":"Solid|Striped|Check / Plaid|Textured / Knit|Print / Pattern|Embroidered","fabric":"Cotton|Linen|Silk|Denim|Wool|Cashmere|Leather|Knit|Velvet","fit":"Fitted|Relaxed|Oversized|Tailored|Wide-Leg|Straight|Classic","seasons":["Spring","Summer","Autumn","Winter"],"occasions":["Office","Summer Casual","Date Night","Evening / Festive","Travel","Streetwear"],"formality":3,"warmth":2,"estimatedPriceUsd":65,"brandGuess":"Personal or visible brand","styleTags":["Minimalist","Smart Casual"],"notes":"one concise stylist tip"}`;

    const hasGemini = aiSettings.geminiApiKey && aiSettings.geminiApiKey.trim().length > 10;
    const hasOpenAI = aiSettings.openaiApiKey && aiSettings.openaiApiKey.trim().length > 10;
    const hasOR = aiSettings.openrouterApiKey && aiSettings.openrouterApiKey.trim().length > 10;
    const pref = aiSettings.provider || 'auto';

    const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!m) return null;

    if ((pref === 'gemini' || pref === 'auto') && hasGemini) {
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(aiSettings.geminiApiKey.trim())}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: m[1], data: m[2] } }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.15 } })
      });
      if (!resp.ok) throw new Error('Gemini ' + resp.status);
      const j = await resp.json();
      const parsed = JSON.parse((j?.candidates?.[0]?.content?.parts?.[0]?.text || '').replace(/```json|```/g, '').trim());
      return { ...parsed, engine: 'Gemini 2.5 Flash', confidence: 98 };
    }

    if ((pref === 'openai' || pref === 'auto') && hasOpenAI) {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aiSettings.openaiApiKey.trim()}` },
        body: JSON.stringify({
          model: 'gpt-4o-mini', response_format: { type: 'json_object' }, temperature: 0.15,
          messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: dataUrl } }] }]
        })
      });
      if (!resp.ok) throw new Error('OpenAI ' + resp.status);
      const j = await resp.json();
      const parsed = JSON.parse(j?.choices?.[0]?.message?.content || '{}');
      return { ...parsed, engine: 'GPT-4o mini Vision', confidence: 98 };
    }

    if ((pref === 'openrouter' || pref === 'auto') && hasOR) {
      const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aiSettings.openrouterApiKey.trim()}` },
        body: JSON.stringify({
          model: 'google/gemini-2.0-flash-exp:free', temperature: 0.2,
          messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: dataUrl } }] }]
        })
      });
      if (!resp.ok) throw new Error('OpenRouter ' + resp.status);
      const j = await resp.json();
      const parsed = JSON.parse((j?.choices?.[0]?.message?.content || '').replace(/```json|```/g, '').trim());
      return { ...parsed, engine: 'OpenRouter Vision', confidence: 96 };
    }
    return null;
  }

  function matchTaxonomy(text) {
    const t = (text || '').toLowerCase();
    for (const row of TAXONOMY) if (row.re.test(t)) return row;
    return null;
  }

  async function identifyGarment(dataUrl, filename = '', options = {}) {
    const { aiSettings = {}, brain = null, onStatus = null } = options;

    // Tier 0: Optional Frontier Cloud VLM (Gemini / OpenAI / OpenRouter)
    try {
      const vlm = await identifyWithCloudVLM(dataUrl, aiSettings);
      if (vlm && vlm.category) {
        const valid = ['Tops', 'Bottoms', 'Outerwear', 'Dresses', 'Shoes', 'Accessories'];
        if (!valid.includes(vlm.category)) vlm.category = 'Tops';
        return {
          name: vlm.name || `${vlm.colorName} ${vlm.subCategory || vlm.category}`,
          brand: vlm.brandGuess || 'Personal', category: vlm.category,
          subCategory: vlm.subCategory || vlm.category,
          colorName: vlm.colorName || 'Neutral', colorHex: vlm.colorHex || '#CFC4B4',
          undertone: vlm.undertone || 'Neutral', pattern: vlm.pattern || 'Solid',
          fabric: vlm.fabric || 'Cotton', fit: vlm.fit || 'Relaxed',
          price: Number(vlm.estimatedPriceUsd) || 65, formality: Number(vlm.formality) || 3, warmth: Number(vlm.warmth) || 2,
          seasons: vlm.seasons || ['All'], occasions: vlm.occasions || ['Summer Casual'],
          styleTags: vlm.styleTags || ['Minimalist'], notes: vlm.notes || '',
          aiTags: [vlm.subCategory, vlm.fabric, vlm.fit].filter(Boolean),
          confidence: vlm.confidence || 97, engine: vlm.engine
        };
      }
    } catch (err) {
      console.warn('Cloud VLM fallback:', err.message);
    }

    const visual = await analyzeVisualFeatures(dataUrl);

    // Check Personal k-NN Correction Memory FIRST!
    const learned = global.ATRICENT_BRAIN ? global.ATRICENT_BRAIN.predictFromCorrections(brain, visual.primary.hex, visual.aspect) : null;

    // Tier 1: Opt-in Zero-Shot CLIP ViT-B/32 (best free offline fashion accuracy!)
    if (aiSettings.useClipZeroShot) {
      const clip = await ensureClipModel(onStatus);
      if (clip) {
        try {
          if (onStatus) onStatus('Running CLIP Zero-Shot Fashion AI...');
          const garmentLabels = CLIP_GARMENT_PROMPTS.map(p => p.label);
          const out = await clip(dataUrl, garmentLabels);
          const top = out[0];
          const hit = CLIP_GARMENT_PROMPTS.find(p => p.label === top.label) || CLIP_GARMENT_PROMPTS[0];
          const fabOut = await clip(dataUrl, CLIP_FABRIC_PROMPTS);
          const fabricWord = (fabOut[0]?.label || 'cotton').split(' ')[0];
          const fabric = fabricWord.charAt(0).toUpperCase() + fabricWord.slice(1);
          const conf = Math.min(97, Math.max(70, Math.round(top.score * 100 + 52)));
          return {
            name: `${visual.primary.name} ${visual.pattern !== 'Solid' ? visual.pattern.split(' ')[0] + ' ' : ''}${hit.sub}`,
            brand: learned?.brand || 'Personal',
            category: hit.category, subCategory: hit.sub,
            colorName: visual.primary.name, colorHex: visual.primary.hex, undertone: visual.primary.tone,
            pattern: visual.pattern, fabric, fit: hit.fit,
            price: hit.price, formality: hit.formality, warmth: hit.warmth,
            seasons: hit.warmth >= 3 ? ['Autumn', 'Winter', 'Spring'] : ['Spring', 'Summer', 'Autumn'],
            occasions: hit.formality >= 4 ? ['Office', 'Date Night', 'Evening / Festive'] : hit.formality === 3 ? ['Office', 'Summer Casual', 'Travel'] : ['Summer Casual', 'Streetwear', 'Travel'],
            styleTags: hit.formality >= 4 ? ['Quiet Luxury', 'Editorial Chic'] : ['Minimalist', 'Smart Casual'],
            notes: `CLIP Zero-Shot detected ${hit.sub} in ${fabric.toLowerCase()} (${visual.pattern.toLowerCase()}, ${visual.primary.tone.toLowerCase()} undertone).`,
            aiTags: [`${hit.sub} (${Math.round(top.score * 100)}%)`, fabric, hit.fit],
            confidence: conf, engine: 'CLIP ViT-B/32 (On-Device)'
          };
        } catch (err) {
          console.warn('CLIP inference fallback:', err.message);
        }
      }
    }

    // Tier 2: MobileNet v2
    let tax = matchTaxonomy(filename);
    let confidence = 68, engine = 'Offline Vision', aiTags = [];
    if (aiSettings.useNeuralVision !== false) {
      const model = await ensureNeuralModel(onStatus);
      if (model) {
        try {
          if (onStatus) onStatus('Classifying garment on-device...');
          const imgEl = await loadImg(dataUrl);
          const preds = await model.classify(imgEl, 5);
          engine = 'On-Device Neural AI';
          for (const p of preds) {
            aiTags.push(`${p.className.split(',')[0].trim()} (${Math.round(p.probability * 100)}%)`);
            const hit = matchTaxonomy(p.className);
            if (hit && !tax) { tax = hit; confidence = Math.min(95, Math.max(72, Math.round(p.probability * 100 + 38))); }
          }
        } catch {}
      }
    }

    // Apply personal k-NN learned correction boost if found!
    if (learned && confidence < 85) {
      tax = {
        category: learned.category, sub: learned.subCategory,
        formality: 2, warmth: 2, price: 70, fit: learned.fit || 'Relaxed',
        fabric: learned.fabric || 'Cotton', seasons: ['All'], occasions: ['Summer Casual', 'Office']
      };
      engine = 'Personal AI Memory';
      confidence = 89;
      aiTags.unshift(`Learned: ${learned.subCategory}`);
    }

    if (!tax) {
      if (visual.aspect < 0.68) tax = { category: 'Bottoms', sub: 'Trousers / Pants', formality: 3, warmth: 2, price: 88, fit: 'Wide-Leg', fabric: 'Cotton', seasons: ['All'], occasions: ['Summer Casual', 'Office'] };
      else if (visual.aspect > 1.28) tax = { category: 'Shoes', sub: 'Sneakers', formality: 2, warmth: 2, price: 115, fit: 'Classic', fabric: 'Leather', seasons: ['All'], occasions: ['Summer Casual', 'Travel'] };
      else tax = { category: 'Tops', sub: 'Shirt / Top', formality: 2, warmth: 2, price: 68, fit: 'Relaxed', fabric: 'Cotton', seasons: ['Spring', 'Summer', 'Autumn'], occasions: ['Summer Casual', 'Office'] };
    }

    const cleanFn = filename.replace(/\.[^.]+$/, '').replace(/^IMG[_-]?\d+|^PXL[_-]?\d+|^WhatsApp Image.*$/i, '').replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).trim();
    const patPref = visual.pattern !== 'Solid' ? `${visual.pattern.split(' ')[0]} ` : '';
    return {
      name: cleanFn && cleanFn.length > 3 ? cleanFn : `${visual.primary.name} ${patPref}${tax.sub.split('/')[0].trim()}`,
      brand: learned?.brand || 'Personal', category: tax.category, subCategory: tax.sub,
      colorName: visual.primary.name, colorHex: visual.primary.hex, undertone: visual.primary.tone,
      pattern: visual.pattern, fabric: tax.fabric || 'Cotton', fit: tax.fit || 'Relaxed',
      price: tax.price, formality: tax.formality, warmth: tax.warmth,
      seasons: tax.seasons, occasions: tax.occasions,
      styleTags: tax.formality >= 4 ? ['Quiet Luxury', 'Editorial Chic'] : ['Minimalist', 'Smart Casual'],
      notes: `${visual.pattern} ${visual.primary.name.toLowerCase()} ${tax.sub.toLowerCase()} (${visual.primary.tone.toLowerCase()} undertone).`,
      aiTags: aiTags.length ? aiTags.slice(0, 3) : [`${visual.primary.name} (${visual.primary.tone})`, visual.pattern, tax.sub],
      confidence, engine
    };
  }

  function getClipStatus() { return clipStatus; }

  global.ATRICENT_VISION = {
    identifyGarment, identifyWithCloudVLM, analyzeVisualFeatures,
    createSmartCutout, ensureClipModel, ensureNeuralModel, getClipStatus,
    RICH_COLORS, CLIP_GARMENT_PROMPTS
  };
})(window);
