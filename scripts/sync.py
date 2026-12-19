#!/usr/bin/env python3
"""
RobotVacuum-compare — Bi-directional Google Sheet & Cloudflare Worker Sync CLI.
Safe to import in any environment without local .sheet-config.json or .worker-config.json.
Pure Python 3 standard library.
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
import urllib.request
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_JSON = ROOT / "site" / "data" / "vacuums.json"
DATA_JS = ROOT / "site" / "data" / "vacuums.js"
RESEARCH_DIR = ROOT / "research"
SHEET_CONFIG = ROOT / ".sheet-config.json"
WORKER_CONFIG = ROOT / ".worker-config.json"

DEFAULT_WORKER_URL = "https://robotvacuum-compare-api.stewen65.workers.dev"
DEFAULT_TAB = "規格總表"
TW_TZ = timezone(timedelta(hours=8))

COLUMNS = [
    ("id", "編號 ID"),
    ("brand", "品牌"),
    ("model", "型號"),
    ("display_name", "完整名稱"),
    ("photo_preview", "產品縮圖"),
    ("category", "分類"),
    ("market_status", "販售狀態"),
    ("price_ntd", "參考售價(NT$)"),
    ("price_text", "價格說明"),
    ("suction_pa", "最大吸力(Pa)"),
    ("mop_type", "拖地機構"),
    ("has_roller_mop", "活水滾筒"),
    ("edge_cleaning", "邊角貼邊"),
    ("has_extendable_arm", "機械臂外擴"),
    ("anti_tangle", "防纏繞設計"),
    ("has_anti_tangle", "零纏繞"),
    ("hot_water_wash_c", "熱水洗溫度(°C)"),
    ("hot_water_wash_text", "熱水洗說明"),
    ("drying_text", "烘乾方式"),
    ("has_hot_wash_dry", "熱水洗烘"),
    ("navigation_avoidance", "導航與避障"),
    ("has_ai_camera", "AI 鏡頭避障"),
    ("robot_height_mm", "主機高度(mm)"),
    ("robot_dim_mm", "主機尺寸"),
    ("dock_dim_mm", "基座尺寸"),
    ("mop_lift_mm", "拖布抬升(mm)"),
    ("obstacle_climb_mm", "越障高度(mm)"),
    ("battery_mah", "電池(mAh)"),
    ("clean_water_l", "清水箱(L)"),
    ("dirty_water_l", "污水箱(L)"),
    ("dust_bag_l", "集塵袋(L)"),
    ("warranty_tw", "台灣保固"),
    ("discussion_summary", "網友口碑摘要"),
    ("pros", "主要優點"),
    ("cons", "注意／缺點"),
    ("recommender", "推薦人"),
    ("official_url", "官方網址"),
    ("official_photo_url", "官方圖片網址"),
    ("added_at", "收錄日期"),
]


def load_json_if_exists(path: Path) -> dict:
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def get_spreadsheet_id() -> str:
    cfg = load_json_if_exists(SHEET_CONFIG)
    return os.environ.get("VACUUM_SPREADSHEET_ID") or cfg.get("spreadsheet_id") or ""


def get_worker_url() -> str:
    cfg = load_json_if_exists(WORKER_CONFIG)
    return (os.environ.get("VACUUM_WORKER_URL") or cfg.get("worker_url") or DEFAULT_WORKER_URL).rstrip("/")


def get_admin_token() -> str:
    cfg = load_json_if_exists(WORKER_CONFIG)
    return os.environ.get("VACUUM_WORKER_ADMIN_TOKEN") or cfg.get("admin_token") or ""


def load_catalog() -> dict:
    return json.loads(DATA_JSON.read_text(encoding="utf-8"))


def save_catalog(payload: dict):
    payload["generated_at"] = datetime.now(TW_TZ).strftime("%Y-%m-%d %H:%M:%S +08:00")
    payload["count"] = len(payload.get("vacuums", []))
    text = json.dumps(payload, ensure_ascii=False, indent=2)
    DATA_JSON.write_text(text + "\n", encoding="utf-8")
    DATA_JS.write_text(f"window.VACUUM_DATA = {text};\n", encoding="utf-8")


def build_sheet_rows(vacuums: list) -> list:
    headers = [label for _, label in COLUMNS]
    # official_photo_url is column index 37 -> AL (1-indexed col 38)
    photo_url_col_idx = [k for k, _ in COLUMNS].index("official_photo_url") + 1
    def col_letter(n: int) -> str:
        s = ""
        while n > 0:
            n, r = divmod(n - 1, 26)
            s = chr(65 + r) + s
        return s
    url_col = col_letter(photo_url_col_idx)

    rows = [headers]
    for r_idx, item in enumerate(vacuums, start=2):
        row = []
        for key, _ in COLUMNS:
            if key == "photo_preview":
                row.append(f'=IF({url_col}{r_idx}<>"",IMAGE({url_col}{r_idx}),"")')
            else:
                v = item.get(key, "")
                if isinstance(v, bool):
                    row.append("是" if v else "否")
                elif v is None:
                    row.append("")
                else:
                    row.append(str(v))
        rows.append(row)
    return rows


def cmd_push(args):
    sid = args.spreadsheet_id or get_spreadsheet_id()
    if not sid:
        raise SystemExit("ERROR: Missing VACUUM_SPREADSHEET_ID (or .sheet-config.json)")
    tab = args.tab or DEFAULT_TAB
    payload = load_catalog()
    rows = build_sheet_rows(payload.get("vacuums", []))
    num_rows = len(rows)
    num_cols = len(rows[0])

    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as tf:
        json.dump([{"op": "write", "range": f"'{tab}'!A1", "data": rows}], tf, ensure_ascii=False)
        batch_path = tf.name

    try:
        subprocess.run(["gsheets", "mutate", "batch", sid, "-f", batch_path], check=True)
        # Format header & freeze
        subprocess.run([
            "gsheets", "mutate", "format", sid,
            "--sheet-id", "0", "--start-row", "0", "--end-row", "1",
            "--start-col", "0", "--end-col", str(num_cols),
            "--bold", "--bg-color", "#244236", "--fg-color", "#f6f3ec", "--wrap",
        ], check=True)
        subprocess.run([
            "gsheets", "mutate", "format", sid,
            "--sheet-id", "0", "--start-row", "1", "--end-row", str(num_rows),
            "--start-col", "0", "--end-col", str(num_cols),
            "--wrap",
        ], check=True)
        subprocess.run([
            "gsheets", "mutate", "freeze", sid,
            "--sheet-id", "0", "--rows", "1", "--cols", "3",
        ], check=True)
        # Set key column widths
        for col_idx, px in [(0, 175), (1, 130), (2, 145), (3, 210), (4, 120), (32, 280), (33, 280), (34, 240)]:
            subprocess.run([
                "gsheets", "mutate", "set-col-width", sid,
                "--sheet-id", "0", "--start-col", str(col_idx), "--end-col", str(col_idx + 1), "--pixels", str(px),
            ], check=True)
        print(f"Synced {num_rows - 1} robot vacuums ({num_cols} cols) to Google Sheet {sid} ({tab})")
    finally:
        if os.path.exists(batch_path):
            os.remove(batch_path)


def cmd_inbox(_args):
    url = f"{get_worker_url()}/api/requests?status=pending"
    req = urllib.request.Request(url, headers={"User-Agent": "robotvacuum-sync/1.0"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    reqs = data.get("requests") or []
    if not reqs:
        print("目前沒有 status=pending 的新增機型申請。")
        return
    for r in reqs:
        print(f"- [{r.get('id')}] {r.get('title')} ({r.get('submitter')}) -> {r.get('official_url')}")


def cmd_add_item(args):
    item = json.loads(Path(args.json_path).read_text(encoding="utf-8"))
    payload = load_catalog()
    vacuums = [x for x in payload.get("vacuums", []) if x.get("id") != item.get("id")]
    vacuums.insert(0, item)
    payload["vacuums"] = vacuums
    save_catalog(payload)
    print(f"Inserted {item.get('id')} at position 0 (total: {len(vacuums)})")


def cmd_mark_done(args):
    token = get_admin_token()
    if not token:
        raise SystemExit("ERROR: Missing VACUUM_WORKER_ADMIN_TOKEN")
    url = f"{get_worker_url()}/api/requests/{args.request_id}"
    body = json.dumps({"status": "done", "item_id": args.item_id}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        method="PATCH",
        headers={
            "Content-Type": "application/json",
            "X-Admin-Token": token,
            "User-Agent": "robotvacuum-sync/1.0",
        },
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        print(resp.read().decode("utf-8"))


def main():
    p = argparse.ArgumentParser(description="RobotVacuum-compare sync utility")
    sub = p.add_subparsers(dest="cmd", required=True)

    sp_push = sub.add_parser("push", help="Push site/data/vacuums.json to Google Sheet")
    sp_push.add_argument("--spreadsheet-id", default="")
    sp_push.add_argument("--tab", default=DEFAULT_TAB)
    sp_push.set_defaults(func=cmd_push)

    sp_inbox = sub.add_parser("inbox", help="List pending requests from Cloudflare Worker")
    sp_inbox.set_defaults(func=cmd_inbox)

    sp_add = sub.add_parser("add-item", help="Insert research/<id>.json at top of catalog")
    sp_add.add_argument("json_path")
    sp_add.set_defaults(func=cmd_add_item)

    sp_done = sub.add_parser("mark-done", help="Mark a Worker request as done")
    sp_done.add_argument("request_id")
    sp_done.add_argument("--item-id", required=True)
    sp_done.set_defaults(func=cmd_mark_done)

    args = p.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
