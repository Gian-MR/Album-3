import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { strFromU8, unzipSync } from 'fflate'

const run = promisify(execFile)
const project = 'keepsake-album'
const scope = 'gian-miranda-s-projects'
const url = 'https://keepsake-album.vercel.app'
const uploadLimit = 100_000_000
const archiveLimit = 512_000_000
const cache = resolve('.vercel-media-cache')
const video = /\.(mov|mp4|m4v|webm|ogv)$/i
const photo = /\.(jpe?g|heic|avif|bmp|png)$/i
const media = /^media\/[0-9]+\.[a-z0-9]+$/i

async function optimize(folder, name, bytes) {
  if (!video.test(name) && !photo.test(name)) {
    await writeFile(join(folder, name), bytes)
    return name
  }
  const isVideo = video.test(name)
  const png = /\.png$/i.test(name)
  const suffix = isVideo ? '.mp4' : png ? '.png' : '.jpg'
  const output = name.replace(/\.[^.]+$/, suffix)
  const hash = createHash('sha256')
    .update('v1:' + suffix + ':')
    .update(bytes)
    .digest('hex')
  const cached = join(cache, hash + suffix)
  let converted
  try {
    converted = await readFile(cached)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    const input = join(folder, 'source' + name.slice(name.lastIndexOf('.')))
    const candidate = join(folder, 'optimized' + suffix)
    await writeFile(input, bytes)
    try {
      if (isVideo) {
        await run('avconvert', ['-s', input, '-o', candidate, '-p', 'Preset1280x720'], {
          timeout: 300_000,
        })
      } else {
        const args = ['-Z', '1800', '-s', 'format', png ? 'png' : 'jpeg']
        if (!png) args.push('-s', 'formatOptions', '82')
        await run('sips', [...args, input, '--out', candidate], { timeout: 60_000 })
      }
      converted = await readFile(candidate)
      if (converted.length === 0) throw new Error('Empty conversion')
      const temporaryCacheFile = cached + '.tmp'
      await writeFile(temporaryCacheFile, converted)
      await rename(temporaryCacheFile, cached)
    } catch {
      throw new Error(`Could not optimize ${name}. Try importing a JPEG, PNG or H.264 MP4 copy.`)
    } finally {
      await Promise.all([rm(input, { force: true }), rm(candidate, { force: true })])
    }
  }
  if (!isVideo && output === name && converted.length > bytes.length) converted = bytes
  await writeFile(join(folder, output), converted)
  return output
}

export async function prepareDeployment(archive, folder) {
  // Read the archive from the editor, but deploy the trusted reader build from disk.
  const entries = unzipSync(archive, {
    filter: ({ name, size, originalSize }) =>
      (name === 'album.json' || media.test(name)) && size === originalSize && size <= archiveLimit,
  })
  if (!entries['album.json']) throw new Error('The export is missing its album data.')
  const album = JSON.parse(strFromU8(entries['album.json']))
  await mkdir(join(folder, 'media'), { recursive: true })
  await mkdir(cache, { recursive: true })
  const reader = resolve('public/reader')
  const files = JSON.parse(await readFile(join(reader, 'manifest.json'), 'utf8'))
  let total = 0
  for (const name of files) {
    if (name.startsWith('assets/')) await mkdir(join(folder, 'assets'), { recursive: true })
    const bytes = await readFile(join(reader, name))
    await writeFile(join(folder, name), bytes)
    total += bytes.length
  }
  const outputs = new Map()
  for (const page of [album.cover, ...album.pages]) {
    for (const item of page.items) {
      if (item.kind !== 'photo' || !item.asset) continue
      for (const key of ['src', 'preview']) {
        const name = item.asset[key]
        if (!media.test(name) || !entries[name]) throw new Error('An album media file is missing.')
        if (!outputs.has(name)) {
          const output = await optimize(folder, name, entries[name])
          outputs.set(name, output)
          total += (await readFile(join(folder, output))).length
        }
        item.asset[key] = outputs.get(name)
      }
    }
  }
  const snapshot = JSON.stringify(album)
  const config = JSON.stringify({ framework: null, outputDirectory: '.' })
  total += Buffer.byteLength(snapshot) + Buffer.byteLength(config)
  if (total > uploadLimit)
    throw new Error(
      `The optimized album is ${(total / 1e6).toFixed(1)} MB. Trim or remove a large clip to fit Vercel’s 100 MB upload limit.`,
    )
  await writeFile(join(folder, 'album.json'), snapshot)
  await writeFile(join(folder, 'vercel.json'), config)
  return total
}

export function publishVercel() {
  let busy = false
  return {
    name: 'keepsake-publish',
    configureServer(server) {
      server.middlewares.use('/__keepsake/publish', async (req, res) => {
        const host = req.headers.host
        const local = /^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(host ?? '')
        if (
          req.method !== 'POST' ||
          !local ||
          req.headers.origin !== `http://${host}` ||
          req.headers['content-type'] !== 'application/zip'
        ) {
          res.writeHead(403).end()
          return
        }
        const reply = (status, data) =>
          res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data))
        if (process.platform !== 'darwin')
          return reply(501, { error: 'Direct publishing uses macOS media conversion tools.' })
        if (busy) return reply(409, { error: 'A publish is already running.' })
        const length = Number(req.headers['content-length'])
        if (length > archiveLimit)
          return reply(413, { error: 'This album exceeds the 512 MB local processing limit.' })
        busy = true
        let folder
        try {
          const chunks = []
          let read = 0
          for await (const chunk of req) {
            read += chunk.length
            if (read > archiveLimit)
              throw new Error('This album exceeds the 512 MB local processing limit.')
            chunks.push(chunk)
          }
          folder = await mkdtemp(join(tmpdir(), 'keepsake-publish-'))
          const deployBytes = await prepareDeployment(Buffer.concat(chunks), folder)
          try {
            await run(
              'npx',
              ['--yes', 'vercel', 'deploy', '--prod', '--scope', scope, '--project', project, '--yes'],
              {
                cwd: folder,
                timeout: 600_000,
                env: { ...process.env, CI: '1' },
              },
            )
          } catch (error) {
            server.config.logger.error(String(error.stderr || error.message))
            throw new Error(
              'Vercel could not publish the album. Check the terminal for details and confirm your Vercel CLI sign-in.',
            )
          }
          const response = await fetch(url + '/album.json', {
            cache: 'no-store',
            signal: AbortSignal.timeout(10_000),
          }).catch(() => null)
          if (
            !response?.ok ||
            (await response.text()) !== (await readFile(join(folder, 'album.json'), 'utf8'))
          ) {
            reply(200, { url, deployBytes, verified: false })
            return
          }
          reply(200, { url, deployBytes, verified: true })
        } catch (error) {
          reply(500, { error: error.message })
        } finally {
          try {
            if (folder) await rm(folder, { recursive: true, force: true })
          } finally {
            busy = false
          }
        }
      })
    },
  }
}
