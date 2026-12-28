// Local-only persistence: localStorage for structured state + IndexedDB for uploaded photos & snapshots
(function (global) {
  const STATE_KEY = 'atricent_state_v2';
  const LEGACY_KEY = 'atricent_state_v1';
  const DB_NAME = 'atricent_media_db';
  const STORE_NAME = 'media';

  function openMediaDB() {
    return new Promise((resolve) => {
      if (!('indexedDB' in window)) { resolve(null); return; }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  }

  async function saveMedia(id, dataUrl) {
    const db = await openMediaDB();
    if (!db) return dataUrl;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(dataUrl, id);
        tx.oncomplete = () => resolve(`idb:${id}`);
        tx.onerror = () => resolve(dataUrl);
      } catch {
        resolve(dataUrl);
      }
    });
  }

  async function loadAllMediaMap() {
    const db = await openMediaDB();
    const map = {};
    if (!db) return map;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).openCursor();
        req.onsuccess = (ev) => {
          const cursor = ev.target.result;
          if (cursor) {
            map[`idb:${cursor.key}`] = cursor.value;
            cursor.continue();
          } else {
            resolve(map);
          }
        };
        req.onerror = () => resolve(map);
      } catch {
        resolve(map);
      }
    });
  }

  async function clearMediaDB() {
    const db = await openMediaDB();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createDefaultState() {
    const D = global.ATRICENT_DATA;
    return {
      currency: 'INR',
      profile: clone(D.DEFAULT_PROFILE),
      wardrobe: clone(D.SEED_WARDROBE).map(i => ({ ...i, isDemo: true, pattern: i.pattern || 'Solid', undertone: i.undertone || 'Neutral', subCategory: i.subCategory || i.category })),
      outfits: clone(D.SEED_OUTFITS),
      creators: clone(D.SEED_CREATORS),
      posts: clone(D.SEED_POSTS),
      lists: clone(D.SEED_LISTS),
      wishlist: ['p-olive-trousers', 'p-black-bag'],
      bag: [],
      orders: [],
      tryonUserPhoto: '',
      promoApplied: '',
      // v2.0 upgrades
      myClothesOnly: false,
      colorSeason: 'Neutral Autumn', // Spring | Summer | Autumn | Winter | Neutral Autumn
      calendar: {}, // { '2026-12-28': { outfitId, title, occasion, itemIds, image, worn } }
      packingTrips: [], // [{ id, dest, days, weather, items: [{id, name, category, image, packed}], outfitCount }]
      chatHistory: [
        { role: 'ai', text: 'Hi! Tell me where you are going or tap a quick prompt below — I will style looks directly from your closet. You can also ask me to swap shoes, make it warmer, or use your own clothes only!' }
      ],
      weather: { city: 'Hyderabad', tempC: 27, label: 'Warm & Clear', mode: 'warm', updatedAt: '' },
      aiSettings: {
        provider: 'auto', // auto | gemini | openai | openrouter
        useNeuralVision: true,
        useClipZeroShot: false, // Lazy opt-in (~85MB cached once in browser)
        geminiApiKey: '',
        openaiApiKey: '',
        openrouterApiKey: ''
      },
      aiBrain: global.ATRICENT_BRAIN ? global.ATRICENT_BRAIN.defaultBrain() : null
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STATE_KEY) || localStorage.getItem(LEGACY_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const def = createDefaultState();
      const demoIds = new Set(global.ATRICENT_DATA.SEED_WARDROBE.map(s => s.id));
      const migratedWardrobe = (Array.isArray(parsed.wardrobe) ? parsed.wardrobe : def.wardrobe).map(i => ({
        ...i,
        isDemo: typeof i.isDemo === 'boolean' ? i.isDemo : demoIds.has(i.id),
        pattern: i.pattern || 'Solid',
        undertone: i.undertone || 'Neutral',
        fit: i.fit || 'Relaxed',
        fabric: i.fabric || (i.category === 'Shoes' ? 'Leather' : 'Cotton'),
        subCategory: i.subCategory || i.category
      }));
      return {
        ...def,
        ...parsed,
        profile: { ...def.profile, ...(parsed.profile || {}), styleQuiz: { ...def.profile.styleQuiz, ...((parsed.profile && parsed.profile.styleQuiz) || {}) } },
        weather: { ...def.weather, ...(parsed.weather || {}) },
        aiSettings: { ...def.aiSettings, ...(parsed.aiSettings || {}) },
        aiBrain: parsed.aiBrain || def.aiBrain,
        wardrobe: migratedWardrobe,
        calendar: parsed.calendar || {},
        packingTrips: Array.isArray(parsed.packingTrips) ? parsed.packingTrips : [],
        chatHistory: Array.isArray(parsed.chatHistory) && parsed.chatHistory.length ? parsed.chatHistory : def.chatHistory
      };
    } catch {
      return createDefaultState();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.warn('localStorage save failed:', err);
      return false;
    }
  }

  async function resetAll() {
    localStorage.removeItem(STATE_KEY);
    localStorage.removeItem(LEGACY_KEY);
    await clearMediaDB();
    return createDefaultState();
  }

  global.ATRICENT_STORAGE = {
    loadState,
    saveState,
    createDefaultState,
    resetAll,
    saveMedia,
    loadAllMediaMap
  };
})(window);
