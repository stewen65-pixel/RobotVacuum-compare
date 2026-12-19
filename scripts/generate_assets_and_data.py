#!/usr/bin/env python3
"""
Generate verified research JSON files, proportional dimension blueprint SVGs,
and site/data/vacuums.json + site/data/vacuums.js for RobotVacuum-compare.
Pure Python 3 standard library.
"""
import json
import os
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RESEARCH_DIR = ROOT / "research"
SITE_DATA_DIR = ROOT / "site" / "data"
SITE_IMG_DIR = ROOT / "site" / "images"

TW_TZ = timezone(timedelta(hours=8))

INITIAL_VACUUMS = [
    {
        "id": "roborock-qrevo-c-pro",
        "brand": "Roborock 石頭科技",
        "model": "Qrevo C Pro",
        "display_name": "Roborock Qrevo C Pro 全能掃拖機器人",
        "category": "全能熱水洗旗艦",
        "market_status": "台灣總代理現售",
        "price_ntd": 14999,
        "price_text": "NT$14,999（促銷價；官網定價 NT$15,999）",
        "suction_pa": 18500,
        "mop_type": "雙旋轉加壓拖布（200 RPM）",
        "has_roller_mop": False,
        "edge_cleaning": "FlexiArm 動態伸縮機械臂拖布（1.85mm 貼邊）",
        "has_extendable_arm": True,
        "anti_tangle": "雙重零纏繞（DuoDivide 雙滾刷＋弧形零纏繞邊刷）",
        "has_anti_tangle": True,
        "hot_water_wash_c": 75,
        "hot_water_wash_text": "75°C 高溫熱水洗拖布（99.99% 除菌）",
        "drying_text": "45°C 熱風烘乾（45dB 低噪）",
        "has_hot_wash_dry": True,
        "navigation_avoidance": "LDS 雷射導航＋Reactive Tech 結構光避障",
        "has_ai_camera": False,
        "robot_height_mm": 96.5,
        "robot_dim_mm": "350 × 353 × 96.5 mm",
        "dock_dim_mm": "340 × 487 × 519 mm",
        "dock_w_mm": 340,
        "dock_d_mm": 487,
        "dock_h_mm": 519,
        "mop_lift_mm": 10.0,
        "obstacle_climb_mm": 20,
        "battery_mah": 5200,
        "clean_water_l": 4.0,
        "dirty_water_l": 3.5,
        "dust_bag_l": 2.7,
        "warranty_tw": "主機 1 年保固（樂視達台灣總代理）",
        "discussion_summary": "2025–2026 momo 掃地機熱銷第 1 名、暢銷破億國民全能機。PTT 與 Dcard 一致稱讚 Roborock APP 穩定度、建圖速度與 DuoDivide 零纏繞主刷表現，1.5 萬價位幾乎無短板。",
        "pros": "Roborock APP 穩定度業界標竿、建圖快不迷路；18,500Pa＋雙重零纏繞對長髮與寵物毛超友善；75°C 熱水洗＋45°C 烘乾＋FlexiArm 伸縮貼邊一應俱全；台灣樂視達總代理維修資源豐富",
        "cons": "採用結構光而非 AI 視訊鏡頭，地上細小電線或深色小雜物仍建議先收；基座高度 519mm 需預留上方開蓋空間",
        "recommender": "系統精選",
        "official_url": "https://taiwan.roborock.com/pages/roborock-qrevo-c-pro",
        "official_photo_url": "https://tr.roborock.com/cdn/shop/files/2b0d6c0e-6bcc-4a78-89a9-17df839913fa_1200x1200.png?v=1772794227",
        "image_ext": "images/roborock-qrevo-c-pro_ext.jpg",
        "image_dim": "images/roborock-qrevo-c-pro_dim.svg",
        "added_at": "2026-12-19",
    },
    {
        "id": "xiaomi-robot-vacuum-5-pro",
        "brand": "Xiaomi 小米",
        "model": "掃拖機器人 5 Pro",
        "display_name": "Xiaomi 小米掃拖機器人 5 Pro",
        "category": "全能熱水洗旗艦",
        "market_status": "台灣官網現售",
        "price_ntd": 15999,
        "price_text": "NT$15,999（小米台灣官網價）",
        "suction_pa": 20000,
        "mop_type": "雙旋轉加壓拖布",
        "has_roller_mop": False,
        "edge_cleaning": "掃、拖雙機械臂毫米級外擴貼邊",
        "has_extendable_arm": True,
        "anti_tangle": "隱藏式雙刀片主動割毛主刷＋防纏繞邊刷",
        "has_anti_tangle": True,
        "hot_water_wash_c": 80,
        "hot_water_wash_text": "80°C 高溫熱水洗拖布＋雙刮刀自清潔底盤",
        "drying_text": "熱風 2 小時快速烘乾",
        "has_hot_wash_dry": True,
        "navigation_avoidance": "dToF 智慧升降雷達＋AI 三鏡頭（識別 200 種障礙物、47 種髒污）",
        "has_ai_camera": True,
        "robot_height_mm": 88.0,
        "robot_dim_mm": "350 × 350 × 88 mm",
        "dock_dim_mm": "360 × 470 × 572 mm",
        "dock_w_mm": 360,
        "dock_d_mm": 470,
        "dock_h_mm": 572,
        "mop_lift_mm": 10.0,
        "obstacle_climb_mm": 20,
        "battery_mah": 5200,
        "clean_water_l": 4.0,
        "dirty_water_l": 4.0,
        "dust_bag_l": 2.5,
        "warranty_tw": "主機 1 年保固（台灣小米官方）",
        "discussion_summary": "PTT 與 Dcard 討論度最高的小米新一代全能旗艦！88mm 升降雷達可鑽進多數 9.5cm 低矮沙發與床底，AI 三鏡頭避障對玩具、電線與寵物水碗辨識力獲網友大力稱讚。",
        "pros": "88mm 超薄機身＋dToF 升降雷達，輕鬆鑽入低矮沙發與床底；AI 三鏡頭可辨識 200 種障礙物與 47 種液固態髒污；20,000Pa 強勁吸力＋掃拖雙機械臂＋80°C 熱水洗；米家生態系連動方便",
        "cons": "全功能基座較高（572mm）佔用垂直空間；具備前置視訊攝影機，極度在意居家隱私者需在 APP 關閉即時影像功能",
        "recommender": "系統精選",
        "official_url": "https://www.mi.com/tw/product/xiaomi-robot-vacuum-5-pro/",
        "official_photo_url": "https://i02.appmifile.com/949_item_tw/22/09/2025/1b0767bc5f21b95d7439a9101586601e.png",
        "image_ext": "images/xiaomi-robot-vacuum-5-pro_ext.jpg",
        "image_dim": "images/xiaomi-robot-vacuum-5-pro_dim.svg",
        "added_at": "2026-12-19",
    },
    {
        "id": "ecovacs-deebot-t80s-plus",
        "brand": "ECOVACS 科沃斯",
        "model": "DEEBOT T80S PLUS",
        "display_name": "ECOVACS 科沃斯 DEEBOT T80S PLUS 增壓滾筒洗地機",
        "category": "活水滾筒洗地",
        "market_status": "台灣官網現售",
        "price_ntd": 14999,
        "price_text": "NT$14,999（台灣官網促銷價）",
        "suction_pa": 40000,
        "mop_type": "32 路增壓活水滾筒洗地（邊拖邊刮洗不以髒拖髒）",
        "has_roller_mop": True,
        "edge_cleaning": "TruEdge 無縫恆貼邊滾筒外擴",
        "has_extendable_arm": True,
        "anti_tangle": "ZeroTangle 3.0 靈纏防纏繞系統（V 型滾刷＋防纏邊刷）",
        "has_anti_tangle": True,
        "hot_water_wash_c": 100,
        "hot_water_wash_text": "100°C 沸水高溫洗滾筒（強效溶油除菌）",
        "drying_text": "熱風烘乾",
        "has_hot_wash_dry": True,
        "navigation_avoidance": "嵌入式 dToF 雷達＋AIVI 3D 結構光避障",
        "has_ai_camera": True,
        "robot_height_mm": 98.0,
        "robot_dim_mm": "353 × 351 × 98 mm",
        "dock_dim_mm": "338 × 459 × 500 mm",
        "dock_w_mm": 338,
        "dock_d_mm": 459,
        "dock_h_mm": 500,
        "mop_lift_mm": 10.0,
        "obstacle_climb_mm": 20,
        "battery_mah": 6400,
        "clean_water_l": 4.0,
        "dirty_water_l": 2.2,
        "dust_bag_l": 3.0,
        "warranty_tw": "主機 1 年保固（科沃斯台灣官方商城）",
        "discussion_summary": "2026 下半年話題度爆表的破壞性價比機種！1.5 萬內直接下放「活水滾筒洗地＋40,000Pa 吸力＋100°C 熱水洗＋6,400mAh 大電池」，PTT 網友直呼打破雙圓盤拖布格局。",
        "pros": "1.5 萬內罕見「活水滾筒洗地」結構，邊洗邊刮避免以髒拖髒；40,000Pa 同級超高吸力＋100°C 熱水洗；98mm 嵌入式超薄機身；6,400mAh 大電池續航出色",
        "cons": "滾筒式結構的機身污水箱與刮條需定期沖洗保養；科沃斯 APP 地圖偶爾需重整，網友建議避開複雜鏡面反光區",
        "recommender": "系統精選",
        "official_url": "https://storetw.ecovacs.com/zh-tw/products/t80s-plus",
        "official_photo_url": "https://site-static.ecovacs.com/upload/us/image/product/2026/02/03/020446_3252$deebot-t80s-omni-920x920-5.png",
        "image_ext": "images/ecovacs-deebot-t80s-plus_ext.jpg",
        "image_dim": "images/ecovacs-deebot-t80s-plus_dim.svg",
        "added_at": "2026-12-19",
    },
    {
        "id": "dreame-l30s-pro-ultra",
        "brand": "Dreame 追覓",
        "model": "L30s Pro Ultra",
        "display_name": "Dreame 追覓 L30s Pro Ultra 雙仿生全能掃地機",
        "category": "全能熱水洗旗艦",
        "market_status": "台灣總代理現售",
        "price_ntd": 15980,
        "price_text": "NT$15,980（追覓台灣官網促銷價）",
        "suction_pa": 25000,
        "mop_type": "仿生機械拖布 3.0（伸手＋甩尾擦地）",
        "has_roller_mop": False,
        "edge_cleaning": "掃拖雙仿生機械臂外擴（邊刷＋拖布皆可伸出）",
        "has_extendable_arm": True,
        "anti_tangle": "主動式割毛／防纏繞滾刷支援",
        "has_anti_tangle": True,
        "hot_water_wash_c": 80,
        "hot_water_wash_text": "最高 80°C 熱水洗拖布",
        "drying_text": "熱風烘乾＋銀離子除菌",
        "has_hot_wash_dry": True,
        "navigation_avoidance": "LDS 雷射導航＋AI 視覺＋結構光避障",
        "has_ai_camera": True,
        "robot_height_mm": 103.8,
        "robot_dim_mm": "350 × 350 × 103.8 mm",
        "dock_dim_mm": "340 × 456 × 590 mm",
        "dock_w_mm": 340,
        "dock_d_mm": 456,
        "dock_h_mm": 590,
        "mop_lift_mm": 10.5,
        "obstacle_climb_mm": 20,
        "battery_mah": 5200,
        "clean_water_l": 4.5,
        "dirty_water_l": 4.0,
        "dust_bag_l": 3.2,
        "warranty_tw": "主機 2 年保固（安德國際台灣總代理）",
        "discussion_summary": "追覓在台兩萬內最經典熱議的雙機械臂全能主力！25,000Pa 強勁吸力搭配 4.5L 超大水箱與 3.2L 集塵袋，Mobile01 與 PTT 討論度極高，主打邊角覆蓋率與大坪數少補水。",
        "pros": "25,000Pa 超強吸力＋80°C 高溫洗拖布；掃拖雙仿生機械臂（伸手＋甩尾）牆角縫隙清潔徹底；4.5L 清水箱＋3.2L 集塵袋容量同級前段班；台灣總代理提供 2 年保固",
        "cons": "主機高 103.8mm、基座高 590mm，無法鑽進低於 10.5cm 的低矮沙發；網友偶有反映追覓售後旺季排隊時間較長",
        "recommender": "系統精選",
        "official_url": "https://www.dreametech.com.tw/products/dreame-l30s-pro-ultra",
        "official_photo_url": "https://shoplineimg.com/61dbf2e6069266001658ea21/6b0e9ad967be12002e19c641/800x.jpg",
        "image_ext": "images/dreame-l30s-pro-ultra_ext.jpg",
        "image_dim": "images/dreame-l30s-pro-ultra_dim.svg",
        "added_at": "2026-12-19",
    },
    {
        "id": "mova-p50-pro-ultra",
        "brand": "MOVA",
        "model": "P50 Pro Ultra",
        "display_name": "MOVA P50 Pro Ultra 智慧 AI 濕拖掃地機",
        "category": "全能熱水洗旗艦",
        "market_status": "台灣授權代理現售",
        "price_ntd": 15880,
        "price_text": "NT$15,880（台灣授權促銷價；原價 NT$26,900）",
        "suction_pa": 19000,
        "mop_type": "雙旋轉拖布＋三重升降乾濕分離（支援自動拆拖布）",
        "has_roller_mop": False,
        "edge_cleaning": "掃拖仿生雙機械臂（邊刷＋拖布雙動態外擴）",
        "has_extendable_arm": True,
        "anti_tangle": "主動式割毛滾刷＋0 纏繞防靜電機械臂邊刷",
        "has_anti_tangle": True,
        "hot_water_wash_c": 75,
        "hot_water_wash_text": "75°C 動態熱水洗拖布＋360° 噴淋刮洗底盤",
        "drying_text": "熱風烘乾＋自動投放清潔液",
        "has_hot_wash_dry": True,
        "navigation_avoidance": "LDS 雷射導航＋靈探 AI 視覺避障（辨識 160+ 種障礙物）",
        "has_ai_camera": True,
        "robot_height_mm": 103.8,
        "robot_dim_mm": "350 × 350 × 103.8 mm",
        "dock_dim_mm": "420 × 458 × 470 mm",
        "dock_w_mm": 420,
        "dock_d_mm": 458,
        "dock_h_mm": 470,
        "mop_lift_mm": 10.5,
        "obstacle_climb_mm": 22,
        "battery_mah": 5200,
        "clean_water_l": 4.0,
        "dirty_water_l": 3.5,
        "dust_bag_l": 3.2,
        "warranty_tw": "2–3 年保固（恆隆行／智選家登錄享最高 3 年）",
        "discussion_summary": "2025–2026 PTT、Dcard 討論度竄升最快的黑馬品牌（追覓旗下獨立設計線）！1.6 萬內給齊 AI 視訊避障、三重升降、22mm 越障、低矮 470mm 基座與最高 3 年保固，毛孩家庭評價極高。",
        "pros": "19,000Pa＋三重升降乾濕分離（遇到地毯可抬升或自動卸拖布）；AI 視覺避障 160+ 物體＋寵物關懷模式；基座僅 470mm 偏低矮好擺放；恆隆行／智選家代理登錄保固長達 2–3 年",
        "cons": "主機高度 103.8mm 偏高；新銳品牌在台副廠耗材選擇比石頭、小米略少",
        "recommender": "系統精選",
        "official_url": "https://www.witsper.com/products/mova-p50-pro-ultra-robot-vacuum",
        "official_photo_url": "https://ca.mova.tech/cdn/shop/files/Nav_-_Robot_Vacuum_-_P50_Ultra.png?v=1765867993",
        "image_ext": "images/mova-p50-pro-ultra_ext.jpg",
        "image_dim": "images/mova-p50-pro-ultra_dim.svg",
        "added_at": "2026-12-19",
    },
    {
        "id": "xiaomi-robot-vacuum-5",
        "brand": "Xiaomi 小米",
        "model": "掃拖機器人 5",
        "display_name": "Xiaomi 小米掃拖機器人 5",
        "category": "萬元高CP全能",
        "market_status": "台灣官網現售",
        "price_ntd": 12999,
        "price_text": "NT$12,999（小米台灣官網價）",
        "suction_pa": 20000,
        "mop_type": "雙旋轉加壓拖布",
        "has_roller_mop": False,
        "edge_cleaning": "掃、拖雙機械臂毫米級外擴貼邊",
        "has_extendable_arm": True,
        "anti_tangle": "防糾結主刷＋離心防纏繞邊刷",
        "has_anti_tangle": True,
        "hot_water_wash_c": 80,
        "hot_water_wash_text": "80°C 高溫熱水洗拖布＋自清潔底盤",
        "drying_text": "熱風 2 小時快速烘乾",
        "has_hot_wash_dry": True,
        "navigation_avoidance": "dToF 智慧升降雷達＋S-Cross 結構光避障（無攝影機）",
        "has_ai_camera": False,
        "robot_height_mm": 88.0,
        "robot_dim_mm": "350 × 350 × 88 mm",
        "dock_dim_mm": "360 × 470 × 572 mm",
        "dock_w_mm": 360,
        "dock_d_mm": 470,
        "dock_h_mm": 572,
        "mop_lift_mm": 10.0,
        "obstacle_climb_mm": 20,
        "battery_mah": 5200,
        "clean_water_l": 4.0,
        "dirty_water_l": 4.0,
        "dust_bag_l": 2.5,
        "warranty_tw": "主機 1 年保固（台灣小米官方）",
        "discussion_summary": "PTT 與 Dcard 公認「1.3 萬檔位 CP 值封王」的純粹實力派！保留與 5 Pro 相同的 20,000Pa 吸力、88mm 升降雷達、雙機械臂與 80°C 熱水洗，拿掉攝影機反而更受重視隱私的家庭喜愛。",
        "pros": "比 5 Pro 省 NT$3,000 卻完整保留 20,000Pa 吸力、88mm 超薄升降雷達、掃拖雙機械臂與 80°C 熱水洗；無攝影機設計顧及居家隱私；米家官網 4.9 星高分評價",
        "cons": "僅採 S-Cross 結構光避障，對細電線與寵物糞便的識別不如 5 Pro 的 AI 三鏡頭；基座高度達 572mm",
        "recommender": "系統精選",
        "official_url": "https://www.mi.com/tw/product/xiaomi-robot-vacuum-5/",
        "official_photo_url": "https://i02.appmifile.com/63_item_tw/22/09/2025/f1d53377b68dc03b3eeffecf8488e46f.png",
        "image_ext": "images/xiaomi-robot-vacuum-5_ext.jpg",
        "image_dim": "images/xiaomi-robot-vacuum-5_dim.svg",
        "added_at": "2026-12-19",
    },
    {
        "id": "narwal-freo-z10",
        "brand": "Narwal 雲鯨",
        "model": "Freo Z10《白鯨晶》",
        "display_name": "Narwal 雲鯨 Freo Z10《白鯨晶》全能掃拖機器人",
        "category": "萬元高CP全能",
        "market_status": "台灣總代理現售",
        "price_ntd": 11111,
        "price_text": "NT$11,111（台灣官網促銷價；常態 NT$17,999）",
        "suction_pa": 15000,
        "mop_type": "8N 仿生手下壓勒洛三角拖布（無縫重疊不留痕）",
        "has_roller_mop": False,
        "edge_cleaning": "EdgeReach 仿生手外擴＋甩尾貼邊拖地",
        "has_extendable_arm": True,
        "anti_tangle": "DualFlow 雙重 0 纏繞系統（SGS 認證錐形氣旋滾刷＋動態解纏邊刷）",
        "has_anti_tangle": True,
        "hot_water_wash_c": 75,
        "hot_water_wash_text": "45–75°C 動態溫控熱水洗（依澱粉／油污自動調溫）",
        "drying_text": "40°C 靜音熱風烘乾",
        "has_hot_wash_dry": True,
        "navigation_avoidance": "LDS 雷射導航＋三向雷射結構光避障＋DirtSense 髒污感應複拖",
        "has_ai_camera": False,
        "robot_height_mm": 107.0,
        "robot_dim_mm": "350 × 350 × 107 mm",
        "dock_dim_mm": "430 × 388 × 461 mm",
        "dock_w_mm": 430,
        "dock_d_mm": 388,
        "dock_h_mm": 461,
        "mop_lift_mm": 12.0,
        "obstacle_climb_mm": 20,
        "battery_mah": 5200,
        "clean_water_l": 5.0,
        "dirty_water_l": 4.5,
        "dust_bag_l": 2.5,
        "warranty_tw": "主機 1 年保固（盛崎台灣總代理）",
        "discussion_summary": "PTT 與 Mobile01 公認「拖地最乾淨且最安靜」的代表品牌！獨創勒洛三角拖布＋8N 仿生下壓擦地，加上 5L 超大水箱與 120 天免維護壓縮集塵袋，檔期下殺萬元初頭極具殺傷力。",
        "pros": "8N 下壓三角拖布＋DirtSense 髒污複拖，拖地潔淨度與低噪音（56–59dB）口碑極佳；SGS 認證 0 纏繞滾刷；5L 超大清水箱＋120 天免倒塵壓縮集塵袋；461mm 矮圓潤基座質感佳",
        "cons": "主機高度 107mm 為十台中最高，低矮家具底部較難進入；無 AI 視訊鏡頭，地上細雜物建議先整理",
        "recommender": "系統精選",
        "official_url": "https://www.narwal-taiwan.com/products/freo-z10-narwal",
        "official_photo_url": "https://ca.narwal.com/cdn/shop/files/AX6_1a6de117-f2dd-4675-a6d1-a1c455b7a866.png?v=1780892123&width=1200",
        "image_ext": "images/narwal-freo-z10_ext.jpg",
        "image_dim": "images/narwal-freo-z10_dim.svg",
        "added_at": "2026-12-19",
    },
    {
        "id": "roborock-qrevo-l",
        "brand": "Roborock 石頭科技",
        "model": "Qrevo L",
        "display_name": "Roborock 石頭科技 Qrevo L 全能掃拖機器人",
        "category": "萬元高CP全能",
        "market_status": "台灣總代理現售",
        "price_ntd": 10999,
        "price_text": "NT$10,999（樂視達總代理官方價）",
        "suction_pa": 10000,
        "mop_type": "雙旋轉加壓拖布（200 RPM）",
        "has_roller_mop": False,
        "edge_cleaning": "標準沿牆貼邊（無伸縮機械臂）",
        "has_extendable_arm": False,
        "anti_tangle": "零纏繞弧形邊刷＋全膠防纏主刷",
        "has_anti_tangle": True,
        "hot_water_wash_c": 0,
        "hot_water_wash_text": "常溫自動洗拖布（可拆式底盤）",
        "drying_text": "45°C 熱風烘乾",
        "has_hot_wash_dry": False,
        "navigation_avoidance": "LDS 雷射導航＋Reactive Tech 結構光避障",
        "has_ai_camera": False,
        "robot_height_mm": 96.5,
        "robot_dim_mm": "350 × 353 × 96.5 mm",
        "dock_dim_mm": "340 × 487 × 519 mm",
        "dock_w_mm": 340,
        "dock_d_mm": 487,
        "dock_h_mm": 519,
        "mop_lift_mm": 10.0,
        "obstacle_climb_mm": 20,
        "battery_mah": 5200,
        "clean_water_l": 4.0,
        "dirty_water_l": 3.5,
        "dust_bag_l": 2.7,
        "warranty_tw": "主機 1 年保固（樂視達台灣總代理）",
        "discussion_summary": "mybest 與 PTT 萬元入門全能機常勝軍！不到 1.1 萬就能買到石頭招牌的穩定演算法、自動集塵、自動洗烘拖布與 4L 大水箱，適合重視耐用度與 APP 體驗的首購族。",
        "pros": "NT$10,999 即可入手石頭全能基座（自動集塵＋自動洗拖布＋45°C 熱風烘乾）；96.5mm 偏薄機身＋4L 大水箱；Roborock APP 穩定好用、支援 4 層樓地圖",
        "cons": "為常溫洗拖布（無熱水洗），也無伸縮機械臂貼邊；預算若可多加 4,000 元直上 Qrevo C Pro 升級感更明顯",
        "recommender": "系統精選",
        "official_url": "https://www.luxystargroup.com/products/qrevo-l-%E5%85%A8%E8%83%BD%E6%8E%83%E6%8B%96%E6%A9%9F%E5%99%A8%E4%BA%BA",
        "official_photo_url": "https://au.roborock.com/cdn/shop/files/Qrevo_Series_PE_Section1_mob_image1.jpg?v=17326654228281880006",
        "image_ext": "images/roborock-qrevo-l_ext.jpg",
        "image_dim": "images/roborock-qrevo-l_dim.svg",
        "added_at": "2026-12-19",
    },
    {
        "id": "ecovacs-deebot-n30-pro-omni",
        "brand": "ECOVACS 科沃斯",
        "model": "DEEBOT N30 PRO OMNI",
        "display_name": "ECOVACS 科沃斯 DEEBOT N30 PRO OMNI 全能掃拖機器人",
        "category": "萬元高CP全能",
        "market_status": "台灣官方現售",
        "price_ntd": 9999,
        "price_text": "NT$9,999（台灣通路特惠價）",
        "suction_pa": 11000,
        "mop_type": "OZMO Turbo 2.0 雙旋轉加壓拖布",
        "has_roller_mop": False,
        "edge_cleaning": "TruEdge 靈隙恆貼邊機械臂拖布（1mm 貼邊）",
        "has_extendable_arm": True,
        "anti_tangle": "ZeroTangle 2.0 靈纏防纏繞（三重 V 型梳齒滾刷）",
        "has_anti_tangle": True,
        "hot_water_wash_c": 60,
        "hot_water_wash_text": "60°C 熱水洗拖布（可拆式底板）",
        "drying_text": "40°C 熱風烘乾",
        "has_hot_wash_dry": True,
        "navigation_avoidance": "TrueMapping 2.0 雷射導航（6 分鐘百坪建圖）＋結構光避障",
        "has_ai_camera": False,
        "robot_height_mm": 104.0,
        "robot_dim_mm": "353 × 353 × 104 mm",
        "dock_dim_mm": "340 × 485 × 540 mm",
        "dock_w_mm": 340,
        "dock_d_mm": 485,
        "dock_h_mm": 540,
        "mop_lift_mm": 9.0,
        "obstacle_climb_mm": 20,
        "battery_mah": 5200,
        "clean_water_l": 3.5,
        "dirty_water_l": 3.0,
        "dust_bag_l": 2.6,
        "warranty_tw": "主機 1 年保固（科沃斯台灣公司貨）",
        "discussion_summary": "PTT 萬元以內預算「四件套最齊全」的高 CP 值經典款！不用一萬元就給齊 11,000Pa、ZeroTangle 2.0 防纏繞、TruEdge 機械臂貼邊與 60°C 熱水洗烘基座。",
        "pros": "萬元內極少數同時具備「60°C 熱水洗＋40°C 熱烘＋機械臂貼邊＋ZeroTangle 2.0 零纏繞」的全能機；基座可拆底板好清理；支援固態長效清潔條",
        "cons": "主機高度 104mm 偏高；水箱 3.5L 略小於 4L 等級機型；避障採基礎結構光，建議保持地面整潔",
        "recommender": "系統精選",
        "official_url": "https://www.ecovacs.com/tw/deebot-robotic-vacuum-cleaner/deebot-n30pro-omni-white",
        "official_photo_url": "https://site-static.ecovacs.com/upload/image/product/2024/08/21/081836_6311$DEEBOTN30PROOMNI_White_01.jpg",
        "image_ext": "images/ecovacs-deebot-n30-pro-omni_ext.jpg",
        "image_dim": "images/ecovacs-deebot-n30-pro-omni_dim.svg",
        "added_at": "2026-12-19",
    },
    {
        "id": "tapo-rv30-max-plus",
        "brand": "TP-Link Tapo",
        "model": "RV30 Max Plus",
        "display_name": "TP-Link Tapo RV30 Max Plus 自動集塵掃拖機器人",
        "category": "入門自動集塵",
        "market_status": "台灣官網現售",
        "price_ntd": 8999,
        "price_text": "NT$8,999（台灣官方通路價）",
        "suction_pa": 5300,
        "mop_type": "靜態電控水箱拖布（非旋轉拖布、無洗布基座）",
        "has_roller_mop": False,
        "edge_cleaning": "標準單邊刷沿邊（無伸縮機械臂）",
        "has_extendable_arm": False,
        "anti_tangle": "標準膠毛主刷（需定期清理毛髮）",
        "has_anti_tangle": False,
        "hot_water_wash_c": 0,
        "hot_water_wash_text": "無自動洗拖布（純自動集塵座）",
        "drying_text": "無（需手動拆洗晾乾拖布）",
        "has_hot_wash_dry": False,
        "navigation_avoidance": "LiDAR＋IMU 雙雷達導航（夜間精準建圖、4 層地圖）",
        "has_ai_camera": False,
        "robot_height_mm": 100.0,
        "robot_dim_mm": "330 × 330 × 100 mm",
        "dock_dim_mm": "228 × 164 × 330 mm",
        "dock_w_mm": 228,
        "dock_d_mm": 164,
        "dock_h_mm": 330,
        "mop_lift_mm": 0.0,
        "obstacle_climb_mm": 20,
        "battery_mah": 2600,
        "clean_water_l": 0.0,
        "dirty_water_l": 0.0,
        "dust_bag_l": 3.0,
        "warranty_tw": "主機 1 年保固（TP-Link 台灣公司貨）",
        "discussion_summary": "PTT 與 Dcard 小資族、租屋族與「只想純掃地＋自動集塵」族群最常點名的高 CP 值神機！機身直徑僅 330mm、集塵座僅 228×164×330mm 極不佔空間，3L 塵袋可撐 2 個月。",
        "pros": "萬元內入手 LiDAR＋IMU 雙導航與 3L 自動集塵座（60 天免倒垃圾）；機身小巧（Φ330mm）且集塵座體積不到全能基座 1/3，超適合小坪數套房；Tapo APP 介面直覺易上手",
        "cons": "僅支援基礎靜態濕拖，無自動洗烘拖布與抬升功能；2,600mAh 電池較適合 20 坪內小宅；無主動防纏繞設計",
        "recommender": "系統精選",
        "official_url": "https://www.tp-link.com/tw/smart-home/robot-vacuum/tapo-rv30-max-plus/",
        "official_photo_url": "https://static.tp-link.com/upload/image-line/Tapo_RV30_Max_Plus_EU_1.0_overview_01_normal_20250122082024f.jpg",
        "image_ext": "images/tapo-rv30-max-plus_ext.jpg",
        "image_dim": "images/tapo-rv30-max-plus_dim.svg",
        "added_at": "2026-12-19",
    },
    {
        "id": "lg-cordzero-r5t",
        "brand": "LG 樂金",
        "model": "CordZero R5T (R5-ULTIMATE1)",
        "display_name": "LG 樂金 CordZero R5T 自動除塵濕拖機器人",
        "category": "非中系品牌精選",
        "market_status": "台灣原廠現售",
        "price_ntd": 13112,
        "price_text": "NT$13,112（通路特惠約 NT$12,600–$13,996；原價 NT$16,900）",
        "suction_pa": 2700,
        "mop_type": "電控 280ml 水箱靜態濕拖（乾吸濕拖一次完成、無自動洗布座）",
        "has_roller_mop": False,
        "edge_cleaning": "標準單邊刷沿牆（無伸縮機械臂）",
        "has_extendable_arm": False,
        "anti_tangle": "標準滾刷設計（需定期清理長髮）",
        "has_anti_tangle": False,
        "hot_water_wash_c": 0,
        "hot_water_wash_text": "無自動洗拖布（窄身 UVC 殺菌自動除塵座）",
        "drying_text": "無（需手動拆洗晾乾拖布；除塵座具 UVC 紫外線抑菌）",
        "has_hot_wash_dry": False,
        "navigation_avoidance": "360° LiDAR 雷射導航（無攝影機，顧及居家隱私）",
        "has_ai_camera": False,
        "robot_height_mm": 94.5,
        "robot_dim_mm": "342 × 342 × 94.5 mm",
        "dock_dim_mm": "220 × 223 × 480 mm",
        "dock_w_mm": 220,
        "dock_d_mm": 223,
        "dock_h_mm": 480,
        "mop_lift_mm": 0.0,
        "obstacle_climb_mm": 20,
        "battery_mah": 3200,
        "clean_water_l": 0.0,
        "dirty_water_l": 0.0,
        "dust_bag_l": 2.0,
        "warranty_tw": "全機 1 年原廠保固（台灣 LG 原廠直營維修體系）",
        "discussion_summary": "PTT 與 Mobile01 明確偏好「非中系品牌」與「LG ThinQ 智慧家電生態系」族群的熱門選擇！主打 94.5mm 超薄機身、UVC 紫外線殺菌自動除塵座，且在 2025 韓國消費者院（KCA）資安評測中表現名列前段班。",
        "pros": "韓國 LG 品牌＋台灣原廠直營售後維修據點完善；2025 韓國 KCA 資安評測安全表現優異且本機無攝影機；94.5mm 超薄機身＋220mm 極窄 UVC 殺菌除塵座好擺放；可整合 LG ThinQ APP",
        "cons": "2,700Pa 吸力與靜態濕拖規格較偏向基礎日常清潔，無自動洗烘拖布與機械臂貼邊；產地仍為中國代工（非韓國製造）",
        "recommender": "使用者指定",
        "official_url": "https://www.lg.com/tw/vacuum-cleaners/robot-vacuums/r5ultimate1/",
        "official_photo_url": "https://www.afastor.com/uploads/images/product/lg/appliances/R5-ULTIMATE/R5-ULTIMATE-1.jpg",
        "image_ext": "images/lg-cordzero-r5t_ext.jpg",
        "image_dim": "images/lg-cordzero-r5t_dim.svg",
        "added_at": "2026-12-19",
    },
    {
        "id": "hobot-legee-d8",
        "brand": "HOBOT 玻妞",
        "model": "LEGEE-D8 雷姬",
        "display_name": "HOBOT 玻妞 LEGEE-D8 雷姬環保壓縮掃拖機器人",
        "category": "非中系品牌精選",
        "market_status": "台灣製造公司貨現售",
        "price_ntd": 14800,
        "price_text": "NT$14,800（單機參考價；可另選配 LuLu 洗布座）",
        "suction_pa": 5000,
        "mop_type": "每分鐘 1,300 次往復仿人手擦地（800g 下壓＋四噴頭直噴）",
        "has_roller_mop": False,
        "edge_cleaning": "D 型機身貼合直角牆邊（加長 20mm 邊刷）",
        "has_extendable_arm": False,
        "anti_tangle": "前置獨立毛髮吸口（先吸後掃，主打 82% 毛髮不經滾刷零纏繞）",
        "has_anti_tangle": True,
        "hot_water_wash_c": 0,
        "hot_water_wash_text": "單機無洗布座（可加購 LuLu 洗布座享自動洗烘）",
        "drying_text": "單機需手洗晾乾（選配 LuLu 支援 40°C 暖風烘乾）",
        "has_hot_wash_dry": False,
        "navigation_avoidance": "LEGEE SLAM 360° LiDAR＋紅外線 FDS 感測（無攝影機）",
        "has_ai_camera": False,
        "robot_height_mm": 97.5,
        "robot_dim_mm": "343 × 344 × 97.5 mm",
        "dock_dim_mm": "180 × 150 × 100 mm",
        "dock_w_mm": 180,
        "dock_d_mm": 150,
        "dock_h_mm": 100,
        "mop_lift_mm": 7.0,
        "obstacle_climb_mm": 20,
        "battery_mah": 4900,
        "clean_water_l": 0.32,
        "dirty_water_l": 0.0,
        "dust_bag_l": 0.5,
        "warranty_tw": "主機 1 年保固（台灣原廠研發製造／嘉儀企業總代理）",
        "discussion_summary": "Mobile01 與 PTT 唯一常駐討論的「正港台灣設計＋台灣製造（MIT）」掃拖機器人！獨家 ECO 5 倍壓縮集塵盒免買集塵袋、前置吸口減少長髮纏繞，加上無攝影機設計與在地維修速度，深受長輩與重視資安家庭喜愛。",
        "pros": "台灣研發製造（MIT）＋嘉儀企業總代理，資安疑慮最低且無鏡頭；ECO 5 倍壓縮集塵盒環保免買塵袋；1,300 次/分往復擦地＋D 型機身貼邊＋履帶輪防打滑；97.5mm 高度好鑽家具底",
        "cons": "單機不含自動洗布座（若加購 LuLu 洗布座總價會破 2 萬）；無 AI 鏡頭避障，地上電線與小物需先整理；吸力 5,000Pa 數據較保守",
        "recommender": "使用者指定",
        "official_url": "https://www.hobot.com.tw/product/legee-d8",
        "official_photo_url": "https://zabilo.com/31564-large_default/hobot-robotic-floor-cleaner-model-legee-d8.jpg",
        "image_ext": "images/hobot-legee-d8_ext.jpg",
        "image_dim": "images/hobot-legee-d8_dim.svg",
        "added_at": "2026-12-19",
    },
]


def make_dim_svg(item: dict) -> str:
    """Generate a proportional technical blueprint SVG showing robot height vs 100mm sofa clearance and base station WxDxH."""
    brand = item["brand"]
    model = item["model"]
    r_h = float(item.get("robot_height_mm") or 100)
    d_w = int(item.get("dock_w_mm") or 340)
    d_d = int(item.get("dock_d_mm") or 460)
    d_h = int(item.get("dock_h_mm") or 520)
    suction = int(item.get("suction_pa") or 0)
    hot_c = int(item.get("hot_water_wash_c") or 0)
    clean_l = float(item.get("clean_water_l") or 0)
    bag_l = float(item.get("dust_bag_l") or 0)

    # Left panel: Robot side elevation vs 100mm sofa clearance line (scale: 1.5px per mm -> 100mm = 150px? No, 1.1px/mm)
    scale_r = 1.15
    floor_y = 290
    sofa_y = floor_y - 100 * scale_r  # 100mm standard sofa clearance
    robot_px_h = r_h * scale_r
    robot_px_w = 240
    robot_x = 75
    robot_y = floor_y - robot_px_h
    can_fit_100 = r_h < 100
    clearance_color = "#1f6f54" if can_fit_100 else "#b45309"
    clearance_label = f"可鑽入 100mm 沙發底（剩餘 {100 - r_h:.1f}mm）" if can_fit_100 else f"機高 {r_h:g}mm（超過 100mm 參考線）"

    # Right panel: Base station elevation (scale: 0.34px per mm)
    scale_d = 0.35
    dw_px = max(72, min(175, d_w * scale_d))
    dh_px = max(95, min(215, d_h * scale_d))
    dock_x = 520 - dw_px / 2
    dock_y = floor_y - dh_px

    hot_badge = f"{hot_c}°C 熱水洗" if hot_c > 0 else "無熱水洗"
    water_badge = f"清水 {clean_l:g}L / 塵袋 {bag_l:g}L" if clean_l > 0 else f"純集塵座 {bag_l:g}L"

    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 420" width="720" height="420">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f7f5ef"/>
      <stop offset="100%" stop-color="#ece8dd"/>
    </linearGradient>
    <linearGradient id="bodyGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#dfe5e2"/>
    </linearGradient>
    <linearGradient id="dockGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#e3e8e5"/>
    </linearGradient>
  </defs>
  <rect width="720" height="420" rx="16" fill="url(#bg)"/>
  <g stroke="#d8d4c8" stroke-width="0.6" opacity="0.6">
    <line x1="28" y1="68" x2="692" y2="68"/>
    <line x1="360" y1="78" x2="360" y2="332" stroke-dasharray="4 4"/>
  </g>

  <!-- Header -->
  <text x="30" y="34" font-family="Noto Sans TC, sans-serif" font-size="17" font-weight="700" fill="#1e2d27">{brand} {model}</text>
  <text x="30" y="54" font-family="JetBrains Mono, monospace" font-size="12" fill="#52665e">機身與基座等比例尺碼藍圖（單位：mm）</text>
  <rect x="520" y="18" width="170" height="34" rx="17" fill="#244236"/>
  <text x="605" y="40" text-anchor="middle" font-family="JetBrains Mono, sans-serif" font-size="13" font-weight="600" fill="#f6f3ec">{suction:,} Pa</text>

  <!-- Left Panel: Robot Height vs 100mm Sofa Clearance -->
  <text x="195" y="92" text-anchor="middle" font-family="Noto Sans TC, sans-serif" font-size="13" font-weight="700" fill="#244236">主機側視高度 vs 100mm 沙發參考線</text>
  <!-- Floor line -->
  <line x1="40" y1="{floor_y}" x2="345" y2="{floor_y}" stroke="#244236" stroke-width="2"/>
  <!-- 100mm Sofa reference line -->
  <line x1="40" y1="{sofa_y:.1f}" x2="345" y2="{sofa_y:.1f}" stroke="{clearance_color}" stroke-width="1.5" stroke-dasharray="6 4"/>
  <text x="44" y="{sofa_y - 6:.1f}" font-family="Noto Sans TC, sans-serif" font-size="11" font-weight="600" fill="{clearance_color}">100mm 常見沙發離地線</text>

  <!-- Robot side silhouette -->
  <rect x="{robot_x}" y="{robot_y + 18:.1f}" width="{robot_px_w}" height="{max(28, robot_px_h - 18):.1f}" rx="12" fill="url(#bodyGrad)" stroke="#244236" stroke-width="2"/>
  <!-- LiDAR turret (retracted if <= 90mm) -->
  <rect x="{robot_x + 86}" y="{robot_y:.1f}" width="68" height="20" rx="6" fill="#244236" opacity="0.9"/>
  <rect x="{robot_x + 20}" y="{robot_y + 34:.1f}" width="44" height="12" rx="4" fill="#244236" opacity="0.18"/>
  <!-- Height dimension callout -->
  <line x1="{robot_x + robot_px_w + 14}" y1="{robot_y:.1f}" x2="{robot_x + robot_px_w + 14}" y2="{floor_y}" stroke="#244236" stroke-width="1.5"/>
  <line x1="{robot_x + robot_px_w + 8}" y1="{robot_y:.1f}" x2="{robot_x + robot_px_w + 20}" y2="{robot_y:.1f}" stroke="#244236" stroke-width="1.5"/>
  <line x1="{robot_x + robot_px_w + 8}" y1="{floor_y}" x2="{robot_x + robot_px_w + 20}" y2="{floor_y}" stroke="#244236" stroke-width="1.5"/>
  <text x="{robot_x + robot_px_w + 22}" y="{(robot_y + floor_y)/2 + 4:.1f}" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700" fill="#244236">{r_h:g}</text>
  <text x="195" y="{floor_y + 22}" text-anchor="middle" font-family="Noto Sans TC, sans-serif" font-size="11.5" font-weight="600" fill="{clearance_color}">{clearance_label}</text>
  <text x="195" y="{floor_y + 40}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11" fill="#52665e">主機：{item['robot_dim_mm']}</text>

  <!-- Right Panel: Base Station Elevation -->
  <text x="540" y="92" text-anchor="middle" font-family="Noto Sans TC, sans-serif" font-size="13" font-weight="700" fill="#244236">全能基座尺寸比例（寬 × 深 × 高）</text>
  <line x1="385" y1="{floor_y}" x2="690" y2="{floor_y}" stroke="#244236" stroke-width="2"/>
  <rect x="{dock_x:.1f}" y="{dock_y:.1f}" width="{dw_px:.1f}" height="{dh_px:.1f}" rx="10" fill="url(#dockGrad)" stroke="#244236" stroke-width="2"/>
  <!-- Dock bay opening -->
  <rect x="{dock_x + dw_px*0.16:.1f}" y="{floor_y - dh_px*0.28:.1f}" width="{dw_px*0.68:.1f}" height="{dh_px*0.28:.1f}" rx="4" fill="#244236" opacity="0.16"/>
  <!-- Dock height callout -->
  <line x1="{dock_x + dw_px + 14:.1f}" y1="{dock_y:.1f}" x2="{dock_x + dw_px + 14:.1f}" y2="{floor_y}" stroke="#244236" stroke-width="1.5"/>
  <line x1="{dock_x + dw_px + 8:.1f}" y1="{dock_y:.1f}" x2="{dock_x + dw_px + 20:.1f}" y2="{dock_y:.1f}" stroke="#244236" stroke-width="1.5"/>
  <line x1="{dock_x + dw_px + 8:.1f}" y1="{floor_y}" x2="{dock_x + dw_px + 20:.1f}" y2="{floor_y}" stroke="#244236" stroke-width="1.5"/>
  <text x="{dock_x + dw_px + 24:.1f}" y="{(dock_y + floor_y)/2 + 4:.1f}" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700" fill="#244236">高 {d_h}</text>
  <text x="540" y="{floor_y + 22}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="600" fill="#244236">寬 {d_w} × 深 {d_d} × 高 {d_h} mm</text>
  <text x="540" y="{floor_y + 40}" text-anchor="middle" font-family="Noto Sans TC, sans-serif" font-size="11" fill="#52665e">建議上方預留 250mm 方便提水箱</text>

  <!-- Footer Summary Bar -->
  <rect x="28" y="354" width="664" height="46" rx="10" fill="#ffffff" stroke="#d8d4c8" stroke-width="1"/>
  <text x="48" y="382" font-family="Noto Sans TC, sans-serif" font-size="12.5" font-weight="600" fill="#244236">💰 {item['price_text'].split('（')[0]}   |   🔥 {hot_badge}   |   💧 {water_badge}   |   🔋 {item['battery_mah']} mAh</text>
</svg>
'''


def build_all():
    RESEARCH_DIR.mkdir(parents=True, exist_ok=True)
    SITE_DATA_DIR.mkdir(parents=True, exist_ok=True)
    SITE_IMG_DIR.mkdir(parents=True, exist_ok=True)

    for item in INITIAL_VACUUMS:
        # Write research/<id>.json
        r_path = RESEARCH_DIR / f"{item['id']}.json"
        r_path.write_text(json.dumps(item, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        # Write proportional SVG blueprint
        svg_path = SITE_IMG_DIR / f"{item['id']}_dim.svg"
        svg_path.write_text(make_dim_svg(item), encoding="utf-8")

    payload = {
        "generated_at": datetime.now(TW_TZ).strftime("%Y-%m-%d %H:%M:%S +08:00"),
        "project_name": "掃地機器人候選清單（2 萬以下）",
        "budget_cap_ntd": 20000,
        "count": len(INITIAL_VACUUMS),
        "vacuums": INITIAL_VACUUMS,
    }
    json_str = json.dumps(payload, ensure_ascii=False, indent=2)
    (SITE_DATA_DIR / "vacuums.json").write_text(json_str + "\n", encoding="utf-8")
    (SITE_DATA_DIR / "vacuums.js").write_text(f"window.VACUUM_DATA = {json_str};\n", encoding="utf-8")
    print(f"Generated {len(INITIAL_VACUUMS)} research JSONs, SVGs, vacuums.json, and vacuums.js")


if __name__ == "__main__":
    build_all()
