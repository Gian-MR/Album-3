import { openDB, type DBSchema } from 'idb'
import { usedSources, type Album, type Media, uid } from '../album/model'
import { original, setSource, source } from '../album/sources'
import { sampleAlbum } from '../album/sample'

type StoredFile = Blob | { bytes: ArrayBuffer; type: string }
interface Shelf extends DBSchema {
  project: { key: string; value: Album & { revision?: string } }
  files: { key: string; value: StoredFile }
}
function connect() {
  return openDB<Shelf>('keepsake', 1, {
    upgrade(db) {
      db.createObjectStore('project')
      db.createObjectStore('files')
    },
  })
}
let connection: ReturnType<typeof connect> | undefined
const db = () => (connection ??= connect())
let revision: string | undefined
export async function loadAlbum() {
  const shelf = await db()
  const record = await shelf.get('project', 'draft')
  if (!record) return sampleAlbum()
  const { revision: stamp, ...saved } = record
  revision = stamp
  const keys = usedSources(saved).filter((key) => key.startsWith('local:'))
  await Promise.all(
    keys.map(async (key) => {
      const blob = await shelf.get('files', key)
      if (!blob) throw new Error('A saved file is missing. Check the browser’s site storage.')
      setSource(key, blob instanceof Blob ? blob : new Blob([blob.bytes], { type: blob.type }))
    }),
  )
  return saved
}
// Commit the draft and its binary changes together. Undo can recover removed
// originals from the current session, but they are no longer stored on disk.
async function commit(album: Album, asBytes: boolean) {
  const shelf = await db()
  const next = new Set(usedSources(album))
  const binary = new Map<string, StoredFile>()
  if (asBytes) {
    // Some WebKit stores reject Blob records. Convert only additions before the
    // write transaction starts so async decoding cannot close it prematurely.
    const saved = await shelf.get('project', 'draft')
    const known = new Set(saved ? usedSources(saved) : [])
    for (const key of next)
      if (key.startsWith('local:') && !known.has(key)) {
        const file = original(key)
        binary.set(key, { bytes: await file.arrayBuffer(), type: file.type })
      }
  }
  const tx = shelf.transaction(['project', 'files'], 'readwrite')
  const projects = tx.objectStore('project'),
    files = tx.objectStore('files')
  const prior = await projects.get('draft')
  if (prior?.revision !== revision)
    throw new Error('A newer draft is open in another tab. Export this copy before reloading.')
  const previous = new Set(prior ? usedSources(prior) : [])
  const stamp = uid()
  const changes: Promise<unknown>[] = []
  for (const key of next) {
    if (key.startsWith('local:') && !previous.has(key))
      changes.push(files.put(binary.get(key) ?? original(key), key))
  }
  for (const key of previous) {
    if (key.startsWith('local:') && !next.has(key)) changes.push(files.delete(key))
  }
  await Promise.all([...changes, projects.put({ ...album, revision: stamp }, 'draft'), tx.done])
  revision = stamp
}
let byteStorage = false
let pending = Promise.resolve()
export function saveAlbum(album: Album) {
  const request = pending.then(async () => {
    try {
      await commit(album, byteStorage)
    } catch (error) {
      if (
        byteStorage ||
        !(error instanceof Error) ||
        !(error.name === 'DataCloneError' || /blob|file data|unknownerror/i.test(error.message))
      )
        throw error
      byteStorage = true
      await commit(album, true)
    }
  })
  pending = request.catch(() => {})
  return request
}
export async function saveMedia(file: File): Promise<Media> {
  const video = file.type.startsWith('video/')
  if (!video && !file.type.startsWith('image/')) throw new Error('Choose an image or video.')
  const id = uid(),
    ext = extension(file.type)
  const preview = await thumbnail(file, video)
  const key = 'local:' + id + '.' + ext,
    thumb = 'local:' + id + '-preview.' + extension(preview.type)
  setSource(key, file)
  setSource(thumb, preview)
  return { src: key, preview: thumb, kind: video ? 'video' : 'image' }
}
function extension(type: string) {
  const formats: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/avif': 'avif',
    'image/gif': 'gif',
    'image/webp': 'webp',
    'image/heic': 'heic',
    'image/bmp': 'bmp',
    'video/mp4': 'mp4',
    'video/quicktime': 'mov',
    'video/webm': 'webm',
    'video/ogg': 'ogv',
    'video/x-m4v': 'm4v',
  }
  const ext = formats[type.toLowerCase()]
  if (!ext) throw new Error('Use a photo like JPEG or PNG, or a video like MP4 or WebM.')
  return ext
}
export async function readBlob(key: string) {
  if (key.startsWith('local:')) return original(key)
  const response = await fetch(source(key))
  if (!response.ok || !response.headers.get('Content-Type')?.startsWith('image/'))
    throw new Error('A sample image is unavailable. Replace it before publishing.')
  return response.blob()
}
async function thumbnail(file: File, video: boolean) {
  const url = URL.createObjectURL(file)
  const el = video ? document.createElement('video') : new Image()
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => fail(), 18000)
      function fail() {
        clearTimeout(timer)
        reject(new Error('This browser cannot open ' + file.name + '. Try a JPEG, PNG or MP4.'))
      }
      function done() {
        clearTimeout(timer)
        resolve()
      }
      el.onerror = fail
      if (el instanceof HTMLVideoElement) {
        el.muted = true
        el.playsInline = true
        el.preload = 'auto'
        el.onloadedmetadata = () => {
          if (Number.isFinite(el.duration) && el.duration > 0.1)
            el.currentTime = Math.min(0.5, el.duration * 0.12)
        }
        el.onloadeddata = () => {
          if (!el.seeking) done()
        }
        el.onseeked = done
      } else el.onload = done
      el.src = url
    })
    const [width, height] =
      el instanceof HTMLVideoElement
        ? [el.videoWidth, el.videoHeight]
        : [el.naturalWidth, el.naturalHeight]
    if (!width || !height) throw new Error('The selected file has no visible image.')
    const scale = Math.min(1, 1200 / Math.max(width, height))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(width * scale))
    c.height = Math.max(1, Math.round(height * scale))
    c.getContext('2d')!.drawImage(el, 0, 0, c.width, c.height)
    return await new Promise<Blob>((resolve, reject) =>
      c.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Could not create a preview.'))),
        'image/webp',
        0.91,
      ),
    )
  } finally {
    el.onerror = null
    if (el instanceof HTMLVideoElement) {
      el.removeAttribute('src')
      el.load()
    }
    URL.revokeObjectURL(url)
  }
}
