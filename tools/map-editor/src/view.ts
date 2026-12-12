import { TEAM_COLORS } from '../../../src/shared/core/teams'
import { propBox, type GameMap, type Material } from '../../../src/shared/map/map'
import { positionOf, type Pick } from './model'

const MATERIAL_COLORS: Record<Material, string> = { concrete: '#8b8d91', brick: '#a4533f', metal: '#5f7488', wood: '#8a6238', sand: '#cbb68a', tile: '#6aa6a0' }
const GRID = 5

// The map seen from above: x to the right, z downwards, so that yaw 0 looks up the screen.
export class MapCanvas {
  cx = 0
  cz = 0
  scale = 10
  private readonly context: CanvasRenderingContext2D

  constructor(readonly canvas: HTMLCanvasElement) {
    this.context = canvas.getContext('2d')!
  }

  toWorld(px: number, py: number): [number, number] {
    return [(px - this.canvas.width / 2) / this.scale + this.cx, (py - this.canvas.height / 2) / this.scale + this.cz]
  }

  private toScreen(x: number, z: number): [number, number] {
    return [(x - this.cx) * this.scale + this.canvas.width / 2, (z - this.cz) * this.scale + this.canvas.height / 2]
  }

  resize(): void {
    const { width, height } = this.canvas.getBoundingClientRect()
    this.canvas.width = width
    this.canvas.height = height
  }

  zoom(factor: number, px: number, py: number): void {
    const [x, z] = this.toWorld(px, py)
    this.scale = Math.min(60, Math.max(3, this.scale * factor))
    this.cx = x - (px - this.canvas.width / 2) / this.scale
    this.cz = z - (py - this.canvas.height / 2) / this.scale
  }

  pan(dx: number, dy: number): void {
    this.cx -= dx / this.scale
    this.cz -= dy / this.scale
  }

  draw(map: GameMap, selection: Pick | null, drag: { from: [number, number]; to: [number, number] } | null): void {
    const c = this.context
    c.clearRect(0, 0, this.canvas.width, this.canvas.height)
    c.fillStyle = '#101216'
    c.fillRect(0, 0, this.canvas.width, this.canvas.height)
    this.grid()
    ;[...map.blocks]
      .map((block, index) => ({ block, index }))
      .sort((a, b) => a.block.max[1] - b.block.max[1])
      .forEach(({ block, index }) => {
        const [x0, y0] = this.toScreen(block.min[0], block.min[2])
        const [x1, y1] = this.toScreen(block.max[0], block.max[2])
        c.globalAlpha = block.min[1] < 0 ? 0.35 : 0.55 + Math.min(0.45, block.max[1] / 14)
        c.fillStyle = MATERIAL_COLORS[block.material]
        c.fillRect(x0, y0, x1 - x0, y1 - y0)
        c.globalAlpha = 1
        c.strokeStyle = selection?.kind === 'block' && selection.index === index ? '#f59e0b' : 'rgba(0,0,0,0.5)'
        c.lineWidth = selection?.kind === 'block' && selection.index === index ? 2 : 1
        c.strokeRect(x0, y0, x1 - x0, y1 - y0)
      })
    map.props.forEach((spot, index) => {
      const { min, max } = propBox(spot)
      const [x0, y0] = this.toScreen(min[0], min[2])
      const [x1, y1] = this.toScreen(max[0], max[2])
      c.fillStyle = '#c8995c'
      c.fillRect(x0, y0, x1 - x0, y1 - y0)
      c.strokeStyle = selection?.kind === 'prop' && selection.index === index ? '#f59e0b' : '#3a2a16'
      c.strokeRect(x0, y0, x1 - x0, y1 - y0)
    })
    map.sites?.forEach(({ id, at, radius }, index) => {
      const [x, y] = this.toScreen(at[0], at[2])
      c.strokeStyle = selection?.kind === 'site' && selection.index === index ? '#fff' : '#f2b134'
      c.lineWidth = 2
      c.beginPath()
      c.arc(x, y, radius * this.scale, 0, Math.PI * 2)
      c.stroke()
      this.label(id, x, y, '#f2b134')
    })
    map.rescueZones?.forEach(({ id, at, radius }, index) => {
      const [x, y] = this.toScreen(at[0], at[2])
      c.strokeStyle = selection?.kind === 'rescue' && selection.index === index ? '#fff' : '#4fd18b'
      c.lineWidth = 2
      c.beginPath()
      c.arc(x, y, radius * this.scale, 0, Math.PI * 2)
      c.stroke()
      this.label(id, x, y, '#4fd18b')
    })
    map.hostages?.forEach((at, index) => this.marker(at, '#e8e8e8', 'H', selection?.kind === 'hostage' && selection.index === index))
    Object.entries(map.flags ?? {}).forEach(([team, at]) => this.marker(at, TEAM_COLORS[team as 'vanguard' | 'syndicate'], 'F', selection?.kind === 'flag' && selection.team === team))
    map.spawns.forEach(({ at, yaw, team }, index) => this.spawn(at, yaw, team ? TEAM_COLORS[team] : '#cfd3da', selection?.kind === 'spawn' && selection.index === index))
    if (selection && selection.kind !== 'block') {
      const at = positionOf(map, selection)
      const [x, y] = this.toScreen(at[0], at[2])
      c.strokeStyle = '#f59e0b'
      c.lineWidth = 2
      c.strokeRect(x - 10, y - 10, 20, 20)
    }
    if (drag) {
      const [x0, y0] = this.toScreen(...drag.from)
      const [x1, y1] = this.toScreen(...drag.to)
      c.strokeStyle = '#f59e0b'
      c.setLineDash([5, 4])
      c.strokeRect(x0, y0, x1 - x0, y1 - y0)
      c.setLineDash([])
    }
  }

  private grid(): void {
    const c = this.context
    const [x0, z0] = this.toWorld(0, 0)
    const [x1, z1] = this.toWorld(this.canvas.width, this.canvas.height)
    c.strokeStyle = 'rgba(255,255,255,0.07)'
    c.lineWidth = 1
    for (let x = Math.floor(x0 / GRID) * GRID; x <= x1; x += GRID) {
      const [px] = this.toScreen(x, 0)
      c.beginPath()
      c.moveTo(px, 0)
      c.lineTo(px, this.canvas.height)
      c.stroke()
    }
    for (let z = Math.floor(z0 / GRID) * GRID; z <= z1; z += GRID) {
      const [, py] = this.toScreen(0, z)
      c.beginPath()
      c.moveTo(0, py)
      c.lineTo(this.canvas.width, py)
      c.stroke()
    }
  }

  private label(text: string, x: number, y: number, color: string): void {
    this.context.fillStyle = color
    this.context.font = 'bold 14px system-ui'
    this.context.textAlign = 'center'
    this.context.textBaseline = 'middle'
    this.context.fillText(text, x, y)
  }

  private marker(at: readonly number[], color: string, text: string, selected: boolean): void {
    const [x, y] = this.toScreen(at[0]!, at[2]!)
    this.context.fillStyle = color
    this.context.beginPath()
    this.context.arc(x, y, 9, 0, Math.PI * 2)
    this.context.fill()
    this.context.strokeStyle = selected ? '#fff' : '#000'
    this.context.stroke()
    this.label(text, x, y, '#111')
  }

  private spawn(at: readonly number[], yaw: number, color: string, selected: boolean): void {
    const c = this.context
    const [x, y] = this.toScreen(at[0]!, at[2]!)
    const [dx, dz] = [-Math.sin(yaw), -Math.cos(yaw)]
    c.fillStyle = color
    c.strokeStyle = selected ? '#fff' : '#000'
    c.lineWidth = selected ? 2 : 1
    c.beginPath()
    c.moveTo(x + dx * 11, y + dz * 11)
    c.lineTo(x - dx * 7 - dz * 7, y - dz * 7 + dx * 7)
    c.lineTo(x - dx * 7 + dz * 7, y - dz * 7 - dx * 7)
    c.closePath()
    c.fill()
    c.stroke()
  }
}
