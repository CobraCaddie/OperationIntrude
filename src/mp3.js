// ---------------------------------------------------------------------------
// MP3 (any audio file the browser can decode) as a third kind of music, next to NSF and KSS.
//   const clip = await decodeAudio(bytes);       // { samples: Float32Array (mono), rate, gain, seconds }
//   const eng = new Mp3Engine(clip);             // same interface as NsfEngine / KssEngine
//   eng.start(0, loopStartSec, loopEndSec); eng.fill(out, rate); eng.time
// `gain` is worked out from the file's loudness so it sounds about as loud as the NSF / KSS music.
// ---------------------------------------------------------------------------

// loudness of the parts that are not silence (RMS over 0.1 s blocks, quiet blocks left out)
export function activeRms(samples, rate) {
  const blk = Math.max(1, Math.round(rate * 0.1));
  let sum = 0, n = 0;
  for (let i = 0; i + blk <= samples.length; i += blk) {
    let sq = 0;
    for (let k = i; k < i + blk; k++) sq += samples[k] * samples[k];
    const r = Math.sqrt(sq / blk);
    if (r > 0.01) { sum += r; n++; }
  }
  return n ? sum / n : 0;
}

export const TARGET_RMS = 0.082; // about what the NSF music measures (before the game's volume setting)

export function clipGain(samples, rate) {
  const r = activeRms(samples, rate);
  if (!r) return 1;
  let peak = 0;
  for (let i = 0; i < samples.length; i += 7) { const a = Math.abs(samples[i]); if (a > peak) peak = a; }
  let g = TARGET_RMS / r;
  if (peak * g > 1.6) g = 1.6 / peak; // very spiky music: keep it from clipping hard
  return g;
}

export async function decodeAudio(bytes) {
  const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new AC(1, 1, 44100);
  const ab = await ctx.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const n = ab.length, ch = ab.numberOfChannels;
  const mono = new Float32Array(n);
  for (let c = 0; c < ch; c++) { const d = ab.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / ch; }
  return { samples: mono, rate: ab.sampleRate, gain: clipGain(mono, ab.sampleRate), seconds: n / ab.sampleRate };
}

export class Mp3Engine {
  constructor(clip) {
    this.clip = clip;
    this.info = { total: 1, speed: 16667 };
    this.start(0);
  }

  start(track, loopStart = 0, loopEnd = 0) {
    this.pos = 0; // in file samples
    this.loopStart = Math.max(0, loopStart || 0);
    this.loopEnd = loopEnd > this.loopStart ? loopEnd : 0;
  }

  get time() { return this.pos / this.clip.rate; }

  // jump forward without sound (loop jumps still happen)
  skip(sec) {
    this.pos += sec * this.clip.rate;
    this.wrap();
  }

  wrap() {
    const r = this.clip.rate;
    if (this.loopEnd && this.pos >= this.loopEnd * r) this.pos = this.loopStart * r + ((this.pos - this.loopEnd * r) % Math.max(1, (this.loopEnd - this.loopStart) * r));
  }

  fill(out, rate) {
    const { samples, rate: sr, gain } = this.clip;
    const step = sr / rate, len = samples.length;
    let p = this.pos;
    const end = this.loopEnd ? this.loopEnd * sr : 0;
    const ls = this.loopStart * sr;
    for (let i = 0; i < out.length; i++) {
      if (end && p >= end) p = ls + (p - end);
      const i0 = Math.floor(p);
      if (i0 >= len - 1) { out[i] = 0; p += step; continue; }
      const f = p - i0;
      out[i] = (samples[i0] + (samples[i0 + 1] - samples[i0]) * f) * gain;
      p += step;
    }
    this.pos = p;
  }
}
