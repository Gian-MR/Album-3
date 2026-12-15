import {readdir,writeFile,rename} from 'node:fs/promises'
const dir='public/reader/'
await rename(dir+'reader.html',dir+'index.html')
const files=['index.html',...(await readdir(dir+'assets')).map(name=>'assets/'+name)]
await writeFile(dir+'manifest.json',JSON.stringify(files))
