import { keys, steps, seeded } from './curriculum';
import type { Event, Sound } from './score';

export type Genre = 'Pop' | 'Jazz';
export type Exercise = 'fill' | 'echo' | 'tap' | 'bass' | 'chords';
export type Layer = 'band' | 'solo' | 'space';
export type Entry = { degree: number; at: number };
export interface Tune {
  degrees: number[];
  beats: number[];
  roots: number[];
  holes: number[];
  bars: number;
}
export const romans = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
export const jazzNames = [
  'Imaj7',
  'ii7',
  'iii7',
  'IVmaj7',
  'V7',
  'vi7',
  'viiø7',
];

// Motifs are written in scale degrees. Durations, in eighths, include
// the space after an attack. Every bar closes after eight subdivisions.
const motifs: Record<number, string[]> = {
  1: ['1235', '5321', '3213', '3512', '1356', '5653', '3125', '5123'],
  2: ['2346', '4654', '6423', '2465', '4324', '6542'],
  3: ['3457', '7535', '5323', '5347'],
  4: ['4565', '6543', '6124', '4321', '1654', '4651', '6541', '4123'],
  5: ['5675', '5432', '7235', '5327', '7523', '2345', '5762', '7212'],
  6: ['6132', '3216', '6531', '1236', '6123', '3565'],
};
const rhythms = [
  [2, 2, 2, 2],
  [2, 1, 1, 4],
  [1, 1, 2, 4],
  [3, 1, 2, 2],
  [2, 3, 1, 2],
  [1, 2, 1, 4],
  [3, 2, 1, 2],
  [2, 1, 3, 2],
];
const paths = [
  [[1]],
  [
    [1, 5],
    [4, 1],
    [5, 1],
    [1, 4],
    [1, 6],
    [6, 5],
  ],
  [
    [1, 6, 4, 5],
    [1, 4, 5, 1],
    [1, 5, 6, 4],
    [1, 6, 2, 5],
    [6, 2, 5, 1],
    [1, 4, 2, 5],
  ],
  [
    [3, 6, 2, 5],
    [2, 5, 1, 6],
    [1, 6, 2, 5],
    [6, 4, 5, 1],
    [1, 3, 4, 5],
    [4, 3, 2, 1],
  ],
];
const starter = [
  '1235',
  '5321',
  '3212',
  '1353',
  '3512',
  '5123',
  '3453',
  '5432',
  '1345',
  '3154',
  '1543',
  '1321',
];
export function makeTune(
  seed: number,
  level: number,
  exercise: Exercise,
  gaps = 1,
  focus = 0
): Tune {
  const random = seeded(seed);
  function pick<T>(items: T[]) {
    return items[Math.floor(random() * items.length)];
  }
  const stage =
    exercise === 'bass' || exercise === 'chords' ? Math.max(1, level) : level;
  const choices = paths[stage];
  const review = choices.filter(path => path.includes(focus));
  const roots = pick(review.length ? review : choices);
  const degrees: number[] = [],
    beats: number[] = [];
  roots.forEach((root, bar) => {
    const pool = stage === 0 ? starter : motifs[root];
    const matched = pool.filter(s => s.includes(String(focus)));
    const line = pick(focus && matched.length ? matched : pool);
    const pattern =
      stage === 0
        ? rhythms[0]
        : stage === 1
          ? pick(rhythms.slice(1, 4))
          : pick(rhythms.slice(stage === 3 ? 5 : 2));
    let beat = bar * 8;
    for (let n = 0; n < 4; n++) {
      degrees.push(Number(line[n]));
      beats.push(beat);
      beat += pattern[n];
    }
  });
  const holes: number[] = [];
  const indices = degrees.map((_, i) => i);
  for (let j = 0; j < gaps; j++) {
    const weak = indices.filter(i => degrees[i] === focus);
    const index = pick(j === 0 && weak.length ? weak : indices);
    indices.splice(indices.indexOf(index), 1);
    holes.push(index);
  }
  return {
    degrees,
    beats,
    roots,
    bars: roots.length,
    holes: holes.sort((a, b) => a - b),
  };
}

export function task(tune: Tune, mode: Exercise) {
  const low = mode === 'bass' || mode === 'chords';
  const notes = low ? tune.roots : tune.degrees;
  const beats = low ? notes.map((_, i) => 8 * i) : tune.beats;
  const holes = mode === 'fill' ? tune.holes : notes.map((_, i) => i);
  return { notes, beats, holes, answer: holes.map(i => notes[i]) };
}
export function swing(tick: number, genre: Genre) {
  return tick / 2 + (genre === 'Jazz' && tick % 2 ? 0.14 : 0);
}
export function beatSeconds(genre: Genre, pace: number) {
  return (genre === 'Jazz' ? 0.54 : 0.62) * pace;
}
// An onset is not a held duration. Compare N-1 gaps with a freely
// chosen pulse. Preserve the measured speed separately from accuracy.
export function groove(entries: Entry[], beats: number[], genre: Genre) {
  if (entries.length < 3 || beats.length !== entries.length) return null;
  const spans = beats
    .slice(1)
    .map((b, i) => swing(b, genre) - swing(beats[i], genre));
  const gaps = entries.slice(1).map((e, i) => e.at - entries[i].at);
  if (gaps.some(t => !Number.isFinite(t) || t < 45 || t > 6500)) return null;
  const rates = gaps.map((t, i) => t / spans[i]).sort((a, b) => a - b);
  const mid = Math.floor(rates.length / 2);
  const pulse = (rates[mid] + rates[rates.length - 1 - mid]) / 2;
  if (pulse < 220 || pulse > 1800) return null;
  const close = gaps.map(
    (dt, i) =>
      Math.abs(dt - pulse * spans[i]) <= Math.max(78, pulse * spans[i] * 0.235)
  );
  // Find the nearest subdivision from this attack, accounting for swing.
  const estimates = gaps.map((dt, i) => {
    const error = (n: number) =>
      Math.abs(
        dt / pulse - (swing(beats[i] + n, genre) - swing(beats[i], genre))
      );
    return [1, 2, 3, 4, 5, 6, 7, 8].reduce((a, b) =>
      error(b) < error(a) ? b : a
    );
  });
  return {
    bpm: Math.round(60000 / pulse),
    close,
    estimates,
    correct: close.filter(Boolean).length,
  };
}

export function notePitch(key: string, degree: number, bass = false) {
  let base = keys[key];
  if (base < 48) base += 12;
  const p = base + steps[(degree - 1) % 7] + 12 * Math.floor((degree - 1) / 7);
  return bass ? (p >= 54 ? p - 12 : p) : p + 12;
}
export function arrange(
  tune: Tune,
  mode: Exercise,
  genre: Genre,
  key: string,
  sound: Sound,
  layer: Layer = 'band',
  take?: Entry[]
) {
  const beat = beatSeconds(genre, sound.pace);
  const sec = (n: number) => swing(n, genre) * beat;
  const out: Event[] = [];
  const { holes, beats, notes } = task(tune, mode);
  const line = notes.slice();
  const missing = (i: number) => layer === 'space' && holes.includes(i);
  if (take)
    holes.forEach((n, i) => {
      line[n] = take[i]?.degree ?? notes[n];
    });
  const harmonic = mode === 'bass' || mode === 'chords';
  const timing =
    take &&
    take.length === beats.length &&
    take[take.length - 1].at - take[0].at <= 45000 &&
    (mode === 'echo' || mode === 'tap');
  // Replaying a take preserves its inter-onset spacing, even at another tempo.
  const times = beats.map((b, i) =>
    timing ? (take[i].at - take[0].at) / 1000 : sec(b)
  );
  const duration = timing
    ? times[times.length - 1] + beat
    : beat * tune.bars * 4;
  const lead = beat * 0.9;
  function add(
    time: number,
    pitch: number,
    length: number,
    gain: number,
    slot: number,
    role: Event['role'],
    touch = 0.86
  ) {
    out.push({
      time: lead + time,
      pitch,
      duration: Math.max(0.05, length),
      gain,
      slot,
      role,
      touch,
      release: role === 'lead' ? 0.15 : 0.11,
      click: role === 'drum',
    });
  }
  // Single low pickup, with no pitch display. Keeps the downbeat predictable.
  out.push({
    time: 0,
    pitch: notePitch(key, 1, true),
    duration: lead * 0.56,
    slot: -1,
    gain: 0.22,
    touch: 0.74,
    release: 0.12,
    role: 'bass',
  });
  line.forEach((n, i) => {
    const at = times[i],
      span = (times[i + 1] ?? duration) - at;
    // Keep a silent time marker even for a hole or a rest.
    add(at, 60, span - 0.11, 0, i, 'marker');
    if (missing(i)) return;
    if (mode === 'tap') add(at, 88, 0.085, 0.21, i, 'drum');
    else if (!harmonic) {
      const weight = [0.97, 0.74, 0.87, 0.81][i % 4];
      add(
        at,
        notePitch(key, n),
        Math.min(1.53, span * (i % 4 === 3 ? 0.81 : 0.93)),
        0.39 * weight,
        i,
        'lead',
        weight
      );
    }
  });
  const backing = layer !== 'solo' && !timing;
  const slotAt = (time: number) =>
    Math.max(
      0,
      times.reduce((j, t, i) => (t <= time + 0.001 ? i : j), -1)
    );
  tune.roots.forEach((r, bar) => {
    const root = harmonic ? line[bar] : r;
    if (harmonic && missing(bar)) return;
    const start = bar * 8;
    const jazz = genre === 'Jazz';
    if (backing || mode === 'bass' || mode === 'chords') {
      const vol = mode === 'bass' ? 0.34 : mode === 'chords' ? 0.235 : 0.145;
      const bass = notePitch(key, root, true);
      add(sec(start), bass, beat * 1.48, vol, slotAt(sec(start)), 'bass');
      if (backing)
        add(
          sec(start + 4),
          bass,
          beat * 0.93,
          vol * 0.76,
          slotAt(sec(start + 4)),
          'bass',
          0.72
        );
    }
    if (backing || mode === 'chords') {
      // Diatonic sevenths in jazz, open triads in pop. Put the line above the comp.
      const upper = (jazz ? [2, 4, 6] : [2, 4, 7])
        .map(d => {
          let p = notePitch(key, root + d) - 12;
          while (p > 63) p -= 12;
          while (p < 52) p += 12;
          return p;
        })
        .sort((a, b) => a - b);
      for (const tick of jazz ? [0, 3, 6] : [0, 4]) {
        const at = sec(start + tick);
        const level =
          (mode === 'chords' ? 0.142 : 0.064) * (tick === 0 ? 1 : 0.76);
        upper.forEach((p, j) =>
          add(
            at + j * (sound.instrument === 'piano' ? 0.009 : 0.024),
            p,
            beat * (jazz ? (tick === 3 ? 0.82 : 0.55) : 1.35),
            level,
            slotAt(at),
            'comp',
            0.68
          )
        );
      }
    }
    if (backing && mode !== 'tap') {
      for (const tick of jazz ? [0, 2, 3, 4, 6, 7] : [0, 2, 4, 6]) {
        const at = sec(start + tick);
        add(
          at,
          tick === 2 || tick === 6 ? 74 : 60,
          0.085,
          tick % 2 ? 0.014 : 0.032,
          slotAt(at),
          'drum'
        );
      }
    }
  });
  // Rolled notes can cross a melody attack. Only the lead timeline moves the cursor.
  for (const event of out)
    if (event.slot >= 0) event.slot = slotAt(event.time - lead);
  return out.sort((a, b) => a.time - b.time);
}
