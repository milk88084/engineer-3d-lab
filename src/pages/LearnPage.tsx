import { Navigate, useParams } from 'react-router-dom'
import { findItem } from '../course/registry'
import { SimLesson } from '../lesson/SimLesson'
import type { SimLessonData } from '../lesson/SimLesson'
import { AppShell } from '../shell/AppShell'
import { cors } from '../topics/cors/lesson'
import { csrf } from '../topics/csrf/lesson'
import { sqli } from '../topics/sqli/lesson'
import { eventLoop } from '../topics/eventloop/lesson'
import { httpCache } from '../topics/network/httpCache'
import { urlToPage } from '../topics/network/urlToPage'
import { renderPipeline } from '../topics/rendering/lesson'
import { xssDefense } from '../topics/xss/lessons/defense'
import { xssDom } from '../topics/xss/lessons/dom'
import { xssReflected } from '../topics/xss/lessons/reflected'
import { xssStored } from '../topics/xss/lessons/stored'

/** 課程 id → 課程內容。新增一堂課：寫好 SimLessonData 後在這裡掛上去 */
const LESSONS: Record<string, SimLessonData> = {
  'xss-stored': xssStored,
  'xss-reflected': xssReflected,
  'xss-dom': xssDom,
  'xss-defense': xssDefense,
  csrf,
  sqli,
  cors,
  'render-pipeline': renderPipeline,
  'event-loop': eventLoop,
  'url-to-page': urlToPage,
  'http-cache': httpCache,
}

/** 「學習」模式：依網址上的課程 id 顯示對應的課 */
export default function LearnPage() {
  const { id = '' } = useParams()
  const lesson = LESSONS[id]
  if (!lesson) return <Navigate to="/learn/xss-stored" replace />
  const found = findItem(id)

  return (
    <AppShell mode="learn" activeId={id} layout="fill" crumb={found ? `${found.chapter.no}. ${found.chapter.title}` : undefined} title={lesson.title}>
      {/* key：換課時整個重來 */}
      <SimLesson key={id} data={lesson} />
    </AppShell>
  )
}
