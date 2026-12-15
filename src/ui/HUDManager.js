import { AREA_META, WORLD_MAP } from '../data/worldData.js';
import { FIXED_ENEMIES } from '../data/enemies.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { AudioManager } from '../systems/AudioManager.js';
import { ModalManager } from './ModalManager.js';
import { GameModals } from './GameModals.js';

export class HUDManager {
  constructor(gameState, callbacks) {
    this.gameState = gameState;
    this.callbacks = callbacks; // { onReturnTitle }
    this.root = null;
    this.unsub = null;
  }

  mount() {
    ModalManager.clearScreen();
    const overlay = ModalManager.getOverlay();
    this.root = document.createElement('div');
    this.root.id = 'world-hud';
    overlay.appendChild(this.root);

    this.render();
    this.unsub = this.gameState.onChange(() => this.render());
  }

  unmount() {
    if (this.unsub) {
      this.unsub();
      this.unsub = null;
    }
    if (this.root) {
      this.root.remove();
      this.root = null;
    }
  }

  setInteractPrompt(text) {
    const el = document.getElementById('hud-interact-prompt');
    if (!el) return;
    if (text) {
      el.textContent = text;
      el.style.display = 'block';
    } else {
      el.style.display = 'none';
    }
  }

  render() {
    if (!this.root) return;
    const gs = this.gameState;
    const p = gs.player;
    const cls = gs.getClassDef();
    const maxHp = gs.getEffectiveMaxHealth();
    const hpPct = Math.max(0, Math.min(100, (p.health / maxHp) * 100));
    const mpPct = Math.max(0, Math.min(100, (p.mana / p.maxMana) * 100));
    const xpReq = p.level * 100;
    const xpPct = Math.max(0, Math.min(100, (p.xp / xpReq) * 100));
    const area = AREA_META[gs.currentLocation];
    const inCastleExterior = gs.currentLocation === 'Castle' && !gs.inCastleInterior;
    const displayAreaName = inCastleExterior
      ? 'Eldoria Castle Grounds'
      : gs.currentLocation === 'Castle'
        ? 'Eldoria Castle — Royal Hall'
        : area.name;
    const displayAreaSub = inCastleExterior ? 'Approach & Enter the Castle Door' : area.subtitle;
    const settings = SaveSystem.loadSettings();

    const minimapPins = Object.keys(WORLD_MAP)
      .map((loc) => {
        const isCurrent = loc === gs.currentLocation;
        const discovered = p.discoveredLocations.has(loc);
        const rem = (FIXED_ENEMIES[loc] || []).filter((k) => !p.defeatedEnemies.has(k)).length;
        const { xPct, yPct } = AREA_META[loc].mapPin;
        let clsName = 'cleared';
        let txt = loc[0];
        if (isCurrent) {
          clsName = 'current';
          txt = 'P';
        } else if (!discovered) {
          clsName = 'unknown';
          txt = '?';
        } else if (rem > 0) {
          clsName = 'enemies';
          txt = 'E';
        }
        return `<div class="minimap-pin ${clsName}" style="left:${xPct}%; top:${yPct}%;" title="${discovered || isCurrent ? loc : 'Unknown'}">${txt}</div>`;
      })
      .join('');

    this.root.innerHTML = `
      <div class="hud-top">
        <div class="rpg-panel hud-player-card" id="hud-player-card" style="cursor:pointer;" title="Click to open Hero Status & Inventory (I)">
          <img class="hud-portrait pixel-art" src="./assets/portraits/${cls.key}.png" alt="${p.className}" />
          <div class="hud-bars">
            <div class="hud-name-row">
              <span>${p.name} &bull; Lv.${p.level} ${p.className}</span>
              <span style="color:#ffd56b;">${p.gold}G</span>
            </div>
            <div class="bar-wrap"><div class="bar-fill bar-hp" style="width:${hpPct}%;"></div><div class="bar-label">HP ${p.health}/${maxHp}</div></div>
            <div class="bar-wrap"><div class="bar-fill bar-mp" style="width:${mpPct}%;"></div><div class="bar-label">MP ${p.mana}/${p.maxMana}</div></div>
            <div class="bar-wrap"><div class="bar-fill bar-xp" style="width:${xpPct}%;"></div><div class="bar-label">XP ${p.xp}/${xpReq}</div></div>
          </div>
        </div>

        <div class="rpg-panel hud-location-card">
          <div class="hud-location-title">${displayAreaName}</div>
          <div class="hud-location-sub">${displayAreaSub}</div>
        </div>

        <div class="hud-right-col">
          ${
            settings.showMinimap
              ? `<div class="rpg-panel hud-minimap-box" id="hud-minimap-btn" style="cursor:pointer;" title="Click to open full World Map (M)">
                  <div style="display:flex; justify-content:space-between; font-family:'Cinzel', serif; font-size:0.74rem; color:var(--gold-bright);">
                    <span>KINGDOM MAP</span><span>[M]</span>
                  </div>
                  <div class="minimap-illustrated"><img class="minimap-bg-img" src="./assets/ui/world_map.png" alt="Minimap" />${minimapPins}</div>
                </div>`
              : ''
          }
        </div>
      </div>

      <div id="hud-interact-prompt" class="rpg-panel interact-toast" style="display:none;"></div>

      <div class="hud-bottom">
        <div class="rpg-panel hud-actions">
          <button class="rpg-btn rpg-btn-sm" id="hud-btn-inv">Inventory (I)</button>
          <button class="rpg-btn rpg-btn-sm" id="hud-btn-quests">Quests (J)</button>
          <button class="rpg-btn rpg-btn-sm" id="hud-btn-map">Map (M)</button>
          <button class="rpg-btn rpg-btn-sm rpg-btn-primary" id="hud-btn-save">Save</button>
          <button class="rpg-btn rpg-btn-sm" id="hud-btn-menu">Menu (Esc)</button>
        </div>
        <div class="rpg-panel hud-controls-hint">
          <kbd>WASD</kbd>/<kbd>Arrows</kbd> Move &bull; <kbd>E</kbd> Interact
        </div>
      </div>
    `;

    this.root.querySelector('#hud-btn-inv').addEventListener('click', () => {
      AudioManager.playClick();
      if (document.getElementById('inv-modal')) {
        ModalManager.closeModal('inv-modal');
      } else {
        GameModals.openInventoryAndStatus(gs, () => this.render());
      }
    });
    this.root.querySelector('#hud-player-card')?.addEventListener('click', () => {
      AudioManager.playClick();
      if (document.getElementById('inv-modal')) {
        ModalManager.closeModal('inv-modal');
      } else {
        GameModals.openInventoryAndStatus(gs, () => this.render());
      }
    });
    this.root.querySelector('#hud-btn-quests').addEventListener('click', () => {
      AudioManager.playClick();
      GameModals.openQuestsAndJournal(gs);
    });
    this.root.querySelector('#hud-btn-map').addEventListener('click', () => {
      AudioManager.playClick();
      GameModals.openWorldMap(gs);
    });
    this.root.querySelector('#hud-minimap-btn')?.addEventListener('click', () => {
      AudioManager.playClick();
      GameModals.openWorldMap(gs);
    });
    this.root.querySelector('#hud-btn-save').addEventListener('click', () => {
      AudioManager.playPickup();
      const res = SaveSystem.save(gs);
      ModalManager.showToast(res.ok ? 'Game saved successfully!' : res.error);
    });
    this.root.querySelector('#hud-btn-menu').addEventListener('click', () => {
      AudioManager.playClick();
      GameModals.openPauseMenu(gs, {
        onReturnTitle: this.callbacks.onReturnTitle,
        onRefresh: () => this.render(),
      });
    });
  }
}
