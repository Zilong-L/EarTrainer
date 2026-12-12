import { endTime, type Event } from './score';
// No pitch, voicing, rhythm hits, dynamics or tail lengths from an unknown
// answer affect the drawing. Only its metrical positions are public.
export function timeline(events: Event[], revealed: boolean) {
  const rhythm = events[0].click;
  const hidden = !revealed;
  const visible = events.filter(e => e.slot < 0 || revealed);
  const targets = events.filter(e => e.slot >= 0);
  const pulse = targets.filter((e, i) => !i || targets[i - 1].slot !== e.slot);
  const last = pulse[pulse.length - 1];
  const limit =
    hidden && last
      ? last.time +
        (rhythm
          ? pulse[1].time - pulse[0].time
          : last.duration + (last.release ?? 0.105))
      : endTime(events);
  const x = (time: number) => 9 + (302 * time) / limit;
  const y = (e: Event) =>
    rhythm
      ? e.slot < 0
        ? 38
        : e.pitch === 88
          ? 24
          : 50
      : 66 - (e.pitch - 39) * 1.46;
  const bars = visible
    .filter(e => e.gain)
    .map(e => ({
      x: x(e.time),
      y: y(e),
      width: rhythm ? 6 : Math.max(4, x(e.duration) - 9),
      answer: e.slot >= 0,
      at: e.time,
      duration: e.duration,
    }));
  const markers = hidden
    ? pulse.map((e, i) => ({
        x: x(e.time),
        at: e.time,
        width: x(pulse[i + 1]?.time ?? limit) - x(e.time),
        down: !rhythm || i % 2 === 0,
      }))
    : [];
  return {
    limit,
    bars,
    markers,
    split:
      targets.length && visible.some(e => e.slot < 0)
        ? x(targets[0].time) - 6
        : null,
  };
}
