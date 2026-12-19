/**
 * RobotVacuum-compare — Cloudflare Worker API & 5-min Event-Driven Auto-Ingest Dispatcher
 * Zero-cost Free Tier design: smart KV write throttling (~24 writes/day) + 30-min dispatch cooldown.
 */

const GITHUB_OWNER = "stewen65-pixel";
const GITHUB_REPO = "RobotVacuum-compare";
const WORKFLOW_FILE = "auto-ingest.yml";
const WORKER_NAME = "robotvacuum-compare-api";
const CRON_SCHEDULE = "*/5 * * * *";
const DISPATCH_COOLDOWN_MS = 30 * 60 * 1000;
const HEARTBEAT_INTERVAL_MS = 55 * 60 * 1000;

const ALLOWED_DOMAINS = [
  "roborock.com",
  "luxystargroup.com",
  "mi.com",
  "ecovacs.com",
  "dreametech.com.tw",
  "dreametech.com",
  "mova.tech",
  "mova-tech.com.tw",
  "witsper.com",
  "hengstyle.com",
  "narwal-taiwan.com",
  "narwal.com",
  "tp-link.com",
  "irobot.com.tw",
  "irobot.com",
  "hobot.com.tw",
  "eufy.com",
  "lg.com",
  "dyson.tw",
];

const BLOCKED_DOMAINS = [
  "ptt.cc", "pttweb.cc", "mobile01.com", "dcard.tw", "facebook.com", "fb.com",
  "instagram.com", "threads.net", "youtube.com", "youtu.be", "tiktok.com",
  "shopee.tw", "ruten.com.tw", "carousell.com.tw", "biggo.com.tw", "feebee.com.tw",
  "bit.ly", "tinyurl.com", "reurl.cc", "ppt.cc", "pixnet.net",
];

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Admin-Token, X-Note-Token",
};

function jsonResp(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
  });
}

function timingSafeStringEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const enc = new TextEncoder();
  const ba = enc.encode(a);
  const bb = enc.encode(b);
  if (ba.length !== bb.length) return false;
  if (typeof crypto !== "undefined" && crypto.subtle && typeof crypto.subtle.timingSafeEqual === "function") {
    try {
      return crypto.subtle.timingSafeEqual(ba, bb);
    } catch (_) {}
  }
  let diff = 0;
  for (let i = 0; i < ba.length; i++) diff |= ba[i] ^ bb[i];
  return diff === 0;
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function matchDomain(host, list) {
  const h = host.toLowerCase().replace(/^www\./, "");
  return list.some((d) => h === d || h.endsWith("." + d));
}

function normalizeUrl(raw) {
  const u = new URL(String(raw || "").trim());
  u.hash = "";
  const clean = u.toString().replace(/\/$/, "");
  return { url: u, normalized: clean, host: u.hostname.toLowerCase() };
}

function validateOfficialUrl(raw) {
  let parsed;
  try {
    parsed = normalizeUrl(raw);
  } catch (_) {
    return { ok: false, error: "無效的網址格式，請貼上完整 https:// 網址。" };
  }
  if (!/^https?:$/.test(parsed.url.protocol)) {
    return { ok: false, error: "僅接受 https:// 官方網址。" };
  }
  if (matchDomain(parsed.host, BLOCKED_DOMAINS)) {
    return { ok: false, error: `封鎖來源：不接受論壇、社群、影音、電商或縮網址（${parsed.host}）。` };
  }
  if (!matchDomain(parsed.host, ALLOWED_DOMAINS)) {
    return { ok: false, error: `網域 ${parsed.host} 不在台灣原廠／總代理白名單內。` };
  }
  if (!parsed.url.pathname || parsed.url.pathname === "/" || parsed.url.pathname === "/tw" || parsed.url.pathname === "/zh-tw") {
    return { ok: false, error: "請貼上單一機型介紹頁，不要只貼品牌首頁。" };
  }
  return { ok: true, ...parsed };
}

function isAdmin(req, env) {
  const supplied = req.headers.get("X-Admin-Token") || "";
  const expected = env.ADMIN_TOKEN || "";
  return Boolean(expected && timingSafeStringEqual(supplied, expected));
}

async function getRequests(kv) {
  const raw = await kv.get("requests:list", "json");
  return Array.isArray(raw) ? raw : [];
}

async function getNotesMap(kv) {
  const raw = await kv.get("notes:map", "json");
  return raw && typeof raw === "object" ? raw : {};
}

function stripNoteSecrets(notesMap) {
  const out = {};
  for (const [itemId, arr] of Object.entries(notesMap || {})) {
    out[itemId] = (Array.isArray(arr) ? arr : []).map(({ delete_token_hash, ...pub }) => pub);
  }
  return out;
}

async function triggerGithubAutoIngest(env, reason) {
  if (!env.GH_WORKFLOW_TOKEN) return { dispatched: false, reason: "GH_WORKFLOW_TOKEN not configured" };
  const url = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/actions/workflows/${WORKFLOW_FILE}/dispatches`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.GH_WORKFLOW_TOKEN}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": WORKER_NAME,
    },
    body: JSON.stringify({ ref: "main", inputs: { reason: String(reason || "new-pending-item") } }),
  });
  return { dispatched: res.status === 204, status: res.status };
}

export async function runScheduledCheck(env, { manual = false } = {}) {
  const kv = env.VACUUM_KV;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const [requests, notesMap, prevState] = await Promise.all([
    getRequests(kv),
    getNotesMap(kv),
    kv.get("digest:state", "json"),
  ]);

  const pending = requests.filter((r) => r.status === "pending");
  const pendingSig = pending.map((r) => r.id).join(",");
  const notesCount = Object.values(notesMap).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0);
  const notesSig = String(notesCount);

  const prev = prevState || {};
  const dispatchedIds = new Set(Array.isArray(prev.dispatched_request_ids) ? prev.dispatched_request_ids : []);
  const lastDispatchMs = prev.last_dispatch_at ? Date.parse(prev.last_dispatch_at) : 0;
  const lastWriteMs = prev.last_checked_at ? Date.parse(prev.last_checked_at) : 0;

  let dispatchResult = null;
  if (pending.length > 0) {
    const hasNewPending = pending.some((r) => !dispatchedIds.has(r.id));
    const cooldownElapsed = nowMs - lastDispatchMs >= DISPATCH_COOLDOWN_MS;
    if (hasNewPending || cooldownElapsed || manual) {
      dispatchResult = await triggerGithubAutoIngest(env, hasNewPending ? "new-pending-item" : "cooldown-retry");
      if (dispatchResult.dispatched) {
        pending.forEach((r) => dispatchedIds.add(r.id));
      }
    }
  }

  const sigChanged = pendingSig !== (prev.pending_sig || "") || notesSig !== (prev.notes_sig || "");
  const heartbeatDue = nowMs - lastWriteMs >= HEARTBEAT_INTERVAL_MS;
  const shouldWrite = manual || sigChanged || Boolean(dispatchResult?.dispatched) || heartbeatDue;

  const nextState = {
    last_checked_at: nowIso,
    pending_count: pending.length,
    total_notes_count: notesCount,
    pending_sig: pendingSig,
    notes_sig: notesSig,
    dispatched_request_ids: [...dispatchedIds].filter((id) => pending.some((r) => r.id === id)),
    last_dispatch_at: dispatchResult?.dispatched ? nowIso : (prev.last_dispatch_at || null),
    last_dispatch_status: dispatchResult ? dispatchResult.status || dispatchResult.reason : (prev.last_dispatch_status || null),
  };

  if (shouldWrite) {
    await kv.put("digest:state", JSON.stringify(nextState));
  }
  return { ok: true, wrote_kv: shouldWrite, dispatch: dispatchResult, state: nextState };
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(runScheduledCheck(env, { manual: false }));
  },

  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
    const url = new URL(req.url);
    const path = url.pathname;
    const kv = env.VACUUM_KV;

    if (req.method === "GET" && path === "/api/health") {
      return jsonResp({ ok: true, service: WORKER_NAME, cron_schedule: CRON_SCHEDULE });
    }

    if (req.method === "POST" && path === "/api/verify") {
      const body = await req.json().catch(() => ({}));
      const v = validateOfficialUrl(body.url);
      if (!v.ok) return jsonResp({ ok: false, error: v.error }, 400);
      let title = "";
      let ogImage = "";
      let fetchStatus = 0;
      try {
        const res = await fetch(v.normalized, {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; RobotVacuumCompareBot/1.0)" },
          redirect: "follow",
        });
        fetchStatus = res.status;
        if (res.ok) {
          const html = (await res.text()).slice(0, 80000);
          const tm = html.match(/<title[^>]*>([^<]{2,200})<\/title>/i);
          if (tm) title = tm[1].trim();
          const om = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
            || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
          if (om) ogImage = om[1].trim();
        }
      } catch (_) {}
      return jsonResp({
        ok: true,
        host: v.host,
        normalized_url: v.normalized,
        title: title || `${v.host} 官方機型頁`,
        og_image: ogImage,
        fetch_status: fetchStatus,
      });
    }

    if (req.method === "GET" && path === "/api/requests") {
      const status = url.searchParams.get("status") || "all";
      const all = await getRequests(kv);
      const filtered = status === "pending" ? all.filter((r) => r.status === "pending") : all;
      return jsonResp({ ok: true, pending_count: all.filter((r) => r.status === "pending").length, requests: filtered });
    }

    if (req.method === "POST" && path === "/api/requests") {
      const body = await req.json().catch(() => ({}));
      const v = validateOfficialUrl(body.official_url);
      if (!v.ok) return jsonResp({ ok: false, error: v.error }, 400);
      const submitter = String(body.submitter || "").trim().slice(0, 40);
      if (!submitter) return jsonResp({ ok: false, error: "請填寫推薦人暱稱。" }, 400);

      const all = await getRequests(kv);
      const dup = all.find((r) => r.normalized_url === v.normalized && r.status === "pending");
      if (dup) return jsonResp({ ok: false, error: "此官方網址已在待收錄清單中。", existing_id: dup.id }, 409);

      const item = {
        id: `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        status: "pending",
        official_url: v.normalized,
        normalized_url: v.normalized,
        host: v.host,
        brand: String(body.brand || v.host).slice(0, 60),
        title: String(body.title || v.normalized).slice(0, 160),
        submitter,
        tw_trim_note: String(body.tw_trim_note || "").trim().slice(0, 120),
        pros: String(body.pros || "").trim().slice(0, 500),
        cons: String(body.cons || "").trim().slice(0, 500),
        created_at: new Date().toISOString(),
      };
      all.unshift(item);
      await kv.put("requests:list", JSON.stringify(all.slice(0, 200)));
      return jsonResp({ ok: true, request: item }, 201);
    }

    if (path.startsWith("/api/requests/") && (req.method === "PATCH" || req.method === "DELETE")) {
      if (!isAdmin(req, env)) return jsonResp({ ok: false, error: "Unauthorized" }, 401);
      const reqId = decodeURIComponent(path.slice("/api/requests/".length));
      const all = await getRequests(kv);
      const idx = all.findIndex((r) => r.id === reqId);
      if (idx < 0) return jsonResp({ ok: false, error: "Not found" }, 404);
      if (req.method === "DELETE") {
        all.splice(idx, 1);
      } else {
        const body = await req.json().catch(() => ({}));
        all[idx].status = body.status || "done";
        all[idx].item_id = body.item_id || all[idx].item_id || "";
        all[idx].completed_at = new Date().toISOString();
      }
      await kv.put("requests:list", JSON.stringify(all));
      return jsonResp({ ok: true, request: all[idx] || null });
    }

    if (req.method === "GET" && path === "/api/notes") {
      const notesMap = await getNotesMap(kv);
      return jsonResp({ ok: true, notes: stripNoteSecrets(notesMap) });
    }

    if (req.method === "POST" && path.startsWith("/api/notes/")) {
      const itemId = decodeURIComponent(path.slice("/api/notes/".length));
      const body = await req.json().catch(() => ({}));
      const author = String(body.author || "").trim().slice(0, 30);
      const text = String(body.text || "").trim().slice(0, 400);
      const kind = body.kind === "con" ? "con" : "pro";
      if (!author || !text) return jsonResp({ ok: false, error: "暱稱與內容皆為必填。" }, 400);

      const deleteToken = crypto.randomUUID().replace(/-/g, "");
      const note = {
        id: `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        author,
        kind,
        text,
        created_at: new Date().toISOString(),
        delete_token_hash: await sha256Hex(deleteToken),
      };
      const notesMap = await getNotesMap(kv);
      if (!Array.isArray(notesMap[itemId])) notesMap[itemId] = [];
      notesMap[itemId].unshift(note);
      notesMap[itemId] = notesMap[itemId].slice(0, 100);
      await kv.put("notes:map", JSON.stringify(notesMap));

      const { delete_token_hash, ...pubNote } = note;
      return jsonResp({ ok: true, note: pubNote, deleteToken }, 201);
    }

    if (req.method === "DELETE" && path.startsWith("/api/notes/")) {
      const parts = path.slice("/api/notes/".length).split("/");
      if (parts.length !== 2) return jsonResp({ ok: false, error: "Invalid path" }, 400);
      const [itemId, noteId] = parts.map(decodeURIComponent);
      const notesMap = await getNotesMap(kv);
      const arr = Array.isArray(notesMap[itemId]) ? notesMap[itemId] : [];
      const idx = arr.findIndex((n) => n.id === noteId);
      if (idx < 0) return jsonResp({ ok: false, error: "Not found" }, 404);
      const adminOk = isAdmin(req, env);
      const suppliedToken = req.headers.get("X-Note-Token") || "";
      const tokenHash = suppliedToken ? await sha256Hex(suppliedToken) : "";
      if (!adminOk && !timingSafeStringEqual(tokenHash, arr[idx].delete_token_hash || "")) {
        return jsonResp({ ok: false, error: "Unauthorized" }, 401);
      }
      arr.splice(idx, 1);
      notesMap[itemId] = arr;
      await kv.put("notes:map", JSON.stringify(notesMap));
      return jsonResp({ ok: true });
    }

    if (req.method === "GET" && path === "/api/digest") {
      const [requests, notesMap, digest] = await Promise.all([
        getRequests(kv),
        getNotesMap(kv),
        kv.get("digest:state", "json"),
      ]);
      const pending = requests.filter((r) => r.status === "pending");
      const totalNotes = Object.values(notesMap).reduce((a, arr) => a + (Array.isArray(arr) ? arr.length : 0), 0);
      return jsonResp({
        ok: true,
        cron_schedule: CRON_SCHEDULE,
        pending_count: pending.length,
        total_notes_count: totalNotes,
        recent_pending: pending.slice(0, 10),
        digest: digest || null,
        channels_configured: {
          auto_ingest_dispatch: Boolean(env.GH_WORKFLOW_TOKEN),
          silent_mode: true,
        },
      });
    }

    if (req.method === "POST" && path === "/api/cron/run") {
      if (!isAdmin(req, env)) return jsonResp({ ok: false, error: "Unauthorized" }, 401);
      const result = await runScheduledCheck(env, { manual: true });
      return jsonResp(result);
    }

    return jsonResp({ ok: false, error: "Not found" }, 404);
  },
};
