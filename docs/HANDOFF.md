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
  - **雪場交通首頁（`/`）**：緊湊雪景漸層導引條、地區篩選膠囊（`全部`／`廣島・島根`／`福島`／`長野`）＋**「日本地圖｜列表」**雙模式切換（預設開啟日本地圖檢視）；右側卡片改為清爽吸睛版型（`tagline` 一句特點簡介＋2–3 個 `highlights` 標籤＋一日參考預算膠囊，整張可點擊）。
  - **城市出發頁（`/cities/`）**：已正式啟用頂部導覽分頁，支援以住宿／新幹線大站（**廣島出發**、**郡山站出發**、**飯山站出發**）搭配 **交通二分類切換（全部交通｜滑雪巴士團｜大眾交通＋接駁）** 反查可去雪場；卡片同步呈現 `tagline`、`highlights`、隨分類動態切換的一日參考總花費與雙色固定交通標籤，點擊路線可直跳內頁對應頁籤並捲動高亮該張方案卡片。
  - **雪場內頁（`/resorts/[slug]/`）**：
    - 精簡手機首屏頂部列：雪場名稱旁直接附 **`雪場官網 ↗`** 膠囊連結與驗證狀態標籤；長篇說明推至頁底。
    - 交通二選一 Segmented Tab（`BusComparisonTable.astro` + `ScheduleCard.astro`）：**「滑雪巴士團（套票比價）」** vs **「大眾交通＋雪場接駁（自行轉乘 JR／巴士）」**（全面移除「交通自理」字眼）；方案標題採中文主標（`provider`）＋次要日文／票種副標（`provider_sub`）防斷行，路線統一為純 `地點 → 地點`（全站含 `/cities/` 皆於 `src/lib/format.ts` 限制僅在箭頭／頓點處換行）；**「🕒 去回程關鍵班次」**採結構化對齊排表（`schedule_groups`），支援 **`假日｜平日`** 切換鈕（含各日型專屬 `note` 同步切換）、固定欄寬對齊（`去`／`回`／`↳` ＋交通工具編號＋等寬時間＋純起訖地點）、多班次不拆行時間膠囊與分號自動換行備註；有停靠站一律置於備註首行並統一以 **`停靠：`** 開頭（每站含專屬備註整體防拆行）；右側主按鈕直連訂票系統（`前往預約 ↗`／`前往購票 ↗`），業者完整說明頁（`info_url`）與時刻表降級為次要小字連結。
    - 雪票 4 欄漸進式比價表（`TicketDealsTable.astro`）：預設只顯示 **網站、最低價、標籤（限時／早鳥／限定／常時）、詳情展開（問號圖示）＋情境按鈕（前往購買／前往預約／免費註冊／查看方式／查看票價 ↗）**，9 個雪場皆已補齊 `min_price_jpy`／`deal_tag`、精簡展開標題，並將完整條件重整為 **`短標籤：精簡事實`** 逐條換行；支援 `expires_at`（`YYYY-MM-DD`，依日本時間 JST 於建置與瀏覽器端雙重判斷），逾期優惠自動收至底部「已截止優惠」折疊區，且 `npm run qa` 會發出提醒。
    - **表單收單與取消訂閱（Cloudflare Pages Functions + D1）**：已實作 `functions/api/subscribe.ts`（內頁訂閱，自動產生 `unsubscribe_token`）、`functions/api/unsubscribe.ts`（支援信件一鍵退訂 `GET/POST ?token=...` 與站內退訂 `POST /api/unsubscribe`）、`functions/api/request-resort.ts`（首頁許願）與 `/unsubscribe/` 頁面，搭配 `migrations/0001_init.sql`、`migrations/0002_unsubscribe_token.sql` 與前端 `fetch` 送出不跳轉、防重複與蜜罐防呆。
    - **全站斷字保護引擎（`src/lib/format.ts` + `InlineTokens.astro`，詳見 `docs/DESIGN_SYSTEM.md` §3.5）**：統一套用於全站內文、標題、簡介與備註，自動保護短括弧、短引號、兩字英文專名（如 `BunkLodge NEKOMA`）、金額與前綴／單位（如 `平日 ¥4,000`、`折 ¥2,000`、`¥4,400／張`）、時間／日期區間與 `% OFF` 不折斷，並於 `qa-check.mjs` 加入 `<br>` 與括弧內分號防呆。
    - 所有注意事項（`ShuttleTrapCard.astro`）改為 **「前置徽章＋單行短標題」1 行可展開警示條**；全站日文專有名詞採 **「繁體中文（日文原名）」** 雙語標註。
    - 右固定側欄：**一日總花費參考卡（`budget_summary`）**採精簡單行加總列（多項以藍色圓形 `+` 圖示對齊、金額保留藍色粗體高亮且不換行）、**雪場推薦（優先列同區雪場，再列其他地區）**、**精簡通知訂閱卡**。
- **線上審核後台**：根目錄 `.pages.yml` 已同步所有新欄位（`tagline`、`highlights`、`mode`、`provider_sub`、`info_url`、`min_price_jpy`、`deal_tag`、`budget_summary`、`badge`、`scope_label`、`schedule_summary`、`timetables`、`applies_to`），可透過 Pages CMS（`https://app.pagescms.org/`）跨裝置編輯與轉 `verified`。
- **研究與 QA 工具**：
  - `scripts/fetch-urls.mjs`（`npm run fetch:inspect`）：固定指令批次讀取官方時刻表、票價頁與優惠頁，減少多雪場探索時的重複確認。
  - `scripts/qa-check.mjs`（`npm run qa` / `npm run qa:links`）：靜態與線上實測所有 URL HTTP 200（含 `j-bus.co.jp` 拒絕 `HEAD` 時自動降級 `GET`），目前 **9 個雪場、69 條外部連結全數通過，0 errors、0 warnings**。

### 目前收錄的 9 個雪場資料（全數設為 `ai_draft` 待站長人工核對）

| Slug | 雪場 | 地區 | 出發城市樞紐 | 狀態 |
| --- | --- | --- | --- | --- |
| `osorakan` | 恐羅漢滑雪場 | 廣島・安藝太田町 | 廣島 | `ai_draft` |
| `megahira` | 女鹿平溫泉滑雪場（めがひら） | 廣島・廿日市市 | 廣島 | `ai_draft` |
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
2. **於 Cloudflare 後台完成 D1 綁定（一次性 2 分鐘設定）**：建立 D1 資料庫（例 `skiresortscompare-db`）→ 執行 `migrations/0001_init.sql` → 至 Pages 專案 `Settings > Bindings` 新增 D1 Binding（Variable name 填 `DB`）後重新部署。
3. **擴充下一批熱門雪場與城市樞紐**：依 `docs/RESORT_AI_GUIDE.md` 批次新增越後湯澤（新潟）、白馬／志賀高原（長野）、札幌（北海道）、山形藏王（東北）等熱門出發城市與雪場。
4. **第二輪規劃**：
   - 於 `scripts/` 實作針對 `patrol_urls` 的定期 diff 巡邏腳本（有實質異動才開 GitHub PR）。
   - 依需要開放頂部導覽預留的「找教練」模組與日文（`ja`）語系切換。
