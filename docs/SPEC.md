# 專案規格書（SPEC）— 日本滑雪無車索引站

本文件作為專案的單一真相來源（Single Source of Truth），供未來維護者與 AI 協作時遵守，避免偏離定位或破壞既定規則。

---

## 1. 產品定位與模組擴充藍圖

- **核心目標**：提供繁體中文旅客清晰、可信的「日本無車滑雪」交通資訊（巴士套票比價、車站接駁規則、乘車注意事項與優惠票組合）。
- **品牌名稱**：日本滑雪自由行攻略（對外文案使用「不自駕／搭車／自由行」，避免生硬的「無車」）。
- **第一階段收錄邊界（先侷限範圍，避免無限膨脹）**：
  - ✅ **收錄**：「怎麼搭車到雪場＋雪票怎麼買最省」——包含 **直達滑雪巴士**、**車站／IC 往返接駁巴士**（無論日歸或自訂住宿旅客皆適用）、以及 **單買雪票／優惠券比價**。
  - ❌ **第一階段不收錄**：**巴士＋飯店打包住宿團（宿泊パック）比價**（因房型、人數、連泊變因過多，會讓比較表失控；住宿旅客可直接用本站的「純交通接駁＋單買雪票」自行搭配）。
- **頂部模組架構**（已實作於 `src/components/SiteHeader.astro`）：
  - **雪場交通**（路徑 `/` 與 `/resorts/[slug]`：以雪場與日本地圖為主體查交通方案、詳細時程、注意事項與雪票優惠）
  - **城市出發**（路徑 `/cities/`：以**住宿／新幹線出發城市**反查，如廣島、郡山站、飯山站各自搭車可去哪些雪場與一日總花費）
  - **找教練**（未來擴充，目前顯示 `Soon`）
- **語系策略**：MVP 介面只顯示繁體中文（`zh-TW`），但 JSON Schema 的 `name`、`region` 欄位已預留 `ja`（日文）結構以便未來多語擴充。

---

## 2. 技術棧與硬邊界

- **框架**：Astro 5 + TypeScript（`output: 'static'`，純靜態 HTML 產出）。
- **部署**：Cloudflare Pages（Build command: `npm run build`、Output directory: `dist`）。
- **嚴格不做的事（MVP 硬邊界）**：
  1. **不建後端資料庫**，所有內容只讀 `src/data/resorts/*.json`。
  2. **不寫會員系統、不接金流、不寫站內爬蟲**。
  3. **不加複雜前端狀態管理**，互動功能（篩選、表單佔位）僅使用極簡原生 `<script>`。
  4. **不自建登入型線上後台**，改以根目錄 `.pages.yml` 搭配 Git-backed CMS（Pages CMS）完成跨裝置審核與編輯。

---

## 3. 資料真實性鐵律（AI 協作必讀）

1. **嚴禁編造任何價格、發車時間、優惠金額或「已確認日期」**。
2. 所有雪場 JSON 必須遵守 `src/data/resorts/schema.json`，`status` 僅允許以下 3 種狀態：
   - `"verified"`：經人工核對官方資訊，須填寫 `last_verified`（`YYYY-MM-DD`）。
   - `"ai_draft"`：由 AI 依公開網頁初步整理，尚未經人工核對；`last_verified` 必須為 `null`，價格不確定時維持 `null`。
   - `"placeholder"`：純結構範例；`last_verified` 必須為 `null`。
3. 卡片頂部與內頁頂部皆必須醒目顯示 `status` 標籤與 `last_verified`（空值顯示「待核對」）。
4. 當 `status` 為 `placeholder` 或 `ai_draft` 時，內頁必須顯示對應的未核對提示條，絕不可偽裝成已確認資訊。

---

## 4. 聯盟行銷（PR）與合規要求

1. 所有外部連結元件（`src/components/ExternalLink.astro`）皆支援 `isPr`（對應 JSON 的 `is_pr: boolean`）。
2. 當 `is_pr === true` 時，必須自動：
   - 在按鈕旁顯示高對比 `[PR]` 標記。
   - 在 `<a>` 加上 `rel="sponsored noopener noreferrer"` 與 `target="_blank"`。
3. 全站頁尾（`src/components/SiteFooter.astro`）固定顯示免責聲明：
   > 本站包含部分聯盟行銷（PR）連結，實際價格、席次與班次以各官方網站公告為準。

---

## 5. 輕量表單收單與驗證迴圈（Cloudflare Pages Functions + D1）

- **首頁許願表單**（`src/components/ResortRequestForm.astro` → `POST /api/request-resort`）：收集「雪場名稱＋Email」寫入 D1 `resort_requests` 表，送出不跳轉、自動防重複與蜜罐防機器人。
- **內頁通知表單**（`src/components/NotifyForm.astro` → `POST /api/subscribe`）：收集「Email＋隱藏欄位 `resort_slug`」寫入 D1 `subscriptions` 表，供後續優惠／班次更新時發信通知（預留 `unsubscribed_at` 供一鍵退訂）。
- **靜態架構不變**：Astro 維持 `output: 'static'`，僅由 Cloudflare Pages 自動部署根目錄 `functions/api/*.ts` 並綁定 D1（變數名稱 `DB`，建表腳本位於 `migrations/0001_init.sql`）。

---

## 6. 審核、巡邏與部署工作流

1. **日常審核（第一輪）**：透過 GitHub + [Pages CMS](https://app.pagescms.org/)（設定檔 `.pages.yml`）在任何裝置編輯 `src/data/resorts/*.json`，確認無誤後改為 `status: "verified"` 並填入 `last_verified`，存檔即自動 commit 並觸發 Cloudflare Pages 重新部署。
2. **自動巡邏（第二輪預留）**：放置於 `scripts/` 目錄（目前僅保留 `scripts/README.md`），原則為針對 `patrol_urls` 比對結構化 diff，**有實質異動才呼叫 LLM 產出摘要並開 GitHub PR**，不直接覆蓋正式資料。

---

## 7. 開發與避坑備忘

- **CSS `[hidden]` 規則**：`src/styles/global.css` 必須保留 `[hidden] { display: none !important; }`，避免元件上的 `display: flex` 覆蓋原生 `hidden` 屬性導致篩選無效。
- **靜態載入排除 Schema**：`src/lib/resorts.ts` 使用 `import.meta.glob(['../data/resorts/*.json', '!../data/resorts/schema.json'])`，`.pages.yml` 亦設有 `exclude: [schema.json]`。
- **型別檢查**：修改資料結構或元件後，務必執行 `npm run check` 與 `npm run build` 驗證所有動態路由 `/resorts/[slug]` 產出正常。
