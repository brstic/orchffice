# Chat view: the office without the 3D room

_Built on 2026-12-17 on the owner's request: "on the office's address let me sign in to a chat version of this office — a
sidebar on the left, looking like Rent, but with every setting of the office as here, absolutely all of it, and it
should be like Rent, a chat interface."_

`https://<the office's address>/chat` opens the same office as `/`, signed in the same way, with the same API, the same
live connection and **the same windows** — only the 3D room is left out. Code: `apps/desktop/src/chat/` (`ChatOffice.tsx`,
`chat.css`, `chat-team.ts`, `Palette.tsx`, `side-prefs.ts`); the server serves the office's page at `/chat` (`server.ts`, beside the Rent and embed
doors), and the door lets `/chat` through (`door.ts`, `ALLOWED`).

## What is on the page

- **The side bar (left)**: the office's name and how many work there, **3D** (back to the room) and a button that
  **hides the side bar** (Ctrl/⌘ `\`; a button in the corner brings it back). **New task** and **Inbox** (with the number of
  what waits for a decision, the same count as the office's bar). **Search**: people by name, title or project, and windows
  by name (every word, any order, accents ignored — "ceda" finds Čeda).
  **The team under headings**: *Needs someone*, *At work*, *Away*, or by project (*By project* / *By state*, beside the
  first heading). A heading folds. A line is a face, a dot, what they are doing and their title, or their **new answer**
  with a mark (cleared when the conversation is read). Under the team, **every window of the office's menu** in the
  menu's own groups (Work open, the others folded until opened; the one holding the open window is always open),
  filtered for the role exactly as the menu is (`mayOpenPanel`; *My work* and *My room* only for a member, *Arcade* only
  once it stands). At the bottom: who is signed in and a menu — Settings, the office in 3D, and Sign out (for a member;
  the office's own computer has no session to end). Hidden, grouping and what is folded are kept in this browser
  (`side-prefs.ts`, `orch.chat-side`).
- **Ctrl/⌘ K** (`Palette.tsx`): go to a person, a window, a task, a project, or do something — New task, tell the office
  what to do (the command bar), the theme, 3D — by typing; ↑ ↓ and Enter, Esc closes. Whoever is *called* what was
  typed comes first; whoever only works as that, or on that, comes last. *Keyboard shortcuts* lists the keys. It searches
  what the page already holds, and lists only what this person may open. In a terminal the keys stay the terminal's.
- **Beside it**: the conversation with whoever was chosen — the office's own Talk window — or whichever window was
  opened, filling the room right of the side bar instead of floating over the 3D. A window opened from inside one (a
  profile, a task) stacks with **Back** as in the office. **Take the keyboard / Open terminal** opens the desk's terminal
  (the office's `Workstation`) in the same place; Escape leaves it. With nothing open: a greeting, what waits, four
  people to begin with (those who answered first).
- **The conversation** is one column of at most 760 px in the middle. What an employee says is plain text on the page,
  with their face at its beginning; what a person says is a soft bubble on the right. Code is dark in both themes. Over
  the message box a tab says who answers and on which model; at its right, the task in hand and how many tokens the
  conversation holds, where known. What is the same in the 3D office's Talk — Copy, folded updates, the way back
  down, the first words — is in [UI.md](UI.md), "Talk".
- **Colours and letters are the office's** (`redesign.css`), by day and by night; `chat.css` only arranges.
- **Signed out**, `/chat` shows the office's own door (members sign in with name and password; *I have an owner
  token*); after signing in the page stays at `/chat`. Where there is no door (the office's own computer) the owner
  token is asked for, as at `/`.
- From the office: the menu finds **Chat view** (type "chat view", "sidebar", "2d").

## What it is not

- **Not a second set of rules.** Every request is the office's own (`/api`, `/ws/client`) with this person's own
  credential; roles, the high-risk gate, what a member sees of the others — all as in the office. Nothing was added on
  the server but the page's address.
- **On a phone it is laid out differently**, at `/` and at `/chat`: one thing at a time, a row at the bottom
  ([PHONE.md](PHONE.md)).
- **Not the room**: no walking, office chat out loud, whip, radio from where one stands, city — those are of the 3D
  room. The Hi-fi and TV windows are there; the office's sound plays only in the 3D office.

## Tests

- `apps/desktop/test/chat-team.test.ts` — who is listed, and finding by words without accents.
- `tests/e2e/80-chat-page.test.ts` — `/chat` (and `/chat/`) is the office's page with `<base href="/">`, at the office's
  own address and through the door; a phone gets the same page.
- Looked at in a browser on a development office (2026-12-17): the owner's side bar, Talk with an employee (a message
  sent and the answer shown), Settings, the Tasks board, an employee's terminal; a colleague's side bar (the windows a
  colleague may open); signing in at `/chat` with a member's name and password, staying at `/chat`.
- `apps/desktop/test/talk-fold.test.ts` — folded updates: nothing said is folded, nothing is lost, never over midnight.
- The look of 2027-01-02, on a development office in a browser: an owner at 1440, 1024, 768 and as a phone at 390 px, in
  both themes (the conversation with a table and code, Ctrl K, the side bar hidden, Tasks, Settings, Inbox); a visitor's
  Ctrl K and a colleague's first page at 1280. Not looked at: Safari and Firefox, a real phone.
