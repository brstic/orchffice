import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Avatar } from '@orchffice/ui';
import { api, connection, serverBase, setToken } from '../lib/api.ts';
import { activityOf, loadAccounts, machineOffline, openQuestionsOf, sessionOfEmployee, startConnection, useOffice, type PanelId } from '../lib/store.ts';
import { loadPrefs, usePrefs } from '../lib/prefs.ts';
import { useTheme } from '../lib/theme.ts';
import { startHere } from '../lib/here.ts';
import { needsYou } from '../lib/attention.ts';
import { employeeState, byAttention, type StateWord } from '../lib/my-work.ts';
import { mayOpenPanel } from '../lib/visitor-panels.ts';
import { GROUPS, LABEL, VIEWS } from '../lib/menu.ts';
import { leaveHere, startPush } from '../lib/push.ts';
import { chatTeam, matchesWords, opensOnTap, teamGroups, type ChatPerson } from './chat-team.ts';
import { MOD, Palette } from './Palette.tsx';
import { useSidePrefs, type SidePrefs } from './side-prefs.ts';
import { Glyph } from '../hud/glyph.tsx';
import { CommandBar, ConfirmDialog, DoorBell, Toasts, Workstation } from '../hud/core.tsx';
import { Icon } from '../hud/menu.tsx';
import { arcadeStands } from '../arcade/stands.ts';
import { PanelHost } from '../hud/panels/index.tsx';
import '../hud/panels/all.ts';
import '../redesign.css';
import { PhoneTabs, usePhoneOffice, type PhoneView } from '../phone/PhoneOffice.tsx';
import { starting, useStart } from '../start/start.ts';
import './chat.css';

/**
 * The office as a chat (docs/CHAT-VIEW.md): the same office, the same sign-in and the same windows — every setting there is —
 * without the 3D room. A calm side bar (the team under headings, each with their state and a new answer marked; the
 * office's windows under it, folded); beside it, the conversation with whoever is chosen, or the window that is open.
 */

const EntrancePage = lazy(() => import('../entrance/EntrancePage.tsx'));

/** Nobody is signed in: the office's own door (its sign-in), here at /chat — signed in, this page is the chat. */
function ChatEntrance() {
  const [door, setDoor] = useState<{ office: string; showcase?: boolean } | null>(null);
  const [ownToken, setOwnToken] = useState(false);
  const [token, setTokenText] = useState('');
  useEffect(() => {
    let live = true;
    fetch(`${serverBase}/knock`, { cache: 'no-store' })
      .then(async (r) => (r.ok ? await r.json() : null))
      .then((j) => {
        if (!live) return;
        // No door here (the office's own computer, or a server without one): the owner token is asked for, as in the office.
        if (!j?.orchestrator) setOwnToken(true);
        setDoor({ office: String(j?.office || 'The office'), showcase: j?.showcase === true });
      })
      .catch(() => {
        if (!live) return;
        setOwnToken(true);
        setDoor({ office: 'The office' });
      });
    return () => void (live = false);
  }, []);
  if (!door) return <div className="login" />;
  if (ownToken)
    return (
      <div className="login">
        <div className="glass login-card col" style={{ gap: 14 }}>
          <h1>{door.office}</h1>
          <p className="small">Enter the owner token to open the office as a chat.</p>
          <input type="password" placeholder="orch_owner_…" value={token} onChange={(e) => setTokenText(e.target.value)} autoFocus onKeyDown={(e) => e.key === 'Enter' && token.trim() && (setToken(token.trim()), connection.connect())} />
        </div>
      </div>
    );
  return (
    <Suspense fallback={<div className="login" />}>
      <EntrancePage office={door.office} onOwnToken={() => setOwnToken(true)} showcase={door.showcase} />
    </Suspense>
  );
}

/** What draws in 3D or is played with keys, and the TV (a layer of the 3D office): the 3D is never loaded on a phone (docs/PHONE.md). */
const NOT_ON_A_PHONE = new Set<PanelId>(['character', 'arcade', 'tv']);

/** The windows of the office, in the menu's groups, as this person may open them. */
function useWindows(phone = false): Array<{ title: string; items: Array<{ id: PanelId; label: string }> }> {
  const role = useOffice((s) => s.me?.role);
  const me = useOffice((s) => s.me);
  const arcade = useOffice((s) => arcadeStands(s.layout, s.milestones));
  const visitor = role === 'visitor';
  const hasRoom = !!me && !visitor && !!me.id && me.id !== 'owner';
  const there = (id: PanelId) => mayOpenPanel(role, id) && !(phone && NOT_ON_A_PHONE.has(id)) && (id === 'mine' || id === 'myroom' ? hasRoom : id === 'arcade' ? arcade : true);
  const work: PanelId[] = [...VIEWS, ...(visitor ? [] : (['notifications'] as PanelId[]))];
  return [{ title: 'Work', ids: work }, ...GROUPS.map((g) => ({ title: g.title, ids: g.ids }))]
    .map((g) => ({ title: g.title, items: g.ids.filter(there).map((id) => ({ id, label: id === 'notifications' ? 'Inbox' : (LABEL[id] ?? id) })) }))
    .filter((g) => g.items.length);
}

/** Everyone, with their state, whoever wants somebody first: the side bar's list and the palette's. */
function useTeam(): ChatPerson<StateWord>[] {
  const employees = useOffice((s) => s.employees);
  const sessions = useOffice((s) => s.sessions);
  const questions = useOffice((s) => s.questions);
  const hosts = useOffice((s) => s.hosts);
  return useMemo(
    () => byAttention(chatTeam(Object.values(employees), (e) => employeeState(activityOf(sessionOfEmployee(sessions, e.id)), openQuestionsOf(questions, e.id), machineOffline(hosts, e)))),
    [employees, sessions, questions, hosts],
  );
}

/** A heading of the side bar that folds what is under it. */
function Group({ title, count, folded, onFold, children, extra }: { title: string; count?: number; folded?: boolean; onFold?: () => void; children: ReactNode; extra?: ReactNode }) {
  return (
    <section className="co-group">
      <div className="co-head">
        {onFold ? (
          <button type="button" className="co-fold" aria-expanded={!folded} onClick={onFold}>
            <Chevron />
            <span>{title}</span>
            {count !== undefined && <em>{count}</em>}
          </button>
        ) : (
          <h3>{title}</h3>
        )}
        {extra}
      </div>
      {!folded && children}
    </section>
  );
}
const Chevron = () => (
  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M9 6l6 6-6 6" />
  </svg>
);
const SideGlyph = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
    <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
    <path d="M9.5 4.5v15" />
  </svg>
);

/** `phone`: the page itself there, and which of its two halves — the people, or everything else (docs/PHONE.md). */
function Sidebar({ phone, team, windows, prefs, patch, onFind }: { phone?: PhoneView; team: ChatPerson<StateWord>[]; windows: ReturnType<typeof useWindows>; prefs: SidePrefs; patch: (p: Partial<SidePrefs>) => void; onFind: () => void }) {
  const s = useOffice();
  const [q, setQ] = useState('');
  const [menu, setMenu] = useState(false);
  const visitor = s.me?.role === 'visitor';
  const opens: PanelId = opensOnTap(s.me?.role);
  const open = s.panel === opens ? s.panelArg : null;
  const typed = q.trim();
  const shown = team.filter((p) => matchesWords(`${p.name} ${p.title} ${p.project ? (s.projects[p.project]?.name ?? '') : ''}`, q));
  const groups = teamGroups(shown, prefs.by, (id) => s.projects[id]?.name);
  const foundWindows = typed ? windows.flatMap((g) => g.items).filter((w) => matchesWords(w.label, q)) : [];
  const need = visitor ? 0 : needsYou(s.questions, s.notifications, undefined, s.me).count;
  const office = s.settings?.companyName ?? 'The office';
  const go = (panel: PanelId, arg: string | null = null) => {
    s.openPanel(panel, arg, 'root');
    setQ('');
  };
  // (Found by typing: nothing is folded away from what was asked for.)
  const foldedOf = (id: string, atFirst: boolean) => !typed && (prefs.folded[id] ?? atFirst);
  const fold = (id: string, atFirst: boolean) => patch({ folded: { ...prefs.folded, [id]: !(prefs.folded[id] ?? atFirst) } });
  const windowRow = (w: { id: PanelId; label: string }) => (
    <button key={w.id} type="button" className={`co-win ${s.panel === w.id ? 'co-on' : ''}`} aria-current={s.panel === w.id || undefined} onClick={() => go(w.id)}>
      <Icon id={w.id} size={16} />
      <span>{w.label}</span>
      {w.id === 'notifications' && need > 0 && <span className="co-count">{need}</span>}
    </button>
  );
  return (
    <aside className="co-side" aria-label="The office">
      <header className="co-brand">
        <div className="co-brand-text">
          <b className="truncate">{office}</b>
          <span>{phone === 'more' ? 'Everything else' : phone ? 'Your team' : `${team.length} ${team.length === 1 ? 'person' : 'people'}`}</span>
        </div>
        {!phone && (
          <>
            <a className="co-tool co-3d" href="/" title="Open the office in 3D">
              3D
            </a>
            <button type="button" className="co-tool" onClick={() => patch({ hidden: true })} title={`Hide the side bar (${MOD}\\)`} aria-label="Hide the side bar">
              <SideGlyph />
            </button>
          </>
        )}
      </header>
      {!visitor && !phone && (
        <div className="co-quick">
          <button type="button" className="co-btn co-btn-primary" onClick={() => go('task', 'new')}>
            <Glyph name="plus" size={15} />
            New task
          </button>
          <button type="button" className={`co-btn ${s.panel === 'notifications' ? 'co-on' : ''}`} onClick={() => go('notifications')} title={need ? `${need} waiting for your decision` : 'Nothing waits for you'}>
            Inbox{need > 0 && <span className="co-count">{need}</span>}
          </button>
        </div>
      )}
      <div className="co-search">
        <Glyph name="search" size={15} />
        <input type="search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people and settings" />
        {!phone && !q && (
          <button type="button" className="co-kbd" onClick={onFind} title="Find anything: a person, a task, a project, a window">
            {MOD}K
          </button>
        )}
      </div>
      <div className="co-scroll">
        {foundWindows.length > 0 && <Group title="Windows">{foundWindows.map(windowRow)}</Group>}
        {phone !== 'more' && (
          <div aria-label="Your team" role="group">
            {groups.map((g, i) => (
              <Group
                key={g.id}
                title={g.title}
                count={g.people.length}
                folded={foldedOf(g.id, false)}
                onFold={() => fold(g.id, false)}
                extra={
                  i === 0 && !typed ? (
                    <button type="button" className="co-by" onClick={() => patch({ by: prefs.by === 'state' ? 'project' : 'state' })} title={prefs.by === 'state' ? 'Group the team by project' : 'Group the team by who needs someone'}>
                      {prefs.by === 'state' ? 'By project' : 'By state'}
                    </button>
                  ) : undefined
                }
              >
                {g.people.map((p) => {
                  const reply = s.replies[p.id];
                  return (
                    <button key={p.id} type="button" className={`co-person ${open === p.id ? 'co-on' : ''}`} aria-current={open === p.id || undefined} onClick={() => go(opens, p.id)} data-employee={p.id}>
                      <span className="co-face">
                        <Avatar appearance={p.appearance} size={32} offline={p.state.dot === 'off'} />
                        <i className={`co-dot co-dot-${p.state.dot}`} aria-hidden />
                      </span>
                      <span className="co-who">
                        <b className="truncate">{p.name}</b>
                        <span className={`co-line truncate ${p.state.tone === 'calm' ? '' : `co-${p.state.tone}`}`}>{reply ? reply.text.replace(/[#*_`>]+/g, '').replace(/\s+/g, ' ').slice(0, 90) || 'answered' : `${p.state.word}${p.state.waits ? ' · waits for an owner' : ''} · ${p.title}`}</span>
                      </span>
                      {reply && <i className="co-new" title="A new answer" aria-label="new answer" />}
                    </button>
                  );
                })}
              </Group>
            ))}
            {!shown.length && <p className="co-empty">{typed ? 'Nobody matches.' : 'Nobody works here yet.'}</p>}
          </div>
        )}
        {!typed &&
          phone !== 'team' &&
          windows.map((g, i) =>
            phone ? (
              <Group key={g.title} title={g.title}>{g.items.map(windowRow)}</Group>
            ) : (
              // (The one holding the window that is open is never folded over it.)
              <Group key={g.title} title={g.title} folded={foldedOf(`win:${g.title}`, i > 0) && !g.items.some((w) => w.id === s.panel)} onFold={() => fold(`win:${g.title}`, i > 0)}>
                {g.items.map(windowRow)}
              </Group>
            ),
          )}
      </div>
      {phone !== 'team' && (<footer className="co-me">
        <button type="button" className="co-me-btn" onClick={() => setMenu((m) => !m)} aria-expanded={menu}>
          <span className="co-me-face" aria-hidden>{(s.me?.name ?? '?').slice(0, 1).toUpperCase()}</span>
          <span className="co-who">
            <b className="truncate">{s.me?.name}</b>
            <span className="co-line">{s.me?.role}</span>
          </span>
        </button>
        {menu && (
          <div className="co-menu" role="menu">
            <button type="button" role="menuitem" onClick={() => (setMenu(false), go('settings'))}>
              Settings
            </button>
            {!phone && (
              <a role="menuitem" href="/">
                Open the office in 3D
              </a>
            )}
            {s.me?.id !== 'owner' && (
              <button
                type="button"
                role="menuitem"
                onClick={async () => {
                  await api('POST', '/logout').catch(() => undefined);
                  await leaveHere();
                }}
              >
                Sign out
              </button>
            )}
          </div>
        )}
      </footer>)}
    </aside>
  );
}

/** Nothing is open yet: who there is to talk to, and where to begin. */
function Empty({ team, onFind }: { team: ChatPerson<StateWord>[]; onFind: () => void }) {
  const s = useOffice();
  const name = s.me?.name;
  const visitor = s.me?.role === 'visitor';
  const need = visitor ? 0 : needsYou(s.questions, s.notifications, undefined, s.me).count;
  const go = (panel: PanelId, arg: string | null = null) => s.openPanel(panel, arg, 'root');
  const answered = team.filter((p) => s.replies[p.id]);
  const first = [...answered, ...team.filter((p) => !s.replies[p.id])].slice(0, 4);
  return (
    <div className="co-blank">
      <h2>Hi{name ? `, ${name.split(' ')[0]}` : ''}</h2>
      <p>{visitor ? 'Choose someone to see who they are, or a window to look around the office.' : need ? `${need} ${need === 1 ? 'thing waits' : 'things wait'} for your decision.` : 'Nothing waits for you. Who would you like to talk to?'}</p>
      <div className="co-chips">
        {first.map((p) => (
          <button key={p.id} type="button" className="co-chip" onClick={() => go(opensOnTap(s.me?.role), p.id)}>
            <Avatar appearance={p.appearance} size={36} offline={p.state.dot === 'off'} />
            <span>
              <b className="truncate">{p.name}</b>
              <small className="truncate">{s.replies[p.id] ? 'has answered you' : `${p.state.word} · ${p.title}`}</small>
            </span>
          </button>
        ))}
      </div>
      <div className="co-blank-more">
        {need > 0 && <button type="button" className="co-pill" onClick={() => go('notifications')}>Open the Inbox</button>}
        {!visitor && <button type="button" className="co-pill" onClick={() => go('tasks')}>Tasks</button>}
        <button type="button" className="co-pill" onClick={onFind}>Find anything <kbd>{MOD}K</kbd></button>
      </div>
    </div>
  );
}

export function ChatOffice({ phone = false }: { phone?: boolean } = {}) {
  const hand = usePhoneOffice(phone);
  const conn = useOffice((s) => s.conn);
  const ready = useOffice((s) => s.ready && !!s.settings);
  const panel = useOffice((s) => s.panel);
  const workstation = useOffice((s) => s.cameraMode === 'workstation' && !!s.workstationId);
  const prefs = usePrefs((p) => p.prefs);
  const prefsReady = usePrefs((p) => p.ready);
  const started = useRef(false);
  const team = useTeam();
  const windows = useWindows(phone);
  const [side, patchSide] = useSidePrefs();
  const hidden = side.hidden && !phone;
  const [finding, setFinding] = useState(false);
  const closeFind = useCallback(() => setFinding(false), []);
  const toggleSide = useCallback(() => patchSide({ hidden: !side.hidden }), [side.hidden]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    document.documentElement.classList.toggle('co-alone', hidden);
  }, [hidden]);
  // Ctrl/⌘ K finds anything, Ctrl/⌘ \\ hides the side bar. In a terminal the keys are the terminal's.
  useEffect(() => {
    if (!ready || phone) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || (e.target as HTMLElement)?.closest?.('.xterm')) return;
      if (e.key.toLowerCase() === 'k') (e.preventDefault(), setFinding((f) => !f));
      else if (e.key === '\\') (e.preventDefault(), toggleSide());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ready, phone, toggleSide]);
  useTheme(prefs.theme);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    document.documentElement.classList.add('co-page');
    loadPrefs();
    startConnection();
  }, []);
  // In front of the window and using it: what employees send stays off this person's Telegram (lib/here.ts).
  useEffect(startPush, []);
  useEffect(() => startHere((msg) => connection.send(msg), () => useOffice.getState().conn === 'online'), []);
  useEffect(() => {
    if (!ready) return;
    void loadAccounts();
    const leave = () => void api('POST', '/seen', {}).catch(() => undefined);
    window.addEventListener('beforeunload', leave);
    return () => window.removeEventListener('beforeunload', leave);
  }, [ready]);
  // Escape: out of a terminal, or Back / close the window in front (as in the office).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || (e.target as HTMLElement)?.closest?.('.xterm') || document.querySelector('[data-esc-first]')) return;
      const st = useOffice.getState();
      if (st.commandOpen) st.setCommandOpen(false);
      else if (st.cameraMode === 'workstation') st.leaveWorkstation();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useStart(conn, ready && prefsReady, 'page');
  if (conn === 'unauthorized') return <ChatEntrance />;
  if (!ready || !prefsReady)
    return (
      <div className="login">
        <div className="glass login-card col" style={{ visibility: starting() ? 'hidden' : undefined }}>
          <h1>ORCHFFICE</h1>
          <p className="muted">{conn === 'offline' ? 'Cannot reach the office. Retrying…' : 'Opening the office…'}</p>
        </div>
      </div>
    );
  return (
    <div className="co" data-chat-office>
      {hidden ? (
        <button type="button" className="co-tool co-show" onClick={() => patchSide({ hidden: false })} title={`Show the side bar (${MOD}\\)`} aria-label="Show the side bar">
          <SideGlyph />
        </button>
      ) : (
        <Sidebar phone={phone ? hand.view : undefined} team={team} windows={windows} prefs={side} patch={patchSide} onFind={() => setFinding(true)} />
      )}
      <main className="co-main">
        {conn !== 'online' && <div className="co-banner">Connection to the office lost — reconnecting…</div>}
        {!panel && !workstation && !phone && <Empty team={team} onFind={() => setFinding(true)} />}
      </main>
      <div className="co-layer">
        <PanelHost rootBack={phone ? hand.back : undefined} />
        {workstation && <Workstation />}
        <div className="notice-stack">
          <DoorBell />
        </div>
        <CommandBar />
        <Toasts />
        <ConfirmDialog />
        {finding && <Palette team={team} windows={windows.flatMap((g) => g.items)} onClose={closeFind} onToggleSide={toggleSide} />}
      </div>
      {phone && <PhoneTabs view={hand.view} onView={hand.setView} />}
    </div>
  );
}
