export const nextTrack = {
  Off: 'Golden Hour',
  'Golden Hour': 'Honeylight',
  Honeylight: 'Off',
} as const
export type Track = keyof typeof nextTrack

const goldenHour = [
  [196, 293.66, 369.99, 440],
  [164.81, 246.94, 293.66, 392],
  [130.81, 196, 329.63, 440],
  [146.83, 220, 293.66, 369.99],
]

const honeylight = [
  [174.61, 261.63, 329.63, 392],
  [196, 293.66, 349.23, 440],
  [164.81, 246.94, 329.63, 392],
  [130.81, 196, 293.66, 329.63],
]

export function ambience(ctx: AudioContext, track: Exclude<Track, 'Off'>) {
  const piano = track === 'Honeylight'
  const chords = piano ? honeylight : goldenHour
  const birdGain = piano ? 0.016 : 0.025
  const master = ctx.createGain()
  master.gain.value = 0
  master.gain.linearRampToValueAtTime(0.13, ctx.currentTime + 0.45)
  master.connect(ctx.destination)

  function note(
    start: number,
    frequency: number,
    end: number,
    length: number,
    gain: number,
    attack: number,
  ) {
    const osc = ctx.createOscillator()
    const volume = ctx.createGain()
    osc.frequency.setValueAtTime(frequency, start)
    osc.frequency.exponentialRampToValueAtTime(end, start + length * 0.78)
    volume.gain.setValueAtTime(0, start)
    volume.gain.linearRampToValueAtTime(gain, start + attack)
    volume.gain.exponentialRampToValueAtTime(0.00001, start + length)
    osc.connect(volume).connect(master)
    osc.start(start)
    osc.stop(start + length)
  }

  let chord = 0
  let nextChord = ctx.currentTime + 0.025
  let nextBird = ctx.currentTime + (piano ? 3.1 : 2.2)
  let timer: number
  // Schedule against the audio clock so leaving the tab pauses the progression.
  function schedule() {
    const now = ctx.currentTime
    if (nextChord <= now + 0.25) {
      const start = Math.max(nextChord, now)
      const pitches = chords[chord]
      pitches.forEach((f, index) => {
        const at = start + index * (piano ? 0.12 : 0.15)
        const second = f * (piano ? 1.002 : 1.003)
        note(at, f, f, piano ? 12.5 : 10, piano ? 0.027 : 0.034, 1.5)
        note(at, second, second, piano ? 10 : 8, 0.014, piano ? 1.6 : 1.4)
      })
      if (piano) {
        const first = [2, 3, 1, 3][chord]
        const melody = [pitches[first], pitches[2], pitches[1]]
        melody.forEach((pitch, index) => {
          const at = start + 0.24 + index * 1.23
          note(at, pitch * 2, pitch * 2, 4, 0.032, 0.045)
          note(at, pitch * 4, pitch * 4, 1.7, 0.006, 0.025)
        })
      }
      chord = (chord + 1) % chords.length
      nextChord = start + (piano ? 5 : 4.6)
    }
    if (nextBird <= now + 0.25) {
      const start = Math.max(nextBird, now)
      const f = 1400 + Math.random() * 750
      note(start, f, f * 1.42, 0.31, birdGain, 0.076)
      note(start + 0.19, f * 1.32, f * 0.83, 0.28, birdGain * 0.8, 0.05)
      if (Math.random() > 0.35) note(start + 0.48, f * 1.08, f * 1.36, 0.22, birdGain * 0.65, 0.055)
      nextBird = start + (piano ? 8.1 : 6.3) + Math.random() * (piano ? 3.6 : 4.3)
    }
    timer = window.setTimeout(schedule, Math.max(50, (Math.min(nextChord, nextBird) - now - 0.2) * 1000))
  }
  function sync() {
    clearTimeout(timer)
    if (document.hidden) void ctx.suspend()
    else {
      if (ctx.state === 'suspended') void ctx.resume()
      schedule()
    }
  }
  document.addEventListener('visibilitychange', sync)
  sync()
  return () => {
    document.removeEventListener('visibilitychange', sync)
    clearTimeout(timer)
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.045)
    window.setTimeout(() => void ctx.close(), 280)
  }
}
