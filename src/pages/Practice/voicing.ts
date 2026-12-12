// Keep the written bass. Move the remaining voices over it, including the
// seventh and ninth, instead of transposing a stack of thirds in parallel.
export function pianoShape(
  notes: number[],
  wide: boolean,
  upper: boolean,
  previous: number[] = []
) {
  const bass = notes[0];
  const ceil = (upper ? 71 : 65) + (wide ? 3 : 0);
  const start = Math.max(bass + 4, ceil - 15);
  const classes = notes.map(n => n % 12);
  const right = classes.length === 3 ? classes : classes.slice(1);
  const candidates = right
    .map(pc => start + ((pc - (start % 12) + 12) % 12))
    .sort((a, b) => a - b);
  let best = candidates,
    cost = Infinity;
  for (let inversion = 0; inversion < right.length; inversion++) {
    const top = candidates[candidates.length - 1];
    const move = previous.length
      ? candidates.reduce(
          (sum, p) =>
            sum + Math.min(...previous.slice(1).map(q => Math.abs(p - q))),
          0
        )
      : 0;
    const rank = move + Math.abs(top - ceil) * 0.85 + Math.max(0, top - 75) * 5;
    if (rank < cost) {
      best = [...candidates];
      cost = rank;
    }
    candidates.push(candidates.shift()! + 12);
  }
  return [bass, ...best];
}

// Standard tuning. Search contiguous strings once per shape. Restrict the
// fretting hand to a four-fret window, with open strings outside that window.
const strings = [40, 45, 50, 55, 59, 64];
const shapes = new Map<string, number[]>();
export function guitarShape(notes: number[], upper: boolean) {
  const id = notes.join(',') + upper;
  const cached = shapes.get(id);
  if (cached) return cached;
  const pcs = new Set(notes.map(n => n % 12));
  let best: number[] | undefined,
    cost = Infinity;
  function pick(i: number, frets: number[], chord: number[]) {
    if (
      chord.length >= pcs.size &&
      new Set(chord.map(n => n % 12)).size === pcs.size
    ) {
      const top = chord[chord.length - 1];
      const rank =
        frets.reduce((s, n) => s + n, 0) * 0.24 +
        Math.abs(chord[0] - notes[0]) * 0.45 +
        Math.abs(top - (upper ? 71 : 65)) * 0.9 +
        (6 - i) * 2 +
        (6 - chord.length) * 1.4;
      if (rank < cost) {
        best = chord;
        cost = rank;
      }
    }
    if (i >= 6) return;
    for (let fret = 0; fret <= 12; fret++) {
      const p = strings[i] + fret;
      if (chord.length && p <= chord[chord.length - 1]) continue;
      if (!pcs.has(p % 12) || (!chord.length && p % 12 !== notes[0] % 12))
        continue;
      if (fret && frets.some(f => f && Math.abs(fret - f) > 3)) continue;
      const fingers = [...frets, fret].filter(f => f > 0);
      if (
        fingers.length > 4 &&
        fingers.filter(f => f > Math.min(...fingers)).length > 3
      )
        continue;
      pick(i + 1, [...frets, fret], [...chord, p]);
    }
  }
  for (let i = 0; i <= 6 - pcs.size; i++) pick(i, [], []);
  const shape = best ?? notes;
  shapes.set(id, shape);
  return shape;
}
