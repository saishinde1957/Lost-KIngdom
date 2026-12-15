import { NPCS } from './npcs.js';
import { INVESTIGATION_OBJECTS } from './investigation.js';
import { PUZZLES } from './puzzles.js';

export const TILE_SIZE = 32;
export const MAP_COLS = 30;
export const MAP_ROWS = 22;

export const SOLID_TILES = new Set([19, 20, 32, 33, 50, 66, 83, 99]);

export const WORLD_MAP = {
  Village: { North: 'Mountains', East: 'Castle', West: 'Forest', South: 'River' },
  Mountains: { South: 'Village' },
  Castle: { West: 'Village' },
  Forest: { East: 'Village', South: 'Cave' },
  River: { North: 'Village', South: 'Dungeon' },
  Cave: { North: 'Forest' },
  Dungeon: { North: 'River' },
};

export const AREA_META = {
  Village: {
    name: 'Village of Eldoria',
    subtitle: 'Safe Haven',
    safe: true,
    bgKey: 'bg_title',
    ambientColor: 0xffe8b0,
    mapCoords: { x: 1, y: 1 },
    mapPin: { xPct: 49, yPct: 47 },
    description: 'A peaceful medieval settlement beneath the shadow of the mountains and castle.',
    spawnDefault: { tx: 15, ty: 11 },
    exits: [
      { direction: 'North', to: 'Mountains', tx: 15, ty: 1, spawnFromHere: { tx: 15, ty: 18 } },
      { direction: 'East', to: 'Castle', tx: 28, ty: 11, spawnFromHere: { tx: 3, ty: 11 } },
      { direction: 'West', to: 'Forest', tx: 1, ty: 11, spawnFromHere: { tx: 26, ty: 11 } },
      { direction: 'South', to: 'River', tx: 15, ty: 20, spawnFromHere: { tx: 15, ty: 3 } },
    ],
    props: [
      { sprite: 'building_inn', tx: 11, ty: 5, solid: true, label: 'Village Clinic & Elder Hall' },
      { sprite: 'building_forge', tx: 7, ty: 10, solid: true, label: 'Blacksmith Forge' },
      { sprite: 'building_shop', tx: 23, ty: 8, solid: true, label: 'Merchant Shop' },
      { sprite: 'building_house3', tx: 6, ty: 5, solid: true },
      { sprite: 'building_house2', tx: 20, ty: 5, solid: true },
      { sprite: 'building_house', tx: 25, ty: 5, solid: true },
      { sprite: 'tree_oak', tx: 2, ty: 4, solid: true },
      { sprite: 'tree_apple', tx: 4, ty: 17, solid: true },
      { sprite: 'tree_autumn', tx: 25, ty: 17, solid: true },
      { sprite: 'signpost', tx: 12, ty: 11, solid: false },
      { sprite: 'lantern', tx: 12, ty: 8, solid: false },
      { sprite: 'lantern', tx: 18, ty: 8, solid: false },
      { sprite: 'barrel', tx: 4, ty: 13, solid: true },
      { sprite: 'crates', tx: 24, ty: 13, solid: true },
      { sprite: 'fence', tx: 9, ty: 16, solid: true },
      { sprite: 'fence', tx: 20, ty: 16, solid: true },
      { sprite: 'flowers', tx: 5, ty: 14, solid: false },
      { sprite: 'flowers_pink', tx: 3, ty: 15, solid: false },
      { sprite: 'flowers_shrub', tx: 7, ty: 17, solid: false },
      { sprite: 'flowers', tx: 24, ty: 15, solid: false },
      { sprite: 'flowers_pink', tx: 26, ty: 14, solid: false },
      { sprite: 'flowers_shrub', tx: 21, ty: 17, solid: false },
      { sprite: 'flowers', tx: 4, ty: 8, solid: false },
      { sprite: 'flowers_pink', tx: 26, ty: 9, solid: false },
      { sprite: 'bush_round', tx: 3, ty: 7, solid: true },
      { sprite: 'stump', tx: 23, ty: 16, solid: true },
      { sprite: 'campfire', tx: 11, ty: 16, solid: true },
    ],
    enemySpawns: [],
  },
  Forest: {
    name: 'Moonlit Forest',
    subtitle: 'Wilderness — Patrolling Foes',
    safe: false,
    bgKey: 'bg_forest',
    ambientColor: 0x88cc99,
    mapCoords: { x: 0, y: 1 },
    mapPin: { xPct: 20, yPct: 42 },
    description: 'Ancient oaks and glowing rune shrines hide both wolves and the first relic.',
    spawnDefault: { tx: 26, ty: 11 },
    exits: [
      { direction: 'East', to: 'Village', tx: 28, ty: 11, spawnFromHere: { tx: 3, ty: 11 } },
      { direction: 'South', to: 'Cave', tx: 15, ty: 20, spawnFromHere: { tx: 15, ty: 3 } },
    ],
    props: [
      { sprite: 'tree_oak', tx: 5, ty: 4, solid: true },
      { sprite: 'tree_pine', tx: 24, ty: 5, solid: true },
      { sprite: 'tree_oak', tx: 6, ty: 16, solid: true },
      { sprite: 'tree_autumn', tx: 23, ty: 17, solid: true },
      { sprite: 'tree_dead', tx: 17, ty: 6, solid: true },
      { sprite: 'bush', tx: 12, ty: 10, solid: true },
      { sprite: 'bush_round', tx: 18, ty: 12, solid: true },
      { sprite: 'fern', tx: 9, ty: 18, solid: false },
      { sprite: 'fern', tx: 22, ty: 8, solid: false },
      { sprite: 'bush_round', tx: 24, ty: 9, solid: true },
      { sprite: 'mushrooms', tx: 6, ty: 9, solid: false },
      { sprite: 'log', tx: 18, ty: 15, solid: true },
      { sprite: 'stump', tx: 21, ty: 6, solid: true },
      { sprite: 'flowers', tx: 21, ty: 16, solid: false },
      { sprite: 'flowers_pink', tx: 5, ty: 12, solid: false },
      { sprite: 'flowers_shrub', tx: 12, ty: 18, solid: false },
      { sprite: 'campfire', tx: 21, ty: 14, solid: false },
    ],
    enemySpawns: [
      { key: 'forest_goblin', tx: 19, ty: 8 },
      { key: 'shadow_wolf', tx: 12, ty: 13 },
      { key: 'corrupted_treant', tx: 7, ty: 15 },
      { key: 'forest_guardian', tx: 9, ty: 4 },
    ],
  },
  River: {
    name: 'Silver River',
    subtitle: 'Wilderness — Patrolling Foes',
    safe: false,
    bgKey: 'bg_river',
    ambientColor: 0x88ccff,
    mapCoords: { x: 1, y: 2 },
    mapPin: { xPct: 55, yPct: 67 },
    description: 'Swift waters wind southward toward the sealed Dungeon gate.',
    spawnDefault: { tx: 15, ty: 3 },
    exits: [
      { direction: 'North', to: 'Village', tx: 15, ty: 1, spawnFromHere: { tx: 15, ty: 18 } },
      { direction: 'South', to: 'Dungeon', tx: 15, ty: 20, spawnFromHere: { tx: 15, ty: 3 }, lockedCheck: true },
    ],
    props: [
      { sprite: 'tree_willow', tx: 2, ty: 4, solid: true },
      { sprite: 'rock_cluster', tx: 24, ty: 5, solid: true },
      { sprite: 'rock', tx: 6, ty: 17, solid: true },
      { sprite: 'tree_willow', tx: 25, ty: 17, solid: true },
      { sprite: 'barrel', tx: 9, ty: 6, solid: true },
      { sprite: 'fern', tx: 11, ty: 15, solid: false },
      { sprite: 'flowers', tx: 19, ty: 8, solid: false },
      { sprite: 'flowers_pink', tx: 21, ty: 6, solid: false },
      { sprite: 'flowers_shrub', tx: 10, ty: 18, solid: false },
      { sprite: 'flowers', tx: 22, ty: 17, solid: false },
    ],
    enemySpawns: [
      { key: 'river_serpent', tx: 11, ty: 8 },
      { key: 'water_wraith', tx: 20, ty: 15 },
      { key: 'giant_crab', tx: 10, ty: 16 },
    ],
  },
  Mountains: {
    name: 'Frostpeak Mountains',
    subtitle: 'Highlands — Patrolling Foes',
    safe: false,
    bgKey: 'bg_mountains',
    ambientColor: 0xcce8ff,
    mapCoords: { x: 1, y: 0 },
    mapPin: { xPct: 48, yPct: 14 },
    description: 'Biting winds sweep across snow-dusted crags and sealed mountain doors.',
    spawnDefault: { tx: 15, ty: 18 },
    exits: [
      { direction: 'South', to: 'Village', tx: 15, ty: 20, spawnFromHere: { tx: 15, ty: 3 } },
    ],
    props: [
      { sprite: 'rock_cluster', tx: 5, ty: 6, solid: true },
      { sprite: 'rock_cluster', tx: 24, ty: 7, solid: true },
      { sprite: 'tree_frost', tx: 6, ty: 16, solid: true },
      { sprite: 'tree_pine', tx: 23, ty: 16, solid: true },
      { sprite: 'tree_dead', tx: 20, ty: 5, solid: true },
      { sprite: 'campfire', tx: 8, ty: 11, solid: false },
    ],
    enemySpawns: [
      { key: 'mountain_wolf', tx: 12, ty: 15 },
      { key: 'ice_wraith', tx: 20, ty: 13 },
      { key: 'stone_golem', tx: 11, ty: 8 },
      { key: 'mountain_guardian', tx: 15, ty: 3 },
    ],
  },
  Cave: {
    name: 'Crystal Cavern',
    subtitle: 'Subterranean — Patrolling Foes',
    safe: false,
    bgKey: 'bg_cave',
    ambientColor: 0xb688ff,
    mapCoords: { x: 0, y: 2 },
    mapPin: { xPct: 19, yPct: 71 },
    description: 'Luminous crystal veins pulse in the dark below the Moonlit Forest.',
    spawnDefault: { tx: 15, ty: 3 },
    exits: [
      { direction: 'North', to: 'Forest', tx: 15, ty: 1, spawnFromHere: { tx: 15, ty: 18 } },
    ],
    props: [
      { sprite: 'rock', tx: 5, ty: 8, solid: true },
      { sprite: 'rock', tx: 24, ty: 17, solid: true },
      { sprite: 'torch', tx: 13, ty: 3, solid: false },
      { sprite: 'torch', tx: 17, ty: 3, solid: false },
    ],
    enemySpawns: [
      { key: 'cave_bat', tx: 15, ty: 8 },
      { key: 'crystal_spider', tx: 9, ty: 12 },
      { key: 'cave_troll', tx: 19, ty: 11 },
    ],
  },
  Castle: {
    name: 'Eldoria Castle',
    subtitle: 'Corrupted Stronghold — No Random Encounters',
    safe: true,
    bgKey: 'bg_castle',
    ambientColor: 0xc8b4ff,
    mapCoords: { x: 2, y: 1 },
    mapPin: { xPct: 83, yPct: 29 },
    description: 'Once-grand royal halls now patrolled by cursed knights and the Royal Seal.',
    spawnDefault: { tx: 3, ty: 11 },
    exits: [
      { direction: 'West', to: 'Village', tx: 1, ty: 11, spawnFromHere: { tx: 26, ty: 11 } },
    ],
    props: [
      { sprite: 'torch', tx: 6, ty: 8, solid: false },
      { sprite: 'torch', tx: 6, ty: 14, solid: false },
      { sprite: 'torch', tx: 16, ty: 8, solid: false },
      { sprite: 'torch', tx: 16, ty: 14, solid: false },
      { sprite: 'pillar', tx: 8, ty: 5, solid: true },
      { sprite: 'pillar', tx: 12, ty: 5, solid: true },
      { sprite: 'pillar', tx: 18, ty: 5, solid: true },
      { sprite: 'pillar', tx: 22, ty: 5, solid: true },
      { sprite: 'pillar', tx: 8, ty: 16, solid: true },
      { sprite: 'pillar', tx: 12, ty: 16, solid: true },
      { sprite: 'pillar', tx: 18, ty: 16, solid: true },
      { sprite: 'pillar', tx: 22, ty: 16, solid: true },
    ],
    enemySpawns: [
      { key: 'royal_guard', tx: 9, ty: 11 },
      { key: 'corrupted_knight', tx: 15, ty: 8 },
      { key: 'dark_mage', tx: 15, ty: 14 },
      { key: 'royal_commander', tx: 21, ty: 11 },
    ],
  },
  Dungeon: {
    name: 'Shadow Dungeon',
    subtitle: 'Final Sanctum — Patrolling Foes',
    safe: false,
    bgKey: 'bg_dungeon',
    ambientColor: 0x9966cc,
    mapCoords: { x: 1, y: 3 },
    mapPin: { xPct: 62, yPct: 86 },
    description: 'The deepest vault of Eldoria where the Fallen King guards the Heart of Eternity.',
    spawnDefault: { tx: 15, ty: 3 },
    exits: [
      { direction: 'North', to: 'River', tx: 15, ty: 1, spawnFromHere: { tx: 15, ty: 18 } },
    ],
    props: [
      { sprite: 'torch', tx: 12, ty: 4, solid: false },
      { sprite: 'torch', tx: 18, ty: 4, solid: false },
      { sprite: 'torch', tx: 10, ty: 13, solid: false },
      { sprite: 'torch', tx: 20, ty: 13, solid: false },
      { sprite: 'pillar', tx: 7, ty: 6, solid: true },
      { sprite: 'pillar', tx: 23, ty: 6, solid: true },
      { sprite: 'gravestone', tx: 6, ty: 11, solid: true },
      { sprite: 'gravestone', tx: 24, ty: 11, solid: true },
    ],
    enemySpawns: [
      { key: 'dungeon_skeleton', tx: 9, ty: 8 },
      { key: 'shadow_knight', tx: 21, ty: 8 },
      { key: 'dungeon_warden', tx: 15, ty: 13 },
      { key: 'fallen_king', tx: 15, ty: 18 },
    ],
  },
};

export const CASTLE_COURTYARD_META = {
  name: 'Eldoria Castle Grounds',
  subtitle: 'Royal Approach — Enter Through the Castle Gate',
  safe: true,
  exits: [
    { direction: 'West', to: 'Village', tx: 1, ty: 11, spawnFromHere: { tx: 26, ty: 11 } },
  ],
  door: {
    tx: 18,
    ty: 10,
    enterTile: { tx: 3, ty: 11 },
    exitSpawnTile: { tx: 18, ty: 11 },
  },
  props: [
    { sprite: 'building_castle', tx: 18, ty: 7, solid: true, isCastleKeep: true },
    { sprite: 'lantern', tx: 16, ty: 12, solid: false },
    { sprite: 'lantern', tx: 20, ty: 12, solid: false },
    { sprite: 'lantern', tx: 10, ty: 9, solid: false },
    { sprite: 'lantern', tx: 10, ty: 13, solid: false },
    { sprite: 'signpost', tx: 8, ty: 10, solid: false },
    { sprite: 'tree_oak', tx: 5, ty: 4, solid: true },
    { sprite: 'tree_pine', tx: 10, ty: 4, solid: true },
    { sprite: 'tree_autumn', tx: 25, ty: 5, solid: true },
    { sprite: 'tree_oak', tx: 26, ty: 15, solid: true },
    { sprite: 'tree_pine', tx: 6, ty: 17, solid: true },
    { sprite: 'tree_oak', tx: 12, ty: 17, solid: true },
    { sprite: 'bush_round', tx: 13, ty: 7, solid: true },
    { sprite: 'bush', tx: 23, ty: 8, solid: true },
    { sprite: 'bush_round', tx: 22, ty: 15, solid: true },
    { sprite: 'rock_cluster', tx: 4, ty: 15, solid: true },
    { sprite: 'rock', tx: 25, ty: 11, solid: true },
    { sprite: 'flowers', tx: 9, ty: 6, solid: false },
    { sprite: 'flowers_pink', tx: 13, ty: 5, solid: false },
    { sprite: 'flowers_shrub', tx: 24, ty: 7, solid: false },
    { sprite: 'flowers', tx: 23, ty: 12, solid: false },
    { sprite: 'flowers_pink', tx: 7, ty: 14, solid: false },
    { sprite: 'flowers', tx: 14, ty: 16, solid: false },
    { sprite: 'flowers_shrub', tx: 25, ty: 17, solid: false },
  ],
};

export function generateAreaGrid(location, inInterior = false) {
  const cols = MAP_COLS;
  const rows = MAP_ROWS;
  const grid = Array.from({ length: rows }, () => Array(cols).fill(0));

  const fillRect = (x0, y0, w, h, val) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        if (y >= 0 && y < rows && x >= 0 && x < cols) grid[y][x] = val;
      }
    }
  };

  const applyAutoRound = (targetTile, isOuterFn, startIdx, alsoConnectedSet = null) => {
    const snap = grid.map((r) => [...r]);
    const isSame = (t) => t === targetTile || (alsoConnectedSet && alsoConnectedSet.has(t));
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        if (snap[y][x] !== targetTile) continue;
        const gN = isOuterFn(snap[y - 1][x]);
        const gS = isOuterFn(snap[y + 1][x]);
        const gW = isOuterFn(snap[y][x - 1]);
        const gE = isOuterFn(snap[y][x + 1]);

        if (gN && gW && !gS && !gE) grid[y][x] = startIdx + 4;
        else if (gN && gE && !gS && !gW) grid[y][x] = startIdx + 5;
        else if (gS && gW && !gN && !gE) grid[y][x] = startIdx + 6;
        else if (gS && gE && !gN && !gW) grid[y][x] = startIdx + 7;
        else if (gN && !gS && !gW && !gE) grid[y][x] = startIdx + 0;
        else if (gS && !gN && !gW && !gE) grid[y][x] = startIdx + 1;
        else if (gW && !gE && !gN && !gS) grid[y][x] = startIdx + 2;
        else if (gE && !gW && !gN && !gS) grid[y][x] = startIdx + 3;
        else if (!gN && !gS && !gW && !gE) {
          if (isOuterFn(snap[y - 1][x - 1]) && isSame(snap[y - 1][x]) && isSame(snap[y][x - 1])) grid[y][x] = startIdx + 8;
          else if (isOuterFn(snap[y - 1][x + 1]) && isSame(snap[y - 1][x]) && isSame(snap[y][x + 1])) grid[y][x] = startIdx + 9;
          else if (isOuterFn(snap[y + 1][x - 1]) && isSame(snap[y + 1][x]) && isSame(snap[y][x - 1])) grid[y][x] = startIdx + 10;
          else if (isOuterFn(snap[y + 1][x + 1]) && isSame(snap[y + 1][x]) && isSame(snap[y][x + 1])) grid[y][x] = startIdx + 11;
        }
      }
    }
  };

  if (location === 'Village') {
    fillRect(0, 0, cols, rows, 0);
    // Border walls
    for (let x = 0; x < cols; x++) {
      grid[0][x] = 19;
      grid[rows - 1][x] = 19;
    }
    for (let y = 0; y < rows; y++) {
      grid[y][0] = 19;
      grid[y][cols - 1] = 19;
    }
    // Organic rounded central cobblestone & flagstone plaza
    fillRect(14, 0, 3, rows, 3);
    fillRect(0, 10, cols, 3, 2);
    fillRect(6, 10, 18, 3, 3);
    // Rounded central town square (cobble outer border + inset 5x3 flagstone centerpiece)
    fillRect(11, 8, 9, 7, 3);
    fillRect(13, 10, 5, 3, 4);
    grid[8][11] = 0;
    grid[8][19] = 0;
    grid[14][11] = 0;
    grid[14][19] = 0;
    grid[9][11] = 0;
    grid[9][19] = 0;
    grid[13][11] = 0;
    grid[13][19] = 0;
    // Rounded cobble aprons in front of Blacksmith & Merchant
    fillRect(7, 12, 2, 2, 3);
    fillRect(21, 12, 2, 2, 3);

    const isGrass = (t) => t === 0 || t === 1;
    applyAutoRound(3, isGrass, 112, new Set([4, 2]));
    applyAutoRound(2, isGrass, 128, new Set([3]));
  } else if (location === 'Forest') {
    fillRect(0, 0, cols, rows, 16);
    for (let x = 0; x < cols; x++) {
      grid[0][x] = 19;
      grid[rows - 1][x] = 19;
    }
    for (let y = 0; y < rows; y++) {
      grid[y][0] = 19;
      grid[y][cols - 1] = 19;
    }
    // Rounded moss patches
    fillRect(4, 4, 8, 6, 17);
    grid[4][4] = 16; grid[4][11] = 16; grid[9][4] = 16; grid[9][11] = 16;
    fillRect(18, 12, 8, 6, 17);
    grid[12][18] = 16; grid[12][25] = 16; grid[17][18] = 16; grid[17][25] = 16;
    // Forest shrine clearing
    fillRect(7, 3, 5, 4, 21);
    // Paths: East to Village, South to Cave
    fillRect(14, 10, 16, 3, 18);
    fillRect(14, 10, 3, 12, 18);
    fillRect(8, 7, 6, 4, 18);

    applyAutoRound(18, (t) => t === 16, 140, new Set([17, 21]));
    applyAutoRound(17, (t) => t === 16, 152, new Set([18, 21]));
  } else if (location === 'River') {
    fillRect(0, 0, cols, rows, 0);
    for (let x = 0; x < cols; x++) {
      grid[0][x] = 19;
      grid[rows - 1][x] = 19;
    }
    for (let y = 0; y < rows; y++) {
      grid[y][0] = 19;
      grid[y][cols - 1] = 19;
    }
    // Flowing river across row 10-12
    fillRect(1, 10, cols - 2, 3, 32);
    for (let x = 2; x < cols - 2; x += 2) {
      grid[11][x] = 33;
    }
    // Elevated seamless dirt embankments (with open water mouth beneath waterfall at cols 5..7)
    fillRect(1, 9, cols - 2, 1, 34);
    fillRect(5, 9, 3, 1, 32);
    fillRect(1, 13, cols - 2, 1, 36);
    // Wooden bridge crossing at cols 14..16
    fillRect(14, 10, 3, 3, 35);
    // North/South dirt road
    fillRect(14, 0, 3, 10, 2);
    fillRect(14, 13, 3, 9, 2);

    applyAutoRound(2, (t) => t === 0 || t === 1, 128, new Set([34, 35, 36]));
  } else if (location === 'Mountains') {
    fillRect(0, 0, cols, rows, 48);
    for (let x = 0; x < cols; x++) {
      grid[0][x] = 50;
      grid[rows - 1][x] = 50;
    }
    for (let y = 0; y < rows; y++) {
      grid[y][0] = 50;
      grid[y][cols - 1] = 50;
    }
    // Rounded snowdrifts & frozen ice pond
    fillRect(3, 3, 6, 4, 51);
    grid[3][3] = 48; grid[3][8] = 48; grid[6][3] = 48; grid[6][8] = 48;
    fillRect(21, 14, 6, 5, 51);
    grid[14][21] = 48; grid[14][26] = 48; grid[18][21] = 48; grid[18][26] = 48;
    fillRect(18, 4, 5, 3, 52);
    // Mountain stone path
    fillRect(14, 3, 3, 19, 49);
    fillRect(9, 7, 13, 3, 49);
    fillRect(7, 13, 14, 2, 49);

    applyAutoRound(49, (t) => t === 48, 164, new Set([51, 52]));
    applyAutoRound(51, (t) => t === 48, 176, new Set([49]));
    applyAutoRound(52, (t) => t === 48, 188, new Set([49]));
  } else if (location === 'Cave') {
    fillRect(0, 0, cols, rows, 64);
    for (let x = 0; x < cols; x++) {
      grid[0][x] = 66;
      grid[rows - 1][x] = 66;
    }
    for (let y = 0; y < rows; y++) {
      grid[y][0] = 66;
      grid[y][cols - 1] = 66;
    }
    // Rounded crystal pools
    fillRect(4, 4, 6, 5, 67);
    grid[4][4] = 64; grid[4][9] = 64; grid[8][4] = 64; grid[8][9] = 64;
    fillRect(20, 4, 6, 5, 67);
    grid[4][20] = 64; grid[4][25] = 64; grid[8][20] = 64; grid[8][25] = 64;
    fillRect(6, 13, 6, 5, 67);
    grid[13][6] = 64; grid[13][11] = 64; grid[17][6] = 64; grid[17][11] = 64;
    fillRect(14, 0, 3, 15, 65);
    fillRect(8, 10, 15, 3, 65);
    // Inner cavern pillar walls
    fillRect(12, 14, 2, 2, 66);
    fillRect(17, 14, 2, 2, 66);

    applyAutoRound(65, (t) => t === 64, 212, new Set([67]));
    applyAutoRound(67, (t) => t === 64, 224, new Set([65]));
  } else if (location === 'Castle' && !inInterior) {
    // Lush grassland courtyard outside Eldoria Castle keep
    fillRect(0, 0, cols, rows, 0);
    for (let x = 0; x < cols; x++) {
      grid[0][x] = 19;
      grid[rows - 1][x] = 19;
    }
    for (let y = 0; y < rows; y++) {
      grid[y][0] = 19;
      grid[y][cols - 1] = 19;
    }
    // Royal road from Village gate (West) -> cobblestone courtyard plaza & gatehouse forecourt
    fillRect(0, 10, 13, 3, 2);
    fillRect(11, 10, 11, 3, 3);
    fillRect(15, 9, 7, 5, 3);
    // Clean courtyard centerpiece right before the castle doors
    fillRect(17, 10, 3, 3, 4);

    const isGrass = (t) => t === 0 || t === 1;
    applyAutoRound(3, isGrass, 112, new Set([2, 4]));
    applyAutoRound(2, isGrass, 128, new Set([3]));
  } else if (location === 'Castle') {
    fillRect(0, 0, cols, rows, 80);
    for (let x = 0; x < cols; x++) {
      grid[0][x] = 83;
      grid[rows - 1][x] = 83;
    }
    for (let y = 0; y < rows; y++) {
      grid[y][0] = 83;
      grid[y][cols - 1] = 83;
    }
    // Grand royal carpet hall
    fillRect(0, 10, cols - 3, 3, 82);
    fillRect(14, 5, 3, 12, 81);
  } else if (location === 'Dungeon') {
    fillRect(0, 0, cols, rows, 96);
    for (let x = 0; x < cols; x++) {
      grid[0][x] = 99;
      grid[rows - 1][x] = 99;
    }
    for (let y = 0; y < rows; y++) {
      grid[y][0] = 99;
      grid[y][cols - 1] = 99;
    }
    // Grates & cracked floors
    fillRect(4, 4, 4, 4, 98);
    fillRect(22, 4, 4, 4, 98);
    fillRect(8, 7, 3, 3, 97);
    fillRect(19, 7, 3, 3, 97);
    // Sanctum runic floor for Altar & Fallen King
    fillRect(12, 9, 6, 4, 100);
    fillRect(11, 15, 8, 5, 100);
    // Dividing walls creating sanctum archway
    fillRect(2, 14, 9, 1, 99);
    fillRect(19, 14, 9, 1, 99);
  }

  // Carve exit openings clearly
  const isCourtyard = location === 'Castle' && !inInterior;
  const meta = isCourtyard ? CASTLE_COURTYARD_META : AREA_META[location];
  for (const ex of meta.exits) {
    if (ex.direction === 'North') {
      grid[0][ex.tx - 1] = grid[2][ex.tx];
      grid[0][ex.tx] = grid[2][ex.tx];
      grid[0][ex.tx + 1] = grid[2][ex.tx];
      grid[1][ex.tx] = grid[2][ex.tx];
    } else if (ex.direction === 'South') {
      grid[rows - 1][ex.tx - 1] = grid[rows - 3][ex.tx];
      grid[rows - 1][ex.tx] = grid[rows - 3][ex.tx];
      grid[rows - 1][ex.tx + 1] = grid[rows - 3][ex.tx];
      grid[rows - 2][ex.tx] = grid[rows - 3][ex.tx];
    } else if (ex.direction === 'West') {
      grid[ex.ty - 1][0] = grid[ex.ty][2];
      grid[ex.ty][0] = grid[ex.ty][2];
      grid[ex.ty + 1][0] = grid[ex.ty][2];
      grid[ex.ty][1] = grid[ex.ty][2];
    } else if (ex.direction === 'East') {
      grid[ex.ty - 1][cols - 1] = grid[ex.ty][cols - 3];
      grid[ex.ty][cols - 1] = grid[ex.ty][cols - 3];
      grid[ex.ty + 1][cols - 1] = grid[ex.ty][cols - 3];
      grid[ex.ty][cols - 2] = grid[ex.ty][cols - 3];
    }
  }

  // Scatter flower grass randomly on open plain grass tiles away from buildings, props, roads & entities
  const occupied = new Set();
  const markFootprint = (tx, ty, rx, ryTop, ryBot = ryTop) => {
    for (let dy = -ryTop; dy <= ryBot; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        occupied.add(`${tx + dx},${ty + dy}`);
      }
    }
  };
  for (const prop of meta.props || []) {
    if (prop.isCastleKeep) markFootprint(prop.tx, prop.ty, 4, 3, 3);
    else if (prop.sprite.startsWith('building_')) markFootprint(prop.tx, prop.ty, 2, 2, 2);
    else if (prop.sprite.startsWith('tree_')) markFootprint(prop.tx, prop.ty, 1, 2, 1);
    else markFootprint(prop.tx, prop.ty, 1, 1, 1);
  }
  if (!isCourtyard) {
    for (const list of [INVESTIGATION_OBJECTS[location], PUZZLES[location], NPCS[location], meta.enemySpawns, meta.exits]) {
      for (const item of list || []) {
        markFootprint(item.tx, item.ty, 1, 1, 1);
      }
    }
  } else {
    markFootprint(meta.door.tx, meta.door.ty, 2, 1, 2);
    for (const item of meta.exits || []) markFootprint(item.tx, item.ty, 1, 1, 1);
  }
  let locSeed = 0x811c9dc5;
  for (let i = 0; i < location.length; i++) {
    locSeed = Math.imul(locSeed ^ location.charCodeAt(i), 0x01000193);
  }
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] !== 0 || occupied.has(`${x},${y}`)) continue;
      let h = (locSeed ^ Math.imul(x + 11, 374761393) ^ Math.imul(y + 23, 668265263)) >>> 0;
      h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
      h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
      const roll = ((h ^ (h >>> 16)) >>> 0) / 4294967296;
      if (roll < 0.2) {
        grid[y][x] = 1;
      }
    }
  }

  return grid;
}
