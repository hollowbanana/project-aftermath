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

