import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deck,
  lessons,
  voice,
  grade,
  explain,
} from '../src/pages/Practice/curriculum';
import { score, endTime, type Sound } from '../src/pages/Practice/score';
import { nearest } from '../src/pages/Practice/player';
import {
  chordTargetFromSymbol,
  isMatchSuperset,
} from '../src/utils/ChordTrainer/ChordTarget';
const piano: Sound = { instrument: 'piano', style: 'block', pace: 1 };
const guitar: Sound = {
  instrument: 'guitar-acoustic',
  style: 'brush',
  pace: 1,
};

test('repeatable complete coverage, valid response vocabulary and no fixed slot/register', () => {
  for (const l of lessons) {
    const a = deck(l, 818287),
      b = deck(l, 818287);
    const seen = new Map(l.pool.map(item => [item, new Set<string>()]));
    const bag: string[] = [];
    for (let i = 0; i < 420; i++) {
      const q = a.next();
      assert.deepEqual(q, b.next());
      assert(!q.review);
      if (i < l.pool.length * 2) bag.push(q.answer);
      const positions = seen.get(q.answer)!;
      positions.add(q.upper ? 'upper' : 'lower');
      if (l.pads) {
        const tokens =
          l.mode === 'phrase'
            ? q.answer.split(' ')
            : l.mode === 'tone'
              ? [q.answer]
              : [...q.answer];
        tokens.forEach(t => assert(q.choices.includes(t)));
      } else if (l.mode !== 'rhythm') {
        assert.equal(q.choices.filter(x => x === q.answer).length, 1);
        positions.add(String(q.choices.indexOf(q.answer)));
      }
      assert(grade(l, q, q.answer).correct);
      assert(!grade(l, q, '').correct);
      for (const lang of [0, 1]) assert(explain(l, q.answer, lang));
    }
    assert.deepEqual(bag.sort(), [...l.pool, ...l.pool].sort());
    for (const values of seen.values())
      assert.equal(
        values.size,
        l.pads || l.mode === 'rhythm' ? 2 : l.pool.length + 2
      );
  }
});
test('missed skill review is capped, independent of ordinary coverage', () => {
  const d = deck(lessons[0], 1024);
  const ordinary = [];
  for (let i = 1; i <= 60; i++) {
    d.mark('5', false, false);
    const q = d.next();
    assert.equal(q.review, i % 6 === 0);
    if (q.review) assert.equal(q.answer, '5');
    else ordinary.push(q.answer);
  }
  for (let i = 0; i < 48; i += 6)
    assert.deepEqual(ordinary.slice(i, i + 6).sort(), [
      '1',
      '1',
      '3',
      '3',
      '5',
      '5',
    ]);
});
test('identical pitch classes, different bass including unsorted MIDI and doubled tones', () => {
  const pcs = (ns: number[]) => ns.map(n => n % 12).sort();
  const root = voice('C', 'I'),
    first = voice('C', 'I⁶'),
    second = voice('C', 'I⁶₄');
  assert.deepEqual(pcs(root), pcs(first));
  assert.deepEqual(pcs(root), pcs(second));
  assert.deepEqual(
    [root, first, second].map(a => a[0] % 12),
    [0, 4, 7]
  );
  const target = chordTargetFromSymbol('C/E', { requireBass: true })!;
  assert(isMatchSuperset([72, 55, 52, 60], target));
  assert(!isMatchSuperset(root, target));
  assert(!isMatchSuperset(second, target));
  assert(
    isMatchSuperset(root, chordTargetFromSymbol('C/E', { requireBass: false })!)
  );
  assert(
    !isMatchSuperset(
      first,
      chordTargetFromSymbol('C/G', { requireBass: true })!
    )
  );
  assert(
    isMatchSuperset(
      [43, 53, 57, 60],
      chordTargetFromSymbol('F/G', { requireBass: true })!
    )
  );
});
test('G is physically identical in the two keys, including attack spacing', () => {
  for (const sound of [piano, guitar]) {
    const passage = score(
      lessons[4],
      deck(lessons[4], 1).next(),
      sound,
      'contrast'
    );
    const middle = passage.filter(e => e.slot === 1);
    const a = middle.slice(0, middle.length / 2),
      b = middle.slice(middle.length / 2);
    const normal = (ev: typeof a) =>
      ev.map(e => ({ ...e, time: (e.time - ev[0].time).toFixed(5) }));
    assert.deepEqual(normal(a), normal(b));
    assert.deepEqual([...new Set(a.map(e => e.pitch % 12))].sort(), [11, 2, 7]);
  }
});
test('timing and uniqueness across lesson, instrument, style and register', () => {
  for (const l of lessons)
    for (const sound of [
      piano,
      guitar,
      { ...guitar, style: 'sweep' as const },
      { ...piano, style: 'broken' as const },
    ]) {
      const d = deck(l, 1003);
      for (let i = 0; i < 12; i++) {
        const q = d.next();
        const signatures = new Set<string>();
        for (const answer of l.pool) {
          const ev = score(l, q, { ...sound, pace: 0.85 }, 'answer', answer);
          for (const e of ev) {
            assert(e.duration > 0.04 && Number.isFinite(e.gain) && e.time >= 0);
            if (!e.click) assert(Math.abs(e.pitch - nearest(e.pitch)) <= 9);
          }
          signatures.add(
            JSON.stringify(ev.filter(e => e.gain).map(e => [e.pitch, e.time]))
          );
          assert(endTime(ev) < 8);
        }
        assert.equal(signatures.size, l.pool.length);
      }
    }
});
test('strum offsets differ from broken chords and do not move the next beat', () => {
  const q = {
    ...deck(lessons[4], 12).next(),
    upper: false,
    wide: false,
    key: 'C',
  };
  const times = (style: Sound['style']) =>
    score(lessons[4], q, { ...guitar, style }, 'answer', 'I V I');
  for (const [style, spread] of [
    ['block', 0.009],
    ['sweep', 0.059],
    ['brush', 0.19],
    ['broken', 0.864 * 0.65],
  ] as const) {
    const ev = times(style);
    assert(Math.abs(ev.filter(e => !e.slot).at(-1)!.time - spread) < 0.0001);
    assert.equal(ev.find(e => e.slot === 1)!.time, 0.864);
  }
});
test('rhythm count-in, consistent pulse, missing hits and chord token feedback', () => {
  const l = lessons[2],
    q = { ...deck(l, 0).next(), answer: '10100010' };
  const ev = score(l, q, piano);
  assert.equal(ev.filter(e => e.slot < 0).length, 4);
  assert.deepEqual(
    ev.filter(e => e.pitch === 88).map(e => e.slot),
    [0, 2, 6]
  );
  assert(Math.abs(ev.find(e => e.slot === 0)!.time - 2.88) < 0.0001);
  assert.deepEqual(grade(l, q, '10000011').differences, [2, 7]);
  assert.deepEqual(
    grade(lessons[17], { ...q, answer: 'I Vsus4 V7 I' }, 'I IV V7 I')
      .differences,
    [1]
  );
  assert.deepEqual(
    grade(lessons[1], { ...q, answer: '321' }, '311').differences,
    [1]
  );
});

import { majorKeys, minorKeys } from '../src/pages/Practice/curriculum';
import { timeline } from '../src/pages/Practice/notation';
import { sampleSettings, audibleTime } from '../src/pages/Practice/player';
test('No surprise modulations, including on reviews and after multiple sets', () => {
  for (const lesson of lessons) {
    assert.equal(deck(lesson, 93).next().key, lesson.minor ? 'A' : 'C');
    for (const key of lesson.minor ? minorKeys : majorKeys) {
      const session = deck(lesson, 93, key);
      for (let i = 0; i < 60; i++) {
        const q = session.next();
        assert.equal(q.key, key);
        session.mark(q.answer, false, false);
      }
    }
  }
  assert.throws(() => deck(lessons[0], 99, 'unknown'));
});
test('All arrangements retain requested bass and pitch classes, including sevenths and altered bass', () => {
  for (const lesson of lessons.filter(
    l => l.mode === 'phrase' || l.mode === 'chord'
  ))
    for (const key of lesson.minor ? minorKeys : majorKeys)
      for (const sound of [piano, guitar])
        for (const upper of [false, true])
          for (const answer of lesson.pool) {
            const q = { ...deck(lesson, 33, key).next(), answer, upper };
            const notes = score(lesson, q, sound, 'answer');
            for (const [i, s] of answer.split(' ').entries()) {
              const pitches = notes.filter(e => e.slot === i).map(e => e.pitch);
              const expected = voice(key, s);
              assert.equal(Math.min(...pitches) % 12, expected[0] % 12);
              assert.deepEqual(
                new Set(pitches.map(n => n % 12)),
                new Set(expected.map(n => n % 12))
              );
              assert(pitches.every(p => p >= 40 && p <= 76));
            }
          }
});
test('Blind animation is identical for every answer. Feedback is derived from audible events', () => {
  for (const lesson of lessons)
    for (const sound of [
      piano,
      guitar,
      { ...piano, style: 'broken' as const },
    ]) {
      const q = deck(lesson, 4).next();
      const signature = timeline(score(lesson, q, sound), false);
      for (const answer of lesson.pool) {
        const events = score(lesson, { ...q, answer }, sound);
        assert.deepEqual(timeline(events, false), signature);
        assert.deepEqual(
          timeline(events, true)
            .bars.filter(b => b.answer)
            .map(b => b.at),
          events.filter(e => e.gain && e.slot >= 0).map(e => e.time)
        );
      }
    }
});
test('Replays preserve expressive timing and the release of the final note', () => {
  const q = deck(lessons[1], 42).next();
  const phrase = score(lessons[1], q, piano, 'answer');
  assert.deepEqual(phrase, score(lessons[1], q, piano, 'answer'));
  assert(new Set(phrase.map(e => e.gain)).size > 1);
  assert(phrase[2].duration > phrase[0].duration);
  assert(endTime(phrase) > phrase[2].time + phrase[2].duration + 0.3);
  for (const sound of [piano, guitar])
    for (let n = 40; n <= 76; n++) {
      const take = sampleSettings(sound.instrument, n);
      assert(
        Math.abs(1200 * Math.log2(take.rate) - (n - nearest(n)) * 100) < 8
      );
      assert(take.offset >= 0 && take.offset < 0.01);
    }
  assert.equal(
    audibleTime({ currentTime: 3, outputLatency: 0.1 } as AudioContext),
    2.9
  );
});

import {
  arrange,
  beatSeconds,
  groove,
  makeTune,
  notePitch,
  swing,
  task,
} from '../src/pages/Practice/songs';

test('songs repeat by seed, retain the line across exercises, hide one or two positions and target misses', () => {
  for (let level = 0; level <= 3; level++) {
    const slots = new Set<number>();
    for (let seed = 1; seed <= 300; seed++) {
      const tune = makeTune(seed, level, 'fill');
      assert.deepEqual(makeTune(seed, level, 'echo'), tune);
      assert.deepEqual(makeTune(seed, level, 'tap'), tune);
      assert.equal(tune.degrees.length, [4, 8, 16, 16][level]);
      assert.equal(tune.holes.length, 1);
      slots.add(tune.holes[0]);
      assert(tune.degrees.every(n => n >= 1 && n <= (level ? 7 : 5)));
      assert.deepEqual(task(tune, 'fill').answer, [
        tune.degrees[tune.holes[0]],
      ]);
      assert.deepEqual(task(tune, 'echo').answer, tune.degrees);
      const pair = makeTune(seed, level, 'fill', 2);
      assert.deepEqual(pair.degrees, tune.degrees);
      assert(pair.holes[0] < pair.holes[1]);
      assert(
        tune.beats.every((b, i) =>
          i % 4 === 0 ? b === 2 * i : b > tune.beats[i - 1]
        )
      );
      if (level === 3) assert(tune.beats.some(b => b % 2 === 1));
      const low = makeTune(seed, level, 'bass');
      assert.deepEqual(makeTune(seed, level, 'chords'), low);
      if (level) assert.deepEqual(low, tune);
      assert.deepEqual(task(low, 'bass').answer, low.roots);
      assert.deepEqual(task(low, 'chords').answer, low.roots);
      assert(low.roots.every(n => n >= 1 && n <= 6));
      const review = makeTune(seed, level, 'fill', 1, 3);
      if (review.degrees.includes(3))
        assert.equal(task(review, 'fill').answer[0], 3);
    }
    assert.equal(slots.size, [4, 8, 16, 16][level]);
  }
});

test('same melody, different groove and voicings, exact missing attack and unshifted markers', () => {
  for (const sound of [piano, guitar])
    for (const key of ['C', 'G', 'D', 'F']) {
      const tune = makeTune(419, 3, 'fill', 2);
      const pop = arrange(tune, 'fill', 'Pop', key, sound);
      const jazz = arrange(tune, 'fill', 'Jazz', key, sound);
      const lead = (events: typeof pop) =>
        events.filter(e => e.role === 'lead');
      assert.deepEqual(
        lead(pop).map(e => e.pitch),
        lead(jazz).map(e => e.pitch)
      );
      assert.deepEqual(
        lead(pop).map(e => e.pitch),
        tune.degrees.map(n => notePitch(key, n))
      );
      assert.notDeepEqual(
        lead(pop).map(e => e.time),
        lead(jazz).map(e => e.time)
      );
      assert.notDeepEqual(
        pop.filter(e => e.role === 'comp').map(e => e.pitch),
        jazz.filter(e => e.role === 'comp').map(e => e.pitch)
      );
      const space = arrange(tune, 'fill', 'Pop', key, sound, 'space');
      assert.deepEqual(
        lead(space),
        lead(pop).filter(e => !tune.holes.includes(e.slot))
      );
      assert.deepEqual(
        space.filter(e => !e.gain),
        pop.filter(e => !e.gain)
      );
      assert.equal(endTime(space), endTime(pop));
      for (const events of [space, pop, jazz]) {
        assert(
          events.every(
            (e, i) =>
              e.duration > 0 &&
              e.pitch >= 36 &&
              e.pitch <= 88 &&
              (!i || e.slot >= events[i - 1].slot)
          )
        );
        assert(events.filter(e => e.role === 'marker').every(e => !e.gain));
      }
      assert.deepEqual(
        arrange(tune, 'bass', 'Jazz', key, sound, 'solo')
          .filter(e => e.slot >= 0 && e.gain)
          .map(e => e.pitch),
        tune.roots.map(r => notePitch(key, r, true))
      );
      const take = tune.holes.map(i => ({
        degree: 1 + (tune.degrees[i] % 7),
        at: 0,
      }));
      const mine = lead(arrange(tune, 'fill', 'Pop', key, sound, 'band', take));
      assert.deepEqual(
        mine.filter(e => tune.holes.includes(e.slot)).map(e => e.pitch),
        take.map(t => notePitch(key, t.degree))
      );
    }
});

test('tap intervals at chosen tempo, swing, bad data and take replay', () => {
  const tune = makeTune(275, 3, 'echo');
  for (const style of ['Jazz', 'Pop'] as const)
    for (const pulse of [420, 730]) {
      const taps = tune.beats.map((n, i) => ({
        at: 1100 + swing(n, style) * pulse,
        degree: tune.degrees[i],
      }));
      const result = groove(taps, tune.beats, style)!;
      assert.equal(result.correct, taps.length - 1);
      assert.equal(result.bpm, Math.round(60000 / pulse));
      assert.deepEqual(
        result.estimates,
        tune.beats.slice(1).map((b, i) => b - tune.beats[i])
      );
      const heard = arrange(tune, 'echo', style, 'C', piano, 'band', taps);
      assert(
        heard
          .filter(e => e.role === 'lead')
          .every(
            (e, i) =>
              Math.abs(
                e.time -
                  0.9 * beatSeconds(style, 1) -
                  (taps[i].at - 1100) / 1000
              ) < 0.001
          )
      );
      taps[taps.length - 1].at += pulse;
      assert.equal(groove(taps, tune.beats, style)!.close.at(-1), false);
      taps[2].at = taps[1].at;
      assert.equal(groove(taps, tune.beats, style), null);
      assert.equal(groove(taps.slice(0, 2), [0, 2], style), null);
    }
});

import {
  degreeSemitones,
  resolutionPath,
} from '../src/pages/Practice/curriculum';
import { toneBase } from '../src/pages/Practice/score';
import { StatsIndex } from '../src/pages/Practice/stats';

test('tone lessons keep fixed musical pad order, ii-V-I cadence, 12 keys, and resolution/compare cues', () => {
  const toneLessons = lessons.filter(l => l.mode === 'tone');
  assert.equal(toneLessons.length, 6);
  assert.equal(majorKeys.length, 12);
  assert.equal(minorKeys.length, 12);

  for (const l of toneLessons) {
    assert(l.pads && l.pads.length === l.pool.length);
    const d = deck(l, 77);
    for (let i = 0; i < 12; i++) {
      const q = d.next();
      assert.deepEqual(q.choices, l.pads);
    }
  }

  // Verify ii - V - I in major and ii° - V - i in minor cadences.
  const majorLesson = lessons.find(l => l.id === 'tone-major')!;
  const minorLesson = lessons.find(l => l.id === 'tone-minor')!;
  const majQ = { ...deck(majorLesson, 1, 'C').next(), answer: '4', upper: false };
  const majCadence = score(majorLesson, majQ, piano, 'key');
  const firstChordPcs = [
    ...new Set(majCadence.filter(e => e.time < 0.2).map(e => e.pitch % 12)),
  ].sort((a, b) => a - b);
  assert.deepEqual(firstChordPcs, [2, 5, 9]); // D minor (ii in C)

  const minQ = { ...deck(minorLesson, 1, 'A').next(), answer: '4', upper: false };
  const minCadence = score(minorLesson, minQ, piano, 'key');
  const minFirstPcs = [
    ...new Set(minCadence.filter(e => e.time < 0.2).map(e => e.pitch % 12)),
  ].sort((a, b) => a - b);
  assert.deepEqual(minFirstPcs, [2, 5, 11]); // B dim (ii° in A minor)

  // Verify resolution & compare paths differ correctly between major and minor.
  assert.deepEqual(
    resolutionPath('4', false).map(s => s.label),
    ['4', '3', '2', '1']
  );
  assert.deepEqual(
    resolutionPath('4', true).map(s => s.label),
    ['4', '♭3', '2', '1']
  );
  const resolved = score(majorLesson, majQ, piano, 'resolve', '4');
  assert.deepEqual(
    resolved.map(e => e.pitch - toneBase('C', false)),
    [5, 4, 2, 0]
  );
  const compared = score(majorLesson, majQ, piano, 'compare', '6');
  assert.deepEqual(
    compared.map(e => e.pitch - toneBase('C', false)),
    [9, 5, 4, 2, 0]
  );

  // Verify normalized register across all 12 keys stays clear and in sample bounds.
  for (const key of majorKeys) {
    for (const upper of [false, true]) {
      const base = toneBase(key, upper);
      for (const deg of ['1', '♭2', '♯4', '7']) {
        const pitch = base + degreeSemitones(deg);
        assert(pitch >= 45 && pitch <= 79, `pitch ${pitch} out of range for ${key}`);
      }
    }
  }
});

test('StatsIndex maintains O(1) mastery, confusion matrix, weak ranking and XP streaks', () => {
  const idx = new StatsIndex(undefined, false);
  const t0 = Date.UTC(2026, 5, 1, 12, 0, 0);

  // Two misses on degree 4 guessed as 6.
  idx.recordAttempt({
    lessonId: 'tone-major',
    scope: 'tone',
    expected: '4',
    guessed: '6',
    correct: false,
    assisted: false,
    responseMs: 2100,
    now: t0,
  });
  const miss2 = idx.recordAttempt({
    lessonId: 'tone-major',
    scope: 'tone',
    expected: '4',
    guessed: '6',
    correct: false,
    assisted: false,
    responseMs: 1900,
    now: t0 + 1000,
  });
  assert.deepEqual(miss2.topConfusion, { guessed: '6', count: 2 });
  assert.equal(idx.getMastery('tone', '4'), 0);

  // Fast unassisted hits on degree 1 build streak + mastery.
  let lastXp = 0;
  for (let i = 0; i < 4; i++) {
    const out = idx.recordAttempt({
      lessonId: 'tone-major',
      scope: 'tone',
      expected: '1',
      guessed: '1',
      correct: true,
      assisted: false,
      responseMs: 1100,
      now: t0 + 2000 + i * 1000,
    });
    assert(out.fastEar);
    lastXp = out.xpDelta;
  }
  assert(lastXp >= 20);
  assert.equal(idx.getMastery('tone', '1'), 100);
  assert.equal(idx.snapshot().currentStreak, 4);
  assert.deepEqual(idx.getWeakTargets('tone', ['1', '4', '5']), ['4']);

  // Adaptive weights boost weak target in deck focusPool.
  const weights = idx.getWeakWeights('tone', ['1', '4', '5']);
  assert((weights['4'] ?? 0) > 0);
  assert.equal(weights['1'], undefined);

  const focused = deck(lessons[10], 5, 'C', { focusPool: ['4', '6'] });
  for (let i = 0; i < 12; i++) {
    assert(['4', '6'].includes(focused.next().answer));
  }
});
