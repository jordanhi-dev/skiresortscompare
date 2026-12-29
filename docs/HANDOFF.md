# 專案交接與開發進度（HANDOFF）

本文件專供新對話或不同裝置上的開發者／AI 快速接手專案進度。**不包含任何金鑰、密碼、個人隱私或敏感資訊**，可安全隨程式碼庫提交至 Git。

---

## 1. 接手前必讀文件（依序閱讀）

1. `docs/SPEC.md` — 產品定位、第一階段收錄邊界（聚焦日歸直達巴士＋車站接駁＋雪票比價，不含過夜住宿套裝）、技術硬邊界與 PR 合規規範。
2. `docs/DESIGN_SYSTEM.md` — 視覺風格、色彩 Token、內頁雙欄 App 版型（禁用一頁式大 Hero）、文案語氣規範（禁用「鬼細節」「MVP」「佔位」等內部／demo 字眼）。
3. `docs/RESORT_AI_GUIDE.md` — 新增或補齊雪場的 4 大類必檢清單、官網公開價主動抓取原則、預約頁／時刻表錨點分離與深層連結鐵律。
4. `docs/QA_CHECKLIST.md` — 推送前必跑的自動化與人工 QA 流程。

---

## 2. 目前完成狀態（截至 2026-12-29）

- **正式線上網址**：https://skiresortscompare.pages.dev/ （Cloudflare Pages，已綁定 GitHub `jordanhi-dev/skiresortscompare` `main` 分支自動部署）
- **網站骨架**：Astro 5 + TypeScript 純靜態輸出（`output: 'static'`），零後端、零資料庫、極簡依賴（僅 `astro`）。
- **版型與互動**：
  - 首頁（`/`）：緊湊雪景漸層導引條、出發地／類型／地區即時篩選、含地區色條與參考價膠囊的雙欄雪場卡、首頁「找不到你想去的雪場？」許願表單。
  - 雪場內頁（`/resorts/[slug]/`）：麵包屑＋緊湊白底標題列、雙欄 App 排版（左主區含「總覽／交通比較／注意事項／雪票優惠」頁籤；右固定側欄含「快速資訊」「切換雪場清單」「精簡通知卡」）。
  - 比較卡片（`BusComparisonTable.astro`）：自動依 `／` 拆兩行價格、依 `；` 拆條列備註、`方案與預約`（專屬方案頁，不跳過條款）與 `時刻表`（`#jikoku` / `#freeBus` / `#KORIYAMA` / PDF 直跳）分離。
- **線上審核後台**：根目錄 `.pages.yml` 已設定完成並可透過 GitHub 連結 Pages CMS（`https://app.pagescms.org/`）跨裝置編輯與審核。
- **自動化 QA**：`scripts/qa-check.mjs` 已完成（`npm run qa` 靜態檢核、`npm run qa:links` 線上實測所有 URL HTTP 200），目前 **0 errors、0 warnings**。

### 目前收錄的 7 個雪場資料

| Slug | 雪場 | 地區 | 狀態 | 備註 |
| --- | --- | --- | --- | --- |
| `osorakan` | 恐羅漢滑雪場 | 廣島・安藝太田町 | `verified` | 含 MOBIRY バスノー旅與広交 Snow Liner |
| `megahira` | 女鹿平溫泉めがひら | 廣島・廿日市市 | `verified` | 含 2026–27 溫泉飯店停業與 Snow Liner 價目 |
| `mizuho-highland` | 瑞穗高原滑雪場 | 島根・邑南町 | `verified` | 含 いさりび号 備案、電話預約截止與 Snow Liner |
| `utopia-saioto` | 烏托邦賽歐托 | 廣島・北廣島町 | `ai_draft` | 待人工核對後於 Pages CMS 改為 `verified` |
| `nekoma-mountain` | 星野 貓魔滑雪場 | 福島・磐梯町／北鹽原村 | `verified` | 含會津巴士半形片假名限制、特定日班表與三基準票價 |
| `inawashiro` | 絶景・猪苗代滑雪場 | 福島・豬苗代町 | `verified` | 含 いなスキ！クラブ 平日 ¥0／除外日與三線接駁預約 |
| `nozawa-onsen` | 野澤溫泉滑雪場 | 長野・野澤溫泉村 | `verified` | 含野澤溫泉 Liner 與加盟旅宿折扣券限制 |

---

## 3. 常用指令

```bash
npm install          # 安裝依賴（僅初次或換電腦時執行）
npm run dev          # 啟動本機預覽 http://localhost:4321/
npm run qa           # 靜態資料、文案與連結精準度 QA
npm run qa:links     # 含線上即時 HTTP 200 檢測所有外部連結
npm run check        # Astro / TypeScript 型別檢查
npm run build        # 靜態建置輸出至 dist/
```

---

## 4. 接下來待辦事項（優先順序）

1. **串接零後端表單收單**：替換 `src/components/ResortRequestForm.astro`（首頁許願）與 `src/components/NotifyForm.astro`（內頁通知）的 `action="#placeholder"` 為 Formspree / Tally / Google Form 或 Cloudflare Worker 端點。
2. **審核 `utopia-saioto`**：確認資料無誤後，透過 Pages CMS 將 `status` 改為 `verified` 並押上 `last_verified` 日期（Save 後會自動觸發 Cloudflare Pages 更新）。
3. **擴充更多雪場**：依 `docs/RESORT_AI_GUIDE.md` 4 大類通則清單新增下一批雪場，每次新增後必跑 `npm run qa:links` 與 `npm run build`。
4. **第二輪規劃**：
   - 於 `scripts/` 實作針對 `patrol_urls` 的 diff 巡邏腳本（有實質異動才呼叫 LLM 開 GitHub PR）。
   - 依需要逐步開放頂部導覽預留的「城市出發」（以廣島／郡山／東京／札幌等住宿城市反查可去雪場與搭車方案）、「找教練」模組與日文（`ja`）語系切換。
