import { CHARACTER_CLASSES } from '../data/classes.js';
import { ENEMY_DATA, FIXED_ENEMIES, BOSS_KEYS, BOSS_REWARDS, getEnemyDef } from '../data/enemies.js';
import { ITEMS, getItemDef } from '../data/items.js';
import { WORLD_MAP, AREA_META } from '../data/worldData.js';
import { PUZZLES } from '../data/puzzles.js';
import { INVESTIGATION_OBJECTS } from '../data/investigation.js';
import { QUEST_DEFS } from '../data/quests.js';
import { SaveSystem } from './SaveSystem.js';

export class GameState {
  constructor(initialData = null) {
    this.listeners = new Set();
    if (initialData) {
      this.loadFromData(initialData);
    } else {
      this.initNewGame('Adventurer', 'Warrior');
    }
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(event = 'update', payload = null) {
    for (const fn of this.listeners) {
      fn(event, payload, this);
    }
  }

  initNewGame(name, className) {
    const cls = CHARACTER_CLASSES[className] || CHARACTER_CLASSES.Warrior;
    this.player = {
      name: (name || '').trim() || 'Adventurer',
      className: cls.name,
      health: cls.health,
      maxHealth: cls.maxHealth,
      mana: cls.mana,
      maxMana: cls.maxMana,
      gold: cls.gold,
      level: 1,
      xp: 0,
      attackPower: cls.attackPower,
      speed: cls.speed,
      inventory: {},
      equipment: { weapon: null, armour: null },
      discoveredLocations: new Set(['Village']),
      discoveredObjects: {},
      defeatedEnemies: new Set(),
      completedPuzzles: new Set(),
      completedQuests: new Set(),
      activeQuests: new Set(),
      questItems: new Set(),
      storyFlags: new Set(),
    };
    this.currentLocation = 'Village';
    this.inCastleInterior = false;
    this.playerTile = { ...AREA_META.Village.spawnDefault };
    this.emit('init');
  }

  loadFromData(data) {
    const cls = CHARACTER_CLASSES[data.className] || CHARACTER_CLASSES.Warrior;
    const discoveredObjects = {};
    for (const [loc, list] of Object.entries(data.discoveredObjects || {})) {
      discoveredObjects[loc] = new Set(list);
    }
    this.player = {
      name: data.name || 'Adventurer',
      className: cls.name,
      health: data.health ?? cls.health,
      maxHealth: data.maxHealth ?? cls.maxHealth,
      mana: data.mana ?? cls.mana,
      maxMana: data.maxMana ?? cls.maxMana,
      gold: data.gold ?? cls.gold,
      level: data.level ?? 1,
      xp: data.xp ?? 0,
      attackPower: data.attackPower ?? cls.attackPower,
      speed: data.speed ?? cls.speed,
      inventory: { ...(data.inventory || {}) },
      equipment: {
        weapon: data.equipment?.weapon || null,
        armour: data.equipment?.armour || null,
      },
      discoveredLocations: new Set(data.discoveredLocations || ['Village']),
      discoveredObjects,
      defeatedEnemies: new Set(data.defeatedEnemies || []),
      completedPuzzles: new Set(data.completedPuzzles || []),
      completedQuests: new Set(data.completedQuests || []),
      activeQuests: new Set(data.activeQuests || []),
      questItems: new Set(data.questItems || []),
      storyFlags: new Set(data.storyFlags || []),
    };
    this.currentLocation = WORLD_MAP[data.currentLocation] ? data.currentLocation : 'Village';
    this.inCastleInterior = this.currentLocation === 'Castle' ? Boolean(data.inCastleInterior) : false;
    this.player.discoveredLocations.add(this.currentLocation);
    this.playerTile = data.playerTile || { ...AREA_META[this.currentLocation].spawnDefault };
    this.emit('init');
  }

  getClassDef() {
    return CHARACTER_CLASSES[this.player.className] || CHARACTER_CLASSES.Warrior;
  }

  getEffectiveMaxHealth() {
    const arm = this.player.equipment.armour ? ITEMS[this.player.equipment.armour] : null;
    return this.player.maxHealth + (arm?.maxHealthBonus || 0);
  }

  getEffectiveAttack() {
    const wpn = this.player.equipment.weapon ? ITEMS[this.player.equipment.weapon] : null;
    return this.player.attackPower + (wpn?.attackBonus || 0);
  }

  getEffectiveSpeed() {
    const wpn = this.player.equipment.weapon ? ITEMS[this.player.equipment.weapon] : null;
    return this.player.speed + (wpn?.speedBonus || 0);
  }

  getDefense() {
    const arm = this.player.equipment.armour ? ITEMS[this.player.equipment.armour] : null;
    return arm?.defenseBonus || 0;
  }

  hasThreeRelics() {
    const q = this.player.questItems;
    return q.has('Forest Sigil') && q.has('River Crystal') && q.has('Mountain Core');
  }

  canEnterDungeon() {
    return this.hasThreeRelics() && this.player.questItems.has('Castle Key');
  }

  travelTo(destination, spawnTile = null, inCastleInterior = false) {
    if (destination === 'Dungeon' && !this.canEnterDungeon()) {
      return {
        ok: false,
        reason:
          'The Dungeon gate is sealed. You need the Forest Sigil, River Crystal, Mountain Core, and Castle Key.',
      };
    }
    this.currentLocation = destination;
    this.inCastleInterior = destination === 'Castle' ? Boolean(inCastleInterior) : false;
    this.player.discoveredLocations.add(destination);
    this.playerTile = spawnTile ? { ...spawnTile } : { ...AREA_META[destination].spawnDefault };
    this.emit('locationChanged', destination);
    SaveSystem.save(this);
    return { ok: true };
  }

  rollRandomWildEnemy(location) {
    if (location === 'Village' || location === 'Castle') return null;
    // 10% chance to spawn an additional roaming non-boss enemy in wild locations
    if (Math.random() > 0.1) return null;
    const pool = (ENEMY_DATA[location] || []).filter((e) => !BOSS_KEYS.has(e.key));
    if (!pool.length) return null;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    return this.createEnemyInstance(chosen.key);
  }

  createEnemyInstance(key) {
    const def = getEnemyDef(key);
    if (!def) return null;
    return {
      ...def,
      health: def.health,
      maxHealth: def.health,
      attackPower: def.attack,
    };
  }

  getAvailableFixedEnemies(location = this.currentLocation) {
    const keys = FIXED_ENEMIES[location] || [];
    return keys.filter((key) => {
      if (this.player.defeatedEnemies.has(key)) return false;
      if (key === 'forest_guardian' && !this.player.storyFlags.has('Forest Shrine Unlocked')) return false;
      if (key === 'mountain_guardian' && !this.player.storyFlags.has('Mountain Guardian Unlocked')) return false;
      if (key === 'royal_commander' && !this.hasThreeRelics()) return false;
      if (key === 'dungeon_warden' && !this.player.storyFlags.has('Dungeon Warden Awakened')) return false;
      if (
        key === 'fallen_king' &&
        (!this.player.defeatedEnemies.has('dungeon_warden') ||
          !this.player.storyFlags.has('Fallen King Chamber Unlocked'))
      ) {
        return false;
      }
      return true;
    });
  }

  addItem(itemName, amount = 1) {
    this.player.inventory[itemName] = (this.player.inventory[itemName] || 0) + amount;
    this.emit('inventoryChanged', { itemName, amount });
  }

  removeItem(itemName, amount = 1) {
    if ((this.player.inventory[itemName] || 0) < amount) return false;
    this.player.inventory[itemName] -= amount;
    if (this.player.inventory[itemName] <= 0) {
      delete this.player.inventory[itemName];
    }
    this.emit('inventoryChanged', { itemName, amount: -amount });
    return true;
  }

  hasItem(itemName) {
    return (this.player.inventory[itemName] || 0) > 0 || this.player.questItems.has(itemName);
  }

  useItem(itemName) {
    const def = getItemDef(itemName);
    const maxHp = this.getEffectiveMaxHealth();
    if (itemName === 'Health Potion' || itemName === 'Herb') {
      if (!this.removeItem(itemName, 1)) return { ok: false, message: `You don't have a ${itemName}.` };
      const healed = Math.min(def.healHp || 20, maxHp - this.player.health);
      this.player.health += healed;
      this.emit('statsChanged');
      return { ok: true, message: `You recovered ${healed} HP.`, healed };
    }
    if (itemName === 'Mana Potion' || itemName === 'Rare Crystal') {
      if (!this.removeItem(itemName, 1)) return { ok: false, message: `You don't have a ${itemName}.` };
      const restored = Math.min(def.restoreMp || 30, this.player.maxMana - this.player.mana);
      this.player.mana += restored;
      this.emit('statsChanged');
      return { ok: true, message: `You recovered ${restored} MP.`, restored };
    }
    if (def.slot) {
      return this.equipItem(itemName);
    }
    return { ok: false, message: 'That item cannot be used directly.' };
  }

  equipItem(itemName) {
    const def = getItemDef(itemName);
    if (!def.slot) return { ok: false, message: 'Cannot equip this item.' };
    if (!this.hasItem(itemName)) return { ok: false, message: `You do not own ${itemName}.` };

    const slot = def.slot;
    const prev = this.player.equipment[slot];
    if (prev === itemName) {
      // Unequip
      this.player.equipment[slot] = null;
      const newMax = this.getEffectiveMaxHealth();
      if (this.player.health > newMax) this.player.health = newMax;
      this.emit('statsChanged');
      return { ok: true, message: `Unequipped ${itemName}.` };
    }

    this.player.equipment[slot] = itemName;
    if (def.maxHealthBonus) {
      this.player.health = Math.min(this.getEffectiveMaxHealth(), this.player.health + def.maxHealthBonus);
    }
    this.emit('statsChanged');
    return { ok: true, message: `Equipped ${itemName}!` };
  }

  gainXp(amount) {
    this.player.xp += amount;
    const leveledUpTo = [];
    while (this.player.xp >= this.player.level * 100) {
      this.player.xp -= this.player.level * 100;
      this.player.level += 1;
      this.player.maxHealth += 10;
      this.player.maxMana += 5;
      this.player.attackPower += 3;
      this.player.speed += 1;
      this.player.health = this.getEffectiveMaxHealth();
      this.player.mana = this.player.maxMana;
      leveledUpTo.push(this.player.level);
    }
    this.emit('statsChanged');
    return leveledUpTo;
  }

  startQuest(name) {
    if (!QUEST_DEFS[name]) return false;
    if (this.player.completedQuests.has(name) || this.player.activeQuests.has(name)) return false;
    this.player.activeQuests.add(name);
    this.emit('questStarted', name);
    return true;
  }

  completeQuest(name) {
    this.player.activeQuests.delete(name);
    this.player.completedQuests.add(name);
    this.emit('questCompleted', name);
  }

  checkQuestProgress() {
    const completed = [];
    const started = [];
    const q = this.player.questItems;

    if (q.has('Forest Sigil') && !this.player.completedQuests.has('The First Relic')) {
      this.completeQuest('The First Relic');
      completed.push('The First Relic');
      if (this.startQuest('Three Relics')) started.push('Three Relics');
    }
    if (this.hasThreeRelics() && !this.player.completedQuests.has('Three Relics')) {
      this.completeQuest('Three Relics');
      completed.push('Three Relics');
      if (this.startQuest('The Royal Seal')) started.push('The Royal Seal');
    }
    if (q.has('Castle Key') && !this.player.completedQuests.has('The Royal Seal')) {
      this.completeQuest('The Royal Seal');
      completed.push('The Royal Seal');
      if (this.startQuest('The Fallen King')) started.push('The Fallen King');
    }
    if (
      this.player.storyFlags.has('Kingdom Restored') &&
      !this.player.completedQuests.has('The Fallen King')
    ) {
      this.completeQuest('The Fallen King');
      completed.push('The Fallen King');
    }

    return { completed, started };
  }

  investigateObject(location, objectName) {
    const list = INVESTIGATION_OBJECTS[location] || [];
    const obj = list.find((o) => o.name === objectName);
    if (!obj) return { ok: false, message: 'Object not found.' };

    if (!this.player.discoveredObjects[location]) {
      this.player.discoveredObjects[location] = new Set();
    }
    if (this.player.discoveredObjects[location].has(objectName)) {
      return { ok: true, alreadyFound: true, obj, message: obj.description };
    }

    this.player.discoveredObjects[location].add(objectName);
    let rewardText = null;
    if (obj.reward) {
      const { item, amount } = obj.reward;
      if (item === 'Gold') {
        this.player.gold += amount;
        rewardText = `Found ${amount} Gold!`;
      } else {
        this.addItem(item, amount);
        rewardText = `Obtained ${item} x${amount}!`;
      }
    }
    this.emit('discoveryChanged', { location, objectName });
    SaveSystem.save(this);
    return { ok: true, alreadyFound: false, obj, message: obj.description, rewardText };
  }

  canAttemptPuzzle(location, puzzleName) {
    const puzzle = (PUZZLES[location] || []).find((p) => p.name === puzzleName);
    if (!puzzle) return { ok: false, message: 'Puzzle not found.' };
    if (this.player.completedPuzzles.has(puzzleName)) {
      return { ok: false, solved: true, message: 'You have already solved this puzzle.' };
    }
    if (puzzle.requiresPuzzle && !this.player.completedPuzzles.has(puzzle.requiresPuzzle)) {
      return { ok: false, message: puzzle.requiresMessage };
    }
    if (puzzle.requiresRelics && !this.hasThreeRelics()) {
      return { ok: false, message: puzzle.requiresMessage };
    }
    if (puzzle.requiresEnemyDefeated && !this.player.defeatedEnemies.has(puzzle.requiresEnemyDefeated)) {
      return { ok: false, message: puzzle.requiresMessage };
    }
    return { ok: true, puzzle };
  }

  attemptPuzzle(location, puzzleName, attemptRaw) {
    const check = this.canAttemptPuzzle(location, puzzleName);
    if (!check.ok) return check;

    const puzzle = check.puzzle;
    const normalized = String(attemptRaw || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
    if (normalized !== puzzle.answer) {
      return {
        ok: false,
        wrongAnswer: true,
        message: 'That is not correct. The puzzle remains unsolved. Look for clues and try again.',
      };
    }

    this.player.completedPuzzles.add(puzzle.name);
    let rewardText = null;
    if (puzzle.reward === 'River Crystal' || puzzle.reward === 'Castle Key') {
      this.player.questItems.add(puzzle.reward);
      rewardText = `Obtained quest relic: ${puzzle.reward}!`;
    } else if (puzzle.reward) {
      this.addItem(puzzle.reward, 1);
      rewardText = `Obtained ${puzzle.reward}!`;
    }
    if (puzzle.storyFlag) {
      this.player.storyFlags.add(puzzle.storyFlag);
    }

    const questUpdates = this.checkQuestProgress();
    this.emit('puzzleSolved', puzzle.name);
    SaveSystem.save(this);
    return {
      ok: true,
      solved: true,
      message: puzzle.success,
      rewardText,
      storyFlag: puzzle.storyFlag || null,
      questUpdates,
    };
  }

  buyShopItem(itemName) {
    const item = ITEMS[itemName];
    if (!item || !item.price) return { ok: false, message: 'Item not available.' };
    if (this.player.gold < item.price) return { ok: false, message: 'Not enough gold!' };
    this.player.gold -= item.price;
    this.addItem(itemName, 1);
    this.emit('statsChanged');
    SaveSystem.save(this);
    return { ok: true, message: `Purchased ${itemName} for ${item.price} Gold.` };
  }

  forgeIronSword() {
    if (this.player.questItems.has('Iron Sword')) {
      return { ok: false, message: 'You have already forged the Iron Sword!' };
    }
    if (!this.hasItem('Iron Ore')) {
      return { ok: false, message: 'Bring me Iron Ore from the Mountains.' };
    }
    this.removeItem('Iron Ore', 1);
    this.player.questItems.add('Iron Sword');
    this.addItem('Iron Sword', 1);
    if (!this.player.equipment.weapon) {
      this.player.equipment.weapon = 'Iron Sword';
    }
    this.emit('statsChanged');
    SaveSystem.save(this);
    return {
      ok: true,
      message: 'The Blacksmith crafts an Iron Sword! (+8 Attack when equipped; equipped automatically).',
    };
  }

  handleCombatVictory(enemy, fixed = true) {
    this.player.gold += enemy.gold;
    const levels = this.gainXp(enemy.xp);
    if (fixed) {
      this.player.defeatedEnemies.add(enemy.key);
    }
    const reward = BOSS_REWARDS[enemy.key] || null;
    if (reward && !this.player.questItems.has(reward)) {
      this.player.questItems.add(reward);
    }
    if (enemy.key === 'fallen_king') {
      this.player.storyFlags.add('Kingdom Restored');
    }
    const questUpdates = this.checkQuestProgress();
    this.emit('combatVictory', { enemy, reward, levels });
    SaveSystem.save(this);
    return { gold: enemy.gold, xp: enemy.xp, levels, reward, questUpdates };
  }

  handleCombatDefeat() {
    const maxHp = this.getEffectiveMaxHealth();
    this.player.health = Math.max(1, Math.floor(maxHp / 2));
    this.player.mana = Math.max(0, Math.floor(this.player.maxMana / 2));
    this.player.gold = Math.max(0, this.player.gold - 10);
    // Return to Village clinic safely
    this.currentLocation = 'Village';
    this.player.discoveredLocations.add('Village');
    this.playerTile = { ...AREA_META.Village.spawnDefault };
    this.emit('combatDefeat');
    SaveSystem.save(this);
  }

  getEnemyRemainingInLocation(location) {
    const list = FIXED_ENEMIES[location] || [];
    return list.filter((k) => !this.player.defeatedEnemies.has(k));
  }
}
