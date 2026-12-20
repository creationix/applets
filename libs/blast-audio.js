// Short synthesized effects. No audio files or background soundtrack.
export function effects () {
  let audio, noise
  function unlock () {
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    if (!audio) {
      audio = new Context()
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {})
  }
  function play (kind) {
    if (audio?.state !== 'running') return
    const now = audio.currentTime
    if (kind === 'equip') {
      for (const [i,note] of [523,659,784,1047].entries()) {
        const start = now+i*.085
        const osc = audio.createOscillator()
        const level = audio.createGain()
        osc.frequency.value = note
        level.gain.setValueAtTime(.075,start)
        level.gain.exponentialRampToValueAtTime(.001,start+.36)
        osc.connect(level).connect(audio.destination)
        osc.start(start)
        osc.stop(start+.36)
      }
      return
    }
    if (kind === 'gem' || kind === 'pop') {
      const osc = audio.createOscillator()
      const level = audio.createGain()
      osc.frequency.setValueAtTime(kind === 'gem' ? 660 : 380, now)
      osc.frequency.exponentialRampToValueAtTime(kind === 'gem' ? 1320 : 100, now + .13)
      level.gain.setValueAtTime(.09, now)
      level.gain.exponentialRampToValueAtTime(.001, now + .2)
      osc.connect(level).connect(audio.destination)
      osc.start(now)
      osc.stop(now + .2)
      return
    }
    const [duration, frequency, volume] = {
      smack: [.13, 950, .23], ouch: [.34, 550, .28],
      hit: [0.09, 1200, 0.13], break: [0.2, 2400, 0.2],
      boom: [0.9, 650, 0.5], fuse: [0.5, 5500, 0.05]
    }[kind]
    const src = audio.createBufferSource()
    src.buffer = noise
    const filter = audio.createBiquadFilter()
    filter.frequency.setValueAtTime(frequency, now)
    filter.frequency.exponentialRampToValueAtTime(90, now + duration)
    const gain = audio.createGain()
    gain.gain.setValueAtTime(volume, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
    src.connect(filter).connect(gain).connect(audio.destination)
    src.start(now)
    src.stop(now + duration)
  }
  return { unlock, play, dispose: () => audio?.close() }
}
