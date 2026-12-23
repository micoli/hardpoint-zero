import { glbViewer } from '@micoli/glb-viewer'
import { defineConfig } from 'vite'

export default defineConfig(
  glbViewer({
    root: import.meta.dirname,
    title: 'Hardpoint Zero GLB viewer',
    port: 5192,
    look: 'indoor',
  }),
)
