# 專案交接與開發進度（HANDOFF）

本文件專供新對話或不同裝置上的開發者／AI 快速接手專案進度。**不包含任何金鑰、密碼、個人隱私或敏感資訊**，可安全隨程式碼庫提交至 Git。

---

## 1. 接手前必讀文件（依序閱讀）

1. `docs/SPEC.md` — 產品定位、第一階段收錄邊界（聚焦直達巴士＋車站接駁＋雪票比價，不含過夜住宿套裝）、技術硬邊界與 PR 合規規範。
2. `docs/DESIGN_SYSTEM.md` — 視覺風格、色彩 Token、首頁地區膠囊＋精簡日本地圖、內頁雙欄 App 版型（禁用一頁式大 Hero）、文案語氣規範（禁用「鬼細節」「MVP」「佔位」等內部／demo 字眼）。
3. `docs/RESORT_AI_GUIDE.md` — 新增或補齊雪場的 4 大類必檢清單、9 大雪票優惠必查平台、兩段時刻表交叉配對 SOP、卡片精簡與 `\n`／`；` 排版約定、深層直連鐵律。
4. `docs/QA_CHECKLIST.md` — 推送前必跑的自動化與人工 QA 流程。

---

## 2. 目前完成狀態（截至 2026-12-30）

- **正式線上網址**：https://skiresortscompare.pages.dev/ （Cloudflare Pages，已綁定 GitHub `jordanhi-dev/skiresortscompare` `main` 分支自動部署）
- **網站骨架**：Astro 5 + TypeScript 純靜態輸出（`output: 'static'`），零後端、零資料庫、極簡依賴（僅 `astro`）。
- **已完成頁面與互動**：
  - **雪場交通首頁（`/`）**：緊湊雪景漸層導引條、地區篩選膠囊（`全部`／`廣島・島根`／`福島`／`長野`）＋**「列表｜日本地圖」**雙模式切換；地圖模式左側為精簡常駐互動 SVG 日本地圖（`JapanSkiMap.astro`），右側直接共用同一組 `<ResortCard />`（與地圖點位雙向聯動）。
  - **城市出發頁（`/cities/`）**：已正式啟用頂部導覽分頁，支援以住宿／新幹線大站（**廣島出發**、**郡山站出發**、**飯山站出發**）反查可去雪場、一日參考總花費與各搭車方案。
  - **雪場內頁（`/resorts/[slug]/`）**：
    - 左主區：頁籤切換（總覽／交通比較／共通提醒／雪票優惠）。交通卡片採兩層設計——主卡片放 **特點徽章（`badge`）**、一句話路線、精簡重點與「官網訂購」／多段時刻表按鈕（`timetables`）；詳細去回班次（`schedule_summary`）與該方案專屬注意事項（`scope_label` ↔ `applies_to`）收進卡片底部可展開／一鍵收合的 **「詳細時程與注意事項」**。
    - 共用排版元件（`src/lib/format.ts` + `FormattedList.astro`）：交通備註、注意事項、雪票優惠與右側花費拆解皆自動依 `；` 拆條列、`\n` 換行（不需 `<br>`），並自動加粗高亮短標籤、時間與金額。
    - 右固定側欄：**一日總花費參考卡（`budget_summary`＋官方交通頁）**、**雪場推薦（優先列同區雪場，再列其他地區）**、**精簡通知訂閱卡**。
- **線上審核後台**：根目錄 `.pages.yml` 已同步所有新欄位（`budget_summary`、`badge`、`scope_label`、`schedule_summary`、`timetables`、`applies_to`），可透過 Pages CMS（`https://app.pagescms.org/`）跨裝置編輯與轉 `verified`。
- **研究與 QA 工具**：
  - `scripts/fetch-urls.mjs`（`npm run fetch:inspect`）：固定指令批次讀取官方時刻表、票價頁與優惠頁，減少多雪場探索時的重複確認。
  - `scripts/qa-check.mjs`（`npm run qa` / `npm run qa:links`）：靜態與線上實測所有 URL HTTP 200，目前 **9 個雪場、60 條外部連結全數通過，0 errors、0 warnings**。

### 目前收錄的 9 個雪場資料（全數設為 `ai_draft` 待站長人工核對）

| Slug | 雪場 | 地區 | 出發城市樞紐 | 狀態 |
| --- | --- | --- | --- | --- |
| `osorakan` | 恐羅漢滑雪場 | 廣島・安藝太田町 | 廣島 | `ai_draft` |
| `megahira` | 女鹿平溫泉めがひら | 廣島・廿日市市 | 廣島 | `ai_draft` |
| `mizuho-highland` | 瑞穗高原滑雪場 | 島根・邑南町 | 廣島 | `ai_draft` |
| `utopia-saioto` | 烏托邦賽歐托 | 廣島・北廣島町 | 廣島 | `ai_draft` |
| `nekoma-mountain` | 星野 貓魔滑雪場 | 福島・磐梯町／北鹽原村 | 郡山站 | `ai_draft` |
| `inawashiro` | 絶景・猪苗代滑雪場 | 福島・豬苗代町 | 郡山站／豬苗代站／福島站 | `ai_draft` |
| `grandeco` | 格蘭德科（Grandeco） | 福島・北鹽原村 | 郡山站／豬苗代站 | `ai_draft` |
| `nozawa-onsen` | 野澤溫泉滑雪場 | 長野・野澤溫泉村 | 飯山站／東京新宿 | `ai_draft` |
| `madarao` | 斑尾高原滑雪場 | 長野・飯山市 | 飯山站 | `ai_draft` |

---

## 3. 常用指令

```bash
npm install          # 安裝依賴（僅初次或換電腦時執行）
npm run dev          # 啟動本機預覽 http://localhost:4321/
npm run fetch:inspect # 依 scripts/.inspect-targets.json 批次解析官方網址（本機研究用）
npm run qa           # 靜態資料、文案與連結精準度 QA
npm run qa:links     # 含線上即時 HTTP 200 檢測所有外部連結
npm run check        # Astro / TypeScript 型別檢查
npm run build        # 靜態建置輸出至 dist/
```

---

## 4. 接下來待辦事項（優先順序）

1. **逐一人工核對 9 個雪場**：親身確認或於 Pages CMS 審核無誤後，將 `status` 改為 `verified` 並押上 `last_verified` 日期（Save 後自動觸發 Cloudflare Pages 更新）。
2. **串接零後端表單收單**：於 `src/components/ResortRequestForm.astro`（首頁許願）與 `src/components/NotifyForm.astro`（內頁通知）填入 `FORM_ACTION`（Formspree / Tally / Google Form 或 Cloudflare Worker 端點）即可自動顯示表單收單；未填入前不顯示假輸入框。
3. **擴充下一批熱門雪場與城市樞紐**：依 `docs/RESORT_AI_GUIDE.md` 批次新增越後湯澤（新潟）、白馬／志賀高原（長野）、札幌（北海道）、山形藏王（東北）等熱門出發城市與雪場。
4. **第二輪規劃**：
   - 於 `scripts/` 實作針對 `patrol_urls` 的定期 diff 巡邏腳本（有實質異動才開 GitHub PR）。
   - 依需要開放頂部導覽預留的「找教練」模組與日文（`ja`）語系切換。
