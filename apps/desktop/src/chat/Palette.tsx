import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Avatar } from '@orchffice/ui';
import { useOffice, type PanelId } from '../lib/store.ts';
import { ABOUT } from '../lib/menu.ts';
import { setPrefs } from '../lib/prefs.ts';
import { Icon } from '../hud/menu.tsx';
import { Glyph } from '../hud/glyph.tsx';
import { calledFirst, matchesWords, opensOnTap, type ChatPerson } from './chat-team.ts';
import type { StateWord } from '../lib/my-work.ts';

/**
 * Go anywhere by typing (docs/CHAT-VIEW.md, "Ctrl K"): a person, a task, a project, a window, or something to do.
 * Everything in it is already in the office's state on this page; what is listed is what this person may open.
 */
interface Item {
  key: string;
  icon: ReactNode;
  title: string;
  sub?: string;
  keys?: string;
  run: () => void;
}
const MOST = 7;
const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
/** The key held for the page's shortcuts, as this computer writes it. */
export const MOD = mac ? '⌘' : 'Ctrl ';

export const SHORTCUTS: Array<[string, string]> = [
  [`${MOD}K`, 'Go to a person, a task, a window'],
  [`${MOD}\\`, 'Hide or show the side bar'],
  [`${MOD}F`, 'Search the conversation that is open'],
  ['Enter', 'Send the message'],
  ['Shift Enter', 'A new line in the message'],
  ['Esc', 'Back, or close what is open'],
];

export function Palette({ team, windows, onClose, onToggleSide }: { team: ChatPerson<StateWord>[]; windows: Array<{ id: PanelId; label: string }>; onClose: () => void; onToggleSide: () => void }) {
  const s = useOffice();
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const [keys, setKeys] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const visitor = s.me?.role === 'visitor';
  const typed = q.trim();

  const sections = useMemo((): Array<[string, Item[]]> => {
    const has = (text: string) => matchesWords(text, typed);
    const open = (panel: PanelId, arg: string | null = null) => () => s.openPanel(panel, arg, 'root');
    const mayTask = windows.some((w) => w.id === 'tasks');
    const found = team.filter((p) => has(`${p.name} ${p.title} ${p.project ? (s.projects[p.project]?.name ?? '') : ''}`));
    const personItem = (p: ChatPerson<StateWord>): Item => ({ key: `p:${p.id}`, icon: <Avatar appearance={p.appearance} size={28} offline={p.state.dot === 'off'} />, title: p.name, sub: `${p.state.word} · ${p.title}`, run: open(opensOnTap(s.me?.role), p.id) });
    const light = document.documentElement.dataset.theme === 'light';
    const acts: Item[] = [
      ...(visitor
        ? []
        : [
            { key: 'a:task', icon: <Glyph name="plus" size={16} />, title: 'New task', run: open('task', 'new') },
            { key: 'a:office', icon: <Glyph name="sparkle" size={16} />, title: 'Tell the office what to do', sub: 'In your own words; it says what it will do first', run: () => s.setCommandOpen(true) },
          ]),
      { key: 'a:side', icon: <Glyph name="chat" size={16} />, title: 'Hide or show the side bar', keys: `${MOD}\\`, run: onToggleSide },
      { key: 'a:theme', icon: <Icon id="settings" size={16} />, title: light ? 'Dark theme' : 'Light theme', run: () => setPrefs({ theme: light ? 'dark' : 'light' }) },
      { key: 'a:3d', icon: <Icon id="map" size={16} />, title: 'Open the office in 3D', run: () => window.location.assign('/') },
    ].filter((a) => has(a.title));
    if (!typed) return [['People', found.slice(0, 6).map(personItem)], ['Do', acts]];
    const tasks = mayTask
      ? Object.values(s.tasks)
          .filter((t) => has(`${t.key} ${t.title}`))
          .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
          .slice(0, MOST)
          .map((t): Item => ({ key: `t:${t.id}`, icon: <Icon id="tasks" size={16} />, title: t.title, sub: `${t.key} · ${t.status.replace(/_/g, ' ')}${s.projects[t.projectId] ? ` · ${s.projects[t.projectId]!.name}` : ''}`, run: open('task', t.id) }))
      : [];
    const projects = windows.some((w) => w.id === 'projects')
      ? Object.values(s.projects)
          .filter((p) => has(p.name))
          .slice(0, MOST)
          .map((p): Item => ({ key: `j:${p.id}`, icon: <Icon id="projects" size={16} />, title: p.name, sub: 'Project', run: open('projects', p.id) }))
      : [];
    const wins = windows.filter((w) => has(`${w.label} ${ABOUT[w.id] ?? ''}`)).map((w): Item => ({ key: `w:${w.id}`, icon: <Icon id={w.id} size={16} />, title: w.label, sub: ABOUT[w.id], run: open(w.id) }));
    // Called that comes first; who only works as that, or on that, comes under the windows and the work of that name.
    const called = calledFirst(found.filter((p) => has(p.name)), typed);
    const related = found.filter((p) => !called.includes(p));
    return [
      ['People', called.slice(0, MOST).map(personItem)],
      ['Do', acts],
      ['Windows', wins],
      ['Tasks', tasks],
      ['Projects', projects],
      ['Who works on it', related.slice(0, MOST).map(personItem)],
    ];
  }, [typed, team, windows, s, visitor, onToggleSide]);

  const shown = sections.filter(([, items]) => items.length);
  const flat = shown.flatMap(([, items]) => items);
  const now = Math.min(at, Math.max(0, flat.length - 1));
  useEffect(() => setAt(0), [typed]);
  useEffect(() => {
    // (In braces: newer browsers answer `scrollIntoView` with a promise, and an effect may return only its clean-up.)
    list.current?.querySelector(`[data-at="${now}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [now]);
  const run = (item: Item | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };
  let n = -1;
  return (
    <div className="ck-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()} data-esc-first>
      <div className="ck" role="dialog" aria-label="Go to">
        <label className="ck-in">
          <Glyph name="search" size={18} />
          <input
            autoFocus
            value={q}
            spellCheck={false}
            autoComplete="off"
            placeholder={visitor ? 'Find a person or a window…' : 'Find a person, a task, a project, a window…'}
            role="combobox"
            aria-expanded
            aria-controls="ck-list"
            aria-activedescendant={flat.length ? `ck-${now}` : undefined}
            onChange={(e) => (setQ(e.target.value), setKeys(false))}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') (e.preventDefault(), flat.length && setAt((now + (e.key === 'ArrowDown' ? 1 : -1) + flat.length) % flat.length));
              else if (e.key === 'Enter') (e.preventDefault(), run(flat[now]));
              else if (e.key === 'Escape') (e.preventDefault(), e.stopPropagation(), onClose());
            }}
          />
          <kbd>Esc</kbd>
        </label>
        <div className="ck-list" id="ck-list" role="listbox" ref={list}>
          {keys
            ? SHORTCUTS.map(([k, what]) => (
                <div key={k} className="ck-key">
                  <span>{what}</span>
                  <kbd>{k}</kbd>
                </div>
              ))
            : shown.map(([title, items]) => (
                <section key={title}>
                  <h3>{title}</h3>
                  {items.map((it) => {
                    n += 1;
                    const i = n;
                    return (
                      <button key={it.key} id={`ck-${i}`} data-at={i} type="button" role="option" aria-selected={i === now} tabIndex={-1} className="ck-it" onMouseMove={() => i !== now && setAt(i)} onClick={() => run(it)}>
                        <span className="ck-ic">{it.icon}</span>
                        <span className="ck-tx">
                          <b>{it.title}</b>
                          {it.sub && <small>{it.sub}</small>}
                        </span>
                        {it.keys && <kbd>{it.keys}</kbd>}
                      </button>
                    );
                  })}
                </section>
              ))}
          {!keys && !flat.length && <p className="ck-none">Nothing is called “{typed}”.</p>}
        </div>
        <footer className="ck-foot">
          <span><kbd>↑</kbd> <kbd>↓</kbd> choose</span>
          <span><kbd>Enter</kbd> open</span>
          <button type="button" onClick={() => setKeys((k) => !k)}>{keys ? 'Back to the list' : 'Keyboard shortcuts'}</button>
        </footer>
      </div>
    </div>
  );
}
