import { AREA_META, WORLD_MAP } from '../data/worldData.js';
import { FIXED_ENEMIES } from '../data/enemies.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { AudioManager } from '../systems/AudioManager.js';
import { ModalManager } from './ModalManager.js';
import { GameModals } from './GameModals.js';

export class HUDManager {
  constructor(gameState, callbacks) {
    this.gameState = gameState;
    this.callbacks = callbacks; // { onReturnTitle, onAction }
    this.root = null;
    this.hudLayer = null;
    this.mobileLayer = null;
    this.unsub = null;
    this.moveVector = { x: 0, y: 0 };
    this.activeTouchId = null;
    this.activePointerId = null;
    this.touchSeen = false;
    this.lastActionTouchAt = 0;
    this._cleanupMobileListeners = null;
  }

  mount() {
    ModalManager.clearScreen();
    const overlay = ModalManager.getOverlay();
    this.root = document.createElement('div');
    this.root.id = 'world-hud';
    this.hudLayer = document.createElement('div');
    this.hudLayer.id = 'hud-main-layer';
    this.mobileLayer = document.createElement('div');
    this.mobileLayer.id = 'mobile-controls-layer';
    this.root.appendChild(this.hudLayer);
    this.root.appendChild(this.mobileLayer);
    overlay.appendChild(this.root);

    this.mountMobileControls();
    this.render();
    this.unsub = this.gameState.onChange(() => this.render());
  }

  unmount() {
    if (this.unsub) {
      this.unsub();
      this.unsub = null;
    }
    if (this._cleanupMobileListeners) {
      this._cleanupMobileListeners();
      this._cleanupMobileListeners = null;
    }
    this.resetTouchInput();
    document.body.classList.remove('touch-controls-active');
    if (this.root) {
      this.root.remove();
      this.root = null;
      this.hudLayer = null;
      this.mobileLayer = null;
    }
  }

  shouldShowTouchControls() {
    const settings = SaveSystem.loadSettings();
    if (settings.touchControls === 'on') return true;
    if (settings.touchControls === 'off') return false;
    const coarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const hasTouchApi = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
    return coarse || hasTouchApi || this.touchSeen;
  }

  updateMobileControlsVisibility() {
    if (!this.mobileLayer) return;
    const show = this.shouldShowTouchControls();
    this.mobileLayer.style.display = show ? 'block' : 'none';
    document.body.classList.toggle('touch-controls-active', show);
    if (!show) this.resetTouchInput();
  }

  getMoveVector() {
    return this.moveVector;
  }

  resetTouchInput() {
    this.activeTouchId = null;
    this.activePointerId = null;
    this.moveVector = { x: 0, y: 0 };
    const knob = document.getElementById('mobile-joystick-knob');
    const base = document.getElementById('mobile-joystick-base');
    if (knob) knob.style.transform = 'translate(0px, 0px)';
    if (base) base.classList.remove('active');
  }

  mountMobileControls() {
    if (!this.mobileLayer) return;
    this.mobileLayer.innerHTML = `
      <div id="mobile-joystick-zone" class="mobile-joystick-zone" aria-label="Movement Joystick">
        <div id="mobile-joystick-base" class="mobile-joystick-base">
          <div class="mobile-joystick-arrows" aria-hidden="true">
            <span class="joy-dir joy-n">&#9650;</span>
            <span class="joy-dir joy-s">&#9660;</span>
            <span class="joy-dir joy-w">&#9664;</span>
            <span class="joy-dir joy-e">&#9654;</span>
          </div>
          <div id="mobile-joystick-knob" class="mobile-joystick-knob"></div>
        </div>
      </div>
      <div class="mobile-action-wrap">
        <button type="button" id="mobile-action-btn" class="mobile-action-btn" aria-label="Interact">
          <span class="mobile-action-main" id="mobile-action-label">ACT</span>
          <span class="mobile-action-sub" id="mobile-action-sub">Interact</span>
        </button>
      </div>
    `;

    const zone = this.mobileLayer.querySelector('#mobile-joystick-zone');
    const base = this.mobileLayer.querySelector('#mobile-joystick-base');
    const knob = this.mobileLayer.querySelector('#mobile-joystick-knob');
    const actionBtn = this.mobileLayer.querySelector('#mobile-action-btn');

    const updateStickFromPoint = (clientX, clientY) => {
      const rect = base.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.38;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR && dist > 0) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      const normX = maxR > 0 ? dx / maxR : 0;
      const normY = maxR > 0 ? dy / maxR : 0;
      const mag = Math.hypot(normX, normY);
      if (mag < 0.16) {
        this.moveVector = { x: 0, y: 0 };
      } else {
        const clampedMag = Math.min(1, mag);
        this.moveVector = {
          x: (normX / mag) * clampedMag,
          y: (normY / mag) * clampedMag,
        };
      }
      base.classList.add('active');
    };

    const onTouchStart = (e) => {
      e.preventDefault();
      if (this.activeTouchId !== null) {
        const stillDown = Array.from(e.touches).some((t) => t.identifier === this.activeTouchId);
        if (stillDown) return;
      }
      const touch = e.changedTouches[0];
      if (!touch) return;
      this.activeTouchId = touch.identifier;
      updateStickFromPoint(touch.clientX, touch.clientY);
    };

    const onTouchMove = (e) => {
      if (this.activeTouchId === null) return;
      e.preventDefault();
      const match =
        Array.from(e.changedTouches).find((t) => t.identifier === this.activeTouchId) ||
        Array.from(e.touches).find((t) => t.identifier === this.activeTouchId);
      if (match) updateStickFromPoint(match.clientX, match.clientY);
    };

    const onTouchEndOrCancel = (e) => {
      if (this.activeTouchId === null) return;
      const ended = Array.from(e.changedTouches).some((t) => t.identifier === this.activeTouchId);
      const stillActive = Array.from(e.touches).some((t) => t.identifier === this.activeTouchId);
      if (ended || !stillActive || e.touches.length === 0) {
        e.preventDefault();
        this.resetTouchInput();
      }
    };

    // Mouse/pen pointer fallback when user enables Touch Controls on PC
    const onPointerDown = (e) => {
      if (e.pointerType === 'touch') return;
      e.preventDefault();
      this.activePointerId = e.pointerId;
      zone.setPointerCapture?.(e.pointerId);
      updateStickFromPoint(e.clientX, e.clientY);
    };
    const onPointerMove = (e) => {
      if (e.pointerType === 'touch' || this.activePointerId !== e.pointerId) return;
      e.preventDefault();
      updateStickFromPoint(e.clientX, e.clientY);
    };
    const onPointerUp = (e) => {
      if (e.pointerType === 'touch' || this.activePointerId !== e.pointerId) return;
      this.resetTouchInput();
    };

    const fireAction = () => {
      if (document.getElementById('npc-dialogue-box')) {
        AudioManager.playClick();
        GameModals.clearTransientDialogue();
        return;
      }
      if (this.callbacks?.onAction) {
        this.callbacks.onAction();
      }
    };

    const onActionTouchStart = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.lastActionTouchAt = Date.now();
      actionBtn.classList.add('pressed');
      fireAction();
    };
    const onActionTouchEnd = (e) => {
      e.preventDefault();
      actionBtn.classList.remove('pressed');
    };
    const onActionClick = (e) => {
      if (Date.now() - this.lastActionTouchAt < 450) return;
      e.stopPropagation();
      fireAction();
    };

    const onWindowFirstTouch = () => {
      if (!this.touchSeen) {
        this.touchSeen = true;
        this.updateMobileControlsVisibility();
      }
    };
    const onWindowReset = () => this.resetTouchInput();
    const onVisibilityReset = () => {
      if (document.hidden) this.resetTouchInput();
    };

    zone.addEventListener('touchstart', onTouchStart, { passive: false });
    zone.addEventListener('touchmove', onTouchMove, { passive: false });
    zone.addEventListener('touchend', onTouchEndOrCancel, { passive: false });
    zone.addEventListener('touchcancel', onTouchEndOrCancel, { passive: false });
    zone.addEventListener('pointerdown', onPointerDown);
    zone.addEventListener('pointermove', onPointerMove);
    zone.addEventListener('pointerup', onPointerUp);
    zone.addEventListener('pointercancel', onPointerUp);

    actionBtn.addEventListener('touchstart', onActionTouchStart, { passive: false });
    actionBtn.addEventListener('touchend', onActionTouchEnd, { passive: false });
    actionBtn.addEventListener('touchcancel', onActionTouchEnd, { passive: false });
    actionBtn.addEventListener('click', onActionClick);

    window.addEventListener('touchstart', onWindowFirstTouch, { passive: true });
    window.addEventListener('blur', onWindowReset);
    document.addEventListener('visibilitychange', onVisibilityReset);

    this._cleanupMobileListeners = () => {
      zone.removeEventListener('touchstart', onTouchStart);
      zone.removeEventListener('touchmove', onTouchMove);
      zone.removeEventListener('touchend', onTouchEndOrCancel);
      zone.removeEventListener('touchcancel', onTouchEndOrCancel);
      zone.removeEventListener('pointerdown', onPointerDown);
      zone.removeEventListener('pointermove', onPointerMove);
      zone.removeEventListener('pointerup', onPointerUp);
      zone.removeEventListener('pointercancel', onPointerUp);
      actionBtn.removeEventListener('touchstart', onActionTouchStart);
      actionBtn.removeEventListener('touchend', onActionTouchEnd);
      actionBtn.removeEventListener('touchcancel', onActionTouchEnd);
      actionBtn.removeEventListener('click', onActionClick);
      window.removeEventListener('touchstart', onWindowFirstTouch);
      window.removeEventListener('blur', onWindowReset);
      document.removeEventListener('visibilitychange', onVisibilityReset);
    };

    this.updateMobileControlsVisibility();
  }

  setInteractPrompt(text, itemType = null) {
    const el = document.getElementById('hud-interact-prompt');
    if (el) {
      if (text) {
        el.textContent = text;
        el.style.display = 'block';
      } else {
        el.style.display = 'none';
      }
    }
    const btn = document.getElementById('mobile-action-btn');
    const lbl = document.getElementById('mobile-action-label');
    const sub = document.getElementById('mobile-action-sub');
    if (btn && lbl && sub) {
      if (text) {
        const clean = text.replace(/^\[E\]\s*/i, '');
        const labelMap = {
          npc: 'TALK',
          enemy: 'FIGHT',
          puzzle: 'SOLVE',
          castle_door: 'ENTER',
          exit: 'TRAVEL',
          object: 'OPEN',
        };
        lbl.textContent = labelMap[itemType] || 'ACT';
        sub.textContent = clean.length > 16 ? `${clean.slice(0, 15)}…` : clean;
        btn.classList.add('ready');
      } else {
        lbl.textContent = 'ACT';
        sub.textContent = 'Interact';
        btn.classList.remove('ready');
      }
    }
  }

  render() {
    if (!this.hudLayer) return;
    this.updateMobileControlsVisibility();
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

    this.hudLayer.innerHTML = `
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
          <button class="rpg-btn rpg-btn-sm" id="hud-btn-inv">Inventory <span class="kb-hint">(I)</span></button>
          <button class="rpg-btn rpg-btn-sm" id="hud-btn-quests">Quests <span class="kb-hint">(J)</span></button>
          <button class="rpg-btn rpg-btn-sm" id="hud-btn-map">Map <span class="kb-hint">(M)</span></button>
          <button class="rpg-btn rpg-btn-sm rpg-btn-primary" id="hud-btn-save">Save</button>
          <button class="rpg-btn rpg-btn-sm" id="hud-btn-menu">Menu <span class="kb-hint">(Esc)</span></button>
        </div>
        <div class="rpg-panel hud-controls-hint">
          <kbd>WASD</kbd>/<kbd>Arrows</kbd> Move &bull; <kbd>E</kbd> Interact
        </div>
      </div>
    `;

    this.hudLayer.querySelector('#hud-btn-inv').addEventListener('click', () => {
      AudioManager.playClick();
      if (document.getElementById('inv-modal')) {
        ModalManager.closeModal('inv-modal');
      } else {
        GameModals.openInventoryAndStatus(gs, () => this.render());
      }
    });
    this.hudLayer.querySelector('#hud-player-card')?.addEventListener('click', () => {
      AudioManager.playClick();
      if (document.getElementById('inv-modal')) {
        ModalManager.closeModal('inv-modal');
      } else {
        GameModals.openInventoryAndStatus(gs, () => this.render());
      }
    });
    this.hudLayer.querySelector('#hud-btn-quests').addEventListener('click', () => {
      AudioManager.playClick();
      GameModals.openQuestsAndJournal(gs);
    });
    this.hudLayer.querySelector('#hud-btn-map').addEventListener('click', () => {
      AudioManager.playClick();
      GameModals.openWorldMap(gs);
    });
    this.hudLayer.querySelector('#hud-minimap-btn')?.addEventListener('click', () => {
      AudioManager.playClick();
      GameModals.openWorldMap(gs);
    });
    this.hudLayer.querySelector('#hud-btn-save').addEventListener('click', () => {
      AudioManager.playPickup();
      const res = SaveSystem.save(gs);
      ModalManager.showToast(res.ok ? 'Game saved successfully!' : res.error);
    });
    this.hudLayer.querySelector('#hud-btn-menu').addEventListener('click', () => {
      AudioManager.playClick();
      GameModals.openPauseMenu(gs, {
        onReturnTitle: this.callbacks.onReturnTitle,
        onRefresh: () => this.render(),
      });
    });
  }
}
