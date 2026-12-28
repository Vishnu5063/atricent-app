// Atricent v2.0 Hybrid AI Clothing Identifier
// Tier 1: Optional User-Supplied Gemini Vision API Key (direct browser call, stored only locally)
// Tier 2: On-Device Neural Network (TensorFlow.js + MobileNet v2 lazy-loaded via CDN, free & private)
// Tier 3: Enhanced Pixel Vision Fallback (Color Clustering + Pattern/Edge Variance + Shape + Keywords)
(function (global) {
  'use strict';

  const TFJS_URL = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.20.0/dist/tf.min.js';
  const MOBILENET_URL = 'https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js';

  let mobilenetModel = null;
  let mobilenetPromise = null;
  let engineStatus = 'idle'; // idle | loading | neural | offline

  // Comprehensive ImageNet -> Fashion Taxonomy Mapper (120+ apparel/shoe/accessory patterns)
  const TAXONOMY = [
    { re: /trench coat|overcoat|cloak|poncho|cape|parka|raincoat/, category: 'Outerwear', sub: 'Coat / Trench', formality: 3, warmth: 4, price: 220, seasons: ['Autumn', 'Winter', 'Spring'], occasions: ['Office', 'Travel', 'Date Night'] },
    { re: /suit|tuxedo|academic gown|blazer|coat|lab coat|military uniform|frock/, category: 'Outerwear', sub: 'Blazer / Jacket', formality: 4, warmth: 3, price: 185, seasons: ['Spring', 'Autumn', 'Winter'], occasions: ['Office', 'Summer Formal', 'Date Night'] },
    { re: /cardigan|windbreaker|bomber|leather jacket|denim jacket|bulletproof vest|vest/, category: 'Outerwear', sub: 'Jacket / Cardigan', formality: 2, warmth: 3, price: 120, seasons: ['Spring', 'Autumn', 'Winter'], occasions: ['Summer Casual', 'Travel', 'Streetwear'] },
    { re: /sweatshirt|hoodie|fleece|pullover|sweater|knit|jersey/, category: 'Tops', sub: 'Knitwear / Tee', formality: 2, warmth: 3, price: 68, seasons: ['Autumn', 'Winter', 'Spring'], occasions: ['Summer Casual', 'Streetwear', 'Travel'] },
    { re: /t-shirt|tee|polo|tank top|maillot|brassiere|bikini|top|singlet/, category: 'Tops', sub: 'T-Shirt / Top', formality: 1, warmth: 1, price: 32, seasons: ['Spring', 'Summer', 'Autumn'], occasions: ['Summer Casual', 'Streetwear', 'Travel'] },
    { re: /shirt|blouse|tunic|kurta|oxford|flannel|poplin|dress shirt/, category: 'Tops', sub: 'Shirt / Blouse', formality: 3, warmth: 2, price: 78, seasons: ['Spring', 'Summer', 'Autumn'], occasions: ['Office', 'Summer Casual', 'Date Night'] },
    { re: /jean|blue jean|denim/, category: 'Bottoms', sub: 'Denim Jeans', formality: 2, warmth: 3, price: 95, seasons: ['All'], occasions: ['Summer Casual', 'Streetwear', 'Travel'] },
    { re: /trouser|pant|slack|chino|pajama|sweatpant|jogger|legging|swimming trunks|short/, category: 'Bottoms', sub: 'Trousers / Pants', formality: 3, warmth: 2, price: 88, seasons: ['All'], occasions: ['Office', 'Summer Casual', 'Travel'] },
    { re: /miniskirt|skirt|hoopskirt|overskirt|sarong|kilt/, category: 'Bottoms', sub: 'Skirt', formality: 3, warmth: 1, price: 72, seasons: ['Spring', 'Summer'], occasions: ['Date Night', 'Summer Casual', 'Evening / Festive'] },
    { re: /gown|dress|saree|sari|lehenga|kimono|abaya|robe|slip|jumpsuit|kaftan/, category: 'Dresses', sub: 'Dress / Ethnic', formality: 4, warmth: 1, price: 155, seasons: ['Spring', 'Summer', 'Autumn'], occasions: ['Date Night', 'Evening / Festive', 'Summer Formal'] },
    { re: /running shoe|sneaker|tennis shoe|athletic|trainer/, category: 'Shoes', sub: 'Sneakers', formality: 1, warmth: 2, price: 110, seasons: ['All'], occasions: ['Summer Casual', 'Streetwear', 'Travel'] },
    { re: /loafer|oxford|moccasin|dress shoe|boat shoe|clog/, category: 'Shoes', sub: 'Loafers / Dress Shoes', formality: 4, warmth: 2, price: 140, seasons: ['All'], occasions: ['Office', 'Summer Formal', 'Date Night'] },
    { re: /boot|cowboy boot|chelsea/, category: 'Shoes', sub: 'Boots', formality: 3, warmth: 4, price: 160, seasons: ['Autumn', 'Winter'], occasions: ['Streetwear', 'Travel', 'Date Night'] },
    { re: /sandal|flip-flop|heel|pump|stiletto|slipper/, category: 'Shoes', sub: 'Sandals / Heels', formality: 3, warmth: 1, price: 85, seasons: ['Spring', 'Summer'], occasions: ['Summer Casual', 'Date Night', 'Evening / Festive'] },
    { re: /handbag|purse|mailbag|tote|clutch|satchel|shopping bag|wallet/, category: 'Accessories', sub: 'Handbag / Tote', formality: 3, warmth: 2, price: 165, seasons: ['All'], occasions: ['Office', 'Summer Casual', 'Date Night'] },
    { re: /backpack|rucksack|knapsack/, category: 'Accessories', sub: 'Backpack', formality: 1, warmth: 2, price: 95, seasons: ['All'], occasions: ['Travel', 'Streetwear', 'Office'] },
    { re: /sunglass|dark glass|spectacle|eyeglass/, category: 'Accessories', sub: 'Sunglasses', formality: 2, warmth: 1, price: 90, seasons: ['Spring', 'Summer'], occasions: ['Summer Casual', 'Travel'] },
    { re: /watch|analog|digital watch|bracelet|necklace|ring|earring/, category: 'Accessories', sub: 'Watch / Jewelry', formality: 3, warmth: 2, price: 130, seasons: ['All'], occasions: ['Office', 'Date Night', 'Evening / Festive'] },
    { re: /scarf|stole|shawl|dupatta|necktie|bow tie|tie|belt|hat|cap|fedora|sombrero|bonnet|beret|beanie/, category: 'Accessories', sub: 'Scarf / Belt / Hat', formality: 2, warmth: 3, price: 55, seasons: ['Autumn', 'Winter', 'Spring'], occasions: ['Office', 'Travel', 'Summer Casual'] }
  ];

  // Rich color library with Undertone (Warm / Cool / Neutral)
  const RICH_COLORS = [
    { name: 'Jet Black', hex: '#181A1D', tone: 'Neutral' },
    { name: 'Charcoal', hex: '#3F444A', tone: 'Cool' },
    { name: 'Slate Gray', hex: '#687179', tone: 'Cool' },
    { name: 'Heather Gray', hex: '#9EA5AA', tone: 'Cool' },
    { name: 'Ivory', hex: '#F3F0E8', tone: 'Warm' },
    { name: 'Pure White', hex: '#F8F9FA', tone: 'Neutral' },
    { name: 'Cream', hex: '#EAE2D3', tone: 'Warm' },
    { name: 'Oatmeal', hex: '#CFC4B4', tone: 'Warm' },
    { name: 'Stone Taupe', hex: '#B4A796', tone: 'Neutral' },
    { name: 'Camel', hex: '#C2A37E', tone: 'Warm' },
    { name: 'Cognac Tan', hex: '#9E6642', tone: 'Warm' },
    { name: 'Espresso', hex: '#523A2E', tone: 'Warm' },
    { name: 'Terracotta', hex: '#B87253', tone: 'Warm' },
    { name: 'Rust', hex: '#9D4B34', tone: 'Warm' },
    { name: 'Mustard', hex: '#C69A3D', tone: 'Warm' },
    { name: 'Dusty Rose', hex: '#C99699', tone: 'Cool' },
    { name: 'Blush Pink', hex: '#E4C4C5', tone: 'Cool' },
    { name: 'Burgundy', hex: '#6B2A36', tone: 'Cool' },
    { name: 'Crimson Red', hex: '#A52B2D', tone: 'Warm' },
    { name: 'Sage Olive', hex: '#7A8564', tone: 'Warm' },
    { name: 'Forest Green', hex: '#2F523D', tone: 'Cool' },
    { name: 'Mint Teal', hex: '#5AAAB1', tone: 'Cool' },
    { name: 'Deep Teal', hex: '#1F6D75', tone: 'Cool' },
    { name: 'Sky Blue', hex: '#96B8D8', tone: 'Cool' },
    { name: 'Indigo Denim', hex: '#446485', tone: 'Cool' },
    { name: 'Midnight Navy', hex: '#23344D', tone: 'Cool' },
    { name: 'Lavender', hex: '#A69FC0', tone: 'Cool' },
    { name: 'Champagne', hex: '#E1CEBA', tone: 'Warm' }
  ];

  function hexToRgb(hex) {
    const c = (hex || '#888888').replace('#', '');
    const n = parseInt(c.length === 3 ? c.split('').map(x => x + x).join('') : c, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbDist(a, b) {
    // Weighted perceptual distance (better for fashion shades)
    const rmean = (a[0] + b[0]) / 2;
    const dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
    return Math.sqrt(((512 + rmean) * dr * dr) / 256 + 4 * dg * dg + ((767 - rmean) * db * db) / 256);
  }

  function mapRichColor(rgb) {
    let best = RICH_COLORS[0];
    let bd = Infinity;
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
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Failed to load ' + src));
      document.head.appendChild(s);
    });
  }

  async function ensureNeuralModel(onStatus) {
    if (mobilenetModel) return mobilenetModel;
    if (engineStatus === 'offline') return null;
    if (mobilenetPromise) return mobilenetPromise;

    engineStatus = 'loading';
    if (onStatus) onStatus('Loading on-device AI Vision model (first time only)...');

    mobilenetPromise = (async () => {
      try {
        await loadScript(TFJS_URL);
        await loadScript(MOBILENET_URL);
        if (!window.mobilenet) throw new Error('mobilenet unavailable');
        mobilenetModel = await window.mobilenet.load({ version: 2, alpha: 1.0 });
        engineStatus = 'neural';
        if (onStatus) onStatus('On-device Neural AI ready!');
        return mobilenetModel;
      } catch (err) {
        console.warn('On-device MobileNet unavailable, using offline vision:', err.message);
        engineStatus = 'offline';
        mobilenetPromise = null;
        return null;
      }
    })();

    return mobilenetPromise;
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

  // Analyze dominant colors, undertone, and garment pattern (Solid / Striped / Check / Knit-Textured)
  async function analyzeVisualFeatures(src) {
    const img = await loadImg(src);
    const size = 112;
    const cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0, size, size);
    const d = ctx.getImageData(0, 0, size, size).data;

    // Sample corners for background suppression
    const corners = [
      [d[0], d[1], d[2]],
      [d[(size - 1) * 4], d[(size - 1) * 4 + 1], d[(size - 1) * 4 + 2]],
      [d[size * (size - 1) * 4], d[size * (size - 1) * 4 + 1], d[size * (size - 1) * 4 + 2]],
      [d[(size * size - 1) * 4], d[(size * size - 1) * 4 + 1], d[(size * size - 1) * 4 + 2]]
    ];
    const bg = [
      Math.round(corners.reduce((s, c) => s + c[0], 0) / 4),
      Math.round(corners.reduce((s, c) => s + c[1], 0) / 4),
      Math.round(corners.reduce((s, c) => s + c[2], 0) / 4)
    ];

    const buckets = new Map();
    const gray = new Float32Array(size * size);
    let fgCount = 0;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        const rgb = [d[i], d[i + 1], d[i + 2]];
        gray[y * size + x] = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
        if (d[i + 3] < 120) continue;
        // Prefer center 70% if border matches studio bg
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
        const info = mapRichColor(rgb);
        topColors.push({ ...info, rgb, n: b.n });
        if (topColors.length >= 4) break;
      }
    }

    // Pattern / Texture detector using horizontal vs vertical gradient energy inside center patch
    let gxSum = 0, gySum = 0, samples = 0;
    for (let y = Math.floor(size * 0.3); y < Math.floor(size * 0.7); y++) {
      for (let x = Math.floor(size * 0.3); x < Math.floor(size * 0.7); x++) {
        const idx = y * size + x;
        const gx = Math.abs(gray[idx + 1] - gray[idx - 1]);
        const gy = Math.abs(gray[idx + size] - gray[idx - size]);
        gxSum += gx; gySum += gy; samples++;
      }
    }
    const meanGx = gxSum / Math.max(1, samples);
    const meanGy = gySum / Math.max(1, samples);
    const totalEdge = (meanGx + meanGy) / 2;
    const ratioHV = meanGx / Math.max(0.5, meanGy);

    let pattern = 'Solid';
    if (totalEdge > 22 && (ratioHV > 1.75 || ratioHV < 0.57)) pattern = 'Striped';
    else if (totalEdge > 25 && topColors.length >= 2 && topColors[1].n > fgCount * 0.14) pattern = 'Check / Plaid';
    else if (totalEdge > 19) pattern = 'Textured / Knit';
    else if (topColors.length >= 3 && topColors[2].n > fgCount * 0.12) pattern = 'Print / Pattern';

    const dom = topColors[0] || { name: 'Oatmeal', hex: '#CFC4B4', tone: 'Warm' };
    const sec = topColors[1] || null;

    return { primary: dom, secondary: sec, palette: topColors, pattern, aspect: img.width / Math.max(1, img.height) };
  }

  function matchTaxonomy(labelText) {
    const t = (labelText || '').toLowerCase();
    for (const row of TAXONOMY) {
      if (row.re.test(t)) return row;
    }
    return null;
  }

  // Optional direct Gemini Vision call using USER's own API key (never hardcoded, stored locally on phone)
  async function identifyWithGemini(dataUrl, apiKey) {
    const cleanKey = (apiKey || '').trim();
    if (!cleanKey) return null;
    const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!m) return null;
    const mimeType = m[1], base64Data = m[2];
    const prompt = `Identify this clothing/shoe/accessory item as a JSON object with exact keys:
{"name":"short title max 5 words","category":"one of Tops|Bottoms|Outerwear|Dresses|Shoes|Accessories","subCategory":"e.g. Oxford Shirt, Kurta, Denim Jeans, Blazer, Sneakers, Saree, Tote Bag","colorName":"fashion color name","colorHex":"#rrggbb","undertone":"Warm|Cool|Neutral","pattern":"Solid|Striped|Check / Plaid|Textured / Knit|Print / Pattern|Embroidered","fabric":"likely fabric","seasons":["Spring","Summer","Autumn","Winter"],"occasions":["Office","Summer Casual","Date Night","Evening / Festive","Travel","Streetwear"],"formality":1,"warmth":1,"estimatedPriceUsd":50,"brandGuess":"Personal or visible brand","styleTags":["Minimalist","Smart Casual"],"notes":"one concise styling tip"}
Respond with ONLY raw JSON.`;

    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cleanKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: base64Data } }
            ]
          }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
        })
      }
    );
    if (!resp.ok) throw new Error('Gemini API error ' + resp.status);
    const json = await resp.json();
    const raw = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(raw.replace(/```json|```/g, '').trim());
    return { ...parsed, engine: 'Gemini Vision AI', confidence: 97 };
  }

  async function identifyGarment(dataUrl, filename = '', options = {}) {
    const { apiKey = '', onStatus = null, useNeural = true } = options;

    // 1. Try user's optional Gemini Vision API key first (highest accuracy: handles Kurta, Saree, fabrics, prints)
    if (apiKey && apiKey.trim().length > 10) {
      try {
        if (onStatus) onStatus('Identifying with Gemini Vision AI...');
        const gRes = await identifyWithGemini(dataUrl, apiKey);
        if (gRes && gRes.category) {
          const validCats = ['Tops', 'Bottoms', 'Outerwear', 'Dresses', 'Shoes', 'Accessories'];
          if (!validCats.includes(gRes.category)) gRes.category = 'Tops';
          return {
            name: gRes.name || `${gRes.colorName || 'Styled'} ${gRes.subCategory || gRes.category}`,
            brand: gRes.brandGuess || 'Personal',
            category: gRes.category,
            subCategory: gRes.subCategory || gRes.category,
            colorName: gRes.colorName || 'Neutral',
            colorHex: gRes.colorHex || '#CFC4B4',
            undertone: gRes.undertone || 'Neutral',
            pattern: gRes.pattern || 'Solid',
            fabric: gRes.fabric || 'Cotton',
            price: Number(gRes.estimatedPriceUsd) || 65,
            formality: Number(gRes.formality) || 2,
            warmth: Number(gRes.warmth) || 2,
            seasons: Array.isArray(gRes.seasons) && gRes.seasons.length ? gRes.seasons : ['All'],
            occasions: Array.isArray(gRes.occasions) && gRes.occasions.length ? gRes.occasions : ['Summer Casual'],
            styleTags: Array.isArray(gRes.styleTags) ? gRes.styleTags : ['Minimalist'],
            notes: gRes.notes || '',
            aiTags: [gRes.subCategory, gRes.fabric, gRes.pattern].filter(Boolean),
            confidence: 97,
            engine: 'Gemini Vision AI'
          };
        }
      } catch (err) {
        console.warn('Gemini identification fallback:', err.message);
      }
    }

    // 2. Always compute local color palette + undertone + pattern + shape
    const visual = await analyzeVisualFeatures(dataUrl);

    // 3. Try On-Device TensorFlow.js MobileNet v2
    let neuralPreds = [];
    if (useNeural) {
      const model = await ensureNeuralModel(onStatus);
      if (model) {
        try {
          if (onStatus) onStatus('Classifying garment on-device...');
          const imgEl = await loadImg(dataUrl);
          neuralPreds = await model.classify(imgEl, 5);
        } catch (err) {
          console.warn('MobileNet classify failed:', err.message);
        }
      }
    }

    // Map filename hint or MobileNet predictions to our Fashion Taxonomy
    let tax = matchTaxonomy(filename);
    let confidence = 68;
    let engine = 'Offline Vision';
    const aiTags = [];

    if (neuralPreds.length) {
      engine = 'On-Device Neural AI';
      for (const pred of neuralPreds) {
        const shortLabel = pred.className.split(',')[0].trim();
        aiTags.push(`${shortLabel} (${Math.round(pred.probability * 100)}%)`);
        const hit = matchTaxonomy(pred.className);
        if (hit && !tax) {
          tax = hit;
          confidence = Math.min(96, Math.max(72, Math.round(pred.probability * 100 + 38)));
        }
      }
    }

    if (!tax) {
      if (visual.aspect < 0.68) tax = { category: 'Bottoms', sub: 'Trousers / Pants', formality: 3, warmth: 2, price: 85, seasons: ['All'], occasions: ['Summer Casual', 'Office'] };
      else if (visual.aspect > 1.28) tax = { category: 'Shoes', sub: 'Sneakers / Shoes', formality: 2, warmth: 2, price: 110, seasons: ['All'], occasions: ['Summer Casual', 'Travel'] };
      else tax = { category: 'Tops', sub: 'Shirt / Top', formality: 2, warmth: 2, price: 65, seasons: ['Spring', 'Summer', 'Autumn'], occasions: ['Summer Casual', 'Office'] };
    }

    const cleanFn = filename
      .replace(/\.[^.]+$/, '')
      .replace(/^IMG[_-]?\d+|^PXL[_-]?\d+|^WhatsApp Image.*$/i, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase())
      .trim();

    const patPrefix = visual.pattern !== 'Solid' ? `${visual.pattern.split(' ')[0]} ` : '';
    const smartName = cleanFn && cleanFn.length > 3 ? cleanFn : `${visual.primary.name} ${patPrefix}${tax.sub.split('/')[0].trim()}`;

    return {
      name: smartName,
      brand: 'Personal',
      category: tax.category,
      subCategory: tax.sub,
      colorName: visual.primary.name,
      colorHex: visual.primary.hex,
      undertone: visual.primary.tone,
      pattern: visual.pattern,
      fabric: tax.category === 'Shoes' ? 'Leather / Canvas' : visual.pattern === 'Textured / Knit' ? 'Knit / Wool' : 'Cotton / Blend',
      price: tax.price,
      formality: tax.formality,
      warmth: tax.warmth,
      seasons: tax.seasons,
      occasions: tax.occasions,
      styleTags: tax.formality >= 4 ? ['Quiet Luxury', 'Editorial Chic'] : ['Minimalist', 'Smart Casual'],
      notes: `${visual.pattern} ${visual.primary.name.toLowerCase()} piece (${visual.primary.tone.toLowerCase()} undertone)${visual.secondary ? ` with ${visual.secondary.name.toLowerCase()} accents` : ''}.`,
      aiTags: aiTags.length ? aiTags.slice(0, 3) : [`${visual.primary.name} (${visual.primary.tone})`, visual.pattern, tax.sub],
      confidence,
      engine
    };
  }

  function getEngineStatus() {
    return engineStatus;
  }

  global.ATRICENT_VISION = {
    identifyGarment,
    identifyWithGemini,
    analyzeVisualFeatures,
    ensureNeuralModel,
    getEngineStatus,
    RICH_COLORS
  };
})(window);
