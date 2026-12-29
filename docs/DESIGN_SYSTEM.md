# 視覺風格與文案規範（DESIGN SYSTEM）

本文件定義網站的視覺調性、色彩 Token、排版原則與對外文案語氣，確保未來新增頁面（如「找雪場」、「找教練」）時維持一致的清爽體驗。

---

## 1. 設計調性

- **關鍵字**：日系清爽、輕量工具感、高對比易讀、行動裝置優先。
- **視覺原則**：
  - 採用淺灰白畫布（`#f8fafc`）搭配純白卡片（`#ffffff`）與 `1px` 細框線（`#e2e8f0`）。
  - **避免厚重黑框與大面積深色色塊**（Header 與 Footer 皆為淺底細邊線），把視覺焦點留給資料本身與狀態標籤。
  - 留白充足，每個區塊只放對決策有幫助的資訊，不塞裝飾性圖片或無意義文案。

---

## 2. 色彩系統（對應 `src/styles/global.css`）

| 用途 | CSS 變數 | 色碼 | 說明 |
| --- | --- | --- | --- |
| 頁面底色 | `--bg-page` | `#f8fafc` | 淺雪灰底 |
| 卡片／表面 | `--bg-surface` | `#ffffff` | 純白卡片、Header、Footer |
| 次要底色 | `--bg-subtle` | `#f1f5f9` | 表頭、一般標籤背景 |
| 細框線 | `--border-light` | `#e2e8f0` | 卡片與區塊分隔線 |
| 輸入框線 | `--border-default` | `#cbd5e1` | Select / Input / 次要按鈕邊框 |
| 主文字 | `--text-primary` | `#0f172a` | 標題、重要數值（高對比） |
| 次要文字 | `--text-secondary` | `#334155` | 內文、說明 |
| 輔助文字 | `--text-muted` | `#64748b` | 地區前綴、計數、表單提示 |
| 主強調色 | `--accent` | `#0369a1` | 連結、主要按鈕、啟用狀態 |
| 已核對（綠） | `--green-bg` / `--green-text` | `#f0fdf4` / `#166534` | `status: "verified"` |
| AI 草稿（藍） | `--accent-soft` / `--accent` | `#f0f9ff` / `#0369a1` | `status: "ai_draft"` |
| 待核對（橘） | `--amber-bg` / `--amber-text` | `#fffbeb` / `#92400e` | `status: "placeholder"`、空值晶片 |
| 高風險提醒（紅） | `--red-bg` / `--red-text` | `#fef2f2` / `#991b1b` | `gotchas.severity: "high"` |

---

## 3. 版面與響應式原則

- **內容最大寬度**：`980px`（置中，手機兩側 padding `1rem`，桌面 `1.5rem`）。
- **斷點**：
  - 手機（預設）：單欄堆疊。
  - 平板／桌面（`>= 640px`～`720px`）：篩選列 3 欄、雪場卡片與優惠卡片 2 欄。
- **比較表不跑版**：
  - `BusComparisonTable.astro` 外層固定包 `.table-scroll`（`overflow-x: auto`），表格設 `min-width: 720px`，手機版顯示「← 左右滑動查看完整表格 →」提示。
  - 表格儲存格採 `vertical-align: top`，避免多行備註造成文字上下漂移。
- **首頁卡片資訊密度**（`ResortCard.astro`）：
  1. 頂部列：地區 ＋ 審核狀態與最後確認日期
  2. 雪場名稱（連結至內頁）
  3. 分類與出發地標籤
  4. 精簡 2 行重點摘要（主要交通 ＋ 第一則高風險提醒）
  5. 底部列：收錄筆數 ＋「查看詳情 →」

---

## 4. 對外文案與語氣規範

本網站面向一般滑雪旅客，所有顯示在畫面上的文案必須遵守：

- **正式、中性、簡潔實用**：直接說明事實與操作方式，不寫誇張行銷語氣。
- **避免過於口語或內部黑話**：
  - ❌ 不使用：「鬼細節」、「踩雷神器」、「必看攻略」等內部或網路口語。
  - ✅ 改用：「接駁注意事項」、「重點提醒」、「預約規則」、「官方來源」。
- **對未知資訊誠實標示**：未確認價格、時間、平台一律顯示「待核對」，絕不寫模糊推測詞（如「約 1 萬上下」除非有明確官方來源）。

---

## 5. 文案與樣式修改對應表

需要調整字詞或樣式時，優先查找以下位置：

- **全域配色與基礎按鈕／標籤**：`src/styles/global.css`
- **導覽列模組名稱**：`src/components/SiteHeader.astro`
- **頁尾免責聲明**：`src/components/SiteFooter.astro`
- **分類、出發地、狀態中文對照表**：`src/lib/resorts.ts`
- **首頁標題與篩選列**：`src/pages/index.astro`
- **首頁卡片排版**：`src/components/ResortCard.astro`
- **雪場內頁區塊標題**：`src/pages/resorts/[slug].astro`
- **比較表欄位**：`src/components/BusComparisonTable.astro`
- **注意事項卡片**：`src/components/ShuttleTrapCard.astro`
- **許願表單／通知表單**：`src/components/ResortRequestForm.astro`、`src/components/NotifyForm.astro`
