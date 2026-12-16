import { createRoot } from 'react-dom/client'
import { Viewer } from './viewer/Viewer'
import type { Album } from './album/model'
import './styles.css'

const root = createRoot(document.getElementById('root')!)
root.render(<p className="loading">Opening your album…</p>)
fetch('./album.json', { cache: 'no-store' })
  .then(async (response) => {
    if (!response.ok) throw new Error('No album')
    const album: Album = await response.json()
    if (album.version !== 1 || !album.pages?.length) throw new Error('Invalid album')
    document.title = album.cover.title || 'Keepsake'
    root.render(<Viewer album={album} />)
  })
  .catch(() =>
    root.render(<p className="loading">This album couldn’t load. Check the link and try again.</p>),
  )
