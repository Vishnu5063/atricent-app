// Atricent v3.0 Advanced UI: Magazine Collages, Daily Hero AI Pick, AI Brain Dashboard,
// Screenshot-to-Match, 10-Piece Capsule Builder, Power Pairings, Bulk Neural/CLIP Upload w/ Cutout Tuning,
// 5 Styles & Chat, 7-Day Calendar & Pack My Bag.
(function (global) {
  'use strict';

  const V = () => global.ATRICENT_VISION;
  const AI = () => global.ATRICENT_AI;
  const S = () => global.ATRICENT_STORAGE;
  const D = () => global.ATRICENT_DATA;
  const B = () => global.ATRICENT_BRAIN;

  function activeWardrobe(state) {
    if (!state.myClothesOnly) return state.wardrobe;
    const own = state.wardrobe.filter(i => !i.isDemo);
    return own.length ? own : state.wardrobe;
  }

  // Realistic overlapping editorial magazine flat-lay layouts (3 compositions)
  function renderMagCollage(items, layoutIdx = 0, imgSrc, esc, extraClass = '') {
    const mode = Math.abs(layoutIdx || 0) % 3;
    const templates = [
      [
        { x: 32, y: 34, w: 50, r: -3, z: 2 },
        { x: 69, y: 24, w: 37, r: 4, z: 3 },
        { x: 63, y: 58, w: 38, r: 2, z: 1 },
        { x: 29, y: 78, w: 36, r: -4, z: 4 },
        { x: 70, y: 80, w: 28, r: 5, z: 5 }
      ],
      [
        { x: 67, y: 35, w: 48, r: 3, z: 2 },
        { x: 30, y: 25, w: 38, r: -5, z: 3 },
        { x: 36, y: 60, w: 38, r: -2, z: 1 },
        { x: 69, y: 80, w: 36, r: 4, z: 4 },
        { x: 27, y: 79, w: 28, r: -6, z: 5 }
      ],
      [
        { x: 48, y: 30, w: 48, r: -1, z: 2 },
        { x: 24, y: 46, w: 34, r: -7, z: 3 },
        { x: 67, y: 57, w: 37, r: 4, z: 1 },
        { x: 32, y: 80, w: 36, r: 2, z: 4 },
        { x: 73, y: 80, w: 27, r: -4, z: 5 }
      ]
    ];
    const slots = templates[mode];
    return `
      <div class="mag-stage layout-${mode} ${extraClass}">
        ${(items || []).slice(0, 5).map((it, i) => {
          const s = slots[i % slots.length];
          return `<img class="mag-item" src="${esc(imgSrc(it.cutout || it.image))}" alt="${esc(it.name)}"
            style="left:${s.x}%;top:${s.y}%;width:${s.w}%;z-index:${s.z};transform:translate(-50%,-50%) rotate(${s.r}deg)" />`;
        }).join('')}
      </div>`;
  }

  // ---- DAILY HERO AI PICK (TOP OF FEED) ----
  function renderDailyHeroCard(ctx) {
    const { state, ui, esc, imgSrc, fmtPrice } = ctx;
    if (!ui.dailyLook) {
      ui.dailyLook = AI().generateRankedOutfits({
        wardrobe: activeWardrobe(state),
        weather: state.weather?.mode || ui.aiWeather || 'mild',
        isRain: Boolean(state.weather?.isRain),
        quiz: state.profile.styleQuiz,
        colorSeason: state.colorSeason,
        brain: B().ensureBrain(state),
        count: 1
      })[0];
    }
    const lk = ui.dailyLook;
    if (!lk) return '';
    const brainSum = B().summarizeBrain(B().ensureBrain(state), state.wardrobe);

    return `
      <section class="daily-hero" aria-label="Today's AI Pick">
        ${renderMagCollage(lk.items, lk.layoutIdx, imgSrc, esc)}
        <div>
          <div class="daily-eyebrow">Today in ${esc(state.weather?.city || 'Hyderabad')} · ${state.weather?.tempC ?? 27}°C · ${esc(brainSum.level)}</div>
          <h2 class="daily-title"><span class="serif">Your daily edit:</span> ${esc(lk.title)}</h2>
          <div class="formula-row">
            <span class="score-badge" style="padding:3px 9px;font-size:11.5px">${lk.score}% Match</span>
            ${(lk.formulas || []).slice(0, 2).map(f => `<span class="tag-pill tag-teal">${esc(f)}</span>`).join('')}
            <span class="tag-pill tabular">${fmtPrice(lk.totalValue)}</span>
          </div>
          <p style="margin:6px 0 10px;font-size:13px;color:var(--ink-2);line-height:1.45">${esc(lk.explanation)}</p>
          ${lk.sub ? `
            <div class="sub-bars">
              ${Object.entries(lk.sub).map(([k, v]) => `<div class="sub-bar"><strong>${v}</strong><span>${esc(k)}</span></div>`).join('')}
            </div>
          ` : ''}
          <div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:12px;align-items:center">
            <button type="button" class="btn btn-dark btn-xs" id="dh-tryon">Try On</button>
            <button type="button" class="btn btn-primary btn-xs" id="dh-wear">Wear Today</button>
            <button type="button" class="fb-btn is-up" id="dh-like" title="Teach AI: I love this style">👍 Love</button>
            <button type="button" class="fb-btn is-down" id="dh-skip" title="Teach AI: Skip & show another">👎 Skip</button>
            <button type="button" class="btn btn-ghost btn-xs" id="dh-shuffle">Shuffle</button>
          </div>
        </div>
      </section>
    `;
  }

  // ---- BULK MULTI-PHOTO UPLOAD (CLIP + MOBILENET + MULTI-VLM + k-NN MEMORY + CUTOUT SLIDER) ----
  function openBulkUploadModal(ctx) {
    const { state, mediaMap, openModal, toast, esc, persist, render, navigate, ui } = ctx;
    const queue = [];

    const s = state.aiSettings || {};
    const activeEngine = s.geminiApiKey ? 'Gemini 2.5 Flash Ready'
      : s.openaiApiKey ? 'GPT-4o mini Vision Ready'
      : s.openrouterApiKey ? 'OpenRouter Vision Ready'
      : s.useClipZeroShot ? 'CLIP ViT-B/32 Zero-Shot'
      : 'On-Device Neural AI (MobileNet v2)';

    openModal({
      title: 'AI Smart Upload (1–15 Photos)',
      large: true,
      bodyHtml: `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">
          <span class="engine-pill" id="bu-engine-badge">${esc(activeEngine)}</span>
          <label style="font-size:12px;font-weight:600;display:flex;align-items:center;gap:6px;cursor:pointer">
            <input type="checkbox" id="bu-auto-cutout" /> Clean light backgrounds
          </label>
        </div>

        <div class="control-group" style="margin-bottom:10px;background:var(--bg-page);padding:8px 12px;border-radius:10px">
          <div class="control-label"><span>Cutout sensitivity (for messy phone photos)</span><span class="tabular" id="bu-thr-val">36</span></div>
          <input type="range" id="bu-thr" min="16" max="76" value="36" />
        </div>

        <label class="upload-dropzone" id="bu-drop" style="display:block;padding:22px 16px">
          <input type="file" accept="image/*" multiple id="bu-files" hidden />
          <div style="font-weight:800;font-size:14.5px">Select photos or snap with S24 camera</div>
          <div style="font-size:12px;color:var(--ink-3);margin-top:3px">Detects Western &amp; Indian wear (Kurta, Saree, Blazer, Jeans, Sneakers), color, undertone, fabric, fit &amp; pattern — and learns from every edit!</div>
        </label>

        <div id="bu-progress-wrap" hidden style="margin-top:10px">
          <div id="bu-status" style="font-size:12px;font-weight:700;color:var(--brand-deep)"></div>
          <div class="bulk-progress"><div id="bu-bar" style="width:0%"></div></div>
        </div>

        <div id="bu-queue" class="bulk-queue"></div>
      `,
      footHtml: `
        <button type="button" class="btn btn-outline btn-sm" id="bu-cancel">Cancel</button>
        <button type="button" class="btn btn-primary btn-sm" id="bu-save-all" disabled>Save All (0)</button>
      `,
      onMount(root, close) {
        const qEl = root.querySelector('#bu-queue');
        const saveBtn = root.querySelector('#bu-save-all');
        const pWrap = root.querySelector('#bu-progress-wrap');
        const bar = root.querySelector('#bu-bar');
        const status = root.querySelector('#bu-status');
        const thrInput = root.querySelector('#bu-thr');
        const thrVal = root.querySelector('#bu-thr-val');
        thrInput.addEventListener('input', () => { thrVal.textContent = thrInput.value; });

        const drawQueue = () => {
          saveBtn.disabled = queue.length === 0;
          saveBtn.textContent = `Save All (${queue.length})`;
          qEl.innerHTML = queue.map((item, idx) => `
            <div class="bulk-row" data-brow="${idx}">
              <img class="bulk-thumb" src="${item.previewUrl}" alt="${esc(item.name)}" style="${item.cutoutOn ? 'object-fit:contain;background:repeating-conic-gradient(#eee 0% 25%, #fff 0% 50%) 50% / 12px 12px' : ''}" />
              <div style="min-width:0">
                <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:6px">
                  <input value="${esc(item.name)}" data-bf="name" data-bi="${idx}" style="flex:1;min-width:0;padding:6px 8px;border:1px solid var(--border-strong);border-radius:8px;font-weight:700;font-size:12.5px" />
                  <button type="button" class="btn btn-ghost btn-xs" data-brm="${idx}" style="color:var(--danger)">✕</button>
                </div>
                <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px">
                  <select data-bf="category" data-bi="${idx}" style="padding:5px;border:1px solid var(--border-strong);border-radius:8px;font-size:11.5px">
                    ${D().CATEGORIES.slice(1).map(c => `<option ${item.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                  </select>
                  <input value="${esc(item.fabric || 'Cotton')}" data-bf="fabric" data-bi="${idx}" placeholder="Fabric" style="padding:5px 7px;border:1px solid var(--border-strong);border-radius:8px;font-size:11.5px" />
                  <input type="number" value="${item.price}" data-bf="price" data-bi="${idx}" min="0" title="USD base value" style="padding:5px 7px;border:1px solid var(--border-strong);border-radius:8px;font-size:11.5px" />
                </div>
                <div class="bulk-tags">
                  <span class="tag-pill tag-teal">${esc(item.engine)} · ${item.confidence}%</span>
                  <span class="tag-pill"><span class="color-dot" style="background:${esc(item.colorHex)}"></span>${esc(item.colorName)} (${esc(item.undertone)})</span>
                  <span class="tag-pill">${esc(item.pattern)} · ${esc(item.fit || 'Relaxed')}</span>
                </div>
              </div>
            </div>
          `).join('');
          qEl.querySelectorAll('[data-bf]').forEach(el => {
            el.addEventListener('change', () => {
              const i = +el.dataset.bi;
              queue[i][el.dataset.bf] = el.dataset.bf === 'price' ? (Number(el.value) || 0) : el.value;
              queue[i]._userEdited = true;
            });
          });
          qEl.querySelectorAll('[data-brm]').forEach(btn => {
            btn.addEventListener('click', () => { queue.splice(+btn.dataset.brm, 1); drawQueue(); });
          });
        };

        const processFiles = async (fileList) => {
          const files = Array.from(fileList || []).filter(f => f.type.startsWith('image/')).slice(0, 15);
          if (!files.length) return;
          const autoCutout = root.querySelector('#bu-auto-cutout').checked;
          const thr = Number(thrInput.value) || 36;
          pWrap.hidden = false;

          for (let i = 0; i < files.length; i++) {
            const f = files[i];
            bar.style.width = `${Math.round(((i + 0.3) / files.length) * 100)}%`;
            status.textContent = `Analyzing photo ${i + 1} of ${files.length}...`;
            const { dataUrl, width, height } = await AI().fileToResizedDataUrl(f, 760, 0.85);
            const info = await V().identifyGarment(dataUrl, f.name, {
              aiSettings: state.aiSettings || {},
              brain: B().ensureBrain(state),
              onStatus: (msg) => { status.textContent = `[${i + 1}/${files.length}] ${msg}`; }
            });
            let cutUrl = dataUrl;
            if (autoCutout) {
              try { cutUrl = await V().createSmartCutout(dataUrl, thr, 1); } catch {}
            }
            queue.push({ ...info, aspect: width / Math.max(1, height), dataUrl, cutoutUrl: cutUrl, previewUrl: cutUrl, cutoutOn: autoCutout, _userEdited: false });
            root.querySelector('#bu-engine-badge').textContent = `${info.engine} (${info.confidence}%)`;
            bar.style.width = `${Math.round(((i + 1) / files.length) * 100)}%`;
            drawQueue();
          }
          status.textContent = `Identified ${files.length} item(s)! Edit any tag to train your Personal AI, then Save All.`;
        };

        root.querySelector('#bu-files').addEventListener('change', (e) => processFiles(e.target.files));
        const drop = root.querySelector('#bu-drop');
        drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('is-drag'); });
        drop.addEventListener('dragleave', () => drop.classList.remove('is-drag'));
        drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('is-drag'); processFiles(e.dataTransfer.files); });
        root.querySelector('#bu-cancel').addEventListener('click', close);

        saveBtn.addEventListener('click', async () => {
          if (!queue.length) return;
          saveBtn.disabled = true;
          saveBtn.textContent = 'Saving...';
          for (let i = 0; i < queue.length; i++) {
            const q = queue[i];
            const id = 'w-ai-' + Date.now() + '-' + i;
            const imgRef = await S().saveMedia(id + '-img', q.dataUrl);
            mediaMap[imgRef] = q.dataUrl;
            const cutRef = q.cutoutOn ? await S().saveMedia(id + '-cut', q.cutoutUrl) : imgRef;
            mediaMap[cutRef] = q.cutoutOn ? q.cutoutUrl : q.dataUrl;
            const newItem = {
              id, isDemo: false, name: q.name || 'Uploaded Item', brand: q.brand || 'Personal',
              category: q.category || 'Tops', subCategory: q.subCategory || q.category,
              colorName: q.colorName || 'Neutral', colorHex: q.colorHex || '#CFC4B4',
              undertone: q.undertone || 'Neutral', pattern: q.pattern || 'Solid',
              fabric: q.fabric || 'Cotton', fit: q.fit || 'Relaxed',
              season: q.seasons || ['All'], occasions: q.occasions || ['Summer Casual'],
              price: Number(q.price) || 0, wears: 0, favorite: false, image: imgRef, cutout: cutRef,
              formality: q.formality || 2, warmth: q.warmth || 2,
              styleTags: q.styleTags || state.profile.styleQuiz.aesthetics.slice(0, 2),
              notes: q.notes || ''
            };
            state.wardrobe.unshift(newItem);
            if (q._userEdited) B().recordTagCorrection(state, newItem, q.aspect || 1);
          }
          ui.dailyLook = null; ui.multiLooks = null; ui.aiResult = null;
          persist(); close();
          toast(`Saved ${queue.length} piece(s) & updated your AI memory!`);
          if (ui.route !== 'wardrobe') navigate('wardrobe');
          else render();
        });
      }
    });
  }

  // ---- POWER PAIRINGS MODAL (Indyx / Whering: click any item -> 4 outfits built around it!) ----
  function openPowerPairingsModal(item, ctx) {
    const { state, imgSrc, esc, fmtPrice, openModal, launchTryOnWithIds, saveAIOutfitToCollection, toast } = ctx;
    const pairings = AI().findPowerPairings(item, activeWardrobe(state), B().ensureBrain(state), state.colorSeason);
    openModal({
      title: `Power Pairings — ${item.name}`,
      large: true,
      bodyHtml: `
        <p style="margin-top:0;font-size:12.5px;color:var(--ink-2)">4 highest-scoring stylist outfits built around your <strong>${esc(item.colorName)} ${esc(item.name)}</strong>.</p>
        <div class="multi-look-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
          ${pairings.map((lk, idx) => `
            <article class="mini-look-card">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <strong style="font-size:13.5px">${esc(lk.title)}</strong>
                <span class="tag-pill tag-green">${lk.score}%</span>
              </div>
              ${renderMagCollage(lk.items, lk.layoutIdx, imgSrc, esc)}
              <div style="font-size:11.5px;color:var(--ink-2)">${esc(lk.explanation)}</div>
              <div style="display:flex;gap:6px;margin-top:auto">
                <button type="button" class="btn btn-dark btn-xs" data-pp-try="${idx}">Try On</button>
                <button type="button" class="btn btn-soft btn-xs" data-pp-save="${idx}">Save</button>
                <button type="button" class="fb-btn is-up" style="height:26px;font-size:11px" data-pp-like="${idx}">👍</button>
              </div>
            </article>
          `).join('')}
        </div>
      `,
      onMount(root, close) {
        root.querySelectorAll('[data-pp-try]').forEach(b => b.addEventListener('click', () => { close(); launchTryOnWithIds(pairings[+b.dataset.ppTry].itemIds); }));
        root.querySelectorAll('[data-pp-save]').forEach(b => b.addEventListener('click', () => { saveAIOutfitToCollection(pairings[+b.dataset.ppSave]); }));
        root.querySelectorAll('[data-pp-like]').forEach(b => b.addEventListener('click', () => {
          const lk = pairings[+b.dataset.ppLike];
          B().recordOutfitFeedback(state, lk.items, 'like', lk.occasion);
          ctx.persist();
          toast('Learned! AI Brain boosted this combo.');
        }));
      }
    });
  }

  // ---- AI BRAIN DASHBOARD (SELF-LEARNING + CLIP + SCREENSHOT MATCH + CAPSULE) ----
  function renderAIBrainTab(ctx) {
    const { state, ui, esc, imgSrc } = ctx;
    const sum = B().summarizeBrain(B().ensureBrain(state), state.wardrobe);
    const clipState = V().getClipStatus();
    const s2m = ui.s2mResult;
    const cap = ui.capsuleResult;

    return `
      <div class="brain-hero">
        <div>
          <span class="brain-level-pill">${esc(sum.level)} · On-Device</span>
          <h2>Your Personal <span class="serif">Style AI</span> Brain</h2>
          <p>Trained privately from your Likes, Skips, Wears, Swaps &amp; Tag Corrections — zero cloud tracking.</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="brain-reset-btn" style="color:#fff;border-color:rgba(255,255,255,0.35);background:transparent">Reset Learned Data</button>
      </div>

      <div class="brain-stats-row">
        <div class="brain-stat"><strong>${sum.total}</strong><span>Total Signals Learned</span></div>
        <div class="brain-stat"><strong>${sum.signals.likes + sum.signals.saves + sum.signals.wears}</strong><span>Positive Reinforcements</span></div>
        <div class="brain-stat"><strong>${sum.correctionsCount}</strong><span>Tag Corrections (k-NN)</span></div>
        <div class="brain-stat"><strong>${sum.avoidedCount}</strong><span>Avoided Combos</span></div>
      </div>

      <div class="insights-grid">
        <div class="insight-box">
          <h4>Screenshot-to-Match (Copy Any Look)</h4>
          <p style="margin:0 0 10px;font-size:12px;color:var(--ink-2)">Upload an Instagram/Pinterest outfit screenshot — Atricent recreates its palette &amp; silhouette from clothes you already own.</p>
          <label class="upload-dropzone" style="display:block;padding:16px">
            <input type="file" accept="image/*" id="s2m-file" hidden />
            <strong style="font-size:13px">Upload Inspiration Screenshot</strong>
          </label>
          ${s2m ? `
            <div style="margin-top:12px">
              <div class="palette-strip" style="height:28px">
                ${s2m.palette.map(c => `<div class="palette-swatch" style="background:${esc(c.hex)}" title="${esc(c.name)}"></div>`).join('')}
              </div>
              ${renderMagCollage(s2m.items, 0, imgSrc, esc)}
              <div style="font-size:12px;color:var(--ink-2);margin:8px 0">${esc(s2m.explanation)}</div>
              <button type="button" class="btn btn-dark btn-xs" id="s2m-tryon">Try On Recreation</button>
            </div>
          ` : ''}
        </div>

        <div class="insight-box">
          <h4>Upgrade Vision Model Accuracy</h4>
          <p style="margin:0 0 8px;font-size:12px;color:var(--ink-2)">
            Enable <strong>CLIP ViT-B/32 Zero-Shot Fashion AI</strong> (50+ Western &amp; Indian wear labels like <em>Kurta, Saree, Trench, Pleated Trousers, Loafers</em> + fabric detection). Cached once offline in Chrome (~85MB on Wi-Fi).
          </p>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <span class="tag-pill ${clipState === 'ready' ? 'tag-green' : 'tag-teal'}">CLIP Status: ${esc(clipState)}</span>
            <button type="button" class="btn btn-primary btn-xs" id="brain-load-clip">${clipState === 'ready' ? 'CLIP Enabled ✓' : 'Enable & Download CLIP'}</button>
          </div>
          <div style="font-size:11.5px;color:var(--ink-3);border-top:1px solid var(--border);padding-top:10px">
            Want GPT-4o / Gemini frontier reasoning? Add your optional free/personal key under <strong>Profile → Settings → AI Clothing Identifier</strong>.
          </div>
          <h4 style="margin-top:14px">What AI Learned About You</h4>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            ${sum.topColors.length ? sum.topColors.map(([c, v]) => `<span class="tag-pill tag-teal">${esc(c)} (+${Math.round(v)})</span>`).join('') : `<span style="font-size:12px;color:var(--ink-3)">Tap 👍 Love, 👎 Skip, or Wear Today on outfits to train your personal taste!</span>`}
            ${sum.topAesthetics.map(([a]) => `<span class="tag-pill">${esc(a)}</span>`).join('')}
          </div>
        </div>
      </div>

      <div class="studio-card" style="margin-bottom:16px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
          <div>
            <strong style="font-size:15px">10-Piece Capsule Wardrobe Builder</strong>
            <div style="font-size:12px;color:var(--ink-2)">Selects your 10 highest-versatility pieces for maximum outfit combinations.</div>
          </div>
          <button type="button" class="btn btn-dark btn-sm" id="build-capsule-btn">Build My Capsule</button>
        </div>
        ${cap ? `
          <div style="margin-top:10px;font-size:12.5px;font-weight:700;color:var(--brand-deep)">${cap.items.length} pieces → ${cap.combos}+ outfit combinations!</div>
          <div class="capsule-strip">
            ${cap.items.map(it => `
              <div class="picker-tile" style="padding:4px">
                <img src="${esc(imgSrc(it.image))}" alt="${esc(it.name)}" style="object-fit:cover;border-radius:6px" />
                <span>${esc(it.name)}</span>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>

      ${sum.log.length ? `
        <div class="studio-card">
          <strong style="font-size:13.5px;display:block;margin-bottom:8px">Recent Training Log</strong>
          ${sum.log.slice(0, 8).map(l => `
            <div style="display:flex;justify-content:space-between;font-size:12px;padding:5px 0;border-bottom:1px solid var(--border)">
              <span>${esc(l.text)}</span><span style="color:var(--ink-3)">${esc(l.ts)}</span>
            </div>
          `).join('')}
        </div>
      ` : ''}
    `;
  }

  // ---- CLOSET INSIGHTS & GAP ANALYZER ----
  function openInsightsModal(ctx) {
    const { state, imgSrc, openModal, persist, ui, navigate, toast, esc } = ctx;
    const w = activeWardrobe(state);
    const analysis = AI().analyzeWardrobeGaps(w, D().SEED_SHOP, state.colorSeason);
    const seasons = Object.keys(AI().COLOR_SEASONS);
    const csInfo = AI().COLOR_SEASONS[state.colorSeason] || AI().COLOR_SEASONS['Neutral Autumn'];

    openModal({
      title: 'Closet Intelligence & Color Season',
      large: true,
      bodyHtml: `
        <div class="insights-grid">
          <div class="insight-box">
            <h4>Personal Color Season</h4>
            <p style="margin:0 0 8px;font-size:12px;color:var(--ink-2)">${esc(csInfo.desc)}</p>
            <div class="meter-head"><span>Wardrobe Palette Match</span><span class="tabular">${analysis.seasonMatchPct}%</span></div>
            <div class="meter-track" style="margin:5px 0 10px"><div class="meter-fill" style="width:${analysis.seasonMatchPct}%"></div></div>
            <div class="season-chip-grid">
              ${seasons.map(sn => `<button type="button" class="chip ${state.colorSeason === sn ? 'chip-teal is-active' : ''}" data-pick-cs="${esc(sn)}" style="justify-content:center;font-size:11.5px">${esc(sn)}</button>`).join('')}
            </div>
          </div>
          <div class="insight-box">
            <h4>AI Wardrobe Gap Report</h4>
            <div style="font-size:12px;color:var(--ink-2);margin-bottom:8px">Neutral base: <strong>${analysis.neutralPct}%</strong> · Accent shades: <strong>${100 - analysis.neutralPct}%</strong></div>
            ${analysis.gaps.map(g => `
              <div style="background:var(--brand-tint);padding:9px 11px;border-radius:10px;margin-bottom:7px;font-size:12.5px">
                <strong style="color:var(--brand-deep);display:block">${esc(g.title)}</strong>
                <span>${esc(g.reason)}</span>
              </div>
            `).join('')}
          </div>
        </div>
        <h4 style="margin:4px 0 8px;font-size:13.5px">Underworn Gems (0–2 Wears)</h4>
        ${analysis.underworn.length ? `
          <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:16px">
            ${analysis.underworn.map(it => `
              <button type="button" class="picker-tile" data-style-gem="${esc(it.id)}">
                <img src="${esc(imgSrc(it.image))}" alt="${esc(it.name)}" style="object-fit:cover;border-radius:6px" />
                <span>${esc(it.name)}</span>
              </button>
            `).join('')}
          </div>` : `<p style="font-size:12.5px;color:var(--ink-3);margin-bottom:16px">You wear everything in your closet regularly!</p>`}
        <h4 style="margin:4px 0 8px;font-size:13.5px">Recommended Gap Fillers</h4>
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
          ${analysis.shopSuggestions.map(p => `
            <div class="picker-tile" style="padding:4px" data-gap-shop="${esc(p.id)}">
              <img src="${esc(imgSrc(p.image))}" alt="${esc(p.name)}" style="object-fit:cover;border-radius:6px" />
              <span>${esc(p.brand)} · ${esc(p.name)}</span>
            </div>
          `).join('')}
        </div>
      `,
      onMount(root, close) {
        root.querySelectorAll('[data-pick-cs]').forEach(b => b.addEventListener('click', () => {
          state.colorSeason = b.dataset.pickCs; ui.aiResult = null; ui.dailyLook = null;
          persist(); close(); openInsightsModal(ctx); toast(`Color season set to ${state.colorSeason}`);
        }));
        root.querySelectorAll('[data-style-gem]').forEach(b => b.addEventListener('click', () => {
          const it = state.wardrobe.find(x => x.id === b.dataset.styleGem);
          if (!it) return;
          ui.aiLocked = { [it.category]: it.id }; ui.aiResult = null; ui.outfitsMode = 'ai';
          close(); navigate('outfits'); toast(`AI Stylist styling your underworn ${it.name}!`);
        }));
        root.querySelectorAll('[data-gap-shop]').forEach(b => b.addEventListener('click', () => { close(); navigate('shop'); }));
      }
    });
  }

  // ---- WEATHER MODAL ----
  function openWeatherModal(ctx) {
    const { state, openModal, persist, render, ui, toast, esc } = ctx;
    const presets = ['Hyderabad', 'Mumbai', 'Bengaluru', 'Delhi', 'Chennai', 'Kolkata', 'London', 'New York'];
    openModal({
      title: 'Local Weather for Outfit Picks',
      bodyHtml: `
        <p style="margin-top:0;font-size:12.5px;color:var(--ink-2)">Free keyless Open-Meteo weather — automatically adapts fabric warmth &amp; rain-safe shoes.</p>
        <div style="display:flex;gap:8px;margin-bottom:12px">
          <input id="wx-city" value="${esc(state.weather?.city || 'Hyderabad')}" placeholder="Enter city..." style="flex:1;padding:9px 12px;border:1px solid var(--border-strong);border-radius:var(--r-pill)" />
          <button type="button" class="btn btn-primary btn-sm" id="wx-fetch">Update</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:7px">${presets.map(c => `<button type="button" class="chip" data-wx-preset="${esc(c)}">${esc(c)}</button>`).join('')}</div>
        <div id="wx-msg" style="margin-top:10px;font-size:12.5px;color:var(--brand-deep);font-weight:600"></div>
      `,
      onMount(root, close) {
        const msg = root.querySelector('#wx-msg');
        const go = async (city) => {
          msg.textContent = `Fetching weather for ${city}...`;
          try {
            const wx = await AI().fetchLocalWeather(city);
            state.weather = wx; ui.aiWeather = wx.mode; ui.aiResult = null; ui.dailyLook = null; ui.multiLooks = null;
            persist(); close(); render(); toast(`${wx.city}: ${wx.tempC}°C ${wx.label} — outfits updated!`);
          } catch { msg.textContent = 'Offline or city unavailable — use manual pills anytime.'; }
        };
        root.querySelector('#wx-fetch').addEventListener('click', () => go(root.querySelector('#wx-city').value));
        root.querySelectorAll('[data-wx-preset]').forEach(b => b.addEventListener('click', () => go(b.dataset.wxPreset)));
      }
    });
  }

  // ---- 5 STYLES & CHAT (MAGAZINE COLLAGES + LEARNING FEEDBACK) ----
  function renderPlannerView(ctx) {
    const { state, ui, esc, imgSrc, fmtPrice } = ctx;
    const w = activeWardrobe(state);
    if (!ui.multiLooks || !ui.multiLooks.length) {
      ui.multiLooks = AI().generateMultipleLooks({
        wardrobe: w, weather: ui.aiWeather, isRain: Boolean(state.weather?.isRain),
        quiz: state.profile.styleQuiz, colorSeason: state.colorSeason, brain: B().ensureBrain(state)
      });
    }
    return `
      <div class="toolbar-row">
        <div>
          <strong style="font-size:15.5px">5 Curated <span class="serif">Editorial</span> Styles</strong>
          <div style="font-size:12px;color:var(--ink-2)">7-pillar stylist ranker · ${state.myClothesOnly ? 'Your clothes only' : 'Full wardrobe'} · ${esc(state.weather?.city || 'Local')} ${state.weather?.tempC ?? 27}°C</div>
        </div>
        <div class="header-actions">
          <button type="button" class="chip ${state.myClothesOnly ? 'chip-teal is-active' : ''}" id="toggle-my-only">My Clothes Only</button>
          <button type="button" class="btn btn-primary btn-sm" id="regen-multi-looks">Suggest 5 New Styles</button>
        </div>
      </div>

      <div class="multi-look-grid">
        ${ui.multiLooks.map((lk, idx) => `
          <article class="mini-look-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
              <strong style="font-size:14px">${esc(lk.title)}</strong>
              <span class="tag-pill tag-green">${lk.score}%</span>
            </div>
            ${renderMagCollage(lk.items, lk.layoutIdx, imgSrc, esc)}
            <div class="formula-row">
              ${(lk.formulas || []).slice(0, 2).map(f => `<span class="tag-pill tag-teal">${esc(f)}</span>`).join('')}
            </div>
            <div style="font-size:11.5px;color:var(--ink-2);line-height:1.4">${esc(lk.explanation)}</div>
            <div style="font-size:12px;font-weight:700" class="tabular">${fmtPrice(lk.totalValue)} · ${lk.items.length} pcs</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:auto">
              <button type="button" class="fb-btn is-up" style="height:28px;padding:0 9px;font-size:11px" data-ml-like="${idx}" title="Love this combo">👍</button>
              <button type="button" class="fb-btn is-down" style="height:28px;padding:0 9px;font-size:11px" data-ml-skip="${idx}" title="Skip & re-rank">👎</button>
              <button type="button" class="btn btn-outline btn-xs" data-ml-rearr="${idx}">Rearrange</button>
              <button type="button" class="btn btn-soft btn-xs" data-ml-tryon="${idx}">Try On</button>
              <button type="button" class="btn btn-dark btn-xs" data-ml-save="${idx}">Save</button>
            </div>
          </article>
        `).join('')}
      </div>

      <div class="chat-panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <strong style="font-size:14px">AI Stylist Chat</strong>
          <span class="engine-pill">${state.aiSettings?.geminiApiKey ? 'Gemini Live' : state.aiSettings?.openaiApiKey ? 'GPT-4o mini Live' : 'Free Self-Learning AI'}</span>
        </div>
        <div class="chat-log" id="stylist-chat-log">
          ${state.chatHistory.slice(-10).map(m => `<div class="chat-msg ${m.role === 'user' ? 'is-user' : 'is-ai'}">${esc(m.text)}</div>`).join('')}
        </div>
        <div class="pill-strip" style="margin-bottom:8px">
          ${['Swap shoes for sneakers', 'Remove blazer', 'Wedding festive look', 'Rainy office day'].map(q => `<button type="button" class="chip" data-chat-q="${esc(q)}">${esc(q)}</button>`).join('')}
        </div>
        <form id="stylist-chat-form" style="display:flex;gap:8px">
          <input id="stylist-chat-in" placeholder="Ask anything... e.g. 'swap pants for jeans' or 'smart brunch look'" style="flex:1;min-width:0;padding:9px 12px;border:1px solid var(--border-strong);border-radius:var(--r-pill);outline:none" />
          <button type="submit" class="btn btn-primary btn-sm">Send</button>
        </form>
      </div>
    `;
  }

  // ---- 7-DAY CALENDAR & PACK MY BAG ----
  function getWeekDates() {
    const out = [], base = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(base); d.setDate(base.getDate() + i);
      out.push({ iso: d.toISOString().slice(0, 10), day: d.toLocaleDateString('en-IN', { weekday: 'short' }), num: d.getDate(), isToday: i === 0 });
    }
    return out;
  }

  function renderCalendarView(ctx) {
    const { state, esc, imgSrc } = ctx;
    const week = getWeekDates();
    return `
      <div class="toolbar-row">
        <div><strong style="font-size:15px">7-Day Outfit Calendar</strong><div style="font-size:12px;color:var(--ink-2)">Mark Worn to update real cost-per-wear &amp; teach your AI Brain.</div></div>
        <button type="button" class="btn btn-primary btn-sm" id="auto-plan-week">Auto-Plan My Week</button>
      </div>
      <div class="cal-grid">
        ${week.map(d => {
          const e = state.calendar[d.iso];
          return `
            <div class="cal-day ${d.isToday ? 'is-today' : ''}">
              <div class="cal-date"><span>${d.isToday ? 'TODAY' : esc(d.day)}</span><span>${d.num}</span></div>
              ${e ? `
                <img class="cal-thumb" src="${esc(imgSrc(e.image))}" alt="${esc(e.title)}" />
                <strong style="font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(e.title)}</strong>
                <div style="display:flex;gap:4px;margin-top:auto">
                  <button type="button" class="btn ${e.worn ? 'btn-soft' : 'btn-dark'} btn-xs" style="flex:1;height:26px;font-size:10.5px" data-cal-worn="${esc(d.iso)}">${e.worn ? 'Worn ✓' : 'Mark Worn'}</button>
                  <button type="button" class="btn btn-ghost btn-xs" style="height:26px;padding:0 6px" data-cal-clear="${esc(d.iso)}">✕</button>
                </div>` : `
                <div style="flex:1;display:flex;align-items:center;justify-content:center;color:var(--ink-3);font-size:11px;text-align:center">No outfit planned</div>
                <button type="button" class="btn btn-outline btn-xs" style="width:100%" data-cal-gen="${esc(d.iso)}">+ Suggest</button>`}
            </div>`;
        }).join('')}
      </div>`;
  }

  function renderPackView(ctx) {
    const { state, esc, imgSrc } = ctx;
    return `
      <div class="studio-card" style="margin-bottom:16px">
        <strong style="font-size:15px;display:block;margin-bottom:4px">Pack My Bag — Capsule Trip Planner</strong>
        <p style="margin:0 0 12px;font-size:12.5px;color:var(--ink-2)">AI selects the fewest versatile pieces from your wardrobe for maximum outfit combos.</p>
        <form id="pack-form" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;align-items:end">
          <div class="field" style="margin:0"><label>Destination</label><input id="pk-dest" value="Goa Weekend" /></div>
          <div class="field" style="margin:0"><label>Days</label><input id="pk-days" type="number" min="2" max="14" value="4" /></div>
          <div class="field" style="margin:0"><label>Weather</label><select id="pk-wx"><option value="warm">Warm</option><option value="mild">Mild</option><option value="cool">Cool</option></select></div>
          <div class="field" style="margin:0"><label>Vibe</label><select id="pk-occ"><option>Travel</option><option>Summer Casual</option><option>Office</option><option>Evening / Festive</option></select></div>
          <button type="submit" class="btn btn-primary btn-sm" style="height:40px">Generate Packing List</button>
        </form>
      </div>
      ${state.packingTrips.map((trip, ti) => {
        const done = trip.items.filter(i => i.packed).length;
        return `
          <div class="studio-card" style="margin-bottom:14px">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
              <div><strong style="font-size:15px">${esc(trip.dest)} · ${trip.days} Days</strong><div style="font-size:12px;color:var(--brand-deep);font-weight:700">${trip.items.length} pieces → ${trip.outfitCount}+ outfits · ${done}/${trip.items.length} packed</div></div>
              <button type="button" class="btn btn-danger btn-xs" data-del-trip="${ti}">Delete</button>
            </div>
            <div class="pack-list">${trip.items.map((it, ii) => `
              <label class="pack-row ${it.packed ? 'is-packed' : ''}"><input type="checkbox" ${it.packed ? 'checked' : ''} data-pk-chk="${ti}:${ii}" />
                <img src="${esc(imgSrc(it.image))}" alt="${esc(it.name)}" />
                <div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:700">${esc(it.name)}</div><div style="font-size:11px;color:var(--ink-3)">${esc(it.category)} · ${esc(it.colorName || '')}</div></div>
              </label>`).join('')}</div>
          </div>`;
      }).join('')}
      ${!state.packingTrips.length ? `<div class="empty-state"><h4>No trips planned yet</h4><p>Enter a destination above to build a capsule packing list.</p></div>` : ''}`;
  }

  // ---- BIND ALL V2/V3 EVENTS ----
  function bindV2Events(root, ctx) {
    const { state, ui, persist, render, toast, saveAIOutfitToCollection, launchTryOnWithIds } = ctx;

    // Daily Hero events
    const dhTry = root.querySelector('#dh-tryon');
    if (dhTry && ui.dailyLook) dhTry.addEventListener('click', () => launchTryOnWithIds(ui.dailyLook.itemIds));
    const dhWear = root.querySelector('#dh-wear');
    if (dhWear && ui.dailyLook) dhWear.addEventListener('click', () => {
      B().recordOutfitFeedback(state, ui.dailyLook.items, 'wear', ui.dailyLook.occasion);
      ui.dailyLook.items.forEach(it => { const w = state.wardrobe.find(x => x.id === it.id); if (w) w.wears = (w.wears || 0) + 1; });
      const today = new Date().toISOString().slice(0, 10);
      state.calendar[today] = { outfitId: ui.dailyLook.id, title: ui.dailyLook.title, occasion: ui.dailyLook.occasion, itemIds: ui.dailyLook.itemIds, image: ui.dailyLook.items[0]?.image || 'assets/looks/look_1.jpg', worn: true };
      persist(); render(); toast('Logged Worn Today — AI Brain updated!');
    });
    const dhLike = root.querySelector('#dh-like');
    if (dhLike && ui.dailyLook) dhLike.addEventListener('click', () => {
      B().recordOutfitFeedback(state, ui.dailyLook.items, 'like', ui.dailyLook.occasion);
      persist(); render(); toast('Loved! AI will suggest more looks like this.');
    });
    const dhSkip = root.querySelector('#dh-skip');
    if (dhSkip && ui.dailyLook) dhSkip.addEventListener('click', () => {
      B().recordOutfitFeedback(state, ui.dailyLook.items, 'dislike', ui.dailyLook.occasion);
      ui.dailyLook = AI().generateRankedOutfits({ wardrobe: activeWardrobe(state), weather: state.weather?.mode || 'mild', isRain: Boolean(state.weather?.isRain), colorSeason: state.colorSeason, brain: B().ensureBrain(state), excludeIds: new Set(ui.dailyLook.itemIds.slice(0, 2)), count: 1 })[0];
      persist(); render(); toast('Skipped — AI noted your taste & refreshed!');
    });
    const dhShuf = root.querySelector('#dh-shuffle');
    if (dhShuf) dhShuf.addEventListener('click', () => {
      ui.dailyLook = AI().generateRankedOutfits({ wardrobe: activeWardrobe(state), weather: state.weather?.mode || 'mild', isRain: Boolean(state.weather?.isRain), colorSeason: state.colorSeason, brain: B().ensureBrain(state), count: 1 })[0];
      render();
    });

    // AI Brain Tab events
    const loadClip = root.querySelector('#brain-load-clip');
    if (loadClip) loadClip.addEventListener('click', async () => {
      state.aiSettings.useClipZeroShot = true;
      persist();
      loadClip.disabled = true;
      loadClip.textContent = 'Downloading CLIP (~85MB)...';
      const res = await V().ensureClipModel((msg) => toast(msg));
      toast(res ? 'CLIP Fashion AI enabled & cached!' : 'Could not load CLIP — using MobileNet v2.');
      render();
    });
    const resetBrain = root.querySelector('#brain-reset-btn');
    if (resetBrain) resetBrain.addEventListener('click', () => {
      state.aiBrain = B().defaultBrain();
      ui.dailyLook = null; ui.multiLooks = null; ui.aiResult = null;
      persist(); render(); toast('AI Brain reset to starter state');
    });
    const s2mFile = root.querySelector('#s2m-file');
    if (s2mFile) s2mFile.addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const { dataUrl } = await AI().fileToResizedDataUrl(f, 700, 0.85);
      ui.s2mResult = await AI().matchInspirationPhoto(dataUrl, activeWardrobe(state), B().ensureBrain(state), state.colorSeason);
      render(); toast('Recreated look from your closet!');
    });
    const s2mTry = root.querySelector('#s2m-tryon');
    if (s2mTry && ui.s2mResult) s2mTry.addEventListener('click', () => launchTryOnWithIds(ui.s2mResult.items.map(i => i.id)));
    const capBtn = root.querySelector('#build-capsule-btn');
    if (capBtn) capBtn.addEventListener('click', () => {
      ui.capsuleResult = AI().buildCapsuleChallenge(activeWardrobe(state), 10, 'All', B().ensureBrain(state));
      render(); toast(`Built ${ui.capsuleResult.items.length}-piece capsule (${ui.capsuleResult.combos}+ combos)!`);
    });

    // Multi-look planner
    const myOnly = root.querySelector('#toggle-my-only');
    if (myOnly) myOnly.addEventListener('click', () => {
      state.myClothesOnly = !state.myClothesOnly; ui.multiLooks = null; ui.aiResult = null; ui.dailyLook = null;
      persist(); render(); toast(state.myClothesOnly ? 'Using your clothes only!' : 'Using full wardrobe');
    });
    const regen = root.querySelector('#regen-multi-looks');
    if (regen) regen.addEventListener('click', () => {
      ui.multiLooks = AI().generateMultipleLooks({ wardrobe: activeWardrobe(state), weather: ui.aiWeather, isRain: Boolean(state.weather?.isRain), quiz: state.profile.styleQuiz, colorSeason: state.colorSeason, brain: B().ensureBrain(state) });
      render(); toast('Ranked 5 fresh editorial styles!');
    });
    root.querySelectorAll('[data-ml-rearr]').forEach(b => b.addEventListener('click', () => {
      const lk = ui.multiLooks[+b.dataset.mlRearr];
      if (lk) { lk.layoutIdx = ((lk.layoutIdx || 0) + 1) % 3; if (lk.items.length > 1) lk.items.push(lk.items.shift()); render(); toast('Rearranged flat-lay layout!'); }
    }));
    root.querySelectorAll('[data-ml-like]').forEach(b => b.addEventListener('click', () => {
      const lk = ui.multiLooks[+b.dataset.mlLike];
      if (lk) { B().recordOutfitFeedback(state, lk.items, 'like', lk.occasion); persist(); toast('Loved! AI Brain boosted this style.'); }
    }));
    root.querySelectorAll('[data-ml-skip]').forEach(b => b.addEventListener('click', () => {
      const idx = +b.dataset.mlSkip;
      const old = ui.multiLooks[idx];
      if (old) {
        B().recordOutfitFeedback(state, old.items, 'dislike', old.occasion);
        const rep = AI().generateRankedOutfits({ wardrobe: activeWardrobe(state), occasion: old.occasion, weather: ui.aiWeather, colorSeason: state.colorSeason, brain: B().ensureBrain(state), excludeIds: new Set(old.itemIds.slice(0, 2)), count: 1 })[0];
        rep.title = old.title; rep.layoutIdx = idx % 3;
        ui.multiLooks[idx] = rep;
        persist(); render(); toast('Skipped & refreshed using your feedback!');
      }
    }));
    root.querySelectorAll('[data-ml-tryon]').forEach(b => b.addEventListener('click', () => { const lk = ui.multiLooks[+b.dataset.mlTryon]; if (lk) launchTryOnWithIds(lk.itemIds); }));
    root.querySelectorAll('[data-ml-save]').forEach(b => b.addEventListener('click', () => {
      const lk = ui.multiLooks[+b.dataset.mlSave];
      if (lk) { B().recordOutfitFeedback(state, lk.items, 'save', lk.occasion); saveAIOutfitToCollection(lk); }
    }));

    // Stylist chat
    const chatSend = async (msg) => {
      if (!msg) return;
      state.chatHistory.push({ role: 'user', text: msg });
      persist(); render();
      const activeLook = ui.aiResult || (ui.multiLooks && ui.multiLooks[0]) || ui.dailyLook || null;
      const res = await AI().answerStylistChat({
        message: msg, currentLook: activeLook, wardrobe: activeWardrobe(state),
        quiz: state.profile.styleQuiz, colorSeason: state.colorSeason, weather: state.weather,
        aiSettings: state.aiSettings || {}, brain: B().ensureBrain(state), stateRef: state
      });
      state.chatHistory.push({ role: 'ai', text: res.reply });
      if (res.look) {
        ui.aiResult = res.look;
        if (ui.multiLooks && ui.multiLooks[0] && /swap|change|remove|no /i.test(msg)) {
          ui.multiLooks[0] = { ...ui.multiLooks[0], items: res.look.items, itemIds: res.look.itemIds, totalValue: res.look.totalValue };
        }
      }
      persist(); render();
    };
    const chatForm = root.querySelector('#stylist-chat-form');
    if (chatForm) chatForm.addEventListener('submit', (e) => { e.preventDefault(); const inp = root.querySelector('#stylist-chat-in'); const t = inp.value.trim(); inp.value = ''; chatSend(t); });
    root.querySelectorAll('[data-chat-q]').forEach(b => b.addEventListener('click', () => chatSend(b.dataset.chatQ)));

    // 7-day calendar
    const autoWeek = root.querySelector('#auto-plan-week');
    if (autoWeek) autoWeek.addEventListener('click', () => {
      const w = activeWardrobe(state), week = getWeekDates();
      const looks = AI().generateMultipleLooks({ wardrobe: w, weather: ui.aiWeather, colorSeason: state.colorSeason, brain: B().ensureBrain(state) });
      const bundledLooks = state.outfits.filter(o => o.image && o.image.startsWith('assets/'));
      week.forEach((d, idx) => {
        const lk = looks[idx % looks.length];
        state.calendar[d.iso] = { outfitId: lk.id, title: lk.title, occasion: lk.occasion, itemIds: lk.itemIds, image: (bundledLooks.length ? bundledLooks[idx % bundledLooks.length].image : '') || lk.items[0]?.image || 'assets/looks/look_1.jpg', worn: false };
      });
      persist(); render(); toast('Auto-planned all 7 days!');
    });
    root.querySelectorAll('[data-cal-gen]').forEach(b => b.addEventListener('click', () => {
      const lk = AI().generateRankedOutfits({ wardrobe: activeWardrobe(state), weather: ui.aiWeather, colorSeason: state.colorSeason, brain: B().ensureBrain(state), count: 1 })[0];
      state.calendar[b.dataset.calGen] = { outfitId: lk.id, title: lk.title, occasion: lk.occasion, itemIds: lk.itemIds, image: lk.items[0]?.image || 'assets/looks/look_1.jpg', worn: false };
      persist(); render(); toast('Suggested outfit added!');
    }));
    root.querySelectorAll('[data-cal-worn]').forEach(b => b.addEventListener('click', () => {
      const e = state.calendar[b.dataset.calWorn];
      if (!e || e.worn) return;
      e.worn = true;
      const items = (e.itemIds || []).map(id => state.wardrobe.find(x => x.id === id)).filter(Boolean);
      items.forEach(w => { w.wears = (w.wears || 0) + 1; });
      B().recordOutfitFeedback(state, items, 'wear', e.occasion || 'Everyday');
      persist(); render(); toast('Marked Worn — CPW & AI Brain updated!');
    }));
    root.querySelectorAll('[data-cal-clear]').forEach(b => b.addEventListener('click', () => { delete state.calendar[b.dataset.calClear]; persist(); render(); }));

    // Pack My Bag
    const pkForm = root.querySelector('#pack-form');
    if (pkForm) pkForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const trip = AI().generatePackingList({ wardrobe: activeWardrobe(state), dest: root.querySelector('#pk-dest').value.trim() || 'Trip', days: Number(root.querySelector('#pk-days').value) || 4, weather: root.querySelector('#pk-wx').value, occasion: root.querySelector('#pk-occ').value });
      state.packingTrips.unshift(trip); persist(); render(); toast(`Built ${trip.items.length}-piece capsule for ${trip.dest}!`);
    });
    root.querySelectorAll('[data-pk-chk]').forEach(chk => chk.addEventListener('change', () => {
      const [ti, ii] = chk.dataset.pkChk.split(':').map(Number);
      if (state.packingTrips[ti]?.items[ii]) { state.packingTrips[ti].items[ii].packed = chk.checked; persist(); render(); }
    }));
    root.querySelectorAll('[data-del-trip]').forEach(b => b.addEventListener('click', () => { state.packingTrips.splice(+b.dataset.delTrip, 1); persist(); render(); }));
  }

  global.ATRICENT_V2 = {
    activeWardrobe,
    renderMagCollage,
    renderDailyHeroCard,
    renderAIBrainTab,
    openBulkUploadModal,
    openPowerPairingsModal,
    openInsightsModal,
    openWeatherModal,
    renderPlannerView,
    renderCalendarView,
    renderPackView,
    bindV2Events
  };
})(window);
