# RobotVacuum-compare 雲端 0 元自動化維運與密鑰設定指南

本專案沿用 `Car-compare` 的「0 元免綁卡・多專案共用密鑰策略」，所有密鑰皆存放於 Cloudflare 與 GitHub，不寫入程式碼、不留在 AI 環境。

## 1. 已就緒資源
- **GitHub Repository**：`https://github.com/stewen65-pixel/RobotVacuum-compare`
- **GitHub Pages**：`https://stewen65-pixel.github.io/RobotVacuum-compare/`
- **Google Sheet**：`https://docs.google.com/spreadsheets/d/1khWjx9Z5AFb6CiVDtyhCSDabzKZ9F8cQh17qHTj_KyY/edit`（分頁：`規格總表`）
- **預計 Worker 名稱**：`robotvacuum-compare-api`（`https://robotvacuum-compare-api.stewen65.workers.dev`）

## 2. 啟用 24/7 自動收錄的最後一次性密鑰配置（全部 0 元免綁卡）

| 密鑰名稱 | 存放位置 | 多專案可否共用 | 說明 |
| --- | --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | 部署 Worker 時暫用（用完即刪） | ✅ 可直接共用 | 帳號層級 `Edit Cloudflare Workers`（不需 Zone 權限） |
| `GEMINI_API_KEY` | GitHub Repo Secrets | ✅ 直接共用同一把 | Google AI Studio 免費層金鑰 |
| `GH_WORKFLOW_TOKEN` | Cloudflare Worker Secret | ✅ 可共用同一把 PAT | 在原 Fine-grained PAT 的 `Only select repositories` 多勾選 `RobotVacuum-compare`（`Actions: Read and write`） |
| `VACUUM_WORKER_ADMIN_TOKEN` | Cloudflare Worker Secret + GitHub Repo Secret | 🔒 本專案獨立 | 部署 Worker 時由 AI 自動亂數產生並同步寫入兩邊 |
| `SHEET_WEBHOOK_URL` / `SHEET_WEBHOOK_SECRET` | GitHub Repo Secrets（選配） | 🔒 依試算表 | 貼上 `scripts/apps_script_sheet_sync.gs` 至試算表 Apps Script 部署即可 |

## 3. 本機／雲端快速驗證指令
```bash
node --check site/data/vacuums.js site/app.js site/add.js worker/index.js
python3 -m py_compile scripts/generate_assets_and_data.py scripts/sync.py scripts/auto_ingest.py
```
