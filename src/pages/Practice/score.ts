import {
  degreeSemitones,
  keys,
  resolutionPath,
  steps,
  voice,
  type Lesson,
  type Question,
} from './curriculum';
import { guitarShape, pianoShape } from './voicing';
export type Style = 'block' | 'broken' | 'brush' | 'sweep';
export type Instrument = 'piano' | 'guitar-acoustic';
export interface Sound {
  instrument: Instrument;
  style: Style;
  pace: number;
}
export interface Event {
  role?: 'marker' | 'lead' | 'bass' | 'drum' | 'comp';
  time: number;
  duration: number;
  pitch: number;
  gain: number;
  slot: number;
  click?: boolean;
  release?: number;
  touch?: number;
}
export type Part =
  | 'full'
  | 'key'
  | 'answer'
  | 'contrast'
  | 'resolve'
  | 'compare';

export function toneBase(key: string, upper: boolean): number {
  let base = keys[key];
  if (base < 45) base += 12;
  return base + (upper ? 12 : 0);
}

export function score(
  l: Lesson,
  q: Question,
  sound: Sound,
  part: Part = 'full',
  input = q.answer
) {
  const events: Event[] = [];
  let time = 0;
  const beat = 0.72 * sound.pace;
  const guitar = sound.instrument === 'guitar-acoustic';
  let previous: number[] = [];
  function hit(pitch: number, slot: number, gain: number) {
    events.push({ pitch, slot, time, gain, duration: 0.096, click: true });
  }
  function pushTone(
    pitch: number,
    slot: number,
    span: number,
    touch: number,
    final: boolean
  ) {
    const duration = span * (final ? 0.95 : guitar ? 0.89 : 0.94);
    events.push({
      pitch,
      time,
      slot,
      duration,
      gain: touch * (guitar ? 0.55 : 0.48),
      touch,
      release: final ? 0.39 : 0.11,
    });
    time += span;
  }
  function harmony(
    key: string,
    symbol: string,
    slot: number,
    span: number,
    accent: number,
    final = false,
    contrast = false
  ) {
    const reference = slot < 0;
    const raw = voice(key, symbol);
    // Bass lessons stay in a single register across alternatives.
    if (
      !contrast &&
      ['V', 'V7', 'V9', 'Vsus4'].includes(symbol) &&
      raw[0] >= 52
    )
      raw.forEach((n, i) => (raw[i] = n - 12));
    const high = !reference && !contrast && !l.bass && q.upper;
    const wide = !reference && !contrast && !l.bass && q.wide;
    const notes = guitar
      ? guitarShape(raw, high)
      : pianoShape(raw, wide, high, contrast ? [] : previous);
    previous = notes;
    const n = notes.length;
    const spread =
      sound.style === 'broken'
        ? span * 0.65
        : sound.style === 'brush'
          ? 0.19
          : sound.style === 'sweep'
            ? 0.059
            : guitar
              ? 0.009
              : 0.016;
    const roll = sound.style === 'broken';
    notes.forEach((pitch, i) => {
      const bass = i === 0;
      const top = i === n - 1;
      const f = i / (n - 1);
      // The thumb lands first. The pick accelerates through the middle
      // strings. Broken chords have a distinct, even finger pattern.
      const offset =
        spread *
        (roll
          ? f + Math.sin(f * Math.PI * 2) * 0.018
          : guitar
            ? f ** 0.79
            : f ** 1.28);
      const emphasis = bass
        ? l.bass
          ? 1.04
          : 0.88
        : top
          ? 1
          : roll
            ? 0.84
            : i % 2
              ? 0.63
              : 0.72;
      const touch = accent * emphasis;
      const lift = final ? 0.98 : roll ? 0.97 : guitar ? 0.91 : 0.94;
      const duration = Math.min(1.65, span * lift - offset);
      const release = final ? (guitar ? 0.39 : 0.33) : guitar ? 0.17 : 0.135;
      events.push({
        time: time + offset,
        duration,
        pitch,
        gain: (touch * (guitar ? 0.58 : 0.54)) / Math.sqrt(n),
        slot,
        release,
        touch,
      });
    });
    time += span;
  }
  if (part === 'contrast') {
    for (const key of ['C', 'D']) {
      (key === 'C' ? ['I', 'V', 'I'] : ['I', 'IV', 'I']).forEach((s, i) =>
        harmony(key, s, i, beat, [0.91, 1, 0.84][i], i === 2, true)
      );
      time += 0.45;
    }
    return events;
  }
  if (l.mode === 'tone' && (part === 'resolve' || part === 'compare')) {
    const base = toneBase(q.key, q.upper);
    let slotIndex = 0;
    if (part === 'compare' && input && input !== q.answer) {
      pushTone(
        base + degreeSemitones(input),
        slotIndex++,
        beat * 0.78,
        0.82,
        false
      );
      time += beat * 0.24;
    }
    const targetToken = part === 'resolve' ? input : q.answer;
    const path = resolutionPath(targetToken, !!l.minor);
    path.forEach((step, idx) => {
      const isFirst = idx === 0;
      const isLast = idx === path.length - 1;
      const span =
        path.length === 1
          ? beat * 1.4
          : isLast
            ? beat * 1.15
            : isFirst
              ? beat * 0.8
              : beat * 0.48;
      const touch = isFirst ? 1 : isLast ? 0.9 : 0.82;
      pushTone(base + step.semitones, slotIndex++, span, touch, isLast);
    });
    return events;
  }
  if (l.mode === 'rhythm') {
    if (part !== 'answer')
      for (let i = 0; i < 4; i++) {
        hit(i === 0 ? 78 : 72, -1, i === 0 ? 0.21 : 0.145);
        time += beat;
      }
    if (part !== 'key')
      for (let i = 0; i < 8; i++) {
        hit(60, i, i % 2 === 0 ? (i === 0 ? 0.15 : 0.112) : 0);
        if (input[i] === '1') hit(88, i, i % 2 ? 0.155 : 0.19);
        // Include the rests in the length of the bar.
        events[events.length - 1].duration = beat / 2 - 0.105;
        time += beat / 2;
      }
    return events;
  }
  if (part !== 'answer') {
    const tonic = l.minor ? 'i' : 'I';
    if (l.mode === 'phrase') {
      harmony(q.key, tonic, -1, beat * 1.23, 0.81, true);
      time += beat * 0.42;
    } else {
      // ii – V – I (or ii° – V – i in minor). Leave air before the learner's line.
      const pre = l.minor ? 'ii°' : 'ii';
      harmony(q.key, pre, -1, beat * 0.72, 0.77);
      harmony(q.key, 'V', -1, beat * 0.72, 0.89);
      harmony(q.key, tonic, -1, beat * 1.02, 0.69, true);
      time += beat * 0.46;
    }
  }
  if (part === 'key') return events;
  previous = [];
  if (l.mode === 'tone' || l.mode === 'melody') {
    const base =
      l.mode === 'tone'
        ? toneBase(q.key, q.upper)
        : keys[q.key] + (q.upper ? 12 : 0);
    const pitches =
      l.mode === 'tone'
        ? [base + degreeSemitones(input)]
        : [...input].map(n => base + steps[+n - 1]);
    const length = pitches.length;
    pitches.forEach((pitch, i) => {
      const last = i === length - 1;
      const short = length === 5 && i < 2;
      const beats = length === 1 ? 1.72 : last ? 1.38 : short ? 0.5 : 1;
      const span = beat * beats;
      // Phrase-level inflection shared by every answer of the same length.
      const touch =
        length === 1
          ? 1
          : last
            ? 0.84
            : i === 0
              ? 0.96
              : i === 1
                ? 0.81
                : i === 2
                  ? 1
                  : 0.9;
      const duration =
        span * (last ? 0.95 : short ? 0.87 : guitar ? 0.91 : 0.97);
      events.push({
        pitch,
        time,
        slot: i,
        duration,
        gain: touch * (guitar ? 0.55 : 0.48),
        touch,
        release: last ? 0.39 : short ? 0.078 : 0.115,
      });
      time += span;
    });
  } else {
    const symbols = input.split(' ');
    symbols.forEach((s, i) => {
      const final = i === symbols.length - 1;
      const span = beat * (l.mode === 'chord' ? 1.85 : final ? 1.68 : 1.2);
      const accent =
        symbols.length === 1 ? 1 : final ? 0.81 : [0.96, 0.83, 1][i];
      harmony(q.key, s, i, span, accent, final);
    });
  }
  return events;
}
export const endTime = (events: Event[]) =>
  Math.max(...events.map(e => e.time + e.duration + (e.release ?? 0.105)));
