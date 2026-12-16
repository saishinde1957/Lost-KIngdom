import Phaser from 'phaser';
import { AREA_META } from '../data/worldData.js';
import { BOSS_KEYS, HI_RES_DIRECTIONAL_ENEMIES } from '../data/enemies.js';
import { ITEMS } from '../data/items.js';
import { AudioManager } from '../systems/AudioManager.js';
import { ModalManager } from '../ui/ModalManager.js';

export class BattleScene extends Phaser.Scene {
  constructor() {
    super('BattleScene');
  }

  init(data) {
    this.enemyKey = data.enemyKey;
    this.fixed = data.fixed !== false;
    this.location = data.location || 'Forest';
  }

  create() {
    this.gameState = this.registry.get('gameState');
    this.enemy = this.gameState.createEnemyInstance(this.enemyKey);
    this.cls = this.gameState.getClassDef();
    this.busy = false;
    this.battleEnded = false;
    this.logs = [`A battle begins: ${this.gameState.player.name} vs ${this.enemy.name}!`];

    const w = this.scale.width;
    const h = this.scale.height;

    const bgKey = AREA_META[this.location]?.bgKey || 'bg_forest';
    const bg = this.add.image(w / 2, h / 2, bgKey);
    bg.setDisplaySize(w, h);

    // Subtle ground shadows
    this.playerBaseX = Math.round(w * 0.27);
    this.playerBaseY = Math.round(h * 0.62);
    this.enemyBaseX = Math.round(w * 0.73);
    this.enemyBaseY = Math.round(h * 0.59);

    const isHiRes = HI_RES_DIRECTIONAL_ENEMIES.has(this.enemy.key);
    const isBoss = BOSS_KEYS.has(this.enemy.key);

    this.add.ellipse(this.playerBaseX, this.playerBaseY + 56, 92, 24, 0x000000, 0.42);
    this.add.ellipse(
      this.enemyBaseX,
      this.enemyBaseY + (isHiRes && isBoss ? 68 : 54),
      isBoss ? 132 : 108,
      26,
      0x000000,
      0.45
    );

    this.playerSprite = this.add
      .sprite(this.playerBaseX, this.playerBaseY, this.cls.spriteKey)
      .setScale(2.8);
    this.playerSprite.play(`${this.cls.spriteKey}_battle_idle`);

    const enemyScale = isHiRes
      ? (isBoss ? 1.95 : 1.6)
      : isBoss
        ? 2.8
        : 3.2;
    this.enemySprite = this.add
      .sprite(this.enemyBaseX, this.enemyBaseY, `enemy_${this.enemy.key}`)
      .setScale(enemyScale);
    this.enemySprite.play(`enemy_${this.enemy.key}_idle`);

    this.mountBattleOverlay();

    this.events.once('shutdown', () => {
      document.getElementById('battle-hud-overlay')?.remove();
    });

    // Check speed order for Round 1
    this.startRound();
  }

  mountBattleOverlay() {
    ModalManager.clearScreen();
    const overlay = ModalManager.getOverlay();
    this.overlayRoot = document.createElement('div');
    this.overlayRoot.id = 'battle-hud-overlay';
    this.overlayRoot.className = 'battle-overlay';
    overlay.appendChild(this.overlayRoot);
    this.renderBattleUI();
  }

  renderBattleUI() {
    if (!this.overlayRoot) return;
    const p = this.gameState.player;
    const maxHp = this.gameState.getEffectiveMaxHealth();
    const pHpPct = Math.max(0, Math.min(100, (p.health / maxHp) * 100));
    const pMpPct = Math.max(0, Math.min(100, (p.mana / p.maxMana) * 100));
    const eHpPct = Math.max(0, Math.min(100, (this.enemy.health / this.enemy.maxHealth) * 100));

    const pSpd = this.gameState.getEffectiveSpeed();
    const speedNote =
      pSpd >= this.enemy.speed
        ? `Speed ${pSpd} vs ${this.enemy.speed} (You act first)`
        : `Speed ${pSpd} vs ${this.enemy.speed} (${this.enemy.name} acts first)`;

    const disabledAttr = this.busy || this.battleEnded ? 'disabled' : '';
    const logLines = this.logs
      .slice(-6)
      .map((line) => `<div>&rsaquo; ${line}</div>`)
      .join('');

    this.overlayRoot.innerHTML = `
      <div class="battle-top-bars">
        <div class="rpg-panel battle-unit-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
            <strong class="rpg-title" style="font-size:0.95rem;">${p.name} (Lv.${p.level})</strong>
            <span class="badge">${p.className}</span>
          </div>
          <div class="bar-wrap" style="margin-bottom:5px;"><div class="bar-fill bar-hp" style="width:${pHpPct}%;"></div><div class="bar-label">HP ${p.health}/${maxHp}</div></div>
          <div class="bar-wrap"><div class="bar-fill bar-mp" style="width:${pMpPct}%;"></div><div class="bar-label">MP ${p.mana}/${p.maxMana}</div></div>
        </div>

        <div class="rpg-panel" style="padding:6px 12px; align-self:flex-start; text-align:center;">
          <div class="rpg-title" style="font-size:0.84rem;">${this.fixed ? 'Encounter' : 'Wild Ambush'}</div>
          <div style="font-size:0.82rem; color:var(--text-muted);">${speedNote}</div>
        </div>

        <div class="rpg-panel battle-unit-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
            <strong class="rpg-title" style="font-size:0.95rem;">${this.enemy.name}</strong>
            <span class="badge">Lv.${this.enemy.level}</span>
          </div>
          <div class="bar-wrap" style="margin-bottom:4px;"><div class="bar-fill bar-hp" style="width:${eHpPct}%;"></div><div class="bar-label">HP ${this.enemy.health}/${this.enemy.maxHealth}</div></div>
          <div style="font-size:0.82rem; color:var(--text-muted);">
            Weakness: <strong style="color:#ffd56b;">${this.enemy.weakness ? this.enemy.weakness.toUpperCase() : 'None'}</strong>
          </div>
        </div>
      </div>

      <div class="battle-bottom-dock">
        <div class="rpg-panel battle-actions-grid">
          <button class="rpg-btn rpg-btn-primary" id="bat-attack" ${disabledAttr}>Attack</button>
          <button class="rpg-btn" id="bat-skill" ${disabledAttr}>${this.cls.ability} (${this.cls.abilityCost} MP)</button>
          <button class="rpg-btn" id="bat-items" ${disabledAttr}>Items</button>
          <button class="rpg-btn" id="bat-run" ${disabledAttr}>Escape</button>
        </div>
        <div class="rpg-panel battle-log-box" id="battle-log-scroll">${logLines}</div>
      </div>
    `;

    const logEl = this.overlayRoot.querySelector('#battle-log-scroll');
    if (logEl) logEl.scrollTop = logEl.scrollHeight;

    this.overlayRoot.querySelector('#bat-attack').addEventListener('click', () => this.onPlayerAttack());
    this.overlayRoot.querySelector('#bat-skill').addEventListener('click', () => this.onPlayerSkill());
    this.overlayRoot.querySelector('#bat-items').addEventListener('click', () => this.onPlayerItems());
    this.overlayRoot.querySelector('#bat-run').addEventListener('click', () => this.onPlayerEscape());
  }

  addLog(msg) {
    this.logs.push(msg);
    this.renderBattleUI();
  }

  showFloatingText(x, y, text, color = '#ffffff', big = false) {
    const txt = this.add
      .text(x, y - 40, text, {
        fontFamily: 'Cinzel, serif',
        fontSize: big ? '24px' : '18px',
        fontStyle: 'bold',
        color,
        stroke: '#090d18',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(500);

    this.tweens.add({
      targets: txt,
      y: txt.y - 46,
      alpha: { from: 1, to: 0 },
      duration: 950,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  spawnHitBurst(x, y, color = 0xffe066) {
    for (let i = 0; i < 10; i++) {
      const p = this.add.circle(x, y, Phaser.Math.Between(2, 4), color, 0.95).setDepth(450);
      const angle = (Math.PI * 2 * i) / 10;
      const dist = Phaser.Math.Between(18, 46);
      this.tweens.add({
        targets: p,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        duration: 360,
        onComplete: () => p.destroy(),
      });
    }
  }

  async startRound() {
    if (this.battleEnded) return;
    const playerFirst = this.gameState.getEffectiveSpeed() >= this.enemy.speed;
    if (!playerFirst) {
      this.busy = true;
      this.addLog(`${this.enemy.name} is faster and acts first!`);
      await this.delay(450);
      await this.executeEnemyTurn();
      if (this.gameState.player.health <= 0) {
        await this.handleDefeat();
        return;
      }
      this.busy = false;
      this.renderBattleUI();
    }
  }

  async onPlayerAttack() {
    if (this.busy || this.battleEnded) return;
    this.busy = true;
    this.renderBattleUI();

    let dmg = this.gameState.getEffectiveAttack() + Phaser.Math.Between(-3, 5);
    const isCrit = Math.random() < 0.1;
    if (isCrit) dmg = Math.floor(dmg * 1.5);
    let weakHit = false;
    if (this.enemy.weakness === 'physical') {
      dmg = Math.floor(dmg * 1.25);
      weakHit = true;
    }
    dmg = Math.max(1, dmg);

    await this.animatePlayerStrike('attack', 0xffe484);
    if (isCrit) {
      AudioManager.playCrit();
      this.cameras.main.shake(160, 0.01);
      this.addLog(`CRITICAL HIT! You deal ${dmg} damage to ${this.enemy.name}!`);
      this.showFloatingText(this.enemyBaseX, this.enemyBaseY - 24, `CRIT! -${dmg}`, '#ffde59', true);
    } else {
      AudioManager.playAttack();
      this.addLog(`You deal ${dmg} damage to ${this.enemy.name}!${weakHit ? ' (Weakness!)' : ''}`);
      this.showFloatingText(this.enemyBaseX, this.enemyBaseY, `-${dmg}${weakHit ? '!' : ''}`, '#ffffff');
    }

    this.enemy.health = Math.max(0, this.enemy.health - dmg);
    await this.animateEnemyHurt();

    await this.finishPlayerAction(true);
  }

  async onPlayerSkill() {
    if (this.busy || this.battleEnded) return;
    const p = this.gameState.player;
    if (p.mana < this.cls.abilityCost) {
      AudioManager.playHit();
      this.addLog(`Not enough mana for ${this.cls.ability}! (Needs ${this.cls.abilityCost} MP)`);
      return;
    }

    this.busy = true;
    this.renderBattleUI();

    p.mana -= this.cls.abilityCost;
    let dmg = Math.floor(this.gameState.getEffectiveAttack() * this.cls.abilityMultiplier);
    let weakBonus = false;
    if (['fire', 'magic', 'lightning', 'light'].includes(this.enemy.weakness)) {
      const mul = ['fire', 'lightning', 'light'].includes(this.enemy.weakness) ? 1.4 : 1.15;
      dmg = Math.floor(dmg * mul);
      weakBonus = true;
    }
    dmg = Math.max(1, dmg);

    const burstCol =
      this.cls.abilityElement === 'fire'
        ? 0xff7733
        : this.cls.abilityElement === 'pierce'
          ? 0x77ff99
          : 0xffcc44;

    AudioManager.playSkill(this.cls.abilityElement);
    await this.animatePlayerStrike('skill', burstCol);
    this.cameras.main.shake(150, 0.008);

    if (weakBonus) {
      this.addLog(`The enemy is vulnerable to your magic! ${this.cls.ability} deals ${dmg} damage!`);
      this.showFloatingText(this.enemyBaseX, this.enemyBaseY - 20, `WEAKNESS! -${dmg}`, '#ff944d', true);
    } else {
      this.addLog(`${this.cls.ability} deals ${dmg} damage to ${this.enemy.name}!`);
      this.showFloatingText(this.enemyBaseX, this.enemyBaseY, `-${dmg}`, '#77d4ff', true);
    }

    this.enemy.health = Math.max(0, this.enemy.health - dmg);
    await this.animateEnemyHurt();

    await this.finishPlayerAction(true);
  }

  onPlayerItems() {
    if (this.busy || this.battleEnded) return;
    const p = this.gameState.player;
    const usableNames = ['Health Potion', 'Mana Potion', 'Herb', 'Rare Crystal'].filter(
      (n) => (p.inventory[n] || 0) > 0
    );

    if (!usableNames.length) {
      AudioManager.playHit();
      this.addLog('You have no usable potions or herbs.');
      return;
    }

    const modal = ModalManager.openModal({
      id: 'battle-items-modal',
      title: 'Use Battle Item',
      bodyHtml: usableNames
        .map((name) => {
          const item = ITEMS[name];
          return `
            <div class="list-row">
              <div style="display:flex; align-items:center; gap:10px;">
                <img class="item-icon pixel-art" src="./assets/ui/${item.icon.replace('icon_', '')}.png" alt="${name}" />
                <div><strong>${name}</strong> x${p.inventory[name]}<div style="font-size:0.86rem; color:var(--text-muted);">${item.description}</div></div>
              </div>
              <button class="rpg-btn rpg-btn-sm rpg-btn-primary" data-buse="${name}">Use</button>
            </div>
          `;
        })
        .join(''),
    });
    if (!modal) return;

    modal.box.querySelectorAll('[data-buse]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const name = btn.dataset.buse;
        modal.backdrop.remove();
        this.busy = true;
        this.renderBattleUI();
        const res = this.gameState.useItem(name);
        if (res.ok) {
          AudioManager.playHeal();
          this.addLog(res.message);
          this.showFloatingText(
            this.playerBaseX,
            this.playerBaseY,
            res.healed ? `+${res.healed} HP` : `+${res.restored} MP`,
            res.healed ? '#72f28b' : '#72b6ff'
          );
          await this.delay(450);
          await this.finishPlayerAction(true);
        } else {
          this.busy = false;
          this.renderBattleUI();
        }
      });
    });
  }

  async onPlayerEscape() {
    if (this.busy || this.battleEnded) return;
    if (this.fixed && BOSS_KEYS.has(this.enemy.key)) {
      AudioManager.playHit();
      this.addLog('You cannot flee from this guardian encounter!');
      return;
    }

    this.busy = true;
    this.renderBattleUI();

    const spd = this.gameState.getEffectiveSpeed();
    const chance = Math.max(0.15, Math.min(0.85, 0.45 + (spd - this.enemy.speed) * 0.01));
    if (Math.random() < chance) {
      AudioManager.playPickup();
      this.addLog('You escaped the battle safely!');
      this.battleEnded = true;
      await this.delay(650);
      this.scene.start('WorldScene');
      return;
    }

    AudioManager.playHit();
    this.addLog('You failed to escape!');
    await this.delay(450);
    await this.finishPlayerAction(true);
  }

  async finishPlayerAction(acted) {
    if (this.enemy.health <= 0) {
      await this.handleVictory();
      return;
    }

    const playerFirst = this.gameState.getEffectiveSpeed() >= this.enemy.speed;
    if (playerFirst && acted) {
      await this.delay(380);
      await this.executeEnemyTurn();
      if (this.gameState.player.health <= 0) {
        await this.handleDefeat();
        return;
      }
      this.busy = false;
      this.renderBattleUI();
    } else {
      // Enemy already went first in startRound; begin next round!
      this.busy = false;
      this.renderBattleUI();
      await this.delay(260);
      await this.startRound();
    }
  }

  async executeEnemyTurn() {
    const def = this.gameState.getDefense();
    let dmg = this.enemy.attackPower + Phaser.Math.Between(-2, 4);
    const isCrit = Math.random() < 0.12;
    if (isCrit) dmg = Math.floor(dmg * 1.4);
    dmg = Math.max(1, dmg - def);

    await this.animateEnemyStrike();
    this.gameState.player.health = Math.max(0, this.gameState.player.health - dmg);

    if (isCrit) {
      AudioManager.playCrit();
      this.cameras.main.shake(160, 0.01);
      this.addLog(`${this.enemy.name} lands a CRITICAL attack for ${dmg} damage!`);
      this.showFloatingText(this.playerBaseX, this.playerBaseY - 18, `CRIT! -${dmg}`, '#ff5e5e', true);
    } else {
      AudioManager.playHit();
      this.addLog(`${this.enemy.name} attacks for ${dmg} damage!`);
      this.showFloatingText(this.playerBaseX, this.playerBaseY, `-${dmg}`, '#ff7878');
    }

    await this.animatePlayerHurt();
    this.renderBattleUI();
  }

  async handleVictory() {
    this.battleEnded = true;
    this.enemySprite.play(`enemy_${this.enemy.key}_defeat`);
    AudioManager.playVictory();

    const res = this.gameState.handleCombatVictory(this.enemy, this.fixed);
    if (res.levels.length > 0) {
      AudioManager.playLevelUp();
    }
    this.addLog(`VICTORY! You defeated ${this.enemy.name}!`);
    this.renderBattleUI();

    await this.delay(750);

    const lines = [
      `<strong>+${res.xp} XP</strong> &bull; <strong>+${res.gold} Gold</strong>`,
      ...res.levels.map((lv) => `<span style="color:#ffdf78;">LEVEL UP! You reached Level ${lv}!</span>`),
      res.reward ? `<span style="color:#96f0a5;">Major Relic Obtained: <strong>${res.reward}</strong>!</span>` : null,
      ...(res.questUpdates?.completed || []).map((q) => `<span style="color:#96f0a5;">Quest Completed: ${q}!</span>`),
      ...(res.questUpdates?.started || []).map((q) => `<span style="color:#8cd8ff;">New Quest: ${q}</span>`),
    ].filter(Boolean);

    ModalManager.showNotice({
      title: `Victory! ${this.enemy.name} Defeated`,
      message: lines.join('<br/>'),
      buttonText: 'Continue',
      onOk: () => {
        if (this.enemy.key === 'fallen_king') {
          this.registry.set('pendingVictoryModal', true);
        }
        this.scene.start('WorldScene');
      },
    });
  }

  async handleDefeat() {
    this.battleEnded = true;
    this.playerSprite.play(`${this.cls.spriteKey}_death`);
    AudioManager.playDefeat();
    this.addLog('You have been defeated!');
    this.renderBattleUI();

    await this.delay(900);
    this.gameState.handleCombatDefeat();

    ModalManager.showNotice({
      title: 'Defeated in Battle',
      message:
        'You wake up in the <strong>Village clinic</strong>.<br/>Restored to half HP &amp; MP (-10 Gold). Fixed enemies remain at their posts until vanquished.',
      buttonText: 'Return to Village',
      onOk: () => {
        this.scene.start('WorldScene');
      },
    });
  }

  animatePlayerStrike(kind, particleColor) {
    return new Promise((resolve) => {
      this.tweens.add({
        targets: this.playerSprite,
        x: this.playerBaseX + 70,
        duration: 170,
        ease: 'Power2',
        onComplete: () => {
          this.playerSprite.play(`${this.cls.spriteKey}_attack`);
          this.spawnHitBurst(this.enemyBaseX, this.enemyBaseY, particleColor);
          this.time.delayedCall(260, () => {
            this.tweens.add({
              targets: this.playerSprite,
              x: this.playerBaseX,
              duration: 180,
              onComplete: () => {
                this.playerSprite.play(`${this.cls.spriteKey}_battle_idle`);
                resolve();
              },
            });
          });
        },
      });
    });
  }

  animateEnemyHurt() {
    return new Promise((resolve) => {
      this.enemySprite.play(`enemy_${this.enemy.key}_hurt`);
      this.tweens.add({
        targets: this.enemySprite,
        x: this.enemyBaseX + 12,
        duration: 90,
        yoyo: true,
        onComplete: () => {
          if (this.enemy.health > 0) {
            this.enemySprite.play(`enemy_${this.enemy.key}_idle`);
          }
          resolve();
        },
      });
    });
  }

  animateEnemyStrike() {
    return new Promise((resolve) => {
      this.tweens.add({
        targets: this.enemySprite,
        x: this.enemyBaseX - 70,
        duration: 180,
        ease: 'Power2',
        onComplete: () => {
          this.enemySprite.play(`enemy_${this.enemy.key}_attack`);
          this.spawnHitBurst(this.playerBaseX, this.playerBaseY, 0xff5e5e);
          this.time.delayedCall(260, () => {
            this.tweens.add({
              targets: this.enemySprite,
              x: this.enemyBaseX,
              duration: 180,
              onComplete: () => {
                this.enemySprite.play(`enemy_${this.enemy.key}_idle`);
                resolve();
              },
            });
          });
        },
      });
    });
  }

  animatePlayerHurt() {
    return new Promise((resolve) => {
      this.playerSprite.play(`${this.cls.spriteKey}_hurt`);
      this.tweens.add({
        targets: this.playerSprite,
        x: this.playerBaseX - 12,
        duration: 90,
        yoyo: true,
        onComplete: () => {
          if (this.gameState.player.health > 0) {
            this.playerSprite.play(`${this.cls.spriteKey}_battle_idle`);
          }
          resolve();
        },
      });
    });
  }

  delay(ms) {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }
}
