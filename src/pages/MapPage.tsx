import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Line, RoundedBox } from '@react-three/drei'
import { ClayStage } from '../clay/ClayStage'
import type { FitPoint } from '../clay/ClayStage'
import { CLAY, INK, clay } from '../clay/palette'
import { Blob, Ink } from '../clay/parts'
import { Pin, createPinRegistry } from '../clay/pins'
import { IconArrowRight, IconBook, IconCheck, IconFlag, IconFlask, IconLock } from '../components/icons'
import { COURSE, JOURNEY, findItem } from '../course/registry'
import { resetProgress, useProgress } from '../course/progress'
import '../styles/page.css'
import { AppShell } from '../shell/AppShell'
import './map.css'

const SQ = Math.SQRT1_2
const world = (u: number, y: number, w: number): [number, number, number] => [SQ * (u + w), y, SQ * (w - u)]

interface Stop {
  id: string
  title: string
  blurb?: string
  path?: string
  kind: 'learn' | 'lab' | 'locked'
  u: number
  w: number
}

/** 蛇形路徑：從下往上繞，一排四站，奇數排反向——站數變多也能自動排好。
 *  左右間距要比最長的站名寬，站名才不會黏在一起。 */
const GAP = 3.05
const ROW_H = 1.95
const PER_ROW = 4
function snakeSlots(n: number): [number, number][] {
  const rows = Math.max(1, Math.ceil(n / PER_ROW))
  const mid = ((rows - 1) * ROW_H) / 2
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / PER_ROW)
    const within = i % PER_ROW
    // 這一排實際有幾站（最後一排可能不滿）：讓它置中
    const inRow = Math.min(PER_ROW, n - row * PER_ROW)
    const col = row % 2 === 0 ? within : inRow - 1 - within
    const u = (col - (inRow - 1) / 2) * GAP
    const w = mid - row * ROW_H
    return [u, w] as [number, number]
  })
}

function buildStops(): Stop[] {
  const planned = COURSE.learn.flatMap((c) => c.items).filter((i) => !i.path)
  const slots = snakeSlots(JOURNEY.length + planned.length)
  const ready: Stop[] = JOURNEY.map((id, i) => {
    const f = findItem(id)!
    return { id, title: f.item.title, blurb: f.item.blurb, path: f.item.path, kind: f.mode === 'lab' ? 'lab' : 'learn', u: slots[i][0], w: slots[i][1] }
  })
  const locked: Stop[] = planned.slice(0, slots.length - ready.length).map((it, k) => {
    const [u, w] = slots[ready.length + k]
    return { id: it.id, title: it.title, kind: 'locked', u, w }
  })
  return [...ready, ...locked]
}

/* ───────── 3D ───────── */

function StopTile({
  stop,
  done,
  current,
  hovered,
  onHover,
  onPick,
}: {
  stop: Stop
  done: boolean
  current: boolean
  hovered: boolean
  onHover: (id: string | null) => void
  onPick: (stop: Stop) => void
}) {
  const g = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const ringMat = useRef<THREE.MeshBasicMaterial>(null)
  const locked = stop.kind === 'locked'
  const color = locked ? CLAY.grey : stop.kind === 'lab' ? CLAY.yellow : done ? CLAY.greenDeep : CLAY.green
  useFrame(({ clock }, delta) => {
    if (g.current) g.current.position.y = THREE.MathUtils.damp(g.current.position.y, hovered && !locked ? 0.16 : 0, 12, delta)
    if (ring.current && ringMat.current) {
      ring.current.visible = current
      const k = (clock.elapsedTime * 0.8) % 1
      ring.current.scale.setScalar(1 + k * 0.35)
      ringMat.current.opacity = (1 - k) * 0.8
    }
  })
  return (
    <group
      position={[stop.u, 0, stop.w]}
      onPointerOver={(e) => {
        e.stopPropagation()
        if (!locked) onHover(stop.id)
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e) => {
        e.stopPropagation()
        if (!locked) onPick(stop)
      }}
    >
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} visible={false}>
        <ringGeometry args={[1.35, 1.46, 48]} />
        <meshBasicMaterial ref={ringMat} color={INK} transparent opacity={0.6} depthWrite={false} />
      </mesh>
      <group ref={g}>
        <RoundedBox args={[1.9, locked ? 0.3 : 0.52, 1.9]} radius={locked ? 0.13 : 0.2} smoothness={4} position={[0, locked ? 0.15 : 0.26, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial {...clay(color, locked ? 0.05 : 0.3)} />
          <Ink />
        </RoundedBox>
        {/* 實驗關卡：上面放一顆「神秘方塊」 */}
        {stop.kind === 'lab' && <LabBox />}
      </group>
    </group>
  )
}

function LabBox() {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!g.current) return
    g.current.position.y = 1.12 + Math.sin(clock.elapsedTime * 2.2) * 0.07
    g.current.rotation.y = Math.sin(clock.elapsedTime * 0.9) * 0.35
  })
  return (
    <group ref={g} position={[0, 1.12, 0]}>
      <RoundedBox args={[0.9, 0.9, 0.9]} radius={0.14} smoothness={4} castShadow>
        <meshPhysicalMaterial {...clay(CLAY.yellowDeep, 0.5)} />
        <Ink />
      </RoundedBox>
    </group>
  )
}

function Mascot({ at }: { at: [number, number] }) {
  const g = useRef<THREE.Group>(null)
  const pos = useRef(new THREE.Vector3(at[0], 0.52, at[1]))
  useFrame((_, delta) => {
    if (!g.current) return
    // 換到新的一格時，滑過去
    pos.current.x = THREE.MathUtils.damp(pos.current.x, at[0], 5, delta)
    pos.current.z = THREE.MathUtils.damp(pos.current.z, at[1], 5, delta)
    g.current.position.copy(pos.current)
  })
  return (
    <group ref={g} rotation={[0, 0, 0]}>
      <Blob variant="victim" />
    </group>
  )
}

function Scene({
  stops,
  done,
  currentId,
  hovered,
  onHover,
  onPick,
}: {
  stops: Stop[]
  done: string[]
  currentId: string | null
  hovered: string | null
  onHover: (id: string | null) => void
  onPick: (stop: Stop) => void
}) {
  const current = stops.find((s) => s.id === currentId)
  return (
    <group rotation={[0, Math.PI / 4, 0]}>
      {stops.slice(0, -1).map((s, i) => {
        const n = stops[i + 1]
        const dashed = n.kind === 'locked'
        return (
          <Line
            key={s.id}
            points={[
              [s.u, 0.03, s.w],
              [n.u, 0.03, n.w],
            ]}
            color={dashed ? '#b9ae9d' : INK}
            lineWidth={dashed ? 1.6 : 2.4}
            dashed={dashed}
            dashSize={0.2}
            gapSize={0.16}
          />
        )
      })}
      {stops.map((s) => (
        <StopTile key={s.id} stop={s} done={done.includes(s.id)} current={s.id === currentId} hovered={hovered === s.id} onHover={onHover} onPick={onPick} />
      ))}
      {current && current.kind !== 'lab' && <Mascot at={[current.u, current.w]} />}
    </group>
  )
}

/* ───────── 頁面 ───────── */

export default function MapPage() {
  const navigate = useNavigate()
  const { done } = useProgress()
  const stops = useMemo(buildStops, [])
  const registry = useMemo(() => createPinRegistry(), [])
  const [hovered, setHovered] = useState<string | null>(null)

  const ready = stops.filter((s) => s.kind !== 'locked')
  const current = ready.find((s) => !done.includes(s.id)) ?? null
  const finished = ready.filter((s) => done.includes(s.id)).length
  const allDone = finished === ready.length

  const fit = useMemo<FitPoint[]>(
    () =>
      stops.map((s) => {
        const [x, , z] = world(s.u, 0, s.w)
        return { x, z, r: 1.5, h: 1.6 }
      }),
    [stops],
  )

  const focus = (hovered ? stops.find((s) => s.id === hovered) : null) ?? current ?? ready[0]

  return (
    <AppShell mode="map">
      <section className="col-center panel lesson">
        <header className="lesson-head">
          <div className="lesson-head-text">
            <div className="crumb">看見原理 / 學習地圖</div>
            <h1 className="lesson-title">學習地圖</h1>
            <p className="lesson-sub">沿著路徑往前走：綠色是 3D 劇情課，黃色是換你動手的實驗。</p>
          </div>
          <div className="lesson-meta">
            <span className="pill green">
              <IconFlag size={12} /> 已完成 {finished} / {ready.length}
            </span>
          </div>
        </header>

        <div className="stage card">
          <ClayStage
            fit={fit}
            registry={registry}
            // 下方要留給最下面一排的站名，以及左下角的圖例，才不會疊在一起
            pad={{ top: 44, bottom: 74, left: 36, right: 36 }}
            maxZoom={66}
            className={hovered ? 'hovering' : undefined}
            ariaLabel="學習地圖"
            overlay={
              <>
                {stops.map((s, i) => {
                  const isDone = done.includes(s.id)
                  const locked = s.kind === 'locked'
                  return (
                    // 規劃中的站：站名放在方塊後面（畫面上方），不會垂到下一排的方塊上
                    <Pin
                      key={s.id}
                      id={`stop-${s.id}`}
                      at={locked ? world(s.u, 0.3, s.w - 0.95) : world(s.u, 0, s.w + 1.25)}
                      className={`pin-stop${locked ? ' locked' : ''}${hovered === s.id ? ' hot' : ''}${isDone ? ' done' : ''}`}
                    >
                      {locked ? (
                        <span>
                          <IconLock size={11} /> {s.title}
                        </span>
                      ) : (
                        <Link to={s.path!} onMouseEnter={() => setHovered(s.id)} onMouseLeave={() => setHovered(null)}>
                          <b>{isDone ? <IconCheck size={11} /> : i + 1}</b>
                          {s.title}
                        </Link>
                      )}
                    </Pin>
                  )
                })}
                {current && (
                  <Pin id="map-bubble" at={world(current.u, current.kind === 'lab' ? 2.1 : 1.75, current.w)} className="pin-bubble" key={current.id}>
                    {finished === 0 ? '從這裡開始！' : '下一站在這裡'}
                  </Pin>
                )}
                <div className="stage-legend">
                  <span>
                    <i style={{ background: CLAY.green }} />
                    3D 劇情課
                  </span>
                  <span>
                    <i style={{ background: CLAY.yellow }} />
                    實驗
                  </span>
                  <span>
                    <i style={{ background: CLAY.grey }} />
                    規劃中
                  </span>
                </div>
                <div className="stage-hint">點任一格直接前往</div>
              </>
            }
          >
            <Scene stops={stops} done={done} currentId={current?.id ?? null} hovered={hovered} onHover={setHovered} onPick={(s) => s.path && navigate(s.path)} />
          </ClayStage>
        </div>
      </section>

      <aside className="col-right">
        <section className="step panel">
          <div className="step-scroll">
            <div className="step-top">
              <span className="step-no">{allDone ? '全部完成' : hovered ? '這一站' : '下一站'}</span>
              <span className={`pill sm ${focus.kind === 'lab' ? 'yellow' : 'green'}`}>{focus.kind === 'lab' ? '實驗' : '3D 課'}</span>
            </div>
            <div className="step-body rise" key={focus.id}>
              <h2 className="step-title">{focus.title}</h2>
              <div className="step-text">
                <p>{focus.blurb}</p>
              </div>
            </div>

            <ol className="map-list">
              {ready.map((s, i) => {
                const isDone = done.includes(s.id)
                return (
                  <li key={s.id}>
                    <Link to={s.path!} className={`map-row${s.id === current?.id ? ' current' : ''}${isDone ? ' done' : ''}`} onMouseEnter={() => setHovered(s.id)} onMouseLeave={() => setHovered(null)}>
                      <span className="map-no">{isDone ? <IconCheck size={11} /> : i + 1}</span>
                      <span className="map-name">{s.title}</span>
                      {s.kind === 'lab' ? <IconFlask size={13} /> : <IconBook size={13} />}
                    </Link>
                  </li>
                )
              })}
            </ol>
          </div>
          <div className="step-nav">
            <div className="step-nav-row">
              <Link to={(allDone ? ready[0] : focus).path!} className="key primary lg step-next">
                <span>{allDone ? '從頭再看一次' : `開始：${focus.title}`}</span>
                <IconArrowRight size={15} />
              </Link>
            </div>
            {finished > 0 && (
              <button type="button" className="map-reset" onClick={resetProgress}>
                重設學習進度
              </button>
            )}
          </div>
        </section>
      </aside>
    </AppShell>
  )
}
