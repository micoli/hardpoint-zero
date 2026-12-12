import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Avatar } from './src/game/avatar'
import { loadModel } from './src/game/models'

const ids = ['rifle', 'pistol', 'knife', 'gnat', 'longshot', 'frag'] as const
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(innerWidth, innerHeight)
document.body.appendChild(renderer.domElement)
const scene = new THREE.Scene()
scene.background = new THREE.Color(0xdfe6ee)
scene.add(new THREE.HemisphereLight(0xffffff, 0x8890a0, 2.2))
const sun = new THREE.DirectionalLight(0xffffff, 2)
sun.position.set(-5, 4, 0)
scene.add(sun)
const character = await loadModel('characters/soldier')
const weapons: any = {}
for (const id of ids) weapons[id] = await loadModel(`weapons/${id}`)
const avatars = ids.map((_, i) => {
  const avatar = new Avatar(character, weapons, '#d04030')
  avatar.group.position.set(0, 0, (i - 2.5) * 1.1)
  scene.add(avatar.group)
  return avatar
})
const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.1, 50)
camera.position.set(-6, 1.3, 0)
const controls = new OrbitControls(camera, renderer.domElement)
controls.target.set(0, 1.0, 0)
controls.update()
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
})
const speed = Number(new URLSearchParams(location.search).get('speed') ?? 0)
const loop = () => {
  avatars.forEach((avatar, i) => {
    avatar.update({ id: 'x', pos: [0, 0, (i - 2.5) * 1.1], yaw: 0, pitch: 0, crouched: false, alive: true, weapon: ids[i], speed } as any, 1 / 60)
  })
  controls.update()
  renderer.render(scene, camera)
  requestAnimationFrame(loop)
}
loop()
