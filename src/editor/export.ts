import { Zip, ZipPassThrough } from 'fflate'
import { usedSources, type Album } from '../album/model'
import { readBlob } from './storage'

export const vercelHobbyLimit = 100_000_000

// Convert references, never arbitrary note text. Use opaque filenames instead of the
// original camera filenames and omit unfilled slots and unused draft media.
export function publication(album: Album) {
  const paths = new Map<string, string>()
  const snapshot = structuredClone(album)
  for (const page of [snapshot.cover, ...snapshot.pages]) {
    page.items = page.items.filter((item) => item.kind !== 'photo' || item.asset)
    for (const item of page.items) {
      if (item.kind !== 'photo' || !item.asset) continue
      for (const key of ['src', 'preview'] as const) {
        const src = item.asset[key]
        if (!paths.has(src)) {
          const ext = src.startsWith('local:') ? src.split('.').pop() : 'webp'
          paths.set(src, 'media/' + (paths.size + 1) + '.' + ext)
        }
        item.asset[key] = paths.get(src)!
      }
    }
  }
  return { snapshot, paths }
}
export async function exportSite(album: Album, progress: (amount: number) => void, signal: AbortSignal) {
  const { snapshot, paths } = publication(album)
  const pieces: BlobPart[] = []
  const zip = new Zip((err, data) => {
    if (err) throw err
    pieces.push(new Blob([data as Uint8Array<ArrayBuffer>]))
  })
  let size = 0
  async function append(path: string, blob: Blob) {
    size += blob.size
    if (size > 4_200_000_000)
      throw new Error('The site is too large for a standard ZIP. Try smaller videos.')
    const entry = new ZipPassThrough(path)
    zip.add(entry)
    const stream = blob.stream().getReader()
    while (true) {
      signal.throwIfAborted()
      const { done, value } = await stream.read()
      if (done) break
      entry.push(value)
    }
    entry.push(new Uint8Array(), true)
  }
  async function get(path: string) {
    const response = await fetch('./reader/' + path, { signal, cache: 'no-store' })
    if (!response.ok) throw new Error('Could not load the viewer. Check your connection and try again.')
    return response
  }
  try {
    const entries: string[] = await (await get('manifest.json')).json()
    if (!entries.includes('index.html')) throw new Error('The viewer build is incomplete.')
    const total = paths.size + entries.length
    let i = 0
    const files = await Promise.all(
      entries.map(async (name) => ({ name, blob: await (await get(name)).blob() })),
    )
    for (const { name, blob } of files) {
      await append(name, blob)
      progress(++i / total)
    }
    for (const [key, name] of paths) {
      await append(name, await readBlob(key))
      progress(++i / total)
    }
    await append('album.json', new Blob([JSON.stringify(snapshot)]))
    await append('vercel.json', new Blob([JSON.stringify({ framework: null, outputDirectory: '.' })]))
    zip.end()
    return { archive: new Blob(pieces, { type: 'application/zip' }), deployBytes: size }
  } catch (error) {
    zip.terminate()
    throw error
  }
}
export async function exportBytes(album: Album) {
  const sizes = await Promise.all(usedSources(album).map(async (key) => (await readBlob(key)).size))
  return sizes.reduce((n, s) => n + s, 0)
}
