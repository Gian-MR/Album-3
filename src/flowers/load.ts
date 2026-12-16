export type Buffers = Float32Array[]
const cache = new Map<string, Promise<Buffers>>()
let worker: Worker | undefined
export function loadFlower(key: string) {
  if (cache.has(key)) return cache.get(key)!
  worker ??= new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
  const result = new Promise<Buffers>((resolve) => {
    function onMessage({ data }: MessageEvent<{ key: string; buffers: Buffers }>) {
      if (data.key !== key) return
      worker?.removeEventListener('message', onMessage)
      resolve(data.buffers)
    }
    worker!.addEventListener('message', onMessage)
    worker!.postMessage(key)
  })
  if (cache.size >= 3) cache.delete(cache.keys().next().value!)
  cache.set(key, result)
  return result
}
