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
  explain,
  grade,
  lessons,
  majorKeys,
  minorKeys,
  names,
  rhythmCounts,
  solfege,
  type Mode,
  type Question,
} from './curriculum';
import { score, type Part, type Sound } from './score';
import { Timeline, type TimelineHandle } from './Timeline';
import { Player } from './player';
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
const initial = { hits: 0, tries: 0, helped: 0, helpedHits: 0 };
type Panel = 'path' | 'settings' | 'guide';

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
  const [songs, setSongs] = useState(true);
  const [index, setIndex] = useState(0);
  const [stats, setStats] = useState(initial);
  const [number, setNumber] = useState(1);
  const lesson = lessons[index];
  const mode = lesson.mode;
  const rhythm = mode === 'rhythm';
  const melody = mode === 'melody';
  const build = mode === 'phrase' && !!lesson.pads;
  const multi = rhythm || melody || build;
  const [started, setStarted] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [player] = useState(() => new Player());
  const [keyIndex, setKeyIndex] = useState(0);
  const [once, setOnce] = useState(false);
  const timeline = useRef<TimelineHandle>(null);
  const [generator, setGenerator] = useState(() => deck(lesson, seed()));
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
  const complete = number % 6 === 0;
  const playable =
    !submitted && ((heard && !playing) || (part === 'full' && slot >= 0));
  function takeOver() {
    if (!playing) return;
    stop();
    setHeard(true);
  }
  useEffect(() => {
    const pause = () => {
      if (document.hidden) {
        timeline.current?.draw(-1);
        player.stop();
        setSlot(idle);
      }
    };
    document.addEventListener('visibilitychange', pause);
    return () => {
      player.close();
      document.removeEventListener('visibilitychange', pause);
    };
  }, [player]);
  useEffect(() => {
    document.documentElement.lang = language;
    void i18n.changeLanguage(language);
  }, [language, i18n]);
  function stop() {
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
  function reset(next: Question) {
    stop();
    setQ(next);
    setInput('');
    setHelp(false);
    setFollow(false);
    setSubmitted(false);
    setHeard(false);
    setSynth(false);
    setStarted(false);
  }
  function choose(i: number, signature = keyIndex) {
    sheet.current?.close();
    if (i === index && keyIndex === signature) return;
    setKeyIndex(signature);
    const options = lessons[i].minor ? minorKeys : majorKeys;
    const next = deck(lessons[i], seed(), options[signature]);
    setIndex(i);
    setNumber(1);
    setGenerator(next);
    reset(next.next());
  }
  function performancePart(kind: Part, n: number): Part {
    return once && n > 1 && !rhythm && kind === 'full' ? 'answer' : kind;
  }
  function play(
    kind: Part = 'full',
    answer = q.answer,
    question = q,
    compare = false
  ) {
    if (question === q && !submitted && (started || kind === 'key'))
      setHelp(true);
    timeline.current?.draw(-1);
    setComparing(compare);
    setSlot(loading);
    setPart(kind);
    void player.play(
      score(
        lesson,
        question,
        sound,
        performancePart(kind, question === q ? number : number + 1),
        answer
      ),
      sound.instrument,
      (s, fallback) => {
        if (s === failed) timeline.current?.draw(-1);
        setSlot(s);
        setSynth(fallback);
        if (s >= -1 && kind === 'full') setStarted(true);
        if (s === idle && kind === 'full') setHeard(true);
      },
      elapsed => timeline.current?.draw(elapsed)
    );
  }
  function next() {
    const question = generator.next();
    reset(question);
    setNumber(number + 1);
    play('full', question.answer, question);
  }
  function check(value: string) {
    if (!playable) return;
    takeOver();
    setSubmitted(true);
    setInput(value);
    const { correct } = grade(lesson, q, value);
    generator.mark(q.answer, correct, help);
    setStats(s =>
      help
        ? {
            ...s,
            helped: s.helped + 1,
            helpedHits: s.helpedHits + Number(correct),
          }
        : { ...s, tries: s.tries + 1, hits: s.hits + Number(correct) }
    );
  }
  const pattern = input || silent;
  const entered = build ? (input ? input.split(' ') : []) : [...input];
  const join = build ? ' ' : '';

  const label = (value: string) =>
    rhythm
      ? rhythmCounts(value)
      : melody
        ? [...value].join(' · ')
        : value.split(' ').join(' – ');
  const current = playing ? part : 'full';
  const notes = score(
    lesson,
    q,
    sound,
    performancePart(current, number),
    playing && comparing ? input : q.answer
  );
  const shownAnswer = playing && comparing ? input : q.answer;
  const syllable =
    slot >= 0 &&
    playing &&
    (follow || submitted) &&
    !rhythm &&
    part !== 'contrast'
      ? melody || mode === 'tone'
        ? shownAnswer[slot] + ' · ' + solfege[+shownAnswer[slot] - 1]
        : shownAnswer.split(' ')[slot]
      : '';
  const title = rhythm
    ? '4 / 4'
    : q.key + ' ' + (lesson.minor ? t('minor', '小调') : t('major', '大调'));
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
  const hint =
    once && number > 1 && !rhythm
      ? t(
          'The key stays fixed. Sing the tonic first, then listen to the entire question. Tap Hear key to check your reference.',
          '调性保持固定。先唱主音，再听完整题目。可点“听调性”确认。'
        )
      : rhythm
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
            : t(
                'Hear I – V – I establish home. Sing the tonic through the gap, then listen for the target.',
                '听 I – V – I 确立调性。间隙时唱出主音，再听题目。'
              );
  const count = rhythm
    ? 8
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
              <ChevronDownIcon />
            </button>
            <span>{((number - 1) % 6) + 1} / 6</span>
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
            <p className="prompt" aria-live={playing ? 'off' : 'polite'}>
              {syllable ? (
                <b className="syllable">{syllable}</b>
              ) : submitted ? (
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
              ) : null}
            </p>
          </section>
          <div className="console-area">
            <div className="actions">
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
                <button disabled={playing} onClick={() => play('key')}>
                  {rhythm ? t('Count in', '预备拍') : t('Hear key', '听调性')}
                </button>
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
            <div
              className={'pads ' + mode}
              style={{
                gridTemplateColumns:
                  'repeat(' +
                  (rhythm
                    ? 4
                    : mode === 'phrase' && !build
                      ? q.choices.length === 3
                        ? 1
                        : 2
                      : q.choices.length > 4
                        ? 4
                        : q.choices.length) +
                  ',1fr)',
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
                      {(mode === 'tone' || melody) && (
                        <small>{solfege[+n - 1]}</small>
                      )}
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
            <div className={submitted || multi ? 'bottom' : 'bottom empty'}>
              {submitted ? (
                <>
                  {complete && index < lessons.length - 1 && (
                    <button onClick={() => choose(index + 1)}>
                      {t('Next lesson', '下一课')}
                    </button>
                  )}
                  <button className="primary" onClick={next}>
                    {complete
                      ? t('Keep practicing', '继续练习')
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
            {lessons.map((l, i) => (
              <button
                key={i}
                className="lesson"
                aria-pressed={i === index}
                onClick={() => choose(i)}
              >
                <small>
                  {String(i + 1).padStart(2, '0')} · {names[l.mode][lang]}
                </small>
                {l.title[lang]}
              </button>
            ))}
          </>
        ) : panel === 'settings' ? (
          <>
            <footer>
              {t('First listen', '首次听辨')} {stats.hits}/{stats.tries}{' '}
              <span>·</span> {t('Assisted', '辅助')} {stats.helpedHits}/
              {stats.helped}
            </footer>
            <label>
              {t('Fixed key', '固定调性')}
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
              {t('Key reference', '定调提示')}
              <select
                value={once ? 'once' : 'always'}
                onChange={e => setOnce(e.target.value === 'once')}
              >
                <option value="always">
                  {t('Every question', '每题播放')}
                </option>
                <option value="once">
                  {t('First question only', '仅第一题')}
                </option>
              </select>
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
            <p>
              {t(
                'The line follows playback. After checking, higher marks show higher notes. The key stays fixed until you change it in Settings.',
                '竖线跟随演奏。核对后，音越高，位置越高。调性可在设置里手动更换。'
              )}
            </p>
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
                <p>
                  {t(
                    'Try six questions. Hints and replays count separately. Scores last for this visit. Tap the lesson name to change level.',
                    '每组六题。重听和提示单独计分。本次练习期间保留分数。点击课名可切换级别。'
                  )}
                </p>
                {rhythm ? (
                  <p>
                    {t(
                      'Clap along, then fill the grid from left to right across both rows. Only the pattern is checked.',
                      '先跟着拍手，再从左到右逐行输入。只核对节奏型。'
                    )}
                  </p>
                ) : (
                  <p>
                    {t(
                      'Listen for relationships, not octave or instrument. A ⁶ means third in the bass, ⁶₄ means fifth.',
                      '听音之间的关系，不必分辨八度或乐器。⁶ 表示三音在低音，⁶₄ 表示五音在低音。'
                    )}
                  </p>
                )}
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
                    : t('Hear key · assisted', '听调性 · 辅助')}
                </button>
              </>
            )}
          </>
        )}
      </dialog>
    </main>
  );
}
