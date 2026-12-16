// Only the editor registers local resources. The standalone reader uses relative files.
const local = new Map<string, { url: string; blob: Blob }>()
const samples = new Map<string, string>()

export function registerSample(key: string, url: string) {
  samples.set(key, url)
}
export function setSource(key: string, blob: Blob) {
  const previous = local.get(key)
  if (previous) URL.revokeObjectURL(previous.url)
  local.set(key, { url: URL.createObjectURL(blob), blob })
}
export function source(key: string) {
  return local.get(key)?.url ?? samples.get(key) ?? key
}
export function original(key: string) {
  const blob = local.get(key)?.blob
  if (!blob) throw new Error('A local memory could not be read. Re-upload the file and try again.')
  return blob
}
export function retainSources(keys: Set<string>) {
  for (const [key, entry] of local) {
    if (keys.has(key)) continue
    URL.revokeObjectURL(entry.url)
    local.delete(key)
  }
}
