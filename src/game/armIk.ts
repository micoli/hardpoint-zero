import * as THREE from 'three'

// Shoulder to elbow and elbow to the middle of the glove, as modelled on the soldier.
const UPPER = 0.3
const LOWER = 0.3
const DOWN = new THREE.Vector3(0, -1, 0)

const shoulder = new THREE.Vector3()
const direction = new THREE.Vector3()
const elbow = new THREE.Vector3()
const bend = new THREE.Vector3()
const upperDirection = new THREE.Vector3()
const lowerDirection = new THREE.Vector3()
const parentWorld = new THREE.Quaternion()
const upperWorld = new THREE.Quaternion()

// Two-bone solve: bends the arm so the glove reaches the world-space target, the elbow pushed towards the world-space pole.
// Both bones hang along -Y at rest, and world matrices must be up to date.
export const reachWith = (arm: THREE.Object3D, forearm: THREE.Object3D, target: THREE.Vector3, pole: THREE.Vector3): void => {
  arm.getWorldPosition(shoulder)
  direction.copy(target).sub(shoulder)
  const reach = THREE.MathUtils.clamp(direction.length(), Math.abs(UPPER - LOWER) + 1e-3, UPPER + LOWER - 1e-3)
  direction.normalize()
  const along = (UPPER * UPPER - LOWER * LOWER + reach * reach) / (2 * reach)
  const height = Math.sqrt(Math.max(0, UPPER * UPPER - along * along))
  bend.copy(pole).addScaledVector(direction, -pole.dot(direction)).normalize()
  elbow.copy(shoulder).addScaledVector(direction, along).addScaledVector(bend, height)

  upperDirection.copy(elbow).sub(shoulder).normalize()
  lowerDirection.copy(shoulder).addScaledVector(direction, reach).sub(elbow).normalize()
  arm.parent!.getWorldQuaternion(parentWorld)
  arm.quaternion.setFromUnitVectors(DOWN, upperDirection.applyQuaternion(parentWorld.invert()))
  parentWorld.invert()
  upperWorld.copy(parentWorld).multiply(arm.quaternion)
  forearm.quaternion.setFromUnitVectors(DOWN, lowerDirection.applyQuaternion(upperWorld.invert()))
}
