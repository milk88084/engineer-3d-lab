import { useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import type { CSSProperties, RefObject } from 'react'
import './rendering.css'

/* ═══════════════════════════════════════════════════════════════
   喵喵商店：渲染課、渲染實驗用的示範網頁。
   它是真的用 HTML / CSS 排出來的小頁面——Layout 那一幕顯示的尺寸，
   就是這個頁面此刻在你的瀏覽器裡量到的數字。
   ═══════════════════════════════════════════════════════════════ */

export type ShopEl = 'header' | 'img' | 'h1' | 'button'
/** 排版、繪製的順序（也是 HTML 裡的順序） */
export const SHOP_ORDER: ShopEl[] = ['header', 'img', 'h1', 'button']
export type ShopStage = 'blank' | 'layout' | 'paint' | 'done'

type Edges = [top: number, right: number, bottom: number, left: number]
/** 每個元素的 margin / padding，和 rendering.css 裡的 .sh-* 保持一致 */
export const SHOP_BOX: Record<ShopEl, { m: Edges; p: Edges }> = {
  header: { m: [0, 0, 0, 0], p: [12, 12, 12, 12] },
  img: { m: [0, 16, 0, 0], p: [0, 0, 0, 0] },
  h1: { m: [4, 0, 10, 0], p: [0, 0, 0, 0] },
  button: { m: [0, 0, 0, 0], p: [8, 16, 8, 16] },
}

/* ───────── 量到的尺寸（給 DevTools 面板共用） ───────── */

export interface Measured {
  x: number
  y: number
  w: number
  h: number
}
type Key = ShopEl | 'page'
const sizes = new Map<Key, Measured>()
const listeners = new Set<() => void>()

function report(key: Key, m: Measured) {
  const old = sizes.get(key)
  if (old && old.x === m.x && old.y === m.y && old.w === m.w && old.h === m.h) return
  sizes.set(key, m)
  for (const l of listeners) l()
}
function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
/** 讀取示範頁面上某個元素目前的位置與尺寸（CSS 像素） */
export function useShopSize(key: Key): Measured | undefined {
  return useSyncExternalStore(
    subscribe,
    () => sizes.get(key),
    () => undefined,
  )
}

function useMeasure(refs: Record<Key, RefObject<HTMLElement | null>>, on: boolean) {
  useLayoutEffect(() => {
    if (!on) return
    const read = () => {
      for (const key of Object.keys(refs) as Key[]) {
        const el = refs[key].current
        if (!el) continue
        report(key, { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight })
      }
    }
    read()
    const ro = new ResizeObserver(read)
    for (const r of Object.values(refs)) if (r.current) ro.observe(r.current)
    return () => ro.disconnect()
  })
}

/* ───────── 商品照片 ───────── */

export function CatArt() {
  return (
    <svg viewBox="0 0 140 140" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="140" height="140" fill="#efe6fb" />
      <circle cx="112" cy="30" r="13" fill="#f6d778" />
      <ellipse cx="70" cy="106" rx="54" ry="21" fill="#e8823a" />
      <ellipse cx="70" cy="99" rx="43" ry="13" fill="#f6c99a" />
      <path d="M43 76 L46 58 L56 68 Z M58 68 L66 56 L69 72 Z" fill="#fbf8f2" stroke="#2b2722" strokeWidth="2" strokeLinejoin="round" />
      <ellipse cx="76" cy="92" rx="30" ry="15" fill="#fbf8f2" stroke="#2b2722" strokeWidth="2" />
      <circle cx="55" cy="80" r="14" fill="#fbf8f2" stroke="#2b2722" strokeWidth="2" />
      <path d="M47 81 q3 3 6 0 M57 81 q3 3 6 0" stroke="#2b2722" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M104 95 q15 -4 9 -19" stroke="#2b2722" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <text x="84" y="56" fontSize="14" fontWeight="800" fill="#a48add" fontFamily="sans-serif">
        z
      </text>
      <text x="95" y="45" fontSize="11" fontWeight="800" fill="#a48add" fontFamily="sans-serif">
        z
      </text>
    </svg>
  )
}

function Bag() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 8h14l-1.500 12h-11zM9 8V6a3 3 0 0 1 6 0v2" />
    </svg>
  )
}

/* ───────── DevTools 風格的標示：藍色內容框、綠色 padding、橘色 margin ───────── */

const TAG: Record<ShopEl, string> = { header: 'header', img: 'img', h1: 'h1', button: 'button' }

function Highlight({ el }: { el: ShopEl }) {
  const b = useShopSize(el)
  if (!b) return null
  const { m, p } = SHOP_BOX[el]
  return (
    <div className="sh-hl" style={{ left: b.x, top: b.y, width: b.w, height: b.h }}>
      <i
        className="sh-hl-m"
        style={{ top: -m[0], right: -m[1], bottom: -m[2], left: -m[3], borderWidth: `${m[0]}px ${m[1]}px ${m[2]}px ${m[3]}px` }}
      />
      <i className="sh-hl-p" />
      <i className="sh-hl-c" style={{ top: p[0], right: p[1], bottom: p[2], left: p[3] }} />
      <span className="sh-tip" style={{ top: b.h + m[2] + 7 }}>
        <b>{TAG[el]}</b>
        {b.w} × {b.h}
      </span>
    </div>
  )
}

function Flash({ el }: { el: ShopEl }) {
  const b = useShopSize(el)
  if (!b) return null
  return <i className="sh-flash" style={{ left: b.x, top: b.y, width: b.w, height: b.h }} />
}

function LayerBorder({ el, label, transform }: { el: ShopEl; label: string; transform?: string }) {
  const b = useShopSize(el)
  if (!b) return null
  return (
    <div className="sh-layer" style={{ left: b.x - 3, top: b.y - 3, width: b.w + 6, height: b.h + 6, transform }}>
      <span>{label}</span>
    </div>
  )
}

/* ───────── 頁面本體 ───────── */

export interface ShopProps {
  stage: ShopStage
  /** layout：已經排好幾個盒子；paint：已經畫好幾個 */
  n?: number
  /** DevTools 滑過元素時的標示 */
  hot?: ShopEl | null
  /** Paint flashing：剛被重畫的元素（key 換掉就再閃一次） */
  flash?: { ids: ShopEl[]; key: string | number } | null
  /** Rendering › Layer borders：標出各個合成圖層 */
  layerBorders?: boolean
  /** 按鈕被 JavaScript 改過的樣式 */
  btn?: CSSProperties
  /** 是否回報尺寸給 DevTools 面板（同時只能有一個頁面回報） */
  measure?: boolean
  /** 一般的頁面：按鈕沒有 will-change（實驗室用） */
  plain?: boolean
  /** 實驗室：持續播放的 CSS 動畫、持續重畫的區域、獨立的圖層 */
  live?: { anim: string | null; target: ShopEl; flicker: ShopEl[]; layer: ShopEl | null }
}

export function ShopPage({ stage, n = 0, hot = null, flash = null, layerBorders = false, btn, measure = true, plain = false, live }: ShopProps) {
  const page = useRef<HTMLDivElement>(null)
  const header = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLDivElement>(null)
  const h1 = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLSpanElement>(null)
  useMeasure({ page, header, img, h1, button }, measure)

  const base = (el: ShopEl) => {
    const i = SHOP_ORDER.indexOf(el)
    if (stage === 'blank') return 'off'
    if (stage === 'done') return 'on'
    if (stage === 'layout') return i < n ? 'wire' : 'off'
    return i < n ? 'on' : 'wire'
  }
  const state = (el: ShopEl) => {
    if (!live) return base(el)
    const cls = [base(el)]
    if (live.anim && live.target === el) cls.push(`a-${live.anim}`)
    if (live.flicker.includes(el)) cls.push('flicker')
    if (live.layer === el) cls.push('layer')
    return cls.join(' ')
  }

  return (
    <div className={`sh-page${layerBorders ? ' borders' : ''}${plain ? ' plain' : ''}`} ref={page}>
      <div ref={header} className={`sh-el sh-header ${state('header')}`}>
        <span className="sh-ink sh-logo">
          <Bag />
          喵喵商店
        </span>
      </div>
      <div className="sh-main">
        <div ref={img} className={`sh-el sh-img ${state('img')}`} role="img" aria-label="貓窩的商品照片">
          <span className="sh-ink">
            <CatArt />
          </span>
        </div>
        <div ref={h1} className={`sh-el sh-h1 ${state('h1')}`}>
          <span className="sh-ink">最舒服的貓窩</span>
        </div>
        <span ref={button} className={`sh-el sh-btn ${state('button')}`} style={btn}>
          <span className="sh-ink">加入購物車</span>
        </span>
      </div>

      {/* 疊在頁面上的 DevTools 標示（位置來自實際量到的尺寸） */}
      <div className="sh-over" aria-hidden="true">
        {layerBorders && (
          <>
            <div className="sh-layer root">
              <span>#document 圖層</span>
            </div>
            <LayerBorder el="button" label="button 圖層" transform={typeof btn?.transform === 'string' ? btn.transform : undefined} />
          </>
        )}
        {flash?.ids.map((id) => <Flash key={`${id}-${flash.key}`} el={id} />)}
        {hot && <Highlight el={hot} />}
      </div>
    </div>
  )
}

/** 還沒輸入網址時的新分頁 */
export function NewTab() {
  return (
    <div className="sh-newtab">
      <div className="sh-newtab-box">在網址列輸入網址</div>
    </div>
  )
}
