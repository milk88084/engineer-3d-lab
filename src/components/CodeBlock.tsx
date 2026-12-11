import type { ReactNode } from 'react'

export type CodeLang = 'html' | 'js' | 'http' | 'css' | 'sql' | 'json' | 'yaml' | 'sh' | 'text'
export type MarkTone = 'danger' | 'safe' | 'warn' | 'info'

export interface CodeMark {
  /** 要標示的字串（會標示所有出現的位置） */
  text: string
  tone: MarkTone
}

interface Rule {
  re: RegExp
  /** 第 n 個擷取群組對應的 class */
  classes: string[]
}

const RULES: Partial<Record<CodeLang, Rule>> = {
  html: {
    re: /(<!--[\s\S]*?-->)|(<\/?[A-Za-z][\w:-]*|\/?>)|("[^"\n]*"|'[^'\n]*')|([A-Za-z_:@][\w:.-]*)(?==)/g,
    classes: ['tok-c', 'tok-t', 'tok-s', 'tok-a'],
  },
  js: {
    re: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\b(const|let|var|function|return|if|else|for|while|new|await|async|import|from|export|default|class|extends|try|catch|throw|typeof|null|undefined|true|false|this|of|in)\b|\b(\d+(?:\.\d+)?)\b/g,
    classes: ['tok-c', 'tok-s', 'tok-k', 'tok-n'],
  },
  css: {
    re: /(\/\*[\s\S]*?\*\/)|("[^"\n]*"|'[^'\n]*')|([a-z-]+)(?=\s*:)|(#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|em|rem|%|s|ms|vh|vw|deg)?\b)/g,
    classes: ['tok-c', 'tok-s', 'tok-a', 'tok-n'],
  },
  http: {
    re: /(^#[^\n]*)|(^(?:GET|POST|PUT|PATCH|DELETE|OPTIONS|HTTP\/\d(?:\.\d)?)[^\n]*)|(^[A-Za-z][A-Za-z-]*:)/gm,
    classes: ['tok-c', 'tok-k', 'tok-a'],
  },
  sql: {
    re: /(--[^\n]*)|('(?:''|[^'\n])*')|\b(SELECT|FROM|WHERE|AND|OR|INSERT|INTO|VALUES|UPDATE|SET|DELETE|UNION|ORDER|BY|LIMIT|LIKE|NOT|NULL)\b|\b(\d+)\b/gi,
    classes: ['tok-c', 'tok-s', 'tok-k', 'tok-n'],
  },
  json: {
    re: /("(?:\\.|[^"\\\n])*")(?=\s*:)|("(?:\\.|[^"\\\n])*")|\b(true|false|null)\b|(-?\b\d+(?:\.\d+)?\b)/g,
    classes: ['tok-a', 'tok-s', 'tok-k', 'tok-n'],
  },
  yaml: {
    re: /(#[^\n]*)|^(\s*-?\s*[\w.$-]+)(?=:)|("[^"\n]*"|'[^'\n]*')|(\$\{\{[^}\n]*\}\})/gm,
    classes: ['tok-c', 'tok-a', 'tok-s', 'tok-k'],
  },
  // .env、設定檔、終端機指令
  sh: {
    re: /(^#[^\n]*|\s#\s[^\n]*)|^([A-Za-z_][A-Za-z0-9_]*)(?==)|("[^"\n]*"|'[^'\n]*')|\b(npm|npx|git|curl|export|docker|ssh)\b/gm,
    classes: ['tok-c', 'tok-a', 'tok-s', 'tok-k'],
  },
}

function tokenize(text: string, lang: CodeLang, keyPrefix: string): ReactNode[] {
  const rule = RULES[lang]
  if (!rule) return [text]
  const out: ReactNode[] = []
  const re = new RegExp(rule.re.source, rule.re.flags)
  let last = 0
  let m: RegExpExecArray | null
  let n = 0
  while ((m = re.exec(text)) !== null) {
    if (m[0].length === 0) {
      re.lastIndex++
      continue
    }
    if (m.index > last) out.push(text.slice(last, m.index))
    let cls = ''
    for (let g = 1; g < m.length; g++) {
      if (m[g] !== undefined) {
        cls = rule.classes[g - 1] ?? ''
        break
      }
    }
    out.push(
      <span key={`${keyPrefix}-${n++}`} className={cls}>
        {m[0]}
      </span>,
    )
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

interface Segment {
  text: string
  tone?: MarkTone
}

function splitByMarks(code: string, marks: CodeMark[]): Segment[] {
  const valid = marks.filter((m) => m.text.length > 0)
  if (valid.length === 0) return [{ text: code }]
  const segs: Segment[] = []
  let pos = 0
  while (pos < code.length) {
    let best = -1
    let bestMark: CodeMark | null = null
    for (const mk of valid) {
      const i = code.indexOf(mk.text, pos)
      if (i !== -1 && (best === -1 || i < best || (i === best && mk.text.length > (bestMark?.text.length ?? 0)))) {
        best = i
        bestMark = mk
      }
    }
    if (best === -1 || !bestMark) {
      segs.push({ text: code.slice(pos) })
      break
    }
    if (best > pos) segs.push({ text: code.slice(pos, best) })
    segs.push({ text: bestMark.text, tone: bestMark.tone })
    pos = best + bestMark.text.length
  }
  return segs
}

/** 把程式碼轉成帶語法色彩與重點標示的節點（可單獨用在自訂的 <pre> 裡） */
export function renderCode(code: string, lang: CodeLang = 'text', marks: CodeMark[] = []): ReactNode[] {
  const segs = splitByMarks(code, marks)
  return segs.map((s, i) =>
    s.tone ? (
      <mark key={`m${i}`} className={s.tone}>
        {s.text}
      </mark>
    ) : (
      <span key={`s${i}`}>{tokenize(s.text, lang, `t${i}`)}</span>
    ),
  )
}

interface CodeBlockProps {
  code: string
  title?: ReactNode
  lang?: CodeLang
  marks?: CodeMark[]
  /** 不自動換行（改為水平捲動） */
  nowrap?: boolean
  maxHeight?: number
  className?: string
  right?: ReactNode
}

export function CodeBlock({ code, title, lang = 'text', marks, nowrap, maxHeight, className, right }: CodeBlockProps) {
  return (
    <div className={`code${nowrap ? ' nowrap' : ''}${className ? ` ${className}` : ''}`}>
      {(title || right) && (
        <div className="code-head">
          <span className="code-title">{title}</span>
          <span>{right ?? lang.toUpperCase()}</span>
        </div>
      )}
      <pre style={maxHeight ? { maxHeight } : undefined}>{renderCode(code, lang, marks)}</pre>
    </div>
  )
}
