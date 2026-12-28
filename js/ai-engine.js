// Atricent v3.0 Multi-Objective Stylist Ranker & Fashion Intelligence Engine
// Encodes real stylist rules: Sandwich Method, 60-30-10 Palette, Proportion Balance, Texture Contrast,
// Weather-Fabric Physics, Formality Cohesion, and Personal AI Brain Affinity.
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
  function colorDist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
  function nearestColorName(rgb) {
    let best = FASHION_COLORS[0], bd = Infinity;
    for (const fc of FASHION_COLORS) {
      const d = colorDist(rgb, hexToRgb(fc.hex));
      if (d < bd) { bd = d; best = fc; }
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
    const a = rgbToHsl(...hexToRgb(hexA)), b = rgbToHsl(...hexToRgb(hexB));
    let diff = Math.abs(a.h - b.h);
    if (diff > 180) diff = 360 - diff;
    if (diff <= 24) return { score: 96, type: 'Monochromatic' };
    if (diff <= 55) return { score: 91, type: 'Analogous' };
    if (diff >= 145 && diff <= 180) return { score: 92, type: 'Complementary' };
    if (diff >= 105 && diff <= 135) return { score: 86, type: 'Triadic Accent' };
    return { score: 79, type: 'Balanced Contrast' };
  }

  function inferTexture(item) {
    const txt = `${item.fabric || ''} ${item.name || ''} ${item.subCategory || ''}`.toLowerCase();
    if (/silk|satin|slip|sheen/.test(txt)) return 'sheen';
    if (/leather|calfskin|suede|loafer|sneaker|bag/.test(txt)) return 'leather';
    if (/cashmere|knit|rib|wool|sweater|tweed/.test(txt)) return 'knit';
    if (/denim|jean|selvedge/.test(txt)) return 'denim';
    if (/linen|poplin|gabardine|trench/.test(txt)) return 'crisp';
    return 'matte';
  }

  // ---- 7-PILLAR STYLIST SCORING ENGINE ----
  function evaluateOutfit(items, { occasion = 'All', weather = 'mild', isRain = false, quiz = null, colorSeason = '', brain = null }) {
    if (!items.length) return { score: 0, sub: {}, formula: [], explanation: '', harmonyType: 'Neutral Anchor' };

    // 1. Color Harmony + 60-30-10 Ratio
    let hSum = 0, hN = 0, harmonyType = 'Neutral Anchor';
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const h = pairColorHarmony(items[i].colorHex, items[j].colorHex);
        hSum += h.score; hN++;
        if (h.type !== 'Neutral Anchor') harmonyType = h.type;
      }
    }
    const neutralCnt = items.filter(i => isNeutralHex(i.colorHex)).length;
    const accentCnt = items.length - neutralCnt;
    const ratioBonus = (neutralCnt >= Math.ceil(items.length * 0.5) && accentCnt <= 2) ? 6 : accentCnt >= 3 ? -6 : 2;

    // 2. Sandwich Method (top/outer echoes shoe/bag color within distance 65)
    const upper = items.filter(i => ['Tops', 'Outerwear'].includes(i.category));
    const lower = items.filter(i => ['Shoes', 'Accessories'].includes(i.category));
    let sandwich = false;
    for (const u of upper) {
      for (const l of lower) {
        if (colorDist(hexToRgb(u.colorHex), hexToRgb(l.colorHex)) < 68) { sandwich = true; break; }
      }
    }
    const colorScore = Math.min(99, Math.max(68, Math.round((hN ? hSum / hN : 90) + ratioBonus + (sandwich ? 4 : 0))));

    // 3. Proportion & Rule of Thirds
    const top = items.find(i => i.category === 'Tops');
    const bot = items.find(i => i.category === 'Bottoms');
    const out = items.find(i => i.category === 'Outerwear');
    let propScore = 86;
    if (top && bot) {
      const wideBot = /wide|pleat|relaxed|cargo/i.test(`${bot.fit || ''} ${bot.name}`);
      const boxyTop = /oversiz|boxy|relaxed/i.test(`${top.fit || ''} ${top.name}`);
      if (wideBot && !boxyTop) propScore += 9;
      else if (wideBot && boxyTop && out) propScore += 7; // Structured outer balances volume
      else propScore += 5;
    }
    if (items.find(i => i.category === 'Dresses')) propScore = out ? 96 : 91;
    propScore = Math.min(99, propScore);

    // 4. Texture / Fabric Contrast
    const textures = new Set(items.map(inferTexture));
    const texScore = Math.min(98, 72 + textures.size * 6.5);

    // 5. Weather & Fabric Physics
    let wxScore = 90;
    const avgWarmth = items.reduce((s, i) => s + (Number(i.warmth) || 2), 0) / items.length;
    if (weather === 'warm') {
      wxScore = avgWarmth <= 2.1 ? 96 : Math.max(62, 96 - (avgWarmth - 2.1) * 18);
      if (items.some(i => /cashmere|wool coat|puffer/i.test(i.name))) wxScore -= 14;
    } else if (weather === 'cool') {
      wxScore = avgWarmth >= 2.2 ? 96 : Math.max(65, 96 - (2.2 - avgWarmth) * 16);
    }
    if (isRain && items.some(i => /white|ivory|off-white/i.test(i.colorName) && i.category === 'Shoes')) wxScore -= 12;
    wxScore = Math.round(Math.max(58, Math.min(99, wxScore)));

    // 6. Formality Cohesion + Occasion Fit
    const forms = items.map(i => Number(i.formality) || 2.5);
    const fSpread = Math.max(...forms) - Math.min(...forms);
    let formScore = fSpread <= 2 ? 94 : fSpread <= 3 ? 85 : 74;
    if (occasion === 'Streetwear' && fSpread >= 2) formScore = 92; // intentional high-low!
    if (occasion !== 'All') {
      const occHits = items.filter(i => (i.occasions || []).includes(occasion)).length;
      formScore = Math.min(99, formScore - 8 + occHits * 3);
    }

    // 7. Personal AI Brain & Color Season
    const brainDelta = global.ATRICENT_BRAIN ? global.ATRICENT_BRAIN.scoreOutfitAffinity(brain, items, occasion) : 0;
    let seasonBonus = 0;
    if (colorSeason && COLOR_SEASONS[colorSeason]) {
      const cs = COLOR_SEASONS[colorSeason];
      const hits = items.filter(i => cs.fav.some(f => (i.colorName || '').toLowerCase().includes(f.toLowerCase())) || cs.tones.includes(i.undertone)).length;
      seasonBonus = Math.round((hits / items.length) * 6);
    }
    const tasteScore = Math.round(Math.max(65, Math.min(99, 86 + brainDelta * 0.9 + seasonBonus)));

    const total = Math.round(
      colorScore * 0.24 + propScore * 0.16 + texScore * 0.14 +
      wxScore * 0.18 + formScore * 0.14 + tasteScore * 0.14
    );

    const formulas = [];
    if (sandwich) formulas.push('Sandwich Rule');
    if (neutralCnt >= Math.ceil(items.length * 0.5)) formulas.push('60-30-10 Ratio');
    if (textures.size >= 3) formulas.push(`${textures.size}× Texture Contrast`);
    if (harmonyType !== 'Neutral Anchor') formulas.push(harmonyType);
    if (brainDelta >= 4) formulas.push('Learned Taste Match');
    if (!formulas.length) formulas.push('Editorial Neutral');

    const occLbl = occasion && occasion !== 'All' ? occasion : 'Everyday';
    const colors = items.slice(0, 3).map(i => i.colorName.toLowerCase()).join(', ');
    const explanation = `${formulas[0]}${formulas[1] ? ' + ' + formulas[1] : ''} for ${occLbl.toLowerCase()}. Anchors ${colors} tones across ${Array.from(textures).slice(0, 3).join(' & ')} textures${sandwich ? ' — echoing accents head-to-toe' : ''}.`;

    return {
      score: Math.min(99, Math.max(68, total)),
      harmonyType,
      formulas,
      sub: { Color: colorScore, Proportion: propScore, Texture: Math.round(texScore), Weather: wxScore, 'Your Taste': tasteScore },
      explanation
    };
  }

  // Combinatorial Outfit Optimizer: scores dozens of valid outfits & returns the top diverse ranked look(s)
  function generateRankedOutfits({ wardrobe, occasion = 'All', weather = 'mild', isRain = false, locked = {}, quiz = null, prompt = '', colorSeason = '', brain = null, count = 1, excludeIds = new Set() }) {
    const intent = prompt ? parsePromptIntent(prompt) : null;
    const effOcc = (intent && intent.occasion) || occasion;
    const effWx = (intent && intent.weather) || weather;
    const effRain = isRain || Boolean(intent && intent.isRain);

    const resolveL = (cat) => locked[cat] ? wardrobe.find(w => w.id === locked[cat]) : null;
    const filterByIntent = (list) => {
      if (!intent) return list;
      let res = list;
      if (intent.mentionedColors.length) {
        const hit = list.filter(i => intent.mentionedColors.some(c => (i.colorName || '').toLowerCase().includes(c)));
        if (hit.length) res = [...hit, ...list.filter(i => !hit.includes(i))];
      }
      if (intent.preferSneakers) {
        const hit = res.filter(i => /sneaker|trainer/i.test(`${i.name} ${i.subCategory || ''}`));
        if (hit.length) res = [...hit, ...res.filter(i => !hit.includes(i))];
      }
      if (intent.preferLoafers) {
        const hit = res.filter(i => /loafer|oxford|heel/i.test(`${i.name} ${i.subCategory || ''}`));
        if (hit.length) res = [...hit, ...res.filter(i => !hit.includes(i))];
      }
      return res;
    };

    const tops = resolveL('Tops') ? [resolveL('Tops')] : filterByIntent(wardrobe.filter(i => i.category === 'Tops')).slice(0, 6);
    const bots = resolveL('Bottoms') ? [resolveL('Bottoms')] : filterByIntent(wardrobe.filter(i => i.category === 'Bottoms')).slice(0, 5);
    const outers = resolveL('Outerwear') ? [resolveL('Outerwear')] : (intent?.noOuterwear ? [null] : [null, ...wardrobe.filter(i => i.category === 'Outerwear').slice(0, 3)]);
    const dresses = resolveL('Dresses') ? [resolveL('Dresses')] : wardrobe.filter(i => i.category === 'Dresses').slice(0, 3);
    const shoes = resolveL('Shoes') ? [resolveL('Shoes')] : filterByIntent(wardrobe.filter(i => i.category === 'Shoes')).slice(0, 4);
    const accs = resolveL('Accessories') ? [resolveL('Accessories')] : (wardrobe.filter(i => i.category === 'Accessories').length ? wardrobe.filter(i => i.category === 'Accessories').slice(0, 3) : [null]);

    const candidates = [];
    const seenKeys = new Set();

    const addCand = (arr) => {
      const items = arr.filter(Boolean);
      if (items.length < 2) return;
      const key = items.map(i => i.id).sort().join('|');
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      const ev = evaluateOutfit(items, { occasion: effOcc, weather: effWx, isRain: effRain, quiz, colorSeason, brain });
      // Slight diversity boost away from excluded IDs
      const overlap = items.filter(i => excludeIds.has(i.id)).length;
      // Small deterministic jitter for fresh shuffles among top tied looks
      const jitter = Math.random() * 2.4 - overlap * 4.5;
      candidates.push({
        id: 'opt-' + Date.now() + '-' + candidates.length,
        title: `${effOcc !== 'All' ? effOcc : 'Everyday'} Edit`,
        occasion: effOcc !== 'All' ? effOcc : 'Everyday',
        weather: effWx,
        harmonyType: ev.harmonyType,
        formulas: ev.formulas,
        sub: ev.sub,
        score: ev.score,
        rankScore: ev.score + jitter,
        totalValue: items.reduce((s, i) => s + (Number(i.price) || 0), 0),
        items,
        itemIds: items.map(i => i.id),
        layoutIdx: Math.floor(Math.random() * 3),
        explanation: ev.explanation
      });
    };

    // Sample dress looks
    if (!locked.Tops && !locked.Bottoms && dresses.length && (intent?.useDress || effOcc === 'Date Night' || effOcc === 'Evening / Festive' || count > 1)) {
      for (const d of dresses) {
        for (const o of outers.slice(0, 2)) {
          for (const sh of shoes.slice(0, 2)) {
            addCand([d, o, sh, accs[0]]);
          }
        }
      }
    }

    // Sample separates combos (capped cleanly so mobile S24 runs in <8ms!)
    for (const t of tops.slice(0, 5)) {
      for (const b of bots.slice(0, 4)) {
        const allowOuter = effWx !== 'warm' || Boolean(resolveL('Outerwear')) || effOcc === 'Office' || effOcc === 'Summer Formal';
        const oList = allowOuter ? outers.slice(0, 2) : [null];
        for (const o of oList) {
          const sh = shoes[Math.floor(Math.random() * Math.max(1, shoes.length))] || shoes[0];
          const ac = accs[Math.floor(Math.random() * Math.max(1, accs.length))] || accs[0];
          addCand([t, b, o, sh, ac]);
        }
      }
    }

    if (!candidates.length) {
      addCand(wardrobe.slice(0, 4));
    }

    candidates.sort((a, b) => b.rankScore - a.rankScore);
    if (count === 1) return [candidates[0]];

    // Pick diverse top K
    const picked = [];
    for (const c of candidates) {
      if (picked.every(p => p.items.filter(x => c.itemIds.includes(x.id)).length <= 2)) {
        picked.push(c);
        if (picked.length >= count) break;
      }
    }
    return picked.length ? picked : candidates.slice(0, count);
  }

  function generateOutfit(opts) {
    return generateRankedOutfits({ ...opts, count: 1 })[0];
  }

  function generateMultipleLooks({ wardrobe, weather = 'mild', isRain = false, quiz = null, colorSeason = '', brain = null }) {
    const plan = [
      { occasion: 'Office', label: 'Smart Workday' },
      { occasion: 'Summer Casual', label: 'Effortless Casual' },
      { occasion: 'Date Night', label: 'Evening / Date Night' },
      { occasion: 'Travel', label: 'Weekend Travel' },
      { occasion: 'Streetwear', label: 'City Street Edit' }
    ];
    const used = new Set();
    return plan.map((p, idx) => {
      const look = generateRankedOutfits({ wardrobe, occasion: p.occasion, weather, isRain, quiz, colorSeason, brain, count: 1, excludeIds: used })[0];
      look.title = p.label;
      look.layoutIdx = idx % 3;
      look.items.slice(0, 2).forEach(it => used.add(it.id));
      return look;
    });
  }

  // Click any single garment -> top compatible Power Pairings
  function findPowerPairings(item, wardrobe, brain = null, colorSeason = '') {
    if (!item) return [];
    const locked = { [item.category]: item.id };
    const occs = (item.occasions && item.occasions.length) ? item.occasions : ['Office', 'Summer Casual', 'Date Night'];
    const results = [];
    const used = new Set();
    occs.slice(0, 4).forEach((occ, idx) => {
      const look = generateRankedOutfits({ wardrobe, occasion: occ, locked, colorSeason, brain, count: 1, excludeIds: used })[0];
      if (look) {
        look.title = `${occ} Pairing`;
        look.layoutIdx = idx % 3;
        results.push(look);
        look.items.filter(i => i.id !== item.id).slice(0, 2).forEach(i => used.add(i.id));
      }
    });
    return results;
  }

  // Screenshot-to-Match: upload any Pinterest/Instagram look -> recreate from YOUR closet!
  async function matchInspirationPhoto(src, wardrobe, brain = null, colorSeason = '') {
    const { colors } = await extractDominantColors(src, 4);
    const matches = [];
    for (const cat of ['Outerwear', 'Tops', 'Bottoms', 'Dresses', 'Shoes', 'Accessories']) {
      const pool = wardrobe.filter(w => w.category === cat);
      if (!pool.length) continue;
      const scored = pool.map(item => {
        const bestD = Math.min(...colors.map(c => colorDist(hexToRgb(item.colorHex), hexToRgb(c.hex))));
        const sim = Math.max(0, 100 - bestD * 0.42);
        return { item, sim };
      }).sort((a, b) => b.sim - a.sim);
      if (scored[0] && scored[0].sim >= 38) {
        matches.push(scored[0]);
      }
    }
    const dress = matches.find(m => m.item.category === 'Dresses');
    const selected = dress && dress.sim > 72
      ? matches.filter(m => !['Tops', 'Bottoms'].includes(m.item.category)).map(m => m.item)
      : matches.filter(m => m.item.category !== 'Dresses').map(m => m.item);
    const items = selected.length >= 2 ? selected.slice(0, 5) : wardrobe.slice(0, 4);
    const ev = evaluateOutfit(items, { colorSeason, brain });
    return { palette: colors, items, score: Math.max(ev.score, 84), explanation: `Recreated this inspiration's ${colors.slice(0, 2).map(c => c.name.toLowerCase()).join(' + ')} palette using pieces already in your closet!`, sub: ev.sub, formulas: ev.formulas };
  }

  // Build optimal 10-Piece Capsule Wardrobe maximizing mix-and-match outfits
  function buildCapsuleChallenge(wardrobe, count = 10, vibe = 'All', brain = null) {
    const score = (i) => (isNeutralHex(i.colorHex) ? 14 : 5) + ((i.occasions || []).includes(vibe) ? 10 : 0) + (global.ATRICENT_BRAIN ? global.ATRICENT_BRAIN.scoreOutfitAffinity(brain, [i], vibe) * 0.5 : 0) + (i.favorite ? 4 : 0);
    const pick = (cat, n) => wardrobe.filter(i => i.category === cat).sort((a, b) => score(b) - score(a)).slice(0, n);
    const tops = pick('Tops', 4), bots = pick('Bottoms', 2), outs = pick('Outerwear', 2), shoes = pick('Shoes', 2), acc = pick('Accessories', 1);
    const chosen = [...tops, ...bots, ...outs, ...shoes, ...acc].slice(0, count);
    const tC = chosen.filter(i => i.category === 'Tops').length;
    const bC = chosen.filter(i => i.category === 'Bottoms').length;
    const oC = chosen.filter(i => i.category === 'Outerwear').length;
    const combos = tC * Math.max(1, bC) * Math.max(1, oC + 1);
    return { items: chosen, combos, vibe };
  }

  function parsePromptIntent(prompt) {
    const p = (prompt || '').toLowerCase();
    let occasion = '';
    if (/office|work|meeting|interview|formal/.test(p)) occasion = 'Office';
    else if (/date|dinner|rooftop|gallery|night/.test(p)) occasion = 'Date Night';
    else if (/wedding|party|festive|evening|cocktail|sangeet|diwali|ethnic|puja/.test(p)) occasion = 'Evening / Festive';
    else if (/beach|summer|brunch|weekend|casual|coffee/.test(p)) occasion = 'Summer Casual';
    else if (/airport|travel|flight|trip/.test(p)) occasion = 'Travel';
    else if (/street|concert|city|hoodie|sneaker/.test(p)) occasion = 'Streetwear';
    let weather = '';
    if (/hot|warm|summer|sunny|humid|heat/.test(p)) weather = 'warm';
    else if (/cold|winter|chilly|cool|autumn|fall/.test(p)) weather = 'cool';
    else if (/mild|spring|breeze/.test(p)) weather = 'mild';
    const isRain = /rain|monsoon|umbrella|wet/.test(p);
    if (isRain && !weather) weather = 'cool';
    const colorKeywords = ['black', 'white', 'ivory', 'beige', 'oatmeal', 'teal', 'sage', 'blue', 'navy', 'camel', 'tan', 'indigo', 'charcoal', 'olive', 'terracotta', 'champagne', 'brown', 'espresso', 'red', 'pink', 'green'];
    return {
      occasion, weather, isRain,
      mentionedColors: colorKeywords.filter(c => p.includes(c)),
      useDress: /dress|slip|gown|saree|lehenga/.test(p),
      preferSneakers: /sneaker|trainer|comfy|walk/.test(p),
      preferLoafers: /loafer|polish|smart|dress shoe|heel/.test(p),
      noOuterwear: /no jacket|no blazer|no coat|without jacket|lightweight/.test(p),
      raw: prompt
    };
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
    const cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    const bg = [0, 1, 2].map(ch => Math.round((data[ch] + data[(size - 1) * 4 + ch] + data[size * (size - 1) * 4 + ch]) / 3));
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
    if (!count) return { colors: [{ hex: '#CFC4B4', name: 'Oatmeal', pct: 100 }], avgLum: 160, contrast: 32 };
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
      avgLum, contrast: Math.sqrt(Math.max(0, sumSqLum / count - avgLum * avgLum))
    };
  }

  async function createTransparentCutout(src, threshold = 34) {
    if (global.ATRICENT_VISION?.createSmartCutout) return global.ATRICENT_VISION.createSmartCutout(src, threshold, 1);
    return src;
  }

  function groupWardrobe(wardrobe, mode = 'category') {
    const groups = new Map();
    const add = (key, item) => { if (!groups.has(key)) groups.set(key, []); groups.get(key).push(item); };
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
    if (counts.Tops >= 3 && counts.Bottoms < 2) gaps.push({ title: 'Add a versatile neutral bottom', reason: `You have ${counts.Tops} tops but only ${counts.Bottoms} bottom(s). Adding tailored trousers unlocks 3× more outfits.`, cat: 'Bottoms' });
    if (counts.Outerwear === 0) gaps.push({ title: 'Missing a layering piece', reason: 'A structured blazer or trench instantly elevates casual tees for work and travel.', cat: 'Outerwear' });
    if (counts.Shoes < 2) gaps.push({ title: 'Expand footwear rotation', reason: 'Pairing one clean sneaker with one polished loafer doubles your occasion range.', cat: 'Shoes' });
    if (counts.Accessories === 0) gaps.push({ title: 'Add a signature everyday accessory', reason: 'A structured leather crossbody or belt pulls minimalist looks together.', cat: 'Accessories' });
    if (!gaps.length) gaps.push({ title: 'Balanced capsule closet!', reason: 'Strong ratio across core categories. Try rotating in muted earth or accent tones to refresh outfits.', cat: 'Tops' });

    const underworn = [...wardrobe].filter(w => (w.wears || 0) <= 2).slice(0, 4);
    const mostWorn = [...wardrobe].sort((a, b) => (b.wears || 0) - (a.wears || 0)).slice(0, 4);
    const neutralPct = wardrobe.length ? Math.round((wardrobe.filter(w => isNeutralHex(w.colorHex)).length / wardrobe.length) * 100) : 0;
    const cs = COLOR_SEASONS[colorSeason] || COLOR_SEASONS['Neutral Autumn'];
    const hits = wardrobe.filter(w => cs.fav.some(f => (w.colorName || '').toLowerCase().includes(f.toLowerCase())) || cs.tones.includes(w.undertone)).length;
    return {
      counts, gaps, underworn, mostWorn, neutralPct,
      seasonMatchPct: wardrobe.length ? Math.round((hits / wardrobe.length) * 100) : 0,
      shopSuggestions: shop.filter(p => p.category === gaps[0].cat).slice(0, 3)
    };
  }

  function generatePackingList({ wardrobe, dest = 'Weekend Trip', days = 4, weather = 'mild', occasion = 'Travel' }) {
    const numTops = Math.min(4, Math.max(2, Math.ceil(days * 0.7)));
    const numBottoms = Math.min(3, Math.max(1, Math.ceil(days / 3)));
    const pick = (cat, n) => wardrobe.filter(i => i.category === cat).sort((a, b) => (weather === 'warm' ? (a.warmth || 2) - (b.warmth || 2) : weather === 'cool' ? (b.warmth || 2) - (a.warmth || 2) : (isNeutralHex(b.colorHex) ? 1 : 0) - (isNeutralHex(a.colorHex) ? 1 : 0))).slice(0, n);
    const tops = pick('Tops', numTops), bottoms = pick('Bottoms', numBottoms);
    const outer = weather === 'warm' ? [] : pick('Outerwear', 1);
    const dresses = occasion === 'Date Night' || occasion === 'Evening / Festive' ? pick('Dresses', 1) : [];
    const shoes = pick('Shoes', days >= 4 ? 2 : 1), acc = pick('Accessories', 1);
    const packed = [...tops, ...bottoms, ...outer, ...dresses, ...shoes, ...acc];
    return { id: 'trip-' + Date.now(), dest, days, weather, occasion, outfitCount: (tops.length * Math.max(1, bottoms.length)) + dresses.length, items: packed.map(i => ({ id: i.id, name: i.name, category: i.category, colorName: i.colorName, image: i.image, packed: false })) };
  }

  async function answerStylistChat({ message, currentLook, wardrobe, quiz, colorSeason, weather, aiSettings = {}, brain = null, stateRef = null }) {
    const msg = (message || '').trim(), low = msg.toLowerCase();

    if (currentLook && currentLook.items && /swap|change|replace|remove|without|no /.test(low)) {
      const updated = { ...currentLook, items: [...currentLook.items] };
      if (/no blazer|no coat|no jacket|remove blazer|remove outerwear/.test(low)) {
        const rem = updated.items.find(i => i.category === 'Outerwear');
        updated.items = updated.items.filter(i => i.category !== 'Outerwear');
        updated.itemIds = updated.items.map(i => i.id);
        if (stateRef && rem && global.ATRICENT_BRAIN) global.ATRICENT_BRAIN.recordSwap(stateRef, rem, null);
        return { reply: 'Removed the outerwear layer for a lighter silhouette — noted your preference!', look: updated };
      }
      const targetCat = /shoe|sneaker|loafer|boot/.test(low) ? 'Shoes' : /top|shirt|tee|knit|sweater/.test(low) ? 'Tops' : /pant|jean|trouser|bottom|skirt/.test(low) ? 'Bottoms' : /blazer|coat|jacket|outer/.test(low) ? 'Outerwear' : /bag|acc/.test(low) ? 'Accessories' : null;
      if (targetCat) {
        const curItem = updated.items.find(i => i.category === targetCat);
        const alt = wardrobe.filter(i => i.category === targetCat && (!curItem || i.id !== curItem.id));
        const pick = /sneaker/.test(low) ? wardrobe.find(i => i.category === 'Shoes' && /sneaker/i.test(i.name))
          : /loafer/.test(low) ? wardrobe.find(i => i.category === 'Shoes' && /loafer/i.test(i.name))
          : /jean/.test(low) ? alt.find(i => /jean/i.test(i.name))
          : /black/.test(low) ? alt.find(i => /black/i.test(i.colorName))
          : /white|ivory/.test(low) ? alt.find(i => /white|ivory/i.test(i.colorName))
          : alt[0];
        if (pick) {
          updated.items = curItem ? updated.items.map(i => i.category === targetCat ? pick : i) : [...updated.items, pick];
          updated.itemIds = updated.items.map(i => i.id);
          updated.totalValue = updated.items.reduce((s, i) => s + (Number(i.price) || 0), 0);
          if (stateRef && global.ATRICENT_BRAIN) global.ATRICENT_BRAIN.recordSwap(stateRef, curItem, pick);
          return { reply: `Swapped in your ${pick.name} (${pick.colorName}) — I've updated your AI Taste weights!`, look: updated };
        }
      }
    }

    // Optional Cloud LLM chat (Gemini / OpenAI / OpenRouter)
    const hasGemini = aiSettings.geminiApiKey && aiSettings.geminiApiKey.trim().length > 10;
    const hasOpenAI = aiSettings.openaiApiKey && aiSettings.openaiApiKey.trim().length > 10;
    if (hasGemini || hasOpenAI) {
      try {
        const closet = wardrobe.slice(0, 45).map(w => `${w.id}: ${w.name} (${w.category}, ${w.colorName}, ${w.fabric || 'Cotton'}, ${w.pattern || 'Solid'})`).join('\n');
        const promptTxt = `You are Atricent, an elite celebrity personal stylist. Profile: ${colorSeason}, weather: ${weather?.tempC || 26}°C ${weather?.label || ''}. Closet:\n${closet}\nRequest: "${msg}"\nReturn JSON ONLY: {"reply":"2-3 sharp stylist sentences explaining Sandwich Rule / proportion / texture","itemIds":["exact ids"]}`;
        let raw = '';
        if (hasGemini) {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(aiSettings.geminiApiKey.trim())}`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: promptTxt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.45 } })
          });
          if (r.ok) { const j = await r.json(); raw = j?.candidates?.[0]?.content?.parts?.[0]?.text || ''; }
        } else if (hasOpenAI) {
          const r = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aiSettings.openaiApiKey.trim()}` },
            body: JSON.stringify({ model: 'gpt-4o-mini', response_format: { type: 'json_object' }, messages: [{ role: 'user', content: promptTxt }] })
          });
          if (r.ok) { const j = await r.json(); raw = j?.choices?.[0]?.message?.content || ''; }
        }
        if (raw) {
          const parsed = JSON.parse(raw.replace(/```json|```/g, '').trim());
          const matched = (parsed.itemIds || []).map(id => wardrobe.find(w => w.id === id)).filter(Boolean);
          if (parsed.reply) {
            return {
              reply: parsed.reply,
              look: matched.length >= 2 ? {
                id: 'llm-' + Date.now(), title: 'Stylist LLM Pick', occasion: 'Custom', weather: weather?.mode || 'mild',
                ...evaluateOutfit(matched, { colorSeason, brain }), totalValue: matched.reduce((s, i) => s + (i.price || 0), 0),
                items: matched, itemIds: matched.map(i => i.id), explanation: parsed.reply
              } : null
            };
          }
        }
      } catch (err) {
        console.warn('LLM chat fallback:', err.message);
      }
    }

    const newLook = generateRankedOutfits({ wardrobe, occasion: 'All', weather: weather?.mode || 'mild', isRain: Boolean(weather?.isRain), quiz, colorSeason, brain, prompt: msg, count: 1 })[0];
    return {
      reply: `Styled a ${newLook.score}% look (${newLook.formulas.slice(0, 2).join(' · ')}): ${newLook.items.map(i => i.name).join(' + ')}. ${newLook.explanation}`,
      look: newLook
    };
  }

  async function fetchLocalWeather(cityName) {
    const city = (cityName || 'Hyderabad').trim();
    const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&format=json`);
    if (!geo.ok) throw new Error('City lookup failed');
    const loc = (await geo.json()).results?.[0];
    if (!loc) throw new Error('City not found');
    const wx = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,weather_code`);
    if (!wx.ok) throw new Error('Weather unavailable');
    const wj = await wx.json();
    const tempC = Math.round(wj.current?.temperature_2m ?? 25);
    const code = wj.current?.weather_code ?? 0;
    const isRain = code >= 51;
    return { city: loc.name, tempC, label: isRain ? 'Rainy' : code >= 3 ? 'Cloudy' : 'Clear', mode: tempC >= 26 ? 'warm' : tempC <= 18 ? 'cool' : 'mild', isRain, updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
  }

  function computeShopMatch(product, wardrobe, quiz) {
    const pairsWith = wardrobe.filter(w => w.category !== product.category && pairColorHarmony(product.colorHex, w.colorHex).score >= 85);
    let score = 74 + Math.min(18, pairsWith.length * 2);
    if (quiz?.aesthetics) score += Math.min(7, (product.styleTags || []).filter(t => quiz.aesthetics.includes(t)).length * 3);
    return { score: Math.min(99, score), pairsWith: pairsWith.slice(0, 5), pairCount: pairsWith.length };
  }

  async function analyzeFitCheck(src, wardrobe, shop) {
    const { colors, avgLum, contrast } = await extractDominantColors(src, 5);
    const h = colors.length >= 2 ? pairColorHarmony(colors[0].hex, colors[1].hex) : { score: 88, type: 'Balanced Neutral' };
    const scores = {
      'Smart Casual': Math.min(98, h.score + 3),
      'Office / Work': Math.min(97, contrast > 40 ? 90 : 84),
      'Weekend Casual': Math.min(96, avgLum > 135 ? 93 : 82),
      'Date Night / Evening': Math.min(97, avgLum < 135 ? 94 : 83)
    };
    const domHex = colors[0]?.hex || '#CFC4B4';
    return {
      colors, harmonyType: h.type, harmonyScore: h.score,
      contrastLabel: contrast > 68 ? 'High editorial contrast' : contrast > 42 ? 'Balanced medium contrast' : 'Soft tonal harmony',
      moodLabel: avgLum > 165 ? 'Airy Daylight / Resort' : avgLum > 110 ? 'Refined Modern Neutral' : 'Sharp Evening / Monochrome',
      scores,
      tips: [
        `Palette centers on ${colors.slice(0, 2).map(c => c.name).join(' & ')} (${h.type}).`,
        contrast > 62 ? 'Apply the Sandwich Rule: echo one dark or light tone in your shoes or bag.' : 'Tonal cohesion feels elevated — add one crisp leather or metal texture.',
        avgLum > 155 ? 'Sunlit palette shines for day; drape a dark structured blazer for evening.' : 'Grounded depth excels after dark; brighten with ivory or cognac accents.'
      ],
      matchedWardrobe: wardrobe.filter(w => ['Accessories', 'Outerwear', 'Shoes'].includes(w.category)).sort((a, b) => pairColorHarmony(domHex, b.colorHex).score - pairColorHarmony(domHex, a.colorHex).score).slice(0, 3),
      matchedShop: shop.sort((a, b) => pairColorHarmony(domHex, b.colorHex).score - pairColorHarmony(domHex, a.colorHex).score).slice(0, 2)
    };
  }

  global.ATRICENT_AI = {
    FASHION_COLORS, COLOR_SEASONS, nearestColorName, colorFamily, pairColorHarmony,
    fileToResizedDataUrl, extractDominantColors, createTransparentCutout,
    evaluateOutfit, generateRankedOutfits, generateOutfit, generateMultipleLooks,
    findPowerPairings, matchInspirationPhoto, buildCapsuleChallenge,
    groupWardrobe, analyzeWardrobeGaps, generatePackingList, answerStylistChat,
    fetchLocalWeather, computeShopMatch, analyzeFitCheck
  };
})(window);
