import { CHARACTER_CLASSES } from '../data/classes.js';
import { WORLD_MAP } from '../data/worldData.js';

export const SAVE_KEY = 'the_lost_kingdom_save';
export const SETTINGS_KEY = 'the_lost_kingdom_settings';
export const SAVE_VERSION = 1;

export const DEFAULT_SETTINGS = {
  sfxEnabled: true,
  musicEnabled: true,
  volume: 0.65,
  showMinimap: true,
  touchControls: 'auto',
};

export class SaveSystem {
  static loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_SETTINGS, ...parsed };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  static saveSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...DEFAULT_SETTINGS, ...settings }));
    } catch {
      // Ignore storage quota errors on settings
    }
  }

  static hasSave() {
    return SaveSystem.getSaveSummary() !== null;
  }

  static getSaveSummary() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || !data.className || !CHARACTER_CLASSES[data.className]) {
        return null;
      }
      return {
        version: data.version || 1,
        name: String(data.name || 'Adventurer'),
        className: data.className,
        level: Number(data.level || 1),
        currentLocation: WORLD_MAP[data.currentLocation] ? data.currentLocation : 'Village',
        gold: Number(data.gold ?? 0),
        health: Number(data.health ?? 100),
        maxHealth: Number(data.maxHealth ?? 100),
        savedAt: data.savedAt || null,
        kingdomRestored: Array.isArray(data.storyFlags) && data.storyFlags.includes('Kingdom Restored'),
      };
    } catch {
      return null;
    }
  }

  static serialize(gameState) {
    const p = gameState.player;
    const discoveredObjects = {};
    for (const [loc, setOrArr] of Object.entries(p.discoveredObjects || {})) {
      discoveredObjects[loc] = Array.from(setOrArr);
    }
    return {
      version: SAVE_VERSION,
      savedAt: new Date().toISOString(),
      name: p.name,
      className: p.className,
      health: p.health,
      maxHealth: p.maxHealth,
      mana: p.mana,
      maxMana: p.maxMana,
      gold: p.gold,
      level: p.level,
      xp: p.xp,
      attackPower: p.attackPower,
      speed: p.speed,
      inventory: { ...p.inventory },
      equipment: {
        weapon: p.equipment?.weapon || null,
        armour: p.equipment?.armour || null,
      },
      discoveredLocations: Array.from(p.discoveredLocations || ['Village']),
      discoveredObjects,
      defeatedEnemies: Array.from(p.defeatedEnemies || []),
      completedPuzzles: Array.from(p.completedPuzzles || []),
      completedQuests: Array.from(p.completedQuests || []),
      activeQuests: Array.from(p.activeQuests || []),
      questItems: Array.from(p.questItems || []),
      storyFlags: Array.from(p.storyFlags || []),
      currentLocation: gameState.currentLocation || 'Village',
      inCastleInterior: Boolean(gameState.inCastleInterior && gameState.currentLocation === 'Castle'),
      playerTile: gameState.playerTile || null,
    };
  }

  static save(gameState) {
    try {
      const payload = SaveSystem.serialize(gameState);
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      return { ok: true, data: payload };
    } catch (err) {
      return { ok: false, error: err?.message || 'Failed to write save data.' };
    }
  }

  static load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) {
        return { ok: false, error: 'No saved game was found.' };
      }
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') {
        return { ok: false, error: 'Save file is corrupted.' };
      }
      const migrated = SaveSystem.migrate(data);
      if (!CHARACTER_CLASSES[migrated.className]) {
        return { ok: false, error: 'Invalid character class in save data.' };
      }
      return { ok: true, data: migrated };
    } catch (err) {
      return { ok: false, error: `Could not load save file: ${err?.message || 'Corrupted JSON'}` };
    }
  }

  static migrate(raw) {
    // Support future or legacy Python-style snake_case keys gracefully
    const className = raw.className || raw.class || 'Warrior';
    const cls = CHARACTER_CLASSES[className] || CHARACTER_CLASSES.Warrior;
    const discoveredObjects = {};
    const rawObjs = raw.discoveredObjects || raw.discovered_objects || {};
    if (rawObjs && typeof rawObjs === 'object') {
      for (const [k, v] of Object.entries(rawObjs)) {
        if (Array.isArray(v)) discoveredObjects[k] = v;
      }
    }
    const loc = raw.currentLocation || raw.current_location || 'Village';
    return {
      version: SAVE_VERSION,
      savedAt: raw.savedAt || null,
      name: String(raw.name || 'Adventurer'),
      className: cls.name,
      health: Math.max(1, Number(raw.health ?? cls.health)),
      maxHealth: Math.max(1, Number(raw.maxHealth ?? raw.max_health ?? cls.maxHealth)),
      mana: Math.max(0, Number(raw.mana ?? cls.mana)),
      maxMana: Math.max(0, Number(raw.maxMana ?? raw.max_mana ?? cls.maxMana)),
      gold: Math.max(0, Number(raw.gold ?? cls.gold)),
      level: Math.max(1, Number(raw.level ?? 1)),
      xp: Math.max(0, Number(raw.xp ?? 0)),
      attackPower: Math.max(1, Number(raw.attackPower ?? raw.attack_power ?? cls.attackPower)),
      speed: Math.max(1, Number(raw.speed ?? cls.speed)),
      inventory: raw.inventory && typeof raw.inventory === 'object' ? { ...raw.inventory } : {},
      equipment: {
        weapon: raw.equipment?.weapon || null,
        armour: raw.equipment?.armour || null,
      },
      discoveredLocations: Array.isArray(raw.discoveredLocations || raw.discovered_locations)
        ? (raw.discoveredLocations || raw.discovered_locations)
        : ['Village'],
      discoveredObjects,
      defeatedEnemies: Array.isArray(raw.defeatedEnemies || raw.defeated_enemies)
        ? (raw.defeatedEnemies || raw.defeated_enemies)
        : [],
      completedPuzzles: Array.isArray(raw.completedPuzzles || raw.completed_puzzles)
        ? (raw.completedPuzzles || raw.completed_puzzles)
        : [],
      completedQuests: Array.isArray(raw.completedQuests || raw.completed_quests)
        ? (raw.completedQuests || raw.completed_quests)
        : [],
      activeQuests: Array.isArray(raw.activeQuests || raw.active_quests)
        ? (raw.activeQuests || raw.active_quests)
        : [],
      questItems: Array.isArray(raw.questItems || raw.quest_items)
        ? (raw.questItems || raw.quest_items)
        : [],
      storyFlags: Array.isArray(raw.storyFlags || raw.story_flags)
        ? (raw.storyFlags || raw.story_flags)
        : [],
      currentLocation: WORLD_MAP[loc] ? loc : 'Village',
      playerTile: raw.playerTile || null,
    };
  }

  static deleteSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
      // Clear any legacy/auxiliary keys if present
      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('the_lost_kingdom_') && k !== SETTINGS_KEY) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      return true;
    } catch {
      return false;
    }
  }
}
