import type { ReactNode } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { AppShell } from '../shell/AppShell'
import { AiLab } from '../topics/ai/lab/AiLab'
import { DeployLab } from '../topics/deploy/lab/DeployLab'
import { IntegrationLab } from '../topics/integration/lab/IntegrationLab'
import { RenderLab } from '../topics/rendering/lab/RenderLab'
import { XssLab } from '../topics/xss/lab/XssLab'

/** 實驗 id → 畫面。XSS 沙盒還是舊的左右兩欄版面；其他都是佔滿整個畫面的舞台 */
const LABS: Record<string, { layout: 'cols' | 'fill'; render: () => ReactNode }> = {
  'lab-xss': { layout: 'cols', render: () => <XssLab /> },
  'lab-render': { layout: 'fill', render: () => <RenderLab /> },
  'lab-deploy-check': { layout: 'fill', render: () => <DeployLab /> },
  'lab-integration': { layout: 'fill', render: () => <IntegrationLab /> },
  'lab-ai-check': { layout: 'fill', render: () => <AiLab /> },
}

/** 「實驗室」模式 */
export default function LabPage() {
  const { id = '' } = useParams()
  const lab = LABS[id]
  if (!lab) return <Navigate to="/lab/lab-xss" replace />
  return (
    <AppShell mode="lab" activeId={id} layout={lab.layout}>
      {lab.render()}
    </AppShell>
  )
}
