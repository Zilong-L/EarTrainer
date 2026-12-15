export type Mode = 'tone' | 'melody' | 'rhythm' | 'chord' | 'phrase';
export type Text = [string, string];
export interface Lesson {
  id: string;
  mode: Mode;
  title: Text;
  prompt: Text;
  pool: string[];
  pads?: string[];
  minor?: boolean;
  bass?: boolean;
}
export interface DegreeMeta {
  token: string;
  semitones: number;
  solfege: string;
  accidental: boolean;
  tip: Text;
}
export const degreeList: DegreeMeta[] = [
  {
    token: '1',
    semitones: 0,
    solfege: 'Do',
    accidental: false,
    tip: ['The tonic sounds settled.', '主音有稳定感。'],
  },
  {
    token: '♭2',
    semitones: 1,
    solfege: 'Ra',
    accidental: true,
    tip: [
      'Half step above home — pulls sharply down to 1.',
      '半音高于主音，强烈下行到 1。',
    ],
  },
  {
    token: '2',
    semitones: 2,
    solfege: 'Re',
    accidental: false,
    tip: ['Try singing 2 down to 1.', '试唱 2 下行到 1。'],
  },
  {
    token: '♭3',
    semitones: 3,
    solfege: 'Me',
    accidental: true,
    tip: [
      'The minor third gives the key its darker color.',
      '小三度带来暗淡柔和的色彩。',
    ],
  },
  {
    token: '3',
    semitones: 4,
    solfege: 'Mi',
    accidental: false,
    tip: ['The major third gives I its brightness.', '大三度带来明亮的色彩。'],
  },
  {
    token: '4',
    semitones: 5,
    solfege: 'Fa',
    accidental: false,
    tip: ['Listen for 4 falling into 3.', '听 4 下行解决到三音。'],
  },
  {
    token: '♯4',
    semitones: 6,
    solfege: 'Fi',
    accidental: true,
    tip: [
      'Tritone tension — lifts a half step up to 5.',
      '三全音张力，半音上行到 5。',
    ],
  },
  {
    token: '5',
    semitones: 7,
    solfege: 'Sol',
    accidental: false,
    tip: ['The fifth belongs to both I and V.', '5 是主与属和弦的共同音。'],
  },
  {
    token: '♭6',
    semitones: 8,
    solfege: 'Le',
    accidental: true,
    tip: [
      'Half step above 5 — leans heavily down to 5.',
      '半音高于 5，强烈倾向落回 5。',
    ],
  },
  {
    token: '6',
    semitones: 9,
    solfege: 'La',
    accidental: false,
    tip: ['Sing 6 down one step to 5.', '试唱 6 下行到 5。'],
  },
  {
    token: '♭7',
    semitones: 10,
    solfege: 'Te',
    accidental: true,
    tip: [
      'Whole step below tonic — softer pull than 7.',
      '比主音低全音，倾向比 7 更柔和。',
    ],
  },
  {
    token: '7',
    semitones: 11,
    solfege: 'Ti',
    accidental: false,
    tip: ['Sing 7 up a half step to 1.', '试唱 7 上行半音到 1。'],
  },
];
export const degreeMap: Record<string, DegreeMeta> = Object.fromEntries(
  degreeList.map(d => [d.token, d])
);
export function degreeSemitones(token: string): number {
  return degreeMap[token]?.semitones ?? steps[+token - 1] ?? 0;
}
export function degreeSolfege(token: string): string {
  return degreeMap[token]?.solfege ?? solfege[+token - 1] ?? '';
}
export interface ResolutionStep {
  label: string;
  semitones: number;
}
export function resolutionPath(token: string, minor = false): ResolutionStep[] {
  const third: ResolutionStep = minor
    ? { label: '♭3', semitones: 3 }
    : { label: '3', semitones: 4 };
  switch (token) {
    case '1':
      return [{ label: '1', semitones: 0 }];
    case '♭2':
      return [
        { label: '♭2', semitones: 1 },
        { label: '1', semitones: 0 },
      ];
    case '2':
      return [
        { label: '2', semitones: 2 },
        { label: '1', semitones: 0 },
      ];
    case '♭3':
      return [
        { label: '♭3', semitones: 3 },
        { label: '2', semitones: 2 },
        { label: '1', semitones: 0 },
      ];
    case '3':
      return [
        { label: '3', semitones: 4 },
        { label: '2', semitones: 2 },
        { label: '1', semitones: 0 },
      ];
    case '4':
      return [
        { label: '4', semitones: 5 },
        third,
        { label: '2', semitones: 2 },
        { label: '1', semitones: 0 },
      ];
    case '♯4':
      return [
        { label: '♯4', semitones: 6 },
        { label: '5', semitones: 7 },
        { label: '1', semitones: 12 },
      ];
    case '5':
      return [
        { label: '5', semitones: 7 },
        { label: '1', semitones: 12 },
      ];
    case '♭6':
      return [
        { label: '♭6', semitones: 8 },
        { label: '5', semitones: 7 },
        { label: '1', semitones: 0 },
      ];
    case '6':
      return [
        { label: '6', semitones: 9 },
        { label: '5', semitones: 7 },
        { label: '1', semitones: 0 },
      ];
    case '♭7':
      return [
        { label: '♭7', semitones: 10 },
        { label: '1', semitones: 12 },
      ];
    case '7':
      return [
        { label: '7', semitones: 11 },
        { label: '1', semitones: 12 },
      ];
    default:
      return [
        { label: token, semitones: degreeSemitones(token) },
        { label: '1', semitones: 0 },
      ];
  }
}

export const names: Record<Mode, Text> = {
  tone: ['Single tone', '单音'],
  melody: ['Melody', '旋律'],
  rhythm: ['Rhythm', '节奏'],
  chord: ['Chords', '和弦'],
  phrase: ['Progressions', '和弦进行'],
};
const degree: Text = [
  'Hear ii – V – I, then name the note.',
  '听 ii – V – I 定调后，辨认单音级数。',
];
const minorDegree: Text = [
  'Hear ii° – V – i, then name the note.',
  '听 ii° – V – i 定调后，辨认小调音级。',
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
const minorTones = ['1', '2', '♭3', '4', '5', '♭6', '♭7'];
const minorLeadingTones = ['1', '2', '♭3', '4', '5', '♭6', '♭7', '7'];
const chromaticTones = degreeList.map(d => d.token);

export const lessons: Lesson[] = [
  {
    id: 'tone-home',
    mode: 'tone',
    title: ['Home notes', '主和弦音'],
    prompt: degree,
    pool: ['1', '3', '5'],
    pads: ['1', '3', '5'],
  },
  {
    id: 'melody-three',
    mode: 'melody',
    title: ['Three-note echoes', '三音回声'],
    prompt: echo,
    pads: tones.slice(0, 3),
    pool: ['123', '321', '121', '232', '312', '213'],
  },
  {
    id: 'rhythm-pulse',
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
    id: 'chord-primary',
    mode: 'chord',
    title: ['Primary triads', '正三和弦'],
    prompt: chord,
    pool: ['I', 'IV', 'V'],
  },
  {
    id: 'phrase-leave',
    mode: 'phrase',
    title: ['Leave & return', '离开与回归'],
    prompt: phrase,
    pool: ['I V I', 'I IV I', 'I IV V'],
  },
  {
    id: 'tone-steps',
    mode: 'tone',
    title: ['Steps & skips', '级进与跳进'],
    prompt: degree,
    pool: tones.slice(0, 5),
    pads: tones.slice(0, 5),
  },
  {
    id: 'melody-arcs',
    mode: 'melody',
    title: ['Arcs & skips', '起伏与跳进'],
    prompt: echo,
    pads: tones.slice(0, 5),
    pool: ['1353', '5432', '1531', '2345', '3543', '4321'],
  },
  {
    id: 'rhythm-eighths',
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
    id: 'chord-minor',
    mode: 'chord',
    title: ['Minor neighbors', '调内小和弦'],
    prompt: chord,
    pool: ['ii', 'iii', 'vi'],
  },
  {
    id: 'phrase-cadence',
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
    id: 'tone-major',
    mode: 'tone',
    title: ['Leading home', '导音与回归'],
    prompt: degree,
    pool: tones,
    pads: tones,
  },
  {
    id: 'melody-phrases',
    mode: 'melody',
    title: ['Short phrases', '短乐句'],
    prompt: echo,
    pads: tones,
    pool: ['12351', '56543', '34532', '54321', '35653', '56765'],
  },
  {
    id: 'rhythm-offbeats',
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
    id: 'chord-bass',
    mode: 'chord',
    title: ['Hear the bass', '听辨低音'],
    prompt: ['Which note of I is lowest?', '主和弦的最低音是哪个音？'],
    pool: ['I', 'I⁶', 'I⁶₄'],
    bass: true,
  },
  {
    id: 'phrase-bass',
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
    id: 'phrase-minor',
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
    id: 'chord-dominant',
    mode: 'chord',
    title: ['Dominant colors', '属和弦色彩'],
    prompt: chord,
    pool: ['V', 'V7', 'Vsus4', 'V9'],
  },
  {
    id: 'phrase-suspension',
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
    id: 'phrase-turnaround',
    mode: 'phrase',
    title: ['Turnarounds', '回转进行'],
    pads: ['ii7', 'V7', 'V9', 'I', 'Imaj7'],
    prompt: [
      'Skip the key chord. Enter the rest in order.',
      '略过主和弦，依次输入后面的和弦。',
    ],
    pool: ['ii7 V7 Imaj7', 'ii7 V9 Imaj7', 'ii7 V7 I', 'ii7 V9 I'],
  },
  {
    id: 'tone-minor',
    mode: 'tone',
    title: ['Minor colors', '小调音级'],
    prompt: minorDegree,
    minor: true,
    pool: minorTones,
    pads: minorTones,
  },
  {
    id: 'tone-minor-leading',
    mode: 'tone',
    title: ['Minor & leading 7', '小调与导音'],
    prompt: minorDegree,
    minor: true,
    pool: minorLeadingTones,
    pads: minorLeadingTones,
  },
  {
    id: 'tone-chromatic',
    mode: 'tone',
    title: ['All 12 degrees', '十二半音级'],
    prompt: degree,
    pool: chromaticTones,
    pads: chromaticTones,
  },
];

export const keys: Record<string, number> = {
  C: 48,
  'C♯': 49,
  'D♭': 49,
  D: 50,
  'E♭': 51,
  E: 52,
  F: 53,
  'F♯': 54,
  G: 43,
  'G♯': 44,
  'A♭': 44,
  A: 45,
  'B♭': 46,
  B: 47,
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
  'ii°': [
    2,
    [0, 3, 6],
    ['minor supertonic · pulls to V', '小调二级减三和弦 · 推向属和弦'],
  ],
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
export function explain(l: Lesson, answer: string, lang: number) {
  if (l.mode === 'tone') return degreeMap[answer]?.tip[lang] ?? '';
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
  while (base + shape[0] < 40) base += 12;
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
export const majorKeys = [
  'C',
  'G',
  'D',
  'A',
  'E',
  'B',
  'F♯',
  'D♭',
  'A♭',
  'E♭',
  'B♭',
  'F',
] as const;
export const minorKeys = [
  'A',
  'E',
  'B',
  'F♯',
  'C♯',
  'G♯',
  'E♭',
  'B♭',
  'F',
  'C',
  'G',
  'D',
] as const;
export function lessonScope(l: Lesson): string {
  return l.mode === 'tone' ? (l.minor ? 'tone-minor' : 'tone') : l.mode;
}
export function deck(
  l: Lesson,
  seed: number,
  key: string = l.minor ? 'A' : 'C',
  options?: {
    weakWeights?: Record<string, number>;
    focusPool?: string[];
  }
) {
  const allowed: readonly string[] = l.minor ? minorKeys : majorKeys;
  if (!allowed.includes(key)) throw new RangeError('Unsupported practice key');
  const random = seeded(seed);
  const activePool =
    options?.focusPool && options.focusPool.length > 0
      ? options.focusPool.filter(item => l.pool.includes(item))
      : l.pool;
  const pool = activePool.length > 0 ? activePool : l.pool;
  let bag: string[] = [],
    count = 0;
  const weak = new Set<string>();
  const weights = options?.weakWeights;
  if (weights) {
    for (const item of pool) {
      if ((weights[item] ?? 0) > 0) weak.add(item);
    }
  }
  return {
    mark(answer: string, correct: boolean, assisted: boolean) {
      if (!correct) weak.add(answer);
      else if (!assisted) weak.delete(answer);
    },
    next(): Question {
      // A review never displaces an item in the coverage bag.
      const review = ++count % 6 === 0 && weak.size > 0;
      if (!bag.length) bag = shuffle([...pool, ...pool], random);
      let answer: string;
      if (review) {
        const candidates: string[] = [];
        for (const item of weak) {
          const copies = Math.max(1, weights?.[item] ?? 1);
          for (let c = 0; c < copies; c++) candidates.push(item);
        }
        answer = shuffle(candidates, random)[0];
        weak.delete(answer);
      } else {
        answer = bag.pop()!;
      }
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
  const tokens = (s: string) =>
    l.mode === 'phrase'
      ? s.split(' ')
      : l.mode === 'tone'
        ? s
          ? [s]
          : []
        : [...s];
  const actual = tokens(value);
  const differences = tokens(q.answer).flatMap((n, i) =>
    actual[i] === n ? [] : [i]
  );
  return {
    correct: q.answer === value,
    differences:
      (l.pads && l.mode !== 'tone') || l.mode === 'rhythm' ? differences : [],
  };
}
