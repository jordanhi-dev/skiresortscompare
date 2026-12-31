# 專案交接與開發進度（HANDOFF）

本文件專供新對話或不同裝置上的開發者／AI 快速接手專案進度。**不包含任何金鑰、密碼、個人隱私或敏感資訊**，可安全隨程式碼庫提交至 Git。

---

## 1. 接手前必讀文件（依序閱讀）

1. `docs/SPEC.md` — 產品定位、第一階段收錄邊界（聚焦直達巴士＋車站接駁＋雪票比價，不含過夜住宿套裝）、技術硬邊界與 PR 合規規範。
2. `docs/DESIGN_SYSTEM.md` — 視覺風格、色彩 Token、首頁地區膠囊＋精簡日本地圖、內頁雙欄 App 版型（禁用一頁式大 Hero）、文案語氣規範（禁用「鬼細節」「MVP」「佔位」等內部／demo 字眼）。
3. `docs/RESORT_AI_GUIDE.md` — 新增或補齊雪場的 4 大類必檢清單、9 大雪票優惠必查平台、兩段時刻表交叉配對 SOP、卡片精簡與 `\n`／`；` 排版約定、深層直連鐵律。
4. `docs/QA_CHECKLIST.md` — 推送前必跑的自動化與人工 QA 流程。

---

## 2. 目前完成狀態（截至 2026-12-31）

- **正式線上網址**：https://skiresortscompare.pages.dev/ （Cloudflare Pages，已綁定 GitHub `jordanhi-dev/skiresortscompare` `main` 分支自動部署）
- **網站骨架**：Astro 5 + TypeScript 純靜態輸出（`output: 'static'`），零後端、零資料庫、極簡依賴（僅 `astro`）。
- **已完成頁面與互動**：
  - **雪場交通首頁（`/`）**：緊湊雪景漸層導引條、地區篩選膠囊（`全部`／`北海道`／`廣島・島根`／`九州`／`福島`／`長野`）＋**「日本地圖｜列表」**雙模式切換（預設開啟日本地圖檢視）；右側卡片改為清爽吸睛版型（去括弧之響應式雙語主副標 `getResortDisplayName()`：寬版繁中主標＋淡灰純日文 `name.ja` 並排、手機窄版兩行，`tagline` 一句特點簡介＋2–3 個 `highlights` 標籤＋一日參考預算膠囊，整張可點擊）。
  - **城市出發頁（`/cities/`）**：已正式啟用頂部導覽分頁，支援 **預設開啟之「日本地圖｜列表」雙檢視**（`JapanCityMap.astro`，標示 5 大樞紐與可達雪場路線弧線），以住宿／新幹線大站（**札幌出發**、**廣島出發**、**福岡出發**、**郡山站出發**、**飯山站出發**）搭配 **交通二分類切換（全部交通｜滑雪巴士團｜大眾交通＋接駁）** 反查可去雪場；卡片同採無括弧主副標層級，路線列採簡潔單行呈現並套用轉乘箭頭圖示，點擊可直跳內頁對應頁籤、同步「城市出發」麵包屑與頂部導覽高亮。
  - **雪場內頁（`/resorts/[slug]/`）**：
    - 精簡手機首屏頂部列：雪場名稱採響應式雙語主副標（寬版 `繁中主標`＋`淡灰日文`＋`雪場官網 ↗` 同行，手機窄版自動兩行）與驗證狀態標籤（`ai_draft` 改採**柔紅警示徽章**且不重複顯示「最後確認：待核對」；`verified` 轉為單一綠色 `✓ 已核對・YYYY-MM-DD`）；麵包屑與側欄推薦清單採精簡純中文。
    - 交通二選一 4 欄漸進式比較表（`BusComparisonTable.astro` + `ScheduleCard.astro` + `TransferTitle.astro`）：**「滑雪巴士團（套票比價）」** vs **「大眾交通＋雪場接駁（自行轉乘 JR／巴士）」**，支援分頁內出發地篩選膠囊、桌機依站名字數自動切換 `56px`／`72px` 出發地欄、3 類統一主標題公式（多段轉乘 `＋` 自動渲染為淺藍圓底置中箭頭 SVG）、並列 **`含／不含雪票` 與 4 態租借膠囊（`✓ 含租借`／`可加購租借`／`享租借折扣`／`不含租借`）** 與單行 `¥X 起` 價格；展開抽屜採 **四層單一歸屬原則**（`[原名]` `provider_sub` → `[票價]` `price_detail` 依 `｜` 彈性換行 → `[路線]` → `[🕒 去回程關鍵班次]` → 方案條列與注意事項），徹底去重且時刻表支援 2–3 段轉乘與平假日切換。
    - 雪票 4 欄漸進式比價表（`TicketDealsTable.astro`）：預設只顯示 **網站、最低價、標籤（限時／早鳥／限定／常時）、詳情展開（問號圖示）＋情境按鈕**，支援 `expires_at`（JST 逾期自動收合）。
    - **表單收單與取消訂閱（Cloudflare Pages Functions + D1）**：已實作 `functions/api/subscribe.ts`、`functions/api/unsubscribe.ts`、`functions/api/request-resort.ts` 與 `/unsubscribe/` 頁面。
    - **全站斷字保護引擎（`src/lib/format.ts` + `InlineTokens.astro`，詳見 `docs/DESIGN_SYSTEM.md` §3.5）**：統一套用於全站內文、標題、簡介與備註。
    - 所有注意事項（`ShuttleTrapCard.astro`）採 **「前置徽章＋單行短標題」1 行可展開警示條**；全站內文日文專有名詞採 **「繁體中文（日文原名）」** 雙語標註。
    - 右固定側欄：**動態一日總花費參考卡（`src/lib/budget.ts`）**隨出發地篩選與展開方案即時聯動試算（小站接駁明確標為 `JR 站接駁`）、**雪場推薦**、**精簡通知訂閱卡**。
- **線上審核後台**：根目錄 `.pages.yml` 已同步所有欄位（含 `includes_rental` 4 態選單），可透過 Pages CMS（`https://app.pagescms.org/`）跨裝置編輯與轉 `verified`。
- **研究與 QA 工具**：
  - `scripts/fetch-urls.mjs`（`npm run fetch:inspect`）：批次解析官方時刻表、票價頁與優惠頁。
  - `scripts/qa-check.mjs`（`npm run qa` / `npm run qa:links`）：靜態（含 `provider` 禁符號、`provider_sub` 限長、`includes_rental` 合法值檢查）與線上實測所有 URL HTTP 200，目前 **10 個雪場、87 條外部連結全數通過，0 errors、0 warnings**。
  - `scripts/qa-layout.mjs`（`npm run qa:layout`）：零依賴無頭 Chrome/Edge CDP 實測 12 路由 × 3 解析度（1280/1024/375）防溢位、防蓋字、防欄距過緊與互動回歸（62 項檢查，**0 errors、0 warnings**）。

### 目前收錄的 13 個雪場資料（`dev` 分支含北海道札幌第一批 3 座，全數設為 `ai_draft` 待站長人工核對）

> ⚠️ **目前進度與推進順序（必看）**：
> 1. **優先推進「札幌出發（北海道獨立閉環）」**：已完成市內 3 座（手稻、盤溪、藻岩山，含 2026–27 札幌市官方實證「サッポロスキーシャトル」）；尚餘 **7 座待補**（市內剩餘 3 座：**札幌國際、札幌藤野 Fu's、瀧野雪世界**＋近郊小樽／後志 4 座：**小樽 ONZE、朝里川溫泉、喜樂樂 Kiroro、留壽都**）。
> 2. **後續再開啟「東京出發」放射網**：跨縣市滑雪巴士團目前只完成廣島・福岡 5 座；**福島 3 座與長野 2 座尚未補齊東京／仙台／關西滑雪巴士團**（待開啟東京樞紐時一次串聯）。

| Slug | 雪場 | 地區 | 出發城市樞紐 | 滑雪巴士團 | 大眾交通＋接駁 | 狀態 |
| --- | --- | --- | --- | :---: | :---: | --- |
| `sapporo-teine` | 札幌手稻滑雪場 | 北海道・札幌市 | 札幌市區／札幌站 | 2 筆 ✅ | 1 筆 | `ai_draft` |
| `sapporo-bankei` | 札幌盤溪滑雪場 | 北海道・札幌市 | 札幌市區／圓山公園站 | 1 筆 ✅ | 1 筆 | `ai_draft` |
| `sapporo-moiwayama` | 札幌藻岩山滑雪場 | 北海道・札幌市 | 札幌市區／真駒內站 | 1 筆 ✅ | 1 筆 | `ai_draft` |
| `osorakan` | 恐羅漢滑雪場 | 廣島・安藝太田町 | 廣島／福岡博多・小倉 | 3 筆 ✅ | 1 筆 | `ai_draft` |
| `megahira` | 女鹿平溫泉滑雪場 | 廣島・廿日市市 | 廣島／福岡博多・小倉 | 4 筆 ✅ | 1 筆 | `ai_draft` |
| `mizuho-highland` | 瑞穗高原滑雪場 | 島根・邑南町 | 廣島 | 1 筆（待補福岡／岡山／關西盤點） | 1 筆 | `ai_draft` |
| `utopia-saioto` | 烏托邦賽歐托滑雪場 | 廣島・北廣島町 | 廣島／福岡博多・小倉 | 2 筆 ✅ | 0 筆 | `ai_draft` |
| `kuju-forest` | 九重森林公園滑雪場 | 大分・九重町 | 福岡博多／JR 豊後中村站 | 1 筆 ✅ | 1 筆 | `ai_draft` |
| `nekoma-mountain` | 星野渡假村 貓魔滑雪場 | 福島・磐梯町／北鹽原村 | 郡山站 | **0 筆 ⬜（待補首都圈／仙台團）** | 1 筆 | `ai_draft` |
| `inawashiro` | 豬苗代滑雪場 | 福島・豬苗代町 | 郡山站／豬苗代站／福島站 | **0 筆 ⬜（待補首都圈／仙台團）** | 3 筆 | `ai_draft` |
| `grandeco` | 格蘭德科滑雪場 | 福島・北鹽原村 | 郡山站／豬苗代站 | **0 筆 ⬜（待補首都圈／仙台團）** | 2 筆 | `ai_draft` |
| `nozawa-onsen` | 野澤溫泉滑雪場 | 長野・野澤溫泉村 | 飯山站／東京新宿 | **0 筆 ⬜（待補首都圈／中京／關西團）** | 1 筆 | `ai_draft` |
| `madarao` | 斑尾高原滑雪場 | 長野・飯山市 | 飯山站 | **0 筆 ⬜（待補首都圈／中京／關西團）** | 1 筆 | `ai_draft` |

---

## 3. 常用指令

```bash
npm install          # 安裝依賴（僅初次或換電腦時執行）
npm run dev          # 啟動本機預覽 http://localhost:4321/
npm run fetch:inspect # 依 scripts/.inspect-targets.json 批次解析官方網址（本機研究用）
npm run qa           # 靜態資料、文案與連結精準度 QA
npm run qa:links     # 含線上即時 HTTP 200 檢測所有外部連結
npm run qa:layout    # 無頭瀏覽器實測排版（1280/1024/375 防溢位、防蓋字、互動連動）
npm run check        # Astro / TypeScript 型別檢查
npm run build        # 靜態建置輸出至 dist/
```

---

## 4. 接下來待辦事項（優先順序）

1. **完成「札幌出發（北海道）」剩餘 7 座雪場（`dev` 分支接續）**：
   - 札幌市內剩餘 3 座（皆含 Sapporo Ski Shuttle）：**札幌國際（札幌国際）**、**札幌藤野 Fu's（フッズスノーエリア）**、**瀧野雪世界（滝野スノーワールド）**。
   - 札幌近郊／小樽・後志 4 座：**小樽 ONZE（オーンズ，JR 錢函免費接駁、舊免費巴士已取消）**、**朝里川溫泉**、**喜樂樂 Kiroro**、**留壽都（加森免費直達專車＋Resort Liner）**。
   - 確認 `dev` 分支預覽無誤後 merge 回 `main` 上線。
2. **開啟「東京出發」並補齊福島 3 座＋長野 2 座跨縣市滑雪巴士團**：
   - 依 `docs/RESORT_AI_GUIDE.md` 實查當季有效業者（オリオンツアー、ビッグホリデー、トラベックス、四季倶楽部旅、WILLER 等）的朝發／夜行日歸方案與租借加購／折扣選項，補齊 `nekoma-mountain`、`inawashiro`、`grandeco`、`nozawa-onsen`、`madarao`，並依分層策略擴充石打丸山（護城河深做）與湯澤／白馬（極簡比價卡），同步於 `/cities/` 開啟「東京／新宿出發」樞紐。
3. **逐一人工核對雪場轉 `verified`**：親身確認或於 Pages CMS 審核無誤後，將 `status` 改為 `verified` 並押上 `last_verified` 日期。
4. **於 Cloudflare 後台完成 D1 綁定（一次性 2 分鐘設定）**：建立 D1 資料庫（例 `skiresortscompare-db`）→ 執行 `migrations/0001_init.sql` 與 `migrations/0002_unsubscribe_token.sql` → 至 Pages 專案 `Settings > Bindings` 新增 D1 Binding（Variable name 填 `DB`）後重新部署。
5. **品牌網域上線與數據追蹤**：
   - 於 Cloudflare Registrar 購買並綁定 `nocarski.com`（含 `www` 轉址；舊 `.pages.dev` 僅作測試預覽）。
   - 於 `src/layouts/BaseLayout.astro` 導入 **GA4（Google Analytics 4）**（啟用加強型評估追蹤 Outbound Clicks），並保留 **Cloudflare Web Analytics** 交叉比對瀏覽量。
6. **第二輪規劃**：
   - 於 `scripts/` 實作針對 `patrol_urls` 的定期 diff 巡邏腳本（有實質異動才開 GitHub PR）。
   - 依需要開放頂部導覽預留的「找教練」模組與日文（`ja`）語系切換。

---

## 5. 品牌、內容策略與數據追蹤規劃（暫定）

### 5.1 品牌與網域（暫定）
- **正式品牌名**：`NoCarSki`（取代原 `skiresortscompare` / `SlopeLink`）
- **正式網域**：`nocarski.com`（於 Cloudflare Registrar 購買後，綁定 Cloudflare Pages 並保留 `www` 轉址；舊 `.pages.dev` 僅作測試預覽）
- **核心定位**：主打台港旅客「無車滑雪」的巴士套票、大眾交通接駁與雪票比價工具。

### 5.2 雪場內容分層策略（不平均分配開發力氣）
- **護城河（優先深做）**：斑尾、野澤、石打丸山等資訊落差大、接駁／預約規則複雜的雪場，完整呈現時刻對接、早割券與關鍵注意事項。
- **流量入口／基準線（極簡化）**：湯澤、白馬僅放「極簡比價卡」（價格、耗時、出發地、1 行 Gotcha），不重寫長篇交通教學，用來承接自然搜尋並作為價格參考基準。

### 5.3 數據追蹤（必裝）
- **GA4（Google Analytics 4）**：於 Astro 全站共用 Layout（`src/layouts/BaseLayout.astro`）導入 GA4 追蹤碼，利用內建「加強型評估」追蹤外部連結點擊（Outbound Clicks），驗證各雪場的巴士／雪票跳轉率。
- **Cloudflare Web Analytics**：保留作為基礎進站瀏覽量（Pageviews）交叉參考。

### 5.4 上線驗證與聯盟行銷（PR）導入流程
1. **上線起跑**：先把札幌雪場補齊上線 ＋ 裝好 GA4 ＋ 購買並綁定正式網域（`nocarski.com`）。
2. **無分潤驗證需求（1–2 週）**：先維持原本的官方無分潤連結跑 1–2 週，透過 GA4 觀察實際進站與 Outbound Clicks 跳轉需求。
3. **補頁送審與替換聯盟連結**：一旦從 GA4 看到實際點擊跳轉，馬上補齊 `About` / `Privacy` 頁面，優先送審第一梯隊聯盟平台（**Klook / KKday / Agoda**），審核通過後直接將原本的外部連結換成帶追蹤碼的聯盟連結（並同步標記 `is_pr: true`）。
