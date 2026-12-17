import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  Play,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { matchMemories, niceDate, together, type Filters, type Memory, type Page } from '../album/model'
import { source } from '../album/sources'

export function Modal({
  className,
  label,
  onClose,
  children,
}: {
  className: string
  label: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="dialog-content">{children}</div>
    </dialog>
  )
}
function values(all: Memory[], key: 'place' | 'people') {
  return [...new Set(all.flatMap((m) => m[key]).filter(Boolean))].sort()
}
type GalleryProps = {
  all: Memory[]
  onClose: () => void
  onPick: (m: Memory) => void
  filters: Filters
  setFilters: (f: Filters) => void
}
export function Gallery({ all, onClose, onPick, filters, setFilters }: GalleryProps) {
  const [more, show] = useState(false)
  const found = useMemo(() => matchMemories(all, filters), [all, filters])
  const active = Object.values(filters).some(Boolean)
  const field = (key: keyof Filters) => ({
    value: filters[key] || '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setFilters({ ...filters, [key]: e.target.value }),
  })
  return (
    <Modal className="gallery" label="Memories" onClose={onClose}>
      <header className="gallery-head">
        <button className="icon" aria-label="Back to album" onClick={onClose}>
          <ArrowLeft />
        </button>
        <h1>Memories</h1>
        <span>
          {found.length} of {all.length}
        </span>
        {active && (
          <button className="text-action" onClick={() => setFilters({})}>
            Clear filters
          </button>
        )}
      </header>
      <div className="filter-row">
        <div className="search">
          <Search size={17} />
          <input
            aria-label="Search memories"
            type="search"
            placeholder="Search pages, places, notes…"
            {...field('search')}
          />
        </div>
        <button className="soft filter-toggle" aria-expanded={more} onClick={() => show(!more)}>
          <SlidersHorizontal /> Filters
        </button>
        <div className={'filters ' + (more ? 'expanded' : '')}>
          <label>
            Person
            <select {...field('person')}>
              <option value="">Everyone</option>
              {values(all, 'people').map((p) => (
                <option key={p}>{p}</option>
              ))}
              {all.some(together) && <option>Both</option>}
            </select>
          </label>
          <label>
            Place
            <select {...field('place')}>
              <option value="">Anywhere</option>
              {values(all, 'place').map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label>
            Media
            <select {...field('kind')}>
              <option value="">All media</option>
              <option value="image">Photos</option>
              <option value="video">Videos</option>
            </select>
          </label>
          <label>
            From
            <input type="date" {...field('from')} />
          </label>
          <label>
            To
            <input type="date" {...field('to')} />
          </label>
        </div>
      </div>
      {found.length ? (
        <div className="memory-grid">
          {found.map((m) => (
            <button className="memory" key={m.id} onClick={() => onPick(m)}>
              <div>
                <img alt="" loading="lazy" src={source(m.asset.preview)} />
                {m.asset.kind === 'video' && <Play fill="currentColor" />}
              </div>
              <strong>{m.title}</strong>
              <small>
                {[m.place, niceDate(m.date), 'p. ' + (m.page + 1)].filter(Boolean).join(' · ')}
              </small>
            </button>
          ))}
        </div>
      ) : (
        <div className="no-memories">
          <ImageOff />
          <h2>{all.length ? 'No matching memories' : 'No memories yet'}</h2>
          {active && (
            <button className="primary" onClick={() => setFilters({})}>
              Show all memories
            </button>
          )}
        </div>
      )}
    </Modal>
  )
}
export function MediaView({
  all,
  id,
  onClose,
  onNext,
}: {
  all: Memory[]
  id: string
  onClose: () => void
  onNext: (m: Memory) => void
}) {
  const ix = all.findIndex((m) => m.id === id)
  const m = all[ix]
  const [zoom, setZoom] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [missingPreview, setMissingPreview] = useState(false)
  function step(n: number) {
    setZoom(false)
    setUnavailable(false)
    setMissingPreview(false)
    onNext(all[(ix + n + all.length) % all.length])
  }
  return (
    <Modal className="media-view" label={m.title} onClose={onClose}>
      <div
        className="media-inside"
        onKeyDown={(e) => {
          if (e.target instanceof HTMLVideoElement) return
          if (e.key === 'ArrowLeft') step(-1)
          if (e.key === 'ArrowRight') step(1)
        }}
      >
        <button className="icon close-media" aria-label="Close memory" onClick={onClose}>
          <X />
        </button>
        <div className={'enlarged ' + (zoom ? 'zoomed' : '')} key={m.id}>
          {missingPreview ? (
            <ImageOff aria-label="Preview unavailable" size={44} />
          ) : m.asset.kind === 'video' && !unavailable ? (
            <video
              src={source(m.asset.src)}
              onError={() => setUnavailable(true)}
              controls
              muted
              playsInline
              autoPlay
              poster={source(m.asset.preview)}
            />
          ) : (
            <button aria-label={zoom ? 'Fit photo' : 'Zoom photo'} onClick={() => setZoom(!zoom)}>
              <img
                src={source(unavailable ? m.asset.preview : m.asset.src)}
                alt={m.title}
                onError={() => {
                  if (unavailable || m.asset.preview === m.asset.src) setMissingPreview(true)
                  setUnavailable(true)
                }}
              />
            </button>
          )}
        </div>
        <div className="media-meta">
          {all.length > 1 && (
            <button className="icon" aria-label="Previous memory" onClick={() => step(-1)}>
              <ChevronLeft />
            </button>
          )}
          <div>
            <h2>{m.title}</h2>
            {unavailable && (
              <div role="status" className="original-unavailable">
                <span>
                  {m.asset.kind === 'video'
                    ? 'This browser couldn’t play the video.'
                    : 'This browser couldn’t load the full photo.'}
                </span>{' '}
                <a href={source(m.asset.src)} download={m.title + '.' + m.asset.src.split('.').pop()}>
                  Download original
                </a>
              </div>
            )}
            <span>{[m.place, niceDate(m.date), m.people.join(' & ')].filter(Boolean).join(' · ')}</span>
            {m.notes && <p>{m.notes}</p>}
            <button onClick={onClose}>
              <BookOpen size={15} /> Page {m.page + 1} {m.pageTitle && '· ' + m.pageTitle}
            </button>
          </div>
          {all.length > 1 && (
            <button className="icon" aria-label="Next memory" onClick={() => step(1)}>
              <ChevronRight />
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
export function PageDetails({
  pages,
  onClose,
  onPick,
}: {
  pages: Page[]
  onClose: () => void
  onPick: (id: string) => void
}) {
  return (
    <Modal className="page-details" label="On these pages" onClose={onClose}>
      <button className="icon" aria-label="Close page details" onClick={onClose}>
        <X />
      </button>
      {pages.map((p) => (
        <section key={p.id}>
          <h2>{p.title || 'Untitled page'}</h2>
          <span>{[p.place, niceDate(p.date), p.people.join(' & ')].filter(Boolean).join(' · ')}</span>
          {p.notes && <p>{p.notes}</p>}
          {p.items.map((i) =>
            i.kind === 'photo' && i.asset ? (
              <button className="print-row" key={i.id} onClick={() => onPick(i.id)}>
                <img src={source(i.asset.preview)} alt="" />
                {i.title || 'View memory'}
              </button>
            ) : i.kind === 'text' ? (
              <p key={i.id}>{i.text}</p>
            ) : null,
          )}
        </section>
      ))}
    </Modal>
  )
}
