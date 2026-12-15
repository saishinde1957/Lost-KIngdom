import Phaser from 'phaser';
import { ENEMY_DATA, BOSS_KEYS } from '../data/enemies.js';
import { NPCS } from '../data/npcs.js';

const DIRECTIONAL_NPCS = new Set([
  'blacksmith',
  'village_elder',
  'merchant',
  'lost_ranger',
  'mountain_hermit',
  'fisherman',
  'royal_spirit',
  'royal_librarian',
]);

const HI_RES_DIRECTIONAL_ENEMIES = new Set([
  'forest_goblin',
  'river_serpent',
  'water_wraith',
  'giant_crab',
  'royal_guard',
]);

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
  }

  preload() {
    const w = this.scale.width;
    const h = this.scale.height;

    const title = this.add
      .text(w / 2, h / 2 - 44, 'THE LOST KINGDOM', {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: '30px',
        color: '#f4d37a',
      })
      .setOrigin(0.5);

    const barBg = this.add.rectangle(w / 2, h / 2, 340, 20, 0x0e1426).setStrokeStyle(2, 0xd4a24c);
    const barFill = this.add.rectangle(w / 2 - 166, h / 2, 4, 12, 0xf4d37a).setOrigin(0, 0.5);
    const pctText = this.add
      .text(w / 2, h / 2 + 28, 'Loading realm assets... 0%', {
        fontFamily: 'Crimson Text, serif',
        fontSize: '18px',
        color: '#f3ead8',
      })
      .setOrigin(0.5);

    this.load.on('progress', (val) => {
      barFill.width = Math.max(4, Math.floor(332 * val));
      pctText.setText(`Loading realm assets... ${Math.round(val * 100)}%`);
    });

    this.load.on('complete', () => {
      title.destroy();
      barBg.destroy();
      barFill.destroy();
      pctText.destroy();
    });

    // Tileset
    this.load.image('world_tileset', './assets/tilesets/world_tileset.png');

    // Backgrounds
    for (const bg of ['bg_title', 'bg_forest', 'bg_river', 'bg_mountains', 'bg_cave', 'bg_castle', 'bg_dungeon']) {
      this.load.image(bg, `./assets/backgrounds/${bg}.png`);
    }

    // Players
    for (const cls of ['warrior', 'mage', 'archer']) {
      this.load.spritesheet(`player_${cls}`, `./assets/sprites/players/${cls}.png`, {
        frameWidth: 48,
        frameHeight: 48,
      });
      this.load.image(`portrait_${cls}`, `./assets/portraits/${cls}.png`);
    }

    // NPCs
    const loadedNpcs = new Set();
    for (const list of Object.values(NPCS)) {
      for (const npc of list) {
        if (loadedNpcs.has(npc.key)) continue;
        loadedNpcs.add(npc.key);
        const fSize = DIRECTIONAL_NPCS.has(npc.key) ? 48 : 32;
        this.load.spritesheet(npc.spriteKey, `./assets/sprites/npcs/${npc.key}.png`, {
          frameWidth: fSize,
          frameHeight: fSize,
        });
        this.load.image(npc.portraitKey, `./assets/portraits/${npc.key}.png`);
      }
    }

    // Enemies
    for (const list of Object.values(ENEMY_DATA)) {
      for (const enemy of list) {
        const size = HI_RES_DIRECTIONAL_ENEMIES.has(enemy.key) ? 96 : BOSS_KEYS.has(enemy.key) ? 64 : 48;
        this.load.spritesheet(`enemy_${enemy.key}`, `./assets/sprites/enemies/${enemy.key}.png`, {
          frameWidth: size,
          frameHeight: size,
        });
      }
    }

    // World Objects & Buildings
    const objectNames = [
      'building_house', 'building_house2', 'building_house3', 'building_shop', 'building_forge', 'building_inn', 'building_castle',
      'chest_closed', 'chest_open', 'royal_chest_closed', 'royal_chest_open',
      'well', 'footprints', 'pedestal_letter', 'camp', 'frozen_camp',
      'ancient_tree', 'rune_stones', 'rune_stones_lit', 'waterfall',
      'bridge_broken', 'bridge_restored', 'ancient_door', 'ore_vein',
      'crystal_cluster', 'cracked_wall', 'bookshelf', 'armour_stand',
      'throne', 'royal_seal', 'relic_altar', 'relic_altar_lit',
      'heart_seal', 'portal_gate', 'portal_locked', 'tree_oak', 'tree_pine', 'tree_dead',
      'tree_autumn', 'tree_willow', 'tree_apple', 'tree_frost',
      'bush', 'bush_round', 'fern', 'rock', 'rock_cluster', 'stump', 'log', 'logs_pile',
      'mushrooms', 'torch', 'flowers', 'flowers_pink', 'flowers_shrub', 'fence', 'signpost', 'barrel', 'crates',
      'lantern', 'pillar', 'gravestone', 'campfire',
    ];
    for (const obj of objectNames) {
      this.load.image(`obj_${obj}`, `./assets/sprites/objects/${obj}.png`);
    }

    // UI Icons
    const iconNames = [
      'health_potion', 'mana_potion', 'gold', 'iron_sword', 'legendary_sword',
      'royal_armour', 'forest_sigil', 'river_crystal', 'mountain_core',
      'castle_key', 'royal_crest', 'wardens_seal', 'heart_of_eternity',
      'iron_ore', 'rare_crystal', 'herb',
    ];
    for (const ic of iconNames) {
      this.load.image(`icon_${ic}`, `./assets/ui/${ic}.png`);
    }
  }

  create() {
    this.registerAnimations();
    this.scene.start('TitleScene');
  }

  registerAnimations() {
    for (const cls of ['warrior', 'mage', 'archer']) {
      const key = `player_${cls}`;
      if (this.anims.exists(`${key}_walk_down`)) continue;
      this.anims.create({ key: `${key}_walk_down`, frames: this.anims.generateFrameNumbers(key, { start: 0, end: 3 }), frameRate: 7, repeat: -1 });
      this.anims.create({ key: `${key}_walk_up`, frames: this.anims.generateFrameNumbers(key, { start: 4, end: 7 }), frameRate: 7, repeat: -1 });
      this.anims.create({ key: `${key}_walk_left`, frames: this.anims.generateFrameNumbers(key, { frames: [9, 10, 11, 10] }), frameRate: 8, repeat: -1 });
      this.anims.create({ key: `${key}_walk_right`, frames: this.anims.generateFrameNumbers(key, { frames: [13, 14, 15, 14] }), frameRate: 8, repeat: -1 });
      this.anims.create({ key: `${key}_battle_idle`, frames: this.anims.generateFrameNumbers(key, { start: 16, end: 19 }), frameRate: 4, repeat: -1 });
      this.anims.create({ key: `${key}_attack`, frames: this.anims.generateFrameNumbers(key, { start: 20, end: 23 }), frameRate: 10, repeat: 0 });
      this.anims.create({ key: `${key}_hurt`, frames: this.anims.generateFrameNumbers(key, { start: 24, end: 25 }), frameRate: 8, repeat: 0 });
      this.anims.create({ key: `${key}_death`, frames: this.anims.generateFrameNumbers(key, { start: 28, end: 31 }), frameRate: 5, repeat: 0 });
    }

    const npcDone = new Set();
    for (const list of Object.values(NPCS)) {
      for (const npc of list) {
        if (npcDone.has(npc.spriteKey)) continue;
        npcDone.add(npc.spriteKey);
        if (DIRECTIONAL_NPCS.has(npc.key)) {
          this.anims.create({ key: `${npc.spriteKey}_walk_down`, frames: this.anims.generateFrameNumbers(npc.spriteKey, { start: 0, end: 3 }), frameRate: 6, repeat: -1 });
          this.anims.create({ key: `${npc.spriteKey}_walk_up`, frames: this.anims.generateFrameNumbers(npc.spriteKey, { start: 4, end: 7 }), frameRate: 6, repeat: -1 });
          this.anims.create({ key: `${npc.spriteKey}_walk_left`, frames: this.anims.generateFrameNumbers(npc.spriteKey, { start: 8, end: 11 }), frameRate: 6, repeat: -1 });
          this.anims.create({ key: `${npc.spriteKey}_walk_right`, frames: this.anims.generateFrameNumbers(npc.spriteKey, { start: 12, end: 15 }), frameRate: 6, repeat: -1 });
          this.anims.create({ key: `${npc.spriteKey}_idle`, frames: [{ key: npc.spriteKey, frame: 0 }], frameRate: 2, repeat: -1 });
        } else {
          this.anims.create({
            key: `${npc.spriteKey}_idle`,
            frames: this.anims.generateFrameNumbers(npc.spriteKey, { start: 0, end: 1 }),
            frameRate: 2,
            repeat: -1,
          });
        }
      }
    }

    for (const list of Object.values(ENEMY_DATA)) {
      for (const enemy of list) {
        const key = `enemy_${enemy.key}`;
        if (this.anims.exists(`${key}_idle`)) continue;
        if (HI_RES_DIRECTIONAL_ENEMIES.has(enemy.key)) {
          this.anims.create({ key: `${key}_walk_down`, frames: this.anims.generateFrameNumbers(key, { start: 0, end: 3 }), frameRate: 7, repeat: -1 });
          this.anims.create({ key: `${key}_walk_up`, frames: this.anims.generateFrameNumbers(key, { start: 4, end: 7 }), frameRate: 7, repeat: -1 });
          this.anims.create({ key: `${key}_walk_left`, frames: this.anims.generateFrameNumbers(key, { frames: [9, 11] }), frameRate: 6, repeat: -1 });
          this.anims.create({ key: `${key}_walk_right`, frames: this.anims.generateFrameNumbers(key, { frames: [13, 15] }), frameRate: 6, repeat: -1 });
          this.anims.create({ key: `${key}_idle`, frames: this.anims.generateFrameNumbers(key, { start: 16, end: 19 }), frameRate: 4, repeat: -1 });
          this.anims.create({ key: `${key}_attack`, frames: this.anims.generateFrameNumbers(key, { start: 20, end: 23 }), frameRate: 9, repeat: 0 });
          this.anims.create({ key: `${key}_hurt`, frames: this.anims.generateFrameNumbers(key, { start: 24, end: 25 }), frameRate: 8, repeat: 0 });
          this.anims.create({ key: `${key}_defeat`, frames: this.anims.generateFrameNumbers(key, { start: 28, end: 31 }), frameRate: 6, repeat: 0 });
        } else {
          this.anims.create({ key: `${key}_idle`, frames: this.anims.generateFrameNumbers(key, { start: 0, end: 3 }), frameRate: 4, repeat: -1 });
          this.anims.create({ key: `${key}_attack`, frames: this.anims.generateFrameNumbers(key, { start: 4, end: 7 }), frameRate: 9, repeat: 0 });
          this.anims.create({ key: `${key}_hurt`, frames: this.anims.generateFrameNumbers(key, { start: 8, end: 9 }), frameRate: 8, repeat: 0 });
          this.anims.create({ key: `${key}_defeat`, frames: this.anims.generateFrameNumbers(key, { start: 12, end: 15 }), frameRate: 6, repeat: 0 });
        }
      }
    }
  }
}
