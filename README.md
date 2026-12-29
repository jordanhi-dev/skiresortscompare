# 日本無車滑雪：巴士套票比價／接駁鬼細節索引站（MVP 第一輪）

純靜態網站骨架（Astro + TypeScript），不依賴後端資料庫，已部署至 Cloudflare Pages：https://skiresortscompare.pages.dev/

## 專案規格與設計文件

開發、擴充新模組或交由 AI 協作前，請先閱讀：

- [docs/SPEC.md](docs/SPEC.md)：產品定位、技術硬邊界、資料真實性鐵律（`verified` / `ai_draft` / `placeholder`）、PR 合規與部署流程。
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)：視覺風格、色彩 Token、響應式原則、對外文案語氣規範與檔案對應表。
- [docs/RESORT_AI_GUIDE.md](docs/RESORT_AI_GUIDE.md)：新增與補齊雪場資料的 AI 作業通則（4 大類必檢清單、預約／時刻表分離與深層連結鐵律）。
- [docs/QA_CHECKLIST.md](docs/QA_CHECKLIST.md)：上線前自動化與人工／瀏覽器 QA 驗證流程（`npm run qa`、`npm run qa:links`）。
- [docs/HANDOFF.md](docs/HANDOFF.md)：專案目前進度、常用指令與下一步待辦清單（換裝置或開新對話時優先閱讀）。

## 資料原則

- 所有資料只讀取 `src/data/resorts/*.json`（Schema 定義於 `src/data/resorts/schema.json`）。
- 未經人工核對的範例資料一律標記 `"status": "placeholder"` 且 `"last_verified": null`，介面會醒目顯示「待核對」。
- 外部連結皆支援 `is_pr: boolean`；當 `is_pr` 為 `true` 時，會自動顯示 `[PR]` 標記並加上 `rel="sponsored noopener noreferrer"`。
- Schema 的所有人類可讀文字欄位皆採 `{ "zh-TW": "...", "ja": "..." }` 結構，預留未來擴充日文介面空間。

## 本地開發與建置

```bash
npm install
npm run dev
npm run build
```

## 部署至 Cloudflare Pages

1. 連結此 Git repository 至 Cloudflare Pages。
2. Build command：`npm run build`
3. Build output directory：`dist`
4. Node.js 版本：建議 `20` 或以上。

## 線上視覺化審核後台（Pages CMS）

本專案根目錄已內建 `.pages.yml`，無需後端與資料庫即可從任何裝置審核與編輯雪場資料：

1. 將此專案推上您的 GitHub repository（可設為 Private）。
2. 前往 [app.pagescms.org](https://app.pagescms.org/) 以 GitHub 帳號登入並選取此 repository。
3. 在「雪場交通索引」直接編輯表單、將 `審核狀態` 改為 `verified` 並選擇 `最後人工確認日期`，按 Save 即自動 commit 並觸發 Cloudflare Pages 重新部署。
