import { useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import type { ThreeElements } from '@react-three/fiber'
import { Outlines, RoundedBox } from '@react-three/drei'
import { CLAY, INK, clay } from './palette'
import type { TokenKind } from './palette'

type GroupProps = Omit<ThreeElements['group'], 'ref'>

/**
 * 墨色描邊：讓 3D 物件有插畫的線條感，和介面的粗框線呼應。
 * drei 的 <Outlines> 預設模式下 thickness 的單位是「裝置像素」，所以要乘上 dpr 才會是固定的 CSS 像素粗細。
 */
export function Ink({ px = 1.7 }: { px?: number }) {
  const dpr = useThree((s) => s.viewport.dpr)
  return <Outlines thickness={px * dpr} color={INK} angle={Math.PI} />
}

/* ───────────── 彈跳（被封包打到、被點擊時「彈一下」） ───────────── */

export interface Bouncer {
  kick: (power?: number) => void
}

/** 回傳一個 group ref：呼叫 kick() 會讓它像果凍一樣壓扁再彈回 */
export function useBounce() {
  const ref = useRef<THREE.Group>(null)
  const s = useRef({ x: 0, v: 0 })
  useFrame((_, delta) => {
    const g = ref.current
    if (!g) return
    const dt = Math.min(delta, 0.033)
    const st = s.current
    // 彈簧：x'' = -k x - c x'
    st.v += (-180 * st.x - 11 * st.v) * dt
    st.x += st.v * dt
    const sy = 1 + st.x
    const sxz = 1 - st.x * 0.45
    g.scale.set(sxz, sy, sxz)
  })
  const api = useMemo<Bouncer>(() => ({ kick: (power = 1) => (s.current.v -= 3.2 * power) }), [])
  return [ref, api] as const
}

/** 出現 / 消失：帶一點回彈的縮放 */
export function Pop({ show, children, ...group }: { show: boolean; children: ReactNode } & GroupProps) {
  const ref = useRef<THREE.Group>(null)
  const s = useRef({ x: show ? 1 : 0, v: 0 })
  useFrame((_, delta) => {
    const g = ref.current
    if (!g) return
    const dt = Math.min(delta, 0.033)
    const st = s.current
    const target = show ? 1 : 0
    st.v += (150 * (target - st.x) - 15 * st.v) * dt
    st.x += st.v * dt
    const k = Math.max(0.0001, st.x)
    g.visible = k > 0.02
    g.scale.setScalar(k)
  })
  return (
    <group {...group}>
      <group ref={ref} visible={show} scale={show ? 1 : 0.0001}>
        {children}
      </group>
    </group>
  )
}

/* ───────────── 底座 ───────────── */

export function Platform({
  w = 2.7,
  d = 2.7,
  h = 0.3,
  color = CLAY.cream,
}: {
  w?: number
  d?: number
  h?: number
  color?: string
}) {
  return (
    <RoundedBox args={[w, h, d]} radius={0.13} smoothness={4} position={[0, h / 2, 0]} castShadow receiveShadow>
      <meshPhysicalMaterial {...clay(color, 0.12)} />
      <Ink />
    </RoundedBox>
  )
}

/* ───────────── 伺服器 ───────────── */

function Led({ position, color, speed, phase }: { position: [number, number, number]; color: string; speed: number; phase: number }) {
  const ref = useRef<THREE.MeshBasicMaterial>(null)
  const on = useMemo(() => new THREE.Color(color), [color])
  const off = useMemo(() => new THREE.Color(color).multiplyScalar(0.45), [color])
  useFrame(({ clock }) => {
    if (ref.current) ref.current.color.copy(Math.sin(clock.elapsedTime * speed + phase) > -0.2 ? on : off)
  })
  return (
    <mesh position={position}>
      <sphereGeometry args={[0.055, 12, 12]} />
      <meshBasicMaterial ref={ref} color={color} />
    </mesh>
  )
}

export function ServerBlock({ evil = false, busy = false }: { evil?: boolean; busy?: boolean }) {
  const body = evil ? CLAY.coral : CLAY.blue
  const deep = evil ? CLAY.coralDeep : CLAY.blueDeep
  const led = evil ? '#fff1a8' : '#d9ffb0'
  return (
    <group>
      <RoundedBox args={[1.7, 1.6, 1.7]} radius={0.2} smoothness={5} position={[0, 0.8, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...clay(body)} />
        <Ink />
      </RoundedBox>
      {/* 面向鏡頭左側（+z）的機櫃插槽 */}
      {[1.2, 0.82, 0.44].map((y, i) => (
        <group key={y} position={[0, y, 0.855]}>
          <RoundedBox args={[1.22, 0.22, 0.05]} radius={0.022} smoothness={2}>
            <meshPhysicalMaterial {...clay(deep, 0.1)} />
          </RoundedBox>
          <Led position={[-0.44, 0, 0.035]} color={led} speed={busy ? 14 : 2.4} phase={i * 1.9} />
          <Led position={[-0.3, 0, 0.035]} color={evil ? '#ffd0c8' : '#fff1a8'} speed={busy ? 19 : 3.3} phase={i * 1.1 + 2} />
          <mesh position={[0.2, 0, 0.03]}>
            <boxGeometry args={[0.52, 0.035, 0.01]} />
            <meshBasicMaterial color={INK} transparent opacity={0.55} />
          </mesh>
        </group>
      ))}
      {/* 壞人的伺服器：頭上長兩支小角 */}
      {evil &&
        [-0.42, 0.42].map((x) => (
          <mesh key={x} position={[x, 1.74, 0.1]} rotation={[0, 0, x > 0 ? -0.35 : 0.35]} castShadow>
            <coneGeometry args={[0.15, 0.36, 16]} />
            <meshPhysicalMaterial {...clay(CLAY.coralDeep)} />
            <Ink />
          </mesh>
        ))}
    </group>
  )
}

/* ───────────── 資料庫 ───────────── */

export function Database({ tone = 'idle' }: { tone?: 'idle' | 'danger' | 'warn' | 'safe' }) {
  const mid = useRef<THREE.MeshPhysicalMaterial>(null)
  const target = useMemo(() => new THREE.Color(), [])
  useFrame(({ clock }, delta) => {
    const m = mid.current
    if (!m) return
    if (tone === 'danger') {
      const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 6)
      target.set(CLAY.red).lerp(new THREE.Color(CLAY.coral), pulse * 0.6)
    } else if (tone === 'warn') target.set(CLAY.yellow)
    else if (tone === 'safe') target.set(CLAY.green)
    else target.set(CLAY.lav)
    m.color.lerp(target, Math.min(1, delta * 7))
  })
  const disks = [0.22, 0.72, 1.22]
  return (
    <group>
      {disks.map((y, i) => (
        <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.82, 0.82, 0.44, 48]} />
          {i === 1 ? <meshPhysicalMaterial ref={mid} {...clay(CLAY.lav)} /> : <meshPhysicalMaterial {...clay(CLAY.lav)} />}
          <Ink />
        </mesh>
      ))}
      {/* 頂面的小標記 */}
      <mesh position={[0, 1.445, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.3, 0.38, 40]} />
        <meshBasicMaterial color={INK} transparent opacity={0.5} />
      </mesh>
    </group>
  )
}

/* ───────────── 顯示卡（GPU）：負責點陣化與合成，忙的時候風扇轉很快 ───────────── */

function Fan({ position, busy, phase }: { position: [number, number, number]; busy: boolean; phase: number }) {
  const blades = useRef<THREE.Group>(null)
  const speed = useRef(2)
  useFrame((_, delta) => {
    speed.current = THREE.MathUtils.damp(speed.current, busy ? 17 : 2.4, 2.6, delta)
    if (blades.current) blades.current.rotation.y -= speed.current * Math.min(delta, 0.05)
  })
  return (
    <group position={position}>
      {/* 風扇的凹槽 */}
      <mesh>
        <cylinderGeometry args={[0.37, 0.37, 0.04, 40]} />
        <meshPhysicalMaterial {...clay(CLAY.plum, 0.1)} />
      </mesh>
      <group ref={blades} position={[0, 0.03, 0]} rotation={[0, phase, 0]}>
        {[0, 1, 2, 3, 4].map((i) => (
          <group key={i} rotation={[0, (i * Math.PI * 2) / 5, 0]}>
            <mesh position={[0, 0, 0.18]} rotation={[0.42, 0, 0]}>
              <boxGeometry args={[0.15, 0.022, 0.27]} />
              <meshPhysicalMaterial {...clay(CLAY.cream, 0.2)} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.1, 0.1, 0.05, 24]} />
          <meshPhysicalMaterial {...clay(CLAY.lavDeep, 0.3)} />
        </mesh>
      </group>
    </group>
  )
}

export function GpuCard({ busy = false }: { busy?: boolean }) {
  const strip = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    const m = strip.current
    if (!m) return
    const k = busy ? 0.55 + 0.45 * Math.sin(clock.elapsedTime * 12) : 0.85
    m.color.setRGB(0.72 + 0.2 * k, 1, 0.6 + 0.2 * k)
  })
  return (
    <group scale={0.92}>
      {/* 電路板與金手指 */}
      <RoundedBox args={[2.36, 0.08, 1.24]} radius={0.03} smoothness={2} position={[0, 0.04, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...clay(CLAY.greenDeep, 0.15)} />
        <Ink px={1.4} />
      </RoundedBox>
      <mesh position={[-0.35, 0.035, 0.625]}>
        <boxGeometry args={[1.1, 0.05, 0.02]} />
        <meshPhysicalMaterial {...clay(CLAY.yellowDeep, 0.5)} />
      </mesh>
      {/* 外殼 */}
      <RoundedBox args={[2.2, 0.36, 1.08]} radius={0.12} smoothness={4} position={[0, 0.26, -0.03]} castShadow receiveShadow>
        <meshPhysicalMaterial {...clay(CLAY.lav)} />
        <Ink />
      </RoundedBox>
      {/* 側面的燈條 */}
      <mesh position={[0, 0.26, 0.515]}>
        <boxGeometry args={[1.5, 0.06, 0.01]} />
        <meshBasicMaterial ref={strip} color="#d9ffb0" />
      </mesh>
      <Fan position={[-0.52, 0.445, -0.03]} busy={busy} phase={0} />
      <Fan position={[0.52, 0.445, -0.03]} busy={busy} phase={0.6} />
    </group>
  )
}

/* ───────────── DNS：一本立著的通訊錄（查詢時會晃一晃，像在翻頁） ───────────── */

export function DnsBook({ busy = false }: { busy?: boolean }) {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (g.current) g.current.rotation.y = -0.3 + (busy ? Math.sin(clock.elapsedTime * 9) * 0.07 : 0)
  })
  return (
    <group ref={g} rotation={[0, -0.3, 0]}>
      {/* 書頁 */}
      <RoundedBox args={[1.16, 1.46, 0.34]} radius={0.04} smoothness={2} position={[0.03, 0.8, 0]}>
        <meshPhysicalMaterial {...clay(CLAY.white, 0.1)} />
      </RoundedBox>
      {/* 封面與封底 */}
      {[0.205, -0.205].map((z) => (
        <RoundedBox key={z} args={[1.26, 1.56, 0.09]} radius={0.04} smoothness={3} position={[0, 0.8, z]} castShadow>
          <meshPhysicalMaterial {...clay(CLAY.yellow)} />
          <Ink />
        </RoundedBox>
      ))}
      {/* 書背 */}
      <RoundedBox args={[0.1, 1.56, 0.5]} radius={0.04} smoothness={3} position={[-0.6, 0.8, 0]}>
        <meshPhysicalMaterial {...clay(CLAY.yellowDeep)} />
        <Ink />
      </RoundedBox>
      {/* 索引標籤 */}
      {[CLAY.coral, CLAY.green, CLAY.blue].map((c, i) => (
        <RoundedBox key={c} args={[0.16, 0.26, 0.2]} radius={0.04} smoothness={2} position={[0.66, 1.25 - i * 0.42, 0]}>
          <meshPhysicalMaterial {...clay(c)} />
          <Ink px={1.3} />
        </RoundedBox>
      ))}
      {/* 封面：一個圓形標記和兩行字 */}
      <mesh position={[0, 1.0, 0.253]}>
        <circleGeometry args={[0.3, 32]} />
        <meshBasicMaterial color={CLAY.white} />
      </mesh>
      <mesh position={[0, 1.0, 0.256]}>
        <ringGeometry args={[0.13, 0.19, 32]} />
        <meshBasicMaterial color={INK} transparent opacity={0.7} />
      </mesh>
      {[0.5, 0.36].map((y, i) => (
        <mesh key={y} position={[0, y, 0.253]}>
          <planeGeometry args={[i === 0 ? 0.74 : 0.48, 0.06]} />
          <meshBasicMaterial color={INK} transparent opacity={0.45} />
        </mesh>
      ))}
    </group>
  )
}

/* ───────────── 快取：一個有抽屜的小櫃子（存取時上層抽屜會拉開） ───────────── */

export function CacheBox({ busy = false }: { busy?: boolean }) {
  const drawer = useRef<THREE.Group>(null)
  useFrame((_, delta) => {
    if (drawer.current) drawer.current.position.z = THREE.MathUtils.damp(drawer.current.position.z, busy ? 0.36 : 0, 9, delta)
  })
  return (
    <group>
      <RoundedBox args={[1.5, 1.24, 1.3]} radius={0.16} smoothness={4} position={[0, 0.62, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...clay(CLAY.yellow)} />
        <Ink />
      </RoundedBox>
      {/* 下層抽屜 */}
      <group position={[0, 0.36, 0.66]}>
        <RoundedBox args={[1.16, 0.4, 0.06]} radius={0.025} smoothness={2}>
          <meshPhysicalMaterial {...clay(CLAY.yellowDeep, 0.1)} />
        </RoundedBox>
        <mesh position={[0, 0, 0.04]}>
          <boxGeometry args={[0.34, 0.07, 0.03]} />
          <meshBasicMaterial color={INK} transparent opacity={0.7} />
        </mesh>
      </group>
      {/* 上層抽屜：拉開時看得到裡面存的檔案 */}
      <group ref={drawer} position={[0, 0.86, 0]}>
        <RoundedBox args={[1.16, 0.4, 0.5]} radius={0.03} smoothness={2} position={[0, 0, 0.44]}>
          <meshPhysicalMaterial {...clay(CLAY.yellowDeep, 0.1)} />
          <Ink px={1.3} />
        </RoundedBox>
        <mesh position={[0, 0, 0.705]}>
          <boxGeometry args={[0.34, 0.07, 0.03]} />
          <meshBasicMaterial color={INK} transparent opacity={0.7} />
        </mesh>
        {[CLAY.white, CLAY.blue, CLAY.green].map((c, i) => (
          <mesh key={c} position={[-0.3 + i * 0.3, 0.23, 0.42]}>
            <boxGeometry args={[0.22, 0.14, 0.3]} />
            <meshPhysicalMaterial {...clay(c, 0.1)} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/* ───────────── Event Loop：一個一直轉的轉盤（有工作要搬的時候轉很快） ───────────── */

const UP = new THREE.Vector3(0, 1, 0)
/** 轉盤上三個箭頭的位置與方向（順著轉動的方向） */
const LOOP_ARROWS = [0, 1, 2].map((i) => {
  const a = (i * Math.PI * 2) / 3
  return {
    pos: [Math.cos(a) * 0.62, 0.2, Math.sin(a) * 0.62] as [number, number, number],
    quat: new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(-Math.sin(a), 0, Math.cos(a))),
  }
})

export function LoopRing({ busy = false }: { busy?: boolean }) {
  const spin = useRef<THREE.Group>(null)
  const speed = useRef(1.1)
  useFrame((_, delta) => {
    speed.current = THREE.MathUtils.damp(speed.current, busy ? 7 : 1.1, 3, delta)
    if (spin.current) spin.current.rotation.y -= speed.current * Math.min(delta, 0.05)
  })
  return (
    <group>
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.98, 0.98, 0.24, 48]} />
        <meshPhysicalMaterial {...clay(CLAY.cream, 0.15)} />
        <Ink />
      </mesh>
      <group ref={spin} position={[0, 0.42, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.62, 0.16, 20, 56]} />
          <meshPhysicalMaterial {...clay(CLAY.lav)} />
          <Ink />
        </mesh>
        {LOOP_ARROWS.map((a, i) => (
          <mesh key={i} position={a.pos} quaternion={a.quat}>
            <coneGeometry args={[0.15, 0.32, 14]} />
            <meshPhysicalMaterial {...clay(CLAY.orange, 0.3)} />
            <Ink px={1.2} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 0.4, 0]}>
        <sphereGeometry args={[0.21, 24, 24]} />
        <meshPhysicalMaterial {...clay(CLAY.green, 0.4)} />
        <Ink px={1.3} />
      </mesh>
    </group>
  )
}

/* ───────────── 計時器：一個鬧鐘（計時中指針會轉、鐘身輕輕抖動） ───────────── */

export function TimerClock({ busy = false }: { busy?: boolean }) {
  const hand = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  useFrame(({ clock }, delta) => {
    if (hand.current && busy) hand.current.rotation.z -= Math.min(delta, 0.05) * 5
    if (body.current) body.current.rotation.z = busy ? Math.sin(clock.elapsedTime * 22) * 0.025 : 0
  })
  return (
    // 鐘面轉向鏡頭，並稍微往後仰
    <group rotation={[0, Math.PI / 4, 0]}>
      <group rotation={[-0.2, 0, 0]}>
        <group ref={body}>
          {[-0.36, 0.36].map((x) => (
            <mesh key={x} position={[x, 0.13, 0]} rotation={[0, 0, x > 0 ? 0.5 : -0.5]}>
              <cylinderGeometry args={[0.07, 0.07, 0.32, 12]} />
              <meshPhysicalMaterial {...clay(CLAY.slate, 0.2)} />
            </mesh>
          ))}
          <mesh position={[0, 0.84, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.66, 0.66, 0.36, 48]} />
            <meshPhysicalMaterial {...clay(CLAY.coral)} />
            <Ink />
          </mesh>
          <mesh position={[0, 0.84, 0.185]}>
            <circleGeometry args={[0.52, 40]} />
            <meshBasicMaterial color={CLAY.white} />
          </mesh>
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[Math.sin((i * Math.PI) / 2) * 0.42, 0.84 + Math.cos((i * Math.PI) / 2) * 0.42, 0.19]}>
              <circleGeometry args={[0.035, 10]} />
              <meshBasicMaterial color={INK} />
            </mesh>
          ))}
          {/* 長針（計時中會轉）、短針 */}
          <group ref={hand} position={[0, 0.84, 0.2]}>
            <mesh position={[0, 0.17, 0]}>
              <boxGeometry args={[0.055, 0.36, 0.01]} />
              <meshBasicMaterial color={INK} />
            </mesh>
          </group>
          <mesh position={[0.1, 0.84, 0.198]}>
            <boxGeometry args={[0.24, 0.055, 0.01]} />
            <meshBasicMaterial color={INK} />
          </mesh>
          <mesh position={[0, 0.84, 0.206]}>
            <circleGeometry args={[0.05, 12]} />
            <meshBasicMaterial color={CLAY.red} />
          </mesh>
          {/* 兩個鈴 */}
          {[-0.42, 0.42].map((x) => (
            <mesh key={x} position={[x, 1.44, 0]} castShadow>
              <sphereGeometry args={[0.2, 20, 20]} />
              <meshPhysicalMaterial {...clay(CLAY.yellow, 0.4)} />
              <Ink px={1.4} />
            </mesh>
          ))}
          <mesh position={[0, 1.54, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.14, 10]} />
            <meshPhysicalMaterial {...clay(CLAY.slate, 0.2)} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

/* ───────────── AI（Agent / 大型語言模型）：一顆機器人頭（思考時眼睛閃、天線發亮） ───────────── */

const EYE: Record<'idle' | 'danger' | 'warn' | 'safe', string> = { idle: '#c9f2a2', danger: '#ff8a7a', warn: '#ffe08a', safe: '#c9f2a2' }

export function BotHead({ busy = false, tone = 'idle', color = CLAY.blue }: { busy?: boolean; tone?: 'idle' | 'danger' | 'warn' | 'safe'; color?: string }) {
  const eyes = useRef<THREE.Group>(null)
  const bulb = useRef<THREE.MeshBasicMaterial>(null)
  const eyeMat = useRef<THREE.MeshBasicMaterial>(null)
  const eyeColor = useMemo(() => new THREE.Color(), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // 思考中：眼睛左右掃動；平常偶爾眨眼
    if (eyes.current) {
      eyes.current.position.x = busy ? Math.sin(t * 5) * 0.07 : 0
      const blink = !busy && t % 3.6 < 0.12 ? 0.15 : 1
      eyes.current.scale.y = blink
    }
    if (bulb.current) {
      const k = busy ? 0.5 + 0.5 * Math.sin(t * 10) : 0.25
      bulb.current.color.set(CLAY.yellow).lerp(new THREE.Color('#fffbe0'), k)
    }
    if (eyeMat.current) eyeMat.current.color.copy(eyeColor.set(EYE[tone]))
  })
  return (
    // 臉轉向鏡頭
    <group rotation={[0, Math.PI / 4, 0]}>
      {/* 脖子與底座 */}
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.5, 0.58, 0.24, 32]} />
        <meshPhysicalMaterial {...clay(CLAY.greyDeep, 0.15)} />
        <Ink px={1.4} />
      </mesh>
      {/* 頭 */}
      <RoundedBox args={[1.5, 1.14, 1.2]} radius={0.3} smoothness={5} position={[0, 0.86, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...clay(color)} />
        <Ink />
      </RoundedBox>
      {/* 臉：深色面板 */}
      <RoundedBox args={[1.12, 0.66, 0.08]} radius={0.16} smoothness={4} position={[0, 0.88, 0.585]}>
        <meshPhysicalMaterial {...clay(CLAY.plumDeep, 0.5)} />
      </RoundedBox>
      <group ref={eyes} position={[0, 0.92, 0.632]}>
        {[-0.24, 0.24].map((x) => (
          <mesh key={x} position={[x, 0, 0]}>
            <circleGeometry args={[0.11, 24]} />
            <meshBasicMaterial ref={x < 0 ? eyeMat : undefined} color={EYE[tone]} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {/* 嘴巴：一排小點 */}
      {[-0.12, 0, 0.12].map((x) => (
        <mesh key={x} position={[x, 0.7, 0.632]}>
          <circleGeometry args={[0.03, 10]} />
          <meshBasicMaterial color={EYE[tone]} toneMapped={false} />
        </mesh>
      ))}
      {/* 耳朵 */}
      {[-0.8, 0.8].map((x) => (
        <mesh key={x} position={[x, 0.86, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.2, 0.2, 0.14, 24]} />
          <meshPhysicalMaterial {...clay(CLAY.lav)} />
          <Ink px={1.3} />
        </mesh>
      ))}
      {/* 天線 */}
      <mesh position={[0, 1.58, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 0.32, 10]} />
        <meshPhysicalMaterial {...clay(CLAY.slate, 0.2)} />
      </mesh>
      <mesh position={[0, 1.78, 0]} castShadow>
        <sphereGeometry args={[0.13, 20, 20]} />
        <meshBasicMaterial ref={bulb} color={CLAY.yellow} toneMapped={false} />
        <Ink px={1.3} />
      </mesh>
    </group>
  )
}

/* ───────────── 文件 / 試算表：兩張立著的紙（處理中會輕輕翻動） ───────────── */

export function DocSheet({ variant = 'doc', busy = false, tone = 'idle' }: { variant?: 'doc' | 'sheet'; busy?: boolean; tone?: 'idle' | 'danger' | 'warn' | 'safe' }) {
  const front = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (front.current) front.current.rotation.x = busy ? -0.08 + Math.sin(clock.elapsedTime * 8) * 0.06 : -0.08
  })
  const head = tone === 'danger' ? CLAY.coral : tone === 'warn' ? CLAY.yellow : tone === 'safe' ? CLAY.green : variant === 'sheet' ? CLAY.greenDeep : CLAY.blue
  const W = 1.1
  const Hh = 1.42
  return (
    <group rotation={[0, Math.PI / 4, 0]}>
      {/* 後面那一張 */}
      <RoundedBox args={[W, Hh, 0.06]} radius={0.03} smoothness={2} position={[0.12, Hh / 2 + 0.04, -0.2]} rotation={[-0.08, 0, 0.04]} castShadow>
        <meshPhysicalMaterial {...clay(CLAY.cream, 0.1)} />
        <Ink px={1.4} />
      </RoundedBox>
      <group ref={front} position={[0, 0.02, 0]} rotation={[-0.08, 0, 0]}>
        <RoundedBox args={[W, Hh, 0.07]} radius={0.03} smoothness={2} position={[0, Hh / 2, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial {...clay(CLAY.white, 0.1)} />
          <Ink px={1.5} />
        </RoundedBox>
        {/* 標題列 */}
        <mesh position={[0, Hh - 0.2, 0.038]}>
          <planeGeometry args={[W - 0.2, 0.18]} />
          <meshBasicMaterial color={head} />
        </mesh>
        {variant === 'sheet' ? (
          // 試算表：格線
          <group position={[0, Hh / 2 - 0.12, 0.038]}>
            {[0, 1, 2, 3, 4].map((r) => (
              <mesh key={`r${r}`} position={[0, 0.36 - r * 0.2, 0.001]}>
                <planeGeometry args={[W - 0.2, 0.018]} />
                <meshBasicMaterial color={INK} transparent opacity={0.35} />
              </mesh>
            ))}
            {[-1, 0, 1].map((c) => (
              <mesh key={`c${c}`} position={[c * 0.26, -0.04, 0.001]}>
                <planeGeometry args={[0.018, 0.8]} />
                <meshBasicMaterial color={INK} transparent opacity={0.35} />
              </mesh>
            ))}
          </group>
        ) : (
          // 文件：幾行字
          <group position={[0, Hh / 2 - 0.1, 0.038]}>
            {[0.86, 0.7, 0.8, 0.5, 0.74].map((w, i) => (
              <mesh key={i} position={[-(W - 0.2) / 2 + (w * (W - 0.2)) / 2, 0.32 - i * 0.17, 0.001]}>
                <planeGeometry args={[w * (W - 0.2), 0.055]} />
                <meshBasicMaterial color={INK} transparent opacity={0.42} />
              </mesh>
            ))}
          </group>
        )}
        {/* 狀態標記：危險是驚嘆號、安全是打勾 */}
        {(tone === 'danger' || tone === 'safe') && (
          <group position={[W / 2 - 0.12, 0.22, 0.06]}>
            <mesh>
              <circleGeometry args={[0.2, 24]} />
              <meshBasicMaterial color={tone === 'danger' ? CLAY.red : CLAY.greenDeep} />
            </mesh>
            {tone === 'danger' ? (
              <>
                <mesh position={[0, 0.04, 0.002]}>
                  <planeGeometry args={[0.055, 0.17]} />
                  <meshBasicMaterial color={CLAY.white} />
                </mesh>
                <mesh position={[0, -0.1, 0.002]}>
                  <circleGeometry args={[0.032, 10]} />
                  <meshBasicMaterial color={CLAY.white} />
                </mesh>
              </>
            ) : (
              <>
                <mesh position={[-0.05, -0.03, 0.002]} rotation={[0, 0, 0.75]}>
                  <planeGeometry args={[0.05, 0.12]} />
                  <meshBasicMaterial color={CLAY.white} />
                </mesh>
                <mesh position={[0.035, 0.01, 0.002]} rotation={[0, 0, -0.65]}>
                  <planeGeometry args={[0.05, 0.22]} />
                  <meshBasicMaterial color={CLAY.white} />
                </mesh>
              </>
            )}
          </group>
        )}
      </group>
    </group>
  )
}

/* ───────────── 鑰匙（密鑰、token）：立在小底座上，使用中會慢慢轉 ───────────── */

export function KeyProp({ busy = false }: { busy?: boolean }) {
  const spin = useRef<THREE.Group>(null)
  useFrame((_, delta) => {
    if (spin.current) spin.current.rotation.y += Math.min(delta, 0.05) * (busy ? 2.6 : 0.5)
  })
  return (
    <group>
      <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.55, 0.6, 0.18, 36]} />
        <meshPhysicalMaterial {...clay(CLAY.cream, 0.15)} />
        <Ink px={1.4} />
      </mesh>
      <group ref={spin} position={[0, 0.18, 0]}>
        {/* 把手（圓環） */}
        <mesh position={[0, 1.18, 0]} castShadow>
          <torusGeometry args={[0.3, 0.11, 16, 36]} />
          <meshPhysicalMaterial {...clay(CLAY.yellowDeep, 0.5)} />
          <Ink px={1.4} />
        </mesh>
        {/* 鑰匙桿 */}
        <mesh position={[0, 0.5, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.075, 0.82, 16]} />
          <meshPhysicalMaterial {...clay(CLAY.yellowDeep, 0.5)} />
          <Ink px={1.3} />
        </mesh>
        {/* 鑰匙齒 */}
        {[0.18, 0.38].map((y, i) => (
          <mesh key={y} position={[0.13, y, 0]} castShadow>
            <boxGeometry args={[0.2, i === 0 ? 0.12 : 0.1, 0.1]} />
            <meshPhysicalMaterial {...clay(CLAY.yellowDeep, 0.5)} />
            <Ink px={1.2} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/* ───────────── 雲（雲端服務：一朵浮在底座上的雲） ───────────── */

export function CloudPuff({ busy = false, tone = 'idle' }: { busy?: boolean; tone?: 'idle' | 'danger' | 'warn' | 'safe' }) {
  const float = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (float.current) float.current.position.y = 0.95 + Math.sin(clock.elapsedTime * (busy ? 4 : 1.4)) * (busy ? 0.07 : 0.04)
  })
  // 雲本身一直是白的；狀態只染在底座上，不然整朵染綠會像花椰菜
  const base = tone === 'danger' ? CLAY.coral : tone === 'warn' ? CLAY.yellow : tone === 'safe' ? CLAY.green : CLAY.blue
  const stem = tone === 'danger' ? CLAY.coralDeep : tone === 'warn' ? CLAY.yellowDeep : tone === 'safe' ? CLAY.greenDeep : CLAY.blueDeep
  // 幾顆球疊成一朵雲
  const puffs: [number, number, number, number][] = [
    [0, 0.12, 0, 0.5],
    [-0.46, -0.04, 0.05, 0.36],
    [0.46, -0.04, -0.05, 0.38],
    [-0.2, 0.02, 0.3, 0.34],
    [0.22, 0.0, 0.28, 0.33],
    [0.05, -0.06, -0.3, 0.34],
  ]
  return (
    <group>
      <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.7, 0.76, 0.14, 36]} />
        <meshPhysicalMaterial {...clay(base, 0.15)} />
        <Ink px={1.4} />
      </mesh>
      {/* 底座到雲的細柱：雲是「連得到」的服務 */}
      <mesh position={[0, 0.45, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.62, 12]} />
        <meshPhysicalMaterial {...clay(stem, 0.2)} />
      </mesh>
      <group ref={float} position={[0, 0.95, 0]}>
        {puffs.map(([x, y, z, r], i) => (
          <mesh key={i} position={[x, y, z]} castShadow>
            <sphereGeometry args={[r, 24, 18]} />
            <meshPhysicalMaterial {...clay(CLAY.white, 0.35)} />
            <Ink px={1.3} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/* ───────────── 筆電（螢幕會依狀態換畫面） ───────────── */

export type ScreenState = 'page' | 'loading' | 'infected' | 'exec' | 'leak' | 'safe' | 'blocked' | 'mail' | 'locked' | 'dark'

function drawScreen(state: ScreenState): THREE.CanvasTexture {
  const W = 320
  const H = 200
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')!
  const bar = (color: string) => {
    x.fillStyle = color
    x.fillRect(0, 0, W, 34)
    x.fillStyle = 'rgba(255,255,255,.85)'
    for (let i = 0; i < 3; i++) {
      x.beginPath()
      x.arc(18 + i * 16, 17, 5, 0, Math.PI * 2)
      x.fill()
    }
  }
  const line = (y: number, w: number, color = '#d8d0c3', h = 10, lx = 22) => {
    x.fillStyle = color
    x.beginPath()
    x.roundRect(lx, y, w, h, 5)
    x.fill()
  }
  const page = () => {
    x.fillStyle = '#fffdf8'
    x.fillRect(0, 0, W, H)
    bar('#cbb8ef')
    line(50, 150, '#b9b0a2', 12)
    line(74, 270)
    line(94, 230)
  }
  const big = (txt: string, color: string, y = 128, px = 84) => {
    x.fillStyle = color
    x.font = `800 ${px}px "JetBrains Mono", monospace`
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillText(txt, W / 2, y)
  }
  switch (state) {
    case 'page':
      page()
      x.fillStyle = '#efe7fb'
      x.beginPath()
      x.roundRect(22, 122, 276, 56, 8)
      x.fill()
      line(138, 120, '#cbb8ef', 9, 36)
      line(156, 200, '#d8d0c3', 9, 36)
      break
    case 'loading':
      x.fillStyle = '#fffdf8'
      x.fillRect(0, 0, W, H)
      bar('#d8d0c3')
      for (let i = 0; i < 3; i++) {
        x.fillStyle = i === 1 ? '#6f6961' : '#b9b0a2'
        x.beginPath()
        x.arc(W / 2 - 30 + i * 30, 118, 9, 0, Math.PI * 2)
        x.fill()
      }
      break
    case 'infected':
      page()
      x.fillStyle = '#fbe0db'
      x.strokeStyle = '#e5604f'
      x.lineWidth = 3
      x.setLineDash([9, 6])
      x.beginPath()
      x.roundRect(22, 122, 276, 56, 8)
      x.fill()
      x.stroke()
      x.setLineDash([])
      big('</>', '#e5604f', 151, 30)
      break
    case 'exec':
      x.fillStyle = '#e5604f'
      x.fillRect(0, 0, W, H)
      bar('#b9402f')
      big('!', '#fffdf8', 122, 110)
      break
    case 'leak':
      x.fillStyle = '#e5604f'
      x.fillRect(0, 0, W, H)
      bar('#b9402f')
      // cookie 飛走
      x.fillStyle = '#f2d39a'
      x.beginPath()
      x.arc(118, 118, 38, 0, Math.PI * 2)
      x.fill()
      x.fillStyle = '#7a4a1c'
      for (const [dx, dy] of [
        [-12, -10],
        [12, -4],
        [-4, 12],
        [14, 16],
      ]) {
        x.beginPath()
        x.arc(118 + dx, 118 + dy, 5, 0, Math.PI * 2)
        x.fill()
      }
      big('→', '#fffdf8', 120, 70)
      x.textAlign = 'left'
      break
    case 'safe':
      page()
      x.fillStyle = '#dff0de'
      x.strokeStyle = '#84b65a'
      x.lineWidth = 3
      x.beginPath()
      x.roundRect(22, 122, 276, 56, 8)
      x.fill()
      x.stroke()
      big('✓', '#3f6b2b', 152, 40)
      break
    case 'blocked':
      page()
      x.fillStyle = '#dff0de'
      x.beginPath()
      x.roundRect(22, 122, 276, 56, 8)
      x.fill()
      big('CSP', '#3f6b2b', 152, 30)
      break
    case 'locked':
      page()
      x.fillStyle = '#fcf1cf'
      x.beginPath()
      x.roundRect(22, 122, 276, 56, 8)
      x.fill()
      big('HttpOnly', '#8a6410', 152, 24)
      break
    case 'mail':
      x.fillStyle = '#fffdf8'
      x.fillRect(0, 0, W, H)
      bar('#f6d778')
      x.fillStyle = '#fcf1cf'
      x.strokeStyle = '#1d1b18'
      x.lineWidth = 3
      x.beginPath()
      x.roundRect(60, 62, 200, 112, 10)
      x.fill()
      x.stroke()
      x.beginPath()
      x.moveTo(60, 66)
      x.lineTo(160, 130)
      x.lineTo(260, 66)
      x.stroke()
      break
    case 'dark':
      x.fillStyle = '#2b2733'
      x.fillRect(0, 0, W, H)
      line(40, 120, '#e5604f', 11)
      line(64, 210, '#8f86a3', 9)
      line(84, 170, '#8f86a3', 9)
      line(104, 240, '#e5604f', 9)
      line(124, 90, '#8f86a3', 9)
      break
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

export function Laptop({ screen = 'page', dark = false }: { screen?: ScreenState; dark?: boolean }) {
  const tex = useMemo(() => drawScreen(screen), [screen])
  useEffect(() => () => tex.dispose(), [tex])
  const shell = dark ? CLAY.slate : CLAY.white
  return (
    <group>
      {/* 底座 */}
      <RoundedBox args={[1.62, 0.11, 1.12]} radius={0.045} smoothness={3} position={[0, 0.055, 0]} castShadow>
        <meshPhysicalMaterial {...clay(shell, 0.2)} />
        <Ink px={1.4} />
      </RoundedBox>
      {/* 鍵盤 */}
      <mesh position={[0, 0.112, -0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.34, 0.5]} />
        <meshBasicMaterial color={dark ? '#2b2733' : CLAY.grey} />
      </mesh>
      <mesh position={[0, 0.112, 0.34]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.44, 0.2]} />
        <meshBasicMaterial color={dark ? '#3a3542' : CLAY.creamDeep} />
      </mesh>
      {/* 螢幕（以後緣為軸往後仰） */}
      <group position={[0, 0.1, -0.54]} rotation={[-0.26, 0, 0]}>
        <RoundedBox args={[1.62, 1.08, 0.075]} radius={0.035} smoothness={3} position={[0, 0.54, 0]} castShadow>
          <meshPhysicalMaterial {...clay(INK, 0.3)} />
          <Ink px={1.4} />
        </RoundedBox>
        <mesh position={[0, 0.55, 0.04]}>
          <planeGeometry args={[1.44, 0.9]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

/* ───────────── 角色（圓滾滾的小人） ───────────── */

export function Blob({ variant, mood = 'idle' }: { variant: 'victim' | 'attacker'; mood?: 'idle' | 'worried' | 'happy' }) {
  const g = useRef<THREE.Group>(null)
  const evil = variant === 'attacker'
  useFrame(({ clock }) => {
    if (!g.current) return
    const t = clock.elapsedTime * (evil ? 2.1 : 2.5) + (evil ? 1.3 : 0)
    g.current.position.y = Math.abs(Math.sin(t)) * 0.07
    g.current.scale.y = 1 + Math.sin(t * 2) * 0.025
  })
  const body = evil ? CLAY.plum : CLAY.peach
  return (
    <group ref={g}>
      <mesh position={[0, 0.5, 0]} scale={[1, 1.06, 1]} castShadow>
        <sphereGeometry args={[0.5, 40, 40]} />
        <meshPhysicalMaterial {...clay(body, 0.35)} />
        <Ink />
      </mesh>
      {/* 眼睛 */}
      {[-0.17, 0.17].map((x) => (
        <group key={x} position={[x, 0.6, 0.41]}>
          {evil ? (
            <>
              <mesh>
                <sphereGeometry args={[0.105, 20, 20]} />
                <meshBasicMaterial color="#fffdf8" />
              </mesh>
              <mesh position={[x > 0 ? -0.02 : 0.02, -0.01, 0.07]}>
                <sphereGeometry args={[0.052, 16, 16]} />
                <meshBasicMaterial color={INK} />
              </mesh>
            </>
          ) : (
            <>
              {/* 小美：黑豆眼 + 一點高光 */}
              <mesh scale={[1, mood === 'worried' ? 1.35 : 1.2, 0.6]}>
                <sphereGeometry args={[0.07, 18, 18]} />
                <meshBasicMaterial color={INK} />
              </mesh>
              <mesh position={[0.022, 0.03, 0.04]}>
                <sphereGeometry args={[0.022, 10, 10]} />
                <meshBasicMaterial color="#fffdf8" />
              </mesh>
            </>
          )}
          {/* 眉毛：壞人是倒八字，擔心時是八字 */}
          {(evil || mood === 'worried') && (
            <mesh position={[0, 0.15, 0.06]} rotation={[0, 0, (x > 0 ? 1 : -1) * (evil ? 0.5 : -0.4)]}>
              <boxGeometry args={[0.17, 0.045, 0.03]} />
              <meshBasicMaterial color={INK} />
            </mesh>
          )}
        </group>
      ))}
      {evil ? (
        <>
          {/* 小角 */}
          {[-0.24, 0.24].map((x) => (
            <mesh key={x} position={[x, 1.0, 0]} rotation={[0, 0, x > 0 ? -0.45 : 0.45]} castShadow>
              <coneGeometry args={[0.1, 0.26, 14]} />
              <meshPhysicalMaterial {...clay(CLAY.coralDeep, 0.4)} />
              <Ink px={1.4} />
            </mesh>
          ))}
          {/* 壞笑 */}
          <mesh position={[0, 0.4, 0.47]} rotation={[0.2, 0, Math.PI]}>
            <torusGeometry args={[0.1, 0.02, 8, 18, Math.PI]} />
            <meshBasicMaterial color="#fffdf8" />
          </mesh>
        </>
      ) : (
        <>
          {/* 腮紅 */}
          {[-0.3, 0.3].map((x) => (
            <mesh key={x} position={[x, 0.46, 0.385]} rotation={[0, x > 0 ? 0.6 : -0.6, 0]}>
              <circleGeometry args={[0.07, 20]} />
              <meshBasicMaterial color="#f08f80" transparent opacity={0.75} />
            </mesh>
          ))}
          {/* 嘴巴 */}
          <mesh position={[0, mood === 'worried' ? 0.36 : 0.42, 0.475]} rotation={[0.15, 0, mood === 'worried' ? 0 : Math.PI]}>
            <torusGeometry args={[0.075, 0.018, 8, 18, Math.PI]} />
            <meshBasicMaterial color={INK} />
          </mesh>
        </>
      )}
    </group>
  )
}

/* ───────────── 盾牌（防禦） ───────────── */

export function ShieldProp({ tone = 'green' }: { tone?: 'green' | 'yellow' }) {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (g.current) g.current.position.y = 0.78 + Math.sin(clock.elapsedTime * 2.2) * 0.05
  })
  const color = tone === 'green' ? CLAY.green : CLAY.yellow
  const shape = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0.62)
    s.bezierCurveTo(0.2, 0.52, 0.42, 0.5, 0.5, 0.46)
    s.lineTo(0.5, 0.02)
    s.bezierCurveTo(0.5, -0.32, 0.22, -0.52, 0, -0.64)
    s.bezierCurveTo(-0.22, -0.52, -0.5, -0.32, -0.5, 0.02)
    s.lineTo(-0.5, 0.46)
    s.bezierCurveTo(-0.42, 0.5, -0.2, 0.52, 0, 0.62)
    return s
  }, [])
  return (
    <group ref={g} position={[0, 0.78, 0]}>
      <mesh castShadow position={[0, 0, -0.11]}>
        <extrudeGeometry args={[shape, { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4, curveSegments: 16 }]} />
        <meshPhysicalMaterial {...clay(color, 0.4)} />
        <Ink />
      </mesh>
      {/* 打勾 */}
      <group position={[0, -0.02, 0.17]}>
        <mesh position={[-0.13, -0.07, 0]} rotation={[0, 0, 0.72]}>
          <boxGeometry args={[0.09, 0.24, 0.03]} />
          <meshBasicMaterial color="#fffdf8" />
        </mesh>
        <mesh position={[0.07, 0.03, 0]} rotation={[0, 0, -0.65]}>
          <boxGeometry args={[0.09, 0.46, 0.03]} />
          <meshBasicMaterial color="#fffdf8" />
        </mesh>
      </group>
    </group>
  )
}

/* ───────────── 封包（token） ───────────── */

export function TokenMesh({ kind }: { kind: TokenKind }) {
  switch (kind) {
    case 'malicious':
      return (
        <group>
          <mesh castShadow>
            <sphereGeometry args={[0.2, 24, 24]} />
            <meshPhysicalMaterial {...clay(CLAY.red, 0.4)} />
            <Ink px={1.4} />
          </mesh>
          {/* 病毒般的小刺 */}
          {[
            [1, 0, 0],
            [-1, 0, 0],
            [0, 1, 0],
            [0, -1, 0],
            [0, 0, 1],
            [0, 0, -1],
          ].map(([x, y, z], i) => (
            <mesh key={i} position={[x * 0.23, y * 0.23, z * 0.23]} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, z))}>
              <coneGeometry args={[0.07, 0.16, 10]} />
              <meshPhysicalMaterial {...clay(CLAY.coralDeep, 0.3)} />
            </mesh>
          ))}
        </group>
      )
    case 'cookie':
      return (
        <group rotation={[0.5, 0, 0.2]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.27, 0.27, 0.1, 28]} />
            <meshPhysicalMaterial {...clay('#e2b574', 0.2)} />
            <Ink px={1.4} />
          </mesh>
          {[
            [0.1, 0.08],
            [-0.12, 0.02],
            [0.02, -0.13],
            [-0.05, 0.14],
            [0.14, -0.06],
          ].map(([x, z], i) => (
            <mesh key={i} position={[x, 0.055, z]}>
              <sphereGeometry args={[0.035, 10, 10]} />
              <meshBasicMaterial color="#6b3f17" />
            </mesh>
          ))}
        </group>
      )
    case 'mail':
      return (
        <group rotation={[0.35, 0.3, 0]}>
          <RoundedBox args={[0.5, 0.34, 0.07]} radius={0.03} smoothness={2} castShadow>
            <meshPhysicalMaterial {...clay(CLAY.white, 0.2)} />
            <Ink px={1.4} />
          </RoundedBox>
          <mesh position={[0, 0.02, 0.04]}>
            <circleGeometry args={[0.07, 16]} />
            <meshBasicMaterial color={CLAY.red} />
          </mesh>
        </group>
      )
    case 'layers':
      return (
        <group rotation={[0.28, 0, 0.16]}>
          {[CLAY.blue, CLAY.lav, CLAY.green].map((c, i) => (
            <RoundedBox key={c} args={[0.46, 0.06, 0.34]} radius={0.025} smoothness={2} position={[0, -0.12 + i * 0.12, 0]} castShadow>
              <meshPhysicalMaterial {...clay(c, 0.3)} />
              <Ink px={1.2} />
            </RoundedBox>
          ))}
        </group>
      )
    case 'frame':
      return (
        <group rotation={[0.3, 0.35, 0]}>
          <RoundedBox args={[0.52, 0.38, 0.06]} radius={0.03} smoothness={2} castShadow>
            <meshPhysicalMaterial {...clay(CLAY.white, 0.2)} />
            <Ink px={1.3} />
          </RoundedBox>
          <mesh position={[0, 0.11, 0.032]}>
            <planeGeometry args={[0.44, 0.08]} />
            <meshBasicMaterial color={CLAY.yellow} />
          </mesh>
          <mesh position={[-0.12, -0.05, 0.032]}>
            <planeGeometry args={[0.16, 0.16]} />
            <meshBasicMaterial color={CLAY.lav} />
          </mesh>
          <mesh position={[0.1, -0.08, 0.032]}>
            <planeGeometry args={[0.17, 0.06]} />
            <meshBasicMaterial color={CLAY.orange} />
          </mesh>
        </group>
      )
    case 'secret':
      return (
        <group rotation={[0.3, 0, 0.5]}>
          <mesh position={[0, 0.14, 0]} castShadow>
            <torusGeometry args={[0.11, 0.045, 12, 24]} />
            <meshPhysicalMaterial {...clay(CLAY.yellowDeep, 0.5)} />
            <Ink px={1.2} />
          </mesh>
          <mesh position={[0, -0.1, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 0.32, 10]} />
            <meshPhysicalMaterial {...clay(CLAY.yellowDeep, 0.5)} />
            <Ink px={1.1} />
          </mesh>
          <mesh position={[0.06, -0.2, 0]}>
            <boxGeometry args={[0.09, 0.06, 0.05]} />
            <meshPhysicalMaterial {...clay(CLAY.yellowDeep, 0.5)} />
          </mesh>
        </group>
      )
    case 'file':
      return (
        <group rotation={[0.3, 0.35, 0]}>
          <RoundedBox args={[0.36, 0.46, 0.05]} radius={0.02} smoothness={2} castShadow>
            <meshPhysicalMaterial {...clay(CLAY.white, 0.2)} />
            <Ink px={1.3} />
          </RoundedBox>
          <mesh position={[0, 0.15, 0.027]}>
            <planeGeometry args={[0.26, 0.06]} />
            <meshBasicMaterial color={CLAY.greenDeep} />
          </mesh>
          {[0.04, -0.06, -0.16].map((y) => (
            <mesh key={y} position={[0, y, 0.027]}>
              <planeGeometry args={[0.26, 0.03]} />
              <meshBasicMaterial color={INK} transparent opacity={0.4} />
            </mesh>
          ))}
        </group>
      )
    case 'task':
      return (
        <RoundedBox args={[0.36, 0.36, 0.36]} radius={0.08} smoothness={3} castShadow>
          <meshPhysicalMaterial {...clay(CLAY.yellow, 0.4)} />
          <Ink px={1.4} />
        </RoundedBox>
      )
    case 'micro':
      return (
        <RoundedBox args={[0.27, 0.27, 0.27]} radius={0.07} smoothness={3} castShadow>
          <meshPhysicalMaterial {...clay(CLAY.lav, 0.4)} />
          <Ink px={1.3} />
        </RoundedBox>
      )
    case 'empty':
      return (
        <mesh>
          <sphereGeometry args={[0.2, 20, 20]} />
          <meshPhysicalMaterial {...clay(CLAY.grey, 0.1)} transparent opacity={0.45} />
          <Ink px={1.4} />
        </mesh>
      )
    default: {
      const color = kind === 'request' ? CLAY.orange : CLAY.green
      return (
        <mesh castShadow>
          <sphereGeometry args={[0.2, 24, 24]} />
          <meshPhysicalMaterial {...clay(color, 0.45)} />
          <Ink px={1.4} />
        </mesh>
      )
    }
  }
}
