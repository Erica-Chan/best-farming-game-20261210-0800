// Emberfield Farm — tuning, crop table, prices and layout constants.
// One focused job: every number the rest of the game reads lives here.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const HUD_H = 64;
export const BAR_H = 60;
export const TILE = 62;

// The season the player must win: earn GOLD_TARGET gold by the end of DAY_COUNT.
export const DAY_COUNT = 10;
export const GOLD_TARGET = 600;
export const START_GOLD = 50;

// Field A is open from the start; field B is bought in the shop.
export const FIELD_A = { x: 48, y: 132, cols: 8, rows: 4 };
export const FIELD_B = { x: 600, y: 132, cols: 4, rows: 4 };
export const FIELD_B_PRICE = 120;

// Buildings (canvas pixels). The well refills the can, the coop holds
// chickens, the stall opens the market, the farmhouse is home.
export const WELL = { x: 884, y: 208, r: 36 };
export const HOUSE = { x: 952, y: 104, w: 280, h: 196 };
export const COOP = { x: 952, y: 330, w: 280, h: 132 };
export const STALL = { x: 952, y: 492, w: 280, h: 140 };

// Crops trade time against money: fast and cheap on the left, slow and
// valuable on the right. days = watered mornings needed to ripen.
export const CROPS = {
  turnip:    { name: 'Turnip',    days: 2, seedPrice: 3,  basePrice: 8,  leaf: '#5da24a', fruit: '#f2ead8', fruitAlt: '#b678c2' },
  carrot:    { name: 'Carrot',    days: 3, seedPrice: 6,  basePrice: 16, leaf: '#4c8f3e', fruit: '#e8802e', fruitAlt: '#f2a541' },
  pumpkin:   { name: 'Pumpkin',   days: 4, seedPrice: 12, basePrice: 32, leaf: '#3f7d33', fruit: '#e07820', fruitAlt: '#f29a2e' },
  starberry: { name: 'Starberry', days: 5, seedPrice: 20, basePrice: 55, leaf: '#6a9e4f', fruit: '#e85d8a', fruitAlt: '#ffd94d' },
};
export const CROP_ORDER = ['turnip', 'carrot', 'pumpkin', 'starberry'];

export const EGG_BASE_PRICE = 5;
export const CHICKEN_PRICE = 40;
export const CHICKEN_MAX = 6;
export const FEED_PER_DAY = 1; // gold per chicken, paid each morning from the till

export const UPGRADES = {
  bigCan:    { name: 'Big Watering Can', desc: '20 water, splashes 3 tiles at once', price: 60 },
  sprinkler: { name: 'Sprinkler',        desc: 'Waters Field A top row each morning', price: 80 },
  boots:     { name: 'Swift Boots',      desc: 'Walk much faster around the farm', price: 45 },
};

export const TOOLS = {
  hoe:     { key: '1', name: 'Hoe',     hint: 'Till soil' },
  seeds:   { key: '2', name: 'Seeds',   hint: 'Plant' },
  can:     { key: '3', name: 'Can',     hint: 'Water' },
  harvest: { key: '4', name: 'Harvest', hint: 'Gather ripe crops' },
};
export const TOOL_ORDER = ['hoe', 'seeds', 'can', 'harvest'];

// Warm golden-hour palette for the whole farm.
export const PALETTE = {
  skyTop: '#ffd98a',
  skyBottom: '#ff9e6b',
  hillFar: '#c9a25e',
  hillNear: '#a9853f',
  grass: '#8fb84f',
  grassDark: '#7ba63f',
  soil: '#8a5a33',
  soilDark: '#6e4525',
  soilWet: '#5d3a20',
  fence: '#a0713f',
  houseWall: '#c65b4e',
  houseRoof: '#8e3b32',
  wood: '#7a5230',
  cream: '#fff3d6',
  gold: '#f5b81e',
  ink: '#3a2a1a',
};
