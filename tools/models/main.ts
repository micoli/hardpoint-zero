import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { writeGlb, type Model } from './glb.ts'
import { palette, TEAM } from './kit.ts'
import { character } from './models/character.ts'
import { bomb, flag } from './models/objectives.ts'
import { barrel, crate, crateSmall, lamp, pallet, sandbags } from './models/props.ts'
import { DESIGNS } from './models/guns.ts'
import { firstPerson, worldWeapon } from './models/weapons.ts'
import { triangleCount } from './mesh.ts'

const TRIANGLE_BUDGET = 3000
const outRoot = process.env.MODELS_OUT ?? resolve(import.meta.dirname, '../../public/models')
const plain = (build: () => Model['parts']) => (): Model => ({ parts: build() })

const GROUPS: { dir: string; models: Record<string, () => Model> }[] = [
  {
    dir: 'props',
    models: { crate: plain(crate), 'crate-small': plain(crateSmall), barrel: plain(barrel), pallet: plain(pallet), sandbags: plain(sandbags), lamp: plain(lamp) },
  },
  {
    dir: 'weapons',
    models: Object.fromEntries(Object.keys(DESIGNS).flatMap((id) => [[id, () => worldWeapon(id)], [`fp-${id}`, () => firstPerson(id)]])),
  },
  { dir: 'objectives', models: { bomb: plain(bomb), flag: plain(flag) } },
  { dir: 'characters', models: { soldier: character } },
]
const names = process.argv.slice(2)

const unknown = names.filter((name) => GROUPS.every(({ models }) => !(name in models)))
if (unknown.length > 0) {
  console.error(`unknown models: ${unknown.join(', ')}`)
  process.exit(1)
}

for (const { dir, models } of GROUPS) {
  const outDir = resolve(outRoot, dir)
  mkdirSync(outDir, { recursive: true })
  for (const name of Object.keys(models).filter((name) => names.length === 0 || names.includes(name))) {
    const model = models[name]!()
    const triangles = await writeGlb(resolve(outDir, `${name}.glb`), name, model, palette, TEAM)
    const status = triangleCount(model.parts) > TRIANGLE_BUDGET ? 'OVER BUDGET' : 'ok'
    console.log(`${dir}/${name}: ${triangles} tris (${status})`)
  }
}
