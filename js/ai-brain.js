// Atricent v3.0 On-Device Self-Learning Personalization Engine ("AI Brain")
// Learns from user Likes, Dislikes/Skips, Wears, Swaps, Saves, and AI Tag Corrections — 100% locally in browser storage.
(function (global) {
  'use strict';

  function defaultBrain() {
    return {
      version: 3,
      signals: { likes: 0, dislikes: 0, wears: 0, swaps: 0, saves: 0, corrections: 0 },
      itemAffinity: {},       // { itemId: number (-10..+20) }
      pairWeights: {},        // { "idA__idB": number (-6..+15) }
      colorWeights: {},       // { colorName: number }
      fabricWeights: {},      // { fabric: number }
      aestheticWeights: {},   // { aesthetic: number }
      occasionFormality: {},  // { occasion: { sum: number, n: number } }
      avoidedPairs: [],       // ["idA__idB", ...]
      tagCorrections: [],     // [{ vec: [r,g,b,aspect], colorName, category, subCategory, fabric, pattern, fit, ts }]
      feedbackLog: []         // [{ text, type, ts }]
    };
  }

  function ensureBrain(state) {
    if (!state.aiBrain || typeof state.aiBrain !== 'object') {
      state.aiBrain = defaultBrain();
    }
    const def = defaultBrain();
    state.aiBrain = {
      ...def,
      ...state.aiBrain,
      signals: { ...def.signals, ...(state.aiBrain.signals || {}) }
    };
    return state.aiBrain;
  }

  function pairKey(a, b) {
    return a < b ? `${a}__${b}` : `${b}__${a}`;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function pushLog(brain, text, type) {
    brain.feedbackLog.unshift({ text, type, ts: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
    if (brain.feedbackLog.length > 24) brain.feedbackLog.length = 24;
  }

  function recordOutfitFeedback(state, items, action, occasion = 'Everyday') {
    const brain = ensureBrain(state);
    const list = (items || []).filter(Boolean);
    if (!list.length) return brain;

    const deltaMap = {
      like: { item: 2.0, pair: 2.2, color: 1.4, signal: 'likes', verb: 'Loved' },
      save: { item: 1.5, pair: 1.8, color: 1.0, signal: 'saves', verb: 'Saved' },
      wear: { item: 2.5, pair: 2.5, color: 1.2, signal: 'wears', verb: 'Wore' },
      dislike: { item: -1.8, pair: -2.4, color: -0.7, signal: 'dislikes', verb: 'Skipped' }
    };
    const cfg = deltaMap[action];
    if (!cfg) return brain;

    brain.signals[cfg.signal] = (brain.signals[cfg.signal] || 0) + 1;

    const avgForm = list.reduce((s, i) => s + (Number(i.formality) || 2.5), 0) / list.length;
    if (action === 'like' || action === 'wear' || action === 'save') {
      const prev = brain.occasionFormality[occasion] || { sum: 0, n: 0 };
      brain.occasionFormality[occasion] = { sum: prev.sum + avgForm, n: prev.n + 1 };
    }

    for (const it of list) {
      brain.itemAffinity[it.id] = clamp((brain.itemAffinity[it.id] || 0) + cfg.item, -10, 22);
      if (it.colorName) {
        brain.colorWeights[it.colorName] = clamp((brain.colorWeights[it.colorName] || 0) + cfg.color, -8, 16);
      }
      if (it.fabric) {
        brain.fabricWeights[it.fabric] = clamp((brain.fabricWeights[it.fabric] || 0) + (cfg.color * 0.7), -6, 12);
      }
      (it.styleTags || []).forEach(t => {
        brain.aestheticWeights[t] = clamp((brain.aestheticWeights[t] || 0) + (cfg.color * 0.6), -6, 14);
      });
    }

    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const pk = pairKey(list[i].id, list[j].id);
        brain.pairWeights[pk] = clamp((brain.pairWeights[pk] || 0) + cfg.pair, -8, 16);
        if (action === 'dislike' && brain.pairWeights[pk] <= -2.2 && !brain.avoidedPairs.includes(pk)) {
          brain.avoidedPairs.push(pk);
          if (brain.avoidedPairs.length > 40) brain.avoidedPairs.shift();
        } else if ((action === 'like' || action === 'wear') && brain.avoidedPairs.includes(pk)) {
          brain.avoidedPairs = brain.avoidedPairs.filter(x => x !== pk);
        }
      }
    }

    pushLog(brain, `${cfg.verb} ${list.slice(0, 2).map(x => x.name).join(' + ')} (${occasion})`, action);
    return brain;
  }

  function recordSwap(state, removedItem, addedItem) {
    const brain = ensureBrain(state);
    brain.signals.swaps = (brain.signals.swaps || 0) + 1;
    if (removedItem) {
      brain.itemAffinity[removedItem.id] = clamp((brain.itemAffinity[removedItem.id] || 0) - 0.6, -10, 22);
    }
    if (addedItem) {
      brain.itemAffinity[addedItem.id] = clamp((brain.itemAffinity[addedItem.id] || 0) + 1.4, -10, 22);
      if (addedItem.colorName) {
        brain.colorWeights[addedItem.colorName] = clamp((brain.colorWeights[addedItem.colorName] || 0) + 0.8, -8, 16);
      }
    }
    pushLog(brain, `Swapped ${removedItem?.name || 'piece'} → ${addedItem?.name || 'piece'}`, 'swap');
    return brain;
  }

  // Lightweight k-NN vision correction memory so AI improves every time you correct a tag
  function hexToNormRgb(hex) {
    const c = (hex || '#888888').replace('#', '');
    const n = parseInt(c.length === 3 ? c.split('').map(x => x + x).join('') : c, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function recordTagCorrection(state, item, aspect = 1) {
    const brain = ensureBrain(state);
    brain.signals.corrections = (brain.signals.corrections || 0) + 1;
    const rgb = hexToNormRgb(item.colorHex);
    brain.tagCorrections.unshift({
      vec: [...rgb, Math.min(2, aspect)],
      colorName: item.colorName,
      category: item.category,
      subCategory: item.subCategory || item.category,
      fabric: item.fabric || '',
      pattern: item.pattern || 'Solid',
      fit: item.fit || 'Relaxed',
      brand: item.brand || 'Personal',
      ts: Date.now()
    });
    if (brain.tagCorrections.length > 80) brain.tagCorrections.length = 80;
    pushLog(brain, `Learned tag: ${item.colorName} ${item.subCategory || item.category}`, 'correction');
    return brain;
  }

  function predictFromCorrections(brain, colorHex, aspect = 1) {
    if (!brain || !brain.tagCorrections || !brain.tagCorrections.length) return null;
    const q = [...hexToNormRgb(colorHex), Math.min(2, aspect)];
    let best = null, bestDist = Infinity;
    for (const c of brain.tagCorrections) {
      if (!c.vec || c.vec.length < 4) continue;
      const d = Math.hypot(
        (q[0] - c.vec[0]) * 1.4,
        (q[1] - c.vec[1]) * 1.4,
        (q[2] - c.vec[2]) * 1.4,
        (q[3] - c.vec[3]) * 0.9
      );
      if (d < bestDist) { bestDist = d; best = c; }
    }
    return best && bestDist < 0.34 ? { ...best, distance: bestDist } : null;
  }

  function scoreOutfitAffinity(brain, items, occasion = 'Everyday') {
    if (!brain || !items || !items.length) return 0;
    let total = 0;
    for (const it of items) {
      total += (brain.itemAffinity[it.id] || 0) * 0.9;
      total += (brain.colorWeights[it.colorName] || 0) * 0.65;
      if (it.fabric) total += (brain.fabricWeights[it.fabric] || 0) * 0.45;
      (it.styleTags || []).forEach(t => { total += (brain.aestheticWeights[t] || 0) * 0.4; });
    }
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const pk = pairKey(items[i].id, items[j].id);
        total += (brain.pairWeights[pk] || 0) * 1.1;
        if (brain.avoidedPairs.includes(pk)) total -= 14;
      }
    }
    const of = brain.occasionFormality[occasion];
    if (of && of.n >= 2) {
      const targetForm = of.sum / of.n;
      const avgForm = items.reduce((s, i) => s + (Number(i.formality) || 2.5), 0) / items.length;
      total += Math.max(-4, 3.5 - Math.abs(targetForm - avgForm) * 2.2);
    }
    return clamp(total, -20, 20);
  }

  function cosineSimilarity(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || !a.length) return 0;
    let dot = 0, ma = 0, mb = 0;
    for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; ma += a[i] * a[i]; mb += b[i] * b[i]; }
    return ma && mb ? dot / (Math.sqrt(ma) * Math.sqrt(mb)) : 0;
  }

  function getTotalSignals(brain) {
    if (!brain || !brain.signals) return 0;
    const s = brain.signals;
    return (s.likes || 0) + (s.dislikes || 0) + (s.wears || 0) + (s.swaps || 0) + (s.saves || 0) + (s.corrections || 0);
  }

  function summarizeBrain(brain, wardrobe) {
    const b = brain || defaultBrain();
    const total = getTotalSignals(b);
    const level = total >= 25 ? 'Expert Twin' : total >= 12 ? 'Personalized' : total >= 4 ? 'Learning Fast' : 'Starter Stylist';
    const topColors = Object.entries(b.colorWeights || {}).sort((x, y) => y[1] - x[1]).filter(([, v]) => v > 0).slice(0, 4);
    const topAesthetics = Object.entries(b.aestheticWeights || {}).sort((x, y) => y[1] - x[1]).filter(([, v]) => v > 0).slice(0, 3);
    const topPairs = Object.entries(b.pairWeights || {})
      .sort((x, y) => y[1] - x[1])
      .filter(([, v]) => v > 0)
      .slice(0, 4)
      .map(([pk, v]) => {
        const [a, c] = pk.split('__');
        const ia = wardrobe.find(w => w.id === a);
        const ic = wardrobe.find(w => w.id === c);
        return ia && ic ? { label: `${ia.name} + ${ic.name}`, score: Math.round(v * 10) / 10 } : null;
      })
      .filter(Boolean);
    return {
      total, level, signals: b.signals, topColors, topAesthetics, topPairs,
      avoidedCount: (b.avoidedPairs || []).length,
      correctionsCount: (b.tagCorrections || []).length,
      log: b.feedbackLog || []
    };
  }

  global.ATRICENT_BRAIN = {
    defaultBrain,
    ensureBrain,
    pairKey,
    recordOutfitFeedback,
    recordSwap,
    recordTagCorrection,
    predictFromCorrections,
    scoreOutfitAffinity,
    cosineSimilarity,
    getTotalSignals,
    summarizeBrain
  };
})(window);
