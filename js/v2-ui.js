// Atricent v2.0 UI modules: Bulk Neural Upload, Rearrange Shelves, Closet Insights, Multi-Look Planner, Chat, 7-Day Calendar & Pack My Bag
(function (global) {
  'use strict';

  const V = () => global.ATRICENT_VISION;
  const AI = () => global.ATRICENT_AI;
  const S = () => global.ATRICENT_STORAGE;
  const D = () => global.ATRICENT_DATA;

  function activeWardrobe(state) {
    if (!state.myClothesOnly) return state.wardrobe;
    const own = state.wardrobe.filter(i => !i.isDemo);
    return own.length ? own : state.wardrobe;
  }

  // ==================== BULK MULTI-PHOTO AI UPLOAD ====================
  function openBulkUploadModal(ctx) {
    const { state, mediaMap, openModal, toast, esc, fmtPrice, persist, render, navigate, ui } = ctx;
    const queue = [];

    openModal({
      title: 'AI Smart Upload (1–15 Photos)',
      large: true,
      bodyHtml: `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">
          <span class="engine-pill" id="bu-engine-badge">
            ${state.aiSettings?.geminiApiKey ? 'Gemini Vision AI Active' : 'On-Device Neural AI (MobileNet v2 · Free)'}
          </span>
          <label style="font-size:12px;font-weight:600;display:flex;align-items:center;gap:6px;cursor:pointer">
            <input type="checkbox" id="bu-auto-cutout" /> Auto-clean light backgrounds
          </label>
        </div>

        <label class="upload-dropzone" id="bu-drop" style="display:block;padding:22px 16px">
          <input type="file" accept="image/*" multiple id="bu-files" hidden />
          <div style="font-weight:800;font-size:14.5px">Select photos or snap with S24 camera</div>
          <div style="font-size:12px;color:var(--ink-3);margin-top:3px">Pick multiple clothes at once — AI identifies category, sub-type, color, undertone, pattern &amp; value</div>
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

        const drawQueue = () => {
          saveBtn.disabled = queue.length === 0;
          saveBtn.textContent = `Save All (${queue.length})`;
          qEl.innerHTML = queue.map((item, idx) => `
            <div class="bulk-row" data-brow="${idx}">
              <img class="bulk-thumb" src="${item.previewUrl}" alt="${esc(item.name)}" style="${item.cutoutOn ? 'object-fit:contain;background:repeating-conic-gradient(#eee 0% 25%, #fff 0% 50%) 50% / 12px 12px' : ''}" />
              <div style="min-width:0">
                <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:6px">
                  <input value="${esc(item.name)}" data-bf="name" data-bi="${idx}" style="flex:1;min-width:0;padding:6px 8px;border:1px solid var(--border-strong);border-radius:8px;font-weight:700;font-size:12.5px" />
                  <button type="button" class="btn btn-ghost btn-xs" data-brm="${idx}" title="Remove" style="color:var(--danger)">✕</button>
                </div>
                <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px">
                  <select data-bf="category" data-bi="${idx}" style="padding:5px;border:1px solid var(--border-strong);border-radius:8px;font-size:11.5px">
                    ${D().CATEGORIES.slice(1).map(c => `<option ${item.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                  </select>
                  <input value="${esc(item.colorName)}" data-bf="colorName" data-bi="${idx}" placeholder="Color" style="padding:5px 7px;border:1px solid var(--border-strong);border-radius:8px;font-size:11.5px" />
                  <input type="number" value="${item.price}" data-bf="price" data-bi="${idx}" min="0" title="Est. USD value" style="padding:5px 7px;border:1px solid var(--border-strong);border-radius:8px;font-size:11.5px" />
                </div>
                <div class="bulk-tags">
                  <span class="tag-pill tag-teal">${esc(item.engine)} · ${item.confidence}%</span>
                  <span class="tag-pill"><span class="color-dot" style="background:${esc(item.colorHex)}"></span>${esc(item.undertone)}</span>
                  <span class="tag-pill">${esc(item.pattern)}</span>
                  ${item.aiTags.slice(0, 2).map(t => `<span class="tag-pill">${esc(t)}</span>`).join('')}
                </div>
              </div>
            </div>
          `).join('');

          qEl.querySelectorAll('[data-bf]').forEach(el => {
            el.addEventListener('change', () => {
              const i = +el.dataset.bi;
              queue[i][el.dataset.bf] = el.dataset.bf === 'price' ? (Number(el.value) || 0) : el.value;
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
          pWrap.hidden = false;

          for (let i = 0; i < files.length; i++) {
            const f = files[i];
            bar.style.width = `${Math.round(((i + 0.3) / files.length) * 100)}%`;
            status.textContent = `Analyzing photo ${i + 1} of ${files.length}...`;
            const { dataUrl } = await AI().fileToResizedDataUrl(f, 740, 0.85);
            const info = await V().identifyGarment(dataUrl, f.name, {
              apiKey: state.aiSettings?.geminiApiKey || '',
              useNeural: state.aiSettings?.useNeuralVision !== false,
              onStatus: (msg) => { status.textContent = `[${i + 1}/${files.length}] ${msg}`; }
            });
            let cutUrl = dataUrl;
            if (autoCutout) {
              try { cutUrl = await AI().createTransparentCutout(dataUrl, 34); } catch {}
            }
            queue.push({ ...info, dataUrl, cutoutUrl: cutUrl, previewUrl: cutUrl, cutoutOn: autoCutout });
            root.querySelector('#bu-engine-badge').textContent = `${info.engine} (${info.confidence}% conf.)`;
            bar.style.width = `${Math.round(((i + 1) / files.length) * 100)}%`;
            drawQueue();
          }
          status.textContent = `Identified ${files.length} item(s)! Review and tap Save All.`;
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

            state.wardrobe.unshift({
              id, isDemo: false,
              name: q.name || 'Uploaded Item',
              brand: q.brand || 'Personal',
              category: q.category || 'Tops',
              subCategory: q.subCategory || q.category,
              colorName: q.colorName || 'Neutral',
              colorHex: q.colorHex || '#CFC4B4',
              undertone: q.undertone || 'Neutral',
              pattern: q.pattern || 'Solid',
              fabric: q.fabric || 'Cotton',
              season: q.seasons || ['All'],
              occasions: q.occasions || ['Summer Casual'],
              price: Number(q.price) || 0,
              wears: 0,
              favorite: false,
              image: imgRef,
              cutout: cutRef,
              formality: q.formality || 2,
              warmth: q.warmth || 2,
              styleTags: q.styleTags || state.profile.styleQuiz.aesthetics.slice(0, 2),
              notes: q.notes || ''
            });
          }
          persist();
          close();
          toast(`Added ${queue.length} AI-tagged piece(s) to your wardrobe!`);
          if (ui.route !== 'wardrobe') navigate('wardrobe');
          else render();
        });
      }
    });
  }

  // ==================== CLOSET INSIGHTS & GAP ANALYZER ====================
  function openInsightsModal(ctx) {
    const { state, imgSrc, openModal, persist, render, ui, navigate, toast, esc } = ctx;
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
              <button type="button" class="picker-tile" data-style-gem="${esc(it.id)}" title="Style ${esc(it.name)}">
                <img src="${esc(imgSrc(it.image))}" alt="${esc(it.name)}" style="object-fit:cover;border-radius:6px" />
                <span>${esc(it.name)}</span>
              </button>
            `).join('')}
          </div>
        ` : `<p style="font-size:12.5px;color:var(--ink-3);margin-bottom:16px">Amazing — you wear everything in your closet regularly!</p>`}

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
          state.colorSeason = b.dataset.pickCs;
          ui.aiResult = null;
          persist(); close(); openInsightsModal(ctx);
          toast(`Color season set to ${state.colorSeason}`);
        }));
        root.querySelectorAll('[data-style-gem]').forEach(b => b.addEventListener('click', () => {
          const it = state.wardrobe.find(x => x.id === b.dataset.styleGem);
          if (!it) return;
          ui.aiLocked = { [it.category]: it.id };
          ui.aiResult = null;
          ui.outfitsMode = 'ai';
          close(); navigate('outfits');
          toast(`AI Stylist styling your underworn ${it.name}!`);
        }));
        root.querySelectorAll('[data-gap-shop]').forEach(b => b.addEventListener('click', () => {
          close(); navigate('shop');
        }));
      }
    });
  }

  // ==================== WEATHER MODAL (FREE OPEN-METEO) ====================
  function openWeatherModal(ctx) {
    const { state, openModal, persist, render, ui, toast } = ctx;
    const presets = ['Hyderabad', 'Mumbai', 'Bengaluru', 'Delhi', 'Chennai', 'Kolkata', 'London', 'New York'];
    openModal({
      title: 'Local Weather for Outfit Picks',
      bodyHtml: `
        <p style="margin-top:0;font-size:12.5px;color:var(--ink-2)">Powered by free Open-Meteo (no API key). Tailors daily outfit warmth automatically.</p>
        <div style="display:flex;gap:8px;margin-bottom:12px">
          <input id="wx-city" value="${esc(state.weather?.city || 'Hyderabad')}" placeholder="Enter city..." style="flex:1;padding:9px 12px;border:1px solid var(--border-strong);border-radius:var(--r-pill)" />
          <button type="button" class="btn btn-primary btn-sm" id="wx-fetch">Update</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:7px">
          ${presets.map(c => `<button type="button" class="chip" data-wx-preset="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>
        <div id="wx-msg" style="margin-top:10px;font-size:12.5px;color:var(--brand-deep);font-weight:600"></div>
      `,
      onMount(root, close) {
        const msg = root.querySelector('#wx-msg');
        const go = async (city) => {
          msg.textContent = `Fetching weather for ${city}...`;
          try {
            const wx = await AI().fetchLocalWeather(city);
            state.weather = wx;
            ui.aiWeather = wx.mode;
            ui.aiResult = null;
            persist(); close(); render();
            toast(`${wx.city}: ${wx.tempC}°C ${wx.label} — outfits updated!`);
          } catch {
            msg.textContent = 'Offline or city unavailable — use manual Cool / Mild / Warm pills anytime.';
          }
        };
        root.querySelector('#wx-fetch').addEventListener('click', () => go(root.querySelector('#wx-city').value));
        root.querySelectorAll('[data-wx-preset]').forEach(b => b.addEventListener('click', () => go(b.dataset.wxPreset)));
      }
    });
  }

  // ==================== MULTI-LOOK PLANNER + CHAT ====================
  function renderPlannerView(ctx) {
    const { state, ui, esc, imgSrc, fmtPrice } = ctx;
    const w = activeWardrobe(state);
    if (!ui.multiLooks || !ui.multiLooks.length) {
      ui.multiLooks = AI().generateMultipleLooks({ wardrobe: w, weather: ui.aiWeather, quiz: state.profile.styleQuiz, colorSeason: state.colorSeason });
    }
    return `
      <div class="toolbar-row">
        <div>
          <strong style="font-size:15px">5 Curated Style Suggestions</strong>
          <div style="font-size:12px;color:var(--ink-2)">Using ${state.myClothesOnly ? 'your uploaded clothes only' : 'your full wardrobe'} · ${esc(state.weather?.city || 'Local')} ${state.weather?.tempC ?? 27}°C</div>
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
            <div class="mini-collage layout-${(lk.layoutIdx || 0) % 3}">
              ${lk.items.slice(0, 4).map(it => `<img src="${esc(imgSrc(it.cutout || it.image))}" alt="${esc(it.name)}" />`).join('')}
            </div>
            <div style="font-size:11.5px;color:var(--ink-2);line-height:1.4">${esc(lk.explanation)}</div>
            <div style="font-size:12px;font-weight:700" class="tabular">${fmtPrice(lk.totalValue)} · ${lk.items.length} pcs</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:auto">
              <button type="button" class="btn btn-outline btn-xs" data-ml-rearr="${idx}">Rearrange</button>
              <button type="button" class="btn btn-soft btn-xs" data-ml-tryon="${idx}">Try On</button>
              <button type="button" class="btn btn-dark btn-xs" data-ml-save="${idx}">Save</button>
              <button type="button" class="btn btn-ghost btn-xs" data-ml-cal="${idx}" title="Schedule to Today">Plan</button>
            </div>
          </article>
        `).join('')}
      </div>

      <div class="chat-panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <strong style="font-size:14px">AI Stylist Chat</strong>
          <span class="engine-pill">${state.aiSettings?.geminiApiKey ? 'Gemini Live' : 'Free On-Device AI'}</span>
        </div>
        <div class="chat-log" id="stylist-chat-log">
          ${state.chatHistory.slice(-10).map(m => `<div class="chat-msg ${m.role === 'user' ? 'is-user' : 'is-ai'}">${esc(m.text)}</div>`).join('')}
        </div>
        <div class="pill-strip" style="margin-bottom:8px">
          ${['Swap shoes for sneakers', 'Remove blazer', 'Wedding evening look', 'Rainy office day'].map(q => `<button type="button" class="chip" data-chat-q="${esc(q)}">${esc(q)}</button>`).join('')}
        </div>
        <form id="stylist-chat-form" style="display:flex;gap:8px">
          <input id="stylist-chat-in" placeholder="Ask anything... e.g. 'swap pants for jeans' or 'smart brunch look'" style="flex:1;min-width:0;padding:9px 12px;border:1px solid var(--border-strong);border-radius:var(--r-pill);outline:none" />
          <button type="submit" class="btn btn-primary btn-sm">Send</button>
        </form>
      </div>
    `;
  }

  // ==================== 7-DAY OUTFIT CALENDAR ====================
  function getWeekDates() {
    const out = [];
    const base = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      out.push({ iso, day: d.toLocaleDateString('en-IN', { weekday: 'short' }), num: d.getDate(), isToday: i === 0 });
    }
    return out;
  }

  function renderCalendarView(ctx) {
    const { state, esc, imgSrc } = ctx;
    const week = getWeekDates();
    return `
      <div class="toolbar-row">
        <div>
          <strong style="font-size:15px">7-Day Outfit Calendar</strong>
          <div style="font-size:12px;color:var(--ink-2)">Plan your week ahead and mark looks Worn to track real cost-per-wear.</div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="auto-plan-week">Auto-Plan My Week</button>
      </div>
      <div class="cal-grid">
        ${week.map(d => {
          const entry = state.calendar[d.iso];
          return `
            <div class="cal-day ${d.isToday ? 'is-today' : ''}">
              <div class="cal-date"><span>${d.isToday ? 'TODAY' : esc(d.day)}</span><span>${d.num}</span></div>
              ${entry ? `
                <img class="cal-thumb" src="${esc(imgSrc(entry.image))}" alt="${esc(entry.title)}" />
                <strong style="font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(entry.title)}</strong>
                <div style="display:flex;gap:4px;margin-top:auto">
                  <button type="button" class="btn ${entry.worn ? 'btn-soft' : 'btn-dark'} btn-xs" style="flex:1;height:26px;font-size:10.5px" data-cal-worn="${esc(d.iso)}">${entry.worn ? 'Worn ✓' : 'Mark Worn'}</button>
                  <button type="button" class="btn btn-ghost btn-xs" style="height:26px;padding:0 6px" data-cal-clear="${esc(d.iso)}">✕</button>
                </div>
              ` : `
                <div style="flex:1;display:flex;align-items:center;justify-content:center;color:var(--ink-3);font-size:11px;text-align:center">No outfit planned</div>
                <button type="button" class="btn btn-outline btn-xs" style="width:100%" data-cal-gen="${esc(d.iso)}">+ Suggest</button>
              `}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  // ==================== PACK MY BAG CAPSULE PLANNER ====================
  function renderPackView(ctx) {
    const { state, esc, imgSrc } = ctx;
    return `
      <div class="studio-card" style="margin-bottom:16px">
        <strong style="font-size:15px;display:block;margin-bottom:4px">Pack My Bag — Capsule Trip Planner</strong>
        <p style="margin:0 0 12px;font-size:12.5px;color:var(--ink-2)">AI selects the fewest versatile pieces from your wardrobe for maximum outfit combinations.</p>
        <form id="pack-form" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;align-items:end">
          <div class="field" style="margin:0"><label>Destination</label><input id="pk-dest" value="Goa Weekend" /></div>
          <div class="field" style="margin:0"><label>Days</label><input id="pk-days" type="number" min="2" max="14" value="4" /></div>
          <div class="field" style="margin:0"><label>Weather</label>
            <select id="pk-wx"><option value="warm">Warm</option><option value="mild">Mild</option><option value="cool">Cool</option></select>
          </div>
          <div class="field" style="margin:0"><label>Vibe</label>
            <select id="pk-occ"><option>Travel</option><option>Summer Casual</option><option>Office</option><option>Evening / Festive</option></select>
          </div>
          <button type="submit" class="btn btn-primary btn-sm" style="height:40px">Generate Packing List</button>
        </form>
      </div>

      ${state.packingTrips.map((trip, ti) => {
        const done = trip.items.filter(i => i.packed).length;
        return `
          <div class="studio-card" style="margin-bottom:14px">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
              <div>
                <strong style="font-size:15px">${esc(trip.dest)} · ${trip.days} Days</strong>
                <div style="font-size:12px;color:var(--brand-deep);font-weight:700">${trip.items.length} pieces → ${trip.outfitCount}+ mix-and-match outfits · ${done}/${trip.items.length} packed</div>
              </div>
              <button type="button" class="btn btn-danger btn-xs" data-del-trip="${ti}">Delete</button>
            </div>
            <div class="pack-list">
              ${trip.items.map((it, ii) => `
                <label class="pack-row ${it.packed ? 'is-packed' : ''}">
                  <input type="checkbox" ${it.packed ? 'checked' : ''} data-pk-chk="${ti}:${ii}" />
                  <img src="${esc(imgSrc(it.image))}" alt="${esc(it.name)}" />
                  <div style="flex:1;min-width:0">
                    <div style="font-size:13px;font-weight:700">${esc(it.name)}</div>
                    <div style="font-size:11px;color:var(--ink-3)">${esc(it.category)} · ${esc(it.colorName || '')}</div>
                  </div>
                </label>
              `).join('')}
            </div>
          </div>
        `;
      }).join('')}
      ${!state.packingTrips.length ? `<div class="empty-state"><h4>No trips planned yet</h4><p>Enter a destination above to build a smart capsule packing list from your closet.</p></div>` : ''}
    `;
  }

  function bindV2Events(root, ctx) {
    const { state, ui, persist, render, toast, saveAIOutfitToCollection, launchTryOnWithIds } = ctx;

    // Multi-look planner
    const myOnly = root.querySelector('#toggle-my-only');
    if (myOnly) myOnly.addEventListener('click', () => {
      state.myClothesOnly = !state.myClothesOnly;
      ui.multiLooks = null; ui.aiResult = null;
      persist(); render();
      toast(state.myClothesOnly ? 'Styling with your uploaded clothes only!' : 'Using full wardrobe');
    });
    const regen = root.querySelector('#regen-multi-looks');
    if (regen) regen.addEventListener('click', () => {
      ui.multiLooks = AI().generateMultipleLooks({ wardrobe: activeWardrobe(state), weather: ui.aiWeather, quiz: state.profile.styleQuiz, colorSeason: state.colorSeason });
      render(); toast('Generated 5 fresh style edits!');
    });
    root.querySelectorAll('[data-ml-rearr]').forEach(b => b.addEventListener('click', () => {
      const lk = ui.multiLooks[+b.dataset.mlRearr];
      if (lk) {
        lk.layoutIdx = ((lk.layoutIdx || 0) + 1) % 3;
        if (lk.items.length > 1) lk.items.push(lk.items.shift());
        render();
        toast('Rearranged flat-lay layout!');
      }
    }));
    root.querySelectorAll('[data-ml-tryon]').forEach(b => b.addEventListener('click', () => {
      const lk = ui.multiLooks[+b.dataset.mlTryon];
      if (lk) launchTryOnWithIds(lk.itemIds);
    }));
    root.querySelectorAll('[data-ml-save]').forEach(b => b.addEventListener('click', () => {
      const lk = ui.multiLooks[+b.dataset.mlSave];
      if (lk) saveAIOutfitToCollection(lk);
    }));
    root.querySelectorAll('[data-ml-cal]').forEach(b => b.addEventListener('click', () => {
      const lk = ui.multiLooks[+b.dataset.mlCal];
      if (!lk) return;
      const today = new Date().toISOString().slice(0, 10);
      state.calendar[today] = { outfitId: lk.id, title: lk.title, occasion: lk.occasion, itemIds: lk.itemIds, image: lk.items[0]?.image || 'assets/looks/look_1.jpg', worn: false };
      persist(); toast(`Scheduled "${lk.title}" for Today!`);
    }));

    // Stylist chat
    const chatSend = async (msg) => {
      if (!msg) return;
      state.chatHistory.push({ role: 'user', text: msg });
      persist(); render();
      const activeLook = ui.aiResult || (ui.multiLooks && ui.multiLooks[0]) || null;
      const res = await AI().answerStylistChat({
        message: msg, currentLook: activeLook, wardrobe: activeWardrobe(state),
        quiz: state.profile.styleQuiz, colorSeason: state.colorSeason,
        weather: state.weather, geminiApiKey: state.aiSettings?.geminiApiKey || ''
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
    if (chatForm) chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = root.querySelector('#stylist-chat-in');
      const txt = inp.value.trim(); inp.value = '';
      chatSend(txt);
    });
    root.querySelectorAll('[data-chat-q]').forEach(b => b.addEventListener('click', () => chatSend(b.dataset.chatQ)));

    // 7-day calendar
    const autoWeek = root.querySelector('#auto-plan-week');
    if (autoWeek) autoWeek.addEventListener('click', () => {
      const w = activeWardrobe(state);
      const week = getWeekDates();
      const looks = AI().generateMultipleLooks({ wardrobe: w, weather: ui.aiWeather, quiz: state.profile.styleQuiz, colorSeason: state.colorSeason });
      const bundledLooks = state.outfits.filter(o => o.image && o.image.startsWith('assets/'));
      week.forEach((d, idx) => {
        const lk = looks[idx % looks.length];
        const fallbackImg = (bundledLooks.length ? bundledLooks[idx % bundledLooks.length].image : '') || lk.items[0]?.image || 'assets/looks/look_1.jpg';
        state.calendar[d.iso] = { outfitId: lk.id, title: lk.title, occasion: lk.occasion, itemIds: lk.itemIds, image: fallbackImg, worn: false };
      });
      persist(); render(); toast('Auto-planned all 7 days!');
    });
    root.querySelectorAll('[data-cal-gen]').forEach(b => b.addEventListener('click', () => {
      const iso = b.dataset.calGen;
      const lk = AI().generateOutfit({ wardrobe: activeWardrobe(state), weather: ui.aiWeather, quiz: state.profile.styleQuiz, colorSeason: state.colorSeason });
      state.calendar[iso] = { outfitId: lk.id, title: lk.title, occasion: lk.occasion, itemIds: lk.itemIds, image: lk.items[0]?.image || 'assets/looks/look_1.jpg', worn: false };
      persist(); render(); toast('Suggested outfit added!');
    }));
    root.querySelectorAll('[data-cal-worn]').forEach(b => b.addEventListener('click', () => {
      const e = state.calendar[b.dataset.calWorn];
      if (!e || e.worn) return;
      e.worn = true;
      (e.itemIds || []).forEach(id => {
        const w = state.wardrobe.find(x => x.id === id);
        if (w) w.wears = (w.wears || 0) + 1;
      });
      persist(); render(); toast('Marked Worn — cost-per-wear updated!');
    }));
    root.querySelectorAll('[data-cal-clear]').forEach(b => b.addEventListener('click', () => {
      delete state.calendar[b.dataset.calClear];
      persist(); render();
    }));

    // Pack My Bag
    const pkForm = root.querySelector('#pack-form');
    if (pkForm) pkForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const trip = AI().generatePackingList({
        wardrobe: activeWardrobe(state),
        dest: root.querySelector('#pk-dest').value.trim() || 'Trip',
        days: Number(root.querySelector('#pk-days').value) || 4,
        weather: root.querySelector('#pk-wx').value,
        occasion: root.querySelector('#pk-occ').value
      });
      state.packingTrips.unshift(trip);
      persist(); render();
      toast(`Built ${trip.items.length}-piece capsule for ${trip.dest}!`);
    });
    root.querySelectorAll('[data-pk-chk]').forEach(chk => chk.addEventListener('change', () => {
      const [ti, ii] = chk.dataset.pkChk.split(':').map(Number);
      if (state.packingTrips[ti]?.items[ii]) {
        state.packingTrips[ti].items[ii].packed = chk.checked;
        persist(); render();
      }
    }));
    root.querySelectorAll('[data-del-trip]').forEach(b => b.addEventListener('click', () => {
      state.packingTrips.splice(+b.dataset.delTrip, 1);
      persist(); render();
    }));
  }

  global.ATRICENT_V2 = {
    activeWardrobe,
    openBulkUploadModal,
    openInsightsModal,
    openWeatherModal,
    renderPlannerView,
    renderCalendarView,
    renderPackView,
    bindV2Events
  };
})(window);
