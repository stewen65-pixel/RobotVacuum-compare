/* RobotVacuum-compare — Interactive 3-View Comparison App (Zero Dependencies) */
(function () {
  "use strict";

  const WORKER_API_BASE = "https://robotvacuum-compare-api.stewen65.workers.dev";
  const STORAGE_COMPARE = "rv_compare_slots_v1";
  const STORAGE_AUTHOR = "rv_note_author_v1";
  const STORAGE_NOTE_TOKENS = "rv_note_tokens_v1";

  const DATA = window.VACUUM_DATA || { vacuums: [] };
  const ITEMS = Array.isArray(DATA.vacuums) ? DATA.vacuums : [];
  const ITEM_MAP = new Map(ITEMS.map((x) => [x.id, x]));

  const state = {
    view: "catalog",
    search: "",
    category: "ALL",
    sort: "order",
    matrixSort: "order",
    filters: {
      hotWash75: false,
      slim100: false,
      extArm: false,
      antiTangle: false,
      aiCam: false,
      under12k: false,
      globalDim: false,
    },
    cardImgMode: {}, // itemId -> 'ext' | 'dim'
    compareIds: loadCompareIds(),
    diffOnly: false,
    cloudNotes: {}, // itemId -> Array<note>
    lightbox: { open: false, slides: [], index: 0 },
  };

  function loadCompareIds() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_COMPARE) || "[]");
      const valid = saved.filter((id) => ITEM_MAP.has(id)).slice(0, 4);
      if (valid.length >= 2) return valid;
    } catch (_) {}
    return ITEMS.slice(0, 3).map((x) => x.id);
  }

  function saveCompareIds() {
    try {
      localStorage.setItem(STORAGE_COMPARE, JSON.stringify(state.compareIds));
    } catch (_) {}
  }

  function getNoteTokens() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_NOTE_TOKENS) || "{}");
    } catch (_) {
      return {};
    }
  }

  function saveNoteToken(noteId, token) {
    try {
      const all = getNoteTokens();
      all[noteId] = token;
      localStorage.setItem(STORAGE_NOTE_TOKENS, JSON.stringify(all));
    } catch (_) {}
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtPrice(n) {
    return n ? `NT$${Number(n).toLocaleString("zh-TW")}` : "—";
  }

  function fmtPa(n) {
    return n ? `${Number(n).toLocaleString("zh-TW")} Pa` : "—";
  }

  function fmtHot(c) {
    return c > 0 ? `${c}°C 熱水洗` : "無熱水洗";
  }

  function fmtWater(c, d) {
    if (!c && !d) return "純自動集塵座";
    return `清 ${c}L / 污 ${d}L`;
  }

  function splitBullets(text) {
    return String(text || "")
      .split(/[；;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  /* ── Header & Cloud Fetch ── */
  function renderHeaderMeta() {
    const meta = document.getElementById("header-meta");
    const countCat = document.getElementById("count-catalog");
    if (countCat) countCat.textContent = String(ITEMS.length);
    if (meta) {
      const brands = new Set(ITEMS.map((x) => x.brand.split(" ")[0])).size;
      const minP = Math.min(...ITEMS.map((x) => x.price_ntd || 99999));
      const maxP = Math.max(...ITEMS.map((x) => x.price_ntd || 0));
      meta.textContent = `已收錄 ${ITEMS.length} 台台灣公司貨（${brands} 大品牌・${fmtPrice(minP)}–${fmtPrice(maxP)}）｜更新：${(DATA.generated_at || "").slice(0, 16)}`;
    }
    updateCompareBadge();
  }

  function updateCompareBadge() {
    const badge = document.getElementById("count-compare");
    if (!badge) return;
    if (state.compareIds.length > 0) {
      badge.style.display = "inline-flex";
      badge.textContent = String(state.compareIds.length);
    } else {
      badge.style.display = "none";
    }
  }

  async function fetchPendingCount() {
    const badge = document.getElementById("header-pending-badge");
    if (!badge) return;
    try {
      const res = await fetch(`${WORKER_API_BASE}/api/requests?status=pending`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const count = Array.isArray(data.requests) ? data.requests.length : (data.pending_count || 0);
      badge.textContent = `待加入 ${count} 台`;
      badge.classList.toggle("has-pending", count > 0);
    } catch (_) {
      badge.textContent = "待加入 0 台";
    }
  }

  async function fetchCloudNotes() {
    try {
      const res = await fetch(`${WORKER_API_BASE}/api/notes`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.notes && typeof data.notes === "object") {
        state.cloudNotes = data.notes;
        if (state.view === "catalog") renderCatalog();
      }
    } catch (_) {}
  }

  /* ── Filtering & Sorting ── */
  function sortItems(list, sortKey) {
    const arr = [...list];
    switch (sortKey) {
      case "newest":
        return arr.reverse();
      case "price-asc":
        return arr.sort((a, b) => (a.price_ntd || 99999) - (b.price_ntd || 99999));
      case "price-desc":
        return arr.sort((a, b) => (b.price_ntd || 0) - (a.price_ntd || 0));
      case "suction-desc":
        return arr.sort((a, b) => (b.suction_pa || 0) - (a.suction_pa || 0));
      case "height-asc":
        return arr.sort((a, b) => (a.robot_height_mm || 999) - (b.robot_height_mm || 999));
      case "hotwash-desc":
        return arr.sort((a, b) => (b.hot_water_wash_c || 0) - (a.hot_water_wash_c || 0));
      case "battery-desc":
        return arr.sort((a, b) => (b.battery_mah || 0) - (a.battery_mah || 0));
      default:
        return arr;
    }
  }

  function getFilteredItems() {
    const q = state.search.trim().toLowerCase();
    const filtered = ITEMS.filter((item) => {
      if (state.category !== "ALL" && item.category !== state.category) return false;
      if (state.filters.hotWash75 && !(item.hot_water_wash_c >= 75)) return false;
      if (state.filters.slim100 && !(item.robot_height_mm < 100)) return false;
      if (state.filters.extArm && !item.has_extendable_arm) return false;
      if (state.filters.antiTangle && !item.has_anti_tangle) return false;
      if (state.filters.aiCam && !item.has_ai_camera) return false;
      if (state.filters.under12k && !(item.price_ntd <= 12000)) return false;
      if (q) {
        const notesText = (state.cloudNotes[item.id] || []).map((n) => `${n.author} ${n.text}`).join(" ");
        const hay = [
          item.brand,
          item.model,
          item.display_name,
          item.category,
          item.mop_type,
          item.edge_cleaning,
          item.anti_tangle,
          item.hot_water_wash_text,
          item.navigation_avoidance,
          item.discussion_summary,
          item.pros,
          item.cons,
          item.warranty_tw,
          notesText,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return sortItems(filtered, state.sort);
  }

  /* ── Category Pills ── */
  function renderCategoryPills() {
    const wrap = document.getElementById("category-pills");
    if (!wrap) return;
    const cats = ["ALL", ...new Set(ITEMS.map((x) => x.category))];
    wrap.innerHTML = cats
      .map((c) => {
        const label = c === "ALL" ? `全部 (${ITEMS.length})` : `${c} (${ITEMS.filter((x) => x.category === c).length})`;
        const active = state.category === c ? " active" : "";
        return `<button class="pill${active}" data-cat="${esc(c)}" type="button">${esc(label)}</button>`;
      })
      .join("");
    wrap.querySelectorAll("[data-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.category = btn.dataset.cat;
        renderCategoryPills();
        renderCatalog();
      });
    });
  }

  /* ── View 1: Catalog ── */
  function renderCatalog() {
    const grid = document.getElementById("catalog-grid");
    const summary = document.getElementById("filter-summary");
    if (!grid) return;
    const list = getFilteredItems();
    if (summary) {
      summary.textContent =
        list.length === ITEMS.length
          ? `顯示全部 ${ITEMS.length} 台 2 萬以下熱門掃地機器人`
          : `篩選結果：${list.length} / ${ITEMS.length} 台`;
    }
    if (!list.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;text-align:center;padding:48px 16px;color:var(--ink-muted);">找不到符合條件的機型，請調整關鍵字或取消部分亮點篩選。</div>`;
      return;
    }

    grid.innerHTML = list
      .map((item) => {
        const mode = state.filters.globalDim ? "dim" : state.cardImgMode[item.id] || "ext";
        const imgSrc = mode === "dim" ? item.image_dim : item.image_ext;
        const inCompare = state.compareIds.includes(item.id);
        const notesCount = (state.cloudNotes[item.id] || []).length;
        const badges = [];
        if (item.has_roller_mop) badges.push(`<span class="chip chip-pine">🌀 活水滾筒洗地</span>`);
        if (item.hot_water_wash_c >= 75) badges.push(`<span class="chip chip-clay">🔥 ${item.hot_water_wash_c}°C 熱水洗</span>`);
        if (item.robot_height_mm < 100) badges.push(`<span class="chip chip-pine">📏 超薄 ${item.robot_height_mm}mm</span>`);
        if (item.has_ai_camera) badges.push(`<span class="chip">👁️ AI 視覺避障</span>`);
        if (item.has_anti_tangle) badges.push(`<span class="chip">✂️ 零纏繞</span>`);

        return `
        <article class="car-card" data-id="${esc(item.id)}">
          <div class="card-img-wrap product-img-wrap" data-open-lightbox="${esc(item.id)}">
            <img src="${esc(imgSrc)}" alt="${esc(item.display_name)}" loading="lazy" />
            <div class="img-switch" onclick="event.stopPropagation()">
              <button class="img-switch-btn${mode === "ext" ? " active" : ""}" data-img-mode="ext" data-id="${esc(item.id)}" type="button">外觀</button>
              <button class="img-switch-btn${mode === "dim" ? " active" : ""}" data-img-mode="dim" data-id="${esc(item.id)}" type="button">尺碼圖</button>
            </div>
            <span class="card-cat-badge">${esc(item.category)}</span>
          </div>
          <div class="card-body">
            <div class="card-kicker">${esc(item.brand)} · ${esc(item.market_status)}</div>
            <h3 class="card-title">${esc(item.model)}</h3>
            <div class="card-price-row">
              <span class="card-price">${fmtPrice(item.price_ntd)}</span>
              <span class="card-rec">推薦：${esc(item.recommender)}</span>
            </div>
            <div class="card-badges">${badges.slice(0, 4).join("")}</div>
            <div class="spec-mini-grid">
              <div class="spec-mini"><span>最大吸力</span><strong>${fmtPa(item.suction_pa)}</strong></div>
              <div class="spec-mini"><span>機身高度</span><strong>${item.robot_height_mm} mm</strong></div>
              <div class="spec-mini"><span>熱水洗烘</span><strong>${fmtHot(item.hot_water_wash_c)}</strong></div>
              <div class="spec-mini"><span>清/污水箱</span><strong>${fmtWater(item.clean_water_l, item.dirty_water_l)}</strong></div>
            </div>
            <p class="card-summary">${esc(item.discussion_summary)}</p>
            <div class="card-footer">
              <button class="btn btn-sm${inCompare ? " btn-primary" : ""}" data-toggle-compare="${esc(item.id)}" type="button">
                ${inCompare ? "✓ 已在比較" : "＋ 加入比較"}
              </button>
              <button class="btn btn-sm" data-open-detail="${esc(item.id)}" type="button">
                完整規格${notesCount ? ` · 筆記 ${notesCount}` : ""}
              </button>
            </div>
          </div>
        </article>`;
      })
      .join("");

    grid.querySelectorAll("[data-img-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filters.globalDim = false;
        document.querySelector('[data-filter="globalDim"]')?.classList.remove("active");
        state.cardImgMode[btn.dataset.id] = btn.dataset.imgMode;
        renderCatalog();
      });
    });

    grid.querySelectorAll("[data-open-lightbox]").forEach((el) => {
      el.addEventListener("click", () => {
        const item = ITEM_MAP.get(el.dataset.openLightbox);
        if (!item) return;
        const mode = state.filters.globalDim ? "dim" : state.cardImgMode[item.id] || "ext";
        openLightbox(
          [
            { src: item.image_ext, caption: `${item.display_name} — 官方產品圖` },
            { src: item.image_dim, caption: `${item.display_name} — 機身與基座等比例尺碼藍圖（${item.robot_dim_mm}）` },
          ],
          mode === "dim" ? 1 : 0
        );
      });
    });

    grid.querySelectorAll("[data-toggle-compare]").forEach((btn) => {
      btn.addEventListener("click", () => toggleCompare(btn.dataset.toggleCompare));
    });

    grid.querySelectorAll("[data-open-detail]").forEach((btn) => {
      btn.addEventListener("click", () => openDetailModal(btn.dataset.openDetail));
    });
  }

  function toggleCompare(id) {
    const idx = state.compareIds.indexOf(id);
    if (idx >= 0) {
      state.compareIds.splice(idx, 1);
    } else {
      if (state.compareIds.length >= 4) {
        alert("並列比較最多同時選擇 4 台，請先移除其中一台。");
        return;
      }
      state.compareIds.push(id);
    }
    saveCompareIds();
    updateCompareBadge();
    renderCatalog();
    if (state.view === "compare") renderCompare();
  }

  /* ── View 2: Side-by-Side Compare ── */
  function renderCompare() {
    const slotsWrap = document.getElementById("compare-slots");
    const scaleWrap = document.getElementById("compare-scale-wrap");
    const tableWrap = document.getElementById("compare-table-wrap");
    if (!slotsWrap || !scaleWrap || !tableWrap) return;

    while (state.compareIds.length < 2 && ITEMS.length >= 2) {
      const next = ITEMS.find((x) => !state.compareIds.includes(x.id));
      if (!next) break;
      state.compareIds.push(next.id);
    }

    slotsWrap.innerHTML = state.compareIds
      .map((id, idx) => {
        const opts = ITEMS.map(
          (x) => `<option value="${esc(x.id)}"${x.id === id ? " selected" : ""}>${esc(x.brand.split(" ")[0])} ${esc(x.model)}（${fmtPrice(x.price_ntd)}）</option>`
        ).join("");
        return `
        <div class="compare-slot">
          <span class="slot-index">機型 ${idx + 1}</span>
          <select class="slot-select" data-slot-idx="${idx}">${opts}</select>
          ${state.compareIds.length > 2 ? `<button class="slot-remove" data-remove-slot="${idx}" type="button" title="移除欄位">×</button>` : ""}
        </div>`;
      })
      .join("");

    slotsWrap.querySelectorAll(".slot-select").forEach((sel) => {
      sel.addEventListener("change", () => {
        state.compareIds[Number(sel.dataset.slotIdx)] = sel.value;
        saveCompareIds();
        updateCompareBadge();
        renderCompare();
      });
    });

    slotsWrap.querySelectorAll("[data-remove-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.compareIds.splice(Number(btn.dataset.removeSlot), 1);
        saveCompareIds();
        updateCompareBadge();
        renderCompare();
      });
    });

    const addBtn = document.getElementById("add-slot-btn");
    if (addBtn) addBtn.disabled = state.compareIds.length >= 4;

    const selected = state.compareIds.map((id) => ITEM_MAP.get(id)).filter(Boolean);
    if (selected.length < 2) {
      scaleWrap.innerHTML = "";
      tableWrap.innerHTML = `<div style="padding:32px;text-align:center;color:var(--ink-muted);">請至少選擇 2 台機型進行並列比較。</div>`;
      return;
    }

    // Visual Scale Bars
    const metrics = [
      { key: "price_ntd", label: "參考售價（越低越省）", best: "min", fmt: (v) => fmtPrice(v), badge: "最超值" },
      { key: "suction_pa", label: "最大吸力（Pa）", best: "max", fmt: (v) => fmtPa(v), badge: "吸力王" },
      { key: "robot_height_mm", label: "主機高度（越薄越好鑽沙發）", best: "min", fmt: (v) => `${v} mm`, badge: "最輕薄" },
      { key: "hot_water_wash_c", label: "熱水洗拖布溫度（°C）", best: "max", fmt: (v) => (v > 0 ? `${v}°C` : "無熱水洗"), badge: "最高溫" },
      { key: "battery_mah", label: "電池容量（mAh）", best: "max", fmt: (v) => `${v} mAh`, badge: "續航王" },
      { key: "clean_water_l", label: "清水箱容量（L）", best: "max", fmt: (v) => (v > 0 ? `${v} L` : "無水箱"), badge: "最大水箱" },
    ];

    scaleWrap.innerHTML = `
      <div class="scale-grid">
        ${metrics
          .map((m) => {
            const vals = selected.map((x) => Number(x[m.key] || 0));
            const maxV = Math.max(...vals, 1);
            const positiveVals = vals.filter((v) => v > 0);
            const bestV = m.best === "min" ? Math.min(...positiveVals) : Math.max(...vals);
            return `
            <div class="scale-card">
              <h4>${esc(m.label)}</h4>
              ${selected
                .map((x) => {
                  const v = Number(x[m.key] || 0);
                  const pct = m.best === "min" ? Math.max(18, Math.round((v / maxV) * 100)) : Math.max(8, Math.round((v / maxV) * 100));
                  const isBest = v > 0 && v === bestV && new Set(vals).size > 1;
                  return `
                  <div class="scale-item">
                    <div class="scale-label-row" style="min-width:0;">
                      <span class="scale-name" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(x.brand.split(" ")[0])} ${esc(x.model)}</span>
                      <span class="scale-val-group" style="display:inline-flex;align-items:center;gap:6px;flex-shrink:0;">
                        ${isBest ? `<span class="best-pill" style="flex-shrink:0;">★ ${esc(m.badge)}</span>` : ""}
                        <strong>${esc(m.fmt(v))}</strong>
                      </span>
                    </div>
                    <div class="scale-track"><div class="scale-fill${isBest ? " is-best" : ""}" style="width:${pct}%"></div></div>
                  </div>`;
                })
                .join("")}
            </div>`;
          })
          .join("")}
      </div>`;

    // Comparison Table
    const rows = [
      { group: "基本資訊", label: "產品分類", fn: (x) => x.category },
      { group: "基本資訊", label: "台灣參考售價", fn: (x) => x.price_text },
      { group: "基本資訊", label: "台灣保固條件", fn: (x) => x.warranty_tw },
      { group: "清潔核心", label: "最大吸力", fn: (x) => fmtPa(x.suction_pa) },
      { group: "清潔核心", label: "拖地機構", fn: (x) => x.mop_type },
      { group: "清潔核心", label: "邊角貼邊設計", fn: (x) => x.edge_cleaning },
      { group: "清潔核心", label: "防纏繞設計", fn: (x) => x.anti_tangle },
      { group: "全能基座", label: "熱水洗拖布", fn: (x) => x.hot_water_wash_text },
      { group: "全能基座", label: "熱風烘乾", fn: (x) => x.drying_text },
      { group: "全能基座", label: "清／污水箱容量", fn: (x) => fmtWater(x.clean_water_l, x.dirty_water_l) },
      { group: "全能基座", label: "集塵袋容量", fn: (x) => `${x.dust_bag_l} L` },
      { group: "導航與通過性", label: "導航與避障", fn: (x) => x.navigation_avoidance },
      { group: "導航與通過性", label: "主機尺寸（寬×深×高）", fn: (x) => x.robot_dim_mm },
      { group: "導航與通過性", label: "基座尺寸（寬×深×高）", fn: (x) => x.dock_dim_mm },
      { group: "導航與通過性", label: "拖布抬升 / 越障", fn: (x) => `抬升 ${x.mop_lift_mm}mm / 越障 ${x.obstacle_climb_mm}mm` },
      { group: "導航與通過性", label: "電池容量", fn: (x) => `${x.battery_mah} mAh` },
      { group: "口碑評價", label: "網路討論口碑摘要", fn: (x) => x.discussion_summary },
      { group: "口碑評價", label: "主要優點", fn: (x) => x.pros },
      { group: "口碑評價", label: "注意／缺點", fn: (x) => x.cons },
    ];

    let lastGroup = "";
    const bodyHtml = rows
      .map((r) => {
        const vals = selected.map((x) => String(r.fn(x) || "—"));
        const allSame = new Set(vals).size <= 1;
        if (state.diffOnly && allSame) return "";
        let groupRow = "";
        if (r.group !== lastGroup) {
          lastGroup = r.group;
          groupRow = `<tr class="group-row"><td colspan="${selected.length + 1}">${esc(r.group)}</td></tr>`;
        }
        return `${groupRow}<tr class="${allSame ? "" : "is-diff"}"><th>${esc(r.label)}</th>${vals.map((v) => `<td>${esc(v)}</td>`).join("")}</tr>`;
      })
      .join("");

    tableWrap.innerHTML = `
      <table class="compare-table">
        <thead>
          <tr>
            <th>比較項目</th>
            ${selected
              .map(
                (x) => `
              <th>
                <div class="cmp-head-card">
                  <img class="cmp-thumb" src="${esc(x.image_ext)}" alt="${esc(x.display_name)}" />
                  <img class="cmp-thumb cmp-dim" src="${esc(x.image_dim)}" alt="${esc(x.display_name)} 尺碼圖" style="margin-top:6px;" />
                  <div class="cmp-brand">${esc(x.brand)}</div>
                  <div class="cmp-model">${esc(x.model)}</div>
                  <div class="cmp-price">${fmtPrice(x.price_ntd)}</div>
                </div>
              </th>`
              )
              .join("")}
          </tr>
        </thead>
        <tbody>${bodyHtml}</tbody>
      </table>`;
  }

  /* ── View 3: Full Spec Matrix ── */
  function renderMatrix() {
    const wrap = document.getElementById("matrix-list");
    if (!wrap) return;
    const list = sortItems(ITEMS, state.matrixSort);
    wrap.innerHTML = `
      <div class="compare-table-wrap">
        <table class="compare-table matrix-table">
          <thead>
            <tr>
              <th>品牌 / 型號</th>
              <th>分類</th>
              <th>台灣參考價</th>
              <th>最大吸力</th>
              <th>機身高度</th>
              <th>拖地與熱水洗</th>
              <th>貼邊 / 防纏繞</th>
              <th>導航避障</th>
              <th>水箱 / 塵袋</th>
              <th>保固</th>
            </tr>
          </thead>
          <tbody>
            ${list
              .map(
                (x) => `
              <tr>
                <th><a href="#" data-matrix-detail="${esc(x.id)}" style="color:var(--pine);text-decoration:none;">${esc(x.brand.split(" ")[0])} ${esc(x.model)}</a></th>
                <td>${esc(x.category)}</td>
                <td><strong>${fmtPrice(x.price_ntd)}</strong></td>
                <td>${fmtPa(x.suction_pa)}</td>
                <td>${x.robot_height_mm} mm</td>
                <td>${esc(x.mop_type)}<br/><small style="color:var(--ink-muted);">${esc(x.hot_water_wash_text)}</small></td>
                <td>${esc(x.edge_cleaning)}<br/><small style="color:var(--ink-muted);">${esc(x.anti_tangle)}</small></td>
                <td>${esc(x.navigation_avoidance)}</td>
                <td>${esc(fmtWater(x.clean_water_l, x.dirty_water_l))} / ${x.dust_bag_l}L</td>
                <td>${esc(x.warranty_tw)}</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>`;
    wrap.querySelectorAll("[data-matrix-detail]").forEach((a) => {
      a.addEventListener("click", (e) => {
        e.preventDefault();
        openDetailModal(a.dataset.matrixDetail);
      });
    });
  }

  /* ── Detail Modal & Cloud Notes ── */
  function openDetailModal(id) {
    const item = ITEM_MAP.get(id);
    if (!item) return;
    const modal = document.getElementById("detail-modal");
    const kicker = document.getElementById("detail-kicker");
    const title = document.getElementById("detail-title");
    const body = document.getElementById("detail-body");
    const cmpBtn = document.getElementById("detail-compare-btn");
    if (!modal || !body) return;

    kicker.textContent = `${item.brand} · ${item.category} · ${item.market_status}`;
    title.textContent = `${item.display_name}（${fmtPrice(item.price_ntd)}）`;

    const syncCmpBtn = () => {
      const inCmp = state.compareIds.includes(id);
      cmpBtn.textContent = inCmp ? "✓ 已在比較清單" : "＋ 加入並列比較";
    };
    syncCmpBtn();
    cmpBtn.onclick = () => {
      toggleCompare(id);
      syncCmpBtn();
    };

    const renderBody = () => {
      const notes = state.cloudNotes[id] || [];
      const tokens = getNoteTokens();
      const savedAuthor = localStorage.getItem(STORAGE_AUTHOR) || "";
      body.innerHTML = `
        <div class="detail-gallery">
          <img src="${esc(item.image_ext)}" alt="${esc(item.display_name)}" class="detail-photo" data-lb="0" />
          <img src="${esc(item.image_dim)}" alt="${esc(item.display_name)} 尺碼藍圖" class="detail-photo" data-lb="1" />
        </div>

        <div class="detail-section">
          <h4>💬 台灣網友討論口碑摘要（PTT / Mobile01 / Dcard）</h4>
          <p style="margin:6px 0 0;line-height:1.65;">${esc(item.discussion_summary)}</p>
        </div>

        <div class="detail-pros-cons">
          <div class="pc-box pc-pros">
            <h4>👍 主要優點</h4>
            <ul>${splitBullets(item.pros).map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
          </div>
          <div class="pc-box pc-cons">
            <h4>⚠️ 注意事項與缺點</h4>
            <ul>${splitBullets(item.cons).map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
          </div>
        </div>

        <div class="detail-section">
          <h4>📋 官方完整規格明細</h4>
          <table class="detail-spec-table">
            <tr><th>參考售價</th><td>${esc(item.price_text)}</td></tr>
            <tr><th>最大吸力</th><td>${fmtPa(item.suction_pa)}</td></tr>
            <tr><th>拖地機構</th><td>${esc(item.mop_type)}</td></tr>
            <tr><th>邊角貼邊</th><td>${esc(item.edge_cleaning)}</td></tr>
            <tr><th>防纏繞設計</th><td>${esc(item.anti_tangle)}</td></tr>
            <tr><th>熱水洗與烘乾</th><td>${esc(item.hot_water_wash_text)} ／ ${esc(item.drying_text)}</td></tr>
            <tr><th>導航與避障</th><td>${esc(item.navigation_avoidance)}</td></tr>
            <tr><th>主機尺寸</th><td>${esc(item.robot_dim_mm)}（高 ${item.robot_height_mm} mm）</td></tr>
            <tr><th>基座尺寸</th><td>${esc(item.dock_dim_mm)}</td></tr>
            <tr><th>拖布抬升 / 越障</th><td>${item.mop_lift_mm} mm ／ ${item.obstacle_climb_mm} mm</td></tr>
            <tr><th>電池與水箱</th><td>${item.battery_mah} mAh ／ ${esc(fmtWater(item.clean_water_l, item.dirty_water_l))} ／ 集塵袋 ${item.dust_bag_l} L</td></tr>
            <tr><th>台灣保固</th><td>${esc(item.warranty_tw)}</td></tr>
            <tr><th>官方頁面</th><td><a href="${esc(item.official_url)}" target="_blank" rel="noopener">${esc(item.official_url)}</a></td></tr>
          </table>
        </div>

        <div class="detail-section cloud-notes-section">
          <h4>📝 訪客雲端實測優缺點筆記（免登入・所有人同步可見）</h4>
          <div class="notes-list" id="modal-notes-list">
            ${
              notes.length
                ? notes
                    .map(
                      (n) => `
                  <div class="note-item note-${n.kind === "con" ? "con" : "pro"}">
                    <div class="note-meta">
                      <span class="note-badge">${n.kind === "con" ? "⚠️ 缺點／疑問" : "👍 優點／心得"}</span>
                      <strong>${esc(n.author || "匿名")}</strong>
                      <span>${esc((n.created_at || "").slice(0, 16).replace("T", " "))}</span>
                      ${tokens[n.id] ? `<button class="btn-link" data-del-note="${esc(n.id)}" type="button">刪除</button>` : ""}
                    </div>
                    <p>${esc(n.text)}</p>
                  </div>`
                    )
                    .join("")
                : `<p style="font-size:0.84rem;color:var(--ink-muted);margin:6px 0;">尚無訪客筆記，歡迎分享你的使用心得或疑慮！</p>`
            }
          </div>
          <form class="note-form" id="modal-note-form">
            <div class="note-form-row">
              <input id="note-author-input" class="field-input" type="text" placeholder="你的暱稱（例如：Stewen）" value="${esc(savedAuthor)}" maxlength="30" required />
              <select id="note-kind-select" class="field-input" style="max-width:160px;">
                <option value="pro">👍 優點／推薦心得</option>
                <option value="con">⚠️ 缺點／購買疑慮</option>
              </select>
            </div>
            <textarea id="note-text-input" class="field-textarea" rows="2" placeholder="寫下真實使用體驗、家裡地形實測或待確認問題..." maxlength="400" required></textarea>
            <div style="display:flex;align-items:center;gap:10px;margin-top:8px;">
              <button class="btn btn-sm btn-primary" type="submit">送出雲端筆記</button>
              <span id="note-status-msg" style="font-size:0.82rem;color:var(--ink-muted);"></span>
            </div>
          </form>
        </div>`;

      body.querySelectorAll("[data-lb]").forEach((img) => {
        img.addEventListener("click", () => {
          openLightbox(
            [
              { src: item.image_ext, caption: `${item.display_name} — 官方產品圖` },
              { src: item.image_dim, caption: `${item.display_name} — 尺碼藍圖（${item.robot_dim_mm}）` },
            ],
            Number(img.dataset.lb)
          );
        });
      });

      body.querySelectorAll("[data-del-note]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const noteId = btn.dataset.delNote;
          const token = getNoteTokens()[noteId];
          if (!token) return;
          try {
            const res = await fetch(`${WORKER_API_BASE}/api/notes/${encodeURIComponent(id)}/${encodeURIComponent(noteId)}`, {
              method: "DELETE",
              headers: { "X-Note-Token": token },
            });
            if (res.ok) {
              state.cloudNotes[id] = (state.cloudNotes[id] || []).filter((n) => n.id !== noteId);
              renderBody();
              renderCatalog();
            }
          } catch (_) {}
        });
      });

      const form = document.getElementById("modal-note-form");
      if (form) {
        form.addEventListener("submit", async (e) => {
          e.preventDefault();
          const author = document.getElementById("note-author-input").value.trim();
          const kind = document.getElementById("note-kind-select").value;
          const text = document.getElementById("note-text-input").value.trim();
          const msg = document.getElementById("note-status-msg");
          if (!author || !text) return;
          try {
            localStorage.setItem(STORAGE_AUTHOR, author);
          } catch (_) {}
          msg.textContent = "寫入雲端中...";
          try {
            const res = await fetch(`${WORKER_API_BASE}/api/notes/${encodeURIComponent(id)}`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ author, kind, text }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "送出失敗");
            if (data.deleteToken && data.note?.id) saveNoteToken(data.note.id, data.deleteToken);
            if (!state.cloudNotes[id]) state.cloudNotes[id] = [];
            state.cloudNotes[id].unshift(data.note);
            renderBody();
            renderCatalog();
          } catch (err) {
            msg.textContent = `暫時無法連線雲端筆記 API（${err.message}）`;
          }
        });
      }
    };

    renderBody();
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  }

  function closeDetailModal() {
    const modal = document.getElementById("detail-modal");
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  }

  /* ── Lightbox ── */
  function openLightbox(slides, index) {
    state.lightbox = { open: true, slides, index };
    renderLightbox();
  }

  function renderLightbox() {
    const lb = document.getElementById("lightbox");
    const img = document.getElementById("lightbox-img");
    const cap = document.getElementById("lightbox-caption");
    if (!lb || !img || !cap) return;
    if (!state.lightbox.open) {
      lb.classList.remove("open");
      lb.setAttribute("aria-hidden", "true");
      return;
    }
    const slide = state.lightbox.slides[state.lightbox.index];
    img.src = slide.src;
    img.alt = slide.caption;
    cap.textContent = `${slide.caption}（${state.lightbox.index + 1} / ${state.lightbox.slides.length}）`;
    lb.classList.add("open");
    lb.setAttribute("aria-hidden", "false");
  }

  /* ── Exports (Markdown / CSV with UTF-8 BOM / JSON) ── */
  function copyCompareMarkdown() {
    const selected = state.compareIds.map((id) => ITEM_MAP.get(id)).filter(Boolean);
    if (selected.length < 2) return;
    const header = `| 項目 | ${selected.map((x) => `${x.brand.split(" ")[0]} ${x.model}`).join(" | ")} |`;
    const sep = `| --- | ${selected.map(() => "---").join(" | ")} |`;
    const rows = [
      ["參考售價", (x) => fmtPrice(x.price_ntd)],
      ["最大吸力", (x) => fmtPa(x.suction_pa)],
      ["機身高度", (x) => `${x.robot_height_mm} mm`],
      ["基座尺寸", (x) => x.dock_dim_mm],
      ["拖地方式", (x) => x.mop_type],
      ["熱水洗烘", (x) => `${x.hot_water_wash_text} / ${x.drying_text}`],
      ["貼邊設計", (x) => x.edge_cleaning],
      ["防纏繞", (x) => x.anti_tangle],
      ["導航避障", (x) => x.navigation_avoidance],
      ["水箱/集塵袋", (x) => `${fmtWater(x.clean_water_l, x.dirty_water_l)} / ${x.dust_bag_l}L`],
      ["保固", (x) => x.warranty_tw],
    ].map(([k, fn]) => `| ${k} | ${selected.map((x) => String(fn(x)).replace(/\|/g, "／")).join(" | ")} |`);
    const md = [header, sep, ...rows].join("\n");
    navigator.clipboard?.writeText(md).then(() => {
      const btn = document.getElementById("copy-md-btn");
      if (btn) {
        const old = btn.textContent;
        btn.textContent = "✓ 已複製 Markdown！";
        setTimeout(() => (btn.textContent = old), 1800);
      }
    });
  }

  function exportCSV() {
    const cols = [
      ["品牌", "brand"],
      ["型號", "model"],
      ["分類", "category"],
      ["參考售價(NT$)", "price_ntd"],
      ["吸力(Pa)", "suction_pa"],
      ["主機高度(mm)", "robot_height_mm"],
      ["主機尺寸", "robot_dim_mm"],
      ["基座尺寸", "dock_dim_mm"],
      ["拖地方式", "mop_type"],
      ["熱水洗(°C)", "hot_water_wash_c"],
      ["烘乾方式", "drying_text"],
      ["貼邊清潔", "edge_cleaning"],
      ["防纏繞", "anti_tangle"],
      ["導航避障", "navigation_avoidance"],
      ["電池(mAh)", "battery_mah"],
      ["清水箱(L)", "clean_water_l"],
      ["污水箱(L)", "dirty_water_l"],
      ["集塵袋(L)", "dust_bag_l"],
      ["台灣保固", "warranty_tw"],
      ["口碑摘要", "discussion_summary"],
      ["官方網址", "official_url"],
    ];
    const escCsv = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
    const lines = [cols.map((c) => escCsv(c[0])).join(",")];
    for (const item of sortItems(ITEMS, state.matrixSort)) {
      lines.push(cols.map((c) => escCsv(item[c[1]])).join(","));
    }
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "robot-vacuum-compare-tw-under-20k.csv";
    a.click();
  }

  function exportJSON() {
    const blob = new Blob([JSON.stringify(DATA, null, 2)], { type: "application/json;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "vacuums.json";
    a.click();
  }

  /* ── Navigation & Events ── */
  function switchView(view) {
    state.view = view;
    document.querySelectorAll(".nav-tab").forEach((t) => {
      const active = t.dataset.view === view;
      t.classList.toggle("active", active);
      t.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.querySelectorAll(".view-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `view-${view}`);
    });
    if (view === "catalog") renderCatalog();
    if (view === "compare") renderCompare();
    if (view === "matrix") renderMatrix();
  }

  function init() {
    renderHeaderMeta();
    renderCategoryPills();
    renderCatalog();
    fetchPendingCount();
    fetchCloudNotes();

    document.querySelectorAll(".nav-tab").forEach((t) => {
      t.addEventListener("click", () => switchView(t.dataset.view));
    });
    document.getElementById("header-go-compare")?.addEventListener("click", () => switchView("compare"));

    document.getElementById("search-input")?.addEventListener("input", (e) => {
      state.search = e.target.value;
      renderCatalog();
    });
    document.getElementById("sort-select")?.addEventListener("change", (e) => {
      state.sort = e.target.value;
      renderCatalog();
    });
    document.getElementById("matrix-sort-select")?.addEventListener("change", (e) => {
      state.matrixSort = e.target.value;
      renderMatrix();
    });

    document.querySelectorAll("#feature-toggles [data-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.filter;
        state.filters[key] = !state.filters[key];
        btn.classList.toggle("active", state.filters[key]);
        renderCatalog();
      });
    });

    document.querySelectorAll(".preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.compareIds = btn.dataset.preset.split(",").filter((id) => ITEM_MAP.has(id)).slice(0, 4);
        saveCompareIds();
        updateCompareBadge();
        renderCompare();
      });
    });

    document.getElementById("diff-only-toggle")?.addEventListener("change", (e) => {
      state.diffOnly = e.target.checked;
      renderCompare();
    });

    document.getElementById("add-slot-btn")?.addEventListener("click", () => {
      if (state.compareIds.length >= 4) return;
      const next = ITEMS.find((x) => !state.compareIds.includes(x.id));
      if (!next) return;
      state.compareIds.push(next.id);
      saveCompareIds();
      updateCompareBadge();
      renderCompare();
    });

    document.getElementById("copy-md-btn")?.addEventListener("click", copyCompareMarkdown);
    document.getElementById("export-csv-btn")?.addEventListener("click", exportCSV);
    document.getElementById("export-json-btn")?.addEventListener("click", exportJSON);

    document.getElementById("detail-close")?.addEventListener("click", closeDetailModal);
    document.getElementById("detail-modal")?.addEventListener("click", (e) => {
      if (e.target.id === "detail-modal") closeDetailModal();
    });

    document.getElementById("lightbox-close")?.addEventListener("click", () => {
      state.lightbox.open = false;
      renderLightbox();
    });
    document.getElementById("lightbox-prev")?.addEventListener("click", () => {
      state.lightbox.index = (state.lightbox.index - 1 + state.lightbox.slides.length) % state.lightbox.slides.length;
      renderLightbox();
    });
    document.getElementById("lightbox-next")?.addEventListener("click", () => {
      state.lightbox.index = (state.lightbox.index + 1) % state.lightbox.slides.length;
      renderLightbox();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeDetailModal();
        state.lightbox.open = false;
        renderLightbox();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
