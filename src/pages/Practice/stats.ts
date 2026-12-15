const STORAGE_KEY = 'practice.stats.v2';

export interface TargetStat {
  tries: number;
  hits: number;
  assisted: number;
  recent: number; // 8-bit sliding bitmask of last 8 unassisted results
  recentCount: number; // 0..8
  emaMs: number; // exponential moving average response time in ms
  lastMissedAt: number;
  mastery: number; // 0..100 materialized score
}

export interface LessonStat {
  tries: number;
  hits: number;
  streak: number;
  bestStreak: number;
  xp: number;
  setsCompleted: number;
  lastPlayedAt: number;
}

export interface ConfusionEntry {
  guessed: string;
  count: number;
}

export interface PracticeStatsStore {
  version: 2;
  totalXp: number;
  currentStreak: number;
  bestStreak: number;
  dailyStreak: number;
  lastActiveDay: string;
  byLesson: Record<string, LessonStat>;
  byTarget: Record<string, TargetStat>;
  confusion: Record<string, Record<string, number>>;
  topConfusion: Record<string, ConfusionEntry>;
  weakRank: Record<string, string[]>;
}

export interface AttemptInput {
  lessonId: string;
  scope: string;
  expected: string;
  guessed: string;
  correct: boolean;
  assisted: boolean;
  responseMs?: number;
  now?: number;
}

export interface AttemptOutcome {
  xpDelta: number;
  fastEar: boolean;
  streak: number;
  mastery: number;
  topConfusion: ConfusionEntry | null;
}

function emptyStore(): PracticeStatsStore {
  return {
    version: 2,
    totalXp: 0,
    currentStreak: 0,
    bestStreak: 0,
    dailyStreak: 0,
    lastActiveDay: '',
    byLesson: {},
    byTarget: {},
    confusion: {},
    topConfusion: {},
    weakRank: {},
  };
}

function popcount8(mask: number): number {
  let x = mask & 0xff;
  let c = 0;
  while (x) {
    x &= x - 1;
    c++;
  }
  return c;
}

function computeMastery(stat: TargetStat): number {
  if (stat.tries <= 0) return 0;
  const lifetime = stat.hits / stat.tries;
  const recentAcc =
    stat.recentCount > 0 ? popcount8(stat.recent) / stat.recentCount : lifetime;
  const blend = 0.7 * recentAcc + 0.3 * lifetime;
  const confidence = Math.min(1, stat.tries / 4);
  return Math.round(blend * confidence * 100);
}

function dayStamp(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function prevDayStamp(ms: number): string {
  return dayStamp(ms - 86_400_000);
}

function targetKey(scope: string, token: string): string {
  return `${scope}:${token}`;
}

export class StatsIndex {
  private store: PracticeStatsStore;
  private persistable: boolean;

  constructor(initial?: PracticeStatsStore, persistable = true) {
    this.persistable = persistable;
    this.store = initial ?? this.load();
  }

  private load(): PracticeStatsStore {
    if (!this.persistable || typeof localStorage === 'undefined') {
      return emptyStore();
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyStore();
      const parsed = JSON.parse(raw) as Partial<PracticeStatsStore>;
      if (parsed.version !== 2) return emptyStore();
      return {
        ...emptyStore(),
        ...parsed,
        byLesson: parsed.byLesson ?? {},
        byTarget: parsed.byTarget ?? {},
        confusion: parsed.confusion ?? {},
        topConfusion: parsed.topConfusion ?? {},
        weakRank: parsed.weakRank ?? {},
      };
    } catch {
      return emptyStore();
    }
  }

  private save(): void {
    if (!this.persistable || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.store));
    } catch {
      // Ignore storage quota errors in restricted/private contexts.
    }
  }

  snapshot(): PracticeStatsStore {
    return this.store;
  }

  reset(): void {
    this.store = emptyStore();
    this.save();
  }

  getLessonStat(lessonId: string): LessonStat {
    return (
      this.store.byLesson[lessonId] ?? {
        tries: 0,
        hits: 0,
        streak: 0,
        bestStreak: 0,
        xp: 0,
        setsCompleted: 0,
        lastPlayedAt: 0,
      }
    );
  }

  getTargetStat(scope: string, token: string): TargetStat | null {
    return this.store.byTarget[targetKey(scope, token)] ?? null;
  }

  getMastery(scope: string, token: string): number {
    return this.store.byTarget[targetKey(scope, token)]?.mastery ?? 0;
  }

  getTopConfusion(scope: string, expected: string): ConfusionEntry | null {
    return this.store.topConfusion[targetKey(scope, expected)] ?? null;
  }

  getWeakTargets(scope: string, pool: string[], limit = 3): string[] {
    const ranked = this.store.weakRank[scope];
    if (!ranked?.length) return [];
    const allowed = new Set(pool);
    const out: string[] = [];
    for (const token of ranked) {
      if (!allowed.has(token)) continue;
      const stat = this.store.byTarget[targetKey(scope, token)];
      if (!stat) continue;
      if (stat.mastery < 85 || stat.hits < stat.tries) {
        out.push(token);
        if (out.length >= limit) break;
      }
    }
    return out;
  }

  getWeakWeights(scope: string, pool: string[]): Record<string, number> {
    const weights: Record<string, number> = {};
    for (const token of pool) {
      const stat = this.store.byTarget[targetKey(scope, token)];
      if (!stat || stat.tries === 0) continue;
      const deficit = Math.max(0, 100 - stat.mastery);
      if (deficit >= 20) weights[token] = Math.round(deficit / 15);
    }
    return weights;
  }

  recordSetComplete(lessonId: string): void {
    const lesson = (this.store.byLesson[lessonId] ??= {
      tries: 0,
      hits: 0,
      streak: 0,
      bestStreak: 0,
      xp: 0,
      setsCompleted: 0,
      lastPlayedAt: 0,
    });
    lesson.setsCompleted += 1;
    this.save();
  }

  recordAttempt(input: AttemptInput): AttemptOutcome {
    const now = input.now ?? Date.now();
    const today = dayStamp(now);
    if (this.store.lastActiveDay !== today) {
      this.store.dailyStreak =
        this.store.lastActiveDay === prevDayStamp(now)
          ? this.store.dailyStreak + 1
          : 1;
      this.store.lastActiveDay = today;
    }

    const lesson = (this.store.byLesson[input.lessonId] ??= {
      tries: 0,
      hits: 0,
      streak: 0,
      bestStreak: 0,
      xp: 0,
      setsCompleted: 0,
      lastPlayedAt: now,
    });
    lesson.lastPlayedAt = now;

    const key = targetKey(input.scope, input.expected);
    const target = (this.store.byTarget[key] ??= {
      tries: 0,
      hits: 0,
      assisted: 0,
      recent: 0,
      recentCount: 0,
      emaMs: 0,
      lastMissedAt: 0,
      mastery: 0,
    });

    const responseMs =
      input.responseMs && input.responseMs > 80 && input.responseMs < 20_000
        ? input.responseMs
        : 0;
    const fastEar =
      input.correct && !input.assisted && responseMs > 0 && responseMs <= 1800;

    let xpDelta = 0;

    if (input.assisted) {
      target.assisted += 1;
      if (input.correct) {
        xpDelta = 3;
      } else {
        target.lastMissedAt = now;
        this.store.currentStreak = 0;
        lesson.streak = 0;
      }
    } else {
      lesson.tries += 1;
      target.tries += 1;
      target.recent = ((target.recent << 1) | (input.correct ? 1 : 0)) & 0xff;
      target.recentCount = Math.min(8, target.recentCount + 1);
      if (input.correct) {
        lesson.hits += 1;
        lesson.streak += 1;
        lesson.bestStreak = Math.max(lesson.bestStreak, lesson.streak);
        this.store.currentStreak += 1;
        this.store.bestStreak = Math.max(
          this.store.bestStreak,
          this.store.currentStreak
        );
        target.hits += 1;
        if (responseMs > 0) {
          target.emaMs =
            target.emaMs > 0
              ? Math.round(target.emaMs * 0.72 + responseMs * 0.28)
              : Math.round(responseMs);
        }
        xpDelta =
          10 + Math.min(this.store.currentStreak, 5) * 2 + (fastEar ? 5 : 0);
      } else {
        lesson.streak = 0;
        this.store.currentStreak = 0;
        target.lastMissedAt = now;
        xpDelta = 2;
      }
    }

    if (!input.correct && input.guessed && input.guessed !== input.expected) {
      const row = (this.store.confusion[key] ??= {});
      const count = (row[input.guessed] ?? 0) + 1;
      row[input.guessed] = count;
      const prevTop = this.store.topConfusion[key];
      if (!prevTop || count >= prevTop.count) {
        this.store.topConfusion[key] = { guessed: input.guessed, count };
      }
    }

    target.mastery = computeMastery(target);
    lesson.xp += xpDelta;
    this.store.totalXp += xpDelta;

    this.updateWeakIndex(input.scope, input.expected);
    this.save();

    return {
      xpDelta,
      fastEar,
      streak: this.store.currentStreak,
      mastery: target.mastery,
      topConfusion: this.store.topConfusion[key] ?? null,
    };
  }

  private updateWeakIndex(scope: string, token: string): void {
    const list = (this.store.weakRank[scope] ??= []);
    if (!list.includes(token)) list.push(token);
    list.sort((a, b) => {
      const sa = this.store.byTarget[targetKey(scope, a)];
      const sb = this.store.byTarget[targetKey(scope, b)];
      const ma = sa?.mastery ?? 100;
      const mb = sb?.mastery ?? 100;
      if (ma !== mb) return ma - mb;
      return (sb?.lastMissedAt ?? 0) - (sa?.lastMissedAt ?? 0);
    });
  }
}

export const practiceStats = new StatsIndex();
