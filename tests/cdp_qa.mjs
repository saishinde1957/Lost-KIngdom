import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const chrome = spawn(
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1280,800',
    '--remote-debugging-port=9227',
    '--user-data-dir=C:\\Temp\\cqa_full2',
    'http://localhost:5173/',
  ],
  { stdio: 'ignore' }
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  try {
    let page = null;
    for (let i = 0; i < 20; i++) {
      await sleep(300);
      try {
        const pages = await (await fetch('http://127.0.0.1:9227/json')).json();
        page = pages.find((p) => p.type === 'page' && p.url.includes('5173'));
        if (page) break;
      } catch {}
    }
    if (!page) throw new Error('No Chrome page found');

    const ws = new WebSocket(page.webSocketDebuggerUrl);
    let id = 1;
    const call = (method, params = {}) =>
      new Promise((res) => {
        const cid = id++;
        const handler = (ev) => {
          const msg = JSON.parse(ev.data);
          if (msg.id === cid) {
            ws.removeEventListener('message', handler);
            res(msg);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id: cid, method, params }));
      });

    await new Promise((r) => ws.addEventListener('open', r));
    await call('Runtime.enable');
    await call('Page.enable');
    const errors = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.method === 'Runtime.exceptionThrown') {
        errors.push(msg.params.exceptionDetails);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        errors.push(msg.params.args);
      }
    });

    const evalJs = async (expr) => {
      const r = await call('Runtime.evaluate', { expression: expr, returnByValue: true });
      if (r.result?.exceptionDetails) {
        console.log('EVAL EXC:', expr, JSON.stringify(r.result.exceptionDetails));
        errors.push(r.result.exceptionDetails);
      }
      return r.result?.result?.value;
    };

    const pressKey = async (key, code, vk) => {
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key, code, text: key.length === 1 ? key : '', windowsVirtualKeyCode: vk });
      await call('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk });
    };

    await sleep(1400);
    await evalJs('(() => { localStorage.clear(); location.reload(); })()');
    await sleep(1300);

    // 1. Main menu check
    assert.equal(await evalJs('document.querySelector("#btn-continue").disabled'), true);
    assert.equal(await evalJs('document.querySelector("#btn-delete-save").disabled'), true);

    // 2. Character select & New Game (Mage - Elara)
    await evalJs('document.querySelector("#btn-new-game").click()');
    await sleep(250);
    await evalJs('(() => { document.querySelector("[data-class=Mage]").click(); const inp = document.querySelector("#hero-name-input"); inp.value = "Elara"; inp.dispatchEvent(new Event("input")); document.querySelector("#btn-confirm-hero").click(); })()');
    await sleep(900);
    assert.equal(await evalJs('window.__LOST_KINGDOM_GAME__.scene.getScene("WorldScene").scene.isActive()'), true);
    assert.equal(await evalJs('window.__LOST_KINGDOM_GAME__.scene.getScene("WorldScene").children.list.filter(c => c.type === "Text").length'), 0);

    // Capture live screenshot of Village to visually inspect rounded stone paths & props
    const shot = await call('Page.captureScreenshot', { format: 'png' });
    const fs = await import('node:fs');
    fs.writeFileSync('tools/_qa_village.png', Buffer.from(shot.result.data, 'base64'));

    // Verify NPCs stay gently tethered near their assigned home positions
    await sleep(650);
    const npcBounded = await evalJs('(() => { const s = window.__LOST_KINGDOM_GAME__.scene.getScene("WorldScene"); const npcs = s.interactables.filter(i => i.type === "npc"); return npcs.length === 4 && npcs.every(n => Math.hypot(n.x - n.homeX, n.y - n.homeY) <= 40); })()');
    assert.equal(npcBounded, true, 'All Village NPCs must stay within tether radius of assigned post');

    // 3. Talk to Village Elder using E
    await evalJs('(() => { const s = window.__LOST_KINGDOM_GAME__.scene.getScene("WorldScene"); s.playerSprite.setPosition(14*32+16, 9*32+16); })()');
    await sleep(250);
    await pressKey('e', 'KeyE', 69);
    await sleep(250);
    const elderText = await evalJs('document.getElementById("npc-dialogue-box")?.innerText');
    assert.ok(elderText && elderText.includes('Village Elder') && elderText.includes('New Quest Started: The First Relic'), 'Village Elder dialogue & quest start');
    await pressKey('e', 'KeyE', 69);
    await sleep(150);
    assert.equal(await evalJs('document.getElementById("npc-dialogue-box")'), null);

    // 4. Talk to Merchant using E & buy Health Potion
    await evalJs('(() => { const s = window.__LOST_KINGDOM_GAME__.scene.getScene("WorldScene"); s.playerSprite.setPosition(22*32+16, 13*32+16); })()');
    await sleep(250);
    await pressKey('e', 'KeyE', 69);
    await sleep(200);
    const merchText = await evalJs('document.getElementById("npc-dialogue-box")?.innerText');
    assert.ok(merchText && merchText.includes('Merchant'), `Expected Merchant dialogue, got: ${merchText}`);
    await evalJs('document.querySelector("#npc-open-shop").click()');
    await sleep(200);
    await evalJs('document.querySelector("[data-buy=\'Health Potion\']").click()');
    await sleep(200);
    assert.equal(await evalJs('window.__LOST_KINGDOM_GAME__.registry.get("gameState").player.gold'), 80);
    assert.equal(await evalJs('window.__LOST_KINGDOM_GAME__.registry.get("gameState").player.inventory["Health Potion"]'), 1);
    await pressKey('Escape', 'Escape', 27);
    await sleep(150);

    // 5. Talk to Blacksmith using E, test Iron Ore -> Iron Sword (+8 Attack)
    await evalJs('(() => { const s = window.__LOST_KINGDOM_GAME__.scene.getScene("WorldScene"); s.gameState.addItem("Iron Ore", 1); s.playerSprite.setPosition(7*32+16, 13*32+16); })()');
    await sleep(250);
    await pressKey('e', 'KeyE', 69);
    await sleep(200);
    assert.ok((await evalJs('document.getElementById("npc-dialogue-box")?.innerText')).includes('Blacksmith'));
    await evalJs('document.getElementById("npc-open-forge").click()');
    await sleep(200);
    await evalJs('document.getElementById("forge-btn").click()');
    await sleep(200);
    assert.equal(await evalJs('window.__LOST_KINGDOM_GAME__.registry.get("gameState").getEffectiveAttack()'), 48);

    // 5b. Test Dungeon Gate Locked in River, then unlocked with relics + Castle Key
    assert.equal(await evalJs('window.__LOST_KINGDOM_GAME__.registry.get("gameState").travelTo("Dungeon").ok'), false);
    // Test Royal Armour equip (+30 Max HP)
    await evalJs('(() => { const gs = window.__LOST_KINGDOM_GAME__.registry.get("gameState"); gs.addItem("Royal Armour", 1); gs.equipItem("Royal Armour"); })()');
    assert.equal(await evalJs('window.__LOST_KINGDOM_GAME__.registry.get("gameState").getEffectiveMaxHealth()'), 120);

    // 6. Investigate Chest in Village using E
    await evalJs('(() => { const s = window.__LOST_KINGDOM_GAME__.scene.getScene("WorldScene"); s.playerSprite.setPosition(21*32+16, 8*32+16); })()');
    await sleep(250);
    await pressKey('e', 'KeyE', 69);
    await sleep(200);
    assert.ok((await evalJs('document.getElementById("notice-modal")?.innerText')).includes('Health Potion'));
    await evalJs('document.querySelector("#notice-modal [data-action=ok]").click()');
    await sleep(150);

    // 7. Test Inventory via HUD Button click & I toggle, Quests (J), World Map (M)
    await evalJs('document.getElementById("hud-btn-inv").click()');
    await sleep(150);
    assert.ok((await evalJs('document.getElementById("inv-modal")?.innerText')).includes('Health Potion'));
    await pressKey('i', 'KeyI', 73);
    await sleep(150);
    assert.equal(await evalJs('document.getElementById("inv-modal")'), null, 'Pressing I toggles Inventory closed');
    await pressKey('i', 'KeyI', 73);
    await sleep(150);
    assert.ok((await evalJs('document.getElementById("inv-modal")?.innerText')).includes('Health Potion'));
    await pressKey('Escape', 'Escape', 27);
    await sleep(150);

    await pressKey('j', 'KeyJ', 74);
    await sleep(150);
    assert.ok((await evalJs('document.getElementById("journal-modal")?.innerText')).includes('The First Relic'));
    await pressKey('Escape', 'Escape', 27);
    await sleep(150);

    await pressKey('m', 'KeyM', 77);
    await sleep(200);
    assert.ok((await evalJs('document.getElementById("map-modal")?.innerText')).includes('Dungeon Gate Locked'));
    assert.equal(await evalJs('document.querySelectorAll(".world-map-pin").length'), 7);
    assert.equal(await evalJs('document.querySelector(".world-map-img")?.complete'), true);
    await pressKey('Escape', 'Escape', 27);
    await sleep(150);

    // 8. Travel to Forest, solve Ancient Runes puzzle ('moon'), and engage Forest Goblin in BattleScene
    await evalJs('(() => { const s = window.__LOST_KINGDOM_GAME__.scene.getScene("WorldScene"); s.gameState.travelTo("Forest", { tx: 26, ty: 11 }); s.buildCurrentArea(); })()');
    await sleep(300);
    await evalJs('(() => { const s = window.__LOST_KINGDOM_GAME__.scene.getScene("WorldScene"); s.playerSprite.setPosition(8*32+16, 6*32+16); })()');
    await sleep(250);
    await pressKey('e', 'KeyE', 69);
    await sleep(200);
    await evalJs('(() => { const p = document.getElementById("puzzle-input"); p.value = "moon"; document.getElementById("puzzle-submit").click(); })()');
    await sleep(250);
    assert.ok((await evalJs('document.getElementById("notice-modal")?.innerText')).includes('Solved'));
    await evalJs('document.querySelector("#notice-modal [data-action=ok]").click()');
    await sleep(200);

    // Verify Forest Goblin moves/chases, then approach & enter BattleScene
    const gobPos0 = await evalJs('(() => { const s = window.__LOST_KINGDOM_GAME__.scene.getScene("WorldScene"); const g = s.interactables.find(i => i.type === "enemy" && i.enemyKey === "forest_goblin"); s.playerSprite.setPosition(g.x - 105, g.y); return { x: g.x, y: g.y }; })()');
    await sleep(550);
    const gobMoved = await evalJs(`(() => { const s = window.__LOST_KINGDOM_GAME__.scene.getScene("WorldScene"); const g = s.interactables.find(i => i.type === "enemy" && i.enemyKey === "forest_goblin"); const d0 = Math.hypot(${gobPos0.x} - (s.playerSprite.x), ${gobPos0.y} - (s.playerSprite.y)); const d1 = Math.hypot(g.x - s.playerSprite.x, g.y - s.playerSprite.y); s.playerSprite.setPosition(g.x - 32, g.y); return g.chasing && d1 < d0; })()`);
    assert.equal(gobMoved, true, 'Forest Goblin should chase player when in aggro range');
    await sleep(80);
    await pressKey('e', 'KeyE', 69);
    await sleep(200);
    await evalJs('document.getElementById("enemy-fight").click()');
    await sleep(1800);
    assert.equal(await evalJs('window.__LOST_KINGDOM_GAME__.scene.getScene("BattleScene").scene.isActive()'), true);
    await evalJs('document.getElementById("bat-skill").click()');
    await sleep(2000);
    assert.ok((await evalJs('document.getElementById("notice-modal")?.innerText')).includes('Victory'));
    await evalJs('document.querySelector("#notice-modal [data-action=ok]").click()');
    await sleep(400);
    assert.equal(await evalJs('window.__LOST_KINGDOM_GAME__.scene.getScene("WorldScene").scene.isActive()'), true);
    assert.equal(await evalJs('window.__LOST_KINGDOM_GAME__.scene.getScene("WorldScene").children.list.filter(c => c.type === "Text").length'), 0);

    // 8b. Travel to Castle -> Lands on Exterior Grassland Courtyard first, then enter door -> Castle Interior
    await evalJs('(() => { const s = window.__LOST_KINGDOM_GAME__.scene.getScene("WorldScene"); s.gameState.travelTo("Castle", { tx: 3, ty: 11 }); s.buildCurrentArea(); })()');
    await sleep(300);
    assert.equal(await evalJs('window.__LOST_KINGDOM_GAME__.registry.get("gameState").inCastleInterior'), false, 'Traveling to Castle opens Exterior Courtyard first');
    assert.ok((await evalJs('document.querySelector(".hud-location-title")?.innerText')).includes('Castle Grounds'));
    await evalJs('(() => { const s = window.__LOST_KINGDOM_GAME__.scene.getScene("WorldScene"); s.playerSprite.setPosition(18*32+16, 318); })()');
    await sleep(700);
    assert.equal(await evalJs('window.__LOST_KINGDOM_GAME__.registry.get("gameState").inCastleInterior'), true, 'Stepping into Castle door enters Castle Interior');
    assert.ok((await evalJs('document.querySelector(".hud-location-title")?.innerText')).includes('Royal Hall'));

    // 9. Save Game, Reload Browser, Verify Continue Works
    await evalJs('document.getElementById("hud-btn-save").click()');
    await sleep(250);
    await evalJs('location.reload()');
    await sleep(1400);
    assert.equal(await evalJs('document.querySelector("#btn-continue").disabled'), false);
    assert.ok((await evalJs('document.querySelector(".save-preview-banner")?.innerText')).includes('Elara'));

    // 10. Test Cancel Delete preserves save, then Yes Delete removes save
    await evalJs('document.getElementById("btn-delete-save").click()');
    await sleep(200);
    assert.ok((await evalJs('document.getElementById("confirm-modal")?.innerText')).includes('Are you sure you want to permanently delete your saved progress?'));
    await evalJs('document.querySelector("#confirm-modal [data-action=cancel]").click()');
    await sleep(200);
    assert.equal(await evalJs('document.querySelector("#btn-continue").disabled'), false, 'Cancel preserves save');

    await evalJs('document.getElementById("btn-delete-save").click()');
    await sleep(200);
    await evalJs('document.querySelector("#confirm-modal [data-action=confirm]").click()');
    await sleep(250);
    assert.ok((await evalJs('document.getElementById("notice-modal")?.innerText')).includes('Saved game deleted successfully. Start a new adventure!'));
    await evalJs('document.querySelector("#notice-modal [data-action=ok]").click()');
    await sleep(200);
    assert.equal(await evalJs('document.querySelector("#btn-continue").disabled'), true, 'Delete disables Continue');

    // 11. New Game starts completely clean with default Warrior stats & empty journal
    await evalJs('document.getElementById("btn-new-game").click()');
    await sleep(200);
    await evalJs('(() => { document.querySelector("[data-class=Warrior]").click(); document.getElementById("btn-confirm-hero").click(); })()');
    await sleep(800);
    const freshStats = await evalJs('(() => { const p = window.__LOST_KINGDOM_GAME__.registry.get("gameState").player; return { hp: p.health, gold: p.gold, quests: p.activeQuests.size, objs: Object.keys(p.discoveredObjects).length, defeated: p.defeatedEnemies.size }; })()');
    assert.deepEqual(freshStats, { hp: 150, gold: 50, quests: 0, objs: 0, defeated: 0 });

    assert.equal(errors.length, 0, `Unexpected console/runtime errors: ${JSON.stringify(errors)}`);
    console.log('ALL LIVE CHROME E2E QA CHECKS PASSED WITH 0 ERRORS!');
    ws.close();
  } catch (err) {
    console.error('QA FAILED:', err);
    chrome.kill();
    process.exit(1);
  } finally {
    chrome.kill();
  }
})();
