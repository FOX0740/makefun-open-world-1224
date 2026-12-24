// Procedural sound: a gentle pentatonic pluck melody over soft wind, plus
// small effects for pickups, sword swings, shrines and quests. WebAudio only,
// started on the first user gesture; N mutes. No audio files anywhere.

const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
const MELODY = [0, 2, 4, 3, 2, 1, 2, 4, 5, 4, 2, 3, 1, 2, 0, -1];

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let noteIndex = 0;
  let nextNoteAt = 0;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    // Wind: filtered noise, breathing slowly.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.035;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(windGain.gain);
    noise.connect(filter);
    filter.connect(windGain);
    windGain.connect(master);
    noise.start();
    lfo.start();
    nextNoteAt = ctx.currentTime + 0.4;
    return true;
  }

  function pluck(freq, at, volume = 0.16, decay = 1.4) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    osc.connect(gain);
    gain.connect(master);
    osc.start(at);
    osc.stop(at + decay + 0.05);
    // A quiet octave shimmer above.
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2;
    const gain2 = ctx.createGain();
    gain2.gain.setValueAtTime(volume * 0.32, at);
    gain2.gain.exponentialRampToValueAtTime(0.0001, at + decay * 0.6);
    osc2.connect(gain2);
    gain2.connect(master);
    osc2.start(at);
    osc2.stop(at + decay);
  }

  function tone(freq, dur, type = 'sine', volume = 0.18, slideTo = null) {
    if (!ctx) return;
    const at = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  function noiseBurst(dur, freq, volume = 0.14) {
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    /** Schedule the wandering melody; call once per frame. */
    update(isNight) {
      if (!ctx || muted) return;
      while (nextNoteAt < ctx.currentTime + 0.6) {
        const step = MELODY[noteIndex % MELODY.length];
        noteIndex++;
        if (step >= 0) {
          pluck(SCALE[step] * (isNight ? 0.5 : 1), nextNoteAt, isNight ? 0.09 : 0.13, isNight ? 2.2 : 1.5);
          if (noteIndex % 8 === 0) pluck(SCALE[0] / 2, nextNoteAt, 0.10, 3.2);
        }
        nextNoteAt += isNight ? 0.62 : 0.46;
      }
    },
    play(event) {
      if (!ctx || muted) return;
      switch (event) {
        case 'shard': tone(1180, 0.22, 'sine', 0.14, 1760); break;
        case 'herb': tone(760, 0.3, 'sine', 0.14, 1140); break;
        case 'swing': noiseBurst(0.16, 1900, 0.10); break;
        case 'hit': noiseBurst(0.12, 700, 0.18); tone(180, 0.14, 'square', 0.07, 110); break;
        case 'hurt': tone(240, 0.28, 'sawtooth', 0.12, 130); break;
        case 'wolfDie': tone(520, 0.5, 'triangle', 0.16, 130); break;
        case 'talk': tone(620, 0.09, 'sine', 0.07); break;
        case 'mount': tone(392, 0.16, 'triangle', 0.14); setTimeout(() => tone(587, 0.22, 'triangle', 0.14), 110); break;
        case 'shrine': [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          setTimeout(() => pluck(f, ctx.currentTime, 0.18, 2.4), i * 150)); break;
        case 'quest': [392, 523.25, 659.25].forEach((f, i) =>
          setTimeout(() => pluck(f, ctx.currentTime, 0.16, 1.8), i * 130)); break;
        case 'win': [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach((f, i) =>
          setTimeout(() => pluck(f, ctx.currentTime, 0.19, 2.6), i * 210)); break;
        default: break;
      }
    },
  };
}
