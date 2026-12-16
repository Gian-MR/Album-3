import { useEffect, useRef, useState } from 'react'
import { Download, PackageOpen, X } from 'lucide-react'
import { Modal } from '../viewer/Gallery'
import { type Album } from '../album/model'
import { exportBytes, exportSite, vercelHobbyLimit } from './export'

export function ExportDialog({ album, close }: { album: Album; close: () => void }) {
  const canPublish =
    import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  const [publishing, setPublishing] = useState(false)
  const [published, setPublished] = useState<{ url: string; deployBytes: number; verified: boolean }>()
  const [link, setLink] = useState('')
  const [deployBytes, setDeployBytes] = useState<number>()
  const [size, setSize] = useState<number>()
  const [error, setError] = useState('')
  const [amount, setAmount] = useState<number>()
  const abort = useRef<AbortController | null>(null)
  const samples = [album.cover, ...album.pages].some((p) =>
    p.items.some((i) => i.kind === 'photo' && i.asset?.sample),
  )
  useEffect(() => {
    exportBytes(album)
      .then(setSize)
      .catch(() => {})
    return () => abort.current?.abort()
  }, [album])
  useEffect(
    () => () => {
      if (link) URL.revokeObjectURL(link)
    },
    [link],
  )
  async function bundle() {
    const job = (abort.current = new AbortController())
    setError('')
    setAmount(0)
    try {
      const { archive, deployBytes } = await exportSite(album, setAmount, job.signal)
      if (!job.signal.aborted) {
        setDeployBytes(deployBytes)
        setLink(URL.createObjectURL(archive))
      }
    } catch (e) {
      if (!job.signal.aborted) setError(e instanceof Error ? e.message : 'Could not build your site.')
    } finally {
      setAmount(undefined)
    }
  }
  async function publish() {
    const job = (abort.current = new AbortController())
    setError('')
    setPublished(undefined)
    setPublishing(true)
    try {
      const { archive } = await exportSite(album, () => {}, job.signal)
      const response = await fetch('/__keepsake/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/zip' },
        body: archive,
        signal: job.signal,
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Could not publish the album.')
      setPublished(result)
    } catch (e) {
      if (!job.signal.aborted) setError(e instanceof Error ? e.message : 'Could not publish the album.')
    } finally {
      setPublishing(false)
    }
  }
  return (
    <Modal
      label="Export website"
      className="export-modal"
      onClose={() => {
        if (!publishing) close()
      }}
    >
      <button className="icon dismiss" aria-label="Close export" disabled={publishing} onClick={close}>
        <X />
      </button>
      <h2>Export website</h2>
      <p>
        Package a read-only copy with {album.pages.length} {album.pages.length === 1 ? 'page' : 'pages'}
        {size !== undefined ? ' and ' + (size / 1_000_000).toFixed(1) + ' MB of media' : ''}. Your
        editable draft stays in this browser.
      </p>
      {samples && <p className="notice">Your album still includes sample photos.</p>}
      {canPublish && (
        <>
          <p>
            Publish an optimized copy to your existing Vercel link. Anyone with that link can view it.
          </p>
          <button className="primary" onClick={publish} disabled={publishing || amount !== undefined}>
            {publishing ? 'Optimizing and publishing…' : 'Publish to Vercel'}
          </button>
          {publishing && (
            <p role="status">Keep this window open. Video conversion can take a few minutes.</p>
          )}
          {published && (
            <p role="status">
              {published.verified ? 'Published' : 'Deployed. Check the live link for the update'} (
              {(published.deployBytes / 1_000_000).toFixed(2)} MB).{' '}
              <a href={published.url} target="_blank" rel="noreferrer">
                Open the live album
              </a>
            </p>
          )}
        </>
      )}
      <ol>
        <li>Download and unzip the website.</li>
        <li>Upload the unzipped files to a private GitHub repository for the published album.</li>
        <li>
          Import that repository in Vercel with the <b>Other</b> preset, then deploy and share the link.
        </li>
      </ol>
      {deployBytes !== undefined && (
        <p role="status" className={deployBytes > vercelHobbyLimit ? 'notice' : undefined}>
          {(deployBytes / 1_000_000).toFixed(2)} MB of deployment files. Vercel Hobby allows 100 MB per
          CLI deployment.
          {deployBytes > vercelHobbyLimit &&
            ' This export exceeds the limit. Try smaller videos or photos.'}
        </p>
      )}
      <p className="privacy">
        The website ZIP includes originals and their embedded metadata. Publishing with the Vercel button
        optimizes a separate copy.
      </p>
      {error && <p role="alert">{error}</p>}
      {amount !== undefined ? (
        <div role="status">
          <progress max={1} value={amount} /> Preparing website… {Math.floor(amount * 100)}%
        </div>
      ) : link ? (
        <a className="primary" href={link} download="keepsake-website.zip">
          <Download /> Download website
        </a>
      ) : (
        <button className="primary" onClick={bundle} disabled={publishing}>
          <PackageOpen /> Prepare website
        </button>
      )}
    </Modal>
  )
}
