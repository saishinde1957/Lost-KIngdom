import { getItemDef, ITEMS } from '../data/items.js';
import { QUEST_DEFS } from '../data/quests.js';
import { INVESTIGATION_OBJECTS } from '../data/investigation.js';
import { AREA_META, WORLD_MAP } from '../data/worldData.js';
import { FIXED_ENEMIES, getEnemyDef } from '../data/enemies.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { AudioManager } from '../systems/AudioManager.js';
import { ModalManager } from './ModalManager.js';

export class GameModals {
  static openInventoryAndStatus(gameState, onRefresh = null) {
    const p = gameState.player;
    const cls = gameState.getClassDef();
    const maxHp = gameState.getEffectiveMaxHealth();
    const atk = gameState.getEffectiveAttack();
    const spd = gameState.getEffectiveSpeed();
    const def = gameState.getDefense();

    const invEntries = Object.entries(p.inventory);
    const questItems = Array.from(p.questItems).sort();

    const invHtml = invEntries.length
      ? invEntries
          .map(([name, qty]) => {
            const item = getItemDef(name);
            const isEquipped = p.equipment.weapon === name || p.equipment.armour === name;
            const canUse = item.category === 'consumable' || name === 'Rare Crystal';
            const canEquip = Boolean(item.slot);
            return `
              <div class="list-row">
                <div style="display:flex; align-items:center; gap:10px;">
                  <img class="item-icon pixel-art" src="./assets/ui/${item.icon.replace('icon_', '')}.png" alt="${name}" />
                  <div>
                    <div><strong>${name}</strong> x${qty} ${isEquipped ? '<span class="badge badge-done">Equipped</span>' : ''}</div>
                    <div style="font-size:0.86rem; color:var(--text-muted);">${item.description}</div>
                  </div>
                </div>
                <div style="display:flex; gap:6px; flex-shrink:0;">
                  ${canUse ? `<button class="rpg-btn rpg-btn-sm rpg-btn-primary" data-use="${name}">Use</button>` : ''}
                  ${canEquip ? `<button class="rpg-btn rpg-btn-sm" data-equip="${name}">${isEquipped ? 'Unequip' : 'Equip'}</button>` : ''}
                </div>
              </div>
            `;
          })
          .join('')
      : '<p style="color:var(--text-muted);">No consumable items or equipment in bag yet.</p>';

    const questItemsHtml = questItems.length
      ? questItems
          .map((name) => {
            const item = getItemDef(name);
            return `
              <div class="list-row">
                <div style="display:flex; align-items:center; gap:10px;">
                  <img class="item-icon pixel-art" src="./assets/ui/${item.icon.replace('icon_', '')}.png" alt="${name}" />
                  <div>
                    <div><strong>${name}</strong> <span class="badge">Relic / Key</span></div>
                    <div style="font-size:0.86rem; color:var(--text-muted);">${item.description}</div>
                  </div>
                </div>
              </div>
            `;
          })
          .join('')
      : '<p style="color:var(--text-muted);">No relics or quest keys collected yet.</p>';

    const modal = ModalManager.openModal({
      id: 'inv-modal',
      title: 'Hero Status, Equipment & Inventory',
      wide: true,
      bodyHtml: `
        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap:16px;">
          <div>
            <div style="display:flex; align-items:center; gap:12px; margin-bottom:12px;">
              <img class="char-portrait pixel-art" src="./assets/portraits/${cls.key}.png" alt="${p.name}" />
              <div>
                <h3 class="rpg-title" style="font-size:1.15rem;">${p.name}</h3>
                <div style="color:var(--gold);">Level ${p.level} ${p.className}</div>
                <div style="font-size:0.9rem; color:var(--text-muted);">Ability: ${cls.ability} (${cls.abilityCost} MP)</div>
              </div>
            </div>
            <div class="stat-grid" style="margin-bottom:12px;">
              <div><strong>HP:</strong> ${p.health} / ${maxHp}</div>
              <div><strong>Mana:</strong> ${p.mana} / ${p.maxMana}</div>
              <div><strong>Attack:</strong> ${atk}</div>
              <div><strong>Speed:</strong> ${spd}</div>
              <div><strong>Defense:</strong> ${def}</div>
              <div><strong>Gold:</strong> ${p.gold}</div>
              <div><strong>XP:</strong> ${p.xp} / ${p.level * 100}</div>
              <div><strong>Location:</strong> ${gameState.currentLocation}</div>
            </div>
            <h4 class="rpg-title" style="font-size:0.95rem; margin-bottom:6px;">Equipped Gear</h4>
            <div class="list-row"><span>Weapon</span><strong>${p.equipment.weapon || 'None'}</strong></div>
            <div class="list-row"><span>Armour</span><strong>${p.equipment.armour || 'None'}</strong></div>
          </div>

          <div>
            <h4 class="rpg-title" style="font-size:0.95rem; margin-bottom:8px;">Backpack & Gear</h4>
            <div style="max-height:220px; overflow-y:auto; margin-bottom:12px;">${invHtml}</div>
            <h4 class="rpg-title" style="font-size:0.95rem; margin-bottom:8px;">Quest Relics & Keys</h4>
            <div style="max-height:170px; overflow-y:auto;">${questItemsHtml}</div>
          </div>
        </div>
      `,
    });
    if (!modal) return;

    modal.box.querySelectorAll('[data-use]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = gameState.useItem(btn.dataset.use);
        if (res.ok) AudioManager.playHeal();
        ModalManager.showToast(res.message);
        SaveSystem.save(gameState);
        if (onRefresh) onRefresh();
        GameModals.openInventoryAndStatus(gameState, onRefresh);
      });
    });

    modal.box.querySelectorAll('[data-equip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = gameState.equipItem(btn.dataset.equip);
        if (res.ok) AudioManager.playPickup();
        ModalManager.showToast(res.message);
        SaveSystem.save(gameState);
        if (onRefresh) onRefresh();
        GameModals.openInventoryAndStatus(gameState, onRefresh);
      });
    });
  }

  static openQuestsAndJournal(gameState) {
    const p = gameState.player;
    const active = Array.from(p.activeQuests).sort();
    const completed = Array.from(p.completedQuests).sort();

    const activeHtml = active.length
      ? active
          .map(
            (q) => `
          <div class="list-row">
            <div>
              <strong>${q}</strong> <span class="badge badge-active">Active</span>
              <div style="font-size:0.92rem; color:var(--text-muted);">${QUEST_DEFS[q]?.description || ''}</div>
            </div>
          </div>`
          )
          .join('')
      : '<p style="color:var(--text-muted);">Speak to the Village Elder to begin your adventure.</p>';

    const completedHtml = completed.length
      ? completed
          .map(
            (q) => `
          <div class="list-row">
            <div>
              <strong>${q}</strong> <span class="badge badge-done">Completed</span>
              <div style="font-size:0.88rem; color:var(--text-muted);">${QUEST_DEFS[q]?.description || ''}</div>
            </div>
          </div>`
          )
          .join('')
      : '<p style="color:var(--text-muted);">No quests completed yet.</p>';

    const locations = Object.keys(WORLD_MAP);
    const discoveryHtml = locations
      .map((loc) => {
        const found = Array.from(p.discoveredObjects[loc] || []).sort();
        const total = (INVESTIGATION_OBJECTS[loc] || []).length;
        if (!p.discoveredLocations.has(loc) && found.length === 0) return '';
        return `
          <div class="list-row" style="flex-direction:column; align-items:flex-start;">
            <div style="width:100%; display:flex; justify-content:space-between;">
              <strong>${loc}</strong>
              <span class="badge">${found.length} / ${total} Discovered</span>
            </div>
            <div style="font-size:0.88rem; color:var(--text-muted);">
              ${found.length ? found.join(' &bull; ') : 'No objects investigated here yet.'}
            </div>
          </div>
        `;
      })
      .join('');

    ModalManager.openModal({
      id: 'journal-modal',
      title: 'Quest & Discovery Journal',
      wide: true,
      bodyHtml: `
        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap:16px;">
          <div>
            <h3 class="rpg-title" style="font-size:1rem; margin-bottom:8px;">Active Quests</h3>
            ${activeHtml}
            <h3 class="rpg-title" style="font-size:1rem; margin:14px 0 8px;">Completed Quests</h3>
            ${completedHtml}
          </div>
          <div>
            <h3 class="rpg-title" style="font-size:1rem; margin-bottom:8px;">Discovery Journal</h3>
            <div style="max-height:360px; overflow-y:auto;">${discoveryHtml}</div>
          </div>
        </div>
      `,
    });
  }

  static openWorldMap(gameState) {
    const p = gameState.player;
    const cls = gameState.getClassDef();
    const current = gameState.currentLocation;
    const locations = Object.keys(WORLD_MAP);

    const buildPinData = (loc) => {
      const area = AREA_META[loc];
      const discovered = p.discoveredLocations.has(loc);
      const remaining = (FIXED_ENEMIES[loc] || []).filter((k) => !p.defeatedEnemies.has(k));
      const isCurrent = loc === current;
      const locked = loc === 'Dungeon' && !gameState.canEnterDungeon();
      const foundObjs = (p.discoveredObjects[loc] || new Set()).size;
      const totalObjs = (INVESTIGATION_OBJECTS[loc] || []).length;

      let marker = `[${loc[0]}]`;
      let status = 'Cleared';
      let stateClass = 'cleared';
      if (isCurrent) {
        marker = '[P]';
        status = 'Current Location';
        stateClass = 'current';
      } else if (!discovered) {
        marker = '[?]';
        status = locked ? 'Locked / Unknown' : 'Undiscovered';
        stateClass = 'unknown';
      } else if (remaining.length > 0) {
        marker = '[E]';
        status = `${remaining.length} Enemies Remain`;
        stateClass = 'enemies';
      }

      return { loc, area, discovered, remaining, isCurrent, locked, foundObjs, totalObjs, marker, status, stateClass };
    };

    const pinsHtml = locations
      .map((loc) => {
        const d = buildPinData(loc);
        const { xPct, yPct } = d.area.mapPin;
        const label = d.discovered || d.isCurrent ? loc : '???';
        return `
          ${!d.discovered && !d.isCurrent ? `<div class="world-map-fog" style="left:${xPct}%; top:${yPct}%;"></div>` : ''}
          <button
            class="world-map-pin ${d.stateClass} ${d.isCurrent ? 'selected' : ''}"
            style="left:${xPct}%; top:${yPct}%;"
            data-map-loc="${loc}"
            title="${d.discovered || d.isCurrent ? `${d.area.name} — ${d.status}` : 'Undiscovered Region'}"
          >
            ${d.isCurrent ? `<img class="world-map-hero-marker" src="./assets/portraits/${cls.key}.png" alt="${p.name}" />` : ''}
            <span class="world-map-badge">
              <span>${d.marker}</span>
              <span>${label}${d.locked ? ' &#128274;' : ''}</span>
            </span>
          </button>
        `;
      })
      .join('');

    const dungeonNote = gameState.canEnterDungeon()
      ? '<span style="color:#96f0a5;">Dungeon Gate Unlocked: All 3 Relics &amp; Castle Key obtained.</span>'
      : '<span style="color:#ff9c9c;">Dungeon Gate Locked: Requires Forest Sigil, River Crystal, Mountain Core &amp; Castle Key.</span>';

    const modal = ModalManager.openModal({
      id: 'map-modal',
      title: 'Kingdom of Eldoria — World Map',
      wide: true,
      bodyHtml: `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px; font-size:0.95rem;">
          <div>
            <strong>[P]</strong> Player &bull;
            <strong style="color:#ff9494;">[E]</strong> Enemies Remain &bull;
            <strong style="color:#b7bfd4;">[?]</strong> Unknown &bull;
            <strong style="color:#96f0a5;">[Letter]</strong> Cleared
          </div>
          <div style="color:var(--text-muted); font-size:0.9rem;">Click any marker to inspect region details</div>
        </div>

        <div class="world-map-stage">
          <img class="world-map-img" src="./assets/ui/world_map.png" alt="Map of Eldoria" />
          ${pinsHtml}
        </div>

        <div id="world-map-inspector" class="list-row" style="margin-top:10px; flex-direction:column; align-items:flex-start; gap:4px;"></div>
        <div class="list-row" style="margin-bottom:0;">${dungeonNote}</div>
      `,
    });
    if (!modal) return;

    const renderInspector = (loc) => {
      const d = buildPinData(loc);
      const exits = Object.entries(WORLD_MAP[loc])
        .map(([dir, dest]) => `${dir} → ${dest}`)
        .join(' &nbsp;|&nbsp; ');
      const box = modal.box.querySelector('#world-map-inspector');
      if (!box) return;
      if (!d.discovered && !d.isCurrent) {
        box.innerHTML = `
          <div style="width:100%; display:flex; justify-content:space-between; align-items:center;">
            <strong class="rpg-title" style="font-size:1rem;">Undiscovered Region [?]</strong>
            <span class="badge">${d.locked ? 'Locked Gate' : 'Unexplored'}</span>
          </div>
          <div style="font-size:0.95rem; color:var(--text-muted);">
            Travel along connected paths from discovered areas to reveal this region on your map.
          </div>
        `;
        return;
      }
      box.innerHTML = `
        <div style="width:100%; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
          <strong class="rpg-title" style="font-size:1.05rem;">${d.area.name}</strong>
          <div style="display:flex; gap:6px;">
            <span class="badge ${d.stateClass === 'cleared' ? 'badge-done' : d.stateClass === 'enemies' ? 'badge-active' : ''}">${d.status}</span>
            <span class="badge">Discoveries: ${d.foundObjs}/${d.totalObjs}</span>
          </div>
        </div>
        <div style="font-size:0.98rem;">${d.area.description}</div>
        <div style="font-size:0.86rem; color:#8fa4cc;">Paths: ${exits}</div>
      `;
    };

    renderInspector(current);

    modal.box.querySelectorAll('[data-map-loc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        AudioManager.playClick();
        modal.box.querySelectorAll('[data-map-loc]').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        renderInspector(btn.dataset.mapLoc);
      });
    });
  }

  static openNpcDialogue(npc, gameState, onClose = null) {
    GameModals.clearTransientDialogue();
    const overlay = ModalManager.getOverlay();
    let questNote = '';
    if (npc.startsQuest) {
      const started = gameState.startQuest(npc.startsQuest);
      if (started) {
        AudioManager.playPickup();
        questNote = `<div style="color:#96f0a5; font-size:0.92rem; margin-bottom:8px;">New Quest Started: <strong>${npc.startsQuest}</strong></div>`;
        SaveSystem.save(gameState);
      }
    }

    const box = document.createElement('div');
    box.id = 'npc-dialogue-box';
    box.className = 'rpg-panel dialogue-box interactive';

    let extraBtns = '';
    if (npc.type === 'shop') {
      extraBtns = `<button class="rpg-btn rpg-btn-sm rpg-btn-primary" id="npc-open-shop">Open Potion Shop</button>`;
    } else if (npc.type === 'blacksmith') {
      extraBtns = `<button class="rpg-btn rpg-btn-sm rpg-btn-primary" id="npc-open-forge">Forge Weapon</button>`;
    }

    box.innerHTML = `
      <img class="dialogue-portrait pixel-art" src="./assets/portraits/${npc.key}.png" alt="${npc.name}" />
      <div class="dialogue-body">
        <div class="dialogue-speaker">${npc.name} <span class="badge">${npc.role}</span></div>
        ${questNote}
        <div class="dialogue-text">${npc.dialogue}</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          ${extraBtns}
          <button class="rpg-btn rpg-btn-sm" id="npc-close-btn">Farewell (E / Esc)</button>
        </div>
      </div>
    `;
    overlay.appendChild(box);

    const close = () => {
      AudioManager.playClick();
      box.remove();
      if (onClose) onClose();
    };

    box.querySelector('#npc-close-btn').addEventListener('click', close);
    box.querySelector('#npc-open-shop')?.addEventListener('click', () => {
      AudioManager.playClick();
      box.remove();
      GameModals.openShopModal(gameState, onClose);
    });
    box.querySelector('#npc-open-forge')?.addEventListener('click', () => {
      AudioManager.playClick();
      box.remove();
      GameModals.openBlacksmithModal(gameState, onClose);
    });
  }

  static openShopModal(gameState, onClose = null) {
    const renderBody = () => `
      <p style="margin-bottom:12px;">Merchant: "Stock up before venturing into the wilds!" &bull; Your Gold: <strong style="color:var(--gold-bright);">${gameState.player.gold}</strong></p>
      <div class="list-row">
        <div style="display:flex; align-items:center; gap:10px;">
          <img class="item-icon pixel-art" src="./assets/ui/health_potion.png" alt="Health Potion" />
          <div><strong>Health Potion</strong> (Owned: ${gameState.player.inventory['Health Potion'] || 0})<div style="font-size:0.86rem; color:var(--text-muted);">Restores 50 HP</div></div>
        </div>
        <button class="rpg-btn rpg-btn-sm rpg-btn-primary" data-buy="Health Potion">Buy (20 Gold)</button>
      </div>
      <div class="list-row">
        <div style="display:flex; align-items:center; gap:10px;">
          <img class="item-icon pixel-art" src="./assets/ui/mana_potion.png" alt="Mana Potion" />
          <div><strong>Mana Potion</strong> (Owned: ${gameState.player.inventory['Mana Potion'] || 0})<div style="font-size:0.86rem; color:var(--text-muted);">Restores 30 MP</div></div>
        </div>
        <button class="rpg-btn rpg-btn-sm rpg-btn-primary" data-buy="Mana Potion">Buy (25 Gold)</button>
      </div>
    `;

    const modal = ModalManager.openModal({
      id: 'shop-modal',
      title: 'Village Merchant Shop',
      bodyHtml: renderBody(),
      onClose,
    });
    if (!modal) return;

    const bind = () => {
      modal.box.querySelectorAll('[data-buy]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const res = gameState.buyShopItem(btn.dataset.buy);
          if (res.ok) AudioManager.playPickup();
          ModalManager.showToast(res.message);
          modal.box.querySelector('.modal-body').innerHTML = renderBody();
          bind();
        });
      });
    };
    bind();
  }

  static openBlacksmithModal(gameState, onClose = null) {
    const hasOre = gameState.hasItem('Iron Ore');
    const alreadyForged = gameState.player.questItems.has('Iron Sword');

    const modal = ModalManager.openModal({
      id: 'forge-modal',
      title: 'Village Blacksmith Forge',
      bodyHtml: `
        <p style="font-size:1.06rem; line-height:1.5; margin-bottom:14px;">
          ${
            alreadyForged
              ? 'The Iron Sword shines with fine mountain steel. Put it to good use!'
              : hasOre
                ? 'Ah, you found Iron Ore in the Frostpeak Mountains! Shall I forge it into an <strong>Iron Sword (+8 Attack)</strong>?'
                : 'Bring me <strong>Iron Ore</strong> from the Mountains, and I will forge you a sturdy Iron Sword (+8 Attack).'
          }
        </p>
        <div style="display:flex; justify-content:flex-end; gap:10px;">
          ${
            !alreadyForged && hasOre
              ? `<button class="rpg-btn rpg-btn-primary" id="forge-btn">Give Iron Ore &amp; Forge Sword</button>`
              : ''
          }
          <button class="rpg-btn" id="forge-close">Close</button>
        </div>
      `,
      onClose,
    });
    if (!modal) return;

    modal.box.querySelector('#forge-close').addEventListener('click', modal.close);
    modal.box.querySelector('#forge-btn')?.addEventListener('click', () => {
      const res = gameState.forgeIronSword();
      if (res.ok) AudioManager.playPuzzleSolved();
      ModalManager.showToast(res.message, 3400);
      modal.close();
    });
  }

  static openPuzzleModal(location, puzzleName, gameState, onSolved = null, onClose = null) {
    const check = gameState.canAttemptPuzzle(location, puzzleName);
    if (!check.ok) {
      ModalManager.showNotice({
        title: puzzleName,
        message: check.message,
        onOk: onClose,
      });
      return;
    }

    const puzzle = check.puzzle;
    const modal = ModalManager.openModal({
      id: 'puzzle-modal',
      title: `Puzzle: ${puzzle.name}`,
      bodyHtml: `
        <p style="font-size:1.12rem; line-height:1.5; margin-bottom:10px;">${puzzle.clue}</p>
        <p style="font-size:0.94rem; color:var(--text-muted); margin-bottom:14px;"><em>Hint: ${puzzle.hint}</em></p>
        <div id="puzzle-feedback" style="color:#ff9494; min-height:22px; margin-bottom:8px;"></div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <input id="puzzle-input" class="rpg-input" style="flex:1;" type="text" placeholder="Enter your answer..." />
          <button class="rpg-btn rpg-btn-primary" id="puzzle-submit">Submit Answer</button>
        </div>
      `,
      onClose,
    });
    if (!modal) return;

    const input = modal.box.querySelector('#puzzle-input');
    const feedback = modal.box.querySelector('#puzzle-feedback');
    setTimeout(() => input.focus(), 40);

    const submit = () => {
      const res = gameState.attemptPuzzle(location, puzzleName, input.value);
      if (!res.ok) {
        AudioManager.playHit();
        feedback.textContent = res.message;
        return;
      }
      AudioManager.playPuzzleSolved();
      modal.backdrop.remove();
      const extra = [res.rewardText, ...(res.questUpdates?.completed || []).map((q) => `Quest Completed: ${q}!`), ...(res.questUpdates?.started || []).map((q) => `New Quest: ${q}`)].filter(Boolean).join('<br/>');
      ModalManager.showNotice({
        title: `${puzzle.name} — Solved!`,
        message: `${res.message}${extra ? `<br/><br/><strong style="color:#f4d37a;">${extra}</strong>` : ''}`,
        onOk: () => {
          if (onSolved) onSolved(res);
          if (onClose) onClose();
        },
      });
    };

    modal.box.querySelector('#puzzle-submit').addEventListener('click', submit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
    });
  }

  static openEnemyInspectModal(enemyKey, onFight, onLeave) {
    const enemy = getEnemyDef(enemyKey);
    if (!enemy) return;
    const modal = ModalManager.openModal({
      id: 'enemy-inspect-modal',
      title: `${enemy.name} — Level ${enemy.level}`,
      onClose: onLeave,
      bodyHtml: `
        <div style="display:flex; gap:16px; align-items:center; margin-bottom:14px;">
          <div class="rpg-panel" style="padding:10px; background:#090d18;">
            <div style="width:64px; height:64px; overflow:hidden; display:flex; align-items:center; justify-content:center;">
              <img class="pixel-art" src="./assets/sprites/enemies/${enemy.key}.png" style="width:${enemy.isBoss ? 256 : 192}px; height:${enemy.isBoss ? 256 : 192}px; object-fit:none; object-position:0 0; transform:scale(1.15); transform-origin:top left;" alt="${enemy.name}" />
            </div>
          </div>
          <div>
            <p style="font-size:1.06rem; margin-bottom:8px;">${enemy.description}</p>
            <div class="stat-grid">
              <div><strong>HP:</strong> ${enemy.health}</div>
              <div><strong>Attack:</strong> ${enemy.attack}</div>
              <div><strong>Speed:</strong> ${enemy.speed}</div>
              <div><strong>Weakness:</strong> ${enemy.weakness ? enemy.weakness.toUpperCase() : 'None'}</div>
              <div><strong>XP Reward:</strong> ${enemy.xp}</div>
              <div><strong>Gold Reward:</strong> ${enemy.gold}</div>
            </div>
          </div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:10px;">
          <button class="rpg-btn" id="enemy-leave">Step Back</button>
          <button class="rpg-btn rpg-btn-danger" id="enemy-fight">Engage in Battle!</button>
        </div>
      `,
    });
    if (!modal) return;
    modal.box.querySelector('#enemy-leave').addEventListener('click', () => {
      AudioManager.playClick();
      modal.backdrop.remove();
      if (onLeave) onLeave();
    });
    modal.box.querySelector('#enemy-fight').addEventListener('click', () => {
      AudioManager.playClick();
      modal.backdrop.remove();
      if (onFight) onFight();
    });
  }

  static openPauseMenu(gameState, { onReturnTitle, onRefresh }) {
    const modal = ModalManager.openModal({
      id: 'pause-modal',
      title: 'Adventure Menu',
      bodyHtml: `
        <div style="display:flex; flex-direction:column; gap:10px;">
          <button class="rpg-btn rpg-btn-primary" id="pm-resume">Resume Exploration (Esc)</button>
          <button class="rpg-btn" id="pm-save">Save Game</button>
          <button class="rpg-btn" id="pm-instructions">Instructions &amp; Controls</button>
          <button class="rpg-btn" id="pm-settings">Settings &amp; Delete Save</button>
          <button class="rpg-btn rpg-btn-danger" id="pm-title">Save &amp; Return to Main Menu</button>
        </div>
      `,
    });
    if (!modal) return;

    modal.box.querySelector('#pm-resume').addEventListener('click', modal.close);
    modal.box.querySelector('#pm-save').addEventListener('click', () => {
      const res = SaveSystem.save(gameState);
      AudioManager.playPickup();
      ModalManager.showToast(res.ok ? 'Game saved successfully!' : res.error);
    });
    modal.box.querySelector('#pm-instructions').addEventListener('click', () => {
      AudioManager.playClick();
      modal.backdrop.remove();
      ModalManager.showInstructions();
    });
    modal.box.querySelector('#pm-settings').addEventListener('click', () => {
      AudioManager.playClick();
      modal.backdrop.remove();
      ModalManager.showSettings({
        onSettingsChanged: () => {
          if (onRefresh) onRefresh();
        },
        onSaveDeleted: () => {
          if (onReturnTitle) onReturnTitle();
        },
      });
    });
    modal.box.querySelector('#pm-title').addEventListener('click', () => {
      AudioManager.playClick();
      SaveSystem.save(gameState);
      modal.backdrop.remove();
      if (onReturnTitle) onReturnTitle();
    });
  }

  static openVictoryEnding(gameState, onReturnTitle) {
    AudioManager.playVictory();
    SaveSystem.save(gameState);
    const p = gameState.player;
    const modal = ModalManager.openModal({
      id: 'victory-modal',
      title: 'THE KINGDOM IS RESTORED!',
      closable: false,
      bodyHtml: `
        <div style="text-align:center; padding:8px 4px;">
          <div style="font-size:2.4rem; color:var(--gold-bright); margin-bottom:6px;">&#9813;</div>
          <h3 class="rpg-title" style="font-size:1.45rem; margin-bottom:10px;">The Lost Kingdom Has Found Its Light</h3>
          <p style="font-size:1.12rem; line-height:1.55; margin-bottom:16px;">
            <strong>${p.name}</strong> the ${p.className} vanquished The Fallen King and reclaimed the <strong>Heart of Eternity</strong>.
            The shadows recede from Eldoria, and peace returns to the Village, Forest, River, Mountains, and Castle.
          </p>
          <div class="stat-grid" style="max-width:420px; margin:0 auto 18px;">
            <div><strong>Final Level:</strong> ${p.level}</div>
            <div><strong>Gold:</strong> ${p.gold}</div>
            <div><strong>Quests Cleared:</strong> ${p.completedQuests.size}</div>
            <div><strong>Enemies Slain:</strong> ${p.defeatedEnemies.size}</div>
          </div>
          <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap;">
            <button class="rpg-btn" id="vic-keep-exploring">Keep Exploring</button>
            <button class="rpg-btn rpg-btn-primary" id="vic-main-menu">Return to Main Menu</button>
          </div>
        </div>
      `,
    });
    if (!modal) return;
    modal.box.querySelector('#vic-keep-exploring').addEventListener('click', () => {
      AudioManager.playClick();
      modal.backdrop.remove();
    });
    modal.box.querySelector('#vic-main-menu').addEventListener('click', () => {
      AudioManager.playClick();
      modal.backdrop.remove();
      if (onReturnTitle) onReturnTitle();
    });
  }

  static clearTransientDialogue() {
    document.getElementById('npc-dialogue-box')?.remove();
  }
}
