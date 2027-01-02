import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foldNotes } from '../src/lib/talk-fold.ts';

const day = (ts: string) => ts.slice(0, 10);
const L = (kinds: string, d = '2027-01-02') => [...kinds].map((k, i) => ({ kind: k === 'n' ? 'note' : 'reply', id: `${d}-${i}`, ts: `${d}T10:${String(i).padStart(2, '0')}` }));
const shape = (rows: ReturnType<typeof foldNotes>) => rows.map((r) => (r.kind === 'fold' ? `+${(r as any).lines.length}` : r.kind[0])).join(' ');

test('a few notes stay as they are; a long run keeps its newest two', () => {
  assert.equal(shape(foldNotes(L('rnnnr'), day)), 'r n n n r');
  assert.equal(shape(foldNotes(L('rnnnnnr'), day)), 'r +3 n n r');
  assert.equal(shape(foldNotes(L('nnnn'), day)), '+2 n n');
});

test('what was said is never folded, and every line is there exactly once', () => {
  const lines = L('nnnnnrrnnnnrnn');
  const rows = foldNotes(lines, day);
  const back = rows.flatMap((r) => (r.kind === 'fold' ? (r as any).lines : [r]));
  assert.deepEqual(back, lines);
  assert.ok(rows.every((r) => r.kind !== 'fold' || (r as any).lines.every((l: any) => l.kind === 'note')));
  assert.deepEqual(foldNotes([], day), []);
});

test('a run does not reach over midnight, and its id stays while newer notes join', () => {
  assert.equal(shape(foldNotes([...L('nnn', '2027-01-01'), ...L('nnn')], day)), 'n n n n n n');
  const five = foldNotes(L('nnnnn'), day)[0]!;
  const six = foldNotes(L('nnnnnn'), day)[0]!;
  assert.equal(five.id, six.id);
});
