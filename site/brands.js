/* RobotVacuum-compare — Brand Guide (Warranty, Repair, Origin, Cybersecurity & Stability) */
(function () {
  "use strict";

  const BRANDS = (window.BRAND_DATA && window.BRAND_DATA.brands) || [];
  const VACUUMS = (window.VACUUM_DATA && window.VACUUM_DATA.vacuums) || [];
  const VACUUM_MAP = new Map(VACUUMS.map((v) => [v.id, v]));

  let activeFilter = "all";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function secChipClass(level) {
    if (level === "low") return "chip chip-pine";
    if (level === "caution") return "chip chip-danger";
    return "chip chip-clay";
  }

  function getFiltered() {
    return BRANDS.filter((b) => {
      if (activeFilter === "nonChina") return b.is_non_china;
      if (activeFilter === "mit") return b.is_mit;
      if (activeFilter === "warranty2y") return (b.warranty_years || 1) >= 2;
      if (activeFilter === "secLow") return b.security_level === "low";
      if (activeFilter === "secCaution") return b.security_level === "caution";
      return true;
    });
  }

  function render() {
    const list = getFiltered();
    const tbody = document.getElementById("brand-table-body");
    const grid = document.getElementById("brand-cards-grid");
    if (!tbody || !grid) return;

    tbody.innerHTML = list
      .map(
        (b) => `
      <tr>
        <th><a href="#brand-${esc(b.id)}" style="color:var(--pine);text-decoration:none;">${esc(b.name)}</a></th>
        <td>${esc(b.country)}</td>
        <td>${esc(b.origin)}</td>
        <td>${esc(b.tw_agent)}<br/><small style="color:var(--ink-muted);">${esc(b.warranty)}</small></td>
        <td><strong>${esc(b.repair_rating)}</strong></td>
        <td><span class="${secChipClass(b.security_level)}">${esc(b.security_badge)}</span></td>
        <td><strong>${esc(b.stability_rating)}</strong></td>
      </tr>`
      )
      .join("");

    grid.innerHTML = list
      .map((b) => {
        const linkedModels = (b.models_in_site || [])
          .map((id) => VACUUM_MAP.get(id))
          .filter(Boolean)
          .map(
            (m) =>
              `<a class="pill" href="index.html" style="text-decoration:none;" title="前往主站比較 ${esc(m.display_name)}">${esc(m.model)}（NT$${Number(m.price_ntd).toLocaleString("zh-TW")}）</a>`
          )
          .join("");

        return `
        <article class="brand-profile-card" id="brand-${esc(b.id)}">
          <div class="bp-head">
            <div>
              <div class="card-kicker">${esc(b.en_name)}</div>
              <h3 class="bp-title">${esc(b.name)}</h3>
            </div>
            <span class="${secChipClass(b.security_level)}">${esc(b.security_badge)}</span>
          </div>

          <div class="bp-meta-grid">
            <div class="spec-mini"><span>🏢 公司所屬國家</span><strong>${esc(b.country)}</strong></div>
            <div class="spec-mini"><span>🏭 主要產地</span><strong>${esc(b.origin)}</strong></div>
            <div class="spec-mini"><span>🛡️ 台灣保固與代理</span><strong>${esc(b.warranty)}</strong></div>
            <div class="spec-mini"><span>📶 穩定度 / 維修口碑</span><strong>${esc(b.stability_rating)} · ${esc(b.repair_rating)}</strong></div>
          </div>

          <div class="bp-block">
            <h4>🛠️ 台灣代理、保固與維修評價（${esc(b.tw_agent)}）</h4>
            <p>${esc(b.repair_review)}</p>
          </div>

          <div class="bp-block bp-sec-${esc(b.security_level)}">
            <h4>🔐 歷年資安疑慮與隱私查核</h4>
            <p>${esc(b.security_history)}</p>
          </div>

          <div class="bp-block">
            <h4>📶 APP 與軟硬體穩定性</h4>
            <p>${esc(b.stability_review)}</p>
          </div>

          <div class="bp-footer">
            <div class="pill-group" style="gap:6px;">
              <span style="font-size:0.78rem;color:var(--ink-muted);align-self:center;">本站收錄機型：</span>
              ${linkedModels || `<span style="font-size:0.78rem;color:var(--ink-muted);">—</span>`}
            </div>
            <a class="btn btn-sm" href="${esc(b.official_url)}" target="_blank" rel="noopener">台灣官網 ↗</a>
          </div>
        </article>`;
      })
      .join("");
  }

  function init() {
    document.querySelectorAll("#brand-filter-pills [data-bfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeFilter = btn.dataset.bfilter;
        document.querySelectorAll("#brand-filter-pills [data-bfilter]").forEach((b) => b.classList.toggle("active", b === btn));
        render();
      });
    });
    render();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
