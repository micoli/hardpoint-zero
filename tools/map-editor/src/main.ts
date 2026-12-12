import { TEAMS, type Team } from '../../../src/shared/core/teams'
import { MATERIALS, MODES, type GameMap, type Material } from '../../../src/shared/map/map'
import { PROPS, type PropModel } from '../../../src/shared/map/props'
import { serializeMap } from '../../../src/shared/map/serialize'
import { validateMap, type Finding } from '../../../src/shared/map/validate'
import { addBlock, addFlag, addHostage, addProp, addRescueZone, addSite, addSpawn, emptyMap, fieldsOf, mapFields, moveBy, pickAt, positionOf, remove, rotate, snap, toggleMode, TOOLS, type Field, type Pick, type Tool } from './model'
import { MapCanvas } from './view'

const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

const canvas = new MapCanvas(element<HTMLCanvasElement>('canvas'))
const mapSelect = element<HTMLSelectElement>('maps')
const status = element('status')
const findingsPanel = element('findings')
const inspector = element('inspector')

let maps: GameMap[] = []
let map: GameMap = emptyMap('new-map', 'New map')
let selection: Pick | null = null
let tool: Tool = 'select'
let drag: { from: [number, number]; to: [number, number] } | null = null
let moving: { x: number; z: number } | null = null
let panning: { x: number; y: number } | null = null
let undo: string[] = []
let redo: string[] = []
let saved = JSON.stringify(map)
let findings: Finding[] = []

const options = (select: HTMLSelectElement, values: readonly string[]) => values.forEach((value) => select.append(new Option(value, value)))
options(element('material'), MATERIALS)
options(element('prop'), Object.keys(PROPS))
options(element('team'), ['none', ...TEAMS])

const settings = () => ({
  material: element<HTMLSelectElement>('material').value as Material,
  prop: element<HTMLSelectElement>('prop').value as PropModel,
  team: element<HTMLSelectElement>('team').value as Team | 'none',
  floor: Number(element<HTMLInputElement>('floor').value),
  top: Number(element<HTMLInputElement>('top').value),
  step: Number(element<HTMLSelectElement>('snap').value),
})

const say = (message: string) => (status.textContent = message)

const dirty = () => JSON.stringify(map) !== saved

const render = () => {
  canvas.draw(map, selection, drag)
  say(`${map.id}${dirty() ? ' (unsaved)' : ''}`)
}

const remember = () => {
  undo.push(JSON.stringify(map))
  redo = []
}

const restore = (json: string) => {
  map = JSON.parse(json) as GameMap
  selection = null
  refresh()
}

const field = (target: HTMLElement, { label, value, choices, set }: Field, onChange: () => void) => {
  const row = document.createElement('label')
  row.append(label)
  const input = choices ? document.createElement('select') : document.createElement('input')
  if (input instanceof HTMLSelectElement) {
    options(input, choices!)
    input.value = String(value)
  } else input.value = String(value)
  input.addEventListener('change', () => {
    remember()
    set(input.value)
    onChange()
  })
  row.append(input)
  target.append(row)
}

const refreshInspector = () => {
  inspector.replaceChildren()
  const title = (text: string) => inspector.append(Object.assign(document.createElement('h3'), { textContent: text }))
  title('Map')
  mapFields(map).forEach((entry) => field(inspector, entry, refresh))
  const modes = document.createElement('div')
  MODES.forEach((mode) => {
    const row = document.createElement('label')
    const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: map.modes.includes(mode) })
    box.addEventListener('change', () => {
      remember()
      toggleMode(map, mode, box.checked)
      refresh()
    })
    row.append(mode, box)
    modes.append(row)
  })
  inspector.append(modes)
  if (!selection) return
  title(selection.kind)
  fieldsOf(map, selection).forEach((entry) => field(inspector, entry, refresh))
}

const validate = () => {
  findings = validateMap(structuredClone(map))
  findingsPanel.replaceChildren(
    ...(findings.length === 0 ? [Object.assign(document.createElement('div'), { className: 'ok', textContent: 'No finding.' })] : findings.map(({ level, message }) => Object.assign(document.createElement('div'), { className: level, textContent: `${level}: ${message}` }))),
  )
}

function refresh() {
  refreshInspector()
  render()
}

const load = (next: GameMap) => {
  map = structuredClone(next)
  saved = JSON.stringify(map)
  selection = null
  undo = []
  redo = []
  findingsPanel.replaceChildren()
  refresh()
}

const refreshMaps = () => {
  mapSelect.replaceChildren(...maps.map(({ id, name }) => new Option(`${name} (${id})`, id)))
  if (maps.some(({ id }) => id === map.id)) mapSelect.value = map.id
}

const save = async () => {
  validate()
  if (findings.some(({ level }) => level === 'error')) return say('Fix the errors before saving.')
  const response = await fetch(`/api/maps/${map.id}`, { method: 'PUT', body: serializeMap(map) })
  if (!response.ok) return say('Saving failed.')
  saved = JSON.stringify(map)
  maps = [...maps.filter(({ id }) => id !== map.id), structuredClone(map)]
  refreshMaps()
  render()
}

const place = (x: number, z: number) => {
  const { prop, team, floor, step } = settings()
  const [px, pz] = [snap(x, step), snap(z, step)]
  remember()
  if (tool === 'prop') selection = addProp(map, prop, px, pz, floor)
  else if (tool === 'spawn') selection = addSpawn(map, team === 'none' ? null : team, px, pz, floor)
  else if (tool === 'site') selection = addSite(map, px, pz, floor)
  else if (tool === 'rescue') selection = addRescueZone(map, px, pz, floor)
  else if (tool === 'hostage') selection = addHostage(map, px, pz, floor)
  else if (tool === 'flag') selection = addFlag(map, team === 'none' ? 'vanguard' : team, px, pz, floor)
  refresh()
}

const pointer = (event: PointerEvent): [number, number] => {
  const bounds = canvas.canvas.getBoundingClientRect()
  return canvas.toWorld(event.clientX - bounds.left, event.clientY - bounds.top)
}

canvas.canvas.addEventListener('contextmenu', (event) => event.preventDefault())
canvas.canvas.addEventListener('pointerdown', (event) => {
  canvas.canvas.setPointerCapture(event.pointerId)
  if (event.button === 2 || event.button === 1) {
    panning = { x: event.clientX, y: event.clientY }
    return
  }
  const [x, z] = pointer(event)
  const { step } = settings()
  if (tool === 'block') {
    drag = { from: [snap(x, step), snap(z, step)], to: [snap(x, step), snap(z, step)] }
    return
  }
  if (tool !== 'select') return place(x, z)
  selection = pickAt(map, x, z)
  if (selection) {
    remember()
    moving = { x, z }
  }
  refresh()
})
canvas.canvas.addEventListener('pointermove', (event) => {
  if (panning) {
    canvas.pan(event.clientX - panning.x, event.clientY - panning.y)
    panning = { x: event.clientX, y: event.clientY }
    return render()
  }
  const [x, z] = pointer(event)
  const { step } = settings()
  if (drag) {
    drag.to = [snap(x, step), snap(z, step)]
    return render()
  }
  if (!moving || !selection) return
  const [dx, dz] = [snap(x - moving.x, step), snap(z - moving.z, step)]
  if (dx === 0 && dz === 0) return
  moveBy(map, selection, dx, dz)
  moving = { x: moving.x + dx, z: moving.z + dz }
  render()
})
canvas.canvas.addEventListener('pointerup', () => {
  panning = null
  if (moving) refreshInspector()
  moving = null
  if (!drag) return
  const { from, to } = drag
  drag = null
  if (Math.abs(to[0] - from[0]) < 0.5 || Math.abs(to[1] - from[1]) < 0.5) return render()
  const { floor, top, material } = settings()
  remember()
  selection = addBlock(map, from, to, floor, top, material)
  refresh()
})
canvas.canvas.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault()
    const bounds = canvas.canvas.getBoundingClientRect()
    canvas.zoom(event.deltaY < 0 ? 1.15 : 1 / 1.15, event.clientX - bounds.left, event.clientY - bounds.top)
    render()
  },
  { passive: false },
)

window.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
  if ((event.ctrlKey || event.metaKey) && event.key === 'z') {
    event.preventDefault()
    const previous = undo.pop()
    if (previous === undefined) return
    redo.push(JSON.stringify(map))
    return restore(previous)
  }
  if ((event.ctrlKey || event.metaKey) && (event.key === 'y' || (event.key === 'Z' && event.shiftKey))) {
    const next = redo.pop()
    if (next === undefined) return
    undo.push(JSON.stringify(map))
    return restore(next)
  }
  if (event.key === 'Escape') {
    selection = null
    return refresh()
  }
  if (!selection) return
  const { step } = settings()
  const nudge = step || 0.5
  const arrows: Record<string, [number, number]> = { ArrowLeft: [-nudge, 0], ArrowRight: [nudge, 0], ArrowUp: [0, -nudge], ArrowDown: [0, nudge] }
  if (arrows[event.key]) {
    event.preventDefault()
    remember()
    moveBy(map, selection, ...arrows[event.key]!)
    return refresh()
  }
  if (event.key === 'r' || event.key === 'R') {
    remember()
    rotate(map, selection)
    return refresh()
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    remember()
    remove(map, selection)
    selection = null
    refresh()
  }
})

const toolButtons = element('tool-buttons')
TOOLS.forEach((name) => {
  const button = Object.assign(document.createElement('button'), { type: 'button', textContent: name })
  button.setAttribute('aria-pressed', String(name === tool))
  button.addEventListener('click', () => {
    tool = name
    toolButtons.querySelectorAll('button').forEach((other) => other.setAttribute('aria-pressed', String(other === button)))
  })
  toolButtons.append(button)
})

element('save').addEventListener('click', () => void save())
element('validate').addEventListener('click', validate)
element('undo').addEventListener('click', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true })))
element('redo').addEventListener('click', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true })))
element('new').addEventListener('click', () => {
  const id = prompt('Map id (lowercase letters, digits and dashes)')
  if (!id || !/^[a-z][a-z0-9-]{1,31}$/.test(id)) return
  load(emptyMap(id, id.replace(/-/g, ' ')))
  maps = [...maps.filter((candidate) => candidate.id !== id), structuredClone(map)]
  refreshMaps()
})
mapSelect.addEventListener('change', () => {
  const chosen = maps.find(({ id }) => id === mapSelect.value)
  if (chosen && (!dirty() || confirm('Discard unsaved changes?'))) load(chosen)
  else refreshMaps()
})
window.addEventListener('beforeunload', (event) => dirty() && event.preventDefault())
new ResizeObserver(() => {
  canvas.resize()
  render()
}).observe(canvas.canvas)

void fetch('/api/maps')
  .then((response) => response.json() as Promise<GameMap[]>)
  .then((loaded) => {
    maps = loaded
    const first = maps[0]
    if (first) load(first)
    refreshMaps()
    canvas.resize()
    render()
  })
