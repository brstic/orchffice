import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mayOpenPanel } from '../src/lib/visitor-panels.ts';
import { calledFirst, chatTeam, matchesWords, opensOnTap, teamGroups } from '../src/chat/chat-team.ts';

const look = {} as any;

test('the chat lists everyone not archived, each with their state', () => {
  const team = chatTeam(
    [
      { id: 'a', name: 'Ava', title: 'Engineer', projectId: 'p1', appearance: look },
      { id: 'b', name: 'Ben', title: 'Reviewer', appearance: look, archived: true },
      { id: 'c', name: 'Čeda', title: 'Engineer', projectId: null, appearance: look },
    ],
    (e) => `state of ${e.id}`,
  );
  assert.deepEqual(
    team.map((p) => [p.id, p.project, p.state]),
    [
      ['a', 'p1', 'state of a'],
      ['c', null, 'state of c'],
    ],
  );
});

test('finding: every word, any order, ignoring case and accents; nothing typed finds everyone', () => {
  assert.equal(matchesWords('Čeda Full-Stack Engineer', 'ceda'), true);
  assert.equal(matchesWords('Čeda Full-Stack Engineer', 'engineer ČEDA'), true);
  assert.equal(matchesWords('Đorđe', 'djordje'), true);
  assert.equal(matchesWords('Ava Engineer', 'ava reviewer'), false);
  assert.equal(matchesWords('Ava', '   '), true);
});

test('a colleague opens to a conversation, and to a visitor as a person: a visitor may not talk', () => {
  assert.equal(opensOnTap('owner'), 'talk');
  assert.equal(opensOnTap('member'), 'talk');
  assert.equal(opensOnTap('visitor'), 'person');
  assert.equal(mayOpenPanel('visitor', opensOnTap('visitor')), true, 'a window a visitor may open');
});

const person = (name: string, project: string | null, tone = 'calm', dot = 'on') => ({ name, project, state: { tone, dot } });
const named = (groups: ReturnType<typeof teamGroups>) => groups.map((g) => [g.title, g.people.map((p: any) => p.name).join(',')]);

test('the team under headings: by who wants somebody, or by project', () => {
  const team = [person('Wes', 'p2', 'warn', 'busy'), person('Bea', null, 'bad', 'bad'), person('Ava', 'p1'), person('Gus', 'gone', 'calm', 'off')];
  const name = (id: string) => ({ p1: 'Shop', p2: 'Blog' })[id];
  assert.deepEqual(named(teamGroups(team, 'state', name)), [['Needs someone', 'Wes,Bea'], ['At work', 'Ava'], ['Away', 'Gus']]);
  // A project that is no longer there counts as none; those on none come last.
  assert.deepEqual(named(teamGroups(team, 'project', name)), [['Blog', 'Wes'], ['Shop', 'Ava'], ['No project', 'Bea,Gus']]);
  assert.deepEqual(teamGroups([], 'state', name), []);
});

test('a name that begins with what was typed comes before one that only holds it', () => {
  const people = [{ name: 'Emma' }, { name: 'Čeda Ana' }, { name: 'Ava' }];
  assert.deepEqual(calledFirst(people, 'a').map((p) => p.name), ['Čeda Ana', 'Ava', 'Emma']);
  assert.deepEqual(calledFirst(people, 'ced').map((p) => p.name), ['Čeda Ana', 'Emma', 'Ava']);
  assert.deepEqual(calledFirst(people, '').map((p) => p.name), ['Emma', 'Čeda Ana', 'Ava']);
});
