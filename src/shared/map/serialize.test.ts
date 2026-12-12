import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MAPS } from './map'
import { serializeMap } from './serialize'

describe('serializeMap', () => {
  it.each(Object.values(MAPS))('round-trips $id', (map) => {
    expect(JSON.parse(serializeMap(map))).toEqual(map)
  })

  it.each(Object.values(MAPS))('writes $id as it is committed, so that saving from the editor changes nothing', (map) => {
    expect(serializeMap(map)).toBe(readFileSync(new URL(`./maps/${map.id}.json`, import.meta.url), 'utf8'))
  })

  it('puts each block on its own line', () => {
    const map = { ...MAPS.saltworks!, blocks: MAPS.saltworks!.blocks.slice(0, 2) }
    const lines = serializeMap(map).split('\n').filter((line) => line.includes('"material"'))
    expect(lines).toHaveLength(2)
  })
})
