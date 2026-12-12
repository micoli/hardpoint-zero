import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

const editorDir = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(editorDir, '../..')
const mapsDir = resolve(rootDir, 'src/shared/map/maps')
const ID = /^[a-z][a-z0-9-]{1,31}$/

const body = (request: NodeJS.ReadableStream): Promise<string> =>
  new Promise((done, fail) => {
    const chunks: Buffer[] = []
    request.on('data', (chunk: Buffer) => chunks.push(chunk))
    request.on('end', () => done(Buffer.concat(chunks).toString('utf8')))
    request.on('error', fail)
  })

// Maps are plain JSON files of the game: the editor reads and writes them in place.
const mapFiles = (): Plugin => ({
  name: 'map-files',
  configureServer(server) {
    server.middlewares.use('/api/maps', async (request, response) => {
      response.setHeader('Content-Type', 'application/json')
      const id = (request.url ?? '/').replace(/^\//, '').replace(/\?.*$/, '')
      if (request.method === 'GET' && id === '') {
        const maps = readdirSync(mapsDir).filter((file) => file.endsWith('.json')).map((file) => JSON.parse(readFileSync(resolve(mapsDir, file), 'utf8')))
        return void response.end(JSON.stringify(maps))
      }
      if (request.method === 'PUT' && ID.test(id)) {
        writeFileSync(resolve(mapsDir, `${id}.json`), await body(request))
        return void response.end('{"saved":true}')
      }
      response.statusCode = 400
      response.end('{"error":"bad request"}')
    })
  },
})

export default defineConfig({
  root: editorDir,
  cacheDir: resolve(rootDir, 'node_modules/.vite-map-editor'),
  plugins: [mapFiles()],
  server: { host: 'localhost', port: 5194, strictPort: true, fs: { allow: [rootDir] }, watch: { ignored: [`${mapsDir}/**`] } },
})
