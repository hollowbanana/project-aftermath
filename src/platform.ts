const memoryStore = new Map<string, string>();

export async function saveBestRound(round: number): Promise<void> {
  const key = 'project_aftermath_best_round';
  const prev = await loadBestRound();
  if (round <= prev) return;
  const val = String(round);
  memoryStore.set(key, val);
  try {
    if (window.pillowfort?.storage?.setItem) {
      await window.pillowfort.storage.setItem(key, val);
      return;
    }
    window.localStorage.setItem(key, val);
  } catch {
    // Fallback already stored in memoryStore
  }
}

export async function loadBestRound(): Promise<number> {
  const key = 'project_aftermath_best_round';
  try {
    if (window.pillowfort?.storage?.getItem) {
      const v = await Promise.race([
        Promise.resolve(window.pillowfort.storage.getItem(key)),
        new Promise<null>((r) => setTimeout(() => r(null), 200)),
      ]);
      if (v != null) return Math.max(0, parseInt(v, 10) || 0);
    }
    const local = window.localStorage.getItem(key);
    if (local != null) return Math.max(0, parseInt(local, 10) || 0);
  } catch {
    // Sandboxed iframe localStorage fallback
  }
  return Math.max(0, parseInt(memoryStore.get(key) || '0', 10) || 0);
}

const SETTINGS_KEY = 'project_aftermath_settings_v1';

export function saveSettingsJson(json: string): void {
  memoryStore.set(SETTINGS_KEY, json);
  try {
    window.localStorage.setItem(SETTINGS_KEY, json);
  } catch {
    // Ignore sandboxed iframe SecurityError
  }
  try {
    if (window.pillowfort?.storage?.setItem) {
      Promise.resolve(window.pillowfort.storage.setItem(SETTINGS_KEY, json)).catch(() => {});
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadSettingsJsonSync(): string | null {
  try {
    const local = window.localStorage.getItem(SETTINGS_KEY);
    if (local) return local;
  } catch {
    // Sandboxed iframe localStorage fallback
  }
  return memoryStore.get(SETTINGS_KEY) ?? null;
}

export async function loadSettingsJsonAsync(): Promise<string | null> {
  const sync = loadSettingsJsonSync();
  if (sync) return sync;
  try {
    if (window.pillowfort?.storage?.getItem) {
      const v = await Promise.race([
        Promise.resolve(window.pillowfort.storage.getItem(SETTINGS_KEY)),
        new Promise<null>((r) => setTimeout(() => r(null), 200)),
      ]);
      if (v) {
        memoryStore.set(SETTINGS_KEY, v);
        return v;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

const BLACKBOX_LORE_KEY = 'project_aftermath_blackbox_lore_v1';

export function saveBlackboxLoreUnlocked(): void {
  memoryStore.set(BLACKBOX_LORE_KEY, '1');
  try {
    window.localStorage.setItem(BLACKBOX_LORE_KEY, '1');
  } catch {
    // Ignore sandboxed iframe SecurityError
  }
  try {
    if (window.pillowfort?.storage?.setItem) {
      Promise.resolve(window.pillowfort.storage.setItem(BLACKBOX_LORE_KEY, '1')).catch(() => {});
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadBlackboxLoreUnlockedSync(): boolean {
  try {
    if (window.localStorage.getItem(BLACKBOX_LORE_KEY) === '1') return true;
  } catch {
    // Ignore sandboxed iframe SecurityError
  }
  return memoryStore.get(BLACKBOX_LORE_KEY) === '1';
}

export async function loadBlackboxLoreUnlockedAsync(): Promise<boolean> {
  if (loadBlackboxLoreUnlockedSync()) return true;
  try {
    if (window.pillowfort?.storage?.getItem) {
      const v = await Promise.race([
        Promise.resolve(window.pillowfort.storage.getItem(BLACKBOX_LORE_KEY)),
        new Promise<null>((r) => setTimeout(() => r(null), 200)),
      ]);
      if (v === '1') {
        memoryStore.set(BLACKBOX_LORE_KEY, '1');
        return true;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return false;
}

export interface GenesisCompletionRecord {
  completed: boolean;
  badgeId: string;
  badgeLabel: string;
  loreUnlocked: boolean;
  loreTitle: string;
  loreBody: string;
  completionsCount: number;
  firstCompletedAt: number | null;
  lastOutcome: 'complete_story' | 'continue_survival' | null;
  lastMatchId: string | null;
  rewardedMatchIds: string[];
  matchRecords: Array<{
    matchId: string;
    outcome: 'complete_story' | 'continue_survival';
    round: number;
    playerCount: number;
    completedAt: number;
  }>;
}

const GENESIS_COMPLETION_KEY = 'project_aftermath_genesis_completion_v1';

export function createDefaultGenesisCompletionRecord(): GenesisCompletionRecord {
  return {
    completed: false,
    badgeId: 'protocol_genesis_completed',
    badgeLabel: 'PROTOCOL: GENESIS: COMPLETED',
    loreUnlocked: false,
    loreTitle: 'CHIMERA-0 FINAL ARCHIVE // SUB-LEVEL ZERO',
    loreBody:
      'Following the neutralization of Dr. Aris Thorne (ASCENDANT) and stabilization of the Central Containment Pylon, Julian decrypted the final CHIMERA-0 containment ledger. Compound X-09 and X-12 directives were permanently archived, Vance stabilized under containment recovery, and Sub-Level Zero was locked down.',
    completionsCount: 0,
    firstCompletedAt: null,
    lastOutcome: null,
    lastMatchId: null,
    rewardedMatchIds: [],
    matchRecords: [],
  };
}

function normalizeGenesisRecord(raw: unknown): GenesisCompletionRecord {
  const def = createDefaultGenesisCompletionRecord();
  if (!raw || typeof raw !== 'object') return def;
  const r = raw as Partial<GenesisCompletionRecord>;
  return {
    ...def,
    completed: Boolean(r.completed),
    loreUnlocked: Boolean(r.loreUnlocked || r.completed),
    completionsCount: Number.isFinite(r.completionsCount) ? Math.max(0, Number(r.completionsCount)) : 0,
    firstCompletedAt: Number.isFinite(r.firstCompletedAt) ? Number(r.firstCompletedAt) : null,
    lastOutcome:
      r.lastOutcome === 'complete_story' || r.lastOutcome === 'continue_survival'
        ? r.lastOutcome
        : null,
    lastMatchId: typeof r.lastMatchId === 'string' ? r.lastMatchId : null,
    rewardedMatchIds: Array.isArray(r.rewardedMatchIds)
      ? r.rewardedMatchIds.filter((x): x is string => typeof x === 'string').slice(-32)
      : [],
    matchRecords: Array.isArray(r.matchRecords)
      ? r.matchRecords
          .filter(
            (m): m is GenesisCompletionRecord['matchRecords'][number] =>
              Boolean(m) &&
              typeof m === 'object' &&
              typeof m.matchId === 'string' &&
              (m.outcome === 'complete_story' || m.outcome === 'continue_survival')
          )
          .slice(-20)
      : [],
  };
}

export function saveGenesisCompletionRecord(record: GenesisCompletionRecord): void {
  const json = JSON.stringify(record);
  memoryStore.set(GENESIS_COMPLETION_KEY, json);
  try {
    window.localStorage.setItem(GENESIS_COMPLETION_KEY, json);
  } catch {
    // Ignore sandboxed iframe SecurityError
  }
  try {
    if (window.pillowfort?.storage?.setItem) {
      Promise.resolve(window.pillowfort.storage.setItem(GENESIS_COMPLETION_KEY, json)).catch(() => {});
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadGenesisCompletionRecordSync(): GenesisCompletionRecord {
  try {
    const local = window.localStorage.getItem(GENESIS_COMPLETION_KEY);
    if (local) {
      const parsed = normalizeGenesisRecord(JSON.parse(local));
      memoryStore.set(GENESIS_COMPLETION_KEY, JSON.stringify(parsed));
      return parsed;
    }
  } catch {
    // Sandboxed iframe fallback
  }
  const mem = memoryStore.get(GENESIS_COMPLETION_KEY);
  if (mem) {
    try {
      return normalizeGenesisRecord(JSON.parse(mem));
    } catch {
      // Fallback to default
    }
  }
  return createDefaultGenesisCompletionRecord();
}

export async function loadGenesisCompletionRecordAsync(): Promise<GenesisCompletionRecord> {
  const syncRec = loadGenesisCompletionRecordSync();
  if (syncRec.completed) return syncRec;
  try {
    if (window.pillowfort?.storage?.getItem) {
      const v = await Promise.race([
        Promise.resolve(window.pillowfort.storage.getItem(GENESIS_COMPLETION_KEY)),
        new Promise<null>((r) => setTimeout(() => r(null), 200)),
      ]);
      if (v) {
        const parsed = normalizeGenesisRecord(JSON.parse(v));
        memoryStore.set(GENESIS_COMPLETION_KEY, JSON.stringify(parsed));
        return parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return syncRec;
}


