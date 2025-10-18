import { get, set, del, keys } from 'idb-keyval';

export type Task = { id: string; text: string; done: boolean };
export type JournalEntry = { id: string; ts: string; text: string }; // ISO timestamp

const K = {
  tasks: (key: string) => `lpdb.v0.tasks.${key}`,
  // legacy notes key (single big text); we won't use it going forward but we’ll read it for migration
  notes: (key: string) => `lpdb.v0.notes.${key}`,
  // new per-day journal collection
  journal: (key: string) => `lpdb.v0.journal.${key}`,
  lastUpdated: 'lpdb.v0.lastUpdated',
  versionCheckedAt: 'lpdb.v0.versionCheckedAt',
};

export async function loadDay(key: string) {
  const tasks = (await get(K.tasks(key))) as Task[] | undefined;
  const journal = (await get(K.journal(key))) as JournalEntry[] | undefined;

  // Migration: if old single "notes" exists but no journal yet, return it as a first entry (not persisted until user saves)
  const legacyNotes = (await get(K.notes(key))) as string | undefined;

  const lastUpdatedISO = (await get(K.lastUpdated)) as string | undefined;
  return {
    tasks: tasks ?? [],
    // present journal array (empty if none)
    journal: journal ?? [],
    // an optional one-time legacy blob callers can surface (we won’t save it back automatically)
    legacyNotes: legacyNotes ?? '',
    lastUpdated: lastUpdatedISO ? new Date(lastUpdatedISO) : null,
  };
}

export async function saveTasks(key: string, tasks: Task[]) {
  await set(K.tasks(key), tasks);
}

export async function saveJournal(key: string, entries: JournalEntry[]) {
  await set(K.journal(key), entries);
}

export async function stampUpdated() {
  await set(K.lastUpdated, new Date().toISOString());
}

export async function clearDay(key: string) {
  await del(K.tasks(key));
  await del(K.journal(key));
  // keep legacy notes around? we’ll clear it too for consistency:
  await del(K.notes(key));
  await stampUpdated();
}

// Version check stamps (unchanged)
export async function getVersionCheckedAt(): Promise<Date | null> {
  const iso = (await get(K.versionCheckedAt)) as string | undefined;
  return iso ? new Date(iso) : null;
}
export async function stampVersionCheckedAt() {
  await set(K.versionCheckedAt, new Date().toISOString());
}

// (We removed listDatesWithContent for now; History page will add a proper API later.)