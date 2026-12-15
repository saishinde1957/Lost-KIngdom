import Phaser from 'phaser';
import {
  TILE_SIZE,
  MAP_COLS,
  MAP_ROWS,
  SOLID_TILES,
  AREA_META,
  CASTLE_COURTYARD_META,
  generateAreaGrid,
} from '../data/worldData.js';
import { NPCS } from '../data/npcs.js';
import { PUZZLES } from '../data/puzzles.js';
import { INVESTIGATION_OBJECTS } from '../data/investigation.js';
import { getEnemyDef, BOSS_KEYS } from '../data/enemies.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { AudioManager } from '../systems/AudioManager.js';
import { ModalManager } from '../ui/ModalManager.js';
import { GameModals } from '../ui/GameModals.js';
import { HUDManager } from '../ui/HUDManager.js';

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

export class WorldScene extends Phaser.Scene {
  constructor() {
    super('WorldScene');
  }

  create() {
    this.gameState = this.registry.get('gameState');
    this.hud = new HUDManager(this.gameState, {
      onReturnTitle: () => this.returnToTitle(),
      onAction: () => this.handleActionTrigger(),
    });
    this.hud.mount();

    this.interactables = [];
    this.solidBodies = null;
    this.transitionLock = false;
    this.currentNearest = null;
    this.victoryShown = false;
    this.spawnGraceUntil = 0;

    this.setupInputs();
    this.buildCurrentArea();

    this.events.once('shutdown', () => {
      this.cleanupKeyboardHandlers();
      this.hud.unmount();
    });

    // Check if loaded into a state where Kingdom Restored just happened
    if (
      this.gameState.player.storyFlags.has('Kingdom Restored') &&
      this.registry.get('pendingVictoryModal')
    ) {
      this.registry.set('pendingVictoryModal', false);
      GameModals.openVictoryEnding(this.gameState, () => this.returnToTitle());
    }
  }

  setupInputs() {
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys({
      w: Phaser.Input.Keyboard.KeyCodes.W,
      a: Phaser.Input.Keyboard.KeyCodes.A,
      s: Phaser.Input.Keyboard.KeyCodes.S,
      d: Phaser.Input.Keyboard.KeyCodes.D,
    });

    this.onKeyDown = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
        if (e.key === 'Escape') {
          ModalManager.closeModal('active-modal');
          ModalManager.closeModal('puzzle-modal');
        }
        return;
      }

      if (e.key === 'Escape') {
        const hasAnyModal =
          document.getElementById('active-modal') ||
          document.getElementById('inv-modal') ||
          document.getElementById('journal-modal') ||
          document.getElementById('map-modal') ||
          document.getElementById('shop-modal') ||
          document.getElementById('forge-modal') ||
          document.getElementById('puzzle-modal') ||
          document.getElementById('enemy-inspect-modal') ||
          document.getElementById('pause-modal') ||
          document.getElementById('npc-dialogue-box');

        if (hasAnyModal) {
          AudioManager.playClick();
          [
            'active-modal',
            'inv-modal',
            'journal-modal',
            'map-modal',
            'shop-modal',
            'forge-modal',
            'puzzle-modal',
            'enemy-inspect-modal',
            'pause-modal',
            'npc-dialogue-box',
          ].forEach((id) => document.getElementById(id)?.remove());
          return;
        }
        AudioManager.playClick();
        GameModals.openPauseMenu(this.gameState, {
          onReturnTitle: () => this.returnToTitle(),
          onRefresh: () => this.hud.render(),
        });
        return;
      }

      if (this.isUiBlocked()) {
        if ((e.key === 'e' || e.key === 'E') && document.getElementById('npc-dialogue-box')) {
          AudioManager.playClick();
          GameModals.clearTransientDialogue();
        } else if ((e.key === 'i' || e.key === 'I') && document.getElementById('inv-modal')) {
          AudioManager.playClick();
          ModalManager.closeModal('inv-modal');
        } else if ((e.key === 'j' || e.key === 'J') && document.getElementById('journal-modal')) {
          AudioManager.playClick();
          ModalManager.closeModal('journal-modal');
        } else if ((e.key === 'm' || e.key === 'M') && document.getElementById('map-modal')) {
          AudioManager.playClick();
          ModalManager.closeModal('map-modal');
        }
        return;
      }

      if (e.key === 'e' || e.key === 'E') {
        if (this.currentNearest) {
          this.triggerInteractable(this.currentNearest);
        }
      } else if (e.key === 'i' || e.key === 'I') {
        AudioManager.playClick();
        GameModals.openInventoryAndStatus(this.gameState, () => this.hud.render());
      } else if (e.key === 'j' || e.key === 'J') {
        AudioManager.playClick();
        GameModals.openQuestsAndJournal(this.gameState);
      } else if (e.key === 'm' || e.key === 'M') {
        AudioManager.playClick();
        GameModals.openWorldMap(this.gameState);
      }
    };

    window.addEventListener('keydown', this.onKeyDown);
  }

  cleanupKeyboardHandlers() {
    if (this.onKeyDown) {
      window.removeEventListener('keydown', this.onKeyDown);
      this.onKeyDown = null;
    }
  }

  handleActionTrigger() {
    if (this.isUiBlocked()) return;
    if (this.currentNearest) {
      this.triggerInteractable(this.currentNearest);
    }
  }

  isUiBlocked() {
    return Boolean(
      document.querySelector('.modal-backdrop') ||
        document.getElementById('npc-dialogue-box') ||
        this.transitionLock
    );
  }

  buildCurrentArea() {
    const loc = this.gameState.currentLocation;
    const area = AREA_META[loc];
    const isCastleExterior = loc === 'Castle' && !this.gameState.inCastleInterior;
    const activeMeta = isCastleExterior ? CASTLE_COURTYARD_META : area;
    const grid = generateAreaGrid(loc, this.gameState.inCastleInterior);

    this.children.removeAll();
    if (this.solidBodies) {
      this.solidBodies.clear(true, true);
    }
    this.solidBodies = this.physics.add.staticGroup();
    this.interactables = [];
    this.riverFlowSprites = [];

    const mapW = MAP_COLS * TILE_SIZE;
    const mapH = MAP_ROWS * TILE_SIZE;
    this.physics.world.setBounds(0, 0, mapW, mapH);

    // Build Tilemap
    const tilemap = this.make.tilemap({
      data: grid,
      tileWidth: TILE_SIZE,
      tileHeight: TILE_SIZE,
    });
    const tileset = tilemap.addTilesetImage('world_tileset', 'world_tileset', 32, 32, 1, 2);
    const layer = tilemap.createLayer(0, tileset, 0, 0);
    layer.setCollision(Array.from(SOLID_TILES));
    this.groundLayer = layer;

    // Static Props & Buildings (clean world — no floating text over buildings)
    for (const prop of activeMeta.props || []) {
      const px = prop.tx * TILE_SIZE + 16;
      const py = prop.ty * TILE_SIZE + 16;
      const img = this.add.image(px, py, `obj_${prop.sprite}`).setDepth(py);
      if (prop.scale) img.setScale(prop.scale);
      if (prop.solid) {
        if (prop.isCastleKeep) {
          // Leave arched wooden castle doorway clear at bottom center so player can walk up to enter
          const blocker = this.solidBodies.create(px, py - 14, null).setVisible(false);
          blocker.body.setSize(Math.round(img.displayWidth * 0.86), Math.round(img.displayHeight * 0.56));
          blocker.refreshBody();
          const leftWing = this.solidBodies.create(px - 64, py + 52, null).setVisible(false);
          leftWing.body.setSize(64, 56);
          leftWing.refreshBody();
          const rightWing = this.solidBodies.create(px + 64, py + 52, null).setVisible(false);
          rightWing.body.setSize(64, 56);
          rightWing.refreshBody();
        } else {
          const blocker = this.solidBodies.create(px, py + 6, null).setVisible(false);
          const bw = Math.max(24, img.displayWidth * 0.72);
          const bh = Math.max(18, img.displayHeight * 0.42);
          blocker.body.setSize(bw, bh);
          blocker.refreshBody();
        }
      }
    }

    // Invisible Area Transitions (only sealed Dungeon gate shows its chained gate prop without text)
    for (const exit of activeMeta.exits) {
      const ex = exit.tx * TILE_SIZE + 16;
      const ey = exit.ty * TILE_SIZE + 16;
      if (loc === 'Castle' && this.gameState.inCastleInterior && exit.to === 'Village') {
        this.interactables.push({
          type: 'castle_door',
          enterInterior: false,
          x: ex,
          y: ey,
          hitHalfW: 20,
          hitHalfH: 46,
          radius: 42,
          prompt: '[E] Exit to Castle Grounds',
        });
        continue;
      }
      const isLocked = exit.to === 'Dungeon' && !this.gameState.canEnterDungeon();
      const spr = isLocked ? this.add.image(ex, ey, 'obj_portal_locked').setDepth(ey - 4) : null;

      this.interactables.push({
        type: 'exit',
        x: ex,
        y: ey,
        radius: 36,
        exit,
        spr,
        prompt: `[E] Travel ${exit.direction} to ${exit.to}${isLocked ? ' (Locked)' : ''}`,
      });
    }

    if (isCastleExterior && activeMeta.door) {
      const dx = activeMeta.door.tx * TILE_SIZE + 16;
      const dy = 318;
      this.interactables.push({
        type: 'castle_door',
        enterInterior: true,
        x: dx,
        y: dy,
        hitHalfW: 24,
        hitHalfH: 14,
        radius: 46,
        prompt: '[E] Enter Eldoria Castle',
      });
    }

    if (loc === 'River') {
      this.setupRiverWaterEffects();
    }

    if (!isCastleExterior) {
      // Investigation Objects (clean world — no floating text over chests/objects)
      const foundSet = this.gameState.player.discoveredObjects[loc] || new Set();
      for (const obj of INVESTIGATION_OBJECTS[loc] || []) {
        const ox = obj.tx * TILE_SIZE + 16;
        const oy = obj.ty * TILE_SIZE + 16;
        const isFound = foundSet.has(obj.name);
        const tex = isFound && obj.openedSpriteKey ? obj.openedSpriteKey : obj.spriteKey;
        let spr;
        let interactRadius = 38;
        if (tex === 'obj_waterfall') {
          this.ensureAnimatedWaterfallAsset();
          spr = this.add.sprite(ox, oy, 'anim_waterfall', 0).setDepth(oy);
          spr.play('waterfall_flow');
          interactRadius = 74;
          const cliffBlocker = this.solidBodies.create(ox, oy - 6, null).setVisible(false);
          cliffBlocker.body.setSize(96, 56);
          cliffBlocker.refreshBody();
        } else {
          spr = this.add.image(ox, oy, tex).setDepth(oy);
        }
        if (isFound) spr.setAlpha(0.75);

        this.interactables.push({
          type: 'object',
          x: ox,
          y: oy,
          radius: interactRadius,
          obj,
          spr,
          prompt: `[E] Examine ${obj.name}`,
        });
      }

      // Puzzles (clean world — no floating text over puzzle shrines/altars)
      for (const puzzle of PUZZLES[loc] || []) {
        const px = puzzle.tx * TILE_SIZE + 16;
        const py = puzzle.ty * TILE_SIZE + 16;
        const solved = this.gameState.player.completedPuzzles.has(puzzle.name);
        const tex = solved && puzzle.solvedSpriteKey ? puzzle.solvedSpriteKey : puzzle.spriteKey;
        const spr = this.add.image(px, py, tex).setDepth(py);

        this.interactables.push({
          type: 'puzzle',
          x: px,
          y: py,
          radius: 40,
          puzzle,
          spr,
          prompt: solved ? `${puzzle.name} (Solved)` : `[E] Inspect Puzzle: ${puzzle.name}`,
        });
      }

      // NPCs (clean world — gently patrol near their assigned post)
      const mapW = MAP_COLS * TILE_SIZE;
      const mapH = MAP_ROWS * TILE_SIZE;
      for (const npc of NPCS[loc] || []) {
        const nx = npc.tx * TILE_SIZE + 16;
        const ny = npc.ty * TILE_SIZE + 16;
        const isDirectional = DIRECTIONAL_NPCS.has(npc.key);
        const spr = this.physics.add
          .sprite(nx, ny, npc.spriteKey, 0)
          .setDepth(ny)
          .setCollideWorldBounds(true);
        if (isDirectional) {
          spr.setScale(0.86);
          spr.body.setSize(20, 14);
          spr.body.setOffset(14, 32);
        } else {
          spr.body.setSize(18, 12);
          spr.body.setOffset(7, 18);
        }
        if (this.groundLayer) this.physics.add.collider(spr, this.groundLayer);
        if (this.solidBodies) this.physics.add.collider(spr, this.solidBodies);
        spr.play(`${npc.spriteKey}_idle`);

        const patrolRadius = 24;
        const initAng = Math.random() * Math.PI * 2;
        this.interactables.push({
          type: 'npc',
          x: nx,
          y: ny,
          homeX: nx,
          homeY: ny,
          patrolTargetX: Phaser.Math.Clamp(nx + Math.cos(initAng) * 18, 40, mapW - 40),
          patrolTargetY: Phaser.Math.Clamp(ny + Math.sin(initAng) * 18, 40, mapH - 40),
          patrolRadius,
          patrolSpeed: 22,
          nextPatrolAt: this.time.now + Phaser.Math.Between(600, 1600),
          facing: 'down',
          isDirectionalWalk: isDirectional,
          radius: 58,
          npc,
          spr,
          prompt: `[E] Talk to ${npc.name}`,
        });
      }

      // Fixed Enemies (filtered by story flags & defeated status!)
      this.spawnAvailableEnemies(loc);

      // Optional 10% additional roaming wild enemy spawn (no modal interruption)
      this.spawnBonusWildEnemy(loc, grid);
    }

    // Player Sprite
    const spawn = this.gameState.playerTile || area.spawnDefault;
    const clsKey = this.gameState.getClassDef().spriteKey;
    this.playerSprite = this.physics.add
      .sprite(spawn.tx * TILE_SIZE + 16, spawn.ty * TILE_SIZE + 16, clsKey, 0)
      .setScale(0.88)
      .setCollideWorldBounds(true);
    this.playerSprite.body.setSize(20, 14);
    this.playerSprite.body.setOffset(14, 32);
    this.playerFacing = 'down';

    // Enable click-to-interact on nearby NPCs, objects, puzzles, enemies, and exits
    for (const item of this.interactables) {
      if (!item.spr) continue;
      item.spr.setInteractive({ useHandCursor: true });
      item.spr.on('pointerdown', () => {
        if (this.isUiBlocked()) return;
        const d = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, item.x, item.y);
        if (d <= item.radius + 24) {
          this.triggerInteractable(item);
        } else {
          ModalManager.showToast('Move closer to interact (or press E when nearby)');
        }
      });
    }

    this.physics.add.collider(this.playerSprite, this.groundLayer);
    this.physics.add.collider(this.playerSprite, this.solidBodies);

    // Camera setup
    const cam = this.cameras.main;
    cam.setBounds(0, 0, mapW, mapH);
    cam.setZoom(1.45);
    cam.startFollow(this.playerSprite, true, 0.14, 0.14);

    // Subtle biome particles
    this.spawnBiomeAmbience(loc, mapW, mapH);

    this.hud.render();
    this.hud.setInteractPrompt(null);
    this.spawnGraceUntil = this.time.now + 750;
  }

  spawnAvailableEnemies(loc) {
    const existingFixedKeys = new Set(
      this.interactables.filter((i) => i.type === 'enemy' && i.fixed !== false).map((i) => i.enemyKey)
    );

    const availableKeys = new Set(this.gameState.getAvailableFixedEnemies(loc));
    const spawns = AREA_META[loc].enemySpawns || [];

    for (const sp of spawns) {
      if (!availableKeys.has(sp.key) || existingFixedKeys.has(sp.key)) continue;
      const def = getEnemyDef(sp.key);
      if (!def) continue;
      this.spawnEnemyEntity({ key: sp.key, def, tx: sp.tx, ty: sp.ty, fixed: true });
    }
  }

  spawnBonusWildEnemy(loc, grid) {
    const wildDef = this.gameState.rollRandomWildEnemy(loc);
    if (!wildDef) return;

    const spawn = this.gameState.playerTile || AREA_META[loc].spawnDefault;
    const candidates = [];
    for (let ty = 3; ty < MAP_ROWS - 3; ty++) {
      for (let tx = 3; tx < MAP_COLS - 3; tx++) {
        if (SOLID_TILES.has(grid[ty][tx])) continue;
        const distTiles = Math.hypot(tx - spawn.tx, ty - spawn.ty);
        if (distTiles >= 5) {
          candidates.push({ tx, ty });
        }
      }
    }
    if (!candidates.length) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    this.spawnEnemyEntity({ key: wildDef.key, def: wildDef, tx: pick.tx, ty: pick.ty, fixed: false });
  }

  spawnEnemyEntity({ key, def, tx, ty, fixed = true }) {
    const mapW = MAP_COLS * TILE_SIZE;
    const mapH = MAP_ROWS * TILE_SIZE;
    const isBoss = BOSS_KEYS.has(key);
    const isDirEnemy = HI_RES_DIRECTIONAL_ENEMIES.has(key);
    const ex = tx * TILE_SIZE + 16;
    const ey = ty * TILE_SIZE + 16;
    const spr = this.physics.add.sprite(ex, ey, `enemy_${key}`).setDepth(ey).setCollideWorldBounds(true);
    if (isDirEnemy) {
      spr.setScale(0.5);
      spr.body.setSize(44, 32);
      spr.body.setOffset(26, 56);
    } else if (isBoss) {
      spr.body.setSize(28, 18);
      spr.body.setOffset(18, 42);
    } else {
      spr.body.setSize(22, 16);
      spr.body.setOffset(13, 28);
    }
    if (this.groundLayer) this.physics.add.collider(spr, this.groundLayer);
    if (this.solidBodies) this.physics.add.collider(spr, this.solidBodies);
    if (isDirEnemy) spr.setFrame(0);
    else spr.play(`enemy_${key}_idle`);

    const initAng = Math.random() * Math.PI * 2;
    const patrolRadius = isBoss ? 44 : 88;
    const px = Phaser.Math.Clamp(ex + Math.cos(initAng) * (patrolRadius * 0.6), 48, mapW - 48);
    const py = Phaser.Math.Clamp(ey + Math.sin(initAng) * (patrolRadius * 0.6), 48, mapH - 48);

    this.interactables.push({
      type: 'enemy',
      fixed,
      x: ex,
      y: ey,
      homeX: ex,
      homeY: ey,
      patrolTargetX: px,
      patrolTargetY: py,
      nextPatrolAt: this.time.now + Phaser.Math.Between(150, 750),
      patrolRadius,
      aggroRadius: isBoss ? 190 : 165,
      leashRadius: isBoss ? 250 : 310,
      patrolSpeed: isBoss ? 30 : 40,
      chaseSpeed: Math.min(122, 66 + (def.speed || 15) * 1.45),
      engageDist: isBoss ? 26 : 21,
      chasing: false,
      cooldownUntil: 0,
      contactMs: 0,
      isDirectionalWalk: isDirEnemy,
      facing: 'down',
      radius: 48,
      enemyKey: key,
      enemyDef: def,
      spr,
      prompt: `[E] Approach ${def.name} (Lv.${def.level})`,
    });
  }

  spawnBiomeAmbience(loc, mapW, mapH) {
    const colorMap = {
      Village: 0xffe8a0,
      Forest: 0xaaff99,
      River: 0x99ddff,
      Mountains: 0xeef6ff,
      Cave: 0xc888ff,
      Castle: 0xaaaaff,
      Dungeon: 0xff8844,
    };
    const col = colorMap[loc] || 0xffffff;
    for (let i = 0; i < 16; i++) {
      const dot = this.add
        .circle(Phaser.Math.Between(32, mapW - 32), Phaser.Math.Between(32, mapH - 32), 1.5, col, 0.45)
        .setDepth(1900);
      this.tweens.add({
        targets: dot,
        y: dot.y - Phaser.Math.Between(10, 26),
        alpha: { from: 0.15, to: 0.65 },
        duration: Phaser.Math.Between(1800, 3400),
        yoyo: true,
        repeat: -1,
      });
    }
  }

  ensureAnimatedWaterfallAsset() {
    if (this.textures.exists('anim_waterfall')) return;
    const srcImg = this.textures.get('obj_waterfall')?.getSourceImage();
    if (!srcImg) return;
    const w = srcImg.width;
    const h = srcImg.height;
    const frames = 4;

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = w;
    srcCanvas.height = h;
    const sctx = srcCanvas.getContext('2d');
    sctx.drawImage(srcImg, 0, 0);
    const srcData = sctx.getImageData(0, 0, w, h).data;

    const sheet = document.createElement('canvas');
    sheet.width = w * frames;
    sheet.height = h;
    const ctx = sheet.getContext('2d');

    const yTop = 47;
    const yBot = 95;
    const loopLen = 39;

    for (let f = 0; f < frames; f++) {
      ctx.drawImage(srcImg, f * w, 0);
      const frameImg = ctx.getImageData(f * w, 0, w, h);
      const dst = frameImg.data;
      const shift = Math.round((f * 13) / frames);

      for (let y = yTop; y <= yBot; y++) {
        const sy = yTop + ((y - yTop - shift + loopLen * 4) % loopLen);
        for (let x = 32; x <= 84; x++) {
          const di = (y * w + x) * 4;
          if (srcData[di + 3] < 128) continue;
          // Only animate blue/lavender falling water pixels, leaving rocky ledges fixed
          if (srcData[di + 2] <= srcData[di] + 8) continue;
          const si = (sy * w + x) * 4;
          if (srcData[si + 3] > 128 && srcData[si + 2] > srcData[si] + 8) {
            dst[di] = srcData[si];
            dst[di + 1] = srcData[si + 1];
            dst[di + 2] = srcData[si + 2];
          }
        }
      }

      // Churning splash foam sparkles at the plunge rim
      for (let k = 0; k < 10; k++) {
        const fx = 34 + ((k * 17 + f * 9) % 48);
        const fy = 95 + ((k + f) % 5);
        const fi = (fy * w + fx) * 4;
        if (dst[fi + 3] > 128) {
          dst[fi] = 224;
          dst[fi + 1] = 248;
          dst[fi + 2] = 255;
        }
      }
      ctx.putImageData(frameImg, f * w, 0);
    }

    const tex = this.textures.addCanvas('anim_waterfall', sheet);
    for (let f = 0; f < frames; f++) {
      tex.add(f, 0, f * w, 0, w, h);
    }
    if (!this.anims.exists('waterfall_flow')) {
      this.anims.create({
        key: 'waterfall_flow',
        frames: Array.from({ length: frames }, (_, f) => ({ key: 'anim_waterfall', frame: f })),
        frameRate: 8,
        repeat: -1,
      });
    }
  }

  setupRiverWaterEffects() {
    if (!this.textures.exists('river_flow_tex')) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 96;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, 64, 96);

      // Shimmering East-flowing current streaks and wave crests
      const streaks = [
        [4, 8, 12, 'rgba(155, 224, 255, 0.35)'],
        [28, 14, 16, 'rgba(220, 248, 255, 0.42)'],
        [44, 22, 10, 'rgba(115, 195, 245, 0.32)'],
        [10, 38, 18, 'rgba(215, 246, 255, 0.40)'],
        [36, 46, 14, 'rgba(145, 218, 255, 0.36)'],
        [6, 58, 14, 'rgba(205, 242, 255, 0.34)'],
        [30, 68, 18, 'rgba(228, 250, 255, 0.42)'],
        [12, 82, 16, 'rgba(145, 218, 255, 0.36)'],
        [42, 88, 12, 'rgba(220, 248, 255, 0.38)'],
      ];
      for (const [sx, sy, sw, col] of streaks) {
        ctx.fillStyle = col;
        ctx.fillRect(sx, sy, sw, 2);
        if (sw >= 14) {
          ctx.fillRect((sx + 3) % 64, sy - 1, 5, 1);
        }
      }
      this.textures.addCanvas('river_flow_tex', c);
    }

    // Overlay flowing water west & east of bridge + beneath waterfall mouth (depth 2: over river tiles, under bridge/sprites)
    const addLane = (x, y, w, h) => {
      const ts = this.add.tileSprite(x + w / 2, y + h / 2, w, h, 'river_flow_tex').setDepth(2);
      this.riverFlowSprites.push(ts);
    };
    addLane(32, 320, 416, 96);
    addLane(544, 320, 384, 96);
    addLane(160, 288, 96, 32);
  }

  update(time, delta) {
    for (const ts of this.riverFlowSprites || []) {
      ts.tilePositionX -= delta * 0.036;
    }

    if (!this.playerSprite) return;

    this.playerSprite.setDepth(this.playerSprite.y);

    if (this.isUiBlocked()) {
      this.hud.resetTouchInput();
      this.playerSprite.setVelocity(0, 0);
      this.playerSprite.anims.stop();
      for (const item of this.interactables) {
        if ((item.type === 'enemy' || item.type === 'npc') && item.spr?.body) {
          item.spr.setVelocity(0, 0);
          if (item.isDirectionalWalk) item.spr.anims.stop();
        }
      }
      return;
    }

    const speed = 155;
    let vx = 0;
    let vy = 0;

    if (this.cursors.left.isDown || this.keys.a.isDown) vx = -1;
    else if (this.cursors.right.isDown || this.keys.d.isDown) vx = 1;
    if (this.cursors.up.isDown || this.keys.w.isDown) vy = -1;
    else if (this.cursors.down.isDown || this.keys.s.isDown) vy = 1;

    if (vx !== 0 && vy !== 0) {
      vx *= 0.7071;
      vy *= 0.7071;
    } else if (vx === 0 && vy === 0) {
      const joy = this.hud.getMoveVector();
      if (joy.x !== 0 || joy.y !== 0) {
        vx = joy.x;
        vy = joy.y;
      }
    }

    this.playerSprite.setVelocity(vx * speed, vy * speed);

    const clsKey = this.gameState.getClassDef().spriteKey;
    if (vx !== 0 || vy !== 0) {
      if (Math.abs(vx) > Math.abs(vy)) {
        this.playerFacing = vx < 0 ? 'left' : 'right';
      } else {
        this.playerFacing = vy < 0 ? 'up' : 'down';
      }
      this.playerSprite.play(`${clsKey}_walk_${this.playerFacing}`, true);
    } else {
      this.playerSprite.anims.stop();
      const idleFrames = { down: 0, up: 4, left: 8, right: 12 };
      this.playerSprite.setFrame(idleFrames[this.playerFacing] ?? 0);
    }

    // Track current tile cleanly
    this.gameState.playerTile = {
      tx: Math.floor(this.playerSprite.x / TILE_SIZE),
      ty: Math.floor(this.playerSprite.y / TILE_SIZE),
    };

    // Patrol & chase AI for active enemies, plus bounded tether stroll for NPCs
    this.updateEnemies(time, delta);
    this.updateNpcs(time);

    // Find closest interactable
    let nearest = null;
    let bestDist = Infinity;
    for (const item of this.interactables) {
      const d = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, item.x, item.y);
      if (d <= item.radius && d < bestDist) {
        bestDist = d;
        nearest = item;
      }
      // Auto-trigger Castle Courtyard <-> Castle Interior door portal
      if (item.type === 'castle_door' && !this.transitionLock) {
        if (
          Math.abs(this.playerSprite.x - item.x) <= item.hitHalfW &&
          Math.abs(this.playerSprite.y - item.y) <= item.hitHalfH
        ) {
          this.handleCastleDoor(item.enterInterior);
          return;
        }
      }
      // Auto-trigger invisible area exit anywhere across the 3-tile exit corridor
      if (item.type === 'exit' && !this.transitionLock) {
        const isNS = item.exit.direction === 'North' || item.exit.direction === 'South';
        const hitX = Math.abs(this.playerSprite.x - item.x) <= (isNS ? 46 : 20);
        const hitY = Math.abs(this.playerSprite.y - item.y) <= (isNS ? 20 : 46);
        if (hitX && hitY) {
          this.handleAreaTransition(item.exit);
          return;
        }
      }
    }

    this.currentNearest = nearest;
    this.hud.setInteractPrompt(nearest ? nearest.prompt : null, nearest?.type ?? null);
  }

  updateEnemies(time, delta) {
    const mapW = MAP_COLS * TILE_SIZE;
    const mapH = MAP_ROWS * TILE_SIZE;
    const px = this.playerSprite.x;
    const py = this.playerSprite.y;

    for (const item of this.interactables) {
      if (item.type !== 'enemy' || !item.spr?.body) continue;

      const spr = item.spr;
      item.x = spr.x;
      item.y = spr.y;
      spr.setDepth(spr.y);

      const distToPlayer = Phaser.Math.Distance.Between(px, py, item.x, item.y);
      const distFromHome = Phaser.Math.Distance.Between(item.x, item.y, item.homeX, item.homeY);
      const canAggro = time >= (item.cooldownUntil || 0) && time >= (this.spawnGraceUntil || 0);

      if (canAggro && distToPlayer <= item.aggroRadius && distFromHome <= item.leashRadius) {
        item.chasing = true;
      } else if (!canAggro || distToPlayer > item.aggroRadius * 1.35 || distFromHome > item.leashRadius) {
        item.chasing = false;
      }

      let tx = item.patrolTargetX;
      let ty = item.patrolTargetY;
      let moveSpeed = item.patrolSpeed;

      if (item.chasing) {
        tx = px;
        ty = py;
        moveSpeed = item.chaseSpeed;
        spr.anims.timeScale = 1.65;
      } else {
        spr.anims.timeScale = 1.0;
        if (distFromHome > item.patrolRadius * 1.15) {
          tx = item.homeX;
          ty = item.homeY;
          moveSpeed = item.patrolSpeed * 1.25;
        } else {
          const distTarget = Phaser.Math.Distance.Between(item.x, item.y, tx, ty);
          const blocked = spr.body.blocked.left || spr.body.blocked.right || spr.body.blocked.up || spr.body.blocked.down;
          if (distTarget < 10 || blocked) {
            if (time >= item.nextPatrolAt) {
              const ang = Math.random() * Math.PI * 2;
              const r = Phaser.Math.Between(24, item.patrolRadius);
              item.patrolTargetX = Phaser.Math.Clamp(item.homeX + Math.cos(ang) * r, 48, mapW - 48);
              item.patrolTargetY = Phaser.Math.Clamp(item.homeY + Math.sin(ang) * r, 48, mapH - 48);
              item.nextPatrolAt = time + Phaser.Math.Between(900, 1900);
            } else {
              moveSpeed = 0;
            }
          }
        }
      }

      if (moveSpeed > 0) {
        const dx = tx - item.x;
        const dy = ty - item.y;
        const len = Math.hypot(dx, dy) || 1;
        let vx = (dx / len) * moveSpeed;
        let vy = (dy / len) * moveSpeed;

        // Slide smoothly along walls/obstacles when chasing
        if (item.chasing) {
          if ((spr.body.blocked.left || spr.body.blocked.right) && Math.abs(dy) > 4) {
            vy = Math.sign(dy) * moveSpeed;
          }
          if ((spr.body.blocked.up || spr.body.blocked.down) && Math.abs(dx) > 4) {
            vx = Math.sign(dx) * moveSpeed;
          }
        }

        spr.setVelocity(vx, vy);
        if (item.isDirectionalWalk) {
          spr.setFlipX(false);
          item.facing = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : (vy < 0 ? 'up' : 'down');
          spr.play(`enemy_${item.enemyKey}_walk_${item.facing}`, true);
        } else if (Math.abs(vx) > 4) {
          spr.setFlipX(vx < 0);
        }
      } else {
        spr.setVelocity(0, 0);
        if (item.isDirectionalWalk) {
          spr.anims.stop();
          const idleFrames = { down: 0, up: 4, left: 8, right: 12 };
          spr.setFrame(idleFrames[item.facing] ?? 0);
        }
      }

      // Chasing enemy catches player on physical contact -> enter combat
      if (canAggro && !this.transitionLock && distToPlayer <= item.engageDist) {
        item.contactMs += delta;
        if (item.contactMs >= 160) {
          item.contactMs = 0;
          this.transitionLock = true;
          this.playerSprite.setVelocity(0, 0);
          spr.setVelocity(0, 0);
          AudioManager.playHit();
          ModalManager.showToast(`${item.enemyDef.name} caught you!`);
          this.time.delayedCall(120, () => {
            this.transitionLock = false;
            this.startBattle(item.enemyKey, item.fixed !== false);
          });
          return;
        }
      } else {
        item.contactMs = 0;
      }
    }
  }

  updateNpcs(time) {
    const mapW = MAP_COLS * TILE_SIZE;
    const mapH = MAP_ROWS * TILE_SIZE;
    const px = this.playerSprite.x;
    const py = this.playerSprite.y;
    const idleFrames = { down: 0, up: 4, left: 8, right: 12 };

    for (const item of this.interactables) {
      if (item.type !== 'npc' || !item.spr?.body) continue;

      const spr = item.spr;
      item.x = spr.x;
      item.y = spr.y;
      spr.setDepth(spr.y);

      const distToPlayer = Phaser.Math.Distance.Between(px, py, item.x, item.y);
      const distFromHome = Phaser.Math.Distance.Between(item.x, item.y, item.homeX, item.homeY);

      let vx = 0;
      let vy = 0;

      if (distToPlayer <= 56) {
        // Pause politely and face the player when close enough to speak
        const dx = px - item.x;
        const dy = py - item.y;
        if (Math.abs(dx) > Math.abs(dy)) {
          item.facing = dx < 0 ? 'left' : 'right';
        } else {
          item.facing = dy < 0 ? 'up' : 'down';
        }
        if (!item.isDirectionalWalk && Math.abs(dx) > 4) {
          spr.setFlipX(dx < 0);
        }
      } else {
        let tx = item.patrolTargetX;
        let ty = item.patrolTargetY;
        let spd = item.patrolSpeed;

        if (distFromHome > item.patrolRadius * 1.1) {
          tx = item.homeX;
          ty = item.homeY;
        } else {
          const distTarget = Phaser.Math.Distance.Between(item.x, item.y, tx, ty);
          const blocked =
            spr.body.blocked.left || spr.body.blocked.right || spr.body.blocked.up || spr.body.blocked.down;
          if (distTarget < 6 || blocked) {
            if (time >= item.nextPatrolAt) {
              const ang = Math.random() * Math.PI * 2;
              const r = Phaser.Math.Between(14, item.patrolRadius);
              item.patrolTargetX = Phaser.Math.Clamp(item.homeX + Math.cos(ang) * r, 40, mapW - 40);
              item.patrolTargetY = Phaser.Math.Clamp(item.homeY + Math.sin(ang) * r, 40, mapH - 40);
              item.nextPatrolAt = time + Phaser.Math.Between(1100, 2400);
            } else {
              spd = 0;
            }
          }
        }

        if (spd > 0) {
          const dx = tx - item.x;
          const dy = ty - item.y;
          const len = Math.hypot(dx, dy) || 1;
          vx = (dx / len) * spd;
          vy = (dy / len) * spd;
          if (Math.abs(vx) > Math.abs(vy)) {
            item.facing = vx < 0 ? 'left' : 'right';
          } else {
            item.facing = vy < 0 ? 'up' : 'down';
          }
        }
      }

      spr.setVelocity(vx, vy);
      if (item.isDirectionalWalk) {
        if (Math.abs(vx) > 2 || Math.abs(vy) > 2) {
          spr.play(`${item.npc.spriteKey}_walk_${item.facing}`, true);
        } else {
          spr.anims.stop();
          spr.setFrame(idleFrames[item.facing] ?? 0);
        }
      } else {
        if (Math.abs(vx) > 2) spr.setFlipX(vx < 0);
        spr.play(`${item.npc.spriteKey}_idle`, true);
      }
    }
  }

  triggerInteractable(item) {
    if (!item) return;

    if (item.type === 'castle_door') {
      this.handleCastleDoor(item.enterInterior);
      return;
    }

    if (item.type === 'exit') {
      this.handleAreaTransition(item.exit);
      return;
    }

    if (item.type === 'npc') {
      AudioManager.playClick();
      GameModals.openNpcDialogue(item.npc, this.gameState, () => {
        this.hud.render();
      });
      return;
    }

    if (item.type === 'object') {
      const res = this.gameState.investigateObject(this.gameState.currentLocation, item.obj.name);
      if (!res.ok) return;
      if (res.alreadyFound) {
        ModalManager.showNotice({
          title: item.obj.name,
          message: `${res.message}<br/><br/><span style="color:var(--text-muted);">Already investigated.</span>`,
        });
      } else {
        AudioManager.playPickup();
        if (item.obj.openedSpriteKey) {
          item.spr.setTexture(item.obj.openedSpriteKey);
        }
        item.spr.setAlpha(0.75);
        ModalManager.showNotice({
          title: `Discovered: ${item.obj.name}`,
          message: `${res.message}${res.rewardText ? `<br/><br/><strong style="color:#f4d37a;">${res.rewardText}</strong>` : ''}`,
        });
      }
      return;
    }

    if (item.type === 'puzzle') {
      AudioManager.playClick();
      GameModals.openPuzzleModal(
        this.gameState.currentLocation,
        item.puzzle.name,
        this.gameState,
        () => {
          if (item.puzzle.solvedSpriteKey) {
            item.spr.setTexture(item.puzzle.solvedSpriteKey);
          }
          item.prompt = `${item.puzzle.name} (Solved)`;
          this.spawnAvailableEnemies(this.gameState.currentLocation);
          this.hud.render();
        }
      );
      return;
    }

    if (item.type === 'enemy') {
      AudioManager.playClick();
      GameModals.openEnemyInspectModal(
        item.enemyKey,
        () => this.startBattle(item.enemyKey, item.fixed !== false),
        () => {
          item.cooldownUntil = this.time.now + 2400;
          item.chasing = false;
        }
      );
    }
  }

  handleCastleDoor(enterInterior) {
    if (this.transitionLock) return;
    this.transitionLock = true;
    this.playerSprite.setVelocity(0, 0);

    this.gameState.inCastleInterior = Boolean(enterInterior);
    this.gameState.playerTile = enterInterior
      ? { ...CASTLE_COURTYARD_META.door.enterTile }
      : { tx: CASTLE_COURTYARD_META.door.tx, ty: 12 };
    SaveSystem.save(this.gameState);

    AudioManager.playPickup();
    this.cameras.main.fadeOut(180, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.buildCurrentArea();
      this.cameras.main.fadeIn(200, 0, 0, 0);
      ModalManager.showToast(enterInterior ? 'Entered Eldoria Castle Interior' : 'Stepped outside to Castle Grounds');
      setTimeout(() => {
        this.transitionLock = false;
      }, 280);
    });
  }

  handleAreaTransition(exit) {
    if (this.transitionLock) return;
    this.transitionLock = true;
    this.playerSprite.setVelocity(0, 0);

    const res = this.gameState.travelTo(exit.to, exit.spawnFromHere);
    if (!res.ok) {
      AudioManager.playHit();
      ModalManager.showNotice({
        title: 'Gate Sealed',
        message: res.reason,
        onOk: () => {
          // Gently nudge player slightly back from gate
          this.playerSprite.y -= 24;
          setTimeout(() => {
            this.transitionLock = false;
          }, 300);
        },
      });
      return;
    }

    AudioManager.playPickup();
    this.cameras.main.fadeOut(180, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.buildCurrentArea();
      this.cameras.main.fadeIn(200, 0, 0, 0);
      ModalManager.showToast(`Entered ${AREA_META[exit.to].name}`);

      setTimeout(() => {
        this.transitionLock = false;
      }, 280);
    });
  }

  startBattle(enemyKey, fixed = true) {
    this.hud.unmount();
    this.cleanupKeyboardHandlers();
    this.scene.start('BattleScene', {
      enemyKey,
      fixed,
      location: this.gameState.currentLocation,
    });
  }

  returnToTitle() {
    this.hud.unmount();
    this.cleanupKeyboardHandlers();
    ModalManager.clearScreen();
    this.scene.start('TitleScene');
  }
}
