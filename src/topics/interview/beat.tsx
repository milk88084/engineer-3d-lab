import type { Beat, BeatScene } from '../../lesson/SimLesson'
import { Column, Stack } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import { ANSWERS } from './answers'
import { AnswerCard, ExampleCard, FollowCard } from './kit'

/** 每一句出現的間隔（秒） */
const STEP = 1.5
const FIRST = 0.8

/**
 * 每堂課的最後一幕「面試這樣答」。
 * 內容寫在 answers.tsx（依課程 id），這裡只負責排版與出場順序；
 * 3D 舞台沿用這堂課的節點（由課程傳進來，通常是「都安全了」的狀態）。
 */
export function answerBeat(id: string, opts: { nodes: BeatScene['nodes']; links?: CanvasLink[] }): Beat {
  const a = ANSWERS[id]
  if (!a) throw new Error(`answers.tsx 沒有「${id}」的面試回答`)
  const n = a.say.length
  const keysAt = FIRST + n * STEP
  const exAt = keysAt + 0.5
  return {
    id: 'answer',
    label: '面試這樣答',
    title: `面試這樣答：${a.q}`,
    text: a.noExp ? (
      <>
        這題沒有實作經驗：<strong>先照實說，再把概念講清楚</strong>。主管看的是概念對不對，不是有沒有做過。不用背稿，照這個順序用自己的話講一遍。
      </>
    ) : (
      <>
        先講<strong>一句結論</strong>，再講怎麼做，最後用<strong>一個真的做過的例子</strong>收尾。不用背稿，照這個順序用自己的話講一遍。
      </>
    ),
    duration: exAt + 0.8,
    hold: 6,
    scene: (t) => {
      const shown = Array.from({ length: n }, (_, i) => FIRST + i * STEP).filter((s) => t.at(s)).length
      const exOn = t.at(exAt)
      return {
        cols: [0.5, 0.15, 0.35],
        left: <Stack items={[{ id: 'answer', node: <AnswerCard a={a} shown={shown} keysOn={t.at(keysAt)} /> }]} />,
        right: (
          <Column
            items={[
              { id: 'ex', grow: 1, node: <ExampleCard a={a} on={exOn} /> },
              ...(a.follow
                ? [
                    {
                      id: 'follow',
                      grow: 0.8,
                      node: (
                        <FollowCard q={a.follow.q} on={t.at(exAt + 0.6)}>
                          {a.follow.a}
                        </FollowCard>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        ),
        nodes: opts.nodes,
        links: opts.links,
        cursor: null,
      }
    },
  }
}
