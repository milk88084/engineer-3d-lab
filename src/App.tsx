import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'

// 每個模式各自打包，進到該頁才載入
const MapPage = lazy(() => import('./pages/MapPage'))
const LearnPage = lazy(() => import('./pages/LearnPage'))
const LabPage = lazy(() => import('./pages/LabPage'))
const NotesPage = lazy(() => import('./pages/NotesPage'))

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
          <Route path="/" element={<MapPage />} />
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
