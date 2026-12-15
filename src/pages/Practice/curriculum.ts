export type Mode = 'tone' | 'melody' | 'rhythm' | 'chord' | 'phrase';
export type Text = [string, string];
export interface Lesson {
  mode: Mode;
  title: Text;
  prompt: Text;
  pool: string[];
  pads?: string[];
  minor?: boolean;
  bass?: boolean;
}
export const names: Record<Mode, Text> = {
  tone: ['Single tone', '单音'],
  melody: ['Melody', '旋律'],
  rhythm: ['Rhythm', '节奏'],
  chord: ['Chords', '和弦'],
  phrase: ['Progressions', '和弦进行'],
};
const degree: Text = [
  'Hear the cadence, then name the last note.',
  '先听终止式，再辨认最后一个音的级数。',
];
const echo: Text = [
  'Sing it back, then enter the notes in order.',
  '哼唱一遍，再依次输入音级。',
];
const beat: Text = [
  'After four clicks, mark each high hit.',
  '预备四拍后，标出每个高音的起点。',
];
const chord: Text = [
  'After the cadence, identify the chord.',
  '听完终止式，辨认随后的和弦。',
];
const phrase: Text = [
  'After the key chord, trace the progression.',
  '听完主和弦，辨认接下来的和弦进行。',
];
const tones = ['1', '2', '3', '4', '5', '6', '7'];
export const lessons: Lesson[] = [
  {
    mode: 'tone',
    title: ['Home notes', '主和弦音'],
    prompt: degree,
    pool: ['1', '3', '5'],
  },
  {
    mode: 'melody',
    title: ['Three-note echoes', '三音回声'],
    prompt: echo,
    pads: tones.slice(0, 3),
    pool: ['123', '321', '121', '232', '312', '213'],
  },
  {
    mode: 'rhythm',
    title: ['Pulse & rests', '节拍与休止'],
    prompt: beat,
    pool: [
      '10101010',
      '10100010',
      '10001010',
      '10101000',
      '00101010',
      '10001000',
    ],
  },
  {
    mode: 'chord',
    title: ['Primary triads', '正三和弦'],
    prompt: chord,
    pool: ['I', 'IV', 'V'],
  },
  {
    mode: 'phrase',
    title: ['Leave & return', '离开与回归'],
    prompt: phrase,
    pool: ['I V I', 'I IV I', 'I IV V'],
  },
  {
    mode: 'tone',
    title: ['Steps & skips', '级进与跳进'],
    prompt: degree,
    pool: tones.slice(0, 5),
  },
  {
    mode: 'melody',
    title: ['Arcs & skips', '起伏与跳进'],
    prompt: echo,
    pads: tones.slice(0, 5),
    pool: ['1353', '5432', '1531', '2345', '3543', '4321'],
  },
  {
    mode: 'rhythm',
    title: ['Eighth notes', '八分音符'],
    prompt: beat,
    pool: [
      '11101010',
      '10111010',
      '10101110',
      '10101011',
      '11101110',
      '10111011',
    ],
  },
  {
    mode: 'chord',
    title: ['Minor neighbors', '调内小和弦'],
    prompt: chord,
    pool: ['ii', 'iii', 'vi'],
  },
  {
    mode: 'phrase',
    title: ['Cadence paths', '终止走向'],
    pads: ['I', 'ii', 'IV', 'V', 'vi'],
    prompt: [
      'Skip the key chord. Enter the rest in order.',
      '略过主和弦，依次输入后面的和弦。',
    ],
    pool: ['I ii V I', 'I IV V I', 'I ii V vi', 'I IV V vi'],
  },
  {
    mode: 'tone',
    title: ['Leading home', '导音与回归'],
    prompt: degree,
    pool: tones,
  },
  {
    mode: 'melody',
    title: ['Short phrases', '短乐句'],
    prompt: echo,
    pads: tones,
    pool: ['12351', '56543', '34532', '54321', '35653', '56765'],
  },
  {
    mode: 'rhythm',
    title: ['Offbeats', '切分与后半拍'],
    prompt: beat,
    pool: [
      '10011010',
      '10100110',
      '11010100',
      '10010101',
      '01011010',
      '10110100',
    ],
  },
  {
    mode: 'chord',
    title: ['Hear the bass', '听辨低音'],
    prompt: ['Which note of I is lowest?', '主和弦的最低音是哪个音？'],
    pool: ['I', 'I⁶', 'I⁶₄'],
    bass: true,
  },
  {
    mode: 'phrase',
    title: ['Bass lines', '低音线条'],
    pads: ['I', 'I⁶', 'IV', 'V', 'V⁶', 'vi'],
    prompt: [
      'Skip the key chord. Enter the rest in order.',
      '略过主和弦，依次输入后面的和弦。',
    ],
    pool: ['I I⁶ IV V', 'I I⁶ IV I', 'I V⁶ vi V', 'I V⁶ vi IV'],
    bass: true,
  },
  {
    mode: 'phrase',
    title: ['Minor endings', '小调终止'],
    pads: ['i', 'iv', 'V', 'VI'],
    prompt: [
      'Skip the key chord. Enter the rest in order.',
      '略过主和弦，依次输入后面的和弦。',
    ],
    minor: true,
    pool: ['i iv V i', 'i iv V VI', 'i VI V i', 'i VI V VI'],
  },
  {
    mode: 'chord',
    title: ['Dominant colors', '属和弦色彩'],
    prompt: chord,
    pool: ['V', 'V7', 'Vsus4', 'V9'],
  },
  {
    mode: 'phrase',
    title: ['Suspension & release', '挂留与解决'],
    pads: ['I', 'IV', 'Vsus4', 'V', 'V7'],
    prompt: [
      'Skip the key chord. Enter the rest in order.',
      '略过主和弦，依次输入后面的和弦。',
    ],
    pool: ['I Vsus4 V I', 'I Vsus4 V7 I', 'I IV V7 I', 'I IV V I'],
  },
  {
    mode: 'phrase',
    title: ['Turnarounds', '回转进行'],
    pads: ['ii7', 'V7', 'V9', 'I', 'Imaj7'],
    prompt: [
      'Skip the key chord. Enter the rest in order.',
      '略过主和弦，依次输入后面的和弦。',
    ],
    pool: ['ii7 V7 Imaj7', 'ii7 V9 Imaj7', 'ii7 V7 I', 'ii7 V9 I'],
  },
];
export const keys: Record<string, number> = {
  C: 48,
  D: 50,
  F: 53,
  G: 43,
  A: 45,
  B: 47,
  E: 52,
};
export const steps = [0, 2, 4, 5, 7, 9, 11];
export const solfege = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Ti'];
const functions: Record<string, [number, number[], Text]> = {
  I: [0, [0, 4, 7], ['tonic · home', '主和弦 · 稳定']],
  'I⁶': [0, [4, 7, 12], ['tonic · third in bass', '主和弦 · 三音在低音']],
  'I⁶₄': [
    0,
    [7, 12, 16],
    ['tonic triad · fifth in bass', '主三和弦 · 五音在低音'],
  ],
  ii: [2, [0, 3, 7], ['often prepares V', '常为属和弦作准备']],
  iii: [4, [0, 3, 7], ['shares two tones with I', '与主和弦有两个共同音']],
  IV: [5, [0, 4, 7], ['subdominant · moves away', '下属和弦 · 离开主和弦']],
  V: [7, [0, 4, 7], ['dominant · pulls home', '属和弦 · 倾向回归']],
  'V⁶': [7, [4, 7, 12], ['leading tone in bass', '导音在低音']],
  vi: [
    9,
    [0, 3, 7],
    ['relative minor · alternate landing', '关系小调主和弦 · 可作替代落点'],
  ],
  i: [0, [0, 3, 7], ['minor tonic', '小调主和弦']],
  iv: [5, [0, 3, 7], ['minor subdominant', '小调下属和弦']],
  VI: [8, [0, 4, 7], ['major chord on lowered six', '降六级上的大三和弦']],
  V7: [
    7,
    [0, 4, 7, 10],
    ['dominant seventh · hear the tritone', '属七和弦 · 听三全音'],
  ],
  Vsus4: [7, [0, 5, 7], ['fourth replaces the third', '四音替代三音']],
  V9: [7, [0, 4, 7, 10, 14], ['dominant seventh plus ninth', '属七和弦加九音']],
  ii7: [
    2,
    [0, 3, 7, 10],
    ['minor seventh preparing V', '小七和弦准备进入属和弦'],
  ],
  Imaj7: [0, [0, 4, 7, 11], ['tonic with a major seventh', '主和弦加大七度']],
};
const noteTips: Text[] = [
  ['The tonic sounds settled.', '主音有稳定感。'],
  ['Try singing 2 down to 1.', '试唱 2 下行到 1。'],
  ['The major third gives I its brightness.', '大三度带来明亮的色彩。'],
  ['Listen for 4 falling to 3.', '听 4 下行到 3。'],
  ['The fifth belongs to both I and V.', '5 是主与属和弦的共同音。'],
  ['Sing 6 down one step to 5.', '试唱 6 下行到 5。'],
  ['Sing 7 up a half step to 1.', '试唱 7 上行半音到 1。'],
];
export function explain(l: Lesson, answer: string, lang: number) {
  if (l.mode === 'tone') return noteTips[+answer - 1][lang];
  if (l.mode === 'melody')
    return answer
      .split('')
      .map(n => solfege[+n - 1])
      .join(' · ');
  if (l.mode === 'rhythm') return rhythmCounts(answer);
  if (l.mode === 'phrase') {
    const motion: Text =
      answer.endsWith('V vi') || answer.endsWith('V VI')
        ? [
            'V goes to the sixth degree instead of home.',
            '属和弦走向六级，形成阻碍进行。',
          ]
        : answer.includes('Vsus4')
          ? [
              'Hear the fourth step down into the third of V.',
              '挂四音下行解决到属和弦的三音。',
            ]
          : answer.endsWith('IV I')
            ? ['IV returns directly to the tonic.', '下属和弦直接回到主和弦。']
            : answer.endsWith(' V')
              ? [
                  'Stopping on V leaves the phrase open.',
                  '停在属和弦，乐句尚未收束。',
                ]
              : answer.startsWith('ii7')
                ? [
                    'The seventh of ii7 steps down into the third of V.',
                    '二级七和弦的七音下行到属和弦的三音。',
                  ]
                : answer.endsWith(' IV')
                  ? [
                      'Listen for the drop from vi to IV in the bass.',
                      '听低音从六级下行至四级。',
                    ]
                  : [
                      'The leading tone in V pulls toward the tonic.',
                      '属和弦的导音倾向解决到主音。',
                    ];
    return (
      motion[lang] +
      ' ' +
      answer
        .split(' ')
        .map(n => n + ' ' + functions[n][2][lang])
        .join(' / ')
    );
  }
  return answer
    .split(' ')
    .map(n => n + ' ' + functions[n][2][lang])
    .join(' / ');
}
export function rhythmCounts(pattern: string) {
  return [...pattern]
    .map((v, i) => (v === '0' ? '–' : i % 2 ? '&' : String(i / 2 + 1)))
    .join(' ');
}
export function voice(
  key: string,
  symbol: string,
  wide = false,
  upper = false
) {
  const [offset, shape] = functions[symbol];
  let base = keys[key] + offset;
  // Use the same register window across roots. Inversions keep the specified bass.
  while (base + shape[0] > 55) base -= 12;
  if (upper) base += 12;
  const notes = shape.map(n => n + base);
  if (wide && notes.length === 3) notes[1] += 12;
  return notes.sort((a, b) => a - b);
}
export function seeded(seed: number) {
  // Mix neighboring seeds before the first draw.
  let state = Math.imul(seed ^ (seed >>> 16), 0x7feb352d);
  state = Math.imul(state ^ (state >>> 15), 0x846ca68b);
  state ^= state >>> 16;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
function shuffle<T>(list: T[], random: () => number) {
  const items = list.slice();
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
export interface Question {
  answer: string;
  choices: string[];
  key: string;
  upper: boolean;
  wide: boolean;
  review: boolean;
}
export const majorKeys = ['C', 'G', 'D', 'F'] as const;
export const minorKeys = ['A', 'E', 'B', 'D'] as const;
export function deck(
  l: Lesson,
  seed: number,
  key: string = l.minor ? 'A' : 'C'
) {
  const options: readonly string[] = l.minor ? minorKeys : majorKeys;
  if (!options.includes(key)) throw new RangeError('Unsupported practice key');
  const random = seeded(seed);
  let bag: string[] = [],
    count = 0;
  const weak = new Set<string>();
  return {
    mark(answer: string, correct: boolean, assisted: boolean) {
      if (!correct) weak.add(answer);
      else if (!assisted) weak.delete(answer);
    },
    next(): Question {
      // A review never displaces an item in the coverage bag.
      const review = ++count % 6 === 0 && weak.size > 0;
      if (!bag.length) bag = shuffle([...l.pool, ...l.pool], random);
      const answer = review ? shuffle([...weak], random)[0] : bag.pop()!;
      if (review) weak.delete(answer);
      const choices =
        l.pads ?? (l.mode === 'rhythm' ? [] : shuffle(l.pool, random));
      return {
        answer,
        choices,
        key,
        review,
        upper: random() < 0.5,
        wide:
          !l.bass &&
          !l.pool.some(pattern => /sus|[79]/.test(pattern)) &&
          random() < 0.5,
      };
    },
  };
}
export function grade(l: Lesson, q: Question, value: string) {
  const tokens = (s: string) => (l.mode === 'phrase' ? s.split(' ') : [...s]);
  const actual = tokens(value);
  const differences = tokens(q.answer).flatMap((n, i) =>
    actual[i] === n ? [] : [i]
  );
  return {
    correct: q.answer === value,
    differences: l.pads || l.mode === 'rhythm' ? differences : [],
  };
}
