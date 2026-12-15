import Phaser from 'phaser';
import { CHARACTER_CLASSES, CLASS_ORDER } from '../data/classes.js';
import { GameState } from '../systems/GameState.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { AudioManager } from '../systems/AudioManager.js';
import { ModalManager } from '../ui/ModalManager.js';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
    this.selectedClass = 'Warrior';
    this.heroName = 'Adventurer';
  }

  create() {
    const w = this.scale.width;
    const h = this.scale.height;

    const bg = this.add.image(w / 2, h / 2, 'bg_title');
    bg.setDisplaySize(w, h);

    this.renderMainMenu();
  }

  renderMainMenu() {
    ModalManager.clearScreen();
    const overlay = ModalManager.getOverlay();
    const hasSave = SaveSystem.hasSave();
    const summary = SaveSystem.getSaveSummary();

    const screen = document.createElement('div');
    screen.className = 'menu-screen interactive';
    screen.innerHTML = `
      <div class="menu-bg-art" style="background-image: url('./assets/backgrounds/bg_title.png');"></div>
      <div class="menu-bg-vignette"></div>
      <div class="game-logo-wrap">
        <div class="game-logo-crown-row" aria-hidden="true">
          <span class="crown-line"></span>
          <svg class="game-logo-crown-svg" viewBox="0 0 36 24" width="34" height="22">
            <path d="M3 20L6 8L13 14L18 3L23 14L30 8L33 20H3Z" fill="url(#crownGold)" stroke="#4c3008" stroke-width="1.6" stroke-linejoin="round"/>
            <rect x="4" y="20" width="28" height="3" rx="1" fill="#d4a24c" stroke="#4c3008" stroke-width="1.2"/>
            <circle cx="18" cy="3" r="1.8" fill="#fff2b8"/>
            <circle cx="6" cy="7.5" r="1.5" fill="#fff2b8"/>
            <circle cx="30" cy="7.5" r="1.5" fill="#fff2b8"/>
            <defs>
              <linearGradient id="crownGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#fff0ad"/>
                <stop offset="55%" stop-color="#ebb64c"/>
                <stop offset="100%" stop-color="#9f6a1a"/>
              </linearGradient>
            </defs>
          </svg>
          <span class="crown-line"></span>
        </div>
        <h1 class="game-logo">THE LOST KINGDOM</h1>
        <div class="game-subtitle">Chronicles of Eldoria</div>
      </div>
      <div class="rpg-panel menu-card">
        ${
          summary
            ? `<div class="save-preview-banner">
                Saved Hero: <strong>${summary.name}</strong> &bull; Lv.${summary.level} ${summary.className}<br/>
                Location: <strong>${summary.currentLocation}</strong> &bull; Gold: ${summary.gold}
                ${summary.kingdomRestored ? ' &bull; <span style="color:#96f0a5;">Kingdom Restored!</span>' : ''}
              </div>`
            : `<div class="save-preview-banner">No saved adventure found. Begin a new journey in Eldoria!</div>`
        }
        <button class="rpg-btn rpg-btn-primary" id="btn-continue" ${hasSave ? '' : 'disabled'}>Continue Game</button>
        <button class="rpg-btn" id="btn-new-game">New Game</button>
        <button class="rpg-btn" id="btn-instructions">Instructions</button>
        <button class="rpg-btn" id="btn-settings">Settings</button>
        <button class="rpg-btn rpg-btn-danger" id="btn-delete-save" ${hasSave ? '' : 'disabled'}>Delete Saved Game</button>
      </div>
    `;

    overlay.appendChild(screen);

    screen.querySelector('#btn-continue').addEventListener('click', () => {
      AudioManager.ensureContext();
      AudioManager.playClick();
      const loaded = SaveSystem.load();
      if (!loaded.ok) {
        ModalManager.showNotice({
          title: 'Could Not Load Save',
          message: loaded.error,
          onOk: () => this.renderMainMenu(),
        });
        return;
      }
      const gameState = new GameState(loaded.data);
      this.startWorld(gameState);
    });

    screen.querySelector('#btn-new-game').addEventListener('click', () => {
      AudioManager.ensureContext();
      AudioManager.playClick();
      if (SaveSystem.hasSave()) {
        ModalManager.showConfirm({
          title: 'Overwrite Existing Save?',
          message:
            'A saved adventure already exists. Starting a New Game will replace your previous save once you begin. Do you wish to proceed?',
          confirmText: 'Start New Adventure',
          cancelText: 'Cancel',
          danger: true,
          onConfirm: () => this.renderCharacterSelect(),
        });
      } else {
        this.renderCharacterSelect();
      }
    });

    screen.querySelector('#btn-instructions').addEventListener('click', () => {
      AudioManager.ensureContext();
      AudioManager.playClick();
      ModalManager.showInstructions();
    });

    screen.querySelector('#btn-settings').addEventListener('click', () => {
      AudioManager.ensureContext();
      AudioManager.playClick();
      ModalManager.showSettings({
        onSaveDeleted: () => this.renderMainMenu(),
      });
    });

    screen.querySelector('#btn-delete-save').addEventListener('click', () => {
      AudioManager.ensureContext();
      AudioManager.playClick();
      ModalManager.promptDeleteSave(() => this.renderMainMenu());
    });
  }

  renderCharacterSelect() {
    ModalManager.clearScreen();
    const overlay = ModalManager.getOverlay();

    const cardsHtml = CLASS_ORDER.map((clsName) => {
      const c = CHARACTER_CLASSES[clsName];
      const selected = clsName === this.selectedClass ? 'selected' : '';
      return `
        <div class="char-card ${selected}" data-class="${clsName}">
          <div class="char-card-head">
            <img class="char-portrait pixel-art" src="./assets/portraits/${c.key}.png" alt="${c.name}" />
            <div>
              <h3 class="rpg-title" style="font-size:1.15rem;">${c.name}</h3>
              <div style="color:var(--gold); font-size:0.9rem;">${c.title}</div>
            </div>
            <div class="char-sprite-preview pixel-art" style="background-image:url('./assets/sprites/players/${c.key}.png');" title="${c.name} Sprite"></div>
          </div>
          <p style="font-size:0.98rem; line-height:1.4; color:var(--text-main);">${c.description}</p>
          <div class="stat-grid">
            <div><span style="color:#ff8688;">HP:</span> ${c.health}</div>
            <div><span style="color:#ffd56b;">Gold:</span> ${c.gold}</div>
            <div><span style="color:#ffb36b;">Attack:</span> ${c.attackPower}</div>
            <div><span style="color:#85d1ff;">Speed:</span> ${c.speed}</div>
            <div><span style="color:#6eb2ff;">Mana:</span> ${c.mana}</div>
            <div><span style="color:var(--gold-bright);">Skill:</span> ${c.ability}</div>
          </div>
          <div style="font-size:0.88rem; color:var(--text-muted);">${c.abilityDesc}</div>
        </div>
      `;
    }).join('');

    const screen = document.createElement('div');
    screen.className = 'menu-screen interactive';
    screen.innerHTML = `
      <div class="menu-bg-art" style="background-image: url('./assets/backgrounds/bg_title.png');"></div>
      <div class="menu-bg-vignette"></div>
      <div class="rpg-panel char-select-panel">
        <div class="modal-header">
          <div>
            <h2 class="rpg-title" style="font-size:1.45rem;">Choose Your Hero</h2>
            <p style="color:var(--text-muted); font-size:0.98rem;">Inspect each class and enter your hero's name before entering Eldoria.</p>
          </div>
          <button class="rpg-btn rpg-btn-sm" id="btn-back-menu">Back to Menu</button>
        </div>

        <div class="char-grid">${cardsHtml}</div>

        <div class="name-input-row">
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <label for="hero-name-input" class="rpg-title" style="font-size:0.95rem;">Hero Name:</label>
            <input id="hero-name-input" class="rpg-input" type="text" maxlength="20" value="${this.heroName}" placeholder="Adventurer" />
          </div>
          <div style="display:flex; align-items:center; gap:12px;">
            <span id="selected-summary" style="color:var(--gold-bright); font-family:'Cinzel', serif; font-size:0.92rem;">
              Selected: ${this.selectedClass}
            </span>
            <button class="rpg-btn rpg-btn-primary" id="btn-confirm-hero">Begin Adventure</button>
          </div>
        </div>
      </div>
    `;

    overlay.appendChild(screen);

    const cards = screen.querySelectorAll('.char-card');
    cards.forEach((card) => {
      card.addEventListener('click', () => {
        AudioManager.playClick();
        this.selectedClass = card.dataset.class;
        cards.forEach((c) => c.classList.toggle('selected', c.dataset.class === this.selectedClass));
        screen.querySelector('#selected-summary').textContent = `Selected: ${this.selectedClass}`;
      });
    });

    const nameInput = screen.querySelector('#hero-name-input');
    nameInput.addEventListener('input', (e) => {
      this.heroName = e.target.value;
    });

    screen.querySelector('#btn-back-menu').addEventListener('click', () => {
      AudioManager.playClick();
      this.renderMainMenu();
    });

    screen.querySelector('#btn-confirm-hero').addEventListener('click', () => {
      AudioManager.playClick();
      const finalName = (nameInput.value || '').trim() || 'Adventurer';
      const gameState = new GameState();
      gameState.initNewGame(finalName, this.selectedClass);
      SaveSystem.save(gameState);
      this.startWorld(gameState);
    });
  }

  startWorld(gameState) {
    AudioManager.startMusic();
    ModalManager.clearScreen();
    this.registry.set('gameState', gameState);
    this.scene.start('WorldScene');
  }
}
