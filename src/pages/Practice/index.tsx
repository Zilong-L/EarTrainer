import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLocalStorage } from '@uidotdev/usehooks';
import { useTranslation } from 'react-i18next';
import {
  AdjustmentsHorizontalIcon,
  PlayIcon,
  StopIcon,
  ArrowPathIcon,
  ChevronDownIcon,
  ArrowRightIcon,
  XMarkIcon,
  QuestionMarkCircleIcon,
  MusicalNoteIcon,
  QueueListIcon,
  ViewColumnsIcon,
  Bars3BottomLeftIcon,
  ChartBarIcon,
} from '@heroicons/react/24/solid';
import {
  deck,
  degreeMap,
  degreeSolfege,
  explain,
  grade,
  keys,
  lessonScope,
  lessons,
  majorKeys,
  minorKeys,
  names,
  resolutionPath,
  rhythmCounts,
  solfege,
  type Mode,
  type Question,
} from './curriculum';
import { score, type Part, type Sound } from './score';
import { Timeline, type TimelineHandle } from './Timeline';
import { Player, type DroneMode } from './player';
import { practiceStats, type AttemptOutcome } from './stats';
import SongStudio from './SongStudio';
import './practice.css';

const modes: Mode[] = ['tone', 'melody', 'rhythm', 'chord', 'phrase'];
const icons = [
  MusicalNoteIcon,
  ChartBarIcon,
  ViewColumnsIcon,
  Bars3BottomLeftIcon,
  QueueListIcon,
];
const idle = -2,
  loading = -3,
  failed = -4;
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const silent = '00000000';
const initialSession = { hits: 0, tries: 0, helped: 0, helpedHits: 0 };
type Panel = 'path' | 'settings' | 'guide';
type CadenceFreq = 'every' | 'set' | 'manual';
type KeyMode = 'fixed' | 'rotate';

interface PracticePrefs {
  cadence: CadenceFreq;
  keyMode: KeyMode;
  drone: DroneMode;
  autoNext: boolean;
  autoResolve: boolean;
}

const defaultPrefs: PracticePrefs = {
  cadence: 'set',
  keyMode: 'fixed',
  drone: 'off',
  autoNext: true,
  autoResolve: true,
};

interface SetRun {
  results: Array<boolean | null>;
  xp: number;
  responseTimes: number[];
  misses: string[];
}

function emptySetRun(): SetRun {
  return {
    results: [null, null, null, null, null, null],
    xp: 0,
    responseTimes: [],
    misses: [],
  };
}

const CHROMATIC_ACCIDENTALS = ['♭2', '♭3', null, '♯4', '♭6', '♭7'] as const;
const CHROMATIC_NATURALS = ['1', '2', '3', '4', '5', '6', '7'] as const;

export default function Practice() {
  const [language, setLanguage] = useLocalStorage('language', 'en');
  const [dark, setDark] = useLocalStorage('isdark', false);
  const { i18n } = useTranslation();
  const lang = language === 'zh' ? 1 : 0;
  const t = (en: string, zh: string) => (lang ? zh : en);
  const [sound, setSound] = useLocalStorage<Sound>('practice.sound.v1', {
    instrument: 'piano',
    style: 'block',
    pace: 1,
  });
  const [prefs, setPrefs] = useLocalStorage<PracticePrefs>(
    'practice.prefs.v1',
    defaultPrefs
  );
  const [songs, setSongs] = useState(true);
  const [index, setIndex] = useState(0);
  const [stats, setStats] = useState(initialSession);
  const [statsTick, setStatsTick] = useState(0);
  const [number, setNumber] = useState(1);
  const [focusPool, setFocusPool] = useState<string[] | undefined>(undefined);
  const [setRun, setSetRun] = useState<SetRun>(emptySetRun);
  const [lastOutcome, setLastOutcome] = useState<AttemptOutcome | null>(null);
  const [auditionToken, setAuditionToken] = useState<string | null>(null);

  const lesson = lessons[index];
  const mode = lesson.mode;
  const tone = mode === 'tone';
  const rhythm = mode === 'rhythm';
  const melody = mode === 'melody';
  const build = mode === 'phrase' && !!lesson.pads;
  const multi = rhythm || melody || build;
  const scope = lessonScope(lesson);

  const [started, setStarted] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [player] = useState(() => new Player());
  const [keyIndex, setKeyIndex] = useState(0);
  const timeline = useRef<TimelineHandle>(null);
  const targetOnsetRef = useRef<number>(0);
  const autoTimerRef = useRef<number | null>(null);

  const makeDeck = (
    l: (typeof lessons)[number],
    kIndex: number,
    focus?: string[]
  ) => {
    const keyList = l.minor ? minorKeys : majorKeys;
    const key = keyList[kIndex % keyList.length];
    const weakWeights = practiceStats.getWeakWeights(lessonScope(l), l.pool);
    return deck(l, seed(), key, { weakWeights, focusPool: focus });
  };

  const [generator, setGenerator] = useState(() => makeDeck(lesson, 0));
  const [q, setQ] = useState(() => generator.next());
  const [slot, setSlot] = useState(idle);
  const [part, setPart] = useState<Part>('full');
  const [synth, setSynth] = useState(false);
  const [heard, setHeard] = useState(false);
  const [follow, setFollow] = useState(false);
  const [help, setHelp] = useState(false);
  const [input, setInput] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [panel, setPanel] = useState<Panel>('path');
  const sheet = useRef<HTMLDialogElement>(null);

  const playing = slot >= -1 || slot === loading;
  const result = grade(lesson, q, input);
  const setPos = (number - 1) % 6;
  const complete = setPos === 5;
  const playable =
    !submitted && ((heard && !playing) || (part === 'full' && slot >= 0));
  const persisted = practiceStats.snapshot();
  // Read statsTick so React re-renders mastery bars and streak on updates.
  void statsTick;

  function clearAutoTimer() {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
  }

  function takeOver() {
    clearAutoTimer();
    if (!playing) return;
    stop();
    setHeard(true);
  }

  useEffect(() => {
    const pause = () => {
      if (document.hidden) {
        clearAutoTimer();
        timeline.current?.draw(-1);
        player.stop();
        player.stopDrone();
        setSlot(idle);
      }
    };
    document.addEventListener('visibilitychange', pause);
    return () => {
      clearAutoTimer();
      player.close();
      document.removeEventListener('visibilitychange', pause);
    };
  }, [player]);

  useEffect(() => {
    document.documentElement.lang = language;
    void i18n.changeLanguage(language);
  }, [language, i18n]);

  // Keep drone synchronized with active key, mode, and tab/screen state.
  useEffect(() => {
    if (songs || rhythm || prefs.drone === 'off') {
      player.stopDrone();
      return;
    }
    const rootMidi = keys[q.key];
    if (typeof rootMidi === 'number') {
      void player.setDrone(prefs.drone, rootMidi);
    }
  }, [songs, rhythm, prefs.drone, q.key, player]);

  function stop() {
    clearAutoTimer();
    timeline.current?.draw(-1);
    player.stop();
    setSlot(idle);
  }

  function open(p: Panel) {
    if (p === 'guide' && !submitted) setHelp(true);
    stop();
    setPanel(p);
    sheet.current?.showModal();
  }

  function reset(nextQ: Question) {
    stop();
    setQ(nextQ);
    setInput('');
    setHelp(false);
    setFollow(false);
    setSubmitted(false);
    setHeard(false);
    setSynth(false);
    setStarted(false);
    setLastOutcome(null);
    setAuditionToken(null);
    targetOnsetRef.current = 0;
  }

  function choose(
    i: number,
    signature = keyIndex,
    nextFocus: string[] | undefined = undefined,
    autoPlay = false
  ) {
    sheet.current?.close();
    const sameFocus =
      JSON.stringify(nextFocus ?? null) === JSON.stringify(focusPool ?? null);
    if (i === index && keyIndex === signature && sameFocus && !autoPlay) return;
    const clampedSig = signature % majorKeys.length;
    setKeyIndex(clampedSig);
    setFocusPool(nextFocus);
    const targetLesson = lessons[i];
    const nextGen = makeDeck(targetLesson, clampedSig, nextFocus);
    const firstQ = nextGen.next();
    setIndex(i);
    setNumber(1);
    setSetRun(emptySetRun());
    setGenerator(nextGen);
    reset(firstQ);
    if (autoPlay) {
      play('full', firstQ.answer, firstQ, false, targetLesson, 1);
    }
  }

  function performancePart(kind: Part, n: number, l = lesson): Part {
    if (l.mode === 'rhythm' || kind !== 'full') return kind;
    if (prefs.cadence === 'manual') return 'answer';
    if (prefs.cadence === 'set' && (n - 1) % 6 !== 0) return 'answer';
    return kind;
  }

  function play(
    kind: Part = 'full',
    answer = q.answer,
    question = q,
    compare = false,
    activeLesson = lesson,
    questionNumber = question === q ? number : number + 1
  ) {
    clearAutoTimer();
    const isFresh = question !== q;
    const needsKeyRefresh =
      kind === 'key' && !started && prefs.cadence !== 'every';
    if (!isFresh && !submitted && started && kind !== 'answer') {
      setHelp(true);
    } else if (!isFresh && !submitted && kind === 'key' && !needsKeyRefresh) {
      setHelp(true);
    }
    timeline.current?.draw(-1);
    setComparing(compare);
    setSlot(loading);
    setPart(kind);
    if (!compare) setAuditionToken(null);

    const effectivePart = performancePart(kind, questionNumber, activeLesson);
    const events = score(activeLesson, question, sound, effectivePart, answer);

    void player.play(
      events,
      sound.instrument,
      (s, fallback) => {
        if (s === failed) timeline.current?.draw(-1);
        setSlot(s);
        setSynth(fallback);
        if (s >= 0 && kind === 'full' && targetOnsetRef.current === 0) {
          targetOnsetRef.current = performance.now();
        }
        if (s >= -1 && kind === 'full') setStarted(true);
        if (s === idle && kind === 'full') setHeard(true);
      },
      elapsed => timeline.current?.draw(elapsed)
    );
  }

  function nextQuestion(overrideFocus?: string[] | null) {
    clearAutoTimer();
    const startingNewSet = complete;
    const nextFocus =
      overrideFocus === undefined ? focusPool : (overrideFocus ?? undefined);
    let nextKeyIdx = keyIndex;
    if (startingNewSet && prefs.keyMode === 'rotate' && !rhythm) {
      nextKeyIdx = (keyIndex + 1) % majorKeys.length;
    }

    if (
      startingNewSet &&
      (nextKeyIdx !== keyIndex || overrideFocus !== undefined)
    ) {
      const nextGen = makeDeck(lesson, nextKeyIdx, nextFocus);
      const nextQ = nextGen.next();
      setKeyIndex(nextKeyIdx);
      setFocusPool(nextFocus);
      setGenerator(nextGen);
      setSetRun(emptySetRun());
      setNumber(1);
      reset(nextQ);
      play('full', nextQ.answer, nextQ, false, lesson, 1);
      return;
    }

    const question = generator.next();
    const nextNum = startingNewSet ? 1 : number + 1;
    if (startingNewSet) setSetRun(emptySetRun());
    reset(question);
    setNumber(nextNum);
    play('full', question.answer, question, false, lesson, nextNum);
  }

  function check(value: string) {
    if (!playable) return;
    takeOver();
    setSubmitted(true);
    setInput(value);

    const { correct } = grade(lesson, q, value);
    const responseMs =
      targetOnsetRef.current > 0
        ? Math.round(performance.now() - targetOnsetRef.current)
        : 0;

    generator.mark(q.answer, correct, help);

    const outcome = practiceStats.recordAttempt({
      lessonId: lesson.id,
      scope,
      expected: q.answer,
      guessed: value,
      correct,
      assisted: help,
      responseMs,
    });
    if (complete) practiceStats.recordSetComplete(lesson.id);

    setLastOutcome(outcome);
    setStatsTick(n => n + 1);
    setSetRun(prev => {
      const nextResults = prev.results.slice();
      nextResults[setPos] = correct;
      return {
        results: nextResults,
        xp: prev.xp + outcome.xpDelta,
        responseTimes:
          correct && responseMs > 0
            ? [...prev.responseTimes, responseMs]
            : prev.responseTimes,
        misses: correct
          ? prev.misses
          : prev.misses.includes(q.answer)
            ? prev.misses
            : [...prev.misses, q.answer],
      };
    });
    setStats(s =>
      help
        ? {
            ...s,
            helped: s.helped + 1,
            helpedHits: s.helpedHits + Number(correct),
          }
        : { ...s, tries: s.tries + 1, hits: s.hits + Number(correct) }
    );

    if (tone && !correct && prefs.autoResolve) {
      play('compare', value, q, true);
    } else if (tone && correct && prefs.autoNext && !complete) {
      autoTimerRef.current = window.setTimeout(() => {
        autoTimerRef.current = null;
        nextQuestion();
      }, 650);
    }
  }

  function auditionDegree(token: string) {
    setAuditionToken(token);
    play('answer', token, q, true);
  }

  function cycleDrone() {
    const order: DroneMode[] = ['off', 'root', 'fifth'];
    const nextDrone = order[(order.indexOf(prefs.drone) + 1) % order.length];
    setPrefs({ ...prefs, drone: nextDrone });
  }

  const pattern = input || silent;
  const entered = build ? (input ? input.split(' ') : []) : [...input];
  const join = build ? ' ' : '';

  const label = (value: string) =>
    rhythm
      ? rhythmCounts(value)
      : tone
        ? value
        : melody
          ? [...value].join(' · ')
          : value.split(' ').join(' – ');

  const current = playing ? part : 'full';
  const playbackAnswer =
    playing && comparing
      ? (auditionToken ?? input)
      : part === 'compare'
        ? input
        : q.answer;
  const notes = score(
    lesson,
    q,
    sound,
    performancePart(current, number),
    playbackAnswer
  );

  const resolveSteps = tone ? resolutionPath(q.answer, !!lesson.minor) : [];
  const compareSequence =
    tone && input && input !== q.answer
      ? [input, ...resolveSteps.map(s => s.label)]
      : resolveSteps.map(s => s.label);

  const syllable = (() => {
    if (slot < 0 || !playing || rhythm || part === 'contrast') return '';
    if (tone) {
      if (part === 'resolve') {
        const tok = resolveSteps[slot]?.label;
        return tok ? `${tok} · ${degreeSolfege(tok)}` : '';
      }
      if (part === 'compare') {
        const tok = compareSequence[slot];
        return tok ? `${tok} · ${degreeSolfege(tok)}` : '';
      }
      if (follow || submitted) {
        const tok = playbackAnswer;
        return tok ? `${tok} · ${degreeSolfege(tok)}` : '';
      }
      return '';
    }
    if (!follow && !submitted) return '';
    if (melody) {
      const ch = playbackAnswer[slot];
      return ch ? `${ch} · ${solfege[+ch - 1]}` : '';
    }
    return playbackAnswer.split(' ')[slot] ?? '';
  })();

  const title = rhythm
    ? '4 / 4'
    : q.key + ' ' + (lesson.minor ? t('minor', '小调') : t('major', '大调'));
  const shortKey = rhythm ? '4/4' : q.key + (lesson.minor ? 'm' : '');
  const status =
    slot === failed
      ? t('Interrupted · tap play to retry', '播放中断 · 请重试')
      : slot === loading
        ? t('Preparing sound…', '准备声音…')
        : playing
          ? slot === -1
            ? rhythm
              ? t('Count in', '预备拍')
              : t('Key reference', '调性参考')
            : t('Listen', '听音')
          : submitted
            ? result.correct
              ? t('Correct', '正确')
              : t('Compare', '对比')
            : heard
              ? t('Your turn', '请作答')
              : t('Ready', '准备');

  const hint = rhythm
    ? t(
        'Low clicks keep time. Tap a square for each high sound. & is halfway between beats.',
        '低音标记节拍。点亮高音所在的格子，& 表示后半拍。'
      )
    : melody
      ? t(
          'Hum the line, then tap each degree. Only the order and pitches count.',
          '先哼唱，再按音级。只评音高顺序，不评节奏。'
        )
      : mode === 'phrase'
        ? t(
            'The first chord sets the key. Ignore it when choosing the pattern. Follow the bass.',
            '第一个和弦定调，不计入答案。跟随低音线。'
          )
        : lesson.minor
          ? t(
              'Hear ii° – V – i establish minor home, then listen for the target degree.',
              '听 ii° – V – i 确立小调调性，再辨认目标音级。'
            )
          : t(
              'Hear ii – V – I establish home, then listen for the target degree.',
              '听 ii – V – I 确立调性，再辨认目标音级。'
            );

  const count = rhythm
    ? 8
    : tone
      ? 1
      : melody
        ? q.answer.length
        : q.answer.split(' ').length;

  const navLabels = [
    t('Tone', '单音'),
    t('Melody', '旋律'),
    t('Rhythm', '节奏'),
    t('Chord', '和弦'),
    t('Phrase', '进行'),
  ];
  const level = lessons.slice(0, index + 1).filter(x => x.mode === mode).length;
  const nextSameModeIndex = lessons.findIndex(
    (l, i) => i > index && l.mode === mode
  );
  const weakInLesson = practiceStats.getWeakTargets(scope, lesson.pool, 4);
  const setHits = setRun.results.filter(v => v === true).length;
  const avgSetMs = setRun.responseTimes.length
    ? Math.round(
        setRun.responseTimes.reduce((a, b) => a + b, 0) /
          setRun.responseTimes.length
      )
    : 0;

  const isChromaticPiano = tone && lesson.id === 'tone-chromatic';
  const padColumns = rhythm
    ? 4
    : tone
      ? q.choices.length <= 5
        ? q.choices.length
        : q.choices.length === 7
          ? 7
          : 4
      : mode === 'phrase' && !build
        ? q.choices.length === 3
          ? 1
          : 2
        : q.choices.length > 4
          ? 4
          : q.choices.length;

  function renderTonePad(n: string) {
    const mastery = practiceStats.getMastery(scope, n);
    const meta = degreeMap[n];
    const isAuditioning = submitted && playing && auditionToken === n;
    const isTarget = submitted && n === q.answer;
    const isMiss = submitted && n === input && !result.correct;
    const cls = [
      meta?.accidental ? 'accidental' : '',
      isTarget ? 'correct' : isMiss ? 'miss' : '',
      isAuditioning ? 'audition' : '',
    ]
      .filter(Boolean)
      .join(' ');
    return (
      <button
        key={n}
        disabled={!playable && !submitted}
        className={cls}
        onClick={() => {
          if (submitted) {
            auditionDegree(n);
          } else {
            takeOver();
            check(n);
          }
        }}
      >
        <span>{n}</span>
        <small>{degreeSolfege(n)}</small>
        <i
          className="mastery-bar"
          aria-hidden="true"
          style={{ ['--m' as string]: `${mastery}%` }}
        />
      </button>
    );
  }

  return (
    <main className="studio" lang={language}>
      {songs ? (
        <SongStudio
          lang={lang}
          dark={dark}
          setDark={setDark}
          switchLanguage={() => setLanguage(lang ? 'en' : 'zh')}
          drills={() => {
            setSongs(false);
            choose(0, keyIndex);
          }}
          settings={() => open('settings')}
          sound={sound}
          setSound={setSound}
          keyIndex={keyIndex}
          setKeyIndex={n => choose(index, n)}
        />
      ) : (
        <div className="instrument">
          <header>
            <strong>
              <svg
                width="27"
                height="28"
                viewBox="0 0 27 28"
                aria-hidden="true"
              >
                <path
                  d="M3 11v6M10 4v20M17 8v12M24 12v4"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
              <button
                className="song-return"
                onClick={() => {
                  stop();
                  player.stopDrone();
                  setSongs(true);
                }}
              >
                {t('Songs', '乐句')}
              </button>
            </strong>
            <Link className="midi-link" to="/chord-trainer">
              MIDI
            </Link>
            <button
              aria-label={t('How to practice', '练习说明')}
              onClick={() => open('guide')}
            >
              <QuestionMarkCircleIcon />
            </button>
            <button
              aria-label={t('Settings and classic trainers', '设置与经典练习')}
              onClick={() => open('settings')}
            >
              <AdjustmentsHorizontalIcon />
            </button>
          </header>
          <nav aria-label={t('Exercise', '练习')}>
            {modes.map((m, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={m}
                  aria-pressed={m === mode}
                  onClick={() =>
                    m === mode
                      ? open('path')
                      : choose(lessons.findIndex(l => l.mode === m))
                  }
                >
                  <Icon />
                  {navLabels[i]}
                </button>
              );
            })}
          </nav>
          <div className="line">
            <button className="level" onClick={() => open('path')}>
              <b>{level}</b>
              {lesson.title[lang]}
              {focusPool ? (
                <em className="focus-tag">{t('Weak', '弱项')}</em>
              ) : null}
              <ChevronDownIcon />
            </button>
            <div className="line-meta">
              {!rhythm && (
                <button
                  className="chip key-chip"
                  onClick={() => open('settings')}
                  aria-label={title}
                >
                  {shortKey}
                  {prefs.keyMode === 'rotate' ? ' ↻' : ''}
                </button>
              )}
              {persisted.currentStreak >= 2 && (
                <span className="streak-pill" aria-label="Streak">
                  🔥 {persisted.currentStreak}
                </span>
              )}
              <div className="set-dots" aria-label={`${setPos + 1} / 6`}>
                {setRun.results.map((r, i) => (
                  <span
                    key={i}
                    className={
                      r === true
                        ? 'hit'
                        : r === false
                          ? 'miss'
                          : i === setPos
                            ? 'now'
                            : ''
                    }
                  />
                ))}
              </div>
            </div>
          </div>
          <section className="resonance">
            <div
              role="status"
              className={
                slot === failed ? 'eyebrow' : 'eyebrow visually-hidden'
              }
            >
              {status}
              {synth ? t(' · Synth', ' · 合成音') : ''}
              {help ? t(' · Assisted', ' · 辅助') : ''}
            </div>
            <h1 className="visually-hidden">{title}</h1>
            {synth && (
              <span className="fallback-sound">{t('Synth', '合成音')}</span>
            )}
            <Timeline
              ref={timeline}
              events={notes}
              revealed={submitted || follow}
            />
            <div className="prompt" aria-live={playing ? 'off' : 'polite'}>
              {syllable ? (
                <b className="syllable">{syllable}</b>
              ) : submitted ? (
                <div className="feedback-stack">
                  <div className="feedback-main">
                    {tone ? (
                      <>
                        <b>
                          {q.answer} · {degreeSolfege(q.answer)}
                        </b>
                        {result.correct ? (
                          <span className="xp-badge">
                            ✓ +{lastOutcome?.xpDelta ?? 0}
                            {lastOutcome?.fastEar ? ' ⚡' : ''}
                          </span>
                        ) : (
                          <>
                            <span className="miss-sep">≠</span>
                            <span className="yours-val">
                              {input} · {degreeSolfege(input)}
                            </span>
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        {t('Heard', '原句')} <b>{label(q.answer)}</b>
                        <br />
                        {result.correct ? (
                          <span aria-hidden="true">✓</span>
                        ) : (
                          <>
                            {t('Yours', '作答')} <b>{label(input)}</b>
                          </>
                        )}
                      </>
                    )}
                  </div>
                  {tone && !result.correct && (
                    <div className="feedback-sub">
                      <span className="resolve-trail">
                        {resolveSteps.map(s => s.label).join(' → ')}
                      </span>
                      {lastOutcome?.topConfusion &&
                        lastOutcome.topConfusion.count >= 2 && (
                          <span className="confusion-pill">
                            {q.answer} ↔ {lastOutcome.topConfusion.guessed} ×
                            {lastOutcome.topConfusion.count}
                          </span>
                        )}
                    </div>
                  )}
                  {complete && (
                    <div className="set-summary">
                      <span>
                        {setHits}/6 · +{setRun.xp} XP
                        {avgSetMs > 0
                          ? ` · ${(avgSetMs / 1000).toFixed(1)}s`
                          : ''}
                      </span>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </section>
          <div className="console-area">
            <div className="actions">
              {submitted && tone ? (
                <>
                  <button
                    className={
                      playing && part === 'answer' && !comparing
                        ? 'active-chip'
                        : ''
                    }
                    onClick={() => play('answer', q.answer, q, false)}
                  >
                    {t('Target', '原音')}
                  </button>
                  {!result.correct && (
                    <button
                      className={
                        playing && part === 'answer' && auditionToken === input
                          ? 'active-chip'
                          : ''
                      }
                      onClick={() => auditionDegree(input)}
                    >
                      {t('Yours', '你的')}
                    </button>
                  )}
                  <button
                    className={
                      playing && part === 'resolve' ? 'active-chip' : ''
                    }
                    onClick={() => play('resolve', q.answer, q, false)}
                  >
                    {resolveSteps.length > 1
                      ? `${q.answer}→1`
                      : t('Resolve', '解决')}
                  </button>
                  <button
                    className={prefs.drone !== 'off' ? 'drone-on' : ''}
                    onClick={cycleDrone}
                    aria-pressed={prefs.drone !== 'off'}
                  >
                    {prefs.drone === 'off'
                      ? t('Drone', '持续音')
                      : prefs.drone === 'root'
                        ? '1'
                        : '1+5'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    className="primary"
                    onClick={() => (playing ? stop() : play())}
                  >
                    {playing ? (
                      <StopIcon />
                    ) : heard ? (
                      <ArrowPathIcon />
                    ) : (
                      <PlayIcon />
                    )}
                    {playing
                      ? t('Stop', '停止')
                      : heard
                        ? t('Replay', '重听')
                        : t('Play', '播放')}
                  </button>
                  {submitted ? (
                    <button onClick={() => open('guide')}>
                      {t('Listen closer', '听辨解析')}
                    </button>
                  ) : (
                    <>
                      <button disabled={playing} onClick={() => play('key')}>
                        {rhythm
                          ? t('Count in', '预备拍')
                          : lesson.minor
                            ? 'ii°–V–i'
                            : 'ii–V–I'}
                      </button>
                      {tone && (
                        <button
                          className={
                            prefs.drone !== 'off'
                              ? 'drone-btn drone-on'
                              : 'drone-btn'
                          }
                          onClick={cycleDrone}
                          aria-pressed={prefs.drone !== 'off'}
                        >
                          {prefs.drone === 'off'
                            ? t('Drone', '持续音')
                            : prefs.drone === 'root'
                              ? '1'
                              : '1+5'}
                        </button>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
            {(build || melody) && (
              <div className="sequence" aria-live="polite">
                {Array.from({ length: count }, (_, i) => (
                  <b
                    key={i}
                    className={
                      submitted && result.differences.includes(i) ? 'miss' : ''
                    }
                  >
                    {entered[i] || '–'}
                  </b>
                ))}
              </div>
            )}
            {isChromaticPiano ? (
              <div className="chromatic-pads">
                <div className="pads tone chromatic-top">
                  {CHROMATIC_ACCIDENTALS.map((tok, i) =>
                    tok ? (
                      renderTonePad(tok)
                    ) : (
                      <span
                        key={'gap-' + i}
                        className="pad-gap"
                        aria-hidden="true"
                      />
                    )
                  )}
                </div>
                <div className="pads tone chromatic-bottom">
                  {CHROMATIC_NATURALS.map(tok => renderTonePad(tok))}
                </div>
              </div>
            ) : (
              <div
                className={
                  'pads ' +
                  mode +
                  (tone && q.choices.length === 7 ? ' seven' : '')
                }
                style={{
                  gridTemplateColumns: 'repeat(' + padColumns + ',1fr)',
                }}
              >
                {rhythm
                  ? Array.from({ length: 8 }, (_, i) => (
                      <button
                        key={i}
                        aria-label={
                          t('Beat ', '拍 ') +
                          (Math.floor(i / 2) + 1) +
                          (i % 2 ? t(' and', ' 后半拍') : '')
                        }
                        disabled={!playable}
                        aria-pressed={pattern[i] === '1'}
                        className={
                          submitted && result.differences.includes(i)
                            ? 'miss'
                            : ''
                        }
                        onClick={() =>
                          setInput(
                            pattern.slice(0, i) +
                              (pattern[i] === '1' ? '0' : '1') +
                              pattern.slice(i + 1)
                          )
                        }
                      >
                        {i % 2 ? '&' : i / 2 + 1}
                        <small>{pattern[i] === '1' ? '●' : '○'}</small>
                      </button>
                    ))
                  : tone
                    ? q.choices.map(n => renderTonePad(n))
                    : q.choices.map(n => (
                        <button
                          key={n}
                          disabled={
                            !playable ||
                            ((melody || build) && entered.length >= count)
                          }
                          className={
                            !multi && submitted
                              ? n === q.answer
                                ? 'correct'
                                : n === input
                                  ? 'miss'
                                  : ''
                              : ''
                          }
                          onClick={() => {
                            takeOver();
                            if (melody || build)
                              setInput([...entered, n].join(join));
                            else check(n);
                          }}
                        >
                          {label(n)}
                          {melody && <small>{solfege[+n - 1]}</small>}
                          {lesson.bass && mode === 'chord' && (
                            <small>
                              {n === 'I'
                                ? t('Root', '根音')
                                : n === 'I⁶'
                                  ? t('Third', '三音')
                                  : t('Fifth', '五音')}
                            </small>
                          )}
                        </button>
                      ))}
              </div>
            )}
            <div className={submitted || multi ? 'bottom' : 'bottom empty'}>
              {submitted ? (
                <>
                  {complete && focusPool && (
                    <button onClick={() => nextQuestion(null)}>
                      {t('Full scale', '全部音级')}
                    </button>
                  )}
                  {complete &&
                    tone &&
                    !focusPool &&
                    weakInLesson.length >= 2 && (
                      <button onClick={() => nextQuestion(weakInLesson)}>
                        {t('Drill weak', '专攻弱项')}
                      </button>
                    )}
                  {complete &&
                    (tone
                      ? nextSameModeIndex !== -1 && setHits >= 4
                      : index < lessons.length - 1) && (
                      <button
                        onClick={() =>
                          choose(
                            tone ? nextSameModeIndex : index + 1,
                            keyIndex,
                            undefined,
                            true
                          )
                        }
                      >
                        {t('Next level', '下一级')}
                      </button>
                    )}
                  <button className="primary" onClick={() => nextQuestion()}>
                    {complete
                      ? prefs.keyMode === 'rotate' && !rhythm
                        ? t('Next key', '换调继续')
                        : t('Next set', '下一组')
                      : t('Next', '下一题')}
                    <ArrowRightIcon />
                  </button>
                </>
              ) : multi ? (
                <>
                  <button
                    disabled={!playable || !input}
                    onClick={() =>
                      setInput(rhythm ? '' : entered.slice(0, -1).join(join))
                    }
                  >
                    {rhythm ? t('Clear', '清空') : t('Undo', '撤销')}
                  </button>
                  <button
                    className="primary"
                    disabled={
                      !playable ||
                      (melody || build
                        ? entered.length !== count
                        : !pattern.includes('1'))
                    }
                    onClick={() => check(input)}
                  >
                    {t('Check', '核对')}
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
      <dialog
        ref={sheet}
        aria-labelledby="sheet-heading"
        onClose={() => {
          if (panel === 'guide' && submitted) stop();
        }}
      >
        <header>
          <h2 id="sheet-heading">
            {panel === 'path'
              ? t('Practice path', '练习路线')
              : panel === 'guide'
                ? lesson.title[lang]
                : t('Settings', '设置')}
          </h2>
          <button
            aria-label={t('Close', '关闭')}
            onClick={() => sheet.current?.close()}
          >
            <XMarkIcon />
          </button>
        </header>
        {panel === 'path' ? (
          <>
            {lessons.map((l, i) => {
              const lStat = practiceStats.getLessonStat(l.id);
              const acc =
                lStat.tries > 0
                  ? Math.round((lStat.hits / lStat.tries) * 100)
                  : null;
              return (
                <button
                  key={l.id}
                  className="lesson"
                  aria-pressed={i === index}
                  onClick={() => choose(i)}
                >
                  <small>
                    {String(i + 1).padStart(2, '0')} · {names[l.mode][lang]}
                    {acc !== null ? ` · ${acc}%` : ''}
                  </small>
                  {l.title[lang]}
                </button>
              );
            })}
          </>
        ) : panel === 'settings' ? (
          <>
            <footer>
              {persisted.totalXp} XP <span>·</span> {t('Best', '最高连击')}{' '}
              {persisted.bestStreak} <span>·</span> {t('Session', '本次')}{' '}
              {stats.hits}/{stats.tries}
            </footer>
            <label>
              {t('Key', '调性')}
              <select
                value={keyIndex}
                onChange={e => choose(index, Number(e.target.value))}
              >
                {majorKeys.map((k, i) => (
                  <option value={i} key={k}>
                    {k}
                    {t(' major', ' 大调')} / {minorKeys[i]}
                    {t(' minor', ' 小调')}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Key rotation', '调性切换')}
              <select
                value={prefs.keyMode}
                onChange={e =>
                  setPrefs({
                    ...prefs,
                    keyMode: e.target.value as KeyMode,
                  })
                }
              >
                <option value="fixed">{t('Fixed key', '固定调性')}</option>
                <option value="rotate">
                  {t('New key every 6', '每组自动换调')}
                </option>
              </select>
            </label>
            <label>
              {t('Cadence (ii–V–I)', '定调进行 (ii–V–I)')}
              <select
                value={prefs.cadence}
                onChange={e =>
                  setPrefs({
                    ...prefs,
                    cadence: e.target.value as CadenceFreq,
                  })
                }
              >
                <option value="set">
                  {t('Start of each set', '每组开头')}
                </option>
                <option value="every">{t('Every question', '每题播放')}</option>
                <option value="manual">
                  {t('On demand only', '仅手动点击')}
                </option>
              </select>
            </label>
            <label>
              {t('Tonic drone', '主音持续音')}
              <select
                value={prefs.drone}
                onChange={e =>
                  setPrefs({
                    ...prefs,
                    drone: e.target.value as DroneMode,
                  })
                }
              >
                <option value="off">{t('Off', '关闭')}</option>
                <option value="root">{t('Tonic (1)', '单主音 (1)')}</option>
                <option value="fifth">
                  {t('Open fifth (1+5)', '五度 (1+5)')}
                </option>
              </select>
            </label>
            <label>
              {t('Auto-next on hit', '答对自动下一题')}
              <input
                type="checkbox"
                checked={prefs.autoNext}
                onChange={e =>
                  setPrefs({ ...prefs, autoNext: e.target.checked })
                }
              />
            </label>
            <label>
              {t('Auto-resolve on miss', '答错自动播放解决')}
              <input
                type="checkbox"
                checked={prefs.autoResolve}
                onChange={e =>
                  setPrefs({ ...prefs, autoResolve: e.target.checked })
                }
              />
            </label>
            <label>
              {t('Instrument', '乐器')}
              <select
                value={sound.instrument}
                onChange={e => {
                  const instrument = e.target.value as Sound['instrument'];
                  setSound({
                    ...sound,
                    instrument,
                    style:
                      instrument === 'piano' &&
                      ['brush', 'sweep'].includes(sound.style)
                        ? 'block'
                        : instrument === 'guitar-acoustic' &&
                            sound.instrument !== 'guitar-acoustic'
                          ? 'sweep'
                          : sound.style,
                  });
                }}
              >
                <option value="piano">{t('Piano', '钢琴')}</option>
                <option value="guitar-acoustic">
                  {t('Acoustic guitar', '原声吉他')}
                </option>
              </select>
            </label>
            <label>
              {t('Chord style', '和弦奏法')}
              <select
                value={sound.style}
                onChange={e =>
                  setSound({
                    ...sound,
                    style: e.target.value as Sound['style'],
                  })
                }
              >
                <option value="block">{t('Block', '柱式')}</option>
                <option value="broken">{t('Broken', '分解')}</option>
                {sound.instrument !== 'piano' && (
                  <>
                    <option value="brush">{t('Slow strum', '慢扫弦')}</option>
                    <option value="sweep">{t('Fast strum', '快扫弦')}</option>
                  </>
                )}
              </select>
            </label>
            <label>
              {t('Tempo', '速度')}
              <select
                value={sound.pace}
                onChange={e =>
                  setSound({ ...sound, pace: Number(e.target.value) })
                }
              >
                <option value="1.25">{t('Slow', '慢速')}</option>
                <option value="1">{t('Steady', '中速')}</option>
                <option value="0.85">{t('Brisk', '快速')}</option>
              </select>
            </label>
            <button onClick={() => setLanguage(lang ? 'en' : 'zh')}>
              {lang ? 'English' : '中文'}
            </button>
            <button onClick={() => setDark(!dark)}>
              {dark ? t('Light theme', '浅色') : t('Dark theme', '深色')}
            </button>
            <button
              onClick={() => {
                practiceStats.reset();
                setStats(initialSession);
                setStatsTick(n => n + 1);
              }}
            >
              {t('Reset progress', '重置进度')}
            </button>
            <h3>{t('Classic practice', '经典练习')}</h3>
            <Link to="/chord-trainer">
              {t('MIDI · Free & diatonic', 'MIDI · 自由与调内和弦')}
            </Link>
            <Link to="/ear-trainer/degree-trainer">
              {t('Scale degrees · Sing & play', '音级 · 听唱与弹奏')}
            </Link>
            <Link to="/ear-trainer/chord-color-trainer">
              {t('Chord colors · MIDI', '和弦色彩 · MIDI')}
            </Link>
            <a href="/keys/credits.txt">{t('Sample credits', '采样来源')}</a>
          </>
        ) : (
          <>
            <p>{lesson.prompt[lang]}</p>
            <p>{hint}</p>
            {submitted ? (
              <>
                <h3>{label(q.answer)}</h3>
                <p>{explain(lesson, q.answer, lang)}</p>
                {rhythm && (
                  <p>
                    {t(
                      'Marked differences are missing or extra hits. Timing is not scored.',
                      '标出的差异为漏拍或多拍，不评点击时机。'
                    )}
                  </p>
                )}
                {melody && result.differences.length > 0 && (
                  <p>
                    {t('First change at note ', '首个不同音的位置 ')}
                    {result.differences[0] + 1}
                  </p>
                )}
                <div className="actions">
                  <button
                    aria-pressed={playing && part === 'answer' && !comparing}
                    onClick={() => play('answer')}
                  >
                    {t('Target', '原句')}
                  </button>
                  <button
                    aria-pressed={playing && part === 'answer' && comparing}
                    onClick={() => play('answer', input, q, true)}
                  >
                    {t('Your answer', '你的答案')}
                  </button>
                </div>
                {mode === 'phrase' && (
                  <>
                    <p>
                      {t(
                        'The same G major is V in C and IV in D. Listen for how its pull changes.',
                        '同一个 G 大三和弦在 C 调是 V，在 D 调是 IV。听它的倾向如何变化。'
                      )}
                    </p>
                    <button onClick={() => play('contrast')}>
                      C – G – C / D – G – D
                    </button>
                  </>
                )}
                <button disabled={!playing} onClick={stop}>
                  {t('Stop', '停止')}
                </button>
              </>
            ) : (
              <>
                <button
                  className="follow"
                  onClick={() => {
                    sheet.current?.close();
                    setFollow(true);
                    setHelp(true);
                    play();
                  }}
                >
                  {rhythm
                    ? t('Clap along · assisted', '跟拍 · 辅助')
                    : melody || mode === 'tone'
                      ? t('Sing along · assisted', '跟唱 · 辅助')
                      : t('Follow chords · assisted', '跟弹 · 辅助')}
                </button>
                <button
                  onClick={() => {
                    sheet.current?.close();
                    play('key');
                  }}
                >
                  {rhythm
                    ? t('Count in', '预备拍')
                    : lesson.minor
                      ? 'ii°–V–i'
                      : 'ii–V–I'}
                </button>
              </>
            )}
          </>
        )}
      </dialog>
    </main>
  );
}
