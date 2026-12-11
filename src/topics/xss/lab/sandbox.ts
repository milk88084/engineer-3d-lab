/**
 * XSS 實驗沙盒 —— 安全性說明
 * ────────────────────────────────────────────────────────────
 * 這個實驗區的唯一目的，是讓使用者在「完全隔離的環境」裡，親眼看到
 * 自己輸入的內容如果沒有被妥善處理，會如何被瀏覽器當成程式執行。
 *
 * 為了確保它不可能對任何真實目標造成影響，用了三層隔離：
 *
 *   1. <iframe sandbox="allow-scripts">
 *      ─ 沒有 allow-same-origin：裡面的程式跑在一個「空白來源（null origin）」，
 *        讀不到父頁面的 DOM、cookie、localStorage，也無法影響這個網站。
 *      ─ 沒有 allow-top-navigation / allow-popups：不能把你導去別的網站、不能開新視窗。
 *
 *   2. 頁面內嵌一條 Content-Security-Policy：default-src 'none'。
 *      ─ 就算示範程式嘗試送出網路請求，瀏覽器本身也會直接擋掉。
 *        （換句話說：真實的「外洩」永遠不會發生。）
 *
 *   3. fetch / XMLHttpRequest / sendBeacon / Image.src / alert… 全部被換成「假的」。
 *      ─ 當示範程式呼叫它們時，我們不送出任何東西，只是「記錄下它想做什麼」，
 *        再回報給外層，用來顯示「攻擊成功時會發生什麼」。
 *
 * 而 document.cookie 讀到的是一個寫死的假字串，不是任何真實憑證。
 */

export type SinkKind = 'html' | 'innerHTML'

export interface SandboxConfig {
  /** 攻擊者送出的留言；null = 還沒有人留言 */
  input: string | null
  /** 注入點的種類 */
  sink: SinkKind
  /** 是否開啟防禦（輸出編碼 / textContent） */
  defended: boolean
  /** 模擬網站的輸入過濾（防禦關閉時仍會先經過它，用來示範「黑名單擋不完」） */
  filter?: (s: string) => string
}

/** 假的 session cookie（不是任何真實憑證） */
export const FAKE_COOKIE = 'session=DEMO-7f3a9c21e5'

export function htmlEncode(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** 「網站實際放進頁面的內容」：先過濾（如果這一關有），再依防禦狀態決定要不要編碼 */
export function renderedPayload(cfg: SandboxConfig): { afterFilter: string; output: string } {
  const input = cfg.input ?? ''
  const afterFilter = !cfg.defended && cfg.filter ? cfg.filter(input) : input
  const output = cfg.sink === 'html' && cfg.defended ? htmlEncode(afterFilter) : afterFilter
  return { afterFilter, output }
}

/** 回報給外層的訊息 */
export interface SandboxEvent {
  __xsslab: true
  kind: 'exec' | 'ready' | 'layout'
  detail?: {
    via: 'alert' | 'confirm' | 'prompt' | 'network' | 'manual'
    message?: string
    url?: string
    /** 若外洩內容包含假 cookie，這裡會是那個 cookie 字串 */
    stolen?: string | null
  }
  /** kind = layout：攻擊者那則留言在頁面上的位置 */
  rect?: { x: number; y: number; w: number; h: number }
}

/** 放在頁面最前面、搶先執行的「監視器」腳本 */
function monitorScript(): string {
  // 用字串組出來，避免被打包工具處理；注意：這段跑在沙盒 iframe 裡
  return `
(function () {
  var FAKE = ${JSON.stringify(FAKE_COOKIE)};
  try {
    Object.defineProperty(document, 'cookie', {
      get: function () { return FAKE; },
      set: function () {},
      configurable: true,
    });
  } catch (e) {}

  var post = parent.postMessage.bind(parent);
  function report(detail) {
    try { post({ __xsslab: true, kind: 'exec', detail: detail }, '*'); } catch (e) {}
  }
  function stolenOf(s) { return String(s).indexOf(FAKE) >= 0 ? FAKE : null; }

  ['alert', 'confirm', 'prompt'].forEach(function (name) {
    try {
      window[name] = function (msg) {
        report({ via: name, message: String(msg === undefined ? '' : msg) });
        return name === 'confirm' ? true : name === 'prompt' ? '' : undefined;
      };
    } catch (e) {}
  });

  function net(url, body) {
    report({ via: 'network', url: String(url), stolen: stolenOf(String(url) + ' ' + (body || '')) });
  }
  try { window.fetch = function (u, o) { net(u, o && o.body); return new Promise(function () {}); }; } catch (e) {}
  try { navigator.sendBeacon = function (u, d) { net(u, d); return true; }; } catch (e) {}
  try {
    function FakeXHR() { this._u = ''; }
    FakeXHR.prototype.open = function (m, u) { this._u = u; };
    FakeXHR.prototype.setRequestHeader = function () {};
    FakeXHR.prototype.addEventListener = function () {};
    FakeXHR.prototype.send = function (b) { net(this._u, b); };
    window.XMLHttpRequest = FakeXHR;
  } catch (e) {}
  try {
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      set: function (v) { net(v); },
      get: function () { return ''; },
      configurable: true,
    });
  } catch (e) {}
  try { window.open = function (u) { net(u); return null; }; } catch (e) {}

  window.__fire = function (info) { report({ via: 'manual', message: String(info) }); };

  // 頁面排好之後，回報「攻擊者那則留言」的位置，外層用來標示它
  function layout() {
    try {
      var me = document.getElementById('me');
      if (!me) return;
      if (me.scrollIntoView) me.scrollIntoView({ block: 'nearest' });
      var r = me.getBoundingClientRect();
      post({ __xsslab: true, kind: 'layout', rect: { x: r.left, y: r.top, w: r.width, h: r.height } }, '*');
    } catch (e) {}
  }
  window.addEventListener('DOMContentLoaded', layout);
  window.addEventListener('load', function () { setTimeout(layout, 30); });

  try { post({ __xsslab: true, kind: 'ready' }, '*'); } catch (e) {}
})();
`.trim()
}

/** 模擬網站頁面的樣式（和課程裡的「喵喵論壇」長得一樣） */
const PAGE_STYLE = `
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  html, body { margin: 0; }
  body {
    font-family: "Noto Sans TC","Microsoft JhengHei","PingFang TC",system-ui,sans-serif;
    background: #fffdf8; color: #2b2722; font-size: 13px; line-height: 1.55;
  }
  .top {
    position: sticky; top: 0; z-index: 2;
    display: flex; justify-content: space-between; align-items: center;
    height: 36px; padding: 0 14px; background: #fff1dc; border-bottom: 1px solid #f0d6aa;
  }
  .top b { color: #b5540f; font-size: 14.5px; }
  .user { display: inline-flex; align-items: center; gap: 7px; font-size: 12.5px; font-weight: 500; }
  .av {
    flex: none; position: relative; display: inline-block; width: 22px; height: 22px;
    border-radius: 50%; border: 1.25px solid #1d1b18; background: #f8c3ad;
  }
  .av::before, .av::after {
    content: ""; position: absolute; top: 8px; width: 2.6px; height: 3.2px; border-radius: 50%; background: #1d1b18;
  }
  .av::before { left: 5.4px; } .av::after { right: 5.4px; }
  .av.a { background: #f6d778; } .av.b { background: #a8c8ee; } .av.c { background: #5d4d7d; }
  .av.c::before, .av.c::after { background: #fffdf8; }
  main { padding: 9px 16px 12px; }
  h2 { margin: 0; font-size: 15.5px; }
  .sub { margin: 0 0 6px; font-size: 11.5px; color: #8b8176; }
  .head { padding-top: 6px; margin-bottom: 2px; border-top: 1px solid #f0e8da; font-size: 11.5px; font-weight: 700; color: #6f665b; }
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: flex; gap: 9px; padding: 4px 6px; margin: 0 -6px; border-radius: 7px; }
  li > div { min-width: 0; }
  li b { display: block; font-size: 11.5px; line-height: 1.3; }
  li p { margin: 0; font-size: 12.5px; word-break: break-all; }
  li .av { margin-top: 2px; }
  .empty { padding: 6px 0; color: #b9ae9d; font-size: 12px; }
`

/** 產生沙盒頁面的完整 HTML（會被設成 iframe 的 srcdoc） */
export function buildSrcdoc(cfg: SandboxConfig): string {
  const { sink, defended } = cfg
  const has = cfg.input !== null
  const { afterFilter, output } = renderedPayload(cfg)

  let mine = ''
  if (has && sink === 'html') {
    // 伺服器直接把留言拼進 HTML 原始碼（儲存型 / 反射型的情境）
    mine = `<li id="me"><i class="av c"></i><div><b>guest_77</b><p>${output}</p></div></li>`
  } else if (has) {
    // 前端用 innerHTML / textContent 把留言寫進既有元素（DOM 型的情境）
    // 注意：字串會被嵌進一段 <script> 裡，必須把 "<" 跳脫成 <，
    // 否則 payload 裡的 "</script>" 會提前關閉這個 script 標籤。
    const asString = JSON.stringify(afterFilter).replace(/</g, '\\u003c')
    const method = defended ? 'textContent' : 'innerHTML'
    mine = `<li id="me"><i class="av c"></i><div><b>guest_77</b><p id="out"></p></div></li>
      <script>
        // 模擬前端開發者寫的程式：把不可信的資料交給 ${method}
        document.getElementById('out').${method} = ${asString};
      <\/script>`
  }

  // default-src 'none'：這個頁面本身不允許任何對外連線（實驗區的安全網）
  return `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:;">
<style>${PAGE_STYLE}</style>
<script>${monitorScript()}<\/script>
</head>
<body>
<div class="top"><b>喵喵論壇</b><span class="user"><i class="av"></i>小美</span></div>
<main>
<h2>貓咪不吃飼料怎麼辦？</h2>
<p class="sub">阿橘 · 2 小時前</p>
<div class="head">留言（${has ? 3 : 2}）</div>
<ul>
<li><i class="av a"></i><div><b>咪醬</b><p>可以先換個口味試試看～</p></div></li>
<li><i class="av b"></i><div><b>小虎</b><p>我家也是，後來混著罐頭餵就好了</p></div></li>
${mine}
</ul>
</main>
</body>
</html>`
}
