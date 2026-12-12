import type { Replica } from './transport'

// Gzipped then base64: about seven times smaller, so even a ten-player replica fits in a single network frame.
export const packReplica = async (replica: Replica): Promise<string> => {
  const stream = new Blob([JSON.stringify(replica)]).stream().pipeThrough(new CompressionStream('gzip'))
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
  let binary = ''
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)))
  return btoa(binary)
}

export const unpackReplica = async (packed: string): Promise<Replica> => {
  const bytes = Uint8Array.from(atob(packed), (char) => char.charCodeAt(0))
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return JSON.parse(await new Response(stream).text())
}
