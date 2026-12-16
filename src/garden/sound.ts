// Quiet, local synthesis. Create the audio context only on a deliberate tap.
export function ambience(ctx: AudioContext) {
  const master = ctx.createGain()
  master.gain.value = 0
  master.gain.linearRampToValueAtTime(0.13, ctx.currentTime + 1)
  master.connect(ctx.destination)
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const wind = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter()
  wind.buffer = buffer
  wind.loop = true
  filter.frequency.value = 450
  wind.connect(filter).connect(master)
  wind.start()
  function sing() {
    const time = ctx.currentTime,
      base = 1300 + Math.random() * 1250
    filter.frequency.linearRampToValueAtTime(350 + Math.random() * 650, time + 3)
    for (let i = 0; i < 3; i++) {
      const start = time + i * 0.21,
        osc = ctx.createOscillator(),
        volume = ctx.createGain()
      osc.frequency.setValueAtTime(base + i * 110, start)
      osc.frequency.exponentialRampToValueAtTime(base * 1.48, start + 0.06)
      osc.frequency.exponentialRampToValueAtTime(base * 0.95, start + 0.16)
      volume.gain.setValueAtTime(0, start)
      volume.gain.linearRampToValueAtTime(0.075, start + 0.035)
      volume.gain.linearRampToValueAtTime(0, start + 0.17)
      osc.connect(volume).connect(master)
      osc.start(start)
      osc.stop(start + 0.18)
    }
    timer = window.setTimeout(sing, 3800 + Math.random() * 9000)
  }
  let timer = window.setTimeout(sing, 1100)
  function sync() {
    if (document.hidden) {
      clearTimeout(timer)
      void ctx.suspend()
    } else {
      void ctx.resume()
      clearTimeout(timer)
      timer = window.setTimeout(sing, 1100)
    }
  }
  document.addEventListener('visibilitychange', sync)
  return () => {
    document.removeEventListener('visibilitychange', sync)
    clearTimeout(timer)
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
    window.setTimeout(() => void ctx.close(), 300)
  }
}
