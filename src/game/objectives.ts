import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { TEAM_COLORS, TEAMS, type Team } from '../shared/core/teams'
import type { ObjectiveView } from '../shared/core/types'
import type { GameMap } from '../shared/map/map'
import { tint } from './models'
import { softTexture } from './softTexture'

const SITE_COLOR = 0xf2b134
const RESCUE_COLOR = 0x4fd18b
const BOMB_LIGHT = 0xff3b2e

const letterTexture = (letter: string, color: number) => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const context = canvas.getContext('2d')!
  context.font = 'bold 100px sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = `#${color.toString(16)}`
  context.strokeStyle = '#1b1a17'
  context.lineWidth = 8
  context.strokeText(letter, 64, 70)
  context.fillText(letter, 64, 70)
  return new THREE.CanvasTexture(canvas)
}

// Bomb sites and the bomb, drawn from what the host reports.
export class Objectives {
  readonly group = new THREE.Group()
  private readonly sites = new THREE.Group()
  private readonly zones = new THREE.Group()
  private readonly bases = new THREE.Group()
  private readonly flags = new Map<Team, THREE.Object3D>()
  private readonly bomb: THREE.Group
  private readonly light: THREE.Sprite
  private readonly disposables: { dispose: () => void }[] = []

  constructor(bomb: GLTF, flag: GLTF) {
    this.bomb = new THREE.Group()
    this.bomb.add(bomb.scene.clone())
    this.light = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(), color: BOMB_LIGHT, transparent: true, depthWrite: false }))
    this.light.position.set(0.1, 0.1, 0.33)
    this.light.scale.setScalar(0.9)
    this.bomb.add(this.light)
    this.bomb.visible = false
    TEAMS.forEach((team) => {
      const banner = flag.scene.clone()
      tint(banner, TEAM_COLORS[team])
      banner.visible = false
      this.flags.set(team, banner)
      this.group.add(banner)
    })
    this.group.add(this.sites, this.zones, this.bases, this.bomb)
  }

  setMap(map: GameMap): void {
    this.sites.clear()
    this.zones.clear()
    this.bases.clear()
    this.disposables.splice(0).forEach((item) => item.dispose())
    this.mark(this.sites, map.sites ?? [], SITE_COLOR)
    this.mark(this.zones, map.rescueZones ?? [], RESCUE_COLOR)
    TEAMS.forEach((team) => {
      const at = map.flags?.[team]
      if (!at) return
      const base = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.6, 32), new THREE.MeshBasicMaterial({ color: TEAM_COLORS[team], transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }))
      base.rotation.x = -Math.PI / 2
      base.position.set(at[0], at[1] + 0.06, at[2])
      this.bases.add(base)
      this.disposables.push(base.geometry, base.material)
    })
  }

  private mark(parent: THREE.Group, areas: GameMap['sites'] & object, color: number): void {
    areas.forEach(({ id, at, radius }) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.2, radius, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }))
      ring.rotation.x = -Math.PI / 2
      ring.position.set(at[0], at[1] + 0.06, at[2])
      const wall = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, 3, 32, 1, true),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }),
      )
      wall.position.set(at[0], at[1] + 1.5, at[2])
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: letterTexture(id, color), transparent: true, depthTest: false }))
      label.position.set(at[0], at[1] + 3.6, at[2])
      label.scale.setScalar(2.4)
      parent.add(ring, wall, label)
      this.disposables.push(ring.geometry, ring.material, wall.geometry, wall.material, label.material, label.material.map!)
    })
  }

  update(objective: ObjectiveView | null, time: number): void {
    this.sites.visible = objective?.kind === 'bomb'
    this.zones.visible = objective?.kind === 'hostage'
    this.bases.visible = objective?.kind === 'flag'
    TEAMS.forEach((team) => {
      const banner = this.flags.get(team)!
      const view = objective?.kind === 'flag' ? objective.flags.find((flag) => flag.team === team) : undefined
      banner.visible = view !== undefined
      if (!view) return
      banner.position.set(...view.pos)
      banner.rotation.y = Math.sin(time * 2 + (team === 'vanguard' ? 0 : 2)) * 0.15
    })
    const showing = objective?.kind === 'bomb' && (objective.state === 'dropped' || objective.state === 'planted')
    this.bomb.visible = showing
    if (objective?.kind !== 'bomb' || !showing) return
    this.bomb.position.set(...objective.pos)
    const planted = objective.state === 'planted'
    const rate = planted ? 2 + (40 - objective.fuse) / 4 : 1
    this.light.material.opacity = planted ? (Math.sin(time * rate * Math.PI * 2) > 0 ? 1 : 0.1) : 0.4
  }

  dispose(): void {
    this.group.removeFromParent()
    this.disposables.forEach((item) => item.dispose())
    this.light.material.dispose()
  }
}
