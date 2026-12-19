/* RobotVacuum-compare — Passwordless Official-URL Submission Page */
(function () {
  "use strict";

  const WORKER_API_BASE = "https://robotvacuum-compare-api.stewen65.workers.dev";
  const STORAGE_SUBMITTER = "rv_submitter_name_v1";

  const OFFICIAL_BRANDS = [
    { name: "Roborock 石頭台灣", domain: "taiwan.roborock.com", url: "https://taiwan.roborock.com/" },
    { name: "樂視達總代理（石頭）", domain: "luxystargroup.com", url: "https://www.luxystargroup.com/" },
    { name: "Xiaomi 小米台灣", domain: "mi.com", url: "https://www.mi.com/tw/product-list/vacuum-cleaner/robot-vacuum/" },
    { name: "ECOVACS 科沃斯台灣", domain: "ecovacs.com", url: "https://www.ecovacs.com/tw" },
    { name: "ECOVACS 官方商城", domain: "storetw.ecovacs.com", url: "https://storetw.ecovacs.com/zh-tw" },
    { name: "Dreame 追覓台灣", domain: "dreametech.com.tw", url: "https://www.dreametech.com.tw/" },
    { name: "MOVA 台灣", domain: "mova.tech", url: "https://tw.mova.tech/" },
    { name: "MOVA 智選家代理", domain: "witsper.com", url: "https://www.witsper.com/categories/mova" },
    { name: "恆隆行代理", domain: "shop.hengstyle.com", url: "https://shop.hengstyle.com/" },
    { name: "Narwal 雲鯨台灣", domain: "narwal-taiwan.com", url: "https://www.narwal-taiwan.com/" },
    { name: "TP-Link Tapo 台灣", domain: "tp-link.com", url: "https://www.tp-link.com/tw/smart-home/robot-vacuum/" },
    { name: "iRobot 台灣（來思比）", domain: "irobot.com.tw", url: "https://www.irobot.com.tw/" },
    { name: "HOBOT 玻妞台灣", domain: "hobot.com.tw", url: "https://www.hobot.com.tw/" },
    { name: "eufy 台灣", domain: "eufy.com", url: "https://www.eufy.com/" },
    { name: "LG 台灣", domain: "lg.com", url: "https://www.lg.com/tw" },
    { name: "Dyson 台灣", domain: "dyson.tw", url: "https://www.dyson.tw/" },
  ];

  const BLOCKED_DOMAINS = [
    "ptt.cc", "pttweb.cc", "mobile01.com", "dcard.tw", "facebook.com", "fb.com",
    "instagram.com", "threads.net", "youtube.com", "youtu.be", "tiktok.com",
    "shopee.tw", "ruten.com.tw", "carousell.com.tw", "biggo.com.tw", "feebee.com.tw",
    "bit.ly", "tinyurl.com", "reurl.cc", "ppt.cc", "pixnet.net",
  ];

  const EXISTING = (window.VACUUM_DATA && window.VACUUM_DATA.vacuums) || [];
  let verifiedState = null;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showAlert(el, kind, html) {
    if (!el) return;
    el.className = `alert-box show alert-${kind}`;
    el.innerHTML = html;
  }

  function clearAlert(el) {
    if (!el) return;
    el.className = "alert-box";
    el.innerHTML = "";
  }

  function matchDomain(host, list) {
    const h = host.toLowerCase().replace(/^www\./, "");
    return list.some((d) => h === d || h.endsWith("." + d));
  }

  function clientValidateUrl(raw) {
    let u;
    try {
      u = new URL(raw.trim());
    } catch (_) {
      return { ok: false, error: "請輸入完整的 https:// 網址。" };
    }
    if (!/^https?:$/.test(u.protocol)) return { ok: false, error: "網址必須以 https:// 開頭。" };
    const host = u.hostname.toLowerCase();
    if (matchDomain(host, BLOCKED_DOMAINS)) {
      return { ok: false, error: `不接受論壇、社群、影音、電商或縮網址（${host}），請貼上台灣原廠或總代理官網頁面。` };
    }
    const allowed = OFFICIAL_BRANDS.map((b) => b.domain);
    if (!matchDomain(host, allowed)) {
      return { ok: false, error: `網域「${host}」不在台灣原廠／總代理白名單內。請從下方「官方快速連結」開啟該機型介紹頁。` };
    }
    if (!u.pathname || u.pathname === "/" || u.pathname === "/tw" || u.pathname === "/tw/" || u.pathname === "/zh-tw") {
      return { ok: false, error: "請貼上「單一機型介紹頁」網址，不要只貼品牌首頁。" };
    }
    const matchedBrand = OFFICIAL_BRANDS.find((b) => matchDomain(host, [b.domain]));
    return { ok: true, normalizedUrl: u.toString(), host, brand: matchedBrand ? matchedBrand.name : host };
  }

  function setStepLock(stepId, locked) {
    document.getElementById(stepId)?.classList.toggle("is-locked", locked);
  }

  function updateSubmitEnabled() {
    const cb = document.getElementById("confirm-official-cb");
    const submitter = document.getElementById("submitter-input")?.value.trim();
    const ok = Boolean(verifiedState && cb?.checked && submitter);
    document.getElementById("submit-request-btn").disabled = !ok;
    document.getElementById("copy-request-btn").disabled = !ok;
  }

  async function verifyUrl() {
    const input = document.getElementById("official-url-input");
    const alertEl = document.getElementById("url-alert");
    const dupEl = document.getElementById("dup-alert");
    const previewWrap = document.getElementById("preview-wrap");
    const cb = document.getElementById("confirm-official-cb");
    const btn = document.getElementById("verify-url-btn");

    clearAlert(alertEl);
    clearAlert(dupEl);
    verifiedState = null;
    cb.checked = false;
    cb.disabled = true;
    setStepLock("step-2", true);
    setStepLock("step-3", true);
    updateSubmitEnabled();

    const check = clientValidateUrl(input.value);
    if (!check.ok) {
      showAlert(alertEl, "error", esc(check.error));
      return;
    }

    btn.disabled = true;
    btn.textContent = "驗證中...";
    let title = `${check.brand} 官方機型頁`;
    let ogImage = "";
    let serverVerified = false;
    try {
      const res = await fetch(`${WORKER_API_BASE}/api/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: check.normalizedUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        showAlert(alertEl, "error", esc(data.error || "伺服器端網域驗證失敗"));
        btn.disabled = false;
        btn.textContent = "驗證官方頁面";
        return;
      }
      title = data.title || title;
      ogImage = data.og_image || "";
      serverVerified = true;
    } catch (_) {
      // Fallback gracefully when worker isn't reachable yet
      serverVerified = false;
    }

    btn.disabled = false;
    btn.textContent = "驗證官方頁面";

    verifiedState = {
      url: check.normalizedUrl,
      host: check.host,
      brand: check.brand,
      title,
      ogImage,
    };

    const dup = EXISTING.find((x) => x.official_url && x.official_url.replace(/\/$/, "") === check.normalizedUrl.replace(/\/$/, ""));
    if (dup) {
      showAlert(dupEl, "warn", `提醒：此網址似乎與已收錄機型「${esc(dup.display_name)}」相同，若要補充不同版本請於下方註明。`);
    }

    showAlert(
      alertEl,
      "ok",
      `✓ 通過官方網域驗證（<strong>${esc(check.brand)}</strong> · <code>${esc(check.host)}</code>）${serverVerified ? "" : "（離線預覽模式）"}`
    );

    previewWrap.innerHTML = `
      <div class="preview-card">
        ${ogImage ? `<img src="${esc(ogImage)}" alt="" style="width:92px;height:92px;object-fit:contain;border-radius:10px;background:#fff;border:1px solid var(--border);" />` : ""}
        <div>
          <div style="font-size:0.78rem;color:var(--pine);font-weight:700;">${esc(check.brand)}</div>
          <div style="font-weight:700;margin:4px 0;">${esc(title)}</div>
          <div style="font-size:0.78rem;color:var(--ink-muted);word-break:break-all;">${esc(check.normalizedUrl)}</div>
        </div>
      </div>`;

    cb.disabled = false;
    setStepLock("step-2", false);
  }

  async function submitRequest() {
    if (!verifiedState) return;
    const submitter = document.getElementById("submitter-input").value.trim();
    const twTrimNote = document.getElementById("tw-trim-input").value.trim();
    const pros = document.getElementById("pros-input").value.trim();
    const cons = document.getElementById("cons-input").value.trim();
    const fb = document.getElementById("submit-feedback");
    const banner = document.getElementById("submit-result-banner");
    const btn = document.getElementById("submit-request-btn");

    if (!submitter) return;
    try {
      localStorage.setItem(STORAGE_SUBMITTER, submitter);
    } catch (_) {}

    btn.disabled = true;
    btn.textContent = "送出中...";
    clearAlert(fb);

    try {
      const res = await fetch(`${WORKER_API_BASE}/api/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          official_url: verifiedState.url,
          title: verifiedState.title,
          brand: verifiedState.brand,
          submitter,
          tw_trim_note: twTrimNote,
          pros,
          cons,
        }),
      });
      const data = await res.json();
      if (res.status === 409) {
        showAlert(fb, "warn", `此機型網址已在待收錄清單中（編號：${esc(data.existing_id || "—")}），不須重複送出。`);
      } else if (!res.ok) {
        showAlert(fb, "error", esc(data.error || "送出失敗，請稍後再試。"));
      } else {
        showAlert(
          banner,
          "ok",
          `🎉 已成功送出「<strong>${esc(verifiedState.title)}</strong>」（編號 <code>${esc(data.request?.id || "")}</code>）！系統每 5 分鐘會自動巡檢並查證上架，完成後狀態會自動轉為「已收錄上線」。`
        );
        document.getElementById("official-url-input").value = "";
        document.getElementById("tw-trim-input").value = "";
        document.getElementById("pros-input").value = "";
        document.getElementById("cons-input").value = "";
        loadRequests();
      }
    } catch (err) {
      showAlert(fb, "error", `無法連線雲端收件 API（${esc(err.message)}）。請確認 Cloudflare Worker 已完成部署，或先使用「複製已驗證申請卡文字」。`);
    } finally {
      btn.disabled = false;
      btn.textContent = "送出新增申請（免登入）";
    }
  }

  async function loadRequests() {
    const wrap = document.getElementById("pending-requests");
    if (!wrap) return;
    try {
      const res = await fetch(`${WORKER_API_BASE}/api/requests?status=all`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const arr = Array.isArray(data.requests) ? data.requests : [];
      if (!arr.length) {
        wrap.innerHTML = `<p style="margin:0;font-size:0.84rem;color:var(--ink-muted);">目前尚無待收錄的新機型申請，歡迎貼上官方網址成為第一位推薦人！</p>`;
        return;
      }
      wrap.innerHTML = arr
        .slice(0, 20)
        .map(
          (r) => `
          <div class="request-card">
            <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;">
              <strong>${esc(r.title || r.official_url)}</strong>
              <span class="chip ${r.status === "done" ? "chip-pine" : "chip-clay"}">${r.status === "done" ? "✓ 已收錄上線" : "⏳ 等待自動查證上架"}</span>
            </div>
            <div style="font-size:0.8rem;color:var(--ink-muted);margin-top:4px;">
              推薦人：${esc(r.submitter || "匿名")} · ${esc(r.tw_trim_note || "標準水箱版")} · ${esc((r.created_at || "").slice(0, 16).replace("T", " "))}
            </div>
            <div style="font-size:0.78rem;margin-top:4px;word-break:break-all;">
              <a href="${esc(r.official_url)}" target="_blank" rel="noopener">${esc(r.official_url)}</a>
            </div>
          </div>`
        )
        .join("");
    } catch (_) {
      wrap.innerHTML = `<p style="margin:0;font-size:0.84rem;color:var(--ink-muted);">雲端共享佇列尚未啟用（完成 Cloudflare Worker 部署後將即時顯示大家的待收錄清單）。</p>`;
    }
  }

  function init() {
    const dir = document.getElementById("brand-directory");
    if (dir) {
      dir.innerHTML = OFFICIAL_BRANDS.map(
        (b) => `<a class="pill" href="${esc(b.url)}" target="_blank" rel="noopener" style="text-decoration:none;">${esc(b.name)}</a>`
      ).join("");
    }
    const saved = localStorage.getItem(STORAGE_SUBMITTER);
    if (saved) document.getElementById("submitter-input").value = saved;

    document.getElementById("verify-url-btn")?.addEventListener("click", verifyUrl);
    document.getElementById("official-url-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        verifyUrl();
      }
    });
    document.getElementById("confirm-official-cb")?.addEventListener("change", (e) => {
      setStepLock("step-3", !e.target.checked);
      updateSubmitEnabled();
    });
    document.getElementById("submitter-input")?.addEventListener("input", updateSubmitEnabled);
    document.getElementById("submit-request-btn")?.addEventListener("click", submitRequest);
    document.getElementById("copy-request-btn")?.addEventListener("click", () => {
      if (!verifiedState) return;
      const text = [
        `【掃地機器人新增申請】`,
        `- 官方頁：${verifiedState.url}`,
        `- 標題：${verifiedState.title}`,
        `- 推薦人：${document.getElementById("submitter-input").value.trim()}`,
        `- 指定版本/售價：${document.getElementById("tw-trim-input").value.trim() || "官網標準版"}`,
        `- 優點：${document.getElementById("pros-input").value.trim() || "—"}`,
        `- 疑問/缺點：${document.getElementById("cons-input").value.trim() || "—"}`,
      ].join("\n");
      navigator.clipboard?.writeText(text);
    });
    document.getElementById("refresh-requests-btn")?.addEventListener("click", loadRequests);

    loadRequests();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
