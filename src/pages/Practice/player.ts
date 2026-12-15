import { endTime, type Event, type Instrument } from './score';
export type DroneMode = 'off' | 'root' | 'fifth';
const samples: Record<number, string> = {
  40: 'E2',
  45: 'A2',
  50: 'D3',
  55: 'G3',
  60: 'C4',
  65: 'F4',
  70: 'As4',
  74: 'D5',
};
export function nearest(pitch: number) {
  return Object.keys(samples)
    .map(Number)
    .reduce((a, b) => (Math.abs(a - pitch) <= Math.abs(b - pitch) ? a : b));
}
// Measured on the shipped MP3s, in MIDI order. Retain some acoustic
// variation while compensating for outliers in level, tuning and pre-roll.
const calibration = {
  piano: {
    trim: [0, 0, 0, 0, 0, 0, 0, 0],
    gain: [0.86, 0.95, 0.93, 0.93, 1, 1.32, 1, 0.99],
    cents: [-5, -6, -3, -2, 1, -1, 1, 2],
  },
  'guitar-acoustic': {
    trim: [5, 4, 0, 4, 2, 4, 6, 7],
    gain: [0.84, 0.97, 0.93, 0.88, 1.37, 1.1, 1.36, 1],
    cents: [-3, 5, -3, -6, -2, 3, 1, -2],
  },
};
export function sampleSettings(instrument: Instrument, pitch: number) {
  const root = nearest(pitch);
  const i = Object.keys(samples).indexOf(String(root));
  const c = calibration[instrument];
  return {
    gain: c.gain[i],
    offset: c.trim[i] / 1000,
    rate: 2 ** ((pitch - root - c.cents[i] / 100) / 12),
  };
}

// A small, repeatable stereo room. The direct path stays centered enough
// for mono phone speakers. The response is generated once per context.
function makeRoom(ctx: AudioContext) {
  const impulse = ctx.createBuffer(
    2,
    Math.round(ctx.sampleRate * 0.64),
    ctx.sampleRate
  );
  let state = 18329;
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    let low = 0;
    for (let i = Math.round(0.026 * ctx.sampleRate); i < data.length; i++) {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      const t = i / ctx.sampleRate;
      low += (state / 2147483648 - 1 - low) * 0.39;
      data[i] = low * Math.exp(-t * 10) * 0.065;
    }
    for (const [delay, gain] of [
      [0.014, 0.35],
      [0.021, -0.29],
      [0.034, 0.18],
      [0.047, 0.14],
    ]) {
      data[Math.round(ctx.sampleRate * (delay + 0.003 * channel))] = gain;
    }
  }
  return impulse;
}

export function audibleTime(ctx: AudioContext) {
  const stamp = ctx.getOutputTimestamp?.();
  const now = ctx.currentTime;
  if (stamp?.contextTime && stamp.performanceTime) {
    const estimate =
      stamp.contextTime + (performance.now() - stamp.performanceTime) / 1000;
    if (estimate <= now && estimate > now - 0.5) return estimate;
  }
  return now - Math.min(0.4, ctx.outputLatency || 0);
}
// One cancellable bus per phrase. No note starts depend on DOM events or animation frames.
export class Player {
  private context?: AudioContext;
  private impulse?: AudioBuffer;
  private cache = new Map<string, Promise<AudioBuffer>>();
  private sources: AudioScheduledSourceNode[] = [];
  private bus?: GainNode;
  private droneBus?: GainNode;
  private droneNodes: OscillatorNode[] = [];
  private droneKey = '';
  private frame = 0;
  private id = 0;
  private load(ctx: AudioContext, instrument: Instrument, pitch: number) {
    const path = '/keys/' + instrument + '-' + samples[nearest(pitch)] + '.mp3';
    if (!this.cache.has(path)) {
      this.cache.set(
        path,
        fetch(path, {
          signal:
            typeof AbortSignal.timeout === 'function'
              ? AbortSignal.timeout(6000)
              : undefined,
        })
          .then(r => {
            if (!r.ok) throw Error(path);
            return r.arrayBuffer();
          })
          .then(data => ctx.decodeAudioData(data))
          .catch(err => {
            this.cache.delete(path);
            throw err;
          })
      );
    }
    return this.cache.get(path)!;
  }
  stop() {
    this.id++;
    cancelAnimationFrame(this.frame);
    if (this.context && this.bus) {
      const now = this.context.currentTime;
      this.bus.gain.cancelScheduledValues(now);
      this.bus.gain.setTargetAtTime(0, now, 0.006);
      for (const source of this.sources) source.stop(now + 0.032);
      this.sources = [];
      this.bus = undefined;
    }
  }
  stopDrone() {
    this.droneKey = '';
    if (this.context && this.droneBus) {
      const now = this.context.currentTime;
      const oldBus = this.droneBus;
      const oldNodes = this.droneNodes;
      oldBus.gain.cancelScheduledValues(now);
      oldBus.gain.setTargetAtTime(0, now, 0.05);
      for (const osc of oldNodes) {
        try {
          osc.stop(now + 0.25);
        } catch {
          // Already stopped.
        }
      }
      this.droneNodes = [];
      this.droneBus = undefined;
    }
  }
  async setDrone(mode: DroneMode, rootMidi: number) {
    if (mode === 'off') {
      this.stopDrone();
      return;
    }
    let pitch = rootMidi;
    while (pitch > 50) pitch -= 12;
    while (pitch < 38) pitch += 12;
    const signature = `${mode}:${pitch}`;
    if (this.droneKey === signature && this.droneBus) return;
    this.stopDrone();
    this.droneKey = signature;
    try {
      const ctx = (this.context ??= new AudioContext());
      if (ctx.state !== 'running') await ctx.resume();
      if (this.droneKey !== signature || ctx.state !== 'running') return;
      const bus = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 460;
      filter.Q.value = -2;
      const now = ctx.currentTime;
      bus.gain.setValueAtTime(0.0001, now);
      bus.gain.linearRampToValueAtTime(0.075, now + 0.32);
      filter.connect(bus).connect(ctx.destination);

      const midiToHz = (m: number) => 440 * 2 ** ((m - 69) / 12);
      const voices: Array<[number, OscillatorType, number, number]> = [
        [pitch, 'sine', 0, 0.55],
        [pitch, 'triangle', 3.5, 0.26],
        [pitch + 12, 'sine', -3, 0.14],
      ];
      if (mode === 'fifth') {
        voices.push([pitch + 7, 'sine', 2, 0.24]);
        voices.push([pitch + 7, 'triangle', -2.5, 0.1]);
      }
      const nodes: OscillatorNode[] = [];
      for (const [m, type, detune, gainVal] of voices) {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = midiToHz(m);
        osc.detune.value = detune;
        const g = ctx.createGain();
        g.gain.value = gainVal;
        osc.connect(g).connect(filter);
        osc.start(now);
        nodes.push(osc);
      }
      this.droneBus = bus;
      this.droneNodes = nodes;
    } catch {
      this.droneKey = '';
    }
  }
  close() {
    this.stop();
    this.stopDrone();
    if (this.context) {
      this.context.onstatechange = null;
      void this.context.close();
      this.context = undefined;
    }
    this.cache.clear();
    this.impulse = undefined;
  }
  async play(
    events: Event[],
    instrument: Instrument,
    update: (slot: number, synthetic: boolean) => void,
    draw?: (elapsed: number) => void
  ) {
    this.stop();
    const id = this.id;
    try {
      const ctx = (this.context ??= new AudioContext());
      ctx.onstatechange = () => {
        if (id === this.id && ctx.state !== 'running') {
          this.stop();
          update(-4, false);
        }
      };
      if (ctx.state !== 'running') await ctx.resume();
      const buffers = await Promise.all(
        events.map(e =>
          e.click || !e.gain
            ? null
            : this.load(ctx, instrument, e.pitch).catch(() => null)
        )
      );
      if (id !== this.id) return;
      if (ctx.state !== 'running') throw Error('Interrupted');
      const fallback = buffers.some(
        (b, i) => !b && !!events[i].gain && !events[i].click
      );
      const bus = (this.bus = ctx.createGain());
      const mix = ctx.createDynamicsCompressor();
      mix.threshold.value = -4;
      mix.knee.value = 4;
      mix.ratio.value = 5;
      mix.attack.value = 0.002;
      mix.release.value = 0.12;
      bus.connect(mix).connect(ctx.destination);
      const input = ctx.createGain();
      input.connect(bus);
      const guitar = instrument === 'guitar-acoustic';
      if (events.some(e => !e.click) && !fallback) {
        const room = ctx.createConvolver();
        room.normalize = false;
        room.buffer = this.impulse ??= makeRoom(ctx);
        const send = ctx.createGain();
        send.gain.value = guitar ? 0.18 : 0.24;
        input.connect(send).connect(room).connect(bus);
      }
      const start = ctx.currentTime + 0.035;
      events.forEach((e, i) => {
        if (!e.gain) return;
        const at = start + e.time;
        const env = ctx.createGain();
        env.connect(input);
        const buffer = buffers[i];
        if (buffer && !fallback) {
          const sample = sampleSettings(instrument, e.pitch);
          const node = ctx.createBufferSource();
          node.buffer = buffer;
          node.playbackRate.value = sample.rate;
          const touch = e.touch ?? 1;
          const tone = ctx.createBiquadFilter();
          tone.type = 'lowpass';
          tone.Q.value = -3;
          const cutoff = Math.min(
            ctx.sampleRate * 0.42,
            (guitar ? 2900 : 1800) + touch ** 2 * 8200
          );
          tone.frequency.setValueAtTime(cutoff, at);
          tone.frequency.exponentialRampToValueAtTime(cutoff * 0.63, at + 0.19);
          const pan = ctx.createStereoPanner();
          pan.pan.value = Math.max(
            -0.24,
            Math.min(0.24, (e.pitch - 57) * (guitar ? 0.004 : 0.012))
          );
          node.connect(tone).connect(pan).connect(env);
          // Restore headroom used by equal-power stereo panning and
          // quieter inner voices. Do not boost synthesized fallback tones.
          const solo =
            e.role === 'lead' ||
            (e.slot >= 0 &&
              !events.some(other => other !== e && other.slot === e.slot));
          const volume = e.gain * sample.gain * (solo ? 1.38 : 1.78);
          const release = e.release ?? 0.15;
          env.gain.setValueAtTime(0, at);
          env.gain.linearRampToValueAtTime(
            volume,
            at + (guitar ? 0.0015 : 0.0028)
          );
          env.gain.setValueAtTime(volume, at + e.duration);
          env.gain.setTargetAtTime(0, at + e.duration, release / 5);
          env.gain.setValueAtTime(
            volume * Math.exp(-5),
            at + e.duration + release
          );
          env.gain.linearRampToValueAtTime(
            0,
            at + e.duration + release + 0.008
          );
          node.start(at, sample.offset);
          node.stop(at + e.duration + release + 0.012);
          this.sources.push(node);
        } else {
          // Two short, inharmonic partials for a wooden timekeeper.
          const frequency = 440 * 2 ** ((e.pitch - 69) / 12);
          for (const ratio of e.click ? [1, 2.62] : [1]) {
            const node = ctx.createOscillator();
            node.type = e.click ? 'sine' : 'triangle';
            node.frequency.value = frequency * ratio;
            const level = ctx.createGain();
            const loudness = e.gain * (ratio === 1 ? 1 : 0.32);
            level.gain.setValueAtTime(0, at);
            level.gain.linearRampToValueAtTime(loudness, at + 0.001);
            level.gain.exponentialRampToValueAtTime(
              0.0001,
              at + (e.click ? (ratio === 1 ? 0.115 : 0.04) : e.duration + 0.1)
            );
            node.connect(level).connect(env);
            node.start(at);
            node.stop(at + e.duration + 0.105);
            this.sources.push(node);
          }
        }
      });
      const end = endTime(events);
      let last = -100;
      const tick = () => {
        if (id !== this.id) return;
        const elapsed = audibleTime(ctx) - start;
        draw?.(elapsed >= end ? -1 : elapsed);
        const slot =
          elapsed >= end
            ? -2
            : events.reduce((s, e) => (elapsed >= e.time ? e.slot : s), -1);
        if (slot !== last) update(slot, fallback);
        last = slot;
        if (elapsed < end) this.frame = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      if (id === this.id) {
        this.stop();
        update(-4, false);
      }
    }
  }
}
