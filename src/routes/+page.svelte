<script lang="ts">
import { useRegisterSW } from 'virtual:pwa-register/svelte';
const { updateServiceWorker } = useRegisterSW();
  import { onMount } from 'svelte';
  import { PLANET_ENERGY, getPlanetForDate, type Planet } from '$lib/planetary';
  import { todayLocalMidnight, dateKey } from '$lib/date';
  import {
    clearDay, loadDay, saveTasks, saveJournal, stampUpdated,
    getVersionCheckedAt, stampVersionCheckedAt,
    type Task, type JournalEntry
  } from '$lib/storage';

  const APP_VERSION = '0.1.1';

  const PLANET_COLOR: Record<Planet, string> = {
    Sun: 'bg-yellow-200',
    Moon: 'bg-blue-200',
    Mars: 'bg-red-200',
    Mercury: 'bg-teal-200',
    Jupiter: 'bg-green-200',
    Venus: 'bg-pink-200',
    Saturn: 'bg-neutral-300'
  };

  // Core date state
  let date = todayLocalMidnight();
  let key = dateKey(date);
  let planet: Planet = getPlanetForDate(date);

  // Tasks
  let tasks: Task[] = [];
  let newTask = '';

  // Journal (timestamped entries)
  let journal: JournalEntry[] = [];
  let journalDraft = '';
  let journalDirty = false;
  let legacyNotes = ''; // surfaced once if present for migration

  // Meta
  let contentLastUpdated: Date | null = null;
  let versionCheckedAt: Date | null = null;

let undoTimer: number | null = null;
let pendingDeletion: { entry: JournalEntry; index: number } | null = null;

function clearUndo() {
  if (undoTimer) {
    clearTimeout(undoTimer);
    undoTimer = null;
  }
  pendingDeletion = null;
}
  async function load() {
    const d = await loadDay(key);
    tasks = d.tasks;
    journal = d.journal ?? [];
    legacyNotes = d.legacyNotes ?? '';
    contentLastUpdated = d.lastUpdated;
    versionCheckedAt = await getVersionCheckedAt();
    journalDraft = '';
    journalDirty = false;
  }

  async function reloadMeta() {
    const d = await loadDay(key);
    contentLastUpdated = d.lastUpdated;
  }

  // --- Tasks
  async function addTask() {
    if (!newTask.trim()) return;
    tasks = [{ id: crypto.randomUUID(), text: newTask.trim(), done: false }, ...tasks];
    newTask = '';
    await saveTasks(key, tasks);
    await stampUpdated();
    await reloadMeta();
  }
  async function toggleTask(id: string) {
    tasks = tasks.map(t => t.id === id ? { ...t, done: !t.done } : t);
    await saveTasks(key, tasks);
    await stampUpdated();
    await reloadMeta();
  }
  async function removeTask(id: string) {
    tasks = tasks.filter(t => t.id !== id);
    await saveTasks(key, tasks);
    await stampUpdated();
    await reloadMeta();
  }

  // --- Journal
  function onJournalInput(v: string) {
    journalDraft = v;
    journalDirty = journalDraft.trim().length > 0;
  }
  async function saveJournalEntry() {
    const text = journalDraft.trim();
    if (!text) return;
    const entry: JournalEntry = { id: crypto.randomUUID(), ts: new Date().toISOString(), text };
    journal = [entry, ...journal]; // newest first
    await saveJournal(key, journal);
    await stampUpdated();
    journalDraft = '';
    journalDirty = false;
    await reloadMeta();
  }
async function deleteJournalEntry(id: string) {
  const index = journal.findIndex(j => j.id === id);
  if (index === -1) return;

  const entry = journal[index];

  // optimistic removal
  journal = [...journal.slice(0, index), ...journal.slice(index + 1)];
  await saveJournal(key, journal);
  await stampUpdated();
  await reloadMeta();

  // set undo window (7s)
  clearUndo();
  pendingDeletion = { entry, index };
  undoTimer = window.setTimeout(() => {
    // after 7s, finalize by clearing the pending marker
    pendingDeletion = null;
    undoTimer = null;
  }, 7000);
}

async function undoDelete() {
  if (!pendingDeletion) return;
  const { entry, index } = pendingDeletion;

  // reinsert at the original index (bound to current length)
  const idx = Math.min(index, journal.length);
  journal = [...journal.slice(0, idx), entry, ...journal.slice(idx)];
  await saveJournal(key, journal);
  await stampUpdated();
  await reloadMeta();

  clearUndo();
}
  // Reset day (tasks + journal)
  async function resetToday() {
    const confirmed = window.confirm('This will erase all tasks and journal entries for this date. Are you sure?');
    if (!confirmed) return;
    clearUndo();
    await clearDay(key);
    tasks = [];
    journal = [];
    legacyNotes = '';
    journalDraft = '';
    journalDirty = false;
    await reloadMeta();
  }

  function setDateFromInput(ymd: string) {
    const [y, m, d] = ymd.split('-').map(Number);
    clearUndo();
    const nd = new Date();
    nd.setFullYear(y, m - 1, d);
    nd.setHours(0, 0, 0, 0);
    date = nd;
    key = dateKey(date);
    planet = getPlanetForDate(date);
    load();
  }

  function rollAtMidnight() {
    const now = new Date();
    const next = new Date(now);
    next.setHours(24, 0, 0, 0);
    const ms = next.getTime() - now.getTime();
    setTimeout(() => {
      date = todayLocalMidnight();
      key = dateKey(date);
      planet = getPlanetForDate(date);
      load();
      rollAtMidnight();
    }, ms + 50);
  }

async function checkForUpdates() {
  updateServiceWorker(true);
}
  onMount(() => {
    load();
    rollAtMidnight();
  });
</script>

<svelte:head>
  <title>Planetary Day Planner</title>
</svelte:head>

<main class="min-h-screen bg-gradient-to-b from-neutral-50 to-neutral-100 p-6">
  <div class="mx-auto max-w-5xl space-y-6">
    <!-- Centered title -->
    <header class="flex items-center justify-center">
      <h1 class="text-2xl font-semibold text-center">Planetary Day Planner</h1>
    </header>

    <!-- Day header -->
    <h2 class="text-3xl text-fuchsia-600">Tailwind sanity check</h2>
    <section class="rounded-xl border bg-white p-5 shadow-sm">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div class="text-xl font-medium">Today</div>
          <div class="mt-1 text-neutral-600">
            {date.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' })}
          </div>
        </div>
        <div class="flex items-center gap-2">
          <input
            type="date"
            class="h-9 w-[180px] rounded-md border px-3 py-1 text-sm shadow-sm"
            bind:value={key}
            on:change={(e) => setDateFromInput((e.target as HTMLInputElement).value)}
          />
          <button class="rounded-md border px-3 py-1.5 text-sm" on:click={() => setDateFromInput(dateKey(todayLocalMidnight()))}>
            Today
          </button>
        </div>
      </div>

      <div class="mt-4 grid gap-4 sm:grid-cols-3">
        <div class={`rounded-xl p-4 shadow-inner ${PLANET_COLOR[planet]}`}>
          <div class="text-xs uppercase tracking-wide text-neutral-700">Planetary Day</div>
          <div class="mt-1 text-2xl font-semibold">{planet}</div>
        </div>
        <div class="col-span-2 rounded-xl border bg-white p-4">
          <div class="text-xs uppercase tracking-wide text-neutral-600">Energy of the Day</div>
          <p class="mt-1 text-neutral-800">{PLANET_ENERGY[planet]}</p>
        </div>
      </div>
    </section>

    <!-- Planner -->
    <section class="grid gap-6 md:grid-cols-3">
      <!-- Tasks -->
      <div class="rounded-xl border bg-white p-5 md:col-span-2">
        <div class="mb-3 flex items-center justify-between">
          <div class="text-lg font-medium">Today’s Plan</div>
        </div>

        <div class="mb-4 flex gap-2">
          <input
            class="h-10 w-full rounded-md border px-3 text-sm"
            placeholder="Add a task aligned to today’s energy…"
            bind:value={newTask}
            on:keydown={(e) => e.key === 'Enter' && addTask()}
          />
          <button class="rounded-md bg-black px-4 py-2 text-sm text-white" on:click={addTask}>Add</button>
        </div>

        <ul class="space-y-2">
          {#if tasks.length === 0}
            <li class="text-sm text-neutral-500">No tasks yet. Add your first one.</li>
          {/if}
          {#each tasks as t (t.id)}
            <li class="flex items-center justify-between rounded-lg border bg-white p-2">
              <label class="flex items-center gap-3">
                <input type="checkbox" class="h-4 w-4" checked={t.done} on:change={() => toggleTask(t.id)} />
                <span class={`text-sm ${t.done ? 'line-through text-neutral-400' : ''}`}>{t.text}</span>
              </label>
              <button class="rounded-md px-2 py-1 text-xs text-neutral-600 hover:bg-neutral-100" on:click={() => removeTask(t.id)}>
                Remove
              </button>
            </li>
          {/each}
        </ul>
      </div>

      <!-- Journal & Notes -->
      <div class="rounded-xl border bg-white p-5">
        <div class="flex items-center justify-between">
          <div class="text-lg font-medium">Journal & Notes</div>
          <div class="text-xs">
            {#if journalDirty}
              <span class="text-amber-700">Draft</span>
            {:else}
              <span class="text-green-700">Ready</span>
            {/if}
          </div>
        </div>

        {#if legacyNotes && journal.length === 0}
          <div class="mt-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
            You have older notes saved in a previous format. Paste them into a new entry if you want
            to keep them in the journal.
          </div>
        {/if}

 <textarea
  rows={6}
  class="mt-3 w-full rounded-md border p-3 text-sm"
  placeholder="Capture a moment, realization, or note…"
  bind:value={journalDraft}
  on:input={(e) => onJournalInput((e.target as HTMLTextAreaElement).value)}
></textarea>
        <div class="mt-3 flex items-center justify-between">
          <div class="text-xs text-neutral-500">Saved locally for {key}.</div>
          <button
            class="rounded-md border bg-white px-3 py-1.5 text-sm disabled:opacity-50"
            disabled={!journalDirty}
            on:click={saveJournalEntry}
          >
            Save entry
          </button>
        </div>

        <!-- Entries list -->
        <div class="mt-4 space-y-2">
          {#if journal.length === 0}
            <div class="text-sm text-neutral-500">No entries yet for {key}.</div>
          {:else}
            {#each journal as j (j.id)}
              <div class="rounded-lg border p-3">
                <div class="mb-1 flex items-center justify-between">
                  <div class="text-xs text-neutral-500">
                    {new Date(j.ts).toLocaleString()}
                  </div>
                  <button class="text-xs text-neutral-500 hover:underline" on:click={() => deleteJournalEntry(j.id)}>
                    Delete
                  </button>
                </div>
                <div class="whitespace-pre-wrap text-sm text-neutral-800">{j.text}</div>
              </div>
            {/each}
            {#if pendingDeletion}
  <div class="mt-2 flex items-center justify-between rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
    <span>Entry deleted.</span>
    <div class="flex items-center gap-3">
      <button class="underline" on:click={undoDelete}>Undo</button>
      <span class="text-[11px] text-neutral-500">Auto-dismisses in ~7s</span>
    </div>
  </div>
{/if}
          {/if}
        </div>
      </div>
    </section>

    <!-- Reset moved below tasks & journal, with confirm -->
    <div class="flex justify-end">
      <button
        class="mt-2 rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-sm text-red-700"
        on:click={resetToday}
      >
        Reset this day (tasks & journal)
      </button>
    </div>

    <!-- Footer: version info and "check for updates" -->
    <footer class="pt-4">
      <div class="text-center text-xs text-neutral-600">
        Planetary Day Planner · v{APP_VERSION}
        {#if contentLastUpdated}
          · Last updated: {contentLastUpdated.toLocaleString()}
        {/if}
        {#if versionCheckedAt}
          · Last checked: {versionCheckedAt.toLocaleString()}
        {:else}
          · Not checked yet
        {/if}
        · <button class="underline" on:click={checkForUpdates}>Check for updates</button>
      </div>
    </footer>
  </div>
</main>