import { SaveEnvelope, SaveSlotSummary, WorldState } from './types';

export const CURRENT_SCHEMA_VERSION = 1;
export const SAVE_SLOT_IDS = [1, 2, 3, 4, 5] as const;
export const AUTOSAVE_SLOT_ID = 0;

const STORAGE_PREFIX = 'rise_of_nations_vn1990_slot_';

/**
 * Deterministic FNV-1a 32-bit checksum for save corruption detection.
 */
export function computeChecksum(payload: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function createSaveEnvelope(state: WorldState, slotId: number): SaveEnvelope {
  const player = state.nations[state.playerNationId];
  const playerPopK = Object.values(state.provinces)
    .filter((p) => p.nationId === state.playerNationId)
    .reduce((acc, p) => acc + p.population.children + p.population.working + p.population.elderly, 0);

  const normalizedState: WorldState = {
    ...state,
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };
  const summary: SaveSlotSummary = {
    slotId,
    isAutosave: slotId === AUTOSAVE_SLOT_ID,
    savedAt: new Date().toISOString(),
    nationName: player ? player.name : { vi: 'Việt Nam', en: 'Vietnam' },
    year: state.year,
    month: state.month,
    gdp: player ? player.gdp : 0,
    treasury: player ? player.treasury : 0,
    populationM: Number((playerPopK / 1000).toFixed(2)),
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };

  const checksum = computeChecksum(JSON.stringify({ summary, state: normalizedState }));

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    slotId,
    savedAt: summary.savedAt,
    checksum,
    summary,
    state: normalizedState,
  };
}

/**
 * Migrates older save schemas forward safely without data loss.
 */
export function migrateWorldState(rawState: WorldState): WorldState {
  const migrated = { ...rawState };
  if (!migrated.schemaVersion || migrated.schemaVersion < CURRENT_SCHEMA_VERSION) {
    migrated.schemaVersion = CURRENT_SCHEMA_VERSION;
  }
  if (!Array.isArray(migrated.notifications)) migrated.notifications = [];
  if (!Array.isArray(migrated.tradeOffers)) migrated.tradeOffers = [];
  if (!Array.isArray(migrated.eventHistory)) migrated.eventHistory = [];
  return migrated;
}

export function validateAndDeserializeEnvelope(
  rawJson: string,
): { ok: true; envelope: SaveEnvelope } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<SaveEnvelope>;
    if (!parsed || typeof parsed !== 'object' || !parsed.state || !parsed.checksum || !parsed.summary) {
      return { ok: false, error: 'Missing required save fields' };
    }
    const recomputed = computeChecksum(JSON.stringify({ summary: parsed.summary, state: parsed.state }));
    if (recomputed !== parsed.checksum) {
      return { ok: false, error: 'Checksum mismatch — save data corrupted' };
    }
    if (!parsed.state.nations || !parsed.state.provinces || !parsed.state.playerNationId) {
      return { ok: false, error: 'Incomplete world state structure' };
    }
    const migratedState = migrateWorldState(parsed.state);
    const updatedSummary = { ...parsed.summary, schemaVersion: CURRENT_SCHEMA_VERSION };
    return {
      ok: true,
      envelope: {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        slotId: parsed.slotId ?? 1,
        savedAt: parsed.savedAt ?? new Date().toISOString(),
        checksum: computeChecksum(JSON.stringify({ summary: updatedSummary, state: migratedState })),
        summary: updatedSummary,
        state: migratedState,
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON' };
  }
}

export function saveGameToSlot(
  state: WorldState,
  slotId: number,
  storage: Pick<Storage, 'setItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined,
): { ok: boolean; summary?: SaveSlotSummary; error?: string } {
  if (!storage) return { ok: false, error: 'Storage unavailable' };
  try {
    const envelope = createSaveEnvelope(state, slotId);
    storage.setItem(`${STORAGE_PREFIX}${slotId}`, JSON.stringify(envelope));
    return { ok: true, summary: envelope.summary };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Save failed' };
  }
}

export function loadGameFromSlot(
  slotId: number,
  storage: Pick<Storage, 'getItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined,
): { ok: true; state: WorldState; summary: SaveSlotSummary } | { ok: false; error: string } {
  if (!storage) return { ok: false, error: 'Storage unavailable' };
  const raw = storage.getItem(`${STORAGE_PREFIX}${slotId}`);
  if (!raw) return { ok: false, error: 'Empty slot' };
  const res = validateAndDeserializeEnvelope(raw);
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, state: res.envelope.state, summary: res.envelope.summary };
}

export function deleteSaveSlot(
  slotId: number,
  storage: Pick<Storage, 'removeItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined,
): void {
  if (!storage) return;
  storage.removeItem(`${STORAGE_PREFIX}${slotId}`);
}

export function listSaveSlots(
  storage: Pick<Storage, 'getItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined,
): Array<SaveSlotSummary | null> {
  const allSlots = [AUTOSAVE_SLOT_ID, ...SAVE_SLOT_IDS];
  return allSlots.map((slotId) => {
    if (!storage) return null;
    const raw = storage.getItem(`${STORAGE_PREFIX}${slotId}`);
    if (!raw) return null;
    const res = validateAndDeserializeEnvelope(raw);
    if (!res.ok) {
      return {
        slotId,
        isAutosave: slotId === AUTOSAVE_SLOT_ID,
        savedAt: '',
        nationName: { vi: 'Dữ liệu lỗi', en: 'Corrupted Save' },
        year: 0,
        month: 0,
        gdp: 0,
        treasury: 0,
        populationM: 0,
        schemaVersion: 0,
        corrupted: true,
      };
    }
    return res.envelope.summary;
  });
}
