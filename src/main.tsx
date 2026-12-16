import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import { Viewer } from './viewer/Viewer'
import { loadAlbum } from './editor/storage'
import { useDraft } from './editor/useDraft'
import type { Album } from './album/model'

const Editor = lazy(() => import('./editor/Editor'))
type Mode = { type: 'edit' } | { type: 'view'; index: number; preview: boolean }
function Workspace({ initial }: { initial: Album }) {
  const draft = useDraft(initial)
  const [mode, setMode] = useState<Mode>({ type: 'view', index: -1, preview: false })
  useEffect(() => {
    document.title = (draft.album.cover.title || 'Album') + ' · Keepsake'
  }, [draft.album.cover.title])
  return mode.type === 'view' ? (
    <Viewer
      album={draft.album}
      start={mode.index}
      preview={mode.preview}
      onEdit={(page) => {
        if (!mode.preview) draft.select(page)
        setMode({ type: 'edit' })
      }}
    />
  ) : (
    <Suspense fallback={<p className="loading">Opening your workspace…</p>}>
      <Editor draft={draft} preview={(index, preview) => setMode({ type: 'view', index, preview })} />
    </Suspense>
  )
}
const root = createRoot(document.getElementById('root')!)
root.render(<div className="loading">Opening your album…</div>)
loadAlbum()
  .then((album) => root.render(<Workspace initial={album} />))
  .catch(() => {
    root.render(
      <div className="loading">
        <section style={{ maxWidth: 420, padding: 24 }}>
          <h2>Your draft couldn’t open</h2>
          <p style={{ font: '16px/1.5 DM', margin: '16px 0' }}>
            Check that site storage is available in this browser. Your saved draft has not been replaced.
          </p>
          <button className="primary" onClick={() => location.reload()}>
            Try again
          </button>
        </section>
      </div>,
    )
  })
