# Interview Knowledge

把抽象的工程知識，變成**看得見、可以親手操作**的 3D 互動課程。

設計語言是「**紙感介面 × 黏土 3D**」：暖米色的紙張底、墨色粗框線、可以按下去的鍵帽按鈕；
3D 舞台則是等角視角、圓潤有描邊的黏土物件。目標是**簡單，但一眼就看得懂**。

課程用**真實的畫面**來演，而不是步驟示意圖：畫面上就是一個真的瀏覽器、真的網頁、真的 DevTools
（Network、Elements、Console、Performance、Layers）和伺服器程式碼；只有伺服器、GPU 這類看不到的東西用黏土 3D 表現，
中間有封包在它們之間來回飛。

## 內容

畫面上方有四個分頁：

| 分頁 | 做什麼 |
| --- | --- |
| **總覽** | 所有章節一頁看完：目前的課程（接著上次）、建議下一站、每章的課程／實驗／速查表與進度 |
| **學習** | 3D 劇情課：一步一步看流程 |
| **實驗室** | 換你動手 |
| **速查表** | 一頁重點 |

六個章節：

| 章節 | 學習 | 實驗室 | 速查表 |
| --- | --- | --- | --- |
| 01 資安攻防 | 儲存型／反射型／DOM 型 XSS、四層防禦、CSRF、SQL Injection、同源政策與 CORS | XSS 攻擊沙盒 | XSS 防禦速查 |
| 02 瀏覽器運作原理 | 渲染流程、Event Loop、從網址到畫面、HTTP 快取、TanStack Query | 渲染成本實驗 | 渲染效能速查 |
| 03 部署與資安 | 密鑰放哪裡、最小權限與網路隔離、進來的東西都要檢查、傳輸加密與 log、套件漏洞與更新、從 push 到上線：CI/CD | 部署前資安檢查 | 部署資安速查 |
| 04 系統整合 | 串一支別人的 API、資料轉換與匯入、排程重試與補跑、SSO 單一登入、ERP／MES 怎麼串、SQL 與資料庫基本功 | 匯入客戶的 CSV、SQL 練習台 | 系統整合速查 |
| 05 AI 應用與出錯處理 | Prompt／Skill／Tool、Agent 怎麼做事、RAG、AI 會怎麼出錯、怎麼發現怎麼處理、AI 系統的資安 | 抓出 AI 的錯 | AI 應用速查 |
| 06 導入專案流程 | 把客戶的話翻成規格、UAT 到上線初期 | — | 導入專案檢查清單（可勾選） |
| 07 客戶環境與基礎設施 | 客戶環境的網路、Linux 與 Windows Server、地端／雲端／混合、Docker 基本功、把產品裝進客戶環境 | 客戶說連不到 | 客戶環境速查 |

03～07 章的每一堂課（以及 02 章的 TanStack Query），最後一幕都是「**面試這樣答**」：30 秒的白話回答、要講到的關鍵字，和一個自己做過的例子。
回答內容集中在 `src/topics/interview/answers.tsx`，只放真的做過的例子；沒做過的寫「沒有實作經驗，概念是……」，例子還沒補的會顯示「還沒有例子」。

操作：`←` `→` 換步、`R` 重播、`Space` 自動播放；點 3D 物件（伺服器、GPU…）看說明；在舞台上**拖曳可以移動畫面、滾輪可以縮放**，雙擊或按「回到原位」復原；左上「目錄」打開課程目錄，目錄右上可以**釘選**（一直顯示在左邊）或**隱藏**；頂列的章節按鈕切換「目前的課程」，之後「學習／實驗室／速查表」都會停在這一章，並接著上次看到的地方。
學習進度、目前的課程、目錄釘選狀態都存在瀏覽器的 localStorage。

## 開發

```bash
npm install
npm run dev        # 開發伺服器
npm run build      # 產生正式版到 dist/
npm run preview    # 預覽正式版
```

技術：Vite + React 19 + TypeScript、three.js + React Three Fiber + drei、react-router（HashRouter，可部署到任何靜態主機）。
字體從 Google Fonts 載入（JetBrains Mono、Noto Serif TC）；離線時會退回系統字型。

## 專案結構

```
src/
├─ styles/paper.css        設計系統：配色、鍵帽按鈕、膠囊標籤、面板、程式碼區塊
├─ shell/                  外殼：頂部分頁 + 章節切換 + 可釘選／隱藏的左側目錄；layout="fill" 讓內容佔滿、"cols" 是內容 + 右欄
├─ course/
│  ├─ registry.ts          ★ 課程清單（側邊欄、課程總覽、進度都從這裡讀）
│  ├─ current.ts           目前的課程：選定的章節、每個模式上次看到哪一項
│  └─ progress.ts          學習進度（localStorage）
├─ scene/                  ★ 課程舞台：左邊真實視窗、中間 3D、右邊面板，用封包連起來
│  ├─ Scene.tsx            三欄版面（Stack / Column）＋ 把 DOM 錨點投影到 3D 地面
│  ├─ SceneCanvas.tsx      等角鏡頭的 3D 層：伺服器、GPU、角色、封包飛行
│  └─ useTimeline.ts       時間軸：at(秒) / typed(文字, 秒)；useBeatClock（課程）、useRunClock（實驗室）
├─ real/                   ★ 擬真介面元件
│  ├─ Browser.tsx          瀏覽器視窗（分頁、網址列、cookie、游標）＋ DevTools 分頁
│  ├─ panels.tsx           Win（一般視窗）、程式碼、資料表、終端機
│  ├─ sites.tsx            示範網站：喵喵論壇、信箱
│  └─ ops.tsx              維運類面板：程式編輯器、試算表、log、檢查清單、AI 對話、設定值、後台頁面
├─ clay/                   黏土 3D 零件（parts.tsx：伺服器、筆電、GPU 顯示卡、封包…）與配色
├─ lesson/
│  ├─ SimLesson.tsx        課程播放器：一幕一幕（beat）播放，每一幕是「時間 → 畫面」的函式
│  └─ Recap.tsx            回顧卡
├─ topics/
│  ├─ xss/kit.tsx          XSS 課共用的角色、瀏覽器、伺服器面板
│  ├─ xss/lessons/         四堂 XSS 課（儲存型、反射型、DOM 型、四層防禦）
│  ├─ xss/lab/             XSS 攻擊沙盒（舊版面）
│  └─ rendering/
│     ├─ lesson.tsx        渲染流程課（9 幕：請求 → DOM → CSSOM → 樣式 → Layout → Paint → 合成 → 改屬性 → 回顧）
│     ├─ shop.tsx          示範頁「喵喵商店」：版面方塊是瀏覽器實際量出來的尺寸
│     ├─ rdt.tsx           渲染用的 DevTools 面板：Network、Elements + 盒模型、Paint Profiler、Layers 3D、Performance
│     └─ lab/              渲染成本實驗：選 CSS 屬性 → 頁面真的跑動畫，看 Paint flashing、圖層、每一幀的成本
│  ├─ query/               TanStack Query 課：喵喵商店後台、QueryClient 的快取面板（kit.tsx）；數字照 v5 的預設值
│  ├─ deploy/              03 部署與資安：六堂課 + lab/（部署前資安檢查）
│  ├─ integration/         04 系統整合：六堂課 + lab/（匯入客戶的 CSV、SQL 練習台）
│  ├─ ai/                  05 AI：六堂課 + lab/（抓出 AI 的錯）；kit.tsx 是 Agent 對話、context、工具箱面板
│  ├─ delivery/            06 導入專案：兩堂課（把客戶的話翻成規格、UAT 到上線初期）
│  ├─ infra/               07 客戶環境與基礎設施：五堂課 + lab/（客戶說連不到）
│  └─ interview/           ★「面試這樣答」：answers.tsx（每堂課的回答與例子）、beat.tsx（最後一幕）
├─ lab/SpotLab.tsx         「找出問題 → 選對處理方式」的實驗室外框（部署檢查、AI 檢查共用）
├─ notes/                  速查表
└─ pages/                  各分頁的進入點
```

## 如何新增一堂課

1. 寫一份 `SimLessonData`（參考 `src/topics/xss/lessons/reflected.tsx`）：
   - `cast`：3D 舞台上有哪些物件（`server` / `gpu` / 角色…）和位置；某一幕沒列到的就會隱藏
   - `beats`：每一幕的標題、說明、長度，以及 `scene: (t) => BeatScene`
     - `t.at(秒)`：時間到了沒；`t.typed(文字, 開始秒數)`：打字效果
     - 回傳 `left` / `right`（要擺的視窗，例如 `Browser`、`Win`、`DevTools`）、`nodes`（3D 物件的狀態）、`flows`（封包從誰飛到誰）、`cursor`（示範游標）
   - 視窗上的 `data-anchor` / `port` 會自動接到 3D 舞台，封包就從那裡飛出去
   - 03～07 章的課，最後一幕用 `answerBeat(課程 id, …)`，回答寫在 `src/topics/interview/answers.tsx`
2. 在 `src/pages/LearnPage.tsx` 的 `LESSONS` 掛上去。
3. 在 `src/course/registry.ts` 對應章節的項目補上 `path`（沒有 `path` 的會顯示成「規劃中」的鎖頭）。想排進「建議下一站」的順序就加進 `JOURNEY`。

開發模式下可以在瀏覽器 Console 執行 `__simSeek(秒數)` 直接跳到這一幕的某個時間點，方便調畫面。

## 攻擊沙盒的安全設計

實驗室會**真的執行**使用者輸入的內容，但完全碰不到任何真實目標：

1. `<iframe sandbox="allow-scripts">`（沒有 `allow-same-origin`）—— 程式跑在空白來源，讀不到這個網站的任何東西。
2. 沙盒頁面內建 `Content-Security-Policy: default-src 'none'` —— 瀏覽器會擋下所有對外連線。
3. `fetch` / `XMLHttpRequest` / `Image.src` / `alert` 全部換成「只記錄、不執行」的版本。

cookie 是寫死的假字串。細節見 `src/topics/xss/lab/sandbox.ts` 開頭的說明。
