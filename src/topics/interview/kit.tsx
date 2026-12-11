import type { ReactNode } from 'react'
import { IconSpark, IconUser } from '../../components/icons'
import { Win } from '../../real/panels'
import type { Answer } from './answers'
import './interview.css'

/* ═══════════════════════════════════════════════════════════════
   「面試這樣答」的畫面：
     AnswerCard  —— 左邊的提詞卡：可能被問的題目 + 30 秒版本（一句一句出現）
     ExampleCard —— 右邊：自己的真實例子（沒有就顯示「待補」）
     FollowCard  —— 右邊：可能被追問
   ═══════════════════════════════════════════════════════════════ */

export function AnswerCard({ a, shown, keysOn }: { a: Answer; /** 已經出現幾句 */ shown: number; keysOn: boolean }) {
  return (
    <Win title="面試這樣答" icon={<IconSpark size={14} />} chip="30 秒版本" chipTone="green">
      <div className="ia">
        <div className="ia-q">
          <span>面試官可能問</span>
          <p>「{a.q}」</p>
        </div>
        {a.noExp && (
          <div className="ia-honest">
            <b>先照實說</b>
            {a.noExp}
          </div>
        )}
        <ol className="ia-say">
          {a.say.map((s, i) => (
            <li key={i} className={i < shown ? 'on' : ''}>
              <i>{i + 1}</i>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        <div className={`ia-keys${keysOn ? ' on' : ''}`}>
          <span>記得講到</span>
          {a.keys.map((k) => (
            <em key={k}>{k}</em>
          ))}
        </div>
      </div>
    </Win>
  )
}

export function ExampleCard({ a, on }: { a: Answer; on: boolean }) {
  const ex = a.example
  return (
    <Win title="我的例子" icon={<IconUser size={14} />} chip={ex ? '真的做過' : '待補'} chipTone={ex ? 'green' : 'yellow'}>
      <div className={`ia-ex${on ? ' on' : ''}${ex ? '' : ' todo'}`}>
        {ex ? (
          <>
            <b>{ex.title}</b>
            <p>{ex.how}</p>
          </>
        ) : (
          <>
            <b>還沒有例子</b>
            <p>想一個你真的做過、和這題有關的經驗補在這裡。真的沒有，就照實說「沒有實作經驗」，再把概念講清楚——不要硬湊。</p>
          </>
        )}
      </div>
    </Win>
  )
}

export function FollowCard({ q, children, on }: { q: string; children: ReactNode; on: boolean }) {
  return (
    <Win title="可能被追問" icon={<IconSpark size={14} />} chip="追問" chipTone="lav">
      <div className={`ia-follow${on ? ' on' : ''}`}>
        <b>「{q}」</b>
        <p>{children}</p>
      </div>
    </Win>
  )
}
