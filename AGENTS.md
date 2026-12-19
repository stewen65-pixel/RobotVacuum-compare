# RobotVacuum-compare 雲端自動收錄與維護規範（AGENTS.md）

本檔案會在每一個 AI 雲端對話或自動化腳本啟動時作為最高規範。

## 1. 專案資源與環境變數
- **GitHub Repository**：`stewen65-pixel/RobotVacuum-compare`（GitHub Pages：`https://stewen65-pixel.github.io/RobotVacuum-compare/`）
- **Cloudflare Worker API**：`https://robotvacuum-compare-api.stewen65.workers.dev`（KV 命名空間：`ROBOTVACUUM_KV`，定時巡檢：`*/5 * * * *`）
- **Google Sheet**：`台灣兩萬元以下掃地機器人候選清單`（分頁 `規格總表`；Spreadsheet ID 透過環境變數 `VACUUM_SPREADSHEET_ID` 或 `.sheet-config.json` 提供）
- **必要環境變數／密鑰**（存放於 GitHub Secrets / Cloudflare Worker Secrets，**嚴禁寫進 Git**）：
  - `VACUUM_WORKER_URL`（預設 `https://robotvacuum-compare-api.stewen65.workers.dev`）
  - `VACUUM_WORKER_ADMIN_TOKEN`（Worker Secret ＋ GitHub Repo Secret）
  - `GEMINI_API_KEY`（GitHub Repo Secret，Google AI Studio 免費層）
  - `GH_WORKFLOW_TOKEN`（Worker Secret，單一 Repo Actions: Read and write）
  - `SHEET_WEBHOOK_URL` / `SHEET_WEBHOOK_SECRET`（選配，Apps Script 同步用）

## 2. 收錄資料最高準則（所有新增機型必守）
1. **資料來源唯一基準**：一律以**台灣原廠官網**或**台灣合法總代理官網**（如石頭科技台灣官網／樂視達、小米台灣官網、科沃斯台灣官網、追覓台灣官網／安德、MOVA 台灣官網／恆隆行／智選家、雲鯨台灣官網、TP-Link 台灣官網、iRobot 來思比等）規格表為主；禁止以論壇傳聞、二手平台或水貨賣場數據覆蓋台規規格。
2. **價位與版本原則**：
   - 預設聚焦**台灣兩萬元（NT$20,000）以下**主流公司貨機種（若申請單明確指定特定版本或促銷價則依申請單備註）。
   - 必查關鍵規格：台灣參考售價、最大吸力（Pa）、機身高度與尺寸（mm）、基座尺寸（mm）、拖地方式與熱水洗烘溫度、機械臂貼邊與零纏繞設計、導航避障方式、拖布抬升與越障高度（mm）、電池容量（mAh）、清／污水箱與集塵袋容量（L）、台灣保固條件。
3. **圖片與尺碼藍圖**：
   - 下載清晰無浮水印之官方產品圖（`site/images/<id>_ext.jpg`），通過 Magic Bytes 與最小檔案大小（>4KB）驗證。
   - 使用 `scripts/generate_assets_and_data.py` 內的 `make_dim_svg(item)` 生成等比例機身與基座尺碼藍圖 `site/images/<id>_dim.svg`（含 100mm 常見沙發底離地參考線）。
4. **靜默原則**：全程靜默，不寄 Email、不發手機推播、不自動開 GitHub Issue。
