/**
 * A conversation's small notes — started, done, report — when many come one after another (docs/UI.md, "Talk"): all but
 * the newest two are folded behind one line that says how many there are. What a person or the employee said is never
 * folded, and a run never reaches over a day's heading.
 */
export interface FoldedNotes<L> {
  kind: 'fold';
  /** The first folded line's id: it stays the same while newer notes join. */
  id: string;
  ts: string;
  lines: L[];
}

/** Notes left in sight at the end of a run. */
export const NOTES_SHOWN = 2;
/** Fewer than this behind a line would save nothing. */
const LEAST_FOLDED = 2;

export function foldNotes<L extends { kind: string; id: string; ts: string }>(lines: readonly L[], dayOf: (iso: string) => string): Array<L | FoldedNotes<L>> {
  const out: Array<L | FoldedNotes<L>> = [];
  for (let i = 0; i < lines.length; ) {
    let j = i;
    while (j < lines.length && lines[j]!.kind === 'note' && dayOf(lines[j]!.ts) === dayOf(lines[i]!.ts)) j++;
    const folded = j - i - NOTES_SHOWN;
    if (folded >= LEAST_FOLDED) {
      out.push({ kind: 'fold', id: lines[i]!.id, ts: lines[i]!.ts, lines: lines.slice(i, i + folded) });
      i += folded;
    }
    if (j === i) j++;
    while (i < j) out.push(lines[i++]!);
  }
  return out;
}
