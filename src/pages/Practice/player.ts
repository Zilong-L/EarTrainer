import { endTime, type Event, type Instrument } from './score';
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
// One cancellable bus per phrase. No note starts depend on DOM events or animation frames.
export class Player {
  private context?: AudioContext;
  private cache = new Map<string, Promise<AudioBuffer>>();
  private sources: AudioScheduledSourceNode[] = [];
  private bus?: GainNode;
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
  close() {
    this.stop();
    if (this.context) {
      this.context.onstatechange = null;
      void this.context.close();
      this.context = undefined;
    }
    this.cache.clear();
  }
  async play(
    events: Event[],
    instrument: Instrument,
    update: (slot: number, synthetic: boolean) => void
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
          e.click ? null : this.load(ctx, instrument, e.pitch).catch(() => null)
        )
      );
      if (id !== this.id) return;
      if (ctx.state !== 'running') throw Error('Interrupted');
      const fallback = buffers.some((b, i) => !b && !events[i].click);
      const bus = (this.bus = ctx.createGain());
      bus.connect(ctx.destination);
      const start = ctx.currentTime + 0.025;
      events.forEach((e, i) => {
        // Silent subdivisions advance the visual pulse without revealing the answer.
        if (!e.gain) return;
        const at = start + e.time;
        const env = ctx.createGain();
        env.connect(bus);
        const volume = e.gain;
        env.gain.setValueAtTime(0, at);
        env.gain.linearRampToValueAtTime(volume, at + 0.004);
        const buffer = buffers[i];
        if (buffer && !fallback) {
          const node = ctx.createBufferSource();
          node.buffer = buffer;
          node.playbackRate.value = 2 ** ((e.pitch - nearest(e.pitch)) / 12);
          env.gain.setValueAtTime(volume, at + e.duration);
          env.gain.exponentialRampToValueAtTime(0.0001, at + e.duration + 0.1);
          node.connect(env);
          node.start(at);
          node.stop(at + e.duration + 0.105);
          this.sources.push(node);
        } else {
          const node = ctx.createOscillator();
          node.type = e.click ? 'sine' : 'triangle';
          node.frequency.value = 440 * 2 ** ((e.pitch - 69) / 12);
          env.gain.exponentialRampToValueAtTime(
            0.0001,
            at + (e.click ? 0.09 : e.duration + 0.1)
          );
          node.connect(env);
          node.start(at);
          node.stop(at + e.duration + 0.105);
          this.sources.push(node);
        }
      });
      const end = endTime(events);
      let last = -100;
      const tick = () => {
        if (id !== this.id) return;
        const elapsed = ctx.currentTime - start;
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
