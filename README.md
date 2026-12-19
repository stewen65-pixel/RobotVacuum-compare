# 台灣兩萬元以下掃地機器人候選清單（RobotVacuum-compare）

> 零維護・0 元免綁卡・24/7 自動收錄互動比較網站，基於 [`ZERO_COST_COMPARE_APP_TEMPLATE.md`](https://github.com/stewen65-pixel/Car-compare/blob/main/templates/ZERO_COST_COMPARE_APP_TEMPLATE.md) 建置。

## 🌐 線上資源
- **互動比較網站（GitHub Pages）**：`https://stewen65-pixel.github.io/RobotVacuum-compare/`
- **Google Sheet 原始規格總表**：https://docs.google.com/spreadsheets/d/1khWjx9Z5AFb6CiVDtyhCSDabzKZ9F8cQh17qHTj_KyY/edit
- **Cloudflare Worker API**：`https://robotvacuum-compare-api.stewen65.workers.dev`

## 🤖 首批收錄 10 台台灣兩萬元以下高討論度機種

| # | 品牌 | 型號 | 台灣參考價 | 吸力 | 主機高度 | 拖地與洗烘亮點 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Roborock 石頭科技 | Qrevo C Pro | NT$14,999 | 18,500 Pa | 96.5 mm | 雙旋轉＋FlexiArm 貼邊・75°C 熱水洗 / 45°C 烘乾 |
| 2 | Xiaomi 小米 | 掃拖機器人 5 Pro | NT$15,999 | 20,000 Pa | 88 mm | dToF 升降雷達・AI 三鏡頭避障・80°C 熱水洗 |
| 3 | ECOVACS 科沃斯 | DEEBOT T80S PLUS | NT$14,999 | 40,000 Pa | 98 mm | 32 路增壓活水滾筒洗地・100°C 熱水洗 |
| 4 | Dreame 追覓 | L30s Pro Ultra | NT$15,980 | 25,000 Pa | 103.8 mm | 掃拖雙仿生機械臂・80°C 熱水洗・4.5L 大水箱 |
| 5 | MOVA | P50 Pro Ultra | NT$15,880 | 19,000 Pa | 103.8 mm | 三重升降乾濕分離・AI 避障・75°C 動態熱水洗・最高 3 年保固 |
| 6 | Xiaomi 小米 | 掃拖機器人 5 | NT$12,999 | 20,000 Pa | 88 mm | dToF 升降雷達・無鏡頭顧隱私・80°C 熱水洗 |
| 7 | Narwal 雲鯨 | Freo Z10《白鯨晶》 | NT$11,111 | 15,000 Pa | 107 mm | 8N 仿生下壓三角拖布・45–75°C 動態熱水洗・5L 大水箱 |
| 8 | Roborock 石頭科技 | Qrevo L | NT$10,999 | 10,000 Pa | 96.5 mm | 萬元石頭全能基座・45°C 熱烘・4L 水箱 |
| 9 | ECOVACS 科沃斯 | DEEBOT N30 PRO OMNI | NT$9,999 | 11,000 Pa | 104 mm | 萬元內四件套・ZeroTangle 2.0・60°C 熱水洗 / 40°C 熱烘 |
| 10 | TP-Link Tapo | RV30 Max Plus | NT$8,999 | 5,300 Pa | 100 mm | LiDAR＋IMU 雙導航・極小巧 3L 自動集塵座 |

## ✨ 主要功能
1. **三重視圖**：卡片總覽（即時搜尋＋分類／亮點篩選＋外觀／尺碼藍圖切換＋全螢幕燈箱）、2–4 台並列比較（視覺化比例條＋不裁切冠軍徽章＋差異對比＋Markdown 匯出）、完整規格總表（CSV／JSON 匯出）。
2. **等比例尺碼藍圖（SVG）**：每台自動繪製「主機高度 vs 100mm 常見沙發離地參考線」與「全能基座寬×深×高比例圖」。
3. **免登入雲端協作**：訪客可留下優缺點筆記、貼上台灣官方網址提交新機型，Cloudflare Worker 每 5 分鐘巡檢並事件驅動 GitHub Actions＋免費 Gemini 查證上架。
