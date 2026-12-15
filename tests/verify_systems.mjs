import assert from 'node:assert/strict';
import { GameState } from '../src/systems/GameState.js';
import { SaveSystem, SAVE_KEY } from '../src/systems/SaveSystem.js';
import { ENEMY_DATA, FIXED_ENEMIES } from '../src/data/enemies.js';
import { WORLD_MAP } from '../src/data/worldData.js';
import { PUZZLES } from '../src/data/puzzles.js';
import { INVESTIGATION_OBJECTS } from '../src/data/investigation.js';

// Mock localStorage for Node verification
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  key: (i) => Array.from(store.keys())[i] ?? null,
  get length() {
    return store.size;
  },
};

// 1. Character exact starting stats
for (const [cls, expected] of [
  ['Warrior', { hp: 150, gold: 50, atk: 30, spd: 20, mp: 30 }],
  ['Mage', { hp: 90, gold: 100, atk: 40, spd: 15, mp: 60 }],
  ['Archer', { hp: 110, gold: 75, atk: 35, spd: 30, mp: 40 }],
]) {
  const gs = new GameState();
  gs.initNewGame('Hero', cls);
  assert.equal(gs.player.health, expected.hp);
  assert.equal(gs.player.gold, expected.gold);
  assert.equal(gs.getEffectiveAttack(), expected.atk);
  assert.equal(gs.getEffectiveSpeed(), expected.spd);
  assert.equal(gs.player.maxMana, expected.mp);
}

// 2. World connections & Dungeon lock
assert.deepEqual(WORLD_MAP.Village, { North: 'Mountains', East: 'Castle', West: 'Forest', South: 'River' });
assert.deepEqual(WORLD_MAP.Forest, { East: 'Village', South: 'Cave' });
assert.deepEqual(WORLD_MAP.River, { North: 'Village', South: 'Dungeon' });
assert.deepEqual(WORLD_MAP.Mountains, { South: 'Village' });
assert.deepEqual(WORLD_MAP.Castle, { West: 'Village' });
assert.deepEqual(WORLD_MAP.Cave, { North: 'Forest' });
assert.deepEqual(WORLD_MAP.Dungeon, { North: 'River' });

const gs = new GameState();
gs.initNewGame('Alden', 'Warrior');
assert.equal(gs.travelTo('Dungeon').ok, false, 'Dungeon must remain locked initially');
gs.player.questItems.add('Forest Sigil');
gs.player.questItems.add('River Crystal');
gs.player.questItems.add('Mountain Core');
assert.equal(gs.travelTo('Dungeon').ok, false, 'Dungeon must remain locked without Castle Key');
gs.player.questItems.add('Castle Key');
assert.equal(gs.travelTo('Dungeon').ok, true, 'Dungeon unlocks with all 4 items');

// 2b. Random bonus enemy spawn logic (safe zones vs 10% wild zone rate)
assert.equal(gs.rollRandomWildEnemy('Village'), null);
assert.equal(gs.rollRandomWildEnemy('Castle'), null);
const origRand = Math.random;
try {
  Math.random = () => 0.15;
  assert.equal(gs.rollRandomWildEnemy('Forest'), null, 'Does not spawn above 10% threshold');
  Math.random = () => 0.05;
  const bonus = gs.rollRandomWildEnemy('Forest');
  assert.ok(bonus && bonus.key && bonus.key !== 'forest_guardian', '10% roll spawns a non-boss wild enemy');
} finally {
  Math.random = origRand;
}

// 3. All 22 enemies & 8 puzzles & 21 investigation objects present
const totalEnemies = Object.values(ENEMY_DATA).reduce((acc, l) => acc + l.length, 0);
assert.equal(totalEnemies, 22);
const totalFixed = Object.values(FIXED_ENEMIES).reduce((acc, l) => acc + l.length, 0);
assert.equal(totalFixed, 22);
const totalPuzzles = Object.values(PUZZLES).reduce((acc, l) => acc + l.length, 0);
assert.equal(totalPuzzles, 8);
const totalObjects = Object.values(INVESTIGATION_OBJECTS).reduce((acc, l) => acc + l.length, 0);
assert.equal(totalObjects, 21);

// 4. Progression chain: Quests, Puzzles, Boss gating, Save, Load, Delete, Clean New Game
const run = new GameState();
run.initNewGame('Lyra', 'Mage');
assert.equal(run.startQuest('The First Relic'), true);
assert.equal(run.getAvailableFixedEnemies('Forest').includes('forest_guardian'), false);
assert.equal(run.attemptPuzzle('Forest', 'Ancient Runes', 'wrong').wrongAnswer, true);
assert.equal(run.attemptPuzzle('Forest', 'Ancient Runes', 'moon').solved, true);
assert.equal(run.getAvailableFixedEnemies('Forest').includes('forest_guardian'), true);

// Defeat forest_guardian -> Forest Sigil + Quest progression
const fg = run.createEnemyInstance('forest_guardian');
const vic1 = run.handleCombatVictory(fg, true);
assert.equal(vic1.reward, 'Forest Sigil');
assert.equal(run.player.completedQuests.has('The First Relic'), true);
assert.equal(run.player.activeQuests.has('Three Relics'), true);

// Save & Load verification
SaveSystem.save(run);
assert.equal(SaveSystem.hasSave(), true);
const loaded = SaveSystem.load();
assert.equal(loaded.ok, true);
const restored = new GameState(loaded.data);
assert.equal(restored.player.name, 'Lyra');
assert.equal(restored.player.className, 'Mage');
assert.equal(restored.player.questItems.has('Forest Sigil'), true);
assert.equal(restored.player.defeatedEnemies.has('forest_guardian'), true);
assert.equal(restored.player.completedPuzzles.has('Ancient Runes'), true);

// Delete Save verification
SaveSystem.deleteSave();
assert.equal(SaveSystem.hasSave(), false);
assert.equal(localStorage.getItem(SAVE_KEY), null);

// New game has zero leak from previous game
const fresh = new GameState();
fresh.initNewGame('Robin', 'Archer');
assert.equal(fresh.player.name, 'Robin');
assert.equal(fresh.player.questItems.size, 0);
assert.equal(fresh.player.activeQuests.size, 0);
assert.equal(fresh.player.completedPuzzles.size, 0);
assert.equal(fresh.player.defeatedEnemies.size, 0);
assert.deepEqual(Object.keys(fresh.player.discoveredObjects), []);

console.log('ALL SYSTEM VERIFICATION CHECKS PASSED!');
