import { useState } from 'react';

/** How this person keeps the chat's side bar on this computer: hidden or not, by what the team is grouped, what is folded. */
export interface SidePrefs {
  hidden: boolean;
  by: 'state' | 'project';
  /** Only what differs from how a group starts is kept: true folded, false open. */
  folded: Record<string, boolean>;
}
const KEY = 'orch.chat-side';
const START: SidePrefs = { hidden: false, by: 'state', folded: {} };

function read(): SidePrefs {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<SidePrefs> | null;
    if (!kept || typeof kept !== 'object') return START;
    return { hidden: kept.hidden === true, by: kept.by === 'project' ? 'project' : 'state', folded: kept.folded && typeof kept.folded === 'object' ? kept.folded : {} };
  } catch {
    return START;
  }
}

export function useSidePrefs(): [SidePrefs, (patch: Partial<SidePrefs>) => void] {
  const [prefs, setPrefs] = useState(read);
  const patch = (p: Partial<SidePrefs>) =>
    setPrefs((now) => {
      const next = { ...now, ...p };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* a private window: kept until the page closes */
      }
      return next;
    });
  return [prefs, patch];
}
