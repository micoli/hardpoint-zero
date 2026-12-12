import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { fetchCatalog, type CatalogModel } from './modelCatalog'
import { ViewerScene } from './viewerScene'

const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

const list = element<HTMLUListElement>('models')
const filter = element<HTMLInputElement>('filter')
const clipSelect = element<HTMLSelectElement>('clip')
const info = element('info')
const viewer = new ViewerScene(element<HTMLCanvasElement>('canvas'))

let catalog: CatalogModel[] = []
let selected = new Set(location.hash.slice(1).split(',').filter(Boolean).map(decodeURIComponent))
let refitOnNextShow = true

type Panel = 'models' | 'controls'

const readCollapsed = (panel: Panel): boolean => {
  try {
    return localStorage.getItem(`glb-viewer:${panel}:collapsed`) === 'true'
  } catch {
    return false
  }
}

const writeCollapsed = (panel: Panel, collapsed: boolean) => {
  try {
    localStorage.setItem(`glb-viewer:${panel}:collapsed`, String(collapsed))
  } catch {
    // The layout then simply resets on the next load.
  }
}

function bindCollapsible(panel: Panel, button: HTMLButtonElement, labels: { open: string; closed: string }) {
  const apply = (collapsed: boolean) => {
    document.body.dataset[panel] = collapsed ? 'collapsed' : 'open'
    button.textContent = collapsed ? labels.closed : labels.open
    button.setAttribute('aria-expanded', String(!collapsed))
  }
  apply(readCollapsed(panel))
  button.addEventListener('click', () => {
    const collapsed = document.body.dataset[panel] !== 'collapsed'
    writeCollapsed(panel, collapsed)
    apply(collapsed)
  })
}

bindCollapsible('models', element<HTMLButtonElement>('toggle-models'), { open: 'Hide models', closed: 'Show models' })
bindCollapsible('controls', element<HTMLButtonElement>('toggle-controls'), { open: 'Hide controls', closed: 'Show controls' })

const saveSelection = () => history.replaceState(null, '', `#${[...selected].map(encodeURIComponent).join(',')}`)

function renderList() {
  const query = filter.value.trim().toLowerCase()
  list.replaceChildren(...catalog.filter(({ key }) => key.toLowerCase().includes(query)).map(({ key }) => {
    const item = document.createElement('li')
    const label = document.createElement('label')
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.checked = selected.has(key)
    box.addEventListener('change', () => {
      if (box.checked) selected.add(key)
      else selected.delete(key)
      saveSelection()
      refitOnNextShow = true
      void showSelection()
    })
    label.append(box, key)
    item.append(label)
    return item
  }))
}

const trisOf = (object: THREE.Object3D) => {
  let tris = 0
  object.traverse((node) => {
    const mesh = node as THREE.Mesh
    if (!mesh.isMesh) return
    tris += (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position!.count) / 3
  })
  return tris
}

function renderClips(names: string[]) {
  const previous = clipSelect.value
  const clips = [...new Set(names)].sort()
  clipSelect.replaceChildren(new Option('Rest pose', ''), ...clips.map((name) => new Option(name, name)))
  clipSelect.value = clips.includes(previous) ? previous : ''
  clipSelect.disabled = clips.length === 0
  viewer.playClip(clipSelect.value)
}

async function showSelection() {
  const keys = catalog.map((model) => model.key).filter((key) => selected.has(key))
  if (!keys.length) {
    viewer.show([])
    info.textContent = ''
    return
  }
  const loader = new GLTFLoader()
  let items
  try {
    items = await Promise.all(
      keys.map(async (key) => {
        const modified = catalog.find((model) => model.key === key)!.modified
        const { scene, animations } = await loader.loadAsync(`/models/${key}.glb?v=${modified}`)
        return { object: scene, label: key, clips: animations }
      }),
    )
  } catch (error) {
    info.textContent = `Load failed: ${error instanceof Error ? error.message : String(error)}`
    return
  }
  renderClips(items.flatMap(({ clips }) => clips.map(({ name }) => name)))
  viewer.show(items)
  if (refitOnNextShow) viewer.frame()
  refitOnNextShow = false
  info.textContent = items.map(({ label, object }) => {
    const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3())
    return `${label}: ${trisOf(object)} tris, ${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)}`
  }).join('\n')
}

async function refreshCatalog() {
  catalog = await fetchCatalog()
  selected = new Set([...selected].filter((key) => catalog.some((model) => model.key === key)))
  renderList()
  await showSelection()
}

filter.addEventListener('input', renderList)
clipSelect.addEventListener('change', () => viewer.playClip(clipSelect.value))
element<HTMLInputElement>('shadows').addEventListener('change', (event) => viewer.setShadows((event.target as HTMLInputElement).checked))
element<HTMLInputElement>('night').addEventListener('change', (event) => viewer.setNight((event.target as HTMLInputElement).checked))
element<HTMLInputElement>('grid').addEventListener('change', (event) => viewer.setGrid((event.target as HTMLInputElement).checked))
element('frame').addEventListener('click', () => viewer.frame())
import.meta.hot?.on('models-changed', () => void refreshCatalog())

void refreshCatalog()
