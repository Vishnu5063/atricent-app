// Free client-side AI fashion engine: color analysis, auto-categorizer, outfit generator, NLP prompt parser, Fit Check & cutout helper
(function (global) {
  const FASHION_COLORS = [
    { name: 'Black', hex: '#1B1E21' },
    { name: 'Charcoal', hex: '#43484E' },
    { name: 'Slate', hex: '#646E75' },
    { name: 'Ivory', hex: '#F3F0E8' },
    { name: 'White', hex: '#FAFAFA' },
    { name: 'Oatmeal', hex: '#CFC4B4' },
    { name: 'Stone Taupe', hex: '#B4A796' },
    { name: 'Camel', hex: '#C2A37E' },
    { name: 'Cognac', hex: '#9E6642' },
    { name: 'Espresso', hex: '#543D30' },
    { name: 'Terracotta', hex: '#B87253' },
    { name: 'Sage Olive', hex: '#7A8564' },
    { name: 'Teal', hex: '#5AAAB1' },
    { name: 'Navy', hex: '#283B55' },
    { name: 'Sky Blue', hex: '#99BAD8' },
    { name: 'Indigo', hex: '#456789' },
    { name: 'Burgundy', hex: '#6C2F39' },
    { name: 'Champagne', hex: '#E1CEBA' },
    { name: 'Blush', hex: '#DFBFC0' }
  ];

  function hexToRgb(hex) {
    const clean = (hex || '#888888').replace('#', '');
    const n = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return { h: h * 360, s: s * 100, l: l * 100 };
  }

  function colorDist(rgb1, rgb2) {
    return Math.sqrt(
      (rgb1[0] - rgb2[0]) ** 2 +
      (rgb1[1] - rgb2[1]) ** 2 +
      (rgb1[2] - rgb2[2]) ** 2
    );
  }

  function nearestColorName(rgb) {
    let best = FASHION_COLORS[0];
    let bestD = Infinity;
    for (const fc of FASHION_COLORS) {
      const d = colorDist(rgb, hexToRgb(fc.hex));
      if (d < bestD) { bestD = d; best = fc; }
    }
    return { name: best.name, hex: rgbToHex(rgb[0], rgb[1], rgb[2]) };
  }

  function isNeutralHex(hex) {
    const [r, g, b] = hexToRgb(hex);
    const { s, l } = rgbToHsl(r, g, b);
    return s < 22 || l < 18 || l > 88;
  }

  function pairColorHarmony(hexA, hexB) {
    if (isNeutralHex(hexA) || isNeutralHex(hexB)) {
      return { score: 92, type: 'Neutral Anchor' };
    }
    const a = rgbToHsl(...hexToRgb(hexA));
    const b = rgbToHsl(...hexToRgb(hexB));
    let diff = Math.abs(a.h - b.h);
    if (diff > 180) diff = 360 - diff;
    if (diff <= 24) return { score: 95, type: 'Monochromatic' };
    if (diff <= 55) return { score: 90, type: 'Analogous' };
    if (diff >= 145 && diff <= 180) return { score: 91, type: 'Complementary' };
    if (diff >= 105 && diff <= 135) return { score: 86, type: 'Triadic Accent' };
    return { score: 78, type: 'Balanced Contrast' };
  }

  function fileToResizedDataUrl(file, maxDim = 820, quality = 0.84) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve({
            dataUrl: canvas.toDataURL('image/jpeg', quality),
            width: img.width,
            height: img.height
          });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function loadImageEl(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  async function extractDominantColors(src, k = 5) {
    const img = await loadImageEl(src);
    const size = 96;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    // Sample corner bg to ignore flat studio backdrop when extracting garment colors
    const bgSamples = [
      [data[0], data[1], data[2]],
      [data[(size - 1) * 4], data[(size - 1) * 4 + 1], data[(size - 1) * 4 + 2]],
      [data[(size * (size - 1)) * 4], data[(size * (size - 1)) * 4 + 1], data[(size * (size - 1)) * 4 + 2]]
    ];
    const bg = [
      Math.round((bgSamples[0][0] + bgSamples[1][0] + bgSamples[2][0]) / 3),
      Math.round((bgSamples[0][1] + bgSamples[1][1] + bgSamples[2][1]) / 3),
      Math.round((bgSamples[0][2] + bgSamples[1][2] + bgSamples[2][2]) / 3)
    ];

    const buckets = new Map();
    let totalLum = 0;
    let sumSqLum = 0;
    let count = 0;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 120) continue;
      const rgb = [data[i], data[i + 1], data[i + 2]];
      // Ignore near-uniform border pixels on clean flat-lays
      if (colorDist(rgb, bg) < 18) continue;
      const lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
      totalLum += lum;
      sumSqLum += lum * lum;
      count++;
      // Quantize RGB into 24-unit buckets
      const key = `${Math.round(rgb[0] / 28) * 28},${Math.round(rgb[1] / 28) * 28},${Math.round(rgb[2] / 28) * 28}`;
      const prev = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0 };
      prev.r += rgb[0]; prev.g += rgb[1]; prev.b += rgb[2]; prev.n++;
      buckets.set(key, prev);
    }

    if (count === 0) {
      return { colors: [{ hex: '#CFC4B4', name: 'Oatmeal', pct: 100 }], avgLum: 160, contrast: 32 };
    }

    const sorted = Array.from(buckets.values())
      .sort((a, b) => b.n - a.n)
      .slice(0, k * 2);

    // Deduplicate very close shades
    const picked = [];
    for (const c of sorted) {
      const rgb = [c.r / c.n, c.g / c.n, c.b / c.n];
      if (picked.every(p => colorDist(rgb, p.rgb) > 36)) {
        const info = nearestColorName(rgb);
        picked.push({ rgb, hex: info.hex, name: info.name, n: c.n });
        if (picked.length >= k) break;
      }
    }

    const sumN = picked.reduce((s, p) => s + p.n, 0) || 1;
    const avgLum = totalLum / count;
    const variance = Math.max(0, sumSqLum / count - avgLum * avgLum);
    return {
      colors: picked.map(p => ({ hex: p.hex, name: p.name, pct: Math.round((p.n / sumN) * 100) })),
      avgLum,
      contrast: Math.sqrt(variance)
    };
  }

  async function autoCategorizeUpload(src, filename = '', width = 500, height = 500) {
    const fn = filename.toLowerCase();
    const ratio = width / Math.max(1, height);
    let category = 'Tops';
    let estPrice = 75;
    let seasons = ['Spring', 'Summer', 'Autumn'];
    let occasions = ['Summer Casual', 'Office'];

    if (/blazer|jacket|coat|trench|cardigan|hoodie|parka/.test(fn)) {
      category = 'Outerwear'; estPrice = 180; seasons = ['Autumn', 'Winter', 'Spring']; occasions = ['Office', 'Travel'];
    } else if (/jean|pant|trouser|chino|skirt|short|denim|jogger/.test(fn)) {
      category = 'Bottoms'; estPrice = 110; seasons = ['All']; occasions = ['Summer Casual', 'Office'];
    } else if (/dress|gown|jumpsuit|slip|kurta|saree/.test(fn)) {
      category = 'Dresses'; estPrice = 165; seasons = ['Spring', 'Summer']; occasions = ['Date Night', 'Evening / Festive'];
    } else if (/shoe|sneaker|loafer|boot|heel|sandal|flat/.test(fn)) {
      category = 'Shoes'; estPrice = 135; seasons = ['All']; occasions = ['Summer Casual', 'Travel'];
    } else if (/bag|tote|belt|hat|cap|glass|sunglass|scarf|watch|jewelry/.test(fn)) {
      category = 'Accessories'; estPrice = 145; seasons = ['All']; occasions = ['Summer Casual', 'Office', 'Date Night'];
    } else if (ratio < 0.72) {
      category = 'Bottoms'; estPrice = 115;
    } else if (ratio > 1.25) {
      category = 'Shoes'; estPrice = 130;
    }

    const colorAnalysis = await extractDominantColors(src, 3);
    const dom = colorAnalysis.colors[0] || { name: 'Oatmeal', hex: '#CFC4B4' };
    const cleanName = filename
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase())
      .trim();

    return {
      name: cleanName && cleanName.length > 2 ? cleanName : `${dom.name} ${category.slice(0, -1) || category}`,
      category,
      colorName: dom.name,
      colorHex: dom.hex,
      price: estPrice,
      seasons,
      occasions
    };
  }

  // Client-side soft light-background cutout PNG generator for user uploads
  async function createTransparentCutout(src, threshold = 32) {
    const img = await loadImageEl(src);
    const maxDim = 540;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    // Median corner RGB
    const corners = [
      [d[0], d[1], d[2]],
      [d[(w - 1) * 4], d[(w - 1) * 4 + 1], d[(w - 1) * 4 + 2]],
      [d[(w * (h - 1)) * 4], d[(w * (h - 1)) * 4 + 1], d[(w * (h - 1)) * 4 + 2]],
      [d[(w * h - 1) * 4], d[(w * h - 1) * 4 + 1], d[(w * h - 1) * 4 + 2]]
    ];
    const bg = [
      corners.reduce((s, c) => s + c[0], 0) / 4,
      corners.reduce((s, c) => s + c[1], 0) / 4,
      corners.reduce((s, c) => s + c[2], 0) / 4
    ];

    const visited = new Uint8Array(w * h);
    const stack = [];
    const push = (x, y) => {
      const idx = y * w + x;
      if (visited[idx]) return;
      const p = idx * 4;
      const dist = Math.hypot(d[p] - bg[0], d[p + 1] - bg[1], d[p + 2] - bg[2]);
      if (dist <= threshold) {
        visited[idx] = 1;
        stack.push(x, y);
      }
    };
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }

    while (stack.length) {
      const y = stack.pop();
      const x = stack.pop();
      const p = (y * w + x) * 4;
      d[p + 3] = 0;
      if (x > 0) push(x - 1, y);
      if (x < w - 1) push(x + 1, y);
      if (y > 0) push(x, y - 1);
      if (y < h - 1) push(x, y + 1);
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function parsePromptIntent(prompt) {
    const p = (prompt || '').toLowerCase();
    let occasion = '';
    if (/office|work|meeting|interview|formal/.test(p)) occasion = 'Office';
    else if (/date|dinner|rooftop|gallery|night/.test(p)) occasion = 'Date Night';
    else if (/wedding|party|festive|evening|cocktail/.test(p)) occasion = 'Evening / Festive';
    else if (/beach|summer|brunch|weekend|casual|coffee/.test(p)) occasion = 'Summer Casual';
    else if (/airport|travel|flight|trip/.test(p)) occasion = 'Travel';
    else if (/street|concert|city|hoodie|sneaker/.test(p)) occasion = 'Streetwear';

    let weather = 'mild';
    if (/hot|warm|summer|sunny|humid|heat/.test(p)) weather = 'warm';
    else if (/cold|winter|chilly|rain|cool|autumn|fall/.test(p)) weather = 'cool';

    const colorKeywords = ['black', 'white', 'ivory', 'beige', 'oatmeal', 'teal', 'sage', 'blue', 'navy', 'camel', 'tan', 'indigo', 'charcoal', 'olive', 'terracotta', 'champagne'];
    const mentionedColors = colorKeywords.filter(c => p.includes(c));
    const useDress = /dress|slip|gown/.test(p);
    const preferSneakers = /sneaker|trainer|comfy|walk/.test(p);
    const preferLoafers = /loafer|polish|smart|dress shoe/.test(p);

    return { occasion, weather, mentionedColors, useDress, preferSneakers, preferLoafers, raw: prompt };
  }

  function scoreItem(item, occasion, weather, quiz, intent) {
    let s = 60;
    if (occasion && occasion !== 'All' && (item.occasions || []).includes(occasion)) s += 20;
    if (weather === 'warm' && (item.warmth || 2) <= 2) s += 12;
    if (weather === 'cool' && (item.warmth || 2) >= 2) s += 12;
    if (weather === 'mild') s += 6;
    if (quiz && quiz.aesthetics) {
      const overlap = (item.styleTags || []).filter(t => quiz.aesthetics.includes(t)).length;
      s += overlap * 5;
    }
    if (intent && intent.mentionedColors && intent.mentionedColors.length) {
      const cname = (item.colorName || '').toLowerCase();
      if (intent.mentionedColors.some(mc => cname.includes(mc))) s += 25;
    }
    if (intent && intent.preferSneakers && /sneaker/i.test(item.name)) s += 25;
    if (intent && intent.preferLoafers && /loafer/i.test(item.name)) s += 25;
    if (item.favorite) s += 4;
    return s;
  }

  function pickWeighted(arr, rngShift = 0) {
    if (!arr.length) return null;
    const pool = arr.slice(0, Math.min(arr.length, 4));
    const idx = Math.floor((Math.random() * 0.85 + rngShift * 0.15) * pool.length) % pool.length;
    return pool[idx];
  }

  function generateOutfit({ wardrobe, occasion = 'All', weather = 'mild', locked = {}, quiz = null, prompt = '' }) {
    const intent = prompt ? parsePromptIntent(prompt) : null;
    const effOccasion = (intent && intent.occasion) || occasion;
    const effWeather = (intent && prompt && /hot|warm|cold|cool|winter|summer|autumn/i.test(prompt)) ? intent.weather : weather;

    const byCat = (cat) =>
      wardrobe
        .filter(i => i.category === cat)
        .map(i => ({ item: i, score: scoreItem(i, effOccasion, effWeather, quiz, intent) }))
        .sort((a, b) => b.score - a.score)
        .map(x => x.item);

    const resolveLocked = (slot) => locked[slot] ? wardrobe.find(w => w.id === locked[slot]) : null;

    let selected = [];
    let dress = resolveLocked('Dresses');
    const wantDress = Boolean(dress) || (intent && intent.useDress) || (effOccasion === 'Evening / Festive' && Math.random() > 0.35);

    if (wantDress && byCat('Dresses').length && !locked.Tops && !locked.Bottoms) {
      dress = dress || pickWeighted(byCat('Dresses'));
      selected.push(dress);
    } else {
      const top = resolveLocked('Tops') || pickWeighted(byCat('Tops'));
      const bottom = resolveLocked('Bottoms') || pickWeighted(byCat('Bottoms'));
      if (top) selected.push(top);
      if (bottom) selected.push(bottom);
    }

    const outerLocked = resolveLocked('Outerwear');
    const needOuter = Boolean(outerLocked) || effWeather !== 'warm' || effOccasion === 'Office' || effOccasion === 'Date Night' || effOccasion === 'Summer Formal';
    if (needOuter && byCat('Outerwear').length) {
      selected.push(outerLocked || pickWeighted(byCat('Outerwear')));
    }

    const shoe = resolveLocked('Shoes') || pickWeighted(byCat('Shoes'));
    if (shoe) selected.push(shoe);

    const acc = resolveLocked('Accessories') || (byCat('Accessories').length ? pickWeighted(byCat('Accessories')) : null);
    if (acc) selected.push(acc);

    // Compute color harmony & match score
    let harmonySum = 0;
    let harmonyPairs = 0;
    let harmonyType = 'Neutral Anchor';
    for (let i = 0; i < selected.length; i++) {
      for (let j = i + 1; j < selected.length; j++) {
        const h = pairColorHarmony(selected[i].colorHex, selected[j].colorHex);
        harmonySum += h.score;
        harmonyPairs++;
        if (h.type !== 'Neutral Anchor') harmonyType = h.type;
      }
    }
    const baseScore = harmonyPairs ? harmonySum / harmonyPairs : 90;
    const matchScore = Math.min(99, Math.max(82, Math.round(baseScore + (effOccasion !== 'All' ? 3 : 0))));
    const totalValue = selected.reduce((s, i) => s + (Number(i.price) || 0), 0);

    const occLabel = effOccasion && effOccasion !== 'All' ? effOccasion : 'Everyday';
    const weatherLabel = effWeather === 'warm' ? 'warm weather' : effWeather === 'cool' ? 'cool layered weather' : 'mild weather';
    const colorSummary = selected.slice(0, 3).map(i => i.colorName.toLowerCase()).join(', ');
    const explanation = `${harmonyType} pairing built for ${occLabel.toLowerCase()} in ${weatherLabel}. Combines ${colorSummary} tones across balanced textures${quiz && quiz.aesthetics && quiz.aesthetics[0] ? ` tailored to your ${quiz.aesthetics[0]} style` : ''}.`;

    return {
      id: 'gen-' + Date.now(),
      title: `${occLabel} Edit`,
      occasion: occLabel,
      weather: effWeather,
      harmonyType,
      score: matchScore,
      totalValue,
      items: selected,
      itemIds: selected.map(i => i.id),
      explanation
    };
  }

  function computeShopMatch(product, wardrobe, quiz) {
    const pairsWith = [];
    for (const w of wardrobe) {
      if (w.category === product.category) continue;
      const h = pairColorHarmony(product.colorHex, w.colorHex);
      if (h.score >= 85) pairsWith.push(w);
    }
    let score = 74 + Math.min(18, pairsWith.length * 2);
    if (quiz && quiz.aesthetics) {
      const ov = (product.styleTags || []).filter(t => quiz.aesthetics.includes(t)).length;
      score += Math.min(7, ov * 3);
    }
    return {
      score: Math.min(99, score),
      pairsWith: pairsWith.slice(0, 5),
      pairCount: pairsWith.length
    };
  }

  async function analyzeFitCheck(src, wardrobe, shop) {
    const { colors, avgLum, contrast } = await extractDominantColors(src, 5);
    let harmonyType = 'Balanced Neutral';
    let harmonyScore = 88;
    if (colors.length >= 2) {
      const h = pairColorHarmony(colors[0].hex, colors[1].hex);
      harmonyType = h.type;
      harmonyScore = h.score;
    }

    const contrastLabel = contrast > 68 ? 'High editorial contrast' : contrast > 42 ? 'Balanced medium contrast' : 'Soft tonal harmony';
    const moodLabel = avgLum > 165 ? 'Airy Daylight / Resort' : avgLum > 110 ? 'Refined Modern Neutral' : 'Sharp Evening / Monochrome';

    const scores = {
      'Smart Casual': Math.min(98, harmonyScore + 3),
      'Office / Work': Math.min(97, contrast > 40 ? 90 : 84),
      'Weekend Casual': Math.min(96, avgLum > 135 ? 93 : 82),
      'Date Night / Evening': Math.min(97, avgLum < 135 ? 94 : 83)
    };

    const tips = [
      `Dominant palette anchors around ${colors.slice(0, 2).map(c => c.name).join(' & ')} (${harmonyType}).`,
      contrast > 62
        ? 'Strong value contrast reads polished — repeat one dark or light anchor in your shoes or bag.'
        : 'Tonal layering feels cohesive; add one crisp leather accessory or subtle texture to break up the surface.',
      avgLum > 155
        ? 'Bright sunlit feel works wonderfully for daytime; drape a dark structured blazer to transition into evening.'
        : 'Grounded tone palette suits cooler light and evening plans; soften with ivory or cognac accents.'
    ];

    // Recommend complementary pieces from Wardrobe or Shop
    const domHex = colors[0] ? colors[0].hex : '#CFC4B4';
    const matchedWardrobe = wardrobe
      .filter(w => w.category === 'Accessories' || w.category === 'Outerwear' || w.category === 'Shoes')
      .map(w => ({ item: w, h: pairColorHarmony(domHex, w.colorHex).score }))
      .sort((a, b) => b.h - a.h)
      .slice(0, 3)
      .map(x => x.item);

    const matchedShop = shop
      .map(p => ({ item: p, h: pairColorHarmony(domHex, p.colorHex).score }))
      .sort((a, b) => b.h - a.h)
      .slice(0, 2)
      .map(x => x.item);

    return {
      colors,
      harmonyType,
      harmonyScore,
      contrastLabel,
      moodLabel,
      scores,
      tips,
      matchedWardrobe,
      matchedShop
    };
  }

  global.ATRICENT_AI = {
    FASHION_COLORS,
    nearestColorName,
    pairColorHarmony,
    fileToResizedDataUrl,
    extractDominantColors,
    autoCategorizeUpload,
    createTransparentCutout,
    generateOutfit,
    computeShopMatch,
    analyzeFitCheck
  };
})(window);
