import type { ShopEl } from '../shop'

export type Stage = 'layout' | 'paint' | 'composite'
export type Tier = 'cheap' | 'mid' | 'expensive'

export interface PropSpec {
  id: string
  label: string
  /** 改這個屬性會重跑哪些階段（Style 每次都會跑，不列在這裡） */
  stages: Stage[]
  tier: Tier
  /** 實驗室裡，動畫套用在喵喵商店的哪個元素上 */
  target: ShopEl
  /** 每一幀會被重畫的區域（Paint flashing 會閃的元素） */
  repaint: ShopEl[]
  /** 動畫在做什麼（顯示在頁面上的 CSS） */
  css: string
  /** 一幀裡 Paint 大概要多久（毫秒，示範數值；陰影的模糊比較貴） */
  paintMs: number
  blurb: string
}

export const PROPS: PropSpec[] = [
  {
    id: 'transform',
    label: 'transform',
    stages: ['composite'],
    tier: 'cheap',
    target: 'button',
    repaint: [],
    css: 'transform: translateX(0 → 64px)',
    paintMs: 0,
    blurb: '動畫期間，按鈕被放進自己的圖層，整段動畫交給合成器：每一幀只要 GPU 把圖層移個位置，主執行緒完全不用動。做動畫最順的選擇。',
  },
  {
    id: 'opacity',
    label: 'opacity',
    stages: ['composite'],
    tier: 'cheap',
    target: 'button',
    repaint: [],
    css: 'opacity: 1 → 0.2',
    paintMs: 0,
    blurb: '一樣只要合成：圖層的像素不變，GPU 疊圖層時調一下透明度就好。',
  },
  {
    id: 'color',
    label: 'color',
    stages: ['paint', 'composite'],
    tier: 'mid',
    target: 'h1',
    repaint: ['h1'],
    css: 'color: 深灰 → 紅',
    paintMs: 0.5,
    blurb: '文字顏色不影響大小和位置，所以跳過 Layout；但字要重新畫，每一幀都得 Paint，再合成。',
  },
  {
    id: 'background',
    label: 'background-color',
    stages: ['paint', 'composite'],
    tier: 'mid',
    target: 'button',
    repaint: ['button'],
    css: 'background-color: 橘 → 藍',
    paintMs: 0.5,
    blurb: '背景色一樣不改變幾何，跳過 Layout，只要重畫按鈕那一塊，再合成。',
  },
  {
    id: 'boxShadow',
    label: 'box-shadow',
    stages: ['paint', 'composite'],
    tier: 'mid',
    target: 'button',
    repaint: ['button'],
    css: 'box-shadow: 無 → 大範圍模糊陰影',
    paintMs: 1.1,
    blurb: '陰影是「畫」出來的。不影響版面，但大範圍的模糊陰影每一幀都要重畫，比單純換顏色貴。',
  },
  {
    id: 'width',
    label: 'width',
    stages: ['layout', 'paint', 'composite'],
    tier: 'expensive',
    target: 'img',
    repaint: ['img', 'h1', 'button'],
    css: 'width: 140px → 200px',
    paintMs: 0.9,
    blurb: '照片變寬，旁邊的標題和按鈕也被推著走：每一幀都要重新 Layout 整個區塊，再把它們全部重畫。最貴。',
  },
  {
    id: 'left',
    label: 'left',
    stages: ['layout', 'paint', 'composite'],
    tier: 'expensive',
    target: 'button',
    repaint: ['button'],
    css: 'position: relative; left: 0 → 64px',
    paintMs: 0.5,
    blurb: '看起來和 transform 一模一樣，但 left 是版面屬性：每一幀都要 Layout、Paint、再合成。這就是動畫要用 transform 的原因。',
  },
  {
    id: 'margin',
    label: 'margin-left',
    stages: ['layout', 'paint', 'composite'],
    tier: 'expensive',
    target: 'button',
    repaint: ['button'],
    css: 'margin-left: 0 → 64px',
    paintMs: 0.5,
    blurb: 'margin 會改變盒子在版面裡佔的位置，必然觸發 Layout。用來做動畫一樣很吃力。',
  },
]

export const STAGE_LABEL: Record<Stage, string> = {
  layout: 'Layout',
  paint: 'Paint',
  composite: 'Composite',
}

export const TIER_INFO: Record<Tier, { label: string; tone: 'green' | 'yellow' | 'pink'; desc: string }> = {
  cheap: { label: '便宜', tone: 'green', desc: '只要合成' },
  mid: { label: '中等', tone: 'yellow', desc: '重畫 + 合成' },
  expensive: { label: '昂貴', tone: 'pink', desc: '重排 + 重畫 + 合成' },
}

export interface FrameTask {
  stage: 'style' | Stage
  name: string
  ms: number
}

/**
 * 動畫的每一幀要做的工作（毫秒，示範數值）。
 * main：主執行緒（算樣式、排版、繪製）；comp：合成器執行緒 + GPU。
 * transform / opacity 的 CSS 動畫整段交給合成器，主執行緒完全不用動。
 * heavy：模擬一個有上千個元素的複雜頁面。
 */
export function frameTasks(p: PropSpec, heavy: boolean): { main: FrameTask[]; comp: FrameTask[] } {
  const k = heavy ? 1 : 0
  const main: FrameTask[] = []
  if (p.tier !== 'cheap') {
    main.push({ stage: 'style', name: 'Recalculate Style', ms: 0.3 + k * 1.2 })
    if (p.stages.includes('layout')) main.push({ stage: 'layout', name: 'Layout', ms: 0.6 + k * 13.4 })
    if (p.stages.includes('paint')) main.push({ stage: 'paint', name: 'Paint', ms: p.paintMs * (1 + k * 9) })
  }
  return { main, comp: [{ stage: 'composite', name: 'Composite', ms: 0.2 + k * 0.3 }] }
}

export const FRAME_BUDGET = 1000 / 60
