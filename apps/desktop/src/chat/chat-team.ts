import { mayOpenPanel } from '../lib/visitor-panels.ts';
import type { Appearance } from '@orchffice/contracts';

/**
 * The team as the office's chat lists it (docs/CHAT-VIEW.md): everyone not archived, with their state. Nothing here touches
 * the page, so it is tested on its own.
 */
export interface ChatPerson<S> {
  id: string;
  name: string;
  title: string;
  project: string | null;
  appearance: Appearance;
  state: S;
}

export function chatTeam<S>(employees: ReadonlyArray<{ id: string; name: string; title: string; projectId?: string | null; appearance: Appearance; archived?: boolean }>, stateOf: (e: { id: string; hostId?: string | null }) => S): ChatPerson<S>[] {
  return employees.filter((e) => !e.archived).map((e) => ({ id: e.id, name: e.name, title: e.title, project: e.projectId ?? null, appearance: e.appearance, state: stateOf(e) }));
}

/** Folded for finding: lower case, without accents ("Čeda" is found by "ceda"). */
const fold = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'dj').toLowerCase();

/** Every word typed is somewhere in the text, in any order, ignoring case and accents. Nothing typed matches all. */
export function matchesWords(text: string, typed: string): boolean {
  const words = fold(typed).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = fold(text);
  return words.every((w) => hay.includes(w));
}

/** Who is called what was typed: a name of which a word begins with it before one that only holds it ("a": Ava before Emma). */
export function calledFirst<P extends { name: string }>(people: readonly P[], typed: string): P[] {
  const want = fold(typed).trim();
  const begins = (p: P) => ` ${fold(p.name)}`.includes(` ${want}`);
  return [...people.filter(begins), ...people.filter((p) => !begins(p))];
}

/**
 * What a colleague's name opens: the conversation, or — for a visitor, who may not talk to anybody — who they are,
 * instead of a conversation that never comes.
 */
export const opensOnTap = (role: string | null | undefined): 'talk' | 'person' => (mayOpenPanel(role, 'talk') ? 'talk' : 'person');

/** One heading of the team's list, and who is under it. */
export interface TeamGroup<P> {
  id: string;
  title: string;
  people: P[];
}
type Stated = { project: string | null; state: { tone: string; dot: string } };

/**
 * The team under headings. By `state`: who wants somebody, who is at work or free, who is away — a heading changes only
 * when somebody starts to wait or leaves, so the list does not jump with every step they take. By `project`: the
 * projects by name, those on none last. The order inside a heading is the one given; an empty heading is not listed.
 */
export function teamGroups<P extends Stated>(team: readonly P[], by: 'state' | 'project', projectName: (id: string) => string | undefined): TeamGroup<P>[] {
  if (by === 'state') {
    const wants = (p: P) => p.state.tone !== 'calm';
    const away = (p: P) => !wants(p) && p.state.dot === 'off';
    return [
      { id: 'wants', title: 'Needs someone', people: team.filter(wants) },
      { id: 'here', title: 'At work', people: team.filter((p) => !wants(p) && !away(p)) },
      { id: 'away', title: 'Away', people: team.filter(away) },
    ].filter((g) => g.people.length);
  }
  const groups = new Map<string, TeamGroup<P>>();
  for (const p of team) {
    const name = p.project ? projectName(p.project) : undefined;
    const id = name ? p.project! : '';
    if (!groups.has(id)) groups.set(id, { id: `project:${id}`, title: name ?? 'No project', people: [] });
    groups.get(id)!.people.push(p);
  }
  return [...groups.entries()].sort(([a, x], [b, y]) => (a === '' ? 1 : b === '' ? -1 : x.title.localeCompare(y.title))).map(([, g]) => g);
}
