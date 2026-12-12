import type { WeaponId } from '../shared/core/weapons'
import { getPreferences } from './preferences'
import { readItem, writeItem } from './storage'

const MUTE_KEY = 'muted'
// Sounds farther than this are not played at all.
const HEARING_RANGE = 60

let context: AudioContext | null = null
let master: GainNode | null = null
let noiseBuffer: AudioBuffer | null = null

export const isMuted = () => readItem(MUTE_KEY) === 'true'

export const setMuted = (muted: boolean) => {
  writeItem(MUTE_KEY, String(muted))
  applyVolume()
}

export const applyVolume = () => {
  if (!master || !context) return
  master.gain.setTargetAtTime(isMuted() ? 0 : getPreferences().volume, context.currentTime, 0.05)
}

// Browsers only let audio start from a user gesture.
const unlock = () => {
  if (!context) {
    context = new AudioContext()
    master = context.createGain()
    master.connect(context.destination)
    const length = context.sampleRate
    noiseBuffer = context.createBuffer(1, length, context.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
    applyVolume()
  }
  void context.resume()
}

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
}

type Position = [number, number, number] | null

// A sound at a place in the world goes through a panner; one without a place is the player's own.
const output = (audio: AudioContext, at: Position): AudioNode => {
  if (!at) return master!
  const panner = audio.createPanner()
  panner.panningModel = 'HRTF'
  panner.distanceModel = 'inverse'
  panner.refDistance = 2
  panner.rolloffFactor = 1.3
  panner.positionX.value = at[0]
  panner.positionY.value = at[1]
  panner.positionZ.value = at[2]
  panner.connect(master!)
  return panner
}

const noise = (audio: AudioContext, destination: AudioNode, start: number, duration: number, gain: number, filter: BiquadFilterType, frequency: number, q = 1) => {
  const source = audio.createBufferSource()
  source.buffer = noiseBuffer
  source.playbackRate.value = 0.8 + Math.random() * 0.4
  const shaping = audio.createBiquadFilter()
  shaping.type = filter
  shaping.frequency.value = frequency
  shaping.Q.value = q
  const envelope = audio.createGain()
  envelope.gain.setValueAtTime(gain, start)
  envelope.gain.exponentialRampToValueAtTime(0.0008, start + duration)
  source.connect(shaping).connect(envelope).connect(destination)
  source.start(start, Math.random() * 0.5, duration + 0.05)
}

const tone = (audio: AudioContext, destination: AudioNode, start: number, duration: number, gain: number, from: number, to: number, wave: OscillatorType = 'sine') => {
  const oscillator = audio.createOscillator()
  oscillator.type = wave
  oscillator.frequency.setValueAtTime(from, start)
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration)
  const envelope = audio.createGain()
  envelope.gain.setValueAtTime(gain, start)
  envelope.gain.exponentialRampToValueAtTime(0.0008, start + duration)
  oscillator.connect(envelope).connect(destination)
  oscillator.start(start)
  oscillator.stop(start + duration + 0.02)
}

const ready = () => (context && master && noiseBuffer && context.state === 'running' ? context : null)

export const listen = (position: [number, number, number], forward: [number, number, number]) => {
  const audio = ready()
  if (!audio) return
  const listener = audio.listener
  const now = audio.currentTime
  // Firefox has no AudioParam on the listener, only the legacy setters.
  if (!listener.positionX) {
    listener.setPosition(...position)
    listener.setOrientation(...forward, 0, 1, 0)
    return
  }
  listener.positionX.setTargetAtTime(position[0], now, 0.01)
  listener.positionY.setTargetAtTime(position[1], now, 0.01)
  listener.positionZ.setTargetAtTime(position[2], now, 0.01)
  listener.forwardX.setTargetAtTime(forward[0], now, 0.01)
  listener.forwardY.setTargetAtTime(forward[1], now, 0.01)
  listener.forwardZ.setTargetAtTime(forward[2], now, 0.01)
  listener.upX.value = 0
  listener.upY.value = 1
  listener.upZ.value = 0
}

const within = (at: Position, listener: [number, number, number]) =>
  !at || Math.hypot(at[0] - listener[0], at[1] - listener[1], at[2] - listener[2]) < HEARING_RANGE

interface Voice {
  crack: number
  crackLength: number
  crackGain: number
  boom: number
  boomLength: number
  thump: number
}

const VOICES: Record<'light' | 'pistol' | 'heavyPistol' | 'smg' | 'rifle' | 'shotgun' | 'sniper' | 'machineGun', Voice> = {
  light: { crack: 2600, crackLength: 0.1, crackGain: 0.55, boom: 800, boomLength: 0.2, thump: 220 },
  pistol: { crack: 2100, crackLength: 0.16, crackGain: 0.7, boom: 600, boomLength: 0.35, thump: 190 },
  heavyPistol: { crack: 1700, crackLength: 0.2, crackGain: 0.85, boom: 500, boomLength: 0.4, thump: 150 },
  smg: { crack: 2400, crackLength: 0.12, crackGain: 0.6, boom: 700, boomLength: 0.25, thump: 200 },
  rifle: { crack: 1400, crackLength: 0.22, crackGain: 0.9, boom: 600, boomLength: 0.5, thump: 140 },
  shotgun: { crack: 900, crackLength: 0.3, crackGain: 1, boom: 400, boomLength: 0.7, thump: 90 },
  sniper: { crack: 1100, crackLength: 0.35, crackGain: 1, boom: 350, boomLength: 1, thump: 70 },
  machineGun: { crack: 1300, crackLength: 0.2, crackGain: 0.95, boom: 500, boomLength: 0.5, thump: 100 },
}

const VOICE_OF: Partial<Record<WeaponId, keyof typeof VOICES>> = {
  pistol: 'pistol',
  quill: 'light',
  vesper: 'heavyPistol',
  wasp: 'smg',
  gnat: 'smg',
  bulwark: 'shotgun',
  kestrel: 'rifle',
  rifle: 'rifle',
  marauder: 'rifle',
  longshot: 'sniper',
  anvil: 'machineGun',
}

export const gunshot = (weapon: WeaponId, at: Position, listener: [number, number, number]) => {
  const audio = ready()
  if (!audio || !within(at, listener)) return
  const out = output(audio, at)
  const now = audio.currentTime
  if (weapon === 'knife') return noise(audio, out, now, 0.12, 0.3, 'highpass', 2500)
  const voice = VOICES[VOICE_OF[weapon] ?? 'rifle']
  noise(audio, out, now, voice.crackLength, voice.crackGain, 'bandpass', voice.crack, 0.7)
  noise(audio, out, now, voice.boomLength, 0.35, 'lowpass', voice.boom)
  tone(audio, out, now, 0.12, 0.5, voice.thump, 45)
}

export const throwSwish = (at: Position, listener: [number, number, number]) => {
  const audio = ready()
  if (!audio || !within(at, listener)) return
  noise(audio, output(audio, at), audio.currentTime, 0.18, 0.25, 'bandpass', 1200, 0.8)
}

export const blast = (weapon: 'frag' | 'flash' | 'smoke', at: Position, listener: [number, number, number]) => {
  const audio = ready()
  if (!audio || !within(at, listener)) return
  const out = output(audio, at)
  const now = audio.currentTime
  if (weapon === 'smoke') return noise(audio, out, now, 0.6, 0.35, 'bandpass', 900, 0.5)
  if (weapon === 'flash') {
    noise(audio, out, now, 0.25, 0.9, 'highpass', 1800)
    return tone(audio, out, now, 0.5, 0.25, 3200, 2800)
  }
  noise(audio, out, now, 0.9, 1, 'lowpass', 500)
  noise(audio, out, now, 0.4, 0.7, 'bandpass', 1500, 0.5)
  tone(audio, out, now, 0.5, 0.8, 90, 30)
}

export const bombBeep = (at: Position, listener: [number, number, number]) => {
  const audio = ready()
  if (!audio || !within(at, listener)) return
  tone(audio, output(audio, at), audio.currentTime, 0.09, 0.5, 1900, 1900)
}

export const bombBang = (at: Position, listener: [number, number, number]) => {
  const audio = ready()
  if (!audio || !within(at, listener)) return
  const out = output(audio, at)
  const now = audio.currentTime
  noise(audio, out, now, 1.6, 1, 'lowpass', 400)
  noise(audio, out, now, 0.6, 0.8, 'bandpass', 1200, 0.5)
  tone(audio, out, now, 0.9, 0.9, 70, 25)
}

// Plant and defuse: two short rising notes.
export const objectiveCue = (at: Position, listener: [number, number, number]) => {
  const audio = ready()
  if (!audio || !within(at, listener)) return
  const out = output(audio, at)
  tone(audio, out, audio.currentTime, 0.12, 0.35, 700, 700)
  tone(audio, out, audio.currentTime + 0.14, 0.2, 0.35, 1050, 1050)
}

export const roundChime = (won: boolean) => {
  const audio = ready()
  if (!audio) return
  const now = audio.currentTime
  const notes = won ? [520, 660, 780] : [330, 260]
  notes.forEach((frequency, i) => tone(audio, master!, now + i * 0.16, 0.25, 0.3, frequency, frequency))
}

// The ring in the ears of a flashed player.
export const ringing = () => {
  const audio = ready()
  if (!audio) return
  tone(audio, master!, audio.currentTime, 2.5, 0.12, 4200, 4000)
}

export const footstep = (at: Position, listener: [number, number, number], loud = 1) => {
  const audio = ready()
  if (!audio || !within(at, listener)) return
  const out = output(audio, at)
  noise(audio, out, audio.currentTime, 0.09, 0.25 * loud, 'lowpass', 900 + Math.random() * 300)
}

export const land = (at: Position, listener: [number, number, number]) => {
  const audio = ready()
  if (!audio || !within(at, listener)) return
  const out = output(audio, at)
  noise(audio, out, audio.currentTime, 0.15, 0.4, 'lowpass', 500)
}

export const hitConfirm = (head: boolean) => {
  const audio = ready()
  if (!audio) return
  tone(audio, master!, audio.currentTime, 0.06, 0.22, head ? 2400 : 1600, head ? 2600 : 1500, 'triangle')
}

export const hurt = () => {
  const audio = ready()
  if (!audio) return
  noise(audio, master!, audio.currentTime, 0.18, 0.5, 'lowpass', 350)
  tone(audio, master!, audio.currentTime, 0.2, 0.3, 120, 60)
}

export const killConfirm = () => {
  const audio = ready()
  if (!audio) return
  tone(audio, master!, audio.currentTime, 0.12, 0.18, 880, 880, 'triangle')
  tone(audio, master!, audio.currentTime + 0.09, 0.2, 0.18, 1320, 1320, 'triangle')
}

export const dryFire = () => {
  const audio = ready()
  if (!audio) return
  tone(audio, master!, audio.currentTime, 0.03, 0.2, 3000, 2000, 'square')
}

export const reloadClick = () => {
  const audio = ready()
  if (!audio) return
  noise(audio, master!, audio.currentTime, 0.05, 0.3, 'highpass', 3000)
  noise(audio, master!, audio.currentTime + 0.35, 0.06, 0.35, 'bandpass', 2000, 2)
}
