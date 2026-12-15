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
          l.mode === 'phrase' ? q.answer.split(' ') : [...q.answer];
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

import {majorKeys,minorKeys} from '../src/pages/Practice/curriculum'
import {timeline} from '../src/pages/Practice/notation'
import {sampleSettings,audibleTime} from '../src/pages/Practice/player'
test('No surprise modulations, including on reviews and after multiple sets',()=>{
 for(const lesson of lessons){
  assert.equal(deck(lesson,93).next().key,lesson.minor?'A':'C')
  for(const key of lesson.minor?minorKeys:majorKeys){
   const session=deck(lesson,93,key)
   for(let i=0;i<60;i++){
     const q=session.next()
     assert.equal(q.key,key)
     session.mark(q.answer,false,false)
   }
  }
 }
 assert.throws(()=>deck(lessons[0],99,'unknown'))
})
test('All arrangements retain requested bass and pitch classes, including sevenths and altered bass',()=>{
 for(const lesson of lessons.filter(l=>l.mode==='phrase'||l.mode==='chord'))
 for(const key of lesson.minor?minorKeys:majorKeys)
 for(const sound of [piano,guitar])
 for(const upper of [false,true])
 for(const answer of lesson.pool){
   const q={...deck(lesson,33,key).next(),answer,upper}
   const notes=score(lesson,q,sound,'answer')
   for(const [i,s] of answer.split(' ').entries()){
    const pitches=notes.filter(e=>e.slot===i).map(e=>e.pitch)
    const expected=voice(key,s)
    assert.equal(Math.min(...pitches)%12,expected[0]%12)
    assert.deepEqual(new Set(pitches.map(n=>n%12)),new Set(expected.map(n=>n%12)))
    assert(pitches.every(p=>p>=40&&p<=76))
   }
 }
})
test('Blind animation is identical for every answer. Feedback is derived from audible events',()=>{
 for(const lesson of lessons) for(const sound of [piano,guitar,{...piano,style:'broken' as const}]){
   const q=deck(lesson,4).next()
   const signature=timeline(score(lesson,q,sound),false)
   for(const answer of lesson.pool){
     const events=score(lesson,{...q,answer},sound)
     assert.deepEqual(timeline(events,false),signature)
     assert.deepEqual(timeline(events,true).bars.map(b=>b.at),events.filter(e=>e.gain).map(e=>e.time))
   }
 }
})
test('Replays preserve expressive timing and the release of the final note',()=>{
 const q=deck(lessons[1],42).next()
 const phrase=score(lessons[1],q,piano,'answer')
 assert.deepEqual(phrase,score(lessons[1],q,piano,'answer'))
 assert(new Set(phrase.map(e=>e.gain)).size>1)
 assert(phrase[2].duration>phrase[0].duration)
 assert(endTime(phrase)>phrase[2].time+phrase[2].duration+.3)
 for(const sound of [piano,guitar]) for(let n=40;n<=76;n++){
   const take=sampleSettings(sound.instrument,n)
   assert(Math.abs(1200*Math.log2(take.rate)-(n-nearest(n))*100)<8)
   assert(take.offset>=0&&take.offset<.01)
 }
 assert.equal(audibleTime({currentTime:3,outputLatency:.1} as AudioContext),2.9)
})
