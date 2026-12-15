import { SaveSystem } from '../systems/SaveSystem.js';
import { AudioManager } from '../systems/AudioManager.js';

export class ModalManager {
  static getOverlay() {
    return document.getElementById('ui-overlay');
  }

  static clearScreen() {
    const overlay = ModalManager.getOverlay();
    if (overlay) overlay.innerHTML = '';
  }

  static showToast(message, duration = 2600) {
    let stack = document.getElementById('toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'toast-stack';
      stack.className = 'toast-stack';
      document.getElementById('game-shell')?.appendChild(stack);
    }
    const el = document.createElement('div');
    el.className = 'rpg-panel toast-msg';
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, duration);
  }

  static closeModal(id = 'active-modal') {
    const el = document.getElementById(id);
    if (el) el.remove();
  }

  static openModal({ id = 'active-modal', title, bodyHtml, wide = false, onClose = null, closable = true }) {
    ModalManager.closeModal(id);
    const overlay = ModalManager.getOverlay();
    if (!overlay) return null;

    const backdrop = document.createElement('div');
    backdrop.id = id;
    backdrop.className = 'modal-backdrop';

    const box = document.createElement('div');
    box.className = `rpg-panel modal-box ${wide ? 'modal-wide' : ''}`;
    box.innerHTML = `
      <div class="modal-header">
        <h2 class="rpg-title" style="font-size:1.2rem;">${title}</h2>
        ${closable ? '<button class="rpg-btn rpg-btn-sm" data-action="close-modal">Close</button>' : ''}
      </div>
      <div class="modal-body">${bodyHtml}</div>
    `;

    backdrop.appendChild(box);
    overlay.appendChild(backdrop);

    const closeFn = () => {
      AudioManager.playClick();
      backdrop.remove();
      if (onClose) onClose();
    };

    if (closable) {
      box.querySelector('[data-action="close-modal"]')?.addEventListener('click', closeFn);
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeFn();
      });
    }

    return { backdrop, box, close: closeFn };
  }

  static showConfirm({
    title,
    message,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    danger = false,
    onConfirm,
    onCancel = null,
  }) {
    const modal = ModalManager.openModal({
      id: 'confirm-modal',
      title,
      closable: false,
      bodyHtml: `
        <p style="font-size:1.12rem; line-height:1.5; margin-bottom:18px;">${message}</p>
        <div style="display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap;">
          <button class="rpg-btn" data-action="cancel">${cancelText}</button>
          <button class="rpg-btn ${danger ? 'rpg-btn-danger' : 'rpg-btn-primary'}" data-action="confirm">${confirmText}</button>
        </div>
      `,
    });
    if (!modal) return;
    modal.box.querySelector('[data-action="confirm"]').addEventListener('click', () => {
      AudioManager.playClick();
      modal.backdrop.remove();
      if (onConfirm) onConfirm();
    });
    modal.box.querySelector('[data-action="cancel"]').addEventListener('click', () => {
      AudioManager.playClick();
      modal.backdrop.remove();
      if (onCancel) onCancel();
    });
  }

  static showNotice({ title, message, buttonText = 'OK', onOk = null }) {
    const modal = ModalManager.openModal({
      id: 'notice-modal',
      title,
      closable: false,
      bodyHtml: `
        <p style="font-size:1.12rem; line-height:1.5; margin-bottom:18px;">${message}</p>
        <div style="display:flex; justify-content:flex-end;">
          <button class="rpg-btn rpg-btn-primary" data-action="ok">${buttonText}</button>
        </div>
      `,
    });
    if (!modal) return;
    modal.box.querySelector('[data-action="ok"]').addEventListener('click', () => {
      AudioManager.playClick();
      modal.backdrop.remove();
      if (onOk) onOk();
    });
  }

  static promptDeleteSave(onDeleted = null) {
    if (!SaveSystem.hasSave()) {
      ModalManager.showNotice({
        title: 'No Saved Game',
        message: 'There is currently no saved game stored in this browser.',
      });
      return;
    }

    ModalManager.showConfirm({
      title: 'Delete Saved Game',
      message: 'Are you sure you want to permanently delete your saved progress?',
      confirmText: 'Yes, Delete Save',
      cancelText: 'Cancel',
      danger: true,
      onConfirm: () => {
        SaveSystem.deleteSave();
        ModalManager.showNotice({
          title: 'Save Deleted',
          message: 'Saved game deleted successfully. Start a new adventure!',
          onOk: () => {
            if (onDeleted) onDeleted();
          },
        });
      },
    });
  }

  static showInstructions() {
    ModalManager.openModal({
      title: 'Adventurer Guide & Controls',
      wide: true,
      bodyHtml: `
        <div style="display:grid; gap:14px; font-size:1.05rem; line-height:1.48;">
          <div>
            <h3 class="rpg-title" style="font-size:1rem; margin-bottom:4px;">Your Quest</h3>
            <p>Explore the seven realms of Eldoria, talk to NPCs, investigate landmarks, solve ancient puzzles, and defeat corrupted guardians. Collect the <strong>Forest Sigil</strong>, <strong>River Crystal</strong>, and <strong>Mountain Core</strong>, then unlock the <strong>Castle Key</strong> to breach the Dungeon and face <strong>The Fallen King</strong>.</p>
          </div>
          <div>
            <h3 class="rpg-title" style="font-size:1rem; margin-bottom:4px;">Controls</h3>
            <div class="stat-grid" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));">
              <div><strong>WASD / Arrow Keys:</strong> Move hero (PC)</div>
              <div><strong>E:</strong> Interact / Talk / Examine / Fight</div>
              <div><strong>Virtual Joystick:</strong> Move hero (Touch)</div>
              <div><strong>Action Button / Tap:</strong> Talk / Open / Fight (Touch)</div>
              <div><strong>I:</strong> Inventory & Equipment</div>
              <div><strong>J:</strong> Quest & Discovery Journal</div>
              <div><strong>M:</strong> Kingdom World Map</div>
              <div><strong>Esc:</strong> Pause & Save Menu</div>
            </div>
          </div>
          <div>
            <h3 class="rpg-title" style="font-size:1rem; margin-bottom:4px;">Combat & Exploration Rules</h3>
            <p>Higher <strong>Speed</strong> acts first each combat round. Exploit enemy weaknesses with skills and weapons. Fixed region enemies stay defeated once slain, while dangerous wild areas have a <strong>10% chance</strong> to spawn an extra roaming enemy on the map. The <strong>Village</strong> and <strong>Castle</strong> are free from random wild spawns.</p>
          </div>
        </div>
      `,
    });
  }

  static showSettings({ onSaveDeleted = null, onSettingsChanged = null } = {}) {
    const settings = SaveSystem.loadSettings();
    const hasSave = SaveSystem.hasSave();
    const summary = SaveSystem.getSaveSummary();

    const modal = ModalManager.openModal({
      title: 'Settings & Save Management',
      bodyHtml: `
        <div style="display:grid; gap:14px; font-size:1.05rem;">
          <div class="list-row">
            <span>Sound Effects (SFX)</span>
            <button class="rpg-btn rpg-btn-sm" id="toggle-sfx">${settings.sfxEnabled ? 'Enabled' : 'Muted'}</button>
          </div>
          <div class="list-row">
            <span>Ambient Fantasy Music</span>
            <button class="rpg-btn rpg-btn-sm" id="toggle-music">${settings.musicEnabled ? 'Enabled' : 'Muted'}</button>
          </div>
          <div class="list-row">
            <span>Master Volume</span>
            <input type="range" id="vol-slider" min="0" max="100" value="${Math.round((settings.volume ?? 0.65) * 100)}" />
          </div>
          <div class="list-row">
            <span>Show HUD Minimap</span>
            <button class="rpg-btn rpg-btn-sm" id="toggle-minimap">${settings.showMinimap ? 'Visible' : 'Hidden'}</button>
          </div>
          <div class="list-row">
            <span>Touch Joystick &amp; Action Controls</span>
            <button class="rpg-btn rpg-btn-sm" id="toggle-touch-controls">${
              settings.touchControls === 'on'
                ? 'Always On'
                : settings.touchControls === 'off'
                  ? 'Off'
                  : 'Auto (Touch)'
            }</button>
          </div>
          <div style="border-top:1px solid var(--gold-dark); padding-top:12px;">
            <h3 class="rpg-title" style="font-size:0.98rem; margin-bottom:8px;">Save Data Management</h3>
            <p style="color:var(--text-muted); margin-bottom:10px;">
              ${
                summary
                  ? `Active Save: <strong>${summary.name}</strong> (Lv.${summary.level} ${summary.className}) — ${summary.currentLocation}`
                  : 'No saved game currently stored in LocalStorage.'
              }
            </p>
            <button class="rpg-btn rpg-btn-danger" id="settings-delete-save" ${hasSave ? '' : 'disabled'}>
              Delete Saved Game
            </button>
          </div>
        </div>
      `,
    });
    if (!modal) return;

    const refreshSave = () => {
      SaveSystem.saveSettings(settings);
      AudioManager.reloadSettings();
      if (settings.musicEnabled) AudioManager.startMusic();
      if (onSettingsChanged) onSettingsChanged(settings);
    };

    modal.box.querySelector('#toggle-sfx').addEventListener('click', (e) => {
      settings.sfxEnabled = !settings.sfxEnabled;
      e.target.textContent = settings.sfxEnabled ? 'Enabled' : 'Muted';
      refreshSave();
      AudioManager.playClick();
    });

    modal.box.querySelector('#toggle-music').addEventListener('click', (e) => {
      settings.musicEnabled = !settings.musicEnabled;
      e.target.textContent = settings.musicEnabled ? 'Enabled' : 'Muted';
      refreshSave();
      AudioManager.playClick();
    });

    modal.box.querySelector('#vol-slider').addEventListener('input', (e) => {
      settings.volume = Number(e.target.value) / 100;
      refreshSave();
    });

    modal.box.querySelector('#toggle-minimap').addEventListener('click', (e) => {
      settings.showMinimap = !settings.showMinimap;
      e.target.textContent = settings.showMinimap ? 'Visible' : 'Hidden';
      refreshSave();
      AudioManager.playClick();
    });

    const touchOrder = ['auto', 'on', 'off'];
    const touchLabels = { auto: 'Auto (Touch)', on: 'Always On', off: 'Off' };
    modal.box.querySelector('#toggle-touch-controls')?.addEventListener('click', (e) => {
      const idx = touchOrder.indexOf(settings.touchControls || 'auto');
      settings.touchControls = touchOrder[(idx + 1) % touchOrder.length];
      e.target.textContent = touchLabels[settings.touchControls];
      refreshSave();
      AudioManager.playClick();
    });

    modal.box.querySelector('#settings-delete-save').addEventListener('click', () => {
      AudioManager.playClick();
      modal.backdrop.remove();
      ModalManager.promptDeleteSave(() => {
        if (onSaveDeleted) onSaveDeleted();
      });
    });
  }
}
