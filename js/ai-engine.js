// Atricent v2.0 AI Fashion Intelligence Engine (100% free on-device + optional user Gemini key + free Open-Meteo weather)
(function (global) {
  'use strict';

  const FASHION_COLORS = [
    { name: 'Black', hex: '#1B1E21' }, { name: 'Charcoal', hex: '#43484E' }, { name: 'Slate', hex: '#646E75' },
    { name: 'Ivory', hex: '#F3F0E8' }, { name: 'White', hex: '#FAFAFA' }, { name: 'Oatmeal', hex: '#CFC4B4' },
    { name: 'Stone Taupe', hex: '#B4A796' }, { name: 'Camel', hex: '#C2A37E' }, { name: 'Cognac', hex: '#9E6642' },
    { name: 'Espresso', hex: '#543D30' }, { name: 'Terracotta', hex: '#B87253' }, { name: 'Sage Olive', hex: '#7A8564' },
    { name: 'Teal', hex: '#5AAAB1' }, { name: 'Navy', hex: '#283B55' }, { name: 'Sky Blue', hex: '#99BAD8' },
    { name: 'Indigo', hex: '#456789' }, { name: 'Burgundy', hex: '#6C2F39' }, { name: 'Champagne', hex: '#E1CEBA' },
    { name: 'Blush', hex: '#DFBFC0' }
  ];

  const COLOR_SEASONS = {
    'Warm Spring': { tones: ['Warm', 'Neutral'], fav: ['Ivory', 'Camel', 'Teal', 'Cream', 'Terracotta', 'Sage Olive', 'Champagne'], desc: 'Clear warm light hues like ivory, camel, peach, soft teal, and warm gold.' },
    'Cool Summer': { tones: ['Cool', 'Neutral'], fav: ['Sky Blue', 'Slate', 'Mint Teal', 'White', 'Dusty Rose', 'Lavender', 'Indigo'], desc: 'Soft cool muted shades like sky blue, dove gray, slate, rose, and teal.' },
    'Neutral Autumn': { tones: ['Warm', 'Neutral'], fav: ['Oatmeal', 'Camel', 'Cognac', 'Espresso', 'Sage Olive', 'Terracotta', 'Black', 'Ivory'], desc: 'Rich earthy neutrals like camel, olive, oatmeal, rust, cognac, and ivory.' },
    'Deep Winter': { tones: ['Cool', 'Neutral'], fav: ['Black', 'Charcoal', 'White', 'Midnight Navy', 'Burgundy', 'Deep Teal', 'Forest Green'], desc: 'Crisp high-contrast tones like jet black, pure white, navy, burgundy, and emerald.' }
  };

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
    return Math.sqrt((rgb1[0] - rgb2[0]) ** 2 + (rgb1[1] - rgb2[1]) ** 2 + (rgb1[2] - rgb2[2]) ** 2);
  }

  function nearestColorName(rgb) {
    let best = FASHION_COLORS[0], bestD = Infinity;
    for (const fc of FASHION_COLORS) {
      const d = colorDist(rgb, hexToRgb(fc.hex));
      if (d < bestD) { bestD = d; best = fc; }
    }
    return { name: best.name, hex: rgbToHex(rgb[0], rgb[1], rgb[2]) };
  }

  function isNeutralHex(hex) {
    const { s, l } = rgbToHsl(...hexToRgb(hex));
    return s < 22 || l < 18 || l > 88;
  }

  function colorFamily(hex) {
    const { h, s, l } = rgbToHsl(...hexToRgb(hex));
    if (l < 24) return 'Dark / Black & Charcoal';
    if (l > 84 && s < 20) return 'Whites / Ivory & Cream';
    if (s < 18) return 'Cool Neutrals / Gray & Stone';
    if (h >= 18 && h < 55 && l < 72) return 'Warm Earth / Camel, Tan & Brown';
    if (h >= 55 && h < 155) return 'Greens / Olive & Sage';
    if (h >= 155 && h < 205) return 'Teal / Aqua & Mint';
    if (h >= 205 && h < 265) return 'Blues / Sky, Denim & Navy';
    return 'Warm Accents / Terracotta, Red & Berry';
  }

  function pairColorHarmony(hexA, hexB) {
    if (isNeutralHex(hexA) || isNeutralHex(hexB)) return { score: 92, type: 'Neutral Anchor' };
    const a = rgbToHsl(...hexToRgb(hexA));
    const b = rgbToHsl(...hexToRgb(hexB));
    let diff = Math.abs(a.h - b.h);
    if (diff > 180) diff = 360 - diff;
    if (diff <= 24) return { score: 95, type: 'Monochromatic' };
    if (diff <= 55) return { score: 90, type: 'Analogous' };
    if (diff >= 145 && diff <= 180) return { score: 91, type: 'Complementary' };
    if (diff >= 105 && diff <= 135) return { score: 86, type: 'Triadic Accent' };
    return { score: 79, type: 'Balanced Contrast' };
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
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve({ dataUrl: canvas.toDataURL('image/jpeg', quality), width: img.width, height: img.height });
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
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    const bg = [
      Math.round((data[0] + data[(size - 1) * 4] + data[size * (size - 1) * 4]) / 3),
      Math.round((data[1] + data[(size - 1) * 4 + 1] + data[size * (size - 1) * 4 + 1]) / 3),
      Math.round((data[2] + data[(size - 1) * 4 + 2] + data[size * (size - 1) * 4 + 2]) / 3)
    ];

    const buckets = new Map();
    let totalLum = 0, sumSqLum = 0, count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 120) continue;
      const rgb = [data[i], data[i + 1], data[i + 2]];
      if (colorDist(rgb, bg) < 18) continue;
      const lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
      totalLum += lum; sumSqLum += lum * lum; count++;
      const key = `${Math.round(rgb[0] / 28) * 28},${Math.round(rgb[1] / 28) * 28},${Math.round(rgb[2] / 28) * 28}`;
      const prev = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0 };
      prev.r += rgb[0]; prev.g += rgb[1]; prev.b += rgb[2]; prev.n++;
      buckets.set(key, prev);
    }

    if (count === 0) return { colors: [{ hex: '#CFC4B4', name: 'Oatmeal', pct: 100 }], avgLum: 160, contrast: 32 };
    const picked = [];
    for (const c of Array.from(buckets.values()).sort((a, b) => b.n - a.n).slice(0, k * 2)) {
      const rgb = [c.r / c.n, c.g / c.n, c.b / c.n];
      if (picked.every(p => colorDist(rgb, p.rgb) > 36)) {
        const info = nearestColorName(rgb);
        picked.push({ rgb, hex: info.hex, name: info.name, n: c.n });
        if (picked.length >= k) break;
      }
    }
    const sumN = picked.reduce((s, p) => s + p.n, 0) || 1;
    const avgLum = totalLum / count;
    return {
      colors: picked.map(p => ({ hex: p.hex, name: p.name, pct: Math.round((p.n / sumN) * 100) })),
      avgLum,
      contrast: Math.sqrt(Math.max(0, sumSqLum / count - avgLum * avgLum))
    };
  }

  async function createTransparentCutout(src, threshold = 34) {
    const img = await loadImageEl(src);
    const maxDim = 540;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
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
    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function parsePromptIntent(prompt) {
    const p = (prompt || '').toLowerCase();
    let occasion = '';
    if (/office|work|meeting|interview|formal/.test(p)) occasion = 'Office';
    else if (/date|dinner|rooftop|gallery|night/.test(p)) occasion = 'Date Night';
    else if (/wedding|party|festive|evening|cocktail|sangeet|diwali/.test(p)) occasion = 'Evening / Festive';
    else if (/beach|summer|brunch|weekend|casual|coffee/.test(p)) occasion = 'Summer Casual';
    else if (/airport|travel|flight|trip/.test(p)) occasion = 'Travel';
    else if (/street|concert|city|hoodie|sneaker/.test(p)) occasion = 'Streetwear';

    let weather = '';
    if (/hot|warm|summer|sunny|humid|heat/.test(p)) weather = 'warm';
    else if (/cold|winter|chilly|rain|monsoon|cool|autumn|fall/.test(p)) weather = 'cool';
    else if (/mild|spring|breeze/.test(p)) weather = 'mild';

    const colorKeywords = ['black', 'white', 'ivory', 'beige', 'oatmeal', 'teal', 'sage', 'blue', 'navy', 'camel', 'tan', 'indigo', 'charcoal', 'olive', 'terracotta', 'champagne', 'brown', 'espresso', 'red', 'pink', 'green'];
    const mentionedColors = colorKeywords.filter(c => p.includes(c));
    return {
      occasion,
      weather,
      mentionedColors,
      useDress: /dress|slip|gown|saree|lehenga/.test(p),
      preferSneakers: /sneaker|trainer|comfy|walk/.test(p),
      preferLoafers: /loafer|polish|smart|dress shoe|heel/.test(p),
      noOuterwear: /no jacket|no blazer|no coat|without jacket|lightweight/.test(p),
      raw: prompt
    };
  }

  function scoreItem(item, occasion, weather, quiz, intent, colorSeason) {
    let s = 55;
    if (occasion && occasion !== 'All' && (item.occasions || []).includes(occasion)) s += 20;
    if (weather === 'warm' && (item.warmth || 2) <= 2) s += 13;
    if (weather === 'cool' && (item.warmth || 2) >= 2) s += 13;
    if (weather === 'mild') s += 6;
    if (quiz && quiz.aesthetics) {
      s += (item.styleTags || []).filter(t => quiz.aesthetics.includes(t)).length * 5;
    }
    if (colorSeason && COLOR_SEASONS[colorSeason]) {
      const cs = COLOR_SEASONS[colorSeason];
      if (cs.fav.some(f => (item.colorName || '').toLowerCase().includes(f.toLowerCase()))) s += 8;
      if (cs.tones.includes(item.undertone)) s += 5;
    }
    if (intent && intent.mentionedColors && intent.mentionedColors.length) {
      const cname = (item.colorName || '').toLowerCase();
      if (intent.mentionedColors.some(mc => cname.includes(mc))) s += 26;
    }
    if (intent && intent.preferSneakers && /sneaker|trainer/i.test(`${item.name} ${item.subCategory || ''}`)) s += 28;
    if (intent && intent.preferLoafers && /loafer|oxford|heel/i.test(`${item.name} ${item.subCategory || ''}`)) s += 28;
    if (!item.isDemo) s += 8; // Slightly favor user's own uploaded clothes!
    if ((item.wears || 0) <= 2) s += 5; // Surface underworn closet gems
    if (item.favorite) s += 4;
    return s;
  }

  function pickWeighted(arr, excludeIds = new Set()) {
    if (!arr.length) return null;
    const fresh = arr.filter(i => !excludeIds.has(i.id));
    const pool = (fresh.length ? fresh : arr).slice(0, Math.min(4, fresh.length || arr.length));
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function generateOutfit({ wardrobe, occasion = 'All', weather = 'mild', locked = {}, quiz = null, prompt = '', colorSeason = '', excludeIds = new Set() }) {
    const intent = prompt ? parsePromptIntent(prompt) : null;
    const effOccasion = (intent && intent.occasion) || occasion;
    const effWeather = (intent && intent.weather) || weather;

    const byCat = (cat) =>
      wardrobe
        .filter(i => i.category === cat)
        .map(i => ({ item: i, score: scoreItem(i, effOccasion, effWeather, quiz, intent, colorSeason) }))
        .sort((a, b) => b.score - a.score)
        .map(x => x.item);

    const resolveLocked = (slot) => locked[slot] ? wardrobe.find(w => w.id === locked[slot]) : null;
    const selected = [];
    let dress = resolveLocked('Dresses');
    const wantDress = Boolean(dress) || (intent && intent.useDress) || (effOccasion === 'Evening / Festive' && Math.random() > 0.45);

    if (wantDress && byCat('Dresses').length && !locked.Tops && !locked.Bottoms) {
      dress = dress || pickWeighted(byCat('Dresses'), excludeIds);
      if (dress) selected.push(dress);
    } else {
      const top = resolveLocked('Tops') || pickWeighted(byCat('Tops'), excludeIds);
      const bottom = resolveLocked('Bottoms') || pickWeighted(byCat('Bottoms'), excludeIds);
      if (top) selected.push(top);
      if (bottom) selected.push(bottom);
    }

    const outerLocked = resolveLocked('Outerwear');
    const allowOuter = !(intent && intent.noOuterwear);
    const needOuter = Boolean(outerLocked) || (allowOuter && (effWeather === 'cool' || effOccasion === 'Office' || effOccasion === 'Summer Formal' || (effWeather === 'mild' && Math.random() > 0.35)));
    if (needOuter && byCat('Outerwear').length) {
      selected.push(outerLocked || pickWeighted(byCat('Outerwear'), excludeIds));
    }

    const shoe = resolveLocked('Shoes') || pickWeighted(byCat('Shoes'), excludeIds);
    if (shoe) selected.push(shoe);

    const acc = resolveLocked('Accessories') || (byCat('Accessories').length ? pickWeighted(byCat('Accessories'), excludeIds) : null);
    if (acc) selected.push(acc);

    let harmonySum = 0, harmonyPairs = 0, harmonyType = 'Neutral Anchor';
    for (let i = 0; i < selected.length; i++) {
      for (let j = i + 1; j < selected.length; j++) {
        const h = pairColorHarmony(selected[i].colorHex, selected[j].colorHex);
        harmonySum += h.score; harmonyPairs++;
        if (h.type !== 'Neutral Anchor') harmonyType = h.type;
      }
    }
    const baseScore = harmonyPairs ? harmonySum / harmonyPairs : 90;
    const matchScore = Math.min(99, Math.max(82, Math.round(baseScore + (effOccasion !== 'All' ? 3 : 0))));
    const totalValue = selected.reduce((s, i) => s + (Number(i.price) || 0), 0);

    const occLabel = effOccasion && effOccasion !== 'All' ? effOccasion : 'Everyday';
    const weatherLabel = effWeather === 'warm' ? 'warm weather' : effWeather === 'cool' ? 'cool layered weather' : 'mild weather';
    const colors = selected.slice(0, 3).map(i => i.colorName.toLowerCase()).join(', ');
    const seasonNote = colorSeason ? ` Aligned to your ${colorSeason} palette.` : '';
    const explanation = `${harmonyType} edit for ${occLabel.toLowerCase()} in ${weatherLabel}. Pairs ${colors} tones seamlessly.${seasonNote}`;

    return {
      id: 'gen-' + Date.now() + '-' + Math.floor(Math.random() * 999),
      title: `${occLabel} Edit`,
      occasion: occLabel,
      weather: effWeather,
      harmonyType,
      score: matchScore,
      totalValue,
      items: selected,
      itemIds: selected.map(i => i.id),
      layoutIdx: Math.floor(Math.random() * 3),
      explanation
    };
  }

  function generateMultipleLooks({ wardrobe, weather = 'mild', quiz = null, colorSeason = '' }) {
    const plan = [
      { occasion: 'Office', label: 'Smart Workday' },
      { occasion: 'Summer Casual', label: 'Effortless Casual' },
      { occasion: 'Date Night', label: 'Evening / Date Night' },
      { occasion: 'Travel', label: 'Weekend Travel' },
      { occasion: 'Streetwear', label: 'City Street Edit' }
    ];
    const used = new Set();
    return plan.map((p, idx) => {
      const look = generateOutfit({ wardrobe, occasion: p.occasion, weather, quiz, colorSeason, excludeIds: used });
      look.title = p.label;
      look.layoutIdx = idx % 3;
      look.items.slice(0, 2).forEach(it => used.add(it.id));
      return look;
    });
  }

  function groupWardrobe(wardrobe, mode = 'category') {
    const groups = new Map();
    const add = (key, item) => {
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    };
    for (const it of wardrobe) {
      if (mode === 'color') add(colorFamily(it.colorHex), it);
      else if (mode === 'season') add((it.season && it.season[0] && it.season[0] !== 'All') ? it.season[0] : 'All-Season Staples', it);
      else if (mode === 'occasion') add((it.occasions && it.occasions[0]) || 'Everyday', it);
      else if (mode === 'formality') add(it.formality >= 4 ? 'Formal / Tailored' : it.formality === 3 ? 'Smart Casual' : 'Relaxed / Casual', it);
      else if (mode === 'pattern') add(it.pattern || 'Solid', it);
      else add(it.category || 'Other', it);
    }
    return Array.from(groups.entries()).sort((a, b) => b[1].length - a[1].length);
  }

  function analyzeWardrobeGaps(wardrobe, shop, colorSeason = '') {
    const counts = { Tops: 0, Bottoms: 0, Outerwear: 0, Dresses: 0, Shoes: 0, Accessories: 0 };
    wardrobe.forEach(w => { counts[w.category] = (counts[w.category] || 0) + 1; });

    const gaps = [];
    if (counts.Tops >= 3 && counts.Bottoms < 2) {
      gaps.push({ title: 'Add a versatile neutral bottom', reason: `You have ${counts.Tops} tops but only ${counts.Bottoms} bottom(s). Adding tailored trousers unlocks 3× more outfits.`, cat: 'Bottoms' });
    }
    if (counts.Outerwear === 0) {
      gaps.push({ title: 'Missing a layering piece', reason: 'A structured blazer or trench instantly elevates casual tees for work and travel.', cat: 'Outerwear' });
    }
    if (counts.Shoes < 2) {
      gaps.push({ title: 'Expand footwear rotation', reason: 'Pairing one clean sneaker with one polished loafer doubles your occasion range.', cat: 'Shoes' });
    }
    if (counts.Accessories === 0) {
      gaps.push({ title: 'Add a signature everyday accessory', reason: 'A structured leather crossbody or belt pulls minimalist looks together.', cat: 'Accessories' });
    }
    if (!gaps.length) {
      gaps.push({ title: 'Well-balanced capsule closet!', reason: 'Strong ratio across core categories. Try rotating in muted earth or accent tones to refresh outfits.', cat: 'Tops' });
    }

    const underworn = [...wardrobe].filter(w => (w.wears || 0) <= 2).slice(0, 4);
    const mostWorn = [...wardrobe].sort((a, b) => (b.wears || 0) - (a.wears || 0)).slice(0, 4);
    const neutralPct = wardrobe.length ? Math.round((wardrobe.filter(w => isNeutralHex(w.colorHex)).length / wardrobe.length) * 100) : 0;

    // Seasonal palette harmony check
    const cs = COLOR_SEASONS[colorSeason] || COLOR_SEASONS['Neutral Autumn'];
    const paletteHits = wardrobe.filter(w => cs.fav.some(f => (w.colorName || '').toLowerCase().includes(f.toLowerCase())) || cs.tones.includes(w.undertone)).length;
    const seasonMatchPct = wardrobe.length ? Math.round((paletteHits / wardrobe.length) * 100) : 0;

    const shopSuggestions = shop.filter(p => p.category === gaps[0].cat).slice(0, 3);

    return { counts, gaps, underworn, mostWorn, neutralPct, seasonMatchPct, shopSuggestions };
  }

  function generatePackingList({ wardrobe, dest = 'Weekend Trip', days = 4, weather = 'mild', occasion = 'Travel' }) {
    const numTops = Math.min(4, Math.max(2, Math.ceil(days * 0.7)));
    const numBottoms = Math.min(3, Math.max(1, Math.ceil(days / 3)));
    const sortFn = (a, b) => (isNeutralHex(b.colorHex) ? 1 : 0) - (isNeutralHex(a.colorHex) ? 1 : 0) + ((b.occasions || []).includes(occasion) ? 1 : 0) - ((a.occasions || []).includes(occasion) ? 1 : 0);

    const pick = (cat, n) => wardrobe
      .filter(i => i.category === cat)
      .sort((a, b) => (weather === 'warm' ? (a.warmth || 2) - (b.warmth || 2) : weather === 'cool' ? (b.warmth || 2) - (a.warmth || 2) : sortFn(a, b)))
      .slice(0, n);

    const tops = pick('Tops', numTops);
    const bottoms = pick('Bottoms', numBottoms);
    const outer = weather === 'warm' ? [] : pick('Outerwear', 1);
    const dresses = occasion === 'Date Night' || occasion === 'Evening / Festive' ? pick('Dresses', 1) : [];
    const shoes = pick('Shoes', days >= 4 ? 2 : 1);
    const acc = pick('Accessories', 1);

    const packed = [...tops, ...bottoms, ...outer, ...dresses, ...shoes, ...acc];
    const outfitCount = (tops.length * Math.max(1, bottoms.length)) + dresses.length;

    return {
      id: 'trip-' + Date.now(),
      dest, days, weather, occasion, outfitCount,
      items: packed.map(i => ({ id: i.id, name: i.name, category: i.category, colorName: i.colorName, image: i.image, packed: false }))
    };
  }

  async function answerStylistChat({ message, currentLook, wardrobe, quiz, colorSeason, weather, geminiApiKey = '' }) {
    const msg = (message || '').trim();
    const low = msg.toLowerCase();

    // Instant smart swap on current outfit when user asks to swap/remove
    if (currentLook && currentLook.items && /swap|change|replace|remove|without|no /.test(low)) {
      const updated = { ...currentLook, items: [...currentLook.items] };
      if (/no blazer|no coat|no jacket|remove blazer|remove outerwear/.test(low)) {
        updated.items = updated.items.filter(i => i.category !== 'Outerwear');
        updated.itemIds = updated.items.map(i => i.id);
        return { reply: 'Removed the outerwear layer for a lighter silhouette.', look: updated };
      }
      const targetCat = /shoe|sneaker|loafer|boot/.test(low) ? 'Shoes'
        : /top|shirt|tee|knit|sweater/.test(low) ? 'Tops'
        : /pant|jean|trouser|bottom|skirt/.test(low) ? 'Bottoms'
        : /blazer|coat|jacket|outer/.test(low) ? 'Outerwear'
        : /bag|acc/.test(low) ? 'Accessories' : null;
      if (targetCat) {
        const curItem = updated.items.find(i => i.category === targetCat);
        const alt = wardrobe.filter(i => i.category === targetCat && (!curItem || i.id !== curItem.id));
        const preferred = /sneaker/.test(low) ? alt.find(i => /sneaker/i.test(i.name))
          : /loafer/.test(low) ? alt.find(i => /loafer/i.test(i.name))
          : /jean/.test(low) ? alt.find(i => /jean/i.test(i.name))
          : /black/.test(low) ? alt.find(i => /black/i.test(i.colorName))
          : /white|ivory/.test(low) ? alt.find(i => /white|ivory/i.test(i.colorName))
          : alt[Math.floor(Math.random() * alt.length)];
        if (preferred) {
          if (curItem) updated.items = updated.items.map(i => i.category === targetCat ? preferred : i);
          else updated.items.push(preferred);
          updated.itemIds = updated.items.map(i => i.id);
          updated.totalValue = updated.items.reduce((s, i) => s + (Number(i.price) || 0), 0);
          return { reply: `Swapped in your ${preferred.name} (${preferred.colorName})!`, look: updated };
        }
      }
    }

    // Optional Gemini Conversational Stylist using USER's own local API key
    if (geminiApiKey && geminiApiKey.trim().length > 10) {
      try {
        const closetSummary = wardrobe.slice(0, 40).map(w => `${w.id}: ${w.name} (${w.category}, ${w.colorName}, ${w.pattern || 'Solid'})`).join('\n');
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiApiKey.trim())}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                parts: [{
                  text: `You are Atricent, a warm concise personal stylist. User profile: ${colorSeason}, weather: ${weather?.tempC || 24}°C ${weather?.label || ''}. Closet items:\n${closetSummary}\nUser asks: "${msg}"\nRespond in JSON: {"reply":"2-3 helpful styling sentences naming exact closet items","itemIds":["matching ids from list"]}`
                }]
              }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.5 }
            })
          }
        );
        if (resp.ok) {
          const json = await resp.json();
          const parsed = JSON.parse((json?.candidates?.[0]?.content?.parts?.[0]?.text || '{}').replace(/```json|```/g, '').trim());
          const matchedItems = (parsed.itemIds || []).map(id => wardrobe.find(w => w.id === id)).filter(Boolean);
          if (parsed.reply) {
            return {
              reply: parsed.reply,
              look: matchedItems.length >= 2 ? {
                id: 'chat-' + Date.now(), title: 'Stylist Pick', occasion: 'Custom', weather: weather?.mode || 'mild',
                harmonyType: 'Gemini Curated', score: 96, totalValue: matchedItems.reduce((s, i) => s + (i.price || 0), 0),
                items: matchedItems, itemIds: matchedItems.map(i => i.id), explanation: parsed.reply
              } : null
            };
          }
        }
      } catch (err) {
        console.warn('Gemini chat fallback:', err.message);
      }
    }

    // Free on-device intelligent stylist generation
    const newLook = generateOutfit({
      wardrobe, occasion: 'All', weather: weather?.mode || 'mild', quiz, colorSeason, prompt: msg
    });
    return {
      reply: `Here is a ${newLook.score}% ${newLook.harmonyType} outfit from your closet: ${newLook.items.map(i => i.name).join(' + ')}. ${newLook.explanation}`,
      look: newLook
    };
  }

  async function fetchLocalWeather(cityName) {
    const city = (cityName || 'Hyderabad').trim();
    const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&format=json`);
    if (!geo.ok) throw new Error('City lookup failed');
    const gj = await geo.json();
    const loc = gj.results && gj.results[0];
    if (!loc) throw new Error('City not found');
    const wx = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,weather_code`);
    if (!wx.ok) throw new Error('Weather unavailable');
    const wj = await wx.json();
    const tempC = Math.round(wj.current?.temperature_2m ?? 25);
    const code = wj.current?.weather_code ?? 0;
    const isRain = code >= 51;
    const label = isRain ? 'Rainy' : code >= 3 ? 'Cloudy' : 'Clear';
    const mode = tempC >= 26 ? 'warm' : tempC <= 18 ? 'cool' : 'mild';
    return { city: loc.name, tempC, label, mode, isRain, updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
  }

  function computeShopMatch(product, wardrobe, quiz) {
    const pairsWith = wardrobe.filter(w => w.category !== product.category && pairColorHarmony(product.colorHex, w.colorHex).score >= 85);
    let score = 74 + Math.min(18, pairsWith.length * 2);
    if (quiz && quiz.aesthetics) score += Math.min(7, (product.styleTags || []).filter(t => quiz.aesthetics.includes(t)).length * 3);
    return { score: Math.min(99, score), pairsWith: pairsWith.slice(0, 5), pairCount: pairsWith.length };
  }

  async function analyzeFitCheck(src, wardrobe, shop) {
    const { colors, avgLum, contrast } = await extractDominantColors(src, 5);
    const h = colors.length >= 2 ? pairColorHarmony(colors[0].hex, colors[1].hex) : { score: 88, type: 'Balanced Neutral' };
    const contrastLabel = contrast > 68 ? 'High editorial contrast' : contrast > 42 ? 'Balanced medium contrast' : 'Soft tonal harmony';
    const moodLabel = avgLum > 165 ? 'Airy Daylight / Resort' : avgLum > 110 ? 'Refined Modern Neutral' : 'Sharp Evening / Monochrome';
    const scores = {
      'Smart Casual': Math.min(98, h.score + 3),
      'Office / Work': Math.min(97, contrast > 40 ? 90 : 84),
      'Weekend Casual': Math.min(96, avgLum > 135 ? 93 : 82),
      'Date Night / Evening': Math.min(97, avgLum < 135 ? 94 : 83)
    };
    const tips = [
      `Dominant palette anchors around ${colors.slice(0, 2).map(c => c.name).join(' & ')} (${h.type}).`,
      contrast > 62 ? 'Strong value contrast reads polished — repeat one dark or light anchor in your shoes or bag.' : 'Tonal layering feels cohesive; add one crisp leather accessory to add structure.',
      avgLum > 155 ? 'Bright daylight feel suits daytime plans; layer a dark blazer to transition into evening.' : 'Grounded palette suits cooler light and evening plans; brighten with ivory or cognac accents.'
    ];
    const domHex = colors[0]?.hex || '#CFC4B4';
    const matchedWardrobe = wardrobe.filter(w => ['Accessories', 'Outerwear', 'Shoes'].includes(w.category)).sort((a, b) => pairColorHarmony(domHex, b.colorHex).score - pairColorHarmony(domHex, a.colorHex).score).slice(0, 3);
    const matchedShop = shop.sort((a, b) => pairColorHarmony(domHex, b.colorHex).score - pairColorHarmony(domHex, a.colorHex).score).slice(0, 2);
    return { colors, harmonyType: h.type, harmonyScore: h.score, contrastLabel, moodLabel, scores, tips, matchedWardrobe, matchedShop };
  }

  global.ATRICENT_AI = {
    FASHION_COLORS, COLOR_SEASONS, nearestColorName, colorFamily, pairColorHarmony,
    fileToResizedDataUrl, extractDominantColors, createTransparentCutout,
    generateOutfit, generateMultipleLooks, groupWardrobe, analyzeWardrobeGaps,
    generatePackingList, answerStylistChat, fetchLocalWeather,
    computeShopMatch, analyzeFitCheck
  };
})(window);
