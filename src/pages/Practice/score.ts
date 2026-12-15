import { keys, steps, voice, type Lesson, type Question } from './curriculum';
export type Style = 'block' | 'broken' | 'brush' | 'sweep';
export type Instrument = 'piano' | 'guitar-acoustic';
export interface Sound {
  instrument: Instrument;
  style: Style;
  pace: number;
}
export interface Event {
  time: number;
  duration: number;
  pitch: number;
  gain: number;
  slot: number;
  click?: boolean;
}
export type Part = 'full' | 'key' | 'answer' | 'contrast';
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
  function add(
    notes: number[],
    span: number,
    slot: number,
    style: Style = 'block',
    click = false
  ) {
    const sweep = style === 'brush' ? 0.19 : style === 'sweep' ? 0.059 : 0;
    const gain = (click ? 0.19 : 0.56) / Math.sqrt(Math.max(1, notes.length));
    notes.forEach((pitch, i) => {
      const fraction = i / Math.max(1, notes.length - 1);
      const delay =
        style === 'broken' ? fraction * span * 0.65 : sweep * fraction ** 0.84;
      events.push({
        time: time + delay,
        pitch,
        slot,
        click,
        gain: gain * (i === 0 ? 1 : 0.88 + 0.1 * fraction),
        duration: Math.min(1.47, span * 0.86 - delay),
      });
    });
    time += span;
  }
  function harmony(
    key: string,
    symbol: string,
    slot: number,
    span: number,
    wide = false,
    upper = false
  ) {
    let notes = voice(key, symbol, wide, upper);
    // Full, standard-tuning open shapes on the common roots.
    if (
      sound.instrument === 'guitar-acoustic' &&
      notes.length === 3 &&
      !symbol.includes('⁶') &&
      !l.bass &&
      !l.pool.some(pattern => /sus|[79]/.test(pattern)) &&
      !wide &&
      !upper
    ) {
      const open: Record<number, number[]> = {
        48: [48, 52, 55, 60, 64],
        50: [50, 57, 62, 66],
        43: [43, 47, 50, 55, 59, 67],
        55: [43, 47, 50, 55, 59, 67],
        45: [45, 52, 57, 61, 64],
        52: [52, 56, 59, 64],
      };
      const shape = open[notes[0]];
      if (
        shape &&
        notes[1] - notes[0] === 4 &&
        (symbol === 'I' || symbol === 'IV' || symbol === 'V' || symbol === 'VI')
      )
        notes = shape;
    }
    add(notes, span, slot, sound.style);
  }
  if (part === 'contrast') {
    for (const key of ['C', 'D']) {
      (key === 'C' ? ['I', 'V', 'I'] : ['I', 'IV', 'I']).forEach((s, i) =>
        harmony(key, s, i, beat)
      );
      time += 0.45;
    }
    return events;
  }
  if (l.mode === 'rhythm') {
    if (part !== 'answer')
      for (let i = 0; i < 4; i++)
        add([i === 0 ? 78 : 72], beat, -1, 'block', true);
    if (part !== 'key')
      for (let i = 0; i < 8; i++) {
        events.push({
          time,
          pitch: 60,
          gain: i % 2 === 0 ? 0.115 : 0,
          duration: beat / 2 - 0.105,
          slot: i,
          click: true,
        });
        add(input[i] === '1' ? [88] : [], beat / 2, i, 'block', true);
      }
    return events;
  }
  if (part !== 'answer') {
    const tonic = l.minor ? 'i' : 'I';
    const ref = l.mode === 'phrase' ? [tonic] : [tonic, 'V', tonic];
    ref.forEach(s =>
      harmony(q.key, s, -1, ref.length === 1 ? beat : beat * 0.73)
    );
    time += 0.35;
  }
  if (part === 'key') return events;
  if (l.mode === 'tone' || l.mode === 'melody') {
    const base = keys[q.key] + (q.upper ? 12 : 0);
    [...input].forEach((n, i) =>
      add(
        [base + steps[+n - 1]],
        beat *
          (l.mode === 'tone' ? 1.6 : l.pads?.length === 7 && i < 2 ? 0.5 : 1),
        i
      )
    );
  } else {
    input
      .split(' ')
      .forEach((symbol, i) =>
        harmony(
          q.key,
          symbol,
          i,
          beat * (l.mode === 'chord' ? 1.65 : 1.2),
          q.wide,
          q.upper
        )
      );
  }
  return events;
}
export const endTime = (events: Event[]) =>
  Math.max(...events.map(e => e.time + e.duration + 0.105));
