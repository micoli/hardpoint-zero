import { readdirSync, statSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

const viewerDir = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(viewerDir, '../..')
const publicDir = resolve(rootDir, 'public')
const modelsDir = resolve(publicDir, 'models')
const RELOAD_DELAY_MS = 200

const listModels = () =>
  readdirSync(modelsDir, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.glb'))
    .sort()
    .map((file) => ({
      key: relative(modelsDir, resolve(modelsDir, file)).slice(0, -'.glb'.length),
      modified: statSync(resolve(modelsDir, file)).mtimeMs,
    }))

// Tells the page when a GLB is written, so a regenerated model shows up at once.
const modelCatalog = (): Plugin => ({
  name: 'model-catalog',
  configureServer(server) {
    server.middlewares.use('/api/models', (_req, res) => {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(listModels()))
    })
    server.watcher.add(modelsDir)
    let timer: ReturnType<typeof setTimeout> | undefined
    const announce = (file: string) => {
      if (!file.startsWith(modelsDir) || !file.endsWith('.glb')) return
      clearTimeout(timer)
      timer = setTimeout(() => server.ws.send({ type: 'custom', event: 'models-changed' }), RELOAD_DELAY_MS)
    }
    for (const event of ['add', 'change', 'unlink'] as const) server.watcher.on(event, announce)
  },
})

export default defineConfig({
  root: viewerDir,
  publicDir,
  cacheDir: resolve(rootDir, 'node_modules/.vite-glb-viewer'),
  plugins: [modelCatalog()],
  server: { host: 'localhost', port: 5192, strictPort: true, fs: { allow: [rootDir] } },
})
