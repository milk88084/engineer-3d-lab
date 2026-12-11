import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'

/**
 * Pin：把 DOM 標籤（膠囊、對話泡泡…）「釘」在 3D 場景的某個點上。
 *
 * 3D 裡的文字都用 DOM 來畫，好處是：字永遠銳利、樣式和介面完全一致。
 *  - DOM 這邊用 <Pin id at={[x,y,z]}>…</Pin>
 *  - Canvas 裡放一個 <PinProjector registry={…} />，每個 frame 把 3D 座標投影成螢幕座標
 *  - 會移動的東西（例如封包）可以直接改 registry 裡那筆的 pos
 */

export interface PinEntry {
  el: HTMLElement | null
  pos: THREE.Vector3
  /** false 時隱藏（例如封包還沒出發） */
  visible: boolean
}

export type PinRegistry = Map<string, PinEntry>

export function createPinRegistry(): PinRegistry {
  return new Map()
}

export function pinEntry(reg: PinRegistry, id: string): PinEntry {
  let e = reg.get(id)
  if (!e) {
    e = { el: null, pos: new THREE.Vector3(), visible: true }
    reg.set(id, e)
  }
  return e
}

const PinContext = createContext<PinRegistry | null>(null)

export function PinProvider({ registry, children }: { registry: PinRegistry; children: ReactNode }) {
  return <PinContext.Provider value={registry}>{children}</PinContext.Provider>
}

export function Pin({
  id,
  at,
  className,
  style,
  children,
  dynamic = false,
}: {
  id: string
  /** 固定位置；dynamic 的 pin 由 3D 那邊每個 frame 更新 */
  at?: [number, number, number]
  className?: string
  style?: CSSProperties
  children: ReactNode
  dynamic?: boolean
}) {
  const reg = useContext(PinContext)
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!reg) return
    const e = pinEntry(reg, id)
    e.el = ref.current
    if (!dynamic) e.visible = true
    return () => {
      const cur = reg.get(id)
      if (cur) cur.el = null
    }
  }, [reg, id, dynamic])

  const x = at?.[0]
  const y = at?.[1]
  const z = at?.[2]
  useLayoutEffect(() => {
    if (!reg || x === undefined || y === undefined || z === undefined) return
    pinEntry(reg, id).pos.set(x, y, z)
  }, [reg, id, x, y, z])

  return (
    <div className="pin" ref={ref}>
      <div className={className} style={style}>
        {children}
      </div>
    </div>
  )
}

/** 標籤離舞台邊緣至少要留多少（px） */
const EDGE = 4

/** 放在 <Canvas> 裡：每個 frame 更新所有 pin 的螢幕位置 */
export function PinProjector({ registry }: { registry: PinRegistry }) {
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }) => {
    for (const e of registry.values()) {
      const el = e.el
      if (!el) continue
      if (!e.visible) {
        if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden'
        continue
      }
      v.copy(e.pos).project(camera)
      let x = (v.x * 0.5 + 0.5) * size.width
      let y = (-v.y * 0.5 + 0.5) * size.height
      // 標籤所在的那一點還在舞台裡，標籤本身卻有一部分超出邊緣 → 往內推，整個標籤都看得到。
      // （那一點已經在舞台外，例如使用者把畫面拖走了，就讓標籤跟著出去。）
      const inner = el.firstElementChild
      if (inner && x >= 0 && x <= size.width && y >= 0 && y <= size.height) {
        const o = el.getBoundingClientRect()
        const r = inner.getBoundingClientRect()
        const left = x + (r.left - o.left)
        const top = y + (r.top - o.top)
        if (r.width < size.width - EDGE * 2) {
          if (left < EDGE) x += EDGE - left
          else if (left + r.width > size.width - EDGE) x -= left + r.width - (size.width - EDGE)
        }
        if (r.height < size.height - EDGE * 2) {
          if (top < EDGE) y += EDGE - top
          else if (top + r.height > size.height - EDGE) y -= top + r.height - (size.height - EDGE)
        }
      }
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`
      if (el.style.visibility !== 'visible') el.style.visibility = 'visible'
    }
  })
  return null
}
