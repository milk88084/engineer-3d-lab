import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { chapterEntry, currentChapterId } from './course/current'
import type { Mode } from './course/registry'

// 每個模式各自打包，進到該頁才載入
const OverviewPage = lazy(() => import('./pages/OverviewPage'))
const LearnPage = lazy(() => import('./pages/LearnPage'))
const LabPage = lazy(() => import('./pages/LabPage'))
const NotesPage = lazy(() => import('./pages/NotesPage'))

/** 沒指定哪一項（例如 #/learn）：接著目前的課程、上次看到的地方 */
function Resume({ mode }: { mode: Mode }) {
  return <Navigate to={chapterEntry(currentChapterId(), mode)} replace />
}

function Loading() {
  return (
    <div className="boot">
      <span />
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/learn" element={<Resume mode="learn" />} />
          <Route path="/lab" element={<Resume mode="lab" />} />
          <Route path="/notes" element={<Resume mode="notes" />} />
          <Route path="/learn/:id" element={<LearnPage />} />
          <Route path="/lab/:id" element={<LabPage />} />
          <Route path="/notes/:id" element={<NotesPage />} />
          {/* 舊網址 */}
          <Route path="/security/xss" element={<Navigate to="/learn/xss-stored" replace />} />
          <Route path="/browser/rendering" element={<Navigate to="/learn/render-pipeline" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </HashRouter>
  )
}
