import { Navigate, useParams } from 'react-router-dom'
import { RenderNotes, XssNotes } from '../notes/Notes'
import { AppShell } from '../shell/AppShell'

/** 「速查表」模式 */
export default function NotesPage() {
  const { id = '' } = useParams()
  if (id !== 'notes-xss' && id !== 'notes-render') return <Navigate to="/notes/notes-xss" replace />
  return (
    <AppShell mode="notes" activeId={id}>
      {id === 'notes-xss' ? <XssNotes /> : <RenderNotes />}
    </AppShell>
  )
}
