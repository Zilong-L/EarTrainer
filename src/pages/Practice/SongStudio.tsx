import { useEffect, useRef, useState } from 'react';
import {
  AdjustmentsHorizontalIcon,
  ArrowPathIcon,
  PlayIcon,
  StopIcon,
  ArrowRightIcon,
  XMarkIcon,
  ChevronDownIcon,
  CheckIcon,
  Squares2X2Icon,
  SpeakerWaveIcon,
  ArrowUturnLeftIcon,
  SignalIcon,
  HandRaisedIcon,
} from '@heroicons/react/24/solid';
import { majorKeys, solfege } from './curriculum';
import { Player } from './player';
import { endTime, type Sound } from './score';
import {
  arrange,
  beatSeconds,
  groove,
  jazzNames,
  makeTune,
  notePitch,
  romans,
  task,
  type Entry,
  type Exercise,
  type Genre,
  type Layer,
} from './songs';

interface Props {
  lang: number;
  dark: boolean;
  setDark: (value: boolean) => void;
  switchLanguage: () => void;
  drills: () => void;
  settings: () => void;
  sound: Sound;
  setSound: (s: Sound) => void;
  keyIndex: number;
  setKeyIndex: (i: number) => void;
}
// Original line icons keep the five listening tasks legible on small screens.
const paths = {
  fill: 'M2 15h4m-2-2v4M10 7h4m-2-2v4M18 13h4m-2-2v4M6 13l3-3m6-1 2 2',
  echo: 'M3 10v4m4-8v12m5-15v18m5-13v8m4-6v4',
  tap: 'M5 13a7 7 0 1 1 14 0M2 13a10 10 0 1 1 20 0M9 17v-5a3 3 0 0 1 6 0v3l4 2-1 5H9l-4-5a2 2 0 0 1 3-2z',
  bass: 'M3 9c0-6 12-8 12 0 0 6-6 10-11 12M3 9a2 2 0 1 0 4 0 2 2 0 1 0-4 0M20 8h.3M20 13h.3',
  chords: 'M4 19h4m2-5h4m2-5h4M8 19V8m6 6V5m6 4V2',
  piano: 'M2 5h20v14H2zM7 5v8m5-8v8m5-8v8M7 16v3m5-3v3m5-3v3',
  guitar:
    'M13 8c-1-1-4-1-5 1l-1 2c-7 1-6 10 0 10 4 0 5-3 6-4 3-1 5-3 3-6zm1 1 6-6 1 1-6 6M6 15l3 3M9 13a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0',
  gap: 'M2 10v4m4-7v10m12-10v10m4-7v4M12 4v2m0 4v4m0 4v2',
  bars: 'M3 6v12m18-12v12M3 9h18M3 15h18',
};
function Glyph({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
const lengths = ['', '♪', '♩', '♩·', '♩♩'];
const seeds = () => crypto.getRandomValues(new Uint32Array(1))[0];
type Stage =
  | 'ready'
  | 'loading'
  | 'playing'
  | 'input'
  | 'review'
  | 'wait'
  | 'show'
  | 'error';
type Listen = 'song' | 'space' | 'mine' | 'solo' | 'show';
const exercises: Exercise[] = ['fill', 'echo', 'tap', 'bass', 'chords'];
const silentStage = (stage: Stage) =>
  !['loading', 'playing', 'show', 'wait'].includes(stage);

export default function SongStudio({
  lang,
  dark,
  setDark,
  switchLanguage,
  drills,
  settings,
  sound,
  setSound,
  keyIndex,
  setKeyIndex,
}: Props) {
  const t = (en: string, zh: string) => (lang ? zh : en);
  const [mode, setMode] = useState<Exercise>('fill');
  const [genre, setGenre] = useState<Genre>('Pop');
  const [level, setLevel] = useState(0);
  const [gaps, setGaps] = useState(1);
  const [seed, setSeed] = useState(seeds);
  const [focus, setFocus] = useState(0);
  const [number, setNumber] = useState(1);
  const [entry, setEntry] = useState<Entry[]>([]);
  const [stage, setStage] = useState<Stage>('ready');
  const [listen, setListen] = useState<Listen>('song');
  const [slot, setSlot] = useState(-1);
  const [assisted, setAssisted] = useState(false);
  const [heard, setHeard] = useState(false);
  const [graded, setGraded] = useState(false);
  const [auto, setAuto] = useState(false);
  const [monitor, setMonitor] = useState(false);
  const [hands, setHands] = useState(false);
  const [piano, setPiano] = useState(false);
  const [band, setBand] = useState(true);
  const [takeGenre, setTakeGenre] = useState<Genre>(genre);
  const [pulse, setPulse] = useState(-1);
  const keybed = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const pulseRef = useRef(-1);
  const [takeTimed, setTakeTimed] = useState(true);
  const [timed, setTimed] = useState(true);
  const [quick, setQuick] = useState(true);
  const [synth, setSynth] = useState(false);
  const [midi, setMidi] = useState<MIDIAccess | null>(null);
  const [midiError, setMidiError] = useState(false);
  const [stats, setStats] = useState({ first: 0, hit: 0, extra: 0 });
  const [sheet, setSheet] = useState<'lab' | 'levels'>('lab');
  const dialog = useRef<HTMLDialogElement>(null);
  const [player] = useState(() => new Player());
  const [keys] = useState(() => new Player());
  const cue = useRef<number>();
  const run = useRef(0);
  const started = useRef(false);
  const heardPhrases = useRef(new Set<string>());
  const noted = (song: typeof tune) => song.degrees.join('');
  const weak = useRef<Partial<Record<Exercise, number>>>({});
  const move = useRef<() => void>(() => {});
  const press = useRef<(n: number, at: number) => void>(() => {});
  const key = majorKeys[keyIndex];
  const tune = makeTune(seed, level, mode, gaps, focus);
  const { notes, beats, holes, answer } = task(tune, mode);
  const tapping = mode === 'tap';
  const harmonic = mode === 'bass' || mode === 'chords';
  const isChord = mode === 'chords';
  const names = genre === 'Pop' ? romans : jazzNames;
  const reveal = graded || stage === 'show';
  const running = !silentStage(stage);
  const active = stage === 'playing' || stage === 'show';
  const canEnter =
    !graded &&
    !hands &&
    ((stage === 'input' && heard) || (quick && active && slot >= 0));
  const wrong = tapping ? [] : answer.filter((v, i) => entry[i]?.degree !== v);
  const assessTime =
    (mode === 'echo' && (graded ? takeTimed : timed)) || tapping;
  const timing = assessTime
    ? groove(entry, beats, graded ? takeGenre : genre)
    : null;
  const timingOK =
    !assessTime || (!!timing && timing.correct === timing.close.length);
  const win = !wrong.length && timingOK;
  const span = level === 0 && !harmonic ? 5 : 7;
  const pressed = entry.length;
  const full = pressed === holes.length;
  const count = tune.bars;
  const beat = beatSeconds(genre, sound.pace);
  const stop = () => {
    run.current++;
    window.clearTimeout(cue.current);
    player.stop();
    progress.current?.style.removeProperty('transform');
    keys.stop();
    setSlot(-1);
    setStage(graded ? 'review' : heard && !hands ? 'input' : 'ready');
  };
  const clear = () => {
    stop();
    started.current = false;
    setStage('ready');
    setAssisted(false);
    setHeard(false);
    setGraded(false);
    setEntry([]);
    setSynth(false);
  };
  useEffect(() => {
    const visibility = () => {
      if (document.hidden) {
        run.current++;
        window.clearTimeout(cue.current);
        player.stop();
        keys.stop();
        setSlot(-1);
        setStage(s => (silentStage(s) ? s : 'ready'));
      }
    };
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.clearTimeout(cue.current);
      document.removeEventListener('visibilitychange', visibility);
      player.close();
      keys.close();
    };
  }, [player, keys]);
  function open(name: 'lab' | 'levels') {
    stop();
    setSheet(name);
    dialog.current?.showModal();
  }
  function perform(
    kind: Listen = 'song',
    song = tune,
    fresh = false,
    style = genre
  ) {
    stop();
    const id = run.current;
    pulseRef.current = -1;
    setPulse(-1);
    const review = graded && !fresh;
    if (
      !review &&
      (started.current ||
        kind !== 'song' ||
        heardPhrases.current.has(noted(song)))
    )
      setAssisted(true);
    if (!review && !fresh && entry.length) setEntry([]);
    const layer: Layer =
      kind === 'space' ? 'space' : kind === 'solo' || !band ? 'solo' : 'band';
    const events = arrange(
      song,
      mode,
      style,
      key,
      sound,
      layer,
      kind === 'mine' ? entry : undefined
    );
    const start = events.find(e => e.role === 'marker')?.time ?? 0;
    const length = endTime(events) - start;
    setListen(kind);
    setStage('loading');
    void player.play(
      events,
      sound.instrument,
      (s, fallback) => {
        if (run.current !== id) return;
        setSynth(fallback);
        setSlot(s);
        if (s === -4) {
          setStage('error');
          return;
        }
        if (s !== -2) {
          if (s >= 0) {
            started.current = true;
            heardPhrases.current.add(noted(song));
          }
          setStage(kind === 'show' ? 'show' : 'playing');
          return;
        }
        if (review) {
          setStage('review');
          return;
        }
        setHeard(true);
        if (!hands) {
          setStage('input');
          return;
        }
        setStage('wait');
        // The silent response window is timed independently of this indicator.
        if (kind !== 'show' && progress.current)
          progress.current.style.setProperty(
            '--response',
            endTime(events) + beat + 's'
          );
        cue.current = window.setTimeout(
          () => {
            if (run.current !== id || document.hidden) return;
            if (kind === 'show') move.current();
            else perform('show', song, true, style);
          },
          kind === 'show' ? 900 : Math.ceil(1000 * (endTime(events) + beat))
        );
      },
      elapsed => {
        // Use the audio clock even for a replay recorded at the player's tempo.
        if (progress.current)
          progress.current.style.transform =
            'scaleX(' +
            Math.min(1, Math.max(0, (elapsed - start) / length)) +
            ')';
        const beat = beatSeconds(style, sound.pace);
        const phase = Math.floor((elapsed - beat * 0.9) / beat);
        if (phase !== pulseRef.current) {
          pulseRef.current = phase;
          setPulse(phase);
        }
      }
    );
  }
  function next() {
    clear();
    heardPhrases.current.clear();
    const newSeed = seeds();
    const wanted = (number + 1) % 6 === 0 ? (weak.current[mode] ?? 0) : 0;
    setFocus(wanted);
    setSeed(newSeed);
    setNumber(number + 1);
    perform('song', makeTune(newSeed, level, mode, gaps, wanted), true);
  }
  move.current = next;
  function choose(m: Exercise, n = level) {
    clear();
    setMode(m);
    setLevel(n);
    if (n !== level) {
      setNumber(1);
      setFocus(0);
    }
    setHands(false);
    dialog.current?.close();
  }
  function finish(take: Entry[], hinted: boolean) {
    if (graded || take.length !== answer.length) return;
    stop();
    setGraded(true);
    setTakeGenre(genre);
    setTakeTimed(timed);
    setStage('review');
    setAssisted(hinted);
    const bad = tapping
      ? undefined
      : answer.find((v, i) => v !== take[i].degree);
    if (bad && !tapping) weak.current[mode] = bad;
    else if (focus && !bad) delete weak.current[mode];
    const rhythm = groove(take, beats, genre);
    const ok =
      !bad &&
      (!assessTime || (!!rhythm && rhythm.correct === rhythm.close.length));
    setStats(s =>
      hinted
        ? { ...s, extra: s.extra + 1 }
        : { ...s, first: s.first + 1, hit: s.hit + Number(ok) }
    );
    if (auto && ok) {
      cue.current = window.setTimeout(() => {
        if (!document.hidden && !dialog.current?.open) move.current();
      }, 1050);
    }
  }
  function enter(degree: number, at: number) {
    if (
      !canEnter ||
      full ||
      degree < 1 ||
      degree > span ||
      (isChord && degree > 6)
    )
      return;
    const along = active && (tapping || mode === 'echo');
    if (active && !along) {
      player.stop();
      run.current++;
      setHeard(true);
      setSlot(-1);
      setStage('input');
    }
    const take = [...entry, { degree: tapping ? 1 : degree, at }];
    setEntry(take);
    const pad = keybed.current?.querySelector<HTMLElement>(
      '[data-degree="' + (tapping ? 1 : degree) + '"]'
    );
    if (pad && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      pad.animate?.(
        [
          {
            translate: '0 3px',
            background: 'var(--wash)',
            boxShadow: '0 1px var(--edge)',
          },
          { translate: '0 0' },
        ],
        { duration: 165, easing: 'ease-out' }
      );
    }
    const correctLength = take.length === answer.length;
    const assistedTake =
      assisted || along || (monitor && !tapping && answer.length > 1);
    if (assistedTake) setAssisted(true);
    if (correctLength && (quick || tapping || holes.length === 1))
      finish(take, assistedTake);
    if (monitor && isChord) {
      const chord = arrange(
        { ...tune, roots: [degree], bars: 1 },
        'chords',
        genre,
        key,
        sound,
        'solo'
      )
        .filter(e => e.slot === 0 && e.gain && e.time < beat * 1.2)
        .map(e => ({
          ...e,
          time: Math.max(0, e.time - beat * 0.9),
          duration: 0.37,
        }));
      void keys.play(chord, sound.instrument, () => {});
    } else if (monitor || tapping) {
      void keys.play(
        [
          {
            slot: 0,
            time: 0,
            pitch: tapping ? 88 : notePitch(key, degree, mode === 'bass'),
            gain: tapping ? 0.18 : 0.36,
            duration: tapping ? 0.1 : 0.27,
            release: 0.09,
            click: tapping,
          },
        ],
        sound.instrument,
        () => {}
      );
    }
  }
  press.current = enter;
  useEffect(() => {
    function keyDown(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        dialog.current?.open
      )
        return;
      if (/^[1-7]$/.test(e.key))
        press.current(Number(e.key), performance.now());
      if (tapping && e.code === 'Space' && canEnter) {
        e.preventDefault();
        press.current(1, performance.now());
      }
    }
    window.addEventListener('keydown', keyDown);
    return () => window.removeEventListener('keydown', keyDown);
  }, [tapping, canEnter]);
  useEffect(() => {
    if (!midi) return;
    const devices = new Set<MIDIInput>();
    function onMessage(event: MIDIMessageEvent) {
      const data = event.data;
      if (
        isChord ||
        !data ||
        dialog.current?.open ||
        document.hidden ||
        (data[0] & 240) !== 144 ||
        !data[2]
      )
        return;
      const degree = stepsFor(key).findIndex(pc => pc === data[1] % 12) + 1;
      if (degree || tapping)
        press.current(tapping ? 1 : degree, performance.now());
    }
    function connect() {
      midi?.inputs.forEach(port => {
        if (!devices.has(port)) {
          devices.add(port);
          port.addEventListener('midimessage', onMessage);
        }
      });
    }
    connect();
    midi.addEventListener('statechange', connect);
    return () => {
      midi.removeEventListener('statechange', connect);
      devices.forEach(port =>
        port.removeEventListener('midimessage', onMessage)
      );
    };
  }, [midi, key, tapping, isChord]);
  const levels = [
    t('One bar', '一小节'),
    t('Two bars', '两小节'),
    t('Four bars', '四小节'),
    harmonic ? t('More changes', '更多进行') : t('Syncopation', '切分进阶'),
  ];
  const titles = [
    t('Fill in', '填空'),
    t('Echo', '复唱'),
    t('Tap', '拍节奏'),
    t('Bass', '低音'),
    t('Chords', '和弦'),
  ];
  const state =
    stage === 'error'
      ? t('Interrupted · retry', '播放中断 · 重试')
      : stage === 'loading'
        ? t('Loading', '准备中')
        : stage === 'wait'
          ? listen === 'show'
            ? t('Next phrase', '下一句')
            : t('Your turn', '轮到你了')
          : stage === 'show'
            ? t('Compare', '对照')
            : active
              ? slot < 0
                ? t('Ready', '预备')
                : listen === 'mine'
                  ? t('Your take', '你的演奏')
                  : t('Listen', '听')
              : graded
                ? win
                  ? t('Correct', '正确')
                  : t('Compare', '对照')
                : heard
                  ? t('Your turn', '轮到你了')
                  : [
                      t('Find the missing note', '听出缺音'),
                      t('Play it back', '听后复现'),
                      t('Tap it back', '跟拍复现'),
                      t('Follow the bass', '听低音'),
                      t('Trace the chords', '听和弦'),
                    ][exercises.indexOf(mode)];
  const columns = notes.length > 8 ? 8 : notes.length;
  const inputProps = (n: number) => ({
    'data-degree': n,
    disabled: !canEnter || full,
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button === 0) enter(n, performance.now());
    },
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      if (e.detail === 0) enter(n, performance.now());
    },
  });
  const pitchPoints = stepsFor(key);
  const chromatic = Array.from(
    { length: 12 },
    (_, i) => (pitchPoints[0] + i) % 12
  );
  const black = (n: number) => [1, 3, 6, 8, 10].includes(n);
  const accidental = chromatic.filter(black);
  const natural = chromatic.filter(pc => !black(pc));
  const controls = piano && !isChord && !tapping;
  const displayDegree = (n: number) => (isChord ? names[n - 1] : String(n));
  // Geometry uses the same public values as the text. A hidden note
  // always sits on the center line, even while that note is sounding.
  const visible = notes.map((degree, i) =>
    !holes.includes(i) || (reveal && !(active && listen === 'mine'))
      ? degree
      : entry[holes.indexOf(i)]?.degree
  );
  const center = level === 0 && !harmonic ? 3 : 4;
  const heights = visible.map(v =>
    v && !tapping && !isChord
      ? 50 + (center - v) * (notes.length > 8 ? 6 : 10)
      : 50
  );
  const rows = notes.length / columns;
  const left = (i: number) => ((i + 0.5) * 100) / columns;
  const transport = running
    ? t('Stop', '停止')
    : heard
      ? t('Replay', '重听')
      : t('Play', '播放');
  return (
    <div
      className="song"
      data-stage={stage}
      data-graded={graded}
      data-enabled={canEnter}
      data-listen={listen}
      data-phrase={number}
    >
      <header>
        <strong>
          <svg className="brand" aria-hidden="true" viewBox="0 0 32 32">
            <path
              stroke="currentColor"
              strokeWidth="4.3"
              strokeLinecap="round"
              d="M4 15v5M12 6v21M20 10v12M28 4v11"
            />
          </svg>
          Ear Trainer
        </strong>
        <button
          className="drills"
          onClick={() => {
            stop();
            drills();
          }}
        >
          <Squares2X2Icon />
          {t('Drills', '专项')}
        </button>
        <button
          className="lab"
          aria-label={t('Lab', '开发')}
          onClick={() => open('lab')}
        >
          <AdjustmentsHorizontalIcon />
        </button>
      </header>
      <nav aria-label={t('Song practice', '歌曲练习')}>
        {exercises.map((m, i) => (
          <button
            key={m}
            aria-pressed={m === mode}
            onClick={() => {
              if (m !== mode) choose(m);
            }}
          >
            <Glyph name={m} />
            {titles[i]}
          </button>
        ))}
      </nav>
      <div className="toolbar">
        <button className="length" onClick={() => open('levels')}>
          <Glyph name="bars" />
          {levels[harmonic ? Math.max(1, level) : level]} <ChevronDownIcon />
        </button>
        <div className="styles" data-style={genre}>
          {(['Pop', 'Jazz'] as Genre[]).map(s => (
            <button
              key={s}
              aria-pressed={s === genre}
              onClick={() => {
                if (s === genre) return;
                stop();
                setGenre(s);
                if (graded || started.current || running)
                  perform('song', tune, false, s);
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <section className="song-stage">
        <div
          className={stage === 'error' ? 'turn error' : 'turn visually-hidden'}
          role="status"
        >
          {state}
          {hands ? ' · ' + t('Hands free', '免手操作') : ''}
          {synth ? ' · Synth' : ''}
        </div>
        <div className="score-area">
          <div className="ruler" aria-hidden="true">
            <span>
              <svg
                width="12"
                height="16"
                viewBox="0 0 12 16"
                fill="currentColor"
              >
                <ellipse
                  cx="4"
                  cy="12"
                  rx="3.7"
                  ry="2.6"
                  transform="rotate(-22 4 12)"
                />
                <path d="M6.1 1h1.5v11H6.1z" />
              </svg>{' '}
              = {Math.round(60 / beat)}
            </span>
            <div className="meter">
              {[0, 1, 2, 3].map(i => (
                <i
                  key={i}
                  className={
                    active && pulse >= 0 && pulse % 4 === i ? 'lit' : ''
                  }
                />
              ))}
            </div>
            <span>{synth ? t('Synth', '合成音') : '4/4'}</span>
          </div>
          <div
            className={
              'music-line' +
              (notes.length > 4 ? ' dense' : '') +
              (rows > 1 ? ' double' : '') +
              (isChord ? ' changes' : '')
            }
            style={{
              gridTemplateRows: 'repeat(' + rows + ',minmax(0,1fr))',
              gridTemplateColumns: 'repeat(' + columns + ',minmax(0,1fr))',
            }}
          >
            {Array.from({ length: rows }, (_, row) => (
              <svg
                key={row}
                className="stave"
                aria-hidden="true"
                style={{
                  top: (row * 100) / rows + '%',
                  height: 100 / rows + '%',
                }}
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                {[20, 30, 40, 50, 60, 70, 80].map(y => (
                  <path key={y} className="rule" d={'M0 ' + y + 'H100'} />
                ))}
                {heights
                  .slice(row * columns, row * columns + columns - 1)
                  .map((y, j) => {
                    const i = row * columns + j;
                    const mid = ((j + 1) * 100) / columns;
                    const end = heights[i + 1];
                    return (
                      <path
                        key={'arc' + j}
                        className={
                          'arc' +
                          (!visible[i] || !visible[i + 1] ? ' unknown' : '')
                        }
                        d={`M${left(j)} ${y} C${mid} ${y} ${mid} ${end} ${left(j + 1)} ${end}`}
                      />
                    );
                  })}
              </svg>
            ))}
            {notes.map((degree, i) => {
              const target = holes.indexOf(i);
              const known = target === -1;
              const filled = entry[target]?.degree;
              const hidden = !known && !reveal && !filled;
              const value = visible[i];
              const miss =
                graded && target >= 0 && !tapping && degree !== filled;
              const earlyLate = graded && timing?.close[target] === false;
              const estimate = timing?.estimates[target];
              const span = (beats[i + 1] ?? count * 8) - beats[i];
              return (
                <div
                  key={[mode, level, seed, i].join('-')}
                  style={{ top: heights[i] - 50 + '%' }}
                  className={
                    'symbol' +
                    (known ? '' : ' test') +
                    (slot === i && active ? ' now' : '') +
                    (miss || earlyLate ? ' off' : '') +
                    (i % 4 === 0 && i && !harmonic ? ' measure' : '')
                  }
                  aria-current={slot === i && active ? 'step' : undefined}
                >
                  <div
                    className={
                      hidden
                        ? 'hole'
                        : span === 1
                          ? 'short'
                          : span === 3
                            ? 'dotted'
                            : span === 4 && !harmonic
                              ? 'long'
                              : ''
                    }
                  >
                    {tapping
                      ? filled || reveal
                        ? '●'
                        : '○'
                      : hidden
                        ? '?'
                        : displayDegree(value)}
                  </div>
                  {graded && !known && !tapping && (
                    <b aria-hidden="true">
                      {miss ? <XMarkIcon /> : <CheckIcon />}
                    </b>
                  )}
                  <small
                    style={
                      rows > 1 ? { top: 131 - heights[i] + '%' } : undefined
                    }
                  >
                    {miss
                      ? t('you ', '你 ') + displayDegree(filled)
                      : reveal && estimate
                        ? (lengths[estimate] || '>2') + (earlyLate ? '!' : '')
                        : tapping || hidden || isChord
                          ? ''
                          : solfege[value - 1]}
                  </small>
                </div>
              );
            })}
          </div>
          <div className="track" aria-hidden="true">
            <div ref={progress} />
          </div>
        </div>
        <div className="result" aria-live="polite">
          {graded ? (
            <>
              {!tapping && (
                <span>
                  {isChord ? t('Chords', '和弦') : t('Pitch', '音高')}{' '}
                  {answer.length - wrong.length}/{answer.length}
                </span>
              )}
              {assessTime && (
                <span>
                  {timing
                    ? t('Rhythm ', '节奏 ') +
                      timing.correct +
                      '/' +
                      timing.close.length +
                      ' · ' +
                      timing.bpm +
                      ' BPM'
                    : t('Timing unclear', '节奏不确定')}
                </span>
              )}
              <button onClick={() => perform('solo')}>
                <SpeakerWaveIcon />
                {t('Solo', '单独听')}
              </button>
            </>
          ) : !hands && holes.length > 1 && !tapping ? (
            <>
              <button
                disabled={!entry.length || running}
                onClick={() => {
                  setEntry(entry.slice(0, -1));
                  setAssisted(true);
                }}
              >
                <ArrowUturnLeftIcon />
                {t('Undo', '撤销')}
              </button>
              {!quick && (
                <button
                  disabled={!full || running}
                  onClick={() => finish(entry, assisted)}
                >
                  <CheckIcon />
                  {t('Check', '核对')}
                </button>
              )}
            </>
          ) : null}
        </div>
      </section>
      <div className="song-controls" ref={keybed}>
        <div className="transport">
          {graded ? (
            <button className="side" onClick={() => perform('mine')}>
              <SignalIcon />
              {t('Your take', '你的演奏')}
            </button>
          ) : (
            <button
              className="side"
              disabled={running}
              onClick={() => {
                keys.stop();
                setSound({
                  ...sound,
                  instrument:
                    sound.instrument === 'piano' ? 'guitar-acoustic' : 'piano',
                });
              }}
            >
              <Glyph name={sound.instrument === 'piano' ? 'piano' : 'guitar'} />
              {sound.instrument === 'piano'
                ? t('Piano', '钢琴')
                : t('Guitar', '吉他')}
            </button>
          )}
          <button
            className="play"
            aria-label={transport}
            onClick={() => (running ? stop() : perform())}
          >
            {stage === 'loading' ? (
              <ArrowPathIcon className="loading" />
            ) : running ? (
              <StopIcon />
            ) : heard ? (
              <ArrowPathIcon />
            ) : (
              <PlayIcon />
            )}
          </button>
          {graded ? (
            <button className="side next" onClick={next}>
              <ArrowRightIcon />
              {t('Next', '下一句')}
            </button>
          ) : mode === 'fill' ? (
            <button
              className="side"
              disabled={running || hands}
              onClick={() => perform('space')}
            >
              <Glyph name="gap" />
              {t('Leave a gap', '留空跟唱')}
            </button>
          ) : (
            <button
              className="side"
              disabled={running || hands}
              onClick={() => perform('solo')}
            >
              <SpeakerWaveIcon />
              {t('Solo', '单独听')}
            </button>
          )}
        </div>
        {hands ? (
          <button
            className="hands"
            onClick={() => {
              clear();
              setHands(false);
            }}
          >
            {t('Return to input', '返回答题')}
          </button>
        ) : tapping ? (
          <button className="tap-pad" {...inputProps(1)}>
            <HandRaisedIcon />
            {t('Tap', '拍')} · {pressed}/{answer.length}
          </button>
        ) : controls ? (
          <div className="ivory">
            {natural.map(pc => {
              const n = pitchPoints.indexOf(pc) + 1;
              return (
                <button
                  key={pc}
                  {...inputProps(n)}
                  disabled={!canEnter || !n || n > span || full}
                >
                  {n && n <= span ? n : ''}
                </button>
              );
            })}
            {accidental.map((pc, i) => {
              const n = pitchPoints.indexOf(pc) + 1;
              return (
                <button
                  key={pc}
                  className="black"
                  style={{
                    left:
                      Math.min(95, ((chromatic.indexOf(pc) - i) * 100) / 7) +
                      '%',
                  }}
                  {...inputProps(n)}
                  disabled={!canEnter || !n || n > span || full}
                >
                  {n && n <= span ? n : ''}
                </button>
              );
            })}
          </div>
        ) : (
          <div
            className={
              'note-keys ' + (isChord ? 'harmony' : span === 7 ? 'seven' : '')
            }
            style={{
              gridTemplateColumns:
                'repeat(' + (isChord ? 3 : span === 7 ? 8 : 5) + ', 1fr)',
            }}
          >
            {Array.from({ length: isChord ? 6 : span }, (_, i) => (
              <button key={i} {...inputProps(i + 1)}>
                {displayDegree(i + 1)}
                {!isChord && <small>{solfege[i]}</small>}
              </button>
            ))}
          </div>
        )}
      </div>
      <dialog ref={dialog} aria-labelledby="song-panel">
        <header>
          <h2 id="song-panel">
            {sheet === 'lab'
              ? t('Practice lab', '开发面板')
              : t('Phrase length', '乐句长度')}
          </h2>
          <button
            aria-label={t('Close', '关闭')}
            onClick={() => dialog.current?.close()}
          >
            <XMarkIcon />
          </button>
        </header>
        {sheet === 'levels' ? (
          levels.map((v, i) =>
            harmonic && !i ? null : (
              <button
                key={i}
                className="lesson"
                aria-pressed={i === (harmonic ? Math.max(1, level) : level)}
                onClick={() => choose(mode, i)}
              >
                {v}
                <small>
                  {harmonic ? [1, 2, 4, 4][i] : [4, 8, 16, 16][i]}{' '}
                  {harmonic ? t('bars', '小节') : t('notes', '音')}
                </small>
              </button>
            )
          )
        ) : (
          <>
            <div className="song-tools">
              {t('First', '首次')} {stats.hit}/{stats.first} ·{' '}
              {t('Aided', '辅助')} {stats.extra}
            </div>
            <label>
              {t('Answer with', '输入方式')}
              <select
                value={piano ? 'keyboard' : 'pads'}
                onChange={e => setPiano(e.target.value === 'keyboard')}
              >
                <option value="pads">{t('Numbers', '数字键')}</option>
                <option value="keyboard">{t('Piano keys', '钢琴键盘')}</option>
              </select>
            </label>
            <label>
              {t('Missing notes', '填空数量')}
              <select
                value={gaps}
                onChange={e => {
                  clear();
                  setGaps(+e.target.value);
                }}
              >
                <option>1</option>
                <option>2</option>
              </select>
            </label>
            <label>
              {t('Key', '调性')}
              <select
                value={keyIndex}
                onChange={e => {
                  clear();
                  setKeyIndex(+e.target.value);
                }}
              >
                {majorKeys.map((v, i) => (
                  <option key={v} value={i}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Instrument', '乐器')}
              <select
                value={sound.instrument}
                onChange={e =>
                  setSound({
                    ...sound,
                    instrument: e.target.value as Sound['instrument'],
                  })
                }
              >
                <option value="piano">{t('Piano', '钢琴')}</option>
                <option value="guitar-acoustic">{t('Guitar', '吉他')}</option>
              </select>
            </label>
            <label>
              {t('Speed', '速度')}
              <select
                value={sound.pace}
                onChange={e => setSound({ ...sound, pace: +e.target.value })}
              >
                {[1.25, 1, 0.85].map(n => (
                  <option key={n} value={n}>
                    {Math.round(60 / beatSeconds(genre, n))} BPM
                  </option>
                ))}
              </select>
            </label>
            {(
              [
                [t('Backing band', '伴奏'), band, setBand],
                [t('Hear my taps', '按键发声'), monitor, setMonitor],
                [t('Fast input & submit', '快速输入和提交'), quick, setQuick],
                [t('Auto-next on correct', '答对自动继续'), auto, setAuto],
                [t('Score echo rhythm', '复唱节奏评分'), timed, setTimed],
                [
                  t('Hands-free loop', '免手操作循环'),
                  hands,
                  (v: boolean) => {
                    clear();
                    setHands(v);
                  },
                ],
                [t('Dark theme', '深色模式'), dark, setDark],
              ] as const
            ).map(([name, v, change]) => (
              <label key={name}>
                {name}
                <input
                  type="checkbox"
                  checked={v}
                  onChange={e => change(e.target.checked)}
                />
              </label>
            ))}
            <button
              onClick={async () => {
                if (midi) {
                  setMidi(null);
                  return;
                }
                try {
                  setMidi(await navigator.requestMIDIAccess());
                  setMidiError(false);
                } catch {
                  setMidiError(true);
                }
              }}
            >
              {midi
                ? t('Disconnect MIDI', '断开 MIDI')
                : t('Connect MIDI', '连接 MIDI')}
            </button>
            <button onClick={switchLanguage}>
              {lang ? 'English' : '中文'}
            </button>
            <button
              onClick={() => {
                dialog.current?.close();
                settings();
              }}
            >
              {t('More settings', '更多设置')}
            </button>
            {midiError && (
              <p>
                {t(
                  'MIDI unavailable. Use the on-screen keys.',
                  'MIDI 不可用，请用屏幕键盘。'
                )}
              </p>
            )}
            <p>
              {t(
                'Play the question, then tap the missing note or reproduce the phrase. Underlines mark eighths. A dot adds half a beat to a quarter. A dash adds a beat. Timing compares gaps at your tempo. Under the answer, ♪ and ♩ show estimated spacing. A ! marks a mismatch. The last tap has no gap.',
                '先听，再补音或复现。下划线表示八分音符，附点四分音符多半拍。横线延长一拍。按自己的速度复现，答案下方的 ♪ 和 ♩ 是估计的按键间隔，! 表示偏差，末音不计时。'
              )}
            </p>
            <p>
              {t(
                'Hands-free leaves a turn for your voice or instrument, then plays the answer. No microphone or score. MIDI accepts single scale tones. For chords use the chord pads.',
                '免手循环会留时间让你唱或弹，再播放答案，不开麦、不计分。MIDI 输入单音，和弦请用屏幕按钮。'
              )}
            </p>
          </>
        )}
      </dialog>
    </div>
  );
}
function stepsFor(key: string) {
  return Array.from({ length: 7 }, (_, i) => notePitch(key, i + 1) % 12);
}
