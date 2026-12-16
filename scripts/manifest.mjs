import { readFile, readdir, writeFile, rename } from 'node:fs/promises'
const dir = 'public/reader/'
await rename(dir + 'reader.html', dir + 'index.html')
const { dependencies } = JSON.parse(await readFile('package.json', 'utf8'))
const fonts = Object.keys(dependencies).filter((name) => name.startsWith('@fontsource'))
const licenses = await Promise.all(
  fonts.map(async (name) => name + '\n' + (await readFile('node_modules/' + name + '/LICENSE', 'utf8'))),
)
await writeFile(dir + 'assets/font-licenses.txt', licenses.join('\n\n'))
const files = ['index.html', ...(await readdir(dir + 'assets')).map((name) => 'assets/' + name)]
await writeFile(dir + 'manifest.json', JSON.stringify(files))
