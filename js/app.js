/* Atricent — Local-Only AI Stylist & Digital Wardrobe SPA */
(function () {
  'use strict';

  const D = window.ATRICENT_DATA;
  const S = window.ATRICENT_STORAGE;
  const AI = window.ATRICENT_AI;

  const USD_TO_INR = 84;
  const CANVAS_BACKDROPS = [
    { id: 'linen', label: 'Warm Linen', css: 'linear-gradient(160deg, #f3f0ea 0%, #e7e1d7 100%)', hexA: '#f3f0ea', hexB: '#e7e1d7' },
    { id: 'teal', label: 'Mist Teal', css: 'linear-gradient(160deg, #e7f4f5 0%, #d1e8ea 100%)', hexA: '#e7f4f5', hexB: '#d1e8ea' },
    { id: 'stone', label: 'Studio Stone', css: 'linear-gradient(160deg, #f0f1f3 0%, #dfe3e7 100%)', hexA: '#f0f1f3', hexB: '#dfe3e7' },
    { id: 'sand', label: 'Desert Sand', css: 'linear-gradient(160deg, #f5eee7 0%, #e5d8c8 100%)', hexA: '#f5eee7', hexB: '#e5d8c8' },
    { id: 'dark', label: 'Charcoal', css: 'linear-gradient(160deg, #2b3136 0%, #171b1e 100%)', hexA: '#2b3136', hexB: '#171b1e' }
  ];

  let state = S.loadState();
  let mediaMap = {};

  // Transient UI state
  const ui = {
    route: 'feed',
    search: '',
    feedMode: 'social', // social | products
    feedFilter: 'explore', // explore | following | trending
    shopCategory: 'All',
    shopBrand: 'All',
    shopPrice: 'all', // all | u75 | u150 | u250 | p250
    shopSort: 'match', // match | low | high | rating
    wardrobeCategory: 'All',
    wardrobeSeason: 'All',
    wardrobeSort: 'newest', // newest | value-hi | value-lo | wears | cpw
    outfitsMode: 'ai', // ai | canvas | fitcheck | saved
    outfitsOccasion: 'All',
    aiWeather: 'mild',
    aiLocked: {},
    aiPrompt: '',
    aiResult: null,
    canvasBackdrop: 'linen',
    canvasItems: [], // { uid, refId, source, name, src, x, y, w, angle, z }
    canvasSelectedUid: null,
    canvasPickerSource: 'wardrobe',
    fitCheckPhoto: '',
    fitCheckResult: null,
    tryonModel: 'classic', // classic | tailored | relaxed | user
    tryonLayers: [], // { uid, refId, name, category, src, x, y, scale, angle, opacity, blend, flip, z }
    tryonSelectedUid: null,
    tryonPickerSource: 'wardrobe',
    tryonCompare: false,
    tryonSplit: 50,
    profileTab: 'posts', // posts | outfits | lists | orders
    activeListId: null,
    quizStep: 0,
    quizDraft: null
  };

  // ==================== HELPERS ====================
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtPrice(usd) {
    const val = Number(usd) || 0;
    if (state.currency === 'INR') {
      return '₹' + Math.round(val * USD_TO_INR).toLocaleString('en-IN');
    }
    return '$' + Math.round(val).toLocaleString('en-US');
  }

  function imgSrc(ref) {
    if (!ref) return '';
    if (ref.startsWith('idb:')) return mediaMap[ref] || '';
    if (window.ATRICENT_ASSETS && window.ATRICENT_ASSETS[ref]) return window.ATRICENT_ASSETS[ref];
    return ref;
  }

  function persist() {
    S.saveState(state);
    updateShellCounters();
  }

  function toast(msg) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s';
      setTimeout(() => el.remove(), 220);
    }, 2400);
  }

  function getCreator(id) {
    if (id === 'self') {
      return {
        id: 'self',
        name: state.profile.name,
        handle: state.profile.handle,
        initials: state.profile.initials,
        color: state.profile.color,
        followers: state.profile.followers,
        following: false
      };
    }
    return state.creators.find(c => c.id === id) || {
      id, name: 'Creator', handle: '@creator', initials: 'AC', color: '#63C4CA', followers: 0, following: false
    };
  }

  function findAnyGarment(id) {
    return state.wardrobe.find(w => w.id === id) || D.SEED_SHOP.find(p => p.id === id) || null;
  }

  function updateShellCounters() {
    const wc = document.getElementById('side-wardrobe-count');
    if (wc) wc.textContent = state.wardrobe.length;

    const bagCount = state.bag.reduce((s, b) => s + b.qty, 0);
    const badge = document.getElementById('bag-badge');
    if (badge) {
      badge.textContent = bagCount;
      badge.hidden = bagCount === 0;
    }

    const curBtn = document.getElementById('currency-toggle');
    if (curBtn) curBtn.textContent = state.currency === 'INR' ? 'INR ₹' : 'USD $';
  }

  function updateNavHighlight() {
    document.querySelectorAll('[data-nav]').forEach(el => {
      const target = el.dataset.nav;
      const isMatch = target === ui.route || (el.classList.contains('bnav-item') && target === 'feed' && ui.route === 'shop');
      el.classList.toggle('is-active', isMatch);
    });
  }

  function navigate(route) {
    ui.route = route;
    ui.activeListId = null;
    if (location.hash !== '#' + route) {
      history.replaceState(null, '', '#' + route);
    }
    updateNavHighlight();
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function ICONS(name) {
    const map = {
      heart: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-7-4.4-9-9.1C1.4 7.7 3.8 4.5 7.4 4.5c2 0 3.5 1 4.6 2.5 1.1-1.5 2.6-2.5 4.6-2.5 3.6 0 6 3.2 4.4 6.9-2 4.7-9 9.1-9 9.1z"/></svg>',
      comment: '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.5 8.5 0 01-12.6 7.4L3 20.5l1.6-4.8A8.5 8.5 0 1121 11.5z"/></svg>',
      bookmark: '<svg viewBox="0 0 24 24"><path d="M6 4.5h12v16l-6-4-6 4v-16z"/></svg>',
      sparkle: '<svg viewBox="0 0 24 24"><path d="M12 3l1.9 5.3L19 10.2l-5.1 1.9L12 17.5l-1.9-5.4L5 10.2l5.1-1.9L12 3z"/></svg>',
      upload: '<svg viewBox="0 0 24 24"><path d="M12 16V4m0 0l-4.5 4.5M12 4l4.5 4.5M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"/></svg>',
      plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
      close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
      lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></svg>',
      unlock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 017.8-1"/></svg>',
      tryon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="3"/><path d="M7.5 21v-5.5L5.5 14l2-4.5h9l2 4.5-2 1.5V21"/></svg>',
      trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
      share: '<svg viewBox="0 0 24 24"><path d="M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7M12 3v13M8 7l4-4 4 4"/></svg>',
      check: '<svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>',
      download: '<svg viewBox="0 0 24 24"><path d="M12 4v12m0 0l-4.5-4.5M12 16l4.5-4.5M4 19h16"/></svg>',
      camera: '<svg viewBox="0 0 24 24"><path d="M4 8a2 2 0 012-2h2l1.5-2h5L16 6h2a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2V8z"/><circle cx="12" cy="13" r="3.5"/></svg>',
      bag: '<svg viewBox="0 0 24 24"><path d="M6 7h12l1.2 12.2a1.5 1.5 0 01-1.5 1.6H6.3a1.5 1.5 0 01-1.5-1.6L6 7z"/><path d="M9 7a3 3 0 016 0"/></svg>'
    };
    return map[name] || '';
  }

  function studioSilhouetteSVG(kind) {
    const dims = {
      classic: { sh: 44, waist: 27, hip: 39, legW: 15 },
      tailored: { sh: 48, waist: 33, hip: 37, legW: 16 },
      relaxed: { sh: 42, waist: 31, hip: 41, legW: 16 }
    }[kind] || { sh: 44, waist: 27, hip: 39, legW: 15 };

    const cx = 150;
    return `
      <svg class="tryon-silhouette" viewBox="0 0 300 500" aria-label="Studio try-on figure">
        <defs>
          <linearGradient id="figGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#dfe4e7"/>
            <stop offset="100%" stop-color="#cfd6da"/>
          </linearGradient>
        </defs>
        <!-- Head & Neck -->
        <circle cx="${cx}" cy="46" r="24" fill="url(#figGrad)" />
        <rect x="${cx - 9}" y="68" width="18" height="22" rx="8" fill="#d8dee2" />
        <!-- Shoulders & Torso -->
        <path d="M ${cx - dims.sh - 12} 96
                 Q ${cx} 84 ${cx + dims.sh + 12} 96
                 L ${cx + dims.sh + 19} 165
                 Q ${cx + dims.sh + 20} 232 ${cx + dims.sh + 8} 236
                 Q ${cx + dims.sh - 4} 235 ${cx + dims.sh - 2} 210
                 L ${cx + dims.sh - 6} 135
                 L ${cx + dims.waist} 198
                 Q ${cx + dims.hip + 6} 230 ${cx + dims.hip} 254
                 L ${cx + dims.legW + 17} 454
                 Q ${cx + dims.legW + 18} 472 ${cx + 22} 474
                 Q ${cx + 6} 472 ${cx + 8} 454
                 L ${cx + 4} 266
                 L ${cx - 4} 266
                 L ${cx - 8} 454
                 Q ${cx - 6} 472 ${cx - 22} 474
                 Q ${cx - dims.legW - 18} 472 ${cx - dims.legW - 17} 454
                 L ${cx - dims.hip} 254
                 Q ${cx - dims.hip - 6} 230 ${cx - dims.waist} 198
                 L ${cx - dims.sh + 6} 135
                 L ${cx - dims.sh + 2} 210
                 Q ${cx - dims.sh + 4} 235 ${cx - dims.sh - 8} 236
                 Q ${cx - dims.sh - 20} 232 ${cx - dims.sh - 19} 165 Z"
              fill="url(#figGrad)" />
        <!-- Subtle alignment guides -->
        <line x1="90" y1="92" x2="210" y2="92" stroke="#c3cbd0" stroke-dasharray="3 4" stroke-width="1"/>
        <line x1="98" y1="202" x2="202" y2="202" stroke="#c3cbd0" stroke-dasharray="3 4" stroke-width="1"/>
        <ellipse cx="${cx}" cy="480" rx="58" ry="8" fill="rgba(20,24,26,0.08)" />
      </svg>`;
  }

  // ==================== MODAL / DRAWER HELPERS ====================
  function openModal({ title, bodyHtml, footHtml = '', large = false, onMount = null }) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="modal-backdrop" id="active-modal-backdrop">
        <div class="modal-card ${large ? 'modal-lg' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
          <div class="modal-head">
            <h3>${esc(title)}</h3>
            <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Close modal">${ICONS('close')}</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
          ${footHtml ? `<div class="modal-foot">${footHtml}</div>` : ''}
        </div>
      </div>
    `;
    const close = () => { root.innerHTML = ''; };
    root.querySelector('#modal-close-btn').addEventListener('click', close);
    root.querySelector('#active-modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'active-modal-backdrop') close();
    });
    if (onMount) onMount(root, close);
    return close;
  }

  function closeModal() {
    document.getElementById('modal-root').innerHTML = '';
  }

  function openDrawer({ title, bodyHtml, footHtml = '', onMount = null }) {
    const root = document.getElementById('drawer-root');
    root.innerHTML = `
      <div class="drawer-backdrop" id="active-drawer-backdrop">
        <div class="drawer-panel" role="dialog" aria-modal="true" aria-label="${esc(title)}">
          <div class="modal-head">
            <h3>${esc(title)}</h3>
            <button type="button" class="icon-btn" id="drawer-close-btn" aria-label="Close drawer">${ICONS('close')}</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
          ${footHtml ? `<div class="modal-foot">${footHtml}</div>` : ''}
        </div>
      </div>
    `;
    const close = () => { root.innerHTML = ''; };
    root.querySelector('#drawer-close-btn').addEventListener('click', close);
    root.querySelector('#active-drawer-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'active-drawer-backdrop') close();
    });
    if (onMount) onMount(root, close);
    return close;
  }

  // ==================== SHARED CARD TEMPLATES ====================
  function renderProductCard(product, compact = false) {
    const match = AI.computeShopMatch(product, state.wardrobe, state.profile.styleQuiz);
    const wished = state.wishlist.includes(product.id);
    return `
      <article class="item-card" data-open-product="${esc(product.id)}">
        <div class="item-thumb">
          <img src="${esc(imgSrc(product.image))}" alt="${esc(product.name)}" />
          <div class="thumb-top-left">
            <span class="match-pill">${match.score}% Match</span>
          </div>
          <button type="button" class="thumb-top-right ${wished ? 'is-liked' : ''}" data-toggle-wish="${esc(product.id)}" aria-label="Save to wishlist">
            ${ICONS('heart')}
          </button>
          <span class="thumb-price-pill">${fmtPrice(product.price)}</span>
        </div>
        <div class="item-info">
          <div class="item-brand">${esc(product.brand)}</div>
          <div class="item-name">${esc(product.name)}</div>
          <div class="item-meta-row">
            <span><span class="color-dot" style="background:${esc(product.colorHex)}"></span>${esc(product.colorName)}</span>
            <span>${match.pairCount} pairings</span>
          </div>
          ${compact ? '' : `
            <div class="item-card-actions">
              <button type="button" class="btn btn-soft btn-xs" data-tryon-id="${esc(product.id)}">Try On</button>
              <button type="button" class="btn btn-dark btn-xs" data-add-bag="${esc(product.id)}">Add to Bag</button>
            </div>
          `}
        </div>
      </article>
    `;
  }

  function renderPostCard(post) {
    const creator = getCreator(post.creatorId);
    const isSelf = post.creatorId === 'self';
    return `
      <article class="post-card">
        <div class="post-head">
          <div class="creator-row">
            <div class="avatar" style="background:${esc(creator.color)}">${esc(creator.initials)}</div>
            <div class="creator-meta">
              <div class="creator-name">${esc(creator.name)}</div>
              <div class="creator-handle">${esc(creator.handle)} · ${esc(post.timeAgo)}</div>
            </div>
          </div>
          ${isSelf ? `<span class="tag-pill tag-teal">You</span>` : `
            <button type="button" class="btn btn-xs ${creator.following ? 'btn-outline' : 'btn-dark'}" data-toggle-follow="${esc(creator.id)}">
              ${creator.following ? 'Following' : 'Follow'}
            </button>
          `}
        </div>
        <div class="post-media" data-open-post="${esc(post.id)}">
          <img src="${esc(imgSrc(post.image))}" alt="${esc(post.caption)}" loading="lazy" />
          ${post.occasion ? `<span class="media-badge">${esc(post.occasion)}</span>` : ''}
          ${post.linkedItemIds && post.linkedItemIds.length ? `
            <button type="button" class="media-tryon-btn" data-tryon-outfit-ids="${esc(post.linkedItemIds.join(','))}">
              ${ICONS('tryon')} Try Look
            </button>
          ` : ''}
        </div>
        <div class="post-body">
          <div class="post-actions">
            <div class="action-group">
              <button type="button" class="act-btn ${post.liked ? 'is-liked' : ''}" data-like-post="${esc(post.id)}" aria-label="Like post">
                ${ICONS('heart')} <span class="tabular">${post.likes}</span>
              </button>
              <button type="button" class="act-btn" data-open-post="${esc(post.id)}" aria-label="Comments">
                ${ICONS('comment')} <span class="tabular">${post.comments.length}</span>
              </button>
            </div>
            <div class="action-group">
              <button type="button" class="act-btn ${post.saved ? 'is-saved' : ''}" data-save-to-list-type="post" data-save-to-list-id="${esc(post.id)}" aria-label="Save to inspiration board">
                ${ICONS('bookmark')}
              </button>
            </div>
          </div>
          <p class="post-caption">${esc(post.caption)}</p>
          <div class="post-tags">
            ${(post.tags || []).slice(0, 3).map(t => `<span class="tag-pill">#${esc(t)}</span>`).join('')}
          </div>
        </div>
      </article>
    `;
  }

  // ==================== VIEW RENDERERS ====================
  function render() {
    updateNavHighlight();
    updateShellCounters();
    const root = document.getElementById('view-root');
    if (ui.route === 'feed') root.innerHTML = renderFeedView();
    else if (ui.route === 'shop') root.innerHTML = renderShopView();
    else if (ui.route === 'wardrobe') root.innerHTML = renderWardrobeView();
    else if (ui.route === 'outfits') root.innerHTML = renderOutfitsView();
    else if (ui.route === 'tryon') root.innerHTML = renderTryOnView();
    else if (ui.route === 'profile') root.innerHTML = renderProfileView();
    bindViewEvents();
  }

  // ---- 1. FEED ----
  function renderFeedView() {
    const q = ui.search.trim().toLowerCase();
    const quizDone = state.profile.styleQuiz.completed;

    let socialPosts = [...state.posts];
    if (ui.feedFilter === 'following') {
      const followIds = new Set(state.creators.filter(c => c.following).map(c => c.id));
      followIds.add('self');
      socialPosts = socialPosts.filter(p => followIds.has(p.creatorId));
    } else if (ui.feedFilter === 'trending') {
      socialPosts.sort((a, b) => b.likes - a.likes);
    }
    if (q) {
      socialPosts = socialPosts.filter(p => {
        const cr = getCreator(p.creatorId);
        return `${p.caption} ${p.occasion} ${(p.tags || []).join(' ')} ${cr.name} ${cr.handle}`.toLowerCase().includes(q);
      });
    }

    const products = filterShopProducts();

    return `
      <section class="view-header">
        <div>
          <h1 class="view-title">Hello, ${esc(state.profile.name.split(' ')[0])}</h1>
          <p class="view-subtitle">Community inspiration and personalized AI fashion picks.</p>
        </div>
        <div class="header-actions">
          <div class="seg-tabs" role="tablist">
            <button type="button" class="seg-tab ${ui.feedMode === 'social' ? 'is-active' : ''}" data-feed-mode="social" id="tab-feed-social">Social</button>
            <button type="button" class="seg-tab ${ui.feedMode === 'products' ? 'is-active' : ''}" data-feed-mode="products" id="tab-feed-products">Products</button>
          </div>
          <button type="button" class="btn btn-dark btn-sm" id="new-post-btn">+ Share Look</button>
        </div>
      </section>

      ${window.ATRICENT_V2 ? window.ATRICENT_V2.renderDailyHeroCard(v2Ctx()) : ''}

      ${!quizDone ? `
        <div class="quiz-banner">
          <div class="quiz-banner-copy">
            <h2>Unlock your personalized AI Stylist profile</h2>
            <p>Take the 30-second Style Quiz so outfit ideas and wardrobe match scores reflect your aesthetic.</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-open-quiz="1">Start Style Quiz →</button>
        </div>
      ` : ''}

      ${ui.feedMode === 'social' ? `
        <div class="toolbar-row">
          <div class="pill-strip">
            <button type="button" class="chip ${ui.feedFilter === 'explore' ? 'is-active' : ''}" data-feed-filter="explore">Explore</button>
            <button type="button" class="chip ${ui.feedFilter === 'following' ? 'is-active' : ''}" data-feed-filter="following">Following</button>
            <button type="button" class="chip ${ui.feedFilter === 'trending' ? 'is-active' : ''}" data-feed-filter="trending">Trending</button>
          </div>
          <span class="tag-pill tag-teal">${socialPosts.length} looks</span>
        </div>
        ${socialPosts.length ? `<div class="feed-grid">${socialPosts.map(renderPostCard).join('')}</div>` : `
          <div class="empty-state">
            <h4>No looks match right now</h4>
            <p>Follow creators or clear your search to discover more outfits.</p>
            <button type="button" class="btn btn-outline btn-sm" data-feed-filter="explore">Show Explore</button>
          </div>
        `}
      ` : `
        ${renderShopFiltersBar()}
        <div class="item-grid">${products.map(p => renderProductCard(p)).join('')}</div>
      `}
    `;
  }

  // ---- 2. SHOP ----
  function filterShopProducts() {
    const q = ui.search.trim().toLowerCase();
    let list = D.SEED_SHOP.filter(p => {
      if (ui.shopCategory !== 'All' && p.category !== ui.shopCategory) return false;
      if (ui.shopBrand !== 'All' && p.brand !== ui.shopBrand) return false;
      if (ui.shopPrice === 'u75' && p.price > 75) return false;
      if (ui.shopPrice === 'u150' && p.price > 150) return false;
      if (ui.shopPrice === 'u250' && p.price > 250) return false;
      if (ui.shopPrice === 'p250' && p.price <= 250) return false;
      if (q && !`${p.name} ${p.brand} ${p.category} ${p.colorName} ${p.description}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (ui.shopSort === 'match') {
      list.sort((a, b) => AI.computeShopMatch(b, state.wardrobe, state.profile.styleQuiz).score - AI.computeShopMatch(a, state.wardrobe, state.profile.styleQuiz).score);
    } else if (ui.shopSort === 'low') {
      list.sort((a, b) => a.price - b.price);
    } else if (ui.shopSort === 'high') {
      list.sort((a, b) => b.price - a.price);
    } else if (ui.shopSort === 'rating') {
      list.sort((a, b) => b.rating - a.rating);
    }
    return list;
  }

  function renderShopFiltersBar() {
    const brands = ['All', ...new Set(D.SEED_SHOP.map(p => p.brand))];
    return `
      <div class="toolbar-row">
        <div class="pill-strip">
          ${D.CATEGORIES.map(cat => `<button type="button" class="chip ${ui.shopCategory === cat ? 'is-active' : ''}" data-shop-cat="${esc(cat)}">${esc(cat)}</button>`).join('')}
        </div>
        <div class="header-actions">
          <select class="filter-select" id="shop-brand-sel" aria-label="Filter by brand">
            ${brands.map(b => `<option value="${esc(b)}" ${ui.shopBrand === b ? 'selected' : ''}>${b === 'All' ? 'All Brands' : esc(b)}</option>`).join('')}
          </select>
          <select class="filter-select" id="shop-price-sel" aria-label="Filter by price">
            <option value="all" ${ui.shopPrice === 'all' ? 'selected' : ''}>Any Price</option>
            <option value="u75" ${ui.shopPrice === 'u75' ? 'selected' : ''}>Under ${fmtPrice(75)}</option>
            <option value="u150" ${ui.shopPrice === 'u150' ? 'selected' : ''}>Under ${fmtPrice(150)}</option>
            <option value="u250" ${ui.shopPrice === 'u250' ? 'selected' : ''}>Under ${fmtPrice(250)}</option>
            <option value="p250" ${ui.shopPrice === 'p250' ? 'selected' : ''}>Over ${fmtPrice(250)}</option>
          </select>
          <select class="filter-select" id="shop-sort-sel" aria-label="Sort products">
            <option value="match" ${ui.shopSort === 'match' ? 'selected' : ''}>AI Match</option>
            <option value="low" ${ui.shopSort === 'low' ? 'selected' : ''}>Price: Low–High</option>
            <option value="high" ${ui.shopSort === 'high' ? 'selected' : ''}>Price: High–Low</option>
            <option value="rating" ${ui.shopSort === 'rating' ? 'selected' : ''}>Top Rated</option>
          </select>
        </div>
      </div>
    `;
  }

  function renderShopView() {
    const products = filterShopProducts();
    return `
      <section class="view-header">
        <div>
          <h1 class="view-title">Personalized Shop</h1>
          <p class="view-subtitle">Curated pieces scored live against your Digital Wardrobe. Demo checkout adds purchases straight to your closet.</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="shop-open-bag-btn">
          ${ICONS('bag')} Bag (${state.bag.reduce((s, b) => s + b.qty, 0)})
        </button>
      </section>
      ${renderShopFiltersBar()}
      ${products.length ? `<div class="item-grid">${products.map(p => renderProductCard(p)).join('')}</div>` : `
        <div class="empty-state">
          <h4>No items match those filters</h4>
          <p>Try resetting brand or price filters to see more curated picks.</p>
          <button type="button" class="btn btn-outline btn-sm" id="reset-shop-filters">Reset Filters</button>
        </div>
      `}
    `;
  }

  // ---- 3. WARDROBE ----
  function renderWardrobeCardHtml(item) {
    const cpw = item.price / Math.max(1, item.wears || 0);
    return `
      <article class="item-card" data-open-item="${esc(item.id)}">
        <div class="item-thumb">
          <img src="${esc(imgSrc(item.image))}" alt="${esc(item.name)}" />
          ${!item.isDemo ? `<div class="thumb-top-left"><span class="match-pill" style="background:rgba(27,121,129,0.92)">Mine</span></div>` : ''}
          <button type="button" class="thumb-top-right ${item.favorite ? 'is-liked' : ''}" data-toggle-fav="${esc(item.id)}" aria-label="Favorite item">
            ${ICONS('heart')}
          </button>
          <span class="thumb-price-pill">${fmtPrice(item.price)}</span>
        </div>
        <div class="item-info">
          <div class="item-brand">${esc(item.brand)} · ${esc(item.subCategory || item.category)}</div>
          <div class="item-name">${esc(item.name)}</div>
          <div class="item-meta-row">
            <span><span class="color-dot" style="background:${esc(item.colorHex)}"></span>${esc(item.colorName)}</span>
            <span class="tabular">${item.wears || 0}w · ${fmtPrice(cpw)}/w</span>
          </div>
        </div>
      </article>
    `;
  }

  function renderWardrobeView() {
    const V2 = window.ATRICENT_V2;
    const baseList = V2 ? V2.activeWardrobe(state) : state.wardrobe;
    const hasDemo = state.wardrobe.some(i => i.isDemo);
    const totalVal = baseList.reduce((s, i) => s + (Number(i.price) || 0), 0);
    const totalWears = baseList.reduce((s, i) => s + (Number(i.wears) || 0), 0);
    const avgCpw = totalWears ? totalVal / totalWears : 0;

    const catCounts = {};
    baseList.forEach(i => { catCounts[i.category] = (catCounts[i.category] || 0) + 1; });
    const palette = { Tops: '#63C4CA', Bottoms: '#2C3D55', Outerwear: '#BEA688', Dresses: '#C99B8A', Shoes: '#1B1E21', Accessories: '#9E6642' };
    const topCat = Object.entries(catCounts).sort((a, b) => b[1] - a[1])[0] || ['None', 0];

    const q = ui.search.trim().toLowerCase();
    let items = baseList.filter(i => {
      if (ui.wardrobeCategory !== 'All' && i.category !== ui.wardrobeCategory) return false;
      if (ui.wardrobeSeason !== 'All' && !(i.season || []).includes('All') && !(i.season || []).includes(ui.wardrobeSeason)) return false;
      if (q && !`${i.name} ${i.brand} ${i.category} ${i.subCategory || ''} ${i.colorName} ${i.pattern || ''} ${i.notes || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (ui.wardrobeSort === 'value-hi') items.sort((a, b) => b.price - a.price);
    else if (ui.wardrobeSort === 'value-lo') items.sort((a, b) => a.price - b.price);
    else if (ui.wardrobeSort === 'wears') items.sort((a, b) => (b.wears || 0) - (a.wears || 0));
    else if (ui.wardrobeSort === 'cpw') items.sort((a, b) => (a.price / Math.max(1, a.wears)) - (b.price / Math.max(1, b.wears)));

    const groupMode = ui.wardrobeGroup || 'none';
    const shelves = groupMode !== 'none' ? AI.groupWardrobe(items, groupMode) : null;

    return `
      <section class="view-header">
        <div>
          <h1 class="view-title">Digital Wardrobe</h1>
          <p class="view-subtitle">On-device Neural AI identifies clothes, colors, undertones &amp; patterns. Rearrange shelves anytime.</p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn btn-soft btn-sm" id="w-insights-btn">${ICONS('sparkle')} Insights &amp; Gaps</button>
          <button type="button" class="btn btn-primary btn-sm" id="wardrobe-upload-btn">${ICONS('upload')} AI Smart Upload</button>
        </div>
      </section>

      <div class="kpi-strip">
        <div class="kpi-card">
          <div class="kpi-label">Estimated Value</div>
          <div class="kpi-val">${fmtPrice(totalVal)}</div>
          <div class="kpi-sub">${baseList.length} pieces shown</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Avg. Cost Per Wear</div>
          <div class="kpi-val">${fmtPrice(avgCpw)}</div>
          <div class="kpi-sub">${totalWears} logged wears</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Color Season</div>
          <div class="kpi-val" style="font-size:17px">${esc((state.colorSeason || 'Neutral Autumn').split(' ')[1] || 'Autumn')}</div>
          <div class="kpi-sub">${esc(state.colorSeason || 'Neutral Autumn')}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Largest Category</div>
          <div class="kpi-val">${esc(topCat[0])}</div>
          <div class="kpi-sub">${topCat[1]} saved items</div>
        </div>
      </div>

      <div class="cat-bar-wrap">
        <div class="cat-bar-top">
          <span>Category Balance</span>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <button type="button" class="chip ${state.myClothesOnly ? 'chip-teal is-active' : ''}" id="w-my-only-btn" style="height:26px;font-size:11px">My Clothes Only</button>
            ${hasDemo ? `<button type="button" class="meta-link" id="w-clear-demo-btn" style="font-size:11px;color:var(--danger)">Clear Demo Items</button>` : `<button type="button" class="meta-link" id="w-restore-demo-btn" style="font-size:11px">Restore Demo</button>`}
          </div>
        </div>
        <div class="cat-bar">
          ${Object.entries(catCounts).map(([cat, cnt]) => `
            <div style="flex:${cnt};background:${palette[cat] || '#999'}" title="${esc(cat)}: ${cnt}"></div>
          `).join('')}
        </div>
        <div class="cat-legend">
          ${Object.entries(catCounts).map(([cat, cnt]) => `
            <span><i class="color-dot" style="background:${palette[cat] || '#999'};border:none"></i>${esc(cat)} (${cnt})</span>
          `).join('')}
        </div>
      </div>

      <div class="toolbar-row">
        <div class="pill-strip">
          ${D.CATEGORIES.map(c => `<button type="button" class="chip ${ui.wardrobeCategory === c ? 'is-active' : ''}" data-w-cat="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>
        <div class="header-actions">
          <select class="filter-select" id="w-group-sel" aria-label="Rearrange closet">
            <option value="none" ${groupMode === 'none' ? 'selected' : ''}>View: Flat Grid</option>
            <option value="color" ${groupMode === 'color' ? 'selected' : ''}>Rearrange: Color</option>
            <option value="category" ${groupMode === 'category' ? 'selected' : ''}>Rearrange: Category</option>
            <option value="occasion" ${groupMode === 'occasion' ? 'selected' : ''}>Rearrange: Occasion</option>
            <option value="season" ${groupMode === 'season' ? 'selected' : ''}>Rearrange: Season</option>
            <option value="formality" ${groupMode === 'formality' ? 'selected' : ''}>Rearrange: Formality</option>
            <option value="pattern" ${groupMode === 'pattern' ? 'selected' : ''}>Rearrange: Pattern</option>
          </select>
          <select class="filter-select" id="w-season-sel" aria-label="Filter by season">
            ${D.SEASONS.map(s => `<option value="${esc(s)}" ${ui.wardrobeSeason === s ? 'selected' : ''}>${s === 'All' ? 'All Seasons' : esc(s)}</option>`).join('')}
          </select>
          <select class="filter-select" id="w-sort-sel" aria-label="Sort wardrobe">
            <option value="newest" ${ui.wardrobeSort === 'newest' ? 'selected' : ''}>Default Order</option>
            <option value="value-hi" ${ui.wardrobeSort === 'value-hi' ? 'selected' : ''}>Value: High–Low</option>
            <option value="value-lo" ${ui.wardrobeSort === 'value-lo' ? 'selected' : ''}>Value: Low–High</option>
            <option value="wears" ${ui.wardrobeSort === 'wears' ? 'selected' : ''}>Most Worn</option>
            <option value="cpw" ${ui.wardrobeSort === 'cpw' ? 'selected' : ''}>Best Cost/Wear</option>
          </select>
        </div>
      </div>

      ${items.length ? (
        shelves ? shelves.map(([label, grp]) => `
          <section class="shelf-group">
            <div class="shelf-head"><h3>${esc(label)}</h3><span class="tag-pill">${grp.length} items</span></div>
            <div class="item-grid">${grp.map(renderWardrobeCardHtml).join('')}</div>
          </section>
        `).join('') : `<div class="item-grid">${items.map(renderWardrobeCardHtml).join('')}</div>`
      ) : `
        <div class="empty-state">
          <h4>No wardrobe pieces found</h4>
          <p>Upload photos of your clothes (select up to 15 at once!) to build your real digital closet.</p>
          <button type="button" class="btn btn-primary btn-sm" id="empty-upload-btn">AI Smart Upload</button>
        </div>
      `}
    `;
  }

  // ---- 4. OUTFITS & AI STYLIST ----
  function ensureAIResult() {
    if (!ui.aiResult) {
      const pool = window.ATRICENT_V2 ? window.ATRICENT_V2.activeWardrobe(state) : state.wardrobe;
      ui.aiResult = AI.generateOutfit({
        wardrobe: pool,
        occasion: ui.outfitsOccasion,
        weather: ui.aiWeather,
        isRain: Boolean(state.weather?.isRain),
        locked: ui.aiLocked,
        quiz: state.profile.styleQuiz,
        prompt: ui.aiPrompt,
        colorSeason: state.colorSeason,
        brain: window.ATRICENT_BRAIN ? window.ATRICENT_BRAIN.ensureBrain(state) : null
      });
    }
  }

  function renderOutfitsView() {
    const wx = state.weather || { city: 'Hyderabad', tempC: 27, label: 'Clear' };
    return `
      <section class="view-header">
        <div>
          <h1 class="view-title">Outfits &amp; AI Stylist</h1>
          <p class="view-subtitle">Generate 5 styles, chat with your stylist, plan your week, or pack a trip capsule.</p>
        </div>
        <button type="button" class="weather-chip" id="open-weather-btn" title="Update local weather">
          ☀ ${esc(wx.city)} · ${wx.tempC}°C
        </button>
      </section>

      <div class="seg-tabs" role="tablist" style="margin-bottom:16px;width:100%;overflow-x:auto">
        <button type="button" class="seg-tab ${ui.outfitsMode === 'ai' ? 'is-active' : ''}" data-outfits-mode="ai" id="tab-ai-stylist">AI-Stylist</button>
        <button type="button" class="seg-tab ${ui.outfitsMode === 'brain' ? 'is-active' : ''}" data-outfits-mode="brain" id="tab-ai-brain">AI Brain</button>
        <button type="button" class="seg-tab ${ui.outfitsMode === 'planner' ? 'is-active' : ''}" data-outfits-mode="planner" id="tab-5-planner">5 Styles &amp; Chat</button>
        <button type="button" class="seg-tab ${ui.outfitsMode === 'calendar' ? 'is-active' : ''}" data-outfits-mode="calendar" id="tab-calendar">Calendar</button>
        <button type="button" class="seg-tab ${ui.outfitsMode === 'pack' ? 'is-active' : ''}" data-outfits-mode="pack" id="tab-pack">Pack Bag</button>
        <button type="button" class="seg-tab ${ui.outfitsMode === 'canvas' ? 'is-active' : ''}" data-outfits-mode="canvas" id="tab-canvas-builder">Canvas</button>
        <button type="button" class="seg-tab ${ui.outfitsMode === 'fitcheck' ? 'is-active' : ''}" data-outfits-mode="fitcheck" id="tab-fit-check">Fit Check</button>
        <button type="button" class="seg-tab ${ui.outfitsMode === 'saved' ? 'is-active' : ''}" data-outfits-mode="saved" id="tab-saved-outfits">Saved (${state.outfits.length})</button>
      </div>

      ${ui.outfitsMode === 'ai' ? renderAIStylistTab() : ''}
      ${ui.outfitsMode === 'brain' && window.ATRICENT_V2 ? window.ATRICENT_V2.renderAIBrainTab(v2Ctx()) : ''}
      ${ui.outfitsMode === 'planner' && window.ATRICENT_V2 ? window.ATRICENT_V2.renderPlannerView(v2Ctx()) : ''}
      ${ui.outfitsMode === 'calendar' && window.ATRICENT_V2 ? window.ATRICENT_V2.renderCalendarView(v2Ctx()) : ''}
      ${ui.outfitsMode === 'pack' && window.ATRICENT_V2 ? window.ATRICENT_V2.renderPackView(v2Ctx()) : ''}
      ${ui.outfitsMode === 'canvas' ? renderCanvasBuilderTab() : ''}
      ${ui.outfitsMode === 'fitcheck' ? renderFitCheckTab() : ''}
      ${ui.outfitsMode === 'saved' ? renderSavedOutfitsTab() : ''}
    `;
  }

  function renderAIStylistTab() {
    ensureAIResult();
    const res = ui.aiResult;
    return `
      <form class="ai-prompt-bar" id="ai-prompt-form">
        <span style="color:var(--brand-deep);display:flex">${ICONS('sparkle')}</span>
        <input type="text" id="ai-prompt-input" value="${esc(ui.aiPrompt)}" placeholder="Ask your AI Stylist... e.g. 'rooftop dinner in warm weather' or 'office look with white sneakers'" />
        <button type="submit" class="btn btn-primary btn-sm" id="ai-generate-btn">Generate Look</button>
      </form>

      <div class="toolbar-row">
        <div class="pill-strip">
          ${D.OCCASIONS.map(o => `<button type="button" class="chip chip-teal ${ui.outfitsOccasion === o ? 'is-active' : ''}" data-ai-occ="${esc(o)}">${esc(o)}</button>`).join('')}
        </div>
        <div class="pill-strip">
          <button type="button" class="chip ${ui.aiWeather === 'cool' ? 'is-active' : ''}" data-ai-weather="cool">Cool &lt;18°C</button>
          <button type="button" class="chip ${ui.aiWeather === 'mild' ? 'is-active' : ''}" data-ai-weather="mild">Mild 18–26°C</button>
          <button type="button" class="chip ${ui.aiWeather === 'warm' ? 'is-active' : ''}" data-ai-weather="warm">Warm &gt;26°C</button>
        </div>
      </div>

      <div class="stylist-layout">
        <div class="studio-card">
          <div class="score-row">
            <div>
              <strong style="font-size:17px"><span class="serif">Edit:</span> ${esc(res.title)}</strong>
              <div style="font-size:12px;color:var(--ink-2)">Est. Look Value: <strong class="tabular">${fmtPrice(res.totalValue)}</strong></div>
            </div>
            <span class="score-badge">${ICONS('sparkle')} ${res.score}% · ${esc(res.harmonyType)}</span>
          </div>

          ${window.ATRICENT_V2 ? window.ATRICENT_V2.renderMagCollage(res.items, res.layoutIdx || 0, imgSrc, esc) : ''}

          <div class="header-actions" style="margin-top:14px">
            <button type="button" class="fb-btn is-up" id="ai-like-btn" title="Teach AI I love this look">👍 Love</button>
            <button type="button" class="fb-btn is-down" id="ai-skip-btn" title="Skip & teach AI">👎 Skip</button>
            <button type="button" class="btn btn-dark btn-sm" id="ai-shuffle-btn">Shuffle</button>
            <button type="button" class="btn btn-primary btn-sm" id="ai-save-outfit-btn">Save</button>
            <button type="button" class="btn btn-soft btn-sm" id="ai-to-canvas-btn">Canvas</button>
            <button type="button" class="btn btn-outline btn-sm" id="ai-to-tryon-btn">Try On</button>
            <button type="button" class="btn btn-outline btn-sm" id="ai-log-worn-btn">Worn Today</button>
          </div>
        </div>

        <div class="studio-card">
          <h3 style="margin:0 0 6px;font-size:15px">7-Pillar Stylist Critique</h3>
          <div class="formula-row">${(res.formulas || []).map(f => `<span class="tag-pill tag-teal">${esc(f)}</span>`).join('')}</div>
          ${res.sub ? `
            <div class="sub-bars">
              ${Object.entries(res.sub).map(([k, v]) => `<div class="sub-bar"><strong>${v}</strong><span>${esc(k)}</span></div>`).join('')}
            </div>
          ` : ''}
          <div class="reason-box"><strong>AI Stylist Note:</strong> ${esc(res.explanation)}</div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <strong style="font-size:13.5px">Included Pieces</strong>
            <span style="font-size:11.5px;color:var(--ink-3)">Lock any item while shuffling</span>
          </div>

          <div class="slot-list">
            ${res.items.map(it => {
              const isLocked = ui.aiLocked[it.category] === it.id;
              return `
                <div class="slot-row">
                  <img src="${esc(imgSrc(it.image))}" alt="${esc(it.name)}" />
                  <div class="slot-row-info">
                    <div class="slot-row-cat">${esc(it.category)} · ${esc(it.brand)}</div>
                    <div class="slot-row-name">${esc(it.name)}</div>
                  </div>
                  <span style="font-size:12px;font-weight:700" class="tabular">${fmtPrice(it.price)}</span>
                  <button type="button" class="lock-btn ${isLocked ? 'is-locked' : ''}" data-lock-cat="${esc(it.category)}" data-lock-id="${esc(it.id)}" title="${isLocked ? 'Unlock item' : 'Lock item while shuffling'}">
                    ${isLocked ? ICONS('lock') : ICONS('unlock')}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderCanvasBuilderTab() {
    const bd = CANVAS_BACKDROPS.find(b => b.id === ui.canvasBackdrop) || CANVAS_BACKDROPS[0];
    const pickerList = ui.canvasPickerSource === 'wardrobe' ? state.wardrobe : D.SEED_SHOP;
    const sel = ui.canvasItems.find(n => n.uid === ui.canvasSelectedUid);

    return `
      <div class="canvas-layout">
        <div class="canvas-board-wrap">
          <div class="toolbar-row" style="margin-bottom:10px">
            <div class="bg-swatches">
              <span style="font-size:12px;font-weight:700;color:var(--ink-2)">Backdrop:</span>
              ${CANVAS_BACKDROPS.map(b => `
                <button type="button" class="bg-swatch ${ui.canvasBackdrop === b.id ? 'is-active' : ''}" style="background:${b.css}" data-canvas-bg="${esc(b.id)}" title="${esc(b.label)}" aria-label="${esc(b.label)}"></button>
              `).join('')}
            </div>
            <div class="header-actions">
              <button type="button" class="btn btn-outline btn-xs" id="canvas-auto-arrange">Auto-Arrange</button>
              <button type="button" class="btn btn-ghost btn-xs" id="canvas-clear">Clear</button>
              <button type="button" class="btn btn-primary btn-xs" id="canvas-save-btn">Save Outfit</button>
            </div>
          </div>

          <div class="canvas-board" id="canvas-board" style="background:${bd.css}">
            ${ui.canvasItems.length === 0 ? `
              <div class="canvas-empty">
                ${ICONS('plus')}
                <strong>Tap garments on the right to build your flat-lay</strong>
                <span style="font-size:12px;margin-top:4px">Drag to move, resize, rotate, and layer freely</span>
              </div>
            ` : ''}
            ${ui.canvasItems.map(n => `
              <div class="canvas-node ${n.uid === ui.canvasSelectedUid ? 'is-selected' : ''}"
                   data-canvas-node="${esc(n.uid)}"
                   style="left:${n.x}%;top:${n.y}%;width:${n.w}%;z-index:${n.z};transform:translate(-50%,-50%) rotate(${n.angle}deg)">
                <img src="${esc(imgSrc(n.src))}" alt="${esc(n.name)}" draggable="false" />
              </div>
            `).join('')}
          </div>

          ${sel ? `
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px;padding:10px 12px;background:var(--surface);border-radius:var(--r-sm)">
              <strong style="font-size:12px;margin-right:auto">${esc(sel.name)}</strong>
              <label style="font-size:11.5px;display:flex;align-items:center;gap:6px">Size
                <input type="range" id="canvas-sel-size" min="18" max="68" value="${sel.w}" style="width:90px" />
              </label>
              <label style="font-size:11.5px;display:flex;align-items:center;gap:6px">Tilt
                <input type="range" id="canvas-sel-angle" min="-35" max="35" value="${sel.angle}" style="width:80px" />
              </label>
              <button type="button" class="btn btn-outline btn-xs" id="canvas-sel-front">Front</button>
              <button type="button" class="btn btn-outline btn-xs" id="canvas-sel-back">Back</button>
              <button type="button" class="btn btn-danger btn-xs" id="canvas-sel-remove">Remove</button>
            </div>
          ` : ''}
        </div>

        <aside class="studio-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <strong style="font-size:14px">Add Pieces</strong>
            <div class="seg-tabs" style="padding:3px">
              <button type="button" class="seg-tab ${ui.canvasPickerSource === 'wardrobe' ? 'is-active' : ''}" style="padding:5px 10px;font-size:11.5px" data-cpick-src="wardrobe">Wardrobe</button>
              <button type="button" class="seg-tab ${ui.canvasPickerSource === 'shop' ? 'is-active' : ''}" style="padding:5px 10px;font-size:11.5px" data-cpick-src="shop">Shop</button>
            </div>
          </div>
          <div class="picker-grid">
            ${pickerList.map(it => `
              <button type="button" class="picker-tile" data-canvas-add="${esc(it.id)}" data-canvas-add-src="${esc(ui.canvasPickerSource)}" title="Add ${esc(it.name)}">
                <img src="${esc(imgSrc(it.cutout || it.image))}" alt="${esc(it.name)}" />
                <span>${esc(it.name)}</span>
              </button>
            `).join('')}
          </div>
        </aside>
      </div>
    `;
  }

  function renderFitCheckTab() {
    const fc = ui.fitCheckResult;
    return `
      <div class="fitcheck-layout">
        <div class="studio-card">
          <h3 style="margin:0 0 6px;font-size:15.5px">Upload an Outfit Photo</h3>
          <p style="margin:0 0 14px;font-size:12.5px;color:var(--ink-2)">Private on-device vision extracts your color palette, contrast, harmony type, and occasion scores.</p>
          <label class="upload-dropzone" id="fitcheck-dropzone" style="display:block">
            <input type="file" accept="image/*" id="fitcheck-file" hidden />
            ${ICONS('camera')}
            <div style="font-weight:700;font-size:14px">Click or drop an outfit photo</div>
            <div style="font-size:12px;color:var(--ink-3);margin-top:3px">Or try one of the sample looks below</div>
          </label>

          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px">
            ${['assets/looks/look_1.jpg', 'assets/looks/look_2.jpg', 'assets/looks/look_4.jpg'].map((src, i) => `
              <button type="button" class="picker-tile" style="aspect-ratio:4/5;padding:0" data-fitcheck-sample="${src}">
                <img src="${src}" alt="Sample look ${i + 1}" style="width:100%;height:100%;object-fit:cover" />
              </button>
            `).join('')}
          </div>

          ${ui.fitCheckPhoto ? `
            <div style="margin-top:14px;border-radius:var(--r-md);overflow:hidden;border:1px solid var(--border);aspect-ratio:4/5;background:var(--surface)">
              <img src="${esc(ui.fitCheckPhoto)}" alt="Outfit under Fit Check" style="width:100%;height:100%;object-fit:cover" />
            </div>
          ` : ''}
        </div>

        <div class="studio-card">
          ${!fc ? `
            <div class="empty-state" style="border:none;padding:42px 16px">
              ${ICONS('sparkle')}
              <h4>Ready for your Fit Check</h4>
              <p>Upload a mirror selfie or pick a sample look on the left to generate a full color harmony &amp; styling critique.</p>
            </div>
          ` : `
            <div class="score-row">
              <div>
                <h3 style="margin:0;font-size:17px">${esc(fc.harmonyType)}</h3>
                <div style="font-size:12.5px;color:var(--ink-2)">${esc(fc.moodLabel)} · ${esc(fc.contrastLabel)}</div>
              </div>
              <span class="score-badge">${fc.harmonyScore}/100 Harmony</span>
            </div>

            <div style="margin-top:12px">
              <strong style="font-size:12.5px">Extracted Color Palette</strong>
              <div class="palette-strip">
                ${fc.colors.map(c => `<div class="palette-swatch" style="background:${esc(c.hex)}" title="${esc(c.name)} (${c.pct}%)"></div>`).join('')}
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:8px">
                ${fc.colors.map(c => `<span class="tag-pill"><span class="color-dot" style="background:${esc(c.hex)}"></span>${esc(c.name)} · ${c.pct}%</span>`).join('')}
              </div>
            </div>

            <div style="margin-top:18px">
              <strong style="font-size:12.5px;display:block;margin-bottom:8px">Occasion Suitability</strong>
              ${Object.entries(fc.scores).map(([lbl, val]) => `
                <div class="meter-row">
                  <div class="meter-head"><span>${esc(lbl)}</span><span class="tabular">${val}%</span></div>
                  <div class="meter-track"><div class="meter-fill" style="width:${val}%"></div></div>
                </div>
              `).join('')}
            </div>

            <div class="reason-box">
              <strong>Stylist Suggestions:</strong>
              <ul style="margin:6px 0 0;padding-left:18px">
                ${fc.tips.map(t => `<li style="margin-bottom:4px">${esc(t)}</li>`).join('')}
              </ul>
            </div>

            <strong style="font-size:12.5px;display:block;margin-bottom:8px">Pair With From Your Wardrobe</strong>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
              ${fc.matchedWardrobe.map(w => `
                <div class="picker-tile" style="padding:4px" data-open-item="${esc(w.id)}">
                  <img src="${esc(imgSrc(w.image))}" alt="${esc(w.name)}" style="object-fit:cover;border-radius:6px" />
                  <span>${esc(w.name)}</span>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderSavedOutfitsTab() {
    const filtered = state.outfits.filter(o => ui.outfitsOccasion === 'All' || o.occasion === ui.outfitsOccasion);
    return `
      <div class="toolbar-row">
        <div class="pill-strip">
          ${D.OCCASIONS.map(o => `<button type="button" class="chip ${ui.outfitsOccasion === o ? 'is-active' : ''}" data-ai-occ="${esc(o)}">${esc(o)}</button>`).join('')}
        </div>
        <button type="button" class="btn btn-outline btn-xs" data-outfits-mode="canvas">+ New Canvas Look</button>
      </div>
      ${filtered.length ? `
        <div class="outfits-grid">
          ${filtered.map(o => `
            <article class="outfit-card">
              <div class="outfit-card-media">
                <img src="${esc(imgSrc(o.image))}" alt="${esc(o.title)}" loading="lazy" />
                <span class="media-badge">${esc(o.occasion)} · ${o.score || 94}%</span>
              </div>
              <div class="outfit-card-body">
                <div>
                  <div style="font-weight:800;font-size:14.5px">${esc(o.title)}</div>
                  <div style="font-size:12px;color:var(--ink-2);margin-top:2px">${esc(o.notes || '')}</div>
                </div>
                <div class="header-actions" style="margin-top:auto">
                  <button type="button" class="btn btn-soft btn-xs" data-tryon-outfit-ids="${esc((o.itemIds || []).join(','))}">Try On</button>
                  <button type="button" class="btn btn-outline btn-xs" data-share-outfit="${esc(o.id)}">Share</button>
                  <button type="button" class="btn btn-ghost btn-xs" data-save-to-list-type="look" data-save-to-list-id="${esc(o.id)}">${ICONS('bookmark')}</button>
                  <button type="button" class="btn btn-ghost btn-xs" data-del-outfit="${esc(o.id)}" title="Delete outfit">${ICONS('trash')}</button>
                </div>
              </div>
            </article>
          `).join('')}
        </div>
      ` : `
        <div class="empty-state">
          <h4>No saved outfits in ${esc(ui.outfitsOccasion)}</h4>
          <p>Switch occasion or generate one in AI-Stylist.</p>
        </div>
      `}
    `;
  }

  // ---- 5. VIRTUAL TRY-ON ----
  function renderTryOnView() {
    const pickerList = ui.tryonPickerSource === 'wardrobe' ? state.wardrobe : D.SEED_SHOP;
    const sel = ui.tryonLayers.find(l => l.uid === ui.tryonSelectedUid);
    const hasUserPhoto = Boolean(state.tryonUserPhoto);

    return `
      <section class="view-header">
        <div>
          <h1 class="view-title">Virtual Try-On Studio</h1>
          <p class="view-subtitle">Preview wardrobe or shop pieces on a studio figure or your own photo — private on-device compositing.</p>
        </div>
        <div class="header-actions">
          <span class="tag-pill tag-teal">Local · Free · Private</span>
          <label class="btn btn-outline btn-sm" style="cursor:pointer">
            <input type="file" accept="image/*" id="tryon-photo-input" hidden />
            ${ICONS('camera')} Upload Your Photo
          </label>
          <button type="button" class="btn btn-primary btn-sm" id="tryon-save-snapshot">${ICONS('download')} Save / Export</button>
        </div>
      </section>

      <div class="tryon-layout">
        <div class="tryon-stage-wrap">
          <div class="toolbar-row" style="margin-bottom:10px">
            <div class="pill-strip">
              <button type="button" class="chip ${ui.tryonModel === 'classic' ? 'is-active' : ''}" data-tryon-model="classic">Classic</button>
              <button type="button" class="chip ${ui.tryonModel === 'tailored' ? 'is-active' : ''}" data-tryon-model="tailored">Tailored</button>
              <button type="button" class="chip ${ui.tryonModel === 'relaxed' ? 'is-active' : ''}" data-tryon-model="relaxed">Relaxed</button>
              ${hasUserPhoto ? `<button type="button" class="chip ${ui.tryonModel === 'user' ? 'is-active' : ''}" data-tryon-model="user">My Photo</button>` : ''}
            </div>
            <div class="header-actions">
              <button type="button" class="chip ${ui.tryonCompare ? 'chip-teal is-active' : ''}" id="tryon-compare-toggle">Before / After</button>
              <button type="button" class="btn btn-ghost btn-xs" id="tryon-clear-layers">Clear</button>
            </div>
          </div>

          <div class="tryon-stage" id="tryon-stage">
            <div class="tryon-base-layer">
              ${ui.tryonModel === 'user' && hasUserPhoto
                ? `<img src="${esc(imgSrc(state.tryonUserPhoto))}" alt="Your uploaded photo" />`
                : studioSilhouetteSVG(ui.tryonModel)
              }
            </div>

            <div class="tryon-clip-mask" id="tryon-clip-mask" style="${ui.tryonCompare ? `clip-path:inset(0 0 0 ${ui.tryonSplit}%)` : ''}">
              <div class="tryon-garments-layer">
                ${ui.tryonLayers.map(l => `
                  <div class="tryon-node ${l.uid === ui.tryonSelectedUid ? 'is-selected' : ''}"
                       data-tryon-node="${esc(l.uid)}"
                       style="left:${l.x}%;top:${l.y}%;width:${l.scale}%;z-index:${l.z};opacity:${l.opacity};mix-blend-mode:${l.blend};transform:translate(-50%,-50%) rotate(${l.angle}deg) scaleX(${l.flip ? -1 : 1})">
                    <img src="${esc(imgSrc(l.src))}" alt="${esc(l.name)}" draggable="false" />
                  </div>
                `).join('')}
              </div>
            </div>

            ${ui.tryonCompare ? `
              <span class="compare-pill" style="left:12px">Before</span>
              <span class="compare-pill" style="right:12px">Styled</span>
              <div class="compare-divider" style="left:${ui.tryonSplit}%"></div>
            ` : ''}
          </div>

          ${ui.tryonCompare ? `
            <div style="max-width:520px;margin:10px auto 0;display:flex;align-items:center;gap:10px">
              <span style="font-size:11.5px;font-weight:700;color:var(--ink-2)">Split</span>
              <input type="range" id="tryon-split-range" min="0" max="100" value="${ui.tryonSplit}" />
            </div>
          ` : ''}

          <div style="max-width:520px;margin:12px auto 0;display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
            <button type="button" class="btn btn-dark btn-sm" id="tryon-save-outfit">Save as Outfit</button>
            <button type="button" class="btn btn-soft btn-sm" id="tryon-share-feed">Post to Feed</button>
          </div>
        </div>

        <aside class="studio-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <strong style="font-size:14px">Garment Layers</strong>
            <div class="seg-tabs" style="padding:3px">
              <button type="button" class="seg-tab ${ui.tryonPickerSource === 'wardrobe' ? 'is-active' : ''}" style="padding:5px 10px;font-size:11.5px" data-tpick-src="wardrobe">Wardrobe</button>
              <button type="button" class="seg-tab ${ui.tryonPickerSource === 'shop' ? 'is-active' : ''}" style="padding:5px 10px;font-size:11.5px" data-tpick-src="shop">Shop</button>
            </div>
          </div>

          <div class="picker-grid" style="max-height:240px;margin-bottom:14px">
            ${pickerList.map(it => {
              const active = ui.tryonLayers.some(l => l.refId === it.id);
              return `
                <button type="button" class="picker-tile ${active ? 'is-active' : ''}" data-tryon-add="${esc(it.id)}" title="Add ${esc(it.name)}">
                  <img src="${esc(imgSrc(it.cutout || it.image))}" alt="${esc(it.name)}" />
                  <span>${esc(it.name)}</span>
                </button>
              `;
            }).join('')}
          </div>

          ${sel ? `
            <div style="border-top:1px solid var(--border);padding-top:12px">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
                <strong style="font-size:13px">${esc(sel.name)}</strong>
                <button type="button" class="btn btn-danger btn-xs" id="tryon-del-layer">Remove</button>
              </div>
              <div class="control-group">
                <div class="control-label"><span>Scale</span><span class="tabular">${sel.scale}%</span></div>
                <input type="range" id="to-scale" min="16" max="90" value="${sel.scale}" />
              </div>
              <div class="control-group">
                <div class="control-label"><span>Tilt</span><span class="tabular">${sel.angle}°</span></div>
                <input type="range" id="to-angle" min="-35" max="35" value="${sel.angle}" />
              </div>
              <div class="control-group">
                <div class="control-label"><span>Opacity</span><span class="tabular">${Math.round(sel.opacity * 100)}%</span></div>
                <input type="range" id="to-opacity" min="30" max="100" value="${Math.round(sel.opacity * 100)}" />
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button type="button" class="btn btn-outline btn-xs" id="to-blend">${sel.blend === 'multiply' ? 'Normal Blend' : 'Multiply Drape'}</button>
                <button type="button" class="btn btn-outline btn-xs" id="to-flip">Flip</button>
                <button type="button" class="btn btn-outline btn-xs" id="to-front">Bring Front</button>
                <button type="button" class="btn btn-outline btn-xs" id="to-back">Send Back</button>
              </div>
            </div>
          ` : `
            <div style="border-top:1px solid var(--border);padding-top:12px;font-size:12.5px;color:var(--ink-3)">
              Select any garment above to place it on the figure. Drag directly on the stage to fine-tune fit!
            </div>
          `}
        </aside>
      </div>
    `;
  }

  // ---- 6. PROFILE & LISTS ----
  function renderProfileView() {
    if (ui.activeListId) {
      const list = state.lists.find(l => l.id === ui.activeListId);
      if (list) return renderListDetailView(list);
    }

    const followingCount = state.creators.filter(c => c.following).length;
    const myPosts = state.posts.filter(p => p.creatorId === 'self');
    const wishItems = D.SEED_SHOP.filter(p => state.wishlist.includes(p.id));

    return `
      <section class="profile-hero">
        <div class="profile-identity">
          <div class="avatar avatar-lg" style="background:${esc(state.profile.color)}">${esc(state.profile.initials)}</div>
          <div style="min-width:0">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <h1 style="margin:0;font-size:22px;font-weight:800;letter-spacing:-0.025em">${esc(state.profile.name)}</h1>
              <span class="tag-pill tag-teal">Free Forever</span>
            </div>
            <div style="font-size:13px;color:var(--ink-3)">${esc(state.profile.handle)} · ${esc(state.profile.styleQuiz.aesthetics.slice(0, 2).join(', '))}</div>
            <p style="margin:6px 0 0;font-size:13px;color:var(--ink-2);max-width:520px">${esc(state.profile.bio)}</p>
            <div class="profile-stats">
              <div class="pstat"><strong>${state.profile.followers.toLocaleString()}</strong><span>Followers</span></div>
              <div class="pstat"><strong>${followingCount}</strong><span>Following</span></div>
              <div class="pstat"><strong>${state.wardrobe.length}</strong><span>Items</span></div>
              <div class="pstat"><strong>${state.outfits.length}</strong><span>Outfits</span></div>
            </div>
          </div>
        </div>
        <div class="header-actions">
          <button type="button" class="btn btn-outline btn-sm" id="edit-profile-btn">Edit Profile</button>
          <button type="button" class="btn btn-soft btn-sm" id="share-profile-btn">${ICONS('share')} Share Profile</button>
          <button type="button" class="btn btn-ghost btn-sm" id="profile-settings-btn">Settings</button>
        </div>
      </section>

      <div class="toolbar-row">
        <div class="seg-tabs">
          <button type="button" class="seg-tab ${ui.profileTab === 'posts' ? 'is-active' : ''}" data-ptab="posts">Posts (${myPosts.length})</button>
          <button type="button" class="seg-tab ${ui.profileTab === 'outfits' ? 'is-active' : ''}" data-ptab="outfits">Outfits (${state.outfits.length})</button>
          <button type="button" class="seg-tab ${ui.profileTab === 'lists' ? 'is-active' : ''}" data-ptab="lists">Lists (${state.lists.length})</button>
          <button type="button" class="seg-tab ${ui.profileTab === 'orders' ? 'is-active' : ''}" data-ptab="orders">Saved &amp; Orders</button>
        </div>
      </div>

      ${ui.profileTab === 'posts' ? (myPosts.length ? `<div class="feed-grid">${myPosts.map(renderPostCard).join('')}</div>` : `
        <div class="empty-state">
          <h4>Share your first outfit post</h4>
          <p>Post a saved outfit or upload a daily Fit Check to your local profile feed.</p>
          <button type="button" class="btn btn-primary btn-sm" id="profile-new-post">+ Share Look</button>
        </div>
      `) : ''}

      ${ui.profileTab === 'outfits' ? renderSavedOutfitsTab() : ''}

      ${ui.profileTab === 'lists' ? `
        <div class="lists-grid">
          <button type="button" class="list-new-card" id="new-list-btn">
            <span style="width:42px;height:42px;border-radius:50%;background:var(--brand-tint);color:var(--brand-deep);display:flex;align-items:center;justify-content:center">${ICONS('plus')}</span>
            Add new List
            <span style="font-size:12px;font-weight:500;color:var(--ink-3)">Organize looks into boards</span>
          </button>
          ${state.lists.map(list => `
            <article class="list-card" data-open-list="${esc(list.id)}">
              <div class="list-mosaic">
                ${[0, 1, 2, 3].map(idx => {
                  const ref = list.refs[idx];
                  return ref
                    ? `<img src="${esc(imgSrc(ref.image))}" alt="${esc(ref.title || list.name)}" loading="lazy" />`
                    : `<div class="list-mosaic-placeholder"></div>`;
                }).join('')}
              </div>
              <div class="list-card-foot">
                <div>
                  <strong style="font-size:15px">${esc(list.name)}</strong>
                  <div style="font-size:11.5px;color:var(--ink-3)">${list.refs.length} saved items</div>
                </div>
                <span class="tag-pill">Open →</span>
              </div>
            </article>
          `).join('')}
        </div>
      ` : ''}

      ${ui.profileTab === 'orders' ? `
        <h3 style="margin:0 0 12px;font-size:16px">Wishlist (${wishItems.length})</h3>
        ${wishItems.length ? `<div class="item-grid" style="margin-bottom:26px">${wishItems.map(p => renderProductCard(p, true)).join('')}</div>` : `<p style="color:var(--ink-3);margin-bottom:24px">No wishlist items saved yet.</p>`}
        <h3 style="margin:0 0 12px;font-size:16px">Order History (${state.orders.length})</h3>
        ${state.orders.length ? state.orders.map(ord => `
          <div class="studio-card" style="margin-bottom:12px">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
              <div><strong>Order #${esc(ord.id)}</strong> <span style="font-size:12px;color:var(--ink-3)">· ${esc(ord.date)}</span></div>
              <div style="display:flex;align-items:center;gap:10px">
                <strong class="tabular">${fmtPrice(ord.total)}</strong>
                <button type="button" class="btn btn-soft btn-xs" data-import-order="${esc(ord.id)}">Add to Wardrobe</button>
              </div>
            </div>
            <div style="font-size:12.5px;color:var(--ink-2);margin-top:6px">${ord.items.map(it => `${it.qty}× ${esc(it.name)}`).join(', ')}</div>
          </div>
        `).join('') : `<p style="color:var(--ink-3)">Complete a demo checkout in the Shop to see receipts and auto-import items into your Digital Wardrobe.</p>`}
      ` : ''}
    `;
  }

  function renderListDetailView(list) {
    return `
      <div style="margin-bottom:14px">
        <button type="button" class="btn btn-ghost btn-sm" id="back-to-lists">← Back to Lists</button>
      </div>
      <section class="view-header">
        <div>
          <h1 class="view-title">${esc(list.name)}</h1>
          <p class="view-subtitle">${esc(list.description || `${list.refs.length} curated saves`)}</p>
        </div>
        <button type="button" class="btn btn-danger btn-sm" data-delete-list="${esc(list.id)}">Delete List</button>
      </section>
      ${list.refs.length ? `
        <div class="item-grid">
          ${list.refs.map((ref, idx) => `
            <article class="item-card">
              <div class="item-thumb">
                <img src="${esc(imgSrc(ref.image))}" alt="${esc(ref.title)}" />
                <button type="button" class="thumb-top-right" data-rm-list-ref="${idx}" data-rm-list-id="${esc(list.id)}" title="Remove from list">${ICONS('close')}</button>
              </div>
              <div class="item-info">
                <div class="item-brand">${esc(ref.type)}</div>
                <div class="item-name">${esc(ref.title)}</div>
              </div>
            </article>
          `).join('')}
        </div>
      ` : `<div class="empty-state"><h4>This list is empty</h4><p>Tap the bookmark icon on any post, product, or outfit to save it here.</p></div>`}
    `;
  }

  // ==================== INTERACTIVE MODALS ====================
  function openUploadWardrobeModal() {
    let draft = {
      name: '', brand: 'Unbranded', category: 'Tops', colorName: 'Oatmeal', colorHex: '#CFC4B4',
      price: 75, season: ['Spring', 'Summer'], occasions: ['Summer Casual'], notes: '',
      dataUrl: '', cutoutUrl: '', removeBg: false
    };

    openModal({
      title: 'Add Clothes to Digital Wardrobe',
      large: true,
      bodyHtml: `
        <div class="detail-split">
          <div>
            <label class="upload-dropzone" id="uw-drop" style="display:block;padding:24px 16px">
              <input type="file" accept="image/*" id="uw-file" hidden />
              <div id="uw-preview">
                ${ICONS('upload')}
                <div style="font-weight:700">Upload garment photo</div>
                <div style="font-size:12px;color:var(--ink-3);margin-top:4px">AI detects dominant color, category &amp; estimated value privately in your browser</div>
              </div>
            </label>
            <label style="display:flex;align-items:center;gap:8px;margin-top:10px;font-size:12.5px;font-weight:600;cursor:pointer">
              <input type="checkbox" id="uw-rembg" /> Clean solid light background (makes Try-On cutout!)
            </label>
            <div id="uw-status" style="margin-top:8px;font-size:12px;color:var(--brand-deep);font-weight:600"></div>
          </div>
          <div>
            <div class="field"><label>Item Name</label><input id="uw-name" placeholder="e.g. Ivory Linen Shirt" /></div>
            <div class="form-grid">
              <div class="field"><label>Brand</label><input id="uw-brand" value="COS" /></div>
              <div class="field"><label>Category</label>
                <select id="uw-cat">${D.CATEGORIES.slice(1).map(c => `<option>${esc(c)}</option>`).join('')}</select>
              </div>
              <div class="field"><label>Dominant Color</label>
                <div style="display:flex;gap:8px;align-items:center">
                  <input type="color" id="uw-hex" value="#CFC4B4" style="width:42px;height:38px;padding:2px;border-radius:8px" />
                  <input id="uw-color" value="Oatmeal" />
                </div>
              </div>
              <div class="field"><label>Est. Value (${state.currency === 'INR' ? 'USD base' : '$ USD'})</label><input id="uw-price" type="number" min="0" value="75" /></div>
            </div>
            <div class="field"><label>Notes</label><textarea id="uw-notes" placeholder="Fabric, fit, styling notes..."></textarea></div>
          </div>
        </div>
      `,
      footHtml: `
        <button type="button" class="btn btn-outline btn-sm" id="uw-cancel">Cancel</button>
        <button type="button" class="btn btn-primary btn-sm" id="uw-save">Save to Wardrobe</button>
      `,
      onMount(root, close) {
        const status = root.querySelector('#uw-status');
        const preview = root.querySelector('#uw-preview');
        const handleFile = async (file) => {
          if (!file) return;
          status.textContent = 'Analyzing photo color & category...';
          const { dataUrl, width, height } = await AI.fileToResizedDataUrl(file, 720, 0.85);
          draft.dataUrl = dataUrl;
          const auto = await AI.autoCategorizeUpload(dataUrl, file.name, width, height);
          draft.cutoutUrl = dataUrl;
          preview.innerHTML = `<img src="${dataUrl}" alt="Preview" style="max-height:240px;margin:0 auto;border-radius:12px;object-fit:contain"/>`;
          root.querySelector('#uw-name').value = auto.name;
          root.querySelector('#uw-cat').value = auto.category;
          root.querySelector('#uw-color').value = auto.colorName;
          root.querySelector('#uw-hex').value = auto.colorHex;
          root.querySelector('#uw-price').value = auto.price;
          draft.season = auto.seasons;
          draft.occasions = auto.occasions;
          status.textContent = `Detected ${auto.colorName} ${auto.category} · Est. ${fmtPrice(auto.price)}`;
        };

        root.querySelector('#uw-file').addEventListener('change', (e) => handleFile(e.target.files[0]));
        const drop = root.querySelector('#uw-drop');
        drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('is-drag'); });
        drop.addEventListener('dragleave', () => drop.classList.remove('is-drag'));
        drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('is-drag'); handleFile(e.dataTransfer.files[0]); });

        root.querySelector('#uw-rembg').addEventListener('change', async (e) => {
          draft.removeBg = e.target.checked;
          if (!draft.dataUrl) return;
          if (draft.removeBg) {
            status.textContent = 'Cleaning light background...';
            draft.cutoutUrl = await AI.createTransparentCutout(draft.dataUrl, 34);
            preview.innerHTML = `<img src="${draft.cutoutUrl}" alt="Cutout preview" style="max-height:240px;margin:0 auto;border-radius:12px;background:repeating-conic-gradient(#eee 0% 25%, #fff 0% 50%) 50% / 14px 14px"/>`;
            status.textContent = 'Cutout ready for Canvas & Virtual Try-On!';
          } else {
            draft.cutoutUrl = draft.dataUrl;
            preview.innerHTML = `<img src="${draft.dataUrl}" alt="Preview" style="max-height:240px;margin:0 auto;border-radius:12px"/>`;
            status.textContent = 'Using original photo.';
          }
        });

        root.querySelector('#uw-cancel').addEventListener('click', close);
        root.querySelector('#uw-save').addEventListener('click', async () => {
          const name = root.querySelector('#uw-name').value.trim();
          if (!name) { toast('Please add an item name'); return; }
          const id = 'w-u-' + Date.now();
          let imgRef = 'assets/items/white_tee.jpg';
          let cutRef = 'assets/cutouts/white_tee.png';
          if (draft.dataUrl) {
            imgRef = await S.saveMedia(id + '-img', draft.dataUrl);
            mediaMap[imgRef] = draft.dataUrl;
            cutRef = draft.removeBg ? await S.saveMedia(id + '-cut', draft.cutoutUrl) : imgRef;
            mediaMap[cutRef] = draft.removeBg ? draft.cutoutUrl : draft.dataUrl;
          }
          state.wardrobe.unshift({
            id,
            name,
            brand: root.querySelector('#uw-brand').value.trim() || 'Personal',
            category: root.querySelector('#uw-cat').value,
            colorName: root.querySelector('#uw-color').value.trim() || 'Neutral',
            colorHex: root.querySelector('#uw-hex').value,
            season: draft.season,
            occasions: draft.occasions,
            price: Number(root.querySelector('#uw-price').value) || 0,
            wears: 0,
            favorite: false,
            image: imgRef,
            cutout: cutRef,
            formality: 2,
            warmth: 2,
            styleTags: state.profile.styleQuiz.aesthetics.slice(0, 2),
            notes: root.querySelector('#uw-notes').value.trim()
          });
          persist();
          close();
          toast(`Added "${name}" to Digital Wardrobe!`);
          if (ui.route !== 'wardrobe') navigate('wardrobe');
          else render();
        });
      }
    });
  }

  function openWardrobeDetailModal(id) {
    const item = state.wardrobe.find(w => w.id === id);
    if (!item) return;
    const cpw = item.price / Math.max(1, item.wears || 0);
    openModal({
      title: item.name,
      large: true,
      bodyHtml: `
        <div class="detail-split">
          <div class="detail-photo"><img src="${esc(imgSrc(item.image))}" alt="${esc(item.name)}" /></div>
          <div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
              <span class="tag-pill tag-teal">${esc(item.category)}</span>
              <span class="tag-pill">${esc(item.brand)}</span>
              <span class="tag-pill"><span class="color-dot" style="background:${esc(item.colorHex)}"></span>${esc(item.colorName)}</span>
            </div>
            <div class="kpi-strip" style="grid-template-columns:repeat(3,1fr);margin:12px 0">
              <div class="kpi-card" style="padding:10px"><div class="kpi-label">Value</div><div class="kpi-val" style="font-size:17px">${fmtPrice(item.price)}</div></div>
              <div class="kpi-card" style="padding:10px"><div class="kpi-label">Wears</div><div class="kpi-val" style="font-size:17px" id="wd-wears-val">${item.wears || 0}</div></div>
              <div class="kpi-card" style="padding:10px"><div class="kpi-label">Cost/Wear</div><div class="kpi-val" style="font-size:17px" id="wd-cpw-val">${fmtPrice(cpw)}</div></div>
            </div>
            <div class="field"><label>Item Name</label><input id="wd-name" value="${esc(item.name)}" /></div>
            <div class="form-grid">
              <div class="field"><label>Brand</label><input id="wd-brand" value="${esc(item.brand)}" /></div>
              <div class="field"><label>Est. Value (USD)</label><input id="wd-price" type="number" min="0" value="${item.price}" /></div>
            </div>
            <div class="field"><label>Notes</label><textarea id="wd-notes">${esc(item.notes || '')}</textarea></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-dark btn-xs" id="wd-log-wear">+ Log Worn Today</button>
              <button type="button" class="btn btn-primary btn-xs" id="wd-power-pairs">Power Pairings</button>
              <button type="button" class="btn btn-soft btn-xs" id="wd-style-this">Style With AI</button>
              <button type="button" class="btn btn-outline btn-xs" id="wd-tryon-this">Virtual Try-On</button>
            </div>
          </div>
        </div>
      `,
      footHtml: `
        <button type="button" class="btn btn-danger btn-sm" id="wd-delete" style="margin-right:auto">Delete</button>
        <button type="button" class="btn btn-primary btn-sm" id="wd-save">Save Changes</button>
      `,
      onMount(root, close) {
        root.querySelector('#wd-log-wear').addEventListener('click', () => {
          item.wears = (item.wears || 0) + 1;
          if (window.ATRICENT_BRAIN) window.ATRICENT_BRAIN.recordOutfitFeedback(state, [item], 'wear', 'Wardrobe');
          root.querySelector('#wd-wears-val').textContent = item.wears;
          root.querySelector('#wd-cpw-val').textContent = fmtPrice(item.price / item.wears);
          persist();
          toast('Logged worn today & trained AI Brain!');
        });
        const ppBtn = root.querySelector('#wd-power-pairs');
        if (ppBtn && window.ATRICENT_V2) ppBtn.addEventListener('click', () => {
          close();
          window.ATRICENT_V2.openPowerPairingsModal(item, v2Ctx());
        });
        root.querySelector('#wd-style-this').addEventListener('click', () => {
          ui.aiLocked = { [item.category]: item.id };
          ui.aiResult = AI.generateOutfit({ wardrobe: state.wardrobe, occasion: ui.outfitsOccasion, weather: ui.aiWeather, locked: ui.aiLocked, quiz: state.profile.styleQuiz, brain: window.ATRICENT_BRAIN?.ensureBrain(state) });
          ui.outfitsMode = 'ai';
          close();
          navigate('outfits');
          toast(`AI Stylist locked onto ${item.name}`);
        });
        root.querySelector('#wd-tryon-this').addEventListener('click', () => {
          close();
          launchTryOnWithIds([item.id]);
        });
        root.querySelector('#wd-delete').addEventListener('click', () => {
          state.wardrobe = state.wardrobe.filter(w => w.id !== id);
          persist();
          close();
          render();
          toast('Removed from wardrobe');
        });
        root.querySelector('#wd-save').addEventListener('click', () => {
          item.name = root.querySelector('#wd-name').value.trim() || item.name;
          item.brand = root.querySelector('#wd-brand').value.trim() || item.brand;
          item.price = Number(root.querySelector('#wd-price').value) || 0;
          item.notes = root.querySelector('#wd-notes').value.trim();
          if (window.ATRICENT_BRAIN) window.ATRICENT_BRAIN.recordTagCorrection(state, item, 1);
          persist();
          close();
          render();
          toast('Item updated & learned by AI Brain');
        });
      }
    });
  }

  function openProductDetailModal(id) {
    const p = D.SEED_SHOP.find(x => x.id === id);
    if (!p) return;
    const match = AI.computeShopMatch(p, state.wardrobe, state.profile.styleQuiz);
    let selectedSize = p.sizes[Math.min(1, p.sizes.length - 1)] || 'One Size';

    openModal({
      title: `${p.brand} — ${p.name}`,
      large: true,
      bodyHtml: `
        <div class="detail-split">
          <div class="detail-photo"><img src="${esc(imgSrc(p.image))}" alt="${esc(p.name)}" /></div>
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
              <span class="score-badge">${match.score}% Wardrobe Match</span>
              <span class="tag-pill">★ ${p.rating} (${p.reviews})</span>
            </div>
            <div style="font-size:24px;font-weight:800;margin-bottom:8px" class="tabular">${fmtPrice(p.price)}</div>
            <p style="font-size:13.5px;color:var(--ink-2);margin:0 0 14px">${esc(p.description)}</p>
            <div style="margin-bottom:14px">
              <strong style="font-size:12px;display:block;margin-bottom:6px">Select Size</strong>
              <div class="pill-strip">
                ${p.sizes.map(sz => `<button type="button" class="chip ${sz === selectedSize ? 'is-active' : ''}" data-pick-size="${esc(sz)}">${esc(sz)}</button>`).join('')}
              </div>
            </div>
            <div style="margin-bottom:14px">
              <strong style="font-size:12px;display:block;margin-bottom:6px">Pairs with ${match.pairCount} items in your wardrobe</strong>
              <div style="display:flex;gap:8px;overflow-x:auto">
                ${match.pairsWith.map(w => `
                  <div style="width:62px;flex-shrink:0;text-align:center">
                    <img src="${esc(imgSrc(w.image))}" alt="${esc(w.name)}" style="width:62px;height:62px;object-fit:cover;border-radius:10px;background:var(--surface)"/>
                    <div style="font-size:10px;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(w.name)}</div>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      `,
      footHtml: `
        <button type="button" class="btn btn-soft btn-sm" id="pd-tryon">Try On</button>
        <button type="button" class="btn btn-outline btn-sm" id="pd-list">${ICONS('bookmark')} Save to List</button>
        <button type="button" class="btn btn-dark btn-sm" id="pd-bag">Add to Bag — ${fmtPrice(p.price)}</button>
      `,
      onMount(root, close) {
        root.querySelectorAll('[data-pick-size]').forEach(btn => {
          btn.addEventListener('click', () => {
            selectedSize = btn.dataset.pickSize;
            root.querySelectorAll('[data-pick-size]').forEach(b => b.classList.toggle('is-active', b === btn));
          });
        });
        root.querySelector('#pd-tryon').addEventListener('click', () => { close(); launchTryOnWithIds([p.id]); });
        root.querySelector('#pd-list').addEventListener('click', () => { close(); openSaveToListModal('product', p.id); });
        root.querySelector('#pd-bag').addEventListener('click', () => { addToBag(p.id, selectedSize); close(); });
      }
    });
  }

  function openPostDetailModal(id) {
    const post = state.posts.find(p => p.id === id);
    if (!post) return;
    const creator = getCreator(post.creatorId);
    openModal({
      title: `${creator.name}'s Look`,
      large: true,
      bodyHtml: `
        <div class="detail-split">
          <div style="border-radius:var(--r-md);overflow:hidden;background:var(--surface);aspect-ratio:4/5">
            <img src="${esc(imgSrc(post.image))}" alt="${esc(post.caption)}" style="width:100%;height:100%;object-fit:cover" />
          </div>
          <div style="display:flex;flex-direction:column;height:100%">
            <div class="creator-row" style="margin-bottom:10px">
              <div class="avatar" style="background:${esc(creator.color)}">${esc(creator.initials)}</div>
              <div class="creator-meta">
                <div class="creator-name">${esc(creator.name)}</div>
                <div class="creator-handle">${esc(creator.handle)} · ${esc(post.timeAgo)}</div>
              </div>
            </div>
            <p style="margin:0 0 12px;font-size:13.5px">${esc(post.caption)}</p>
            <div class="header-actions" style="margin-bottom:14px">
              <button type="button" class="btn btn-soft btn-xs" id="pm-tryon">Try This Look</button>
              <button type="button" class="btn btn-outline btn-xs" id="pm-list">Save to List</button>
            </div>
            <strong style="font-size:12.5px;margin-bottom:6px">Comments (<span id="pm-cc">${post.comments.length}</span>)</strong>
            <div id="pm-comments" style="max-height:240px;overflow-y:auto;margin-bottom:12px">
              ${post.comments.length ? post.comments.map(c => `
                <div class="comment-item">
                  <div class="comment-body"><strong>${esc(c.author)}</strong>${esc(c.text)}<div style="font-size:11px;color:var(--ink-3)">${esc(c.time)}</div></div>
                </div>
              `).join('') : `<div style="font-size:12.5px;color:var(--ink-3);padding:8px 0">Be the first to leave styling feedback!</div>`}
            </div>
            <form id="pm-comment-form" style="display:flex;gap:8px;margin-top:auto">
              <input id="pm-comment-in" placeholder="Share feedback or styling tip..." style="flex:1;padding:9px 12px;border:1px solid var(--border-strong);border-radius:var(--r-pill);outline:none" />
              <button type="submit" class="btn btn-primary btn-sm">Post</button>
            </form>
          </div>
        </div>
      `,
      onMount(root, close) {
        root.querySelector('#pm-tryon').addEventListener('click', () => {
          close();
          launchTryOnWithIds(post.linkedItemIds || []);
        });
        root.querySelector('#pm-list').addEventListener('click', () => {
          close();
          openSaveToListModal('post', post.id);
        });
        root.querySelector('#pm-comment-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const input = root.querySelector('#pm-comment-in');
          const txt = input.value.trim();
          if (!txt) return;
          post.comments.push({ id: 'cm-' + Date.now(), author: state.profile.name, handle: state.profile.handle, text: txt, time: 'Just now' });
          persist();
          input.value = '';
          root.querySelector('#pm-cc').textContent = post.comments.length;
          root.querySelector('#pm-comments').innerHTML = post.comments.map(c => `
            <div class="comment-item">
              <div class="comment-body"><strong>${esc(c.author)}</strong>${esc(c.text)}<div style="font-size:11px;color:var(--ink-3)">${esc(c.time)}</div></div>
            </div>
          `).join('');
          render();
        });
      }
    });
  }

  function openNewPostModal(presetImage = '', presetCaption = '', presetIds = []) {
    let imgData = presetImage || (state.outfits[0] ? state.outfits[0].image : 'assets/looks/look_1.jpg');
    openModal({
      title: 'Share Outfit to Community Feed',
      bodyHtml: `
        <div class="field"><label>Caption</label><textarea id="np-caption" placeholder="Share how you styled this look...">${esc(presetCaption)}</textarea></div>
        <div class="form-grid">
          <div class="field"><label>Occasion</label><select id="np-occ">${D.OCCASIONS.slice(1).map(o => `<option>${esc(o)}</option>`).join('')}</select></div>
          <div class="field"><label>Tags (comma separated)</label><input id="np-tags" value="Minimalist, OOTD" /></div>
        </div>
        <div class="field">
          <label>Upload Photo or Use Saved Look</label>
          <input type="file" accept="image/*" id="np-file" />
        </div>
        <div id="np-preview" style="aspect-ratio:4/5;max-height:260px;margin:0 auto;border-radius:12px;overflow:hidden;background:var(--surface)">
          <img src="${esc(imgSrc(imgData))}" alt="Post preview" style="width:100%;height:100%;object-fit:cover" />
        </div>
      `,
      footHtml: `<button type="button" class="btn btn-primary btn-sm" id="np-submit">Publish Look</button>`,
      onMount(root, close) {
        root.querySelector('#np-file').addEventListener('change', async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          const res = await AI.fileToResizedDataUrl(f, 820, 0.85);
          imgData = res.dataUrl;
          root.querySelector('#np-preview img').src = imgData;
        });
        root.querySelector('#np-submit').addEventListener('click', async () => {
          const caption = root.querySelector('#np-caption').value.trim();
          if (!caption) { toast('Add a short caption first'); return; }
          let ref = imgData;
          if (imgData.startsWith('data:')) {
            ref = await S.saveMedia('post-' + Date.now(), imgData);
            mediaMap[ref] = imgData;
          }
          state.posts.unshift({
            id: 'post-' + Date.now(),
            creatorId: 'self',
            image: ref,
            caption,
            occasion: root.querySelector('#np-occ').value,
            tags: root.querySelector('#np-tags').value.split(',').map(s => s.trim()).filter(Boolean),
            likes: 1,
            liked: true,
            saved: false,
            timeAgo: 'Just now',
            linkedItemIds: presetIds,
            comments: []
          });
          persist();
          close();
          toast('Posted to your local community feed!');
          navigate('feed');
        });
      }
    });
  }

  function openSaveToListModal(type, id) {
    let entry = null;
    if (type === 'post') {
      const p = state.posts.find(x => x.id === id);
      if (p) entry = { type: 'post', id, image: p.image, title: p.caption.slice(0, 34) };
    } else if (type === 'look') {
      const o = state.outfits.find(x => x.id === id);
      if (o) entry = { type: 'look', id, image: o.image, title: o.title };
    } else if (type === 'product') {
      const p = D.SEED_SHOP.find(x => x.id === id);
      if (p) entry = { type: 'product', id, image: p.image, title: p.name };
    }
    if (!entry) return;

    openModal({
      title: 'Save to Inspiration List',
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px">
          ${state.lists.map(list => {
            const exists = list.refs.some(r => r.id === id && r.type === type);
            return `
              <button type="button" class="slot-row" style="width:100%;text-align:left;cursor:pointer" data-pick-list="${esc(list.id)}">
                <img src="${esc(imgSrc(list.refs[0]?.image || entry.image))}" alt="${esc(list.name)}" />
                <div class="slot-row-info">
                  <div class="slot-row-name">${esc(list.name)}</div>
                  <div class="slot-row-cat">${list.refs.length} saved items</div>
                </div>
                <span class="tag-pill ${exists ? 'tag-teal' : ''}">${exists ? 'Saved ✓' : '+ Save'}</span>
              </button>
            `;
          }).join('')}
        </div>
        <div style="display:flex;gap:8px">
          <input id="quick-list-name" placeholder="Create new list name..." style="flex:1;padding:9px 12px;border:1px solid var(--border-strong);border-radius:var(--r-pill);outline:none" />
          <button type="button" class="btn btn-dark btn-sm" id="quick-list-add">Create &amp; Save</button>
        </div>
      `,
      onMount(root, close) {
        root.querySelectorAll('[data-pick-list]').forEach(btn => {
          btn.addEventListener('click', () => {
            const list = state.lists.find(l => l.id === btn.dataset.pickList);
            if (!list) return;
            const idx = list.refs.findIndex(r => r.id === id && r.type === type);
            if (idx >= 0) {
              list.refs.splice(idx, 1);
              toast(`Removed from ${list.name}`);
            } else {
              list.refs.unshift(entry);
              if (type === 'post') {
                const post = state.posts.find(p => p.id === id);
                if (post) post.saved = true;
              }
              toast(`Saved to ${list.name}`);
            }
            persist();
            close();
            render();
          });
        });
        root.querySelector('#quick-list-add').addEventListener('click', () => {
          const name = root.querySelector('#quick-list-name').value.trim();
          if (!name) return;
          state.lists.unshift({ id: 'list-' + Date.now(), name, description: 'Custom inspiration board.', refs: [entry] });
          persist();
          close();
          toast(`Created "${name}" & saved!`);
          render();
        });
      }
    });
  }

  function openNewListModal() {
    openModal({
      title: 'Create New Inspiration List',
      bodyHtml: `
        <div class="field"><label>List Name</label><input id="nl-name" placeholder="e.g. Resort Vacation, Monsoon Layers" /></div>
        <div class="field"><label>Description</label><textarea id="nl-desc" placeholder="What vibe are you collecting?"></textarea></div>
      `,
      footHtml: `<button type="button" class="btn btn-primary btn-sm" id="nl-create">Create List</button>`,
      onMount(root, close) {
        root.querySelector('#nl-create').addEventListener('click', () => {
          const name = root.querySelector('#nl-name').value.trim();
          if (!name) { toast('Enter a list name'); return; }
          state.lists.unshift({ id: 'list-' + Date.now(), name, description: root.querySelector('#nl-desc').value.trim(), refs: [] });
          persist();
          close();
          toast(`Created "${name}"`);
          render();
        });
      }
    });
  }

  function openBagDrawer() {
    const subtotal = state.bag.reduce((s, b) => {
      const p = D.SEED_SHOP.find(x => x.id === b.id);
      return s + (p ? p.price * b.qty : 0);
    }, 0);
    const discount = state.promoApplied === 'ATRICENTFREE' ? subtotal * 0.1 : 0;
    const total = Math.max(0, subtotal - discount);
    const freeShipTarget = 150;
    const shipLeft = Math.max(0, freeShipTarget - subtotal);

    openDrawer({
      title: `Shopping Bag (${state.bag.reduce((s, b) => s + b.qty, 0)})`,
      bodyHtml: state.bag.length === 0 ? `
        <div class="empty-state" style="border:none">
          ${ICONS('bag')}
          <h4>Your bag is empty</h4>
          <p>Browse curated multi-brand picks matched to your Digital Wardrobe.</p>
          <button type="button" class="btn btn-primary btn-sm" id="bag-go-shop">Explore Shop</button>
        </div>
      ` : `
        <div style="background:var(--brand-tint);padding:10px 12px;border-radius:var(--r-sm);font-size:12px;margin-bottom:12px;color:var(--brand-deep);font-weight:600">
          ${shipLeft === 0 ? '✓ You unlocked complimentary express shipping!' : `Add ${fmtPrice(shipLeft)} more for free shipping`}
          <div class="meter-track" style="margin-top:6px;background:#fff"><div class="meter-fill" style="width:${Math.min(100, (subtotal / freeShipTarget) * 100)}%"></div></div>
        </div>
        ${state.bag.map((b, i) => {
          const p = D.SEED_SHOP.find(x => x.id === b.id);
          if (!p) return '';
          return `
            <div class="bag-item">
              <img src="${esc(imgSrc(p.image))}" alt="${esc(p.name)}" />
              <div style="flex:1;min-width:0">
                <div style="font-size:11px;font-weight:700;color:var(--ink-3)">${esc(p.brand)}</div>
                <div style="font-weight:700;font-size:13px">${esc(p.name)}</div>
                <div style="font-size:11.5px;color:var(--ink-2);margin-bottom:6px">Size ${esc(b.size)} · ${fmtPrice(p.price)}</div>
                <div style="display:flex;align-items:center;justify-content:space-between">
                  <div class="qty-stepper">
                    <button type="button" data-bag-dec="${i}">−</button>
                    <span>${b.qty}</span>
                    <button type="button" data-bag-inc="${i}">+</button>
                  </div>
                  <button type="button" class="meta-link" data-bag-rm="${i}" style="color:var(--danger)">Remove</button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
        <div style="display:flex;gap:8px;margin-top:14px">
          <input id="bag-promo" value="${esc(state.promoApplied)}" placeholder="Promo: ATRICENTFREE (10% off)" style="flex:1;padding:8px 12px;border:1px solid var(--border-strong);border-radius:var(--r-pill);font-size:12.5px" />
          <button type="button" class="btn btn-outline btn-xs" id="bag-apply-promo">Apply</button>
        </div>
      `,
      footHtml: state.bag.length ? `
        <div style="width:100%">
          <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px"><span>Subtotal</span><span class="tabular">${fmtPrice(subtotal)}</span></div>
          ${discount > 0 ? `<div style="display:flex;justify-content:space-between;font-size:13px;color:var(--success);margin-bottom:4px"><span>Promo (10%)</span><span class="tabular">−${fmtPrice(discount)}</span></div>` : ''}
          <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:800;margin-bottom:12px"><span>Total (Demo)</span><span class="tabular">${fmtPrice(total)}</span></div>
          <button type="button" class="btn btn-primary btn-full" id="bag-checkout-btn">Place Demo Order (Free)</button>
        </div>
      ` : '',
      onMount(root, close) {
        const goShop = root.querySelector('#bag-go-shop');
        if (goShop) goShop.addEventListener('click', () => { close(); navigate('shop'); });
        root.querySelectorAll('[data-bag-inc]').forEach(b => b.addEventListener('click', () => { state.bag[+b.dataset.bagInc].qty++; persist(); close(); openBagDrawer(); }));
        root.querySelectorAll('[data-bag-dec]').forEach(b => b.addEventListener('click', () => {
          const idx = +b.dataset.bagDec;
          if (state.bag[idx].qty > 1) state.bag[idx].qty--; else state.bag.splice(idx, 1);
          persist(); close(); openBagDrawer();
        }));
        root.querySelectorAll('[data-bag-rm]').forEach(b => b.addEventListener('click', () => { state.bag.splice(+b.dataset.bagRm, 1); persist(); close(); openBagDrawer(); }));
        const promoBtn = root.querySelector('#bag-apply-promo');
        if (promoBtn) promoBtn.addEventListener('click', () => {
          const code = root.querySelector('#bag-promo').value.trim().toUpperCase();
          state.promoApplied = code === 'ATRICENTFREE' ? code : '';
          toast(state.promoApplied ? '10% promo applied!' : 'Try code ATRICENTFREE');
          persist(); close(); openBagDrawer();
        });
        const coBtn = root.querySelector('#bag-checkout-btn');
        if (coBtn) coBtn.addEventListener('click', () => {
          const orderItems = state.bag.map(b => {
            const p = D.SEED_SHOP.find(x => x.id === b.id);
            return { id: b.id, name: p.name, brand: p.brand, qty: b.qty, size: b.size, price: p.price };
          });
          const orderId = 'ATR' + String(Date.now()).slice(-6);
          state.orders.unshift({ id: orderId, date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }), total, items: orderItems });
          state.bag = [];
          state.promoApplied = '';
          persist();
          close();
          openModal({
            title: 'Demo Order Confirmed!',
            bodyHtml: `
              <p style="margin-top:0">Receipt <strong>#${orderId}</strong> has been saved locally (no charge was made).</p>
              <p style="font-size:13px;color:var(--ink-2)">Want to start styling your new pieces right away? Add them straight into your Digital Wardrobe.</p>
            `,
            footHtml: `
              <button type="button" class="btn btn-outline btn-sm" id="ord-done">Done</button>
              <button type="button" class="btn btn-primary btn-sm" id="ord-import">Add Items to Wardrobe</button>
            `,
            onMount(mRoot, mClose) {
              mRoot.querySelector('#ord-done').addEventListener('click', () => { mClose(); render(); });
              mRoot.querySelector('#ord-import').addEventListener('click', () => {
                importOrderToWardrobe(orderId);
                mClose();
                navigate('wardrobe');
              });
            }
          });
        });
      }
    });
  }

  function importOrderToWardrobe(orderId) {
    const ord = state.orders.find(o => o.id === orderId);
    if (!ord) return;
    let added = 0;
    ord.items.forEach(it => {
      const p = D.SEED_SHOP.find(x => x.id === it.id);
      if (!p) return;
      state.wardrobe.unshift({
        id: 'w-ord-' + Date.now() + '-' + added,
        name: p.name, brand: p.brand, category: p.category, colorName: p.colorName, colorHex: p.colorHex,
        season: p.season, occasions: p.occasions, price: p.price, wears: 0, favorite: false,
        image: p.image, cutout: p.cutout, formality: 3, warmth: 2, styleTags: p.styleTags,
        notes: `Imported from order #${orderId}`
      });
      added++;
    });
    persist();
    toast(`Added ${added} item(s) to your Digital Wardrobe!`);
  }

  function openStyleQuizModal() {
    ui.quizStep = 0;
    ui.quizDraft = JSON.parse(JSON.stringify(state.profile.styleQuiz));
    const renderStep = () => {
      const Q = D.QUIZ_CONFIG;
      const steps = [
        {
          title: 'Which style aesthetics feel most like you?',
          sub: 'Select 1 to 3 aesthetics',
          body: `<div class="quiz-grid">${Q.aesthetics.map(a => `
            <button type="button" class="quiz-option ${ui.quizDraft.aesthetics.includes(a.id) ? 'is-selected' : ''}" data-qa="${esc(a.id)}">
              <strong>${esc(a.id)}</strong><span>${esc(a.desc)}</span>
            </button>`).join('')}</div>`
        },
        {
          title: 'Pick your signature color palette',
          sub: 'Guides outfit harmony & shop rankings',
          body: `<div class="quiz-grid">${Q.palettes.map(a => `
            <button type="button" class="quiz-option ${ui.quizDraft.palette === a.id ? 'is-selected' : ''}" data-qp="${esc(a.id)}">
              <strong>${esc(a.id)}</strong><span>${esc(a.desc)}</span>
            </button>`).join('')}</div>`
        },
        {
          title: 'Where do you dress most often?',
          sub: 'Choose all relevant occasions',
          body: `<div class="quiz-grid">${Q.occasions.map(a => `
            <button type="button" class="quiz-option ${ui.quizDraft.occasions.includes(a.id) ? 'is-selected' : ''}" data-qo="${esc(a.id)}">
              <strong>${esc(a.id)}</strong><span>${esc(a.desc)}</span>
            </button>`).join('')}</div>`
        },
        {
          title: 'Preferred silhouette & fit',
          sub: 'Final step',
          body: `<div class="quiz-grid">${Q.fits.map(a => `
            <button type="button" class="quiz-option ${ui.quizDraft.fit === a.id ? 'is-selected' : ''}" data-qf="${esc(a.id)}">
              <strong>${esc(a.id)}</strong><span>${esc(a.desc)}</span>
            </button>`).join('')}</div>`
        }
      ];
      const st = steps[ui.quizStep];
      openModal({
        title: `Style Quiz (${ui.quizStep + 1}/4)`,
        bodyHtml: `
          <div class="quiz-progress">${[0, 1, 2, 3].map(i => `<div class="quiz-bar ${i <= ui.quizStep ? 'is-done' : ''}"></div>`).join('')}</div>
          <h4 style="margin:0 0 3px;font-size:16px">${esc(st.title)}</h4>
          <p style="margin:0 0 14px;font-size:12.5px;color:var(--ink-2)">${esc(st.sub)}</p>
          ${st.body}
        `,
        footHtml: `
          ${ui.quizStep > 0 ? `<button type="button" class="btn btn-outline btn-sm" id="qz-back">Back</button>` : ''}
          <button type="button" class="btn btn-primary btn-sm" id="qz-next">${ui.quizStep === 3 ? 'Save Style Profile' : 'Next →'}</button>
        `,
        onMount(root, close) {
          root.querySelectorAll('[data-qa]').forEach(b => b.addEventListener('click', () => {
            const id = b.dataset.qa;
            const arr = ui.quizDraft.aesthetics;
            if (arr.includes(id)) ui.quizDraft.aesthetics = arr.filter(x => x !== id);
            else if (arr.length < 3) ui.quizDraft.aesthetics.push(id);
            b.classList.toggle('is-selected', ui.quizDraft.aesthetics.includes(id));
          }));
          root.querySelectorAll('[data-qp]').forEach(b => b.addEventListener('click', () => {
            ui.quizDraft.palette = b.dataset.qp;
            root.querySelectorAll('[data-qp]').forEach(x => x.classList.toggle('is-selected', x === b));
          }));
          root.querySelectorAll('[data-qo]').forEach(b => b.addEventListener('click', () => {
            const id = b.dataset.qo;
            const arr = ui.quizDraft.occasions;
            if (arr.includes(id)) ui.quizDraft.occasions = arr.filter(x => x !== id);
            else ui.quizDraft.occasions.push(id);
            b.classList.toggle('is-selected', ui.quizDraft.occasions.includes(id));
          }));
          root.querySelectorAll('[data-qf]').forEach(b => b.addEventListener('click', () => {
            ui.quizDraft.fit = b.dataset.qf;
            root.querySelectorAll('[data-qf]').forEach(x => x.classList.toggle('is-selected', x === b));
          }));
          const back = root.querySelector('#qz-back');
          if (back) back.addEventListener('click', () => { ui.quizStep--; renderStep(); });
          root.querySelector('#qz-next').addEventListener('click', () => {
            if (ui.quizStep < 3) { ui.quizStep++; renderStep(); }
            else {
              ui.quizDraft.completed = true;
              state.profile.styleQuiz = ui.quizDraft;
              ui.aiResult = null;
              persist();
              close();
              toast('Style Profile updated! AI picks refreshed.');
              render();
            }
          });
        }
      });
    };
    renderStep();
  }

  function openEditProfileModal() {
    openModal({
      title: 'Edit Profile',
      bodyHtml: `
        <div class="field"><label>Display Name</label><input id="ep-name" value="${esc(state.profile.name)}" /></div>
        <div class="field"><label>Handle</label><input id="ep-handle" value="${esc(state.profile.handle)}" /></div>
        <div class="field"><label>Bio</label><textarea id="ep-bio">${esc(state.profile.bio)}</textarea></div>
      `,
      footHtml: `<button type="button" class="btn btn-primary btn-sm" id="ep-save">Save Profile</button>`,
      onMount(root, close) {
        root.querySelector('#ep-save').addEventListener('click', () => {
          const name = root.querySelector('#ep-name').value.trim() || state.profile.name;
          state.profile.name = name;
          state.profile.initials = name.split(/\s+/).map(s => s[0]).join('').slice(0, 2).toUpperCase();
          state.profile.handle = root.querySelector('#ep-handle').value.trim() || state.profile.handle;
          state.profile.bio = root.querySelector('#ep-bio').value.trim();
          persist();
          close();
          render();
          toast('Profile updated');
        });
      }
    });
  }

  function v2Ctx() {
    return { state, ui, mediaMap, openModal, toast, esc, imgSrc, fmtPrice, persist, render, navigate, saveAIOutfitToCollection, launchTryOnWithIds };
  }

  function openSmartUpload() {
    if (window.ATRICENT_V2) window.ATRICENT_V2.openBulkUploadModal(v2Ctx());
    else openUploadWardrobeModal();
  }

  function openSettingsModal() {
    const seasons = Object.keys(AI.COLOR_SEASONS || { 'Neutral Autumn': {} });
    const hasDemo = state.wardrobe.some(i => i.isDemo);
    openModal({
      title: 'Settings, AI Engine & Local Data',
      bodyHtml: `
        <p style="margin-top:0;font-size:12.5px;color:var(--ink-2)">Everything stays 100% private in your phone's browser storage (localStorage + IndexedDB).</p>

        <div class="insight-box" style="margin-bottom:12px">
          <h4>AI Clothing Identifier &amp; Stylist Engine</h4>
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600;margin-bottom:6px;cursor:pointer">
            <input type="checkbox" id="st-clip" ${state.aiSettings?.useClipZeroShot ? 'checked' : ''} />
            Enable Zero-Shot CLIP Fashion AI (~85MB once · Western + Indian wear)
          </label>
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600;margin-bottom:8px;cursor:pointer">
            <input type="checkbox" id="st-neural" ${state.aiSettings?.useNeuralVision !== false ? 'checked' : ''} />
            Enable fast MobileNet v2 Neural AI (Free fallback)
          </label>
          <div class="field" style="margin:0 0 8px">
            <label>Optional Cloud Vision Provider (your own key, local-only)</label>
            <select id="st-provider">
              <option value="auto" ${(state.aiSettings?.provider || 'auto') === 'auto' ? 'selected' : ''}>Auto (use any saved key, else on-device AI)</option>
              <option value="gemini" ${state.aiSettings?.provider === 'gemini' ? 'selected' : ''}>Google Gemini 2.5 Flash</option>
              <option value="openai" ${state.aiSettings?.provider === 'openai' ? 'selected' : ''}>OpenAI GPT-4o mini</option>
              <option value="openrouter" ${state.aiSettings?.provider === 'openrouter' ? 'selected' : ''}>OpenRouter (Free/Vision Models)</option>
            </select>
          </div>
          <div class="field" style="margin:0 0 6px">
            <label>Gemini API Key (optional)</label>
            <input type="password" id="st-gemini" value="${esc(state.aiSettings?.geminiApiKey || '')}" placeholder="Leave blank to stay 100% free on-device" autocomplete="off" />
          </div>
          <div class="field" style="margin:0 0 6px">
            <label>OpenAI API Key (optional)</label>
            <input type="password" id="st-openai" value="${esc(state.aiSettings?.openaiApiKey || '')}" placeholder="Optional sk-..." autocomplete="off" />
          </div>
          <div class="field" style="margin:0">
            <label>OpenRouter API Key (optional)</label>
            <input type="password" id="st-openrouter" value="${esc(state.aiSettings?.openrouterApiKey || '')}" placeholder="Optional sk-or-..." autocomplete="off" />
            <div style="font-size:11px;color:var(--ink-3)">Keys stay strictly in this phone's browser storage.</div>
          </div>
          <div class="field" style="margin:10px 0 0">
            <label>Personal Color Season</label>
            <select id="st-cseason">
              ${seasons.map(sn => `<option ${state.colorSeason === sn ? 'selected' : ''}>${esc(sn)}</option>`).join('')}
            </select>
          </div>
          <button type="button" class="btn btn-primary btn-sm btn-full" id="st-save-ai" style="margin-top:10px">Save AI Settings</button>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px">
          <button type="button" class="btn btn-outline btn-full btn-sm" id="st-currency">Switch Currency (Current: ${state.currency === 'INR' ? 'INR ₹' : 'USD $'})</button>
          <button type="button" class="btn btn-outline btn-full btn-sm" id="st-quiz">Retake Style Quiz</button>
          <button type="button" class="btn btn-outline btn-full btn-sm" id="st-demo-toggle">${hasDemo ? 'Clear Demo Clothes (Keep Only Mine)' : 'Restore Demo Clothes'}</button>
          <button type="button" class="btn btn-soft btn-full btn-sm" id="st-export">${ICONS('download')} Export Backup JSON</button>
          <label class="btn btn-outline btn-full btn-sm" style="cursor:pointer">
            <input type="file" accept=".json,application/json" id="st-import" hidden />
            Import Backup JSON
          </label>
          <button type="button" class="btn btn-danger btn-full btn-sm" id="st-reset">Reset All to Fresh Demo</button>
        </div>
      `,
      onMount(root, close) {
        root.querySelector('#st-save-ai').addEventListener('click', () => {
          state.aiSettings = {
            provider: root.querySelector('#st-provider').value,
            useClipZeroShot: root.querySelector('#st-clip').checked,
            useNeuralVision: root.querySelector('#st-neural').checked,
            geminiApiKey: root.querySelector('#st-gemini').value.trim(),
            openaiApiKey: root.querySelector('#st-openai').value.trim(),
            openrouterApiKey: root.querySelector('#st-openrouter').value.trim()
          };
          state.colorSeason = root.querySelector('#st-cseason').value;
          ui.aiResult = null; ui.multiLooks = null; ui.dailyLook = null;
          persist(); close(); render();
          toast('Saved AI engine & color season settings!');
        });
        root.querySelector('#st-demo-toggle').addEventListener('click', () => {
          if (hasDemo) {
            state.wardrobe = state.wardrobe.filter(i => !i.isDemo);
            state.myClothesOnly = false;
            toast('Cleared demo items — showing your closet!');
          } else {
            const demoIds = new Set(state.wardrobe.map(i => i.id));
            D.SEED_WARDROBE.forEach(d => { if (!demoIds.has(d.id)) state.wardrobe.push({ ...JSON.parse(JSON.stringify(d)), isDemo: true }); });
            toast('Restored 14 demo wardrobe items');
          }
          ui.aiResult = null; ui.multiLooks = null;
          persist(); close(); render();
        });
        root.querySelector('#st-currency').addEventListener('click', () => {
          state.currency = state.currency === 'USD' ? 'INR' : 'USD';
          persist(); close(); render(); toast(`Switched to ${state.currency}`);
        });
        root.querySelector('#st-quiz').addEventListener('click', () => { close(); openStyleQuizModal(); });
        root.querySelector('#st-export').addEventListener('click', () => {
          const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'atricent-backup.json';
          a.click();
          toast('Exported atricent-backup.json');
        });
        root.querySelector('#st-import').addEventListener('change', async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          try {
            const parsed = JSON.parse(await file.text());
            state = { ...S.createDefaultState(), ...parsed };
            persist(); close(); render(); toast('Backup restored!');
          } catch {
            toast('Invalid backup file');
          }
        });
        root.querySelector('#st-reset').addEventListener('click', async () => {
          state = await S.resetAll();
          mediaMap = {};
          ui.aiResult = null; ui.multiLooks = null;
          ui.canvasItems = [];
          ui.tryonLayers = [];
          close(); render(); toast('Reset to fresh demo wardrobe');
        });
      }
    });
  }

  // ==================== ACTIONS ====================
  function addToBag(productId, size = 'M') {
    const existing = state.bag.find(b => b.id === productId && b.size === size);
    if (existing) existing.qty++;
    else state.bag.push({ id: productId, size, qty: 1 });
    persist();
    toast('Added to Shopping Bag');
    if (ui.route === 'shop') render();
  }

  function addGarmentToCanvas(it, idx = ui.canvasItems.length) {
    const catPos = {
      Outerwear: { x: 34, y: 36, w: 46 },
      Tops: { x: 64, y: 28, w: 36 },
      Dresses: { x: 38, y: 44, w: 38 },
      Bottoms: { x: 62, y: 58, w: 38 },
      Shoes: { x: 32, y: 80, w: 30 },
      Accessories: { x: 70, y: 79, w: 26 }
    }[it.category] || { x: 40 + (idx % 3) * 14, y: 35 + (idx % 3) * 15, w: 36 };

    const uid = 'cn-' + Date.now() + '-' + Math.floor(Math.random() * 999);
    ui.canvasItems.push({
      uid, refId: it.id, name: it.name, src: it.cutout || it.image,
      x: catPos.x + (Math.random() * 4 - 2),
      y: catPos.y + (Math.random() * 4 - 2),
      w: catPos.w,
      angle: Math.round(Math.random() * 8 - 4),
      z: ui.canvasItems.length + 1
    });
    ui.canvasSelectedUid = uid;
  }

  function autoArrangeCanvas() {
    const slots = [
      { x: 32, y: 34, w: 46, a: -3 },
      { x: 67, y: 27, w: 34, a: 4 },
      { x: 61, y: 58, w: 38, a: 2 },
      { x: 30, y: 79, w: 30, a: -4 },
      { x: 68, y: 80, w: 26, a: 5 }
    ];
    ui.canvasItems.forEach((n, i) => {
      const s = slots[i % slots.length];
      n.x = s.x; n.y = s.y; n.w = s.w; n.angle = s.a; n.z = i + 1;
    });
    render();
  }

  function addGarmentToTryOn(it) {
    const presets = {
      Outerwear: { x: 50, y: 37, scale: 52, z: 3 },
      Tops: { x: 50, y: 34, scale: 42, z: 2 },
      Dresses: { x: 50, y: 46, scale: 44, z: 2 },
      Bottoms: { x: 50, y: 63, scale: 39, z: 1 },
      Shoes: { x: 50, y: 88, scale: 30, z: 4 },
      Accessories: { x: 70, y: 54, scale: 26, z: 5 }
    }[it.category] || { x: 50, y: 42, scale: 38, z: 2 };

    const uid = 'tl-' + Date.now() + '-' + Math.floor(Math.random() * 999);
    ui.tryonLayers.push({
      uid, refId: it.id, name: it.name, category: it.category, src: it.cutout || it.image,
      x: presets.x, y: presets.y, scale: presets.scale, angle: 0,
      opacity: 1, blend: 'normal', flip: false, z: presets.z
    });
    ui.tryonSelectedUid = uid;
  }

  function launchTryOnWithIds(ids) {
    ui.tryonLayers = [];
    ids.forEach(id => {
      const it = findAnyGarment(id);
      if (it) addGarmentToTryOn(it);
    });
    navigate('tryon');
    toast('Loaded pieces into Virtual Try-On!');
  }

  async function renderCompositeCanvas(nodes, w, h, bgA, bgB, baseImgSrc = '') {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, bgA); grad.addColorStop(1, bgB);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (baseImgSrc) {
      try {
        const bimg = await loadImg(baseImgSrc);
        const sc = Math.max(w / bimg.width, h / bimg.height);
        const dw = bimg.width * sc, dh = bimg.height * sc;
        ctx.drawImage(bimg, (w - dw) / 2, (h - dh) / 2, dw, dh);
      } catch {}
    }

    const ordered = [...nodes].sort((a, b) => (a.z || 0) - (b.z || 0));
    for (const n of ordered) {
      try {
        const im = await loadImg(imgSrc(n.src));
        const targetW = w * ((n.w || n.scale || 35) / 100);
        const targetH = targetW * (im.height / Math.max(1, im.width));
        ctx.save();
        ctx.globalAlpha = n.opacity ?? 1;
        ctx.globalCompositeOperation = n.blend === 'multiply' ? 'multiply' : 'source-over';
        ctx.translate(w * (n.x / 100), h * (n.y / 100));
        ctx.rotate(((n.angle || 0) * Math.PI) / 180);
        if (n.flip) ctx.scale(-1, 1);
        ctx.shadowColor = 'rgba(20,24,26,0.16)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 8;
        ctx.drawImage(im, -targetW / 2, -targetH / 2, targetW, targetH);
        ctx.restore();
      } catch {}
    }
    return cv.toDataURL('image/png');
  }

  function loadImg(src) {
    return new Promise((res, rej) => {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = src;
    });
  }

  async function saveAIOutfitToCollection(res) {
    const bd = CANVAS_BACKDROPS[0];
    const slots = [
      { x: 30, y: 34, w: 46, a: -3 },
      { x: 67, y: 26, w: 35, a: 4 },
      { x: 60, y: 58, w: 38, a: 2 },
      { x: 29, y: 78, w: 31, a: -4 },
      { x: 68, y: 79, w: 26, a: 5 }
    ];
    const nodes = res.items.map((it, i) => ({
      src: it.cutout || it.image,
      x: slots[i % slots.length].x, y: slots[i % slots.length].y,
      w: slots[i % slots.length].w, angle: slots[i % slots.length].a, z: i + 1
    }));
    const png = await renderCompositeCanvas(nodes, 640, 800, bd.hexA, bd.hexB);
    const id = 'o-' + Date.now();
    const imgRef = await S.saveMedia(id, png);
    mediaMap[imgRef] = png;
    state.outfits.unshift({
      id, title: res.title, occasion: res.occasion, season: res.weather === 'warm' ? 'Summer' : res.weather === 'cool' ? 'Autumn' : 'Spring',
      score: res.score, image: imgRef, itemIds: res.itemIds, notes: res.explanation, source: 'AI-Stylist', createdAt: new Date().toISOString().slice(0, 10)
    });
    persist();
    render();
    toast('Saved look to Outfits & Profile!');
  }

  // Generic pointer-drag binder for both Canvas Builder & Virtual Try-On
  function bindStageDrag(stageEl, nodeAttr, list, onSelect, onEnd) {
    if (!stageEl) return;
    let dragging = null;
    stageEl.addEventListener('pointerdown', (e) => {
      const nodeEl = e.target.closest(`[${nodeAttr}]`);
      if (!nodeEl) {
        onSelect(null);
        return;
      }
      const uid = nodeEl.getAttribute(nodeAttr);
      const item = list.find(x => x.uid === uid);
      if (!item) return;
      onSelect(uid);
      const rect = stageEl.getBoundingClientRect();
      dragging = { item, el: nodeEl, rect, startX: e.clientX, startY: e.clientY, origX: item.x, origY: item.y };
      nodeEl.setPointerCapture(e.pointerId);
    });
    stageEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = ((e.clientX - dragging.startX) / dragging.rect.width) * 100;
      const dy = ((e.clientY - dragging.startY) / dragging.rect.height) * 100;
      dragging.item.x = Math.max(4, Math.min(96, dragging.origX + dx));
      dragging.item.y = Math.max(4, Math.min(96, dragging.origY + dy));
      dragging.el.style.left = dragging.item.x + '%';
      dragging.el.style.top = dragging.item.y + '%';
    });
    stageEl.addEventListener('pointerup', () => {
      if (dragging) { dragging = null; if (onEnd) onEnd(); }
    });
  }

  // ==================== EVENT BINDING ====================
  function bindViewEvents() {
    const root = document.getElementById('view-root');

    // Feed switches & actions
    root.querySelectorAll('[data-feed-mode]').forEach(b => b.addEventListener('click', () => { ui.feedMode = b.dataset.feedMode; render(); }));
    root.querySelectorAll('[data-feed-filter]').forEach(b => b.addEventListener('click', () => { ui.feedFilter = b.dataset.feedFilter; render(); }));
    root.querySelectorAll('[data-open-quiz]').forEach(b => b.addEventListener('click', openStyleQuizModal));
    const newPostBtn = root.querySelector('#new-post-btn') || root.querySelector('#profile-new-post');
    if (newPostBtn) newPostBtn.addEventListener('click', () => openNewPostModal());

    root.querySelectorAll('[data-like-post]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const post = state.posts.find(p => p.id === b.dataset.likePost);
      if (!post) return;
      post.liked = !post.liked;
      post.likes += post.liked ? 1 : -1;
      persist(); render();
    }));

    root.querySelectorAll('[data-toggle-follow]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const cr = state.creators.find(c => c.id === b.dataset.toggleFollow);
      if (!cr) return;
      cr.following = !cr.following;
      toast(cr.following ? `Following ${cr.name}` : `Unfollowed ${cr.name}`);
      persist(); render();
    }));

    root.querySelectorAll('[data-open-post]').forEach(el => el.addEventListener('click', (e) => {
      if (e.target.closest('[data-tryon-outfit-ids]')) return;
      openPostDetailModal(el.dataset.openPost);
    }));

    root.querySelectorAll('[data-save-to-list-type]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      openSaveToListModal(b.dataset.saveToListType, b.dataset.saveToListId);
    }));

    root.querySelectorAll('[data-tryon-outfit-ids]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const ids = b.dataset.tryonOutfitIds.split(',').filter(Boolean);
      launchTryOnWithIds(ids);
    }));

    // Shop filters & product cards
    root.querySelectorAll('[data-shop-cat]').forEach(b => b.addEventListener('click', () => { ui.shopCategory = b.dataset.shopCat; render(); }));
    const brandSel = root.querySelector('#shop-brand-sel');
    if (brandSel) brandSel.addEventListener('change', () => { ui.shopBrand = brandSel.value; render(); });
    const priceSel = root.querySelector('#shop-price-sel');
    if (priceSel) priceSel.addEventListener('change', () => { ui.shopPrice = priceSel.value; render(); });
    const sortSel = root.querySelector('#shop-sort-sel');
    if (sortSel) sortSel.addEventListener('change', () => { ui.shopSort = sortSel.value; render(); });
    const resetShop = root.querySelector('#reset-shop-filters');
    if (resetShop) resetShop.addEventListener('click', () => { ui.shopCategory = 'All'; ui.shopBrand = 'All'; ui.shopPrice = 'all'; ui.search = ''; document.getElementById('global-search').value = ''; render(); });
    const shopBag = root.querySelector('#shop-open-bag-btn');
    if (shopBag) shopBag.addEventListener('click', openBagDrawer);

    root.querySelectorAll('[data-toggle-wish]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = b.dataset.toggleWish;
      if (state.wishlist.includes(id)) state.wishlist = state.wishlist.filter(x => x !== id);
      else state.wishlist.push(id);
      persist(); render();
    }));

    root.querySelectorAll('[data-open-product]').forEach(el => el.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      openProductDetailModal(el.dataset.openProduct);
    }));
    root.querySelectorAll('[data-tryon-id]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation(); launchTryOnWithIds([b.dataset.tryonId]);
    }));
    root.querySelectorAll('[data-add-bag]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation(); addToBag(b.dataset.addBag, 'M');
    }));

    // Wardrobe v2
    root.querySelectorAll('#wardrobe-upload-btn, #empty-upload-btn').forEach(b => b.addEventListener('click', openSmartUpload));
    const wIns = root.querySelector('#w-insights-btn');
    if (wIns && window.ATRICENT_V2) wIns.addEventListener('click', () => window.ATRICENT_V2.openInsightsModal(v2Ctx()));
    const wMyOnly = root.querySelector('#w-my-only-btn');
    if (wMyOnly) wMyOnly.addEventListener('click', () => {
      state.myClothesOnly = !state.myClothesOnly;
      ui.aiResult = null; ui.multiLooks = null;
      persist(); render();
      toast(state.myClothesOnly ? 'Showing your uploaded clothes only (falls back to demo until you upload)' : 'Showing full wardrobe');
    });
    const wClrDemo = root.querySelector('#w-clear-demo-btn');
    if (wClrDemo) wClrDemo.addEventListener('click', () => {
      state.wardrobe = state.wardrobe.filter(i => !i.isDemo);
      state.myClothesOnly = false;
      ui.aiResult = null; ui.multiLooks = null;
      persist(); render(); toast('Demo items cleared — upload your real clothes anytime!');
    });
    const wResDemo = root.querySelector('#w-restore-demo-btn');
    if (wResDemo) wResDemo.addEventListener('click', () => {
      const ids = new Set(state.wardrobe.map(i => i.id));
      D.SEED_WARDROBE.forEach(d => { if (!ids.has(d.id)) state.wardrobe.push({ ...JSON.parse(JSON.stringify(d)), isDemo: true }); });
      ui.aiResult = null; ui.multiLooks = null;
      persist(); render(); toast('Restored 14 demo wardrobe items');
    });
    const wgSel = root.querySelector('#w-group-sel');
    if (wgSel) wgSel.addEventListener('change', () => { ui.wardrobeGroup = wgSel.value; render(); });
    root.querySelectorAll('[data-w-cat]').forEach(b => b.addEventListener('click', () => { ui.wardrobeCategory = b.dataset.wCat; render(); }));
    const wsSel = root.querySelector('#w-season-sel');
    if (wsSel) wsSel.addEventListener('change', () => { ui.wardrobeSeason = wsSel.value; render(); });
    const woSel = root.querySelector('#w-sort-sel');
    if (woSel) woSel.addEventListener('change', () => { ui.wardrobeSort = woSel.value; render(); });
    root.querySelectorAll('[data-toggle-fav]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const it = state.wardrobe.find(w => w.id === b.dataset.toggleFav);
      if (it) { it.favorite = !it.favorite; persist(); render(); }
    }));
    root.querySelectorAll('[data-open-item]').forEach(el => el.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      openWardrobeDetailModal(el.dataset.openItem);
    }));

    // Outfits & AI v2
    const wxBtn = root.querySelector('#open-weather-btn');
    if (wxBtn && window.ATRICENT_V2) wxBtn.addEventListener('click', () => window.ATRICENT_V2.openWeatherModal(v2Ctx()));
    if (window.ATRICENT_V2) window.ATRICENT_V2.bindV2Events(root, v2Ctx());
    root.querySelectorAll('[data-outfits-mode]').forEach(b => b.addEventListener('click', () => { ui.outfitsMode = b.dataset.outfitsMode; render(); }));
    root.querySelectorAll('[data-ai-occ]').forEach(b => b.addEventListener('click', () => {
      ui.outfitsOccasion = b.dataset.aiOcc;
      if (ui.outfitsMode === 'ai') ui.aiResult = null;
      render();
    }));
    root.querySelectorAll('[data-ai-weather]').forEach(b => b.addEventListener('click', () => {
      ui.aiWeather = b.dataset.aiWeather;
      ui.aiResult = null;
      render();
    }));
    const aiForm = root.querySelector('#ai-prompt-form');
    if (aiForm) aiForm.addEventListener('submit', (e) => {
      e.preventDefault();
      ui.aiPrompt = root.querySelector('#ai-prompt-input').value.trim();
      const pool = window.ATRICENT_V2 ? window.ATRICENT_V2.activeWardrobe(state) : state.wardrobe;
      ui.aiResult = AI.generateOutfit({ wardrobe: pool, occasion: ui.outfitsOccasion, weather: ui.aiWeather, isRain: Boolean(state.weather?.isRain), locked: ui.aiLocked, quiz: state.profile.styleQuiz, prompt: ui.aiPrompt, colorSeason: state.colorSeason, brain: window.ATRICENT_BRAIN?.ensureBrain(state) });
      render();
      toast('Ranked a fresh look!');
    });
    const shufBtn = root.querySelector('#ai-shuffle-btn');
    if (shufBtn) shufBtn.addEventListener('click', () => {
      const pool = window.ATRICENT_V2 ? window.ATRICENT_V2.activeWardrobe(state) : state.wardrobe;
      ui.aiResult = AI.generateOutfit({ wardrobe: pool, occasion: ui.outfitsOccasion, weather: ui.aiWeather, isRain: Boolean(state.weather?.isRain), locked: ui.aiLocked, quiz: state.profile.styleQuiz, prompt: ui.aiPrompt, colorSeason: state.colorSeason, brain: window.ATRICENT_BRAIN?.ensureBrain(state) });
      render();
    });
    const likeAiBtn = root.querySelector('#ai-like-btn');
    if (likeAiBtn && ui.aiResult) likeAiBtn.addEventListener('click', () => {
      if (window.ATRICENT_BRAIN) window.ATRICENT_BRAIN.recordOutfitFeedback(state, ui.aiResult.items, 'like', ui.aiResult.occasion);
      persist(); render(); toast('Loved! AI Brain boosted this style.');
    });
    const skipAiBtn = root.querySelector('#ai-skip-btn');
    if (skipAiBtn && ui.aiResult) skipAiBtn.addEventListener('click', () => {
      const prevIds = new Set(ui.aiResult.itemIds.slice(0, 2));
      if (window.ATRICENT_BRAIN) window.ATRICENT_BRAIN.recordOutfitFeedback(state, ui.aiResult.items, 'dislike', ui.aiResult.occasion);
      const pool = window.ATRICENT_V2 ? window.ATRICENT_V2.activeWardrobe(state) : state.wardrobe;
      ui.aiResult = AI.generateOutfit({ wardrobe: pool, occasion: ui.outfitsOccasion, weather: ui.aiWeather, isRain: Boolean(state.weather?.isRain), locked: ui.aiLocked, quiz: state.profile.styleQuiz, prompt: ui.aiPrompt, colorSeason: state.colorSeason, brain: window.ATRICENT_BRAIN?.ensureBrain(state), excludeIds: prevIds });
      persist(); render(); toast('Skipped & learned — refreshed look!');
    });
    const saveAiBtn = root.querySelector('#ai-save-outfit-btn');
    if (saveAiBtn) saveAiBtn.addEventListener('click', () => {
      if (window.ATRICENT_BRAIN && ui.aiResult) window.ATRICENT_BRAIN.recordOutfitFeedback(state, ui.aiResult.items, 'save', ui.aiResult.occasion);
      saveAIOutfitToCollection(ui.aiResult);
    });
    const toCanvasBtn = root.querySelector('#ai-to-canvas-btn');
    if (toCanvasBtn) toCanvasBtn.addEventListener('click', () => {
      ui.canvasItems = [];
      ui.aiResult.items.forEach((it, idx) => addGarmentToCanvas(it, idx));
      autoArrangeCanvas();
      ui.outfitsMode = 'canvas';
      render();
      toast('Loaded onto flat-lay canvas!');
    });
    const toTryBtn = root.querySelector('#ai-to-tryon-btn');
    if (toTryBtn) toTryBtn.addEventListener('click', () => launchTryOnWithIds(ui.aiResult.itemIds));
    const wornBtn = root.querySelector('#ai-log-worn-btn');
    if (wornBtn) wornBtn.addEventListener('click', () => {
      ui.aiResult.items.forEach(it => {
        const w = state.wardrobe.find(x => x.id === it.id);
        if (w) w.wears = (w.wears || 0) + 1;
      });
      if (window.ATRICENT_BRAIN) window.ATRICENT_BRAIN.recordOutfitFeedback(state, ui.aiResult.items, 'wear', ui.aiResult.occasion);
      persist();
      toast('Logged wear count & trained AI Brain!');
    });
    root.querySelectorAll('[data-lock-cat]').forEach(b => b.addEventListener('click', () => {
      const cat = b.dataset.lockCat, id = b.dataset.lockId;
      if (ui.aiLocked[cat] === id) delete ui.aiLocked[cat];
      else ui.aiLocked[cat] = id;
      render();
    }));

    // Canvas Builder
    root.querySelectorAll('[data-canvas-bg]').forEach(b => b.addEventListener('click', () => { ui.canvasBackdrop = b.dataset.canvasBg; render(); }));
    root.querySelectorAll('[data-cpick-src]').forEach(b => b.addEventListener('click', () => { ui.canvasPickerSource = b.dataset.cpickSrc; render(); }));
    root.querySelectorAll('[data-canvas-add]').forEach(b => b.addEventListener('click', () => {
      const it = findAnyGarment(b.dataset.canvasAdd);
      if (it) { addGarmentToCanvas(it); render(); }
    }));
    const cAuto = root.querySelector('#canvas-auto-arrange');
    if (cAuto) cAuto.addEventListener('click', autoArrangeCanvas);
    const cClr = root.querySelector('#canvas-clear');
    if (cClr) cClr.addEventListener('click', () => { ui.canvasItems = []; ui.canvasSelectedUid = null; render(); });
    const cSave = root.querySelector('#canvas-save-btn');
    if (cSave) cSave.addEventListener('click', async () => {
      if (!ui.canvasItems.length) { toast('Add at least one item to your canvas'); return; }
      const bd = CANVAS_BACKDROPS.find(b => b.id === ui.canvasBackdrop) || CANVAS_BACKDROPS[0];
      const png = await renderCompositeCanvas(ui.canvasItems, 640, 800, bd.hexA, bd.hexB);
      const id = 'o-cv-' + Date.now();
      const imgRef = await S.saveMedia(id, png);
      mediaMap[imgRef] = png;
      state.outfits.unshift({
        id, title: 'Custom Flat-Lay #' + (state.outfits.length + 1), occasion: ui.outfitsOccasion === 'All' ? 'Summer Casual' : ui.outfitsOccasion,
        season: 'Spring', score: 95, image: imgRef, itemIds: ui.canvasItems.map(n => n.refId),
        notes: 'Hand-styled on the Atricent Outfit Canvas.', source: 'Create Yourself!', createdAt: new Date().toISOString().slice(0, 10)
      });
      persist();
      ui.outfitsMode = 'saved';
      render();
      toast('Saved custom canvas outfit!');
    });

    const boardEl = root.querySelector('#canvas-board');
    bindStageDrag(boardEl, 'data-canvas-node', ui.canvasItems, (uid) => {
      if (ui.canvasSelectedUid !== uid) { ui.canvasSelectedUid = uid; render(); }
    });
    const csSize = root.querySelector('#canvas-sel-size');
    if (csSize) csSize.addEventListener('input', () => {
      const s = ui.canvasItems.find(n => n.uid === ui.canvasSelectedUid);
      if (s) { s.w = +csSize.value; const el = root.querySelector(`[data-canvas-node="${s.uid}"]`); if (el) el.style.width = s.w + '%'; }
    });
    const csAng = root.querySelector('#canvas-sel-angle');
    if (csAng) csAng.addEventListener('input', () => {
      const s = ui.canvasItems.find(n => n.uid === ui.canvasSelectedUid);
      if (s) { s.angle = +csAng.value; const el = root.querySelector(`[data-canvas-node="${s.uid}"]`); if (el) el.style.transform = `translate(-50%,-50%) rotate(${s.angle}deg)`; }
    });
    const csFront = root.querySelector('#canvas-sel-front');
    if (csFront) csFront.addEventListener('click', () => {
      const s = ui.canvasItems.find(n => n.uid === ui.canvasSelectedUid);
      if (s) { s.z = Math.max(0, ...ui.canvasItems.map(x => x.z)) + 1; render(); }
    });
    const csBack = root.querySelector('#canvas-sel-back');
    if (csBack) csBack.addEventListener('click', () => {
      const s = ui.canvasItems.find(n => n.uid === ui.canvasSelectedUid);
      if (s) { s.z = Math.max(1, Math.min(...ui.canvasItems.map(x => x.z)) - 1); render(); }
    });
    const csRem = root.querySelector('#canvas-sel-remove');
    if (csRem) csRem.addEventListener('click', () => {
      ui.canvasItems = ui.canvasItems.filter(n => n.uid !== ui.canvasSelectedUid);
      ui.canvasSelectedUid = null; render();
    });

    // Fit Check
    const fcFile = root.querySelector('#fitcheck-file');
    if (fcFile) fcFile.addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const { dataUrl } = await AI.fileToResizedDataUrl(f, 700, 0.85);
      ui.fitCheckPhoto = dataUrl;
      ui.fitCheckResult = await AI.analyzeFitCheck(dataUrl, state.wardrobe, D.SEED_SHOP);
      render();
      toast('Fit Check complete!');
    });
    root.querySelectorAll('[data-fitcheck-sample]').forEach(b => b.addEventListener('click', async () => {
      try {
        ui.fitCheckPhoto = b.dataset.fitcheckSample;
        ui.fitCheckResult = await AI.analyzeFitCheck(imgSrc(ui.fitCheckPhoto), state.wardrobe, D.SEED_SHOP);
        render();
        toast('Analyzed sample look!');
      } catch (err) {
        console.error('Fit Check error:', err);
        toast('Could not analyze photo — try uploading a JPG or PNG.');
      }
    }));

    // Saved Outfits actions
    root.querySelectorAll('[data-share-outfit]').forEach(b => b.addEventListener('click', () => {
      const o = state.outfits.find(x => x.id === b.dataset.shareOutfit);
      if (o) openNewPostModal(o.image, `Styled "${o.title}" for ${o.occasion}. ${o.notes || ''}`, o.itemIds || []);
    }));
    root.querySelectorAll('[data-del-outfit]').forEach(b => b.addEventListener('click', () => {
      state.outfits = state.outfits.filter(x => x.id !== b.dataset.delOutfit);
      persist(); render(); toast('Outfit deleted');
    }));

    // Try-On Studio
    const tpIn = root.querySelector('#tryon-photo-input');
    if (tpIn) tpIn.addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const { dataUrl } = await AI.fileToResizedDataUrl(f, 840, 0.85);
      const ref = await S.saveMedia('tryon-user', dataUrl);
      mediaMap[ref] = dataUrl;
      state.tryonUserPhoto = ref;
      ui.tryonModel = 'user';
      persist(); render();
      toast('Photo saved privately in this browser!');
    });
    root.querySelectorAll('[data-tryon-model]').forEach(b => b.addEventListener('click', () => { ui.tryonModel = b.dataset.tryonModel; render(); }));
    root.querySelectorAll('[data-tpick-src]').forEach(b => b.addEventListener('click', () => { ui.tryonPickerSource = b.dataset.tpickSrc; render(); }));
    root.querySelectorAll('[data-tryon-add]').forEach(b => b.addEventListener('click', () => {
      const it = findAnyGarment(b.dataset.tryonAdd);
      if (it) { addGarmentToTryOn(it); render(); }
    }));
    const tcTog = root.querySelector('#tryon-compare-toggle');
    if (tcTog) tcTog.addEventListener('click', () => { ui.tryonCompare = !ui.tryonCompare; render(); });
    const tcSplit = root.querySelector('#tryon-split-range');
    if (tcSplit) tcSplit.addEventListener('input', () => {
      ui.tryonSplit = +tcSplit.value;
      const mask = root.querySelector('#tryon-clip-mask');
      if (mask) mask.style.clipPath = `inset(0 0 0 ${ui.tryonSplit}%)`;
      const div = root.querySelector('.compare-divider');
      if (div) div.style.left = ui.tryonSplit + '%';
    });
    const tClear = root.querySelector('#tryon-clear-layers');
    if (tClear) tClear.addEventListener('click', () => { ui.tryonLayers = []; ui.tryonSelectedUid = null; render(); });
    const tStage = root.querySelector('#tryon-stage');
    bindStageDrag(tStage, 'data-tryon-node', ui.tryonLayers, (uid) => {
      if (ui.tryonSelectedUid !== uid) { ui.tryonSelectedUid = uid; render(); }
    });
    const tDel = root.querySelector('#tryon-del-layer');
    if (tDel) tDel.addEventListener('click', () => { ui.tryonLayers = ui.tryonLayers.filter(l => l.uid !== ui.tryonSelectedUid); ui.tryonSelectedUid = null; render(); });
    const toScale = root.querySelector('#to-scale');
    if (toScale) toScale.addEventListener('input', () => {
      const s = ui.tryonLayers.find(l => l.uid === ui.tryonSelectedUid);
      if (s) { s.scale = +toScale.value; const el = root.querySelector(`[data-tryon-node="${s.uid}"]`); if (el) el.style.width = s.scale + '%'; }
    });
    const toAngle = root.querySelector('#to-angle');
    if (toAngle) toAngle.addEventListener('input', () => {
      const s = ui.tryonLayers.find(l => l.uid === ui.tryonSelectedUid);
      if (s) { s.angle = +toAngle.value; const el = root.querySelector(`[data-tryon-node="${s.uid}"]`); if (el) el.style.transform = `translate(-50%,-50%) rotate(${s.angle}deg) scaleX(${s.flip ? -1 : 1})`; }
    });
    const toOp = root.querySelector('#to-opacity');
    if (toOp) toOp.addEventListener('input', () => {
      const s = ui.tryonLayers.find(l => l.uid === ui.tryonSelectedUid);
      if (s) { s.opacity = +toOp.value / 100; const el = root.querySelector(`[data-tryon-node="${s.uid}"]`); if (el) el.style.opacity = s.opacity; }
    });
    const toBlend = root.querySelector('#to-blend');
    if (toBlend) toBlend.addEventListener('click', () => { const s = ui.tryonLayers.find(l => l.uid === ui.tryonSelectedUid); if (s) { s.blend = s.blend === 'multiply' ? 'normal' : 'multiply'; render(); } });
    const toFlip = root.querySelector('#to-flip');
    if (toFlip) toFlip.addEventListener('click', () => { const s = ui.tryonLayers.find(l => l.uid === ui.tryonSelectedUid); if (s) { s.flip = !s.flip; render(); } });
    const toFront = root.querySelector('#to-front');
    if (toFront) toFront.addEventListener('click', () => { const s = ui.tryonLayers.find(l => l.uid === ui.tryonSelectedUid); if (s) { s.z = Math.max(0, ...ui.tryonLayers.map(x => x.z)) + 1; render(); } });
    const toBack = root.querySelector('#to-back');
    if (toBack) toBack.addEventListener('click', () => { const s = ui.tryonLayers.find(l => l.uid === ui.tryonSelectedUid); if (s) { s.z = Math.max(1, Math.min(...ui.tryonLayers.map(x => x.z)) - 1); render(); } });

    const makeTryonPng = async () => {
      const baseSrc = ui.tryonModel === 'user' && state.tryonUserPhoto ? imgSrc(state.tryonUserPhoto) : '';
      return renderCompositeCanvas(ui.tryonLayers.map(l => ({ ...l, w: l.scale })), 600, 800, '#f3f5f6', '#e3e8eb', baseSrc);
    };
    const tExport = root.querySelector('#tryon-save-snapshot');
    if (tExport) tExport.addEventListener('click', async () => {
      const png = await makeTryonPng();
      const a = document.createElement('a');
      a.href = png; a.download = 'atricent-tryon.png'; a.click();
      toast('Downloaded try-on preview PNG!');
    });
    const tSaveOut = root.querySelector('#tryon-save-outfit');
    if (tSaveOut) tSaveOut.addEventListener('click', async () => {
      if (!ui.tryonLayers.length) { toast('Add a garment first'); return; }
      const png = await makeTryonPng();
      const id = 'o-to-' + Date.now();
      const imgRef = await S.saveMedia(id, png);
      mediaMap[imgRef] = png;
      state.outfits.unshift({
        id, title: 'Virtual Try-On Look', occasion: 'Summer Casual', season: 'Spring', score: 94,
        image: imgRef, itemIds: ui.tryonLayers.map(l => l.refId), notes: 'Created in Virtual Try-On Studio.', source: 'Try-On', createdAt: new Date().toISOString().slice(0, 10)
      });
      persist();
      toast('Saved Try-On look to Outfits!');
    });
    const tShare = root.querySelector('#tryon-share-feed');
    if (tShare) tShare.addEventListener('click', async () => {
      if (!ui.tryonLayers.length) { toast('Add a garment first'); return; }
      const png = await makeTryonPng();
      openNewPostModal(png, 'Testing out this look in the Atricent Virtual Try-On Studio!', ui.tryonLayers.map(l => l.refId));
    });

    // Profile & Lists
    root.querySelectorAll('[data-ptab]').forEach(b => b.addEventListener('click', () => { ui.profileTab = b.dataset.ptab; ui.activeListId = null; render(); }));
    const editProf = root.querySelector('#edit-profile-btn');
    if (editProf) editProf.addEventListener('click', openEditProfileModal);
    const shareProf = root.querySelector('#share-profile-btn');
    if (shareProf) shareProf.addEventListener('click', async () => {
      const txt = `${state.profile.name} (${state.profile.handle}) on Atricent · ${state.wardrobe.length} wardrobe items · ${state.outfits.length} outfits · Style: ${state.profile.styleQuiz.aesthetics.join(', ')}`;
      try { await navigator.clipboard.writeText(txt); toast('Profile card copied to clipboard!'); }
      catch { toast(txt); }
    });
    const pSettings = root.querySelector('#profile-settings-btn');
    if (pSettings) pSettings.addEventListener('click', openSettingsModal);
    const newListBtn = root.querySelector('#new-list-btn');
    if (newListBtn) newListBtn.addEventListener('click', openNewListModal);
    root.querySelectorAll('[data-open-list]').forEach(el => el.addEventListener('click', () => { ui.activeListId = el.dataset.openList; render(); }));
    const backLists = root.querySelector('#back-to-lists');
    if (backLists) backLists.addEventListener('click', () => { ui.activeListId = null; render(); });
    root.querySelectorAll('[data-delete-list]').forEach(b => b.addEventListener('click', () => {
      state.lists = state.lists.filter(l => l.id !== b.dataset.deleteList);
      ui.activeListId = null; persist(); render(); toast('List deleted');
    }));
    root.querySelectorAll('[data-rm-list-ref]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const list = state.lists.find(l => l.id === b.dataset.rmListId);
      if (list) { list.refs.splice(+b.dataset.rmListRef, 1); persist(); render(); }
    }));
    root.querySelectorAll('[data-import-order]').forEach(b => b.addEventListener('click', () => {
      importOrderToWardrobe(b.dataset.importOrder);
      render();
    }));
  }

  // ==================== BOOTSTRAP ====================
  async function init() {
    mediaMap = await S.loadAllMediaMap();

    // Global shell listeners
    document.querySelectorAll('[data-nav]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        navigate(el.dataset.nav);
      });
    });

    document.getElementById('global-search').addEventListener('input', (e) => {
      ui.search = e.target.value;
      render();
    });

    document.getElementById('currency-toggle').addEventListener('click', () => {
      state.currency = state.currency === 'USD' ? 'INR' : 'USD';
      persist();
      render();
      toast(`Prices set to ${state.currency === 'INR' ? 'INR (₹)' : 'USD ($)'}`);
    });

    document.getElementById('side-upload-btn').addEventListener('click', openSmartUpload);
    document.getElementById('top-upload-btn').addEventListener('click', openSmartUpload);
    document.getElementById('open-bag-btn').addEventListener('click', openBagDrawer);
    document.getElementById('open-quiz-btn').addEventListener('click', openStyleQuizModal);
    document.getElementById('open-quiz-top').addEventListener('click', openStyleQuizModal);
    document.getElementById('open-settings-btn').addEventListener('click', openSettingsModal);

    // Pre-seed default Try-On preview layers so Virtual Try-On looks alive right away
    ['w-linen-shirt', 'w-wide-trousers', 'w-white-sneakers'].forEach(id => {
      const it = findAnyGarment(id);
      if (it) addGarmentToTryOn(it);
    });
    ui.tryonSelectedUid = null;

    // Pre-seed Canvas Builder with one starter flat-lay pair
    ['w-black-blazer', 'w-white-tee', 'w-selvedge-jeans', 'w-leather-loafers'].forEach((id, i) => {
      const it = findAnyGarment(id);
      if (it) addGarmentToCanvas(it, i);
    });
    ui.canvasSelectedUid = null;

    // Honor initial hash route
    const h = location.hash.replace('#', '');
    if (['feed', 'shop', 'wardrobe', 'outfits', 'tryon', 'profile'].includes(h)) {
      ui.route = h;
    }

    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
