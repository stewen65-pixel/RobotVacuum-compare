#!/usr/bin/env python3
"""
RobotVacuum-compare — Zero-Cost Event-Driven Auto-Ingest Engine
Follows 2026-12 Gemini Free Tier best practices:
- Fallback chain: gemini-4-helium -> gemini-3.5-flash-lite -> gemini-flash-lite-latest
- API Key in x-goog-api-key header (never URL query string)
- Bing zh-TW RSS + free url_context tool (never google_search tool on free tier)
- Magic-bytes verified image download + deterministic SVG blueprint + optional Apps Script Sheet sync
"""
import argparse
import json
import os
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from generate_assets_and_data import make_dim_svg  # noqa: E402
from sync import build_sheet_rows, load_catalog, save_catalog, DEFAULT_WORKER_URL, DEFAULT_TAB  # noqa: E402

TW_TZ = timezone(timedelta(hours=8))
GEMINI_MODELS = ["gemini-4-helium", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"]
BAD_IMG_PATTERNS = ("favicon", ".ico", ".svg", "logo", "apple-touch-icon", "sprite")


def worker_base() -> str:
    return (os.environ.get("VACUUM_WORKER_URL") or DEFAULT_WORKER_URL).rstrip("/")


def fetch_pending() -> list:
    url = f"{worker_base()}/api/requests?status=pending"
    req = urllib.request.Request(url, headers={"User-Agent": "robotvacuum-auto-ingest/1.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    return data.get("requests") or []


def fetch_bing_rss(query: str, limit: int = 5) -> list:
    q = urllib.parse.quote(query)
    url = f"https://www.bing.com/search?format=rss&mkt=zh-TW&setlang=zh-Hant&q={q}"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            xml_bytes = resp.read()
        root = ET.fromstring(xml_bytes)
        items = []
        for it in root.findall(".//item")[:limit]:
            items.append({
                "title": (it.findtext("title") or "").strip(),
                "link": (it.findtext("link") or "").strip(),
                "desc": (it.findtext("description") or "").strip(),
            })
        return items
    except Exception:
        return []


def call_gemini(prompt: str, api_key: str) -> dict:
    preferred = os.environ.get("GEMINI_MODEL")
    models = ([preferred] + [m for m in GEMINI_MODELS if m != preferred]) if preferred else list(GEMINI_MODELS)
    last_err = None
    for model in models:
        endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        # First try with free url_context tool; fallback to plain JSON mode on 400/429
        payloads = [
            {
                "contents": [{"parts": [{"text": prompt}]}],
                "tools": [{"url_context": {}}],
                "generationConfig": {"temperature": 0.1},
            },
            {
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json"},
            },
        ]
        for body in payloads:
            try:
                req = urllib.request.Request(
                    endpoint,
                    data=json.dumps(body).encode("utf-8"),
                    method="POST",
                    headers={
                        "Content-Type": "application/json",
                        "x-goog-api-key": api_key,
                    },
                )
                with urllib.request.urlopen(req, timeout=45) as resp:
                    raw = json.loads(resp.read().decode("utf-8"))
                text = raw["candidates"][0]["content"]["parts"][0]["text"]
                m = re.search(r"\{[\s\S]*\}", text)
                if m:
                    return json.loads(m.group(0))
            except Exception as exc:
                last_err = exc
    raise RuntimeError(f"All Gemini models failed: {last_err}")


def is_valid_photo_bytes(b: bytes) -> bool:
    if len(b) < 4096:
        return False
    if b[:3] == b"\xff\xd8\xff":
        return True
    if b[:8] == b"\x89PNG\r\n\x1a\n":
        return True
    if b[:4] == b"RIFF" and b[8:12] == b"WEBP":
        return True
    return False


def download_verified_image(candidates: list, slug: str, referer: str) -> tuple:
    out_path = ROOT / "site" / "images" / f"{slug}_ext.jpg"
    for u in candidates:
        if not u or not isinstance(u, str) or not u.startswith("http"):
            continue
        low = u.lower()
        if any(p in low for p in BAD_IMG_PATTERNS):
            continue
        try:
            req = urllib.request.Request(
                u,
                headers={
                    "User-Agent": "robotvacuum-compare-bot/1.0 (https://github.com/stewen65-pixel/RobotVacuum-compare)",
                    "Referer": referer,
                },
            )
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = resp.read()
            if is_valid_photo_bytes(data):
                out_path.write_bytes(data)
                return f"images/{slug}_ext.jpg", u
        except Exception:
            continue
    return f"images/{slug}_dim.svg", ""


def slugify(brand: str, model: str) -> str:
    raw = f"{brand} {model}".lower()
    raw = re.sub(r"[^a-z0-9]+", "-", raw).strip("-")
    return raw[:50] or f"vacuum-{int(datetime.now().timestamp())}"


def normalize_record(raw: dict, req_item: dict) -> dict:
    brand = str(raw.get("brand") or req_item.get("brand") or "未知品牌").strip()
    model = str(raw.get("model") or req_item.get("title") or "新機型").strip()
    slug = slugify(brand.split()[0], model)
    price = int(raw.get("price_ntd") or 0)
    suction = int(raw.get("suction_pa") or 0)
    hot_c = int(raw.get("hot_water_wash_c") or 0)
    r_h = float(raw.get("robot_height_mm") or 100.0)
    d_w = int(raw.get("dock_w_mm") or 350)
    d_d = int(raw.get("dock_d_mm") or 460)
    d_h = int(raw.get("dock_h_mm") or 520)

    return {
        "id": slug,
        "brand": brand,
        "model": model,
        "display_name": str(raw.get("display_name") or f"{brand} {model}").strip(),
        "category": str(raw.get("category") or ("全能熱水洗旗艦" if hot_c >= 70 else "萬元高CP全能")),
        "market_status": str(raw.get("market_status") or "台灣官方現售"),
        "price_ntd": price,
        "price_text": str(raw.get("price_text") or (f"NT${price:,}" if price else "依台灣官網公告")),
        "suction_pa": suction,
        "mop_type": str(raw.get("mop_type") or "雙旋轉拖布"),
        "has_roller_mop": bool(raw.get("has_roller_mop")),
        "edge_cleaning": str(raw.get("edge_cleaning") or "標準沿邊"),
        "has_extendable_arm": bool(raw.get("has_extendable_arm")),
        "anti_tangle": str(raw.get("anti_tangle") or "防纏繞設計"),
        "has_anti_tangle": bool(raw.get("has_anti_tangle")),
        "hot_water_wash_c": hot_c,
        "hot_water_wash_text": str(raw.get("hot_water_wash_text") or (f"{hot_c}°C 熱水洗拖布" if hot_c else "常溫洗或無洗布座")),
        "drying_text": str(raw.get("drying_text") or "熱風烘乾"),
        "has_hot_wash_dry": bool(raw.get("has_hot_wash_dry") or hot_c > 0),
        "navigation_avoidance": str(raw.get("navigation_avoidance") or "LDS 雷射導航"),
        "has_ai_camera": bool(raw.get("has_ai_camera")),
        "robot_height_mm": r_h,
        "robot_dim_mm": str(raw.get("robot_dim_mm") or f"350 × 350 × {r_h:g} mm"),
        "dock_dim_mm": str(raw.get("dock_dim_mm") or f"{d_w} × {d_d} × {d_h} mm"),
        "dock_w_mm": d_w,
        "dock_d_mm": d_d,
        "dock_h_mm": d_h,
        "mop_lift_mm": float(raw.get("mop_lift_mm") or 10.0),
        "obstacle_climb_mm": int(raw.get("obstacle_climb_mm") or 20),
        "battery_mah": int(raw.get("battery_mah") or 5200),
        "clean_water_l": float(raw.get("clean_water_l") or 4.0),
        "dirty_water_l": float(raw.get("dirty_water_l") or 3.5),
        "dust_bag_l": float(raw.get("dust_bag_l") or 2.5),
        "warranty_tw": str(raw.get("warranty_tw") or "主機 1 年保固（台灣公司貨）"),
        "discussion_summary": str(raw.get("discussion_summary") or "由社群推薦提交，依台灣官方規格收錄。"),
        "pros": str(raw.get("pros") or req_item.get("pros") or "詳見官方規格"),
        "cons": str(raw.get("cons") or req_item.get("cons") or "待補充實測心得"),
        "recommender": str(req_item.get("submitter") or "訪客推薦"),
        "official_url": req_item.get("official_url") or "",
        "official_photo_url": "",
        "image_ext": "",
        "image_dim": f"images/{slug}_dim.svg",
        "added_at": datetime.now(TW_TZ).strftime("%Y-%m-%d"),
    }


def bump_cache_version():
    ver = datetime.now(TW_TZ).strftime("%Y%m%d-%H%M")
    for html_name in ("index.html", "add.html"):
        p = ROOT / "site" / html_name
        if p.exists():
            txt = p.read_text(encoding="utf-8")
            txt = re.sub(r"\?v=[0-9]{8}-[0-9]{4}", f"?v={ver}", txt)
            p.write_text(txt, encoding="utf-8")


def sync_sheet_webhook(vacuums: list):
    url = os.environ.get("SHEET_WEBHOOK_URL", "").strip()
    secret = os.environ.get("SHEET_WEBHOOK_SECRET", "").strip()
    if not url or not secret:
        print("SHEET_WEBHOOK_URL/SECRET not configured; skipping runtime sheet sync.")
        return
    rows = build_sheet_rows(vacuums)
    body = json.dumps({"secret": secret, "tab": DEFAULT_TAB, "rows": rows}, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(url, data=body, method="POST", headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        print("Sheet webhook response:", resp.read().decode("utf-8"))


def cmd_run(args):
    pending = fetch_pending()
    print(f"Found {len(pending)} pending request(s).")
    if not pending:
        Path(args.manifest).write_text("[]", encoding="utf-8")
        return

    if args.dry_run:
        for r in pending[: args.max]:
            print(f"[DRY-RUN] Would ingest: {r.get('id')} | {r.get('title')} | {r.get('official_url')}")
        Path(args.manifest).write_text("[]", encoding="utf-8")
        return

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise SystemExit("ERROR: GEMINI_API_KEY is not set.")

    ingested = []
    catalog = load_catalog()
    for r in pending[: args.max]:
        try:
            rss = fetch_bing_rss(f"{r.get('title', '')} 掃拖機器人 規格 台灣 售價")
            prompt = (
                "你是台灣家電規格查證專家。請根據以下台灣官方網址與參考搜尋結果，輸出單一合法 JSON 物件（繁體中文），"
                "欄位包含：brand, model, display_name, category(全能熱水洗旗艦/活水滾筒洗地/萬元高CP全能/入門自動集塵), "
                "price_ntd(整數), price_text, suction_pa(整數), mop_type, has_roller_mop(bool), edge_cleaning, "
                "has_extendable_arm(bool), anti_tangle, has_anti_tangle(bool), hot_water_wash_c(整數), "
                "hot_water_wash_text, drying_text, has_hot_wash_dry(bool), navigation_avoidance, has_ai_camera(bool), "
                "robot_height_mm(數字), robot_dim_mm, dock_dim_mm, dock_w_mm, dock_d_mm, dock_h_mm, mop_lift_mm, "
                "obstacle_climb_mm, battery_mah, clean_water_l, dirty_water_l, dust_bag_l, warranty_tw, "
                "discussion_summary, pros, cons, photo_candidates(官方清晰產品圖 URL 陣列)。\n\n"
                f"官方網址：{r.get('official_url')}\n標題：{r.get('title')}\n指定版本/售價備註：{r.get('tw_trim_note')}\n"
                f"Bing 繁中參考摘要：{json.dumps(rss, ensure_ascii=False)}"
            )
            raw = call_gemini(prompt, api_key)
            item = normalize_record(raw, r)
            img_ext, photo_url = download_verified_image(raw.get("photo_candidates") or [], item["id"], item["official_url"])
            item["image_ext"] = img_ext
            item["official_photo_url"] = photo_url

            (ROOT / "research" / f"{item['id']}.json").write_text(json.dumps(item, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            (ROOT / "site" / "images" / f"{item['id']}_dim.svg").write_text(make_dim_svg(item), encoding="utf-8")

            catalog["vacuums"] = [x for x in catalog.get("vacuums", []) if x.get("id") != item["id"]]
            catalog["vacuums"].insert(0, item)
            ingested.append({"request_id": r["id"], "item_id": item["id"], "title": item["display_name"]})
            print(f"Ingested {item['id']} ({item['display_name']})")
        except Exception as exc:
            print(f"Failed to ingest {r.get('id')}: {exc}", file=sys.stderr)

    if pending and not ingested:
        raise SystemExit("ERROR: All pending items failed to ingest.")

    save_catalog(catalog)
    bump_cache_version()
    sync_sheet_webhook(catalog["vacuums"])
    Path(args.manifest).write_text(json.dumps(ingested, ensure_ascii=False, indent=2), encoding="utf-8")


def cmd_mark_done_batch(args):
    token = os.environ.get("VACUUM_WORKER_ADMIN_TOKEN", "").strip()
    if not token:
        raise SystemExit("ERROR: VACUUM_WORKER_ADMIN_TOKEN is not set.")
    arr = json.loads(Path(args.manifest).read_text(encoding="utf-8"))
    for entry in arr:
        url = f"{worker_base()}/api/requests/{entry['request_id']}"
        body = json.dumps({"status": "done", "item_id": entry["item_id"]}).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=body,
            method="PATCH",
            headers={"Content-Type": "application/json", "X-Admin-Token": token, "User-Agent": "robotvacuum-auto-ingest/1.0"},
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            print(f"Marked done: {entry['request_id']} -> HTTP {resp.status}")


def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    sp_run = sub.add_parser("run")
    sp_run.add_argument("--max", type=int, default=3)
    sp_run.add_argument("--dry-run", action="store_true")
    sp_run.add_argument("--manifest", default="/tmp/ingested_requests.json")
    sp_run.set_defaults(func=cmd_run)

    sp_md = sub.add_parser("mark-done-batch")
    sp_md.add_argument("manifest")
    sp_md.set_defaults(func=cmd_mark_done_batch)

    args = p.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
