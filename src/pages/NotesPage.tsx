import type { ReactNode } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { AiNotes } from '../notes/AiNotes'
import { DeliveryNotes } from '../notes/DeliveryNotes'
import { DeployNotes } from '../notes/DeployNotes'
import { IntegrationNotes } from '../notes/IntegrationNotes'
import { RenderNotes, XssNotes } from '../notes/Notes'
import { AppShell } from '../shell/AppShell'

/** 速查表 id → 內容 */
const NOTES: Record<string, () => ReactNode> = {
  'notes-xss': () => <XssNotes />,
  'notes-render': () => <RenderNotes />,
  'notes-deploy': () => <DeployNotes />,
  'notes-integration': () => <IntegrationNotes />,
  'notes-ai': () => <AiNotes />,
  'notes-delivery': () => <DeliveryNotes />,
}

/** 「速查表」模式 */
export default function NotesPage() {
  const { id = '' } = useParams()
  const notes = NOTES[id]
  if (!notes) return <Navigate to="/notes/notes-xss" replace />
  return (
    <AppShell mode="notes" activeId={id}>
      {notes()}
    </AppShell>
  )
}
