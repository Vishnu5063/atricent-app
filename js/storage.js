// Local-only persistence: localStorage for structured state + IndexedDB for uploaded photos & snapshots
(function (global) {
  const STATE_KEY = 'atricent_state_v1';
  const DB_NAME = 'atricent_media_db';
  const STORE_NAME = 'media';

  function openMediaDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        resolve(null);
        return;
      }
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

  async function loadMedia(ref) {
    if (!ref || !ref.startsWith('idb:')) return ref;
    const key = ref.slice(4);
    const db = await openMediaDB();
    if (!db) return '';
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result || '');
        req.onerror = () => resolve('');
      } catch {
        resolve('');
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
        const store = tx.objectStore(STORE_NAME);
        const req = store.openCursor();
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
      currency: 'USD',
      profile: clone(D.DEFAULT_PROFILE),
      wardrobe: clone(D.SEED_WARDROBE),
      outfits: clone(D.SEED_OUTFITS),
      creators: clone(D.SEED_CREATORS),
      posts: clone(D.SEED_POSTS),
      lists: clone(D.SEED_LISTS),
      wishlist: ['p-olive-trousers', 'p-black-bag'],
      bag: [],
      orders: [],
      tryonUserPhoto: '',
      promoApplied: ''
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const def = createDefaultState();
      return {
        ...def,
        ...parsed,
        profile: { ...def.profile, ...(parsed.profile || {}), styleQuiz: { ...def.profile.styleQuiz, ...((parsed.profile && parsed.profile.styleQuiz) || {}) } }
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
    await clearMediaDB();
    return createDefaultState();
  }

  global.ATRICENT_STORAGE = {
    loadState,
    saveState,
    createDefaultState,
    resetAll,
    saveMedia,
    loadMedia,
    loadAllMediaMap
  };
})(window);
