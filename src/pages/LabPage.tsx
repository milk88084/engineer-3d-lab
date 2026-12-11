import { Navigate, useParams } from 'react-router-dom'
import { AppShell } from '../shell/AppShell'
import { RenderLab } from '../topics/rendering/lab/RenderLab'
import { XssLab } from '../topics/xss/lab/XssLab'

/** 「實驗室」模式 */
export default function LabPage() {
  const { id = '' } = useParams()
  if (id !== 'lab-xss' && id !== 'lab-render') return <Navigate to="/lab/lab-xss" replace />
  return (
    // XSS 沙盒還是舊的左右兩欄版面；渲染實驗改成佔滿整個畫面的舞台
    <AppShell mode="lab" activeId={id} layout={id === 'lab-render' ? 'fill' : 'cols'}>
      {id === 'lab-xss' ? <XssLab /> : <RenderLab />}
    </AppShell>
  )
}
