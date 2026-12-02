// World: beds, crops, seasons, weather, pests, and the market.
//
// Sorrel restores her grandmother's walled garden in Mossbell. One
// growing year: 28 days, 4 seasons of 7 days. Earn 600 coins by the
// Harvest Festival at the end of Day 28.
//
// A bed has soil moisture (dry / moist / wet) and fertility (3 pips).
// A crop grows only on days its bed is moist at dawn. Each harvest
// costs the bed 1 fertility pip; at 0 the bed is spent until composted.
// The watering can holds 6 pours (10 with the big can); refill at the
// well. Rain waters every bed free; storms flatten tall crops unless
// they are trellised or staked.
//
// Pests have three states — lurk, swarm, spread — the threat the
// player must answer: hand-pick them, plant marigolds, or let the
// ladybirds that sunflowers attract do the work.

import { CFG, CROPS, CROP_ORDER, SEASONS, WEATHER, sellPrice, SHOP } from "./config.js";
import { rand, randi, pick, clamp, dist } from "./random.js";
import { sfx } from "./audio.js";

export function seasonOf(day) {
  return Math.min(3, Math.floor((day - 1) / CFG.DAYS_PER_SEASON));
}

export function weatherFor(day, rng) {
  // Deterministic-ish forecast: rain and storm cluster, sun is common.
  const r = rng();
  if (r < 0.45) return "sun";
  if (r < 0.70) return "cloud";
  if (r < 0.88) return "rain";
  return "storm";
}

export function newWorld(seed = 1) {
  const w = {
    mode: "title", // title | playing | paused | summary | over | win
    day: 1,
    time: 0, // seconds into the current day
    weather: "sun",
    forecast: [], // next 3 days' weather
    coins: 40,
    can: CFG.CAN_POURS,
    canMax: CFG.CAN_POURS,
    hasBigCan: false,
    hasCompostBin: false,
    hasScarecrow: false,
    trellisWood: 0,
    compost: 0,
    compostBrewing: 0, // days left to brew
    marigold: 0,
    seeds: { radish: 3, lettuce: 2, carrot: 1, sunflower: 1, tomato: 0, pumpkin: 0 },
    basket: { radish: 0, lettuce: 0, carrot: 0, sunflower: 0, tomato: 0, pumpkin: 0 },
    tool: "water", // till | plant | water | harvest | pick
    seedSel: "radish",
    beds: [],
    pests: [], // {bed, state, t}
    bees: [], // {x, y, tx, ty}
    particles: [],
    player: { x: 480, y: 470, facing: 1, doing: null, doT: 0 },
    msg: "",
    msgTimer: 0,
    cause: "",
    best: 0,
    harvested: 0,
    earned: 0,
    summary: null, // {grew, sold, wilted}
    rngState: seed,
  };
  // 6 starting beds in two rows of three (the grid is 4 wide; the 4th
  // column is bought later). A pumpkin takes a whole 2x2 cell: it is
  // planted on a bed and marks its neighbours.
  const layout = [
    { col: 0, row: 0 }, { col: 1, row: 0 }, { col: 2, row: 0 },
    { col: 0, row: 1 }, { col: 1, row: 1 }, { col: 2, row: 1 },
  ];
  for (const { col, row } of layout) {
    w.beds.push(newBed(col, row));
  }
  rollForecast(w);
  return w;
}

export function newBed(col, row) {
  return {
    col, row,
    x: CFG.BED_X0 + col * CFG.BED_DX,
    y: CFG.BED_Y0 + row * CFG.BED_DY,
    tilled: false,
    crop: null, // crop id
    stage: 0, // 0 sprout, 1 leaves, 2 buds, 3 fruiting, 4 ripe
    growth: 0, // days of growth banked
    moisture: 0, // 0 dry, 1 moist, 2 wet
    fertility: 3,
    trellis: false,
    marigold: false,
    wilted: false,
    pumpkinRoot: false, // this cell is part of a pumpkin's 2x2
  };
}

export function rollForecast(w) {
  // A seeded forecast so the calendar strip is stable within a run.
  let s = w.rngState * 2654435761 >>> 0;
  const rng = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  w.rngState = s;
  w.forecast = [weatherFor(w.day + 1, rng), weatherFor(w.day + 2, rng), weatherFor(w.day + 3, rng)];
  w.weather = weatherFor(w.day, rng);
}

export function showMsg(w, t) { w.msg = t; w.msgTimer = 3.5; }

export function bedAt(w, x, y) {
  for (const b of w.beds) {
    if (x >= b.x && x < b.x + CFG.BED_W && y >= b.y && y < b.y + CFG.BED_H) return b;
  }
  return null;
}

function burst(w, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    w.particles.push({ x, y, vx: rand(-1.2, 1.2), vy: rand(-1.6, -0.4), life: rand(18, 34), color, r: rand(2, 4) });
  }
}

// ---- tools ---------------------------------------------------------------

export function useTool(w, bed) {
  if (!bed || bed.pumpkinRoot) return;
  const tool = w.tool;
  if (tool === "till") {
    if (bed.crop) { showMsg(w, "That bed is planted — harvest it first."); return; }
    if (bed.tilled) { showMsg(w, "Already tilled."); return; }
    bed.tilled = true;
    sfx.dig(); burst(w, bed.x + 59, bed.y + 43, "#a16207", 6);
    showMsg(w, "Bed tilled. Plant a seed (1-6, then click).");
  } else if (tool === "plant") {
    plantSeed(w, bed, w.seedSel);
  } else if (tool === "water") {
    if (!bed.tilled) { showMsg(w, "Till the bed first (Q cycles tools)."); return; }
    if (w.can <= 0) { showMsg(w, "The can is empty! Refill at the well (bottom right)."); return; }
    if (bed.moisture >= 2) { showMsg(w, "That bed is already wet."); return; }
    w.can -= 1;
    bed.moisture = 2;
    sfx.water(); burst(w, bed.x + 59, bed.y + 30, "#38bdf8", 8);
    showMsg(w, "Watered. Moisture carries to dawn.");
  } else if (tool === "harvest") {
    if (!bed.crop) { showMsg(w, "Nothing growing here."); return; }
    if (bed.stage < 4) { showMsg(w, `${CROPS[bed.crop].name} is not ripe yet (stage ${bed.stage + 1}/5).`); return; }
    harvestBed(w, bed);
  } else if (tool === "pick") {
    const pest = w.pests.find((p) => p.bed === bed);
    if (!pest) { showMsg(w, "No pests on this bed."); return; }
    w.pests = w.pests.filter((p) => p !== pest);
    sfx.pick(); burst(w, bed.x + 59, bed.y + 43, "#a855f7", 6);
    showMsg(w, "Pest picked off by hand.");
  }
}

export function plantSeed(w, bed, cropId) {
  const c = CROPS[cropId];
  if (!bed.tilled) { showMsg(w, "Till the bed first."); return; }
  if (bed.crop) { showMsg(w, "That bed is already planted."); return; }
  if ((w.seeds[cropId] || 0) <= 0) { showMsg(w, `No ${c.name} seeds — buy some at the market stall.`); return; }
  if (bed.fertility <= 0) { showMsg(w, "This bed is spent — compost it first (compost bin)."); return; }
  if (c.big) {
    // Pumpkin needs a 2x2 cell: the bed below-right must exist and be free.
    const right = w.beds.find((b) => b.col === bed.col + 1 && b.row === bed.row);
    const below = w.beds.find((b) => b.col === bed.col && b.row === bed.row + 1);
    const diag = w.beds.find((b) => b.col === bed.col + 1 && b.row === bed.row + 1);
    if (!right || !below || !diag || right.crop || below.crop || diag.crop || right.tilled || below.tilled || diag.tilled) {
      showMsg(w, "Pumpkin needs a free 2x2 space (top-left bed of four).");
      return;
    }
    for (const b of [right, below, diag]) { b.pumpkinRoot = true; b.tilled = true; }
  }
  if (c.trellis && !bed.trellis) {
    if (w.trellisWood <= 0) { showMsg(w, "Tomato needs a trellis — buy trellis wood at the stall (12 coins)."); return; }
    w.trellisWood -= 1;
    bed.trellis = true;
  }
  w.seeds[cropId] -= 1;
  bed.crop = cropId;
  bed.stage = 0;
  bed.growth = 0;
  bed.wilted = false;
  sfx.plant(); burst(w, bed.x + 59, bed.y + 43, c.leaf, 6);
  showMsg(w, `${c.name} planted. ${c.days} days to ripen${c.season === seasonOf(w.day) ? " — in season, full speed" : " — out of season, half speed"}.`);
}

function harvestBed(w, bed) {
  const c = CROPS[bed.crop];
  let n = c.yield;
  // Bees: a blooming sunflower gives +1 yield to neighbouring beds.
  const nearSun = w.beds.some((b) => b.crop === "sunflower" && b.stage >= 2 && Math.abs(b.col - bed.col) + Math.abs(b.row - bed.row) === 1);
  if (nearSun) n += 1;
  // Marigold on this bed keeps pests away but does not add yield.
  w.basket[bed.crop] += n;
  w.harvested += n;
  bed.fertility -= 1;
  const wasPumpkin = c.big;
  const cropId = bed.crop;
  bed.crop = null;
  bed.stage = 0;
  bed.growth = 0;
  bed.tilled = bed.fertility > 0;
  if (wasPumpkin) {
    for (const b of w.beds) {
      if (b.pumpkinRoot && Math.abs(b.col - bed.col) <= 1 && Math.abs(b.row - bed.row) <= 1) { b.pumpkinRoot = false; b.tilled = false; }
    }
  }
  sfx.harvest(); burst(w, bed.x + 59, bed.y + 43, c.color, 10);
  showMsg(w, `Harvested ${n} ${c.name}${n > 1 ? "s" : ""}! Sell at the market stall.`);
}

// ---- market --------------------------------------------------------------

export function sellAll(w) {
  let total = 0, count = 0;
  for (const id of CROP_ORDER) {
    const n = w.basket[id] || 0;
    if (n > 0) {
      total += n * sellPrice(id, seasonOf(w.day));
      count += n;
      w.basket[id] = 0;
    }
  }
  if (count === 0) { showMsg(w, "Basket is empty — harvest something first."); return; }
  w.coins += total;
  w.earned += total;
  sfx.coin();
  showMsg(w, `Sold ${count} crops for ${total} coins! (${w.coins} total)`);
}

export function buySeed(w, cropId) {
  const c = CROPS[cropId];
  if (w.coins < c.seed) { showMsg(w, `Need ${c.seed} coins for ${c.name} seeds.`); return; }
  w.coins -= c.seed;
  w.seeds[cropId] = (w.seeds[cropId] || 0) + 1;
  sfx.coin();
  showMsg(w, `Bought 1 ${c.name} seed.`);
}

export function buyShop(w, key) {
  const item = SHOP[key];
  if (!item) return;
  if (w.coins < item.cost) { showMsg(w, `Need ${item.cost} coins for ${item.name}.`); return; }
  if (key === "bed" && w.beds.length >= CFG.BEDS_MAX) { showMsg(w, "The garden is full — 8 beds is the most."); return; }
  if (key === "canBig" && w.hasBigCan) { showMsg(w, "You already have the big can."); return; }
  if (key === "compostBin" && w.hasCompostBin) { showMsg(w, "You already have a compost bin."); return; }
  if (key === "scarecrow" && w.hasScarecrow) { showMsg(w, "You already have a scarecrow."); return; }
  w.coins -= item.cost;
  if (key === "canBig") { w.hasBigCan = true; w.canMax = CFG.CAN_BIG_POURS; w.can = CFG.CAN_BIG_POURS; }
  else if (key === "compostBin") w.hasCompostBin = true;
  else if (key === "scarecrow") w.hasScarecrow = true;
  else if (key === "bed") {
    // Add the next free grid cell (column 3 first, then row 2).
    const used = new Set(w.beds.map((b) => `${b.col},${b.row}`));
    for (let row = 0; row < CFG.BED_ROWS; row++) {
      for (let col = 0; col < CFG.BED_COLS; col++) {
        if (!used.has(`${col},${row}`)) { w.beds.push(newBed(col, row)); showMsg(w, "A new bed is dug!"); sfx.dig(); return; }
      }
    }
  }
  else if (key === "trellis") w.trellisWood += 1;
  else if (key === "marigold") w.marigold += 1;
  sfx.coin();
  if (key !== "bed") showMsg(w, `Bought: ${item.name}.`);
}

export function compostBed(w, bed) {
  if (!w.hasCompostBin) { showMsg(w, "You need a compost bin (45 coins at the stall)."); return; }
  if (w.compost <= 0) { showMsg(w, "No compost ready — weeds and spoiled crops brew into it."); return; }
  if (bed.fertility >= 3) { showMsg(w, "That bed is already fertile."); return; }
  w.compost -= 1;
  bed.fertility = 3;
  bed.tilled = true;
  sfx.plant();
  showMsg(w, "Composted! The bed is fertile again.");
}

// ---- pests ----------------------------------------------------------------

function spawnPest(w) {
  // Pests arrive from day 3 onward; a scarecrow halves the chance and
  // marigolds ward the bed they sit on.
  if (w.day < 3) return;
  const chance = w.hasScarecrow ? 0.10 : 0.20;
  if (Math.random() > chance) return;
  const candidates = w.beds.filter((b) => b.crop && !b.marigold && !w.pests.some((p) => p.bed === b));
  if (candidates.length === 0) return;
  const bed = pick(candidates);
  w.pests.push({ bed, state: "lurk", t: 0 });
  sfx.pest();
  showMsg(w, "Something is lurking under the leaves…");
}

function updatePests(w, dt) {
  for (const p of w.pests) {
    p.t += dt;
    const bed = p.bed;
    if (!bed.crop) { p.state = "gone"; continue; }
    if (p.state === "lurk" && p.t >= CFG.PEST_LURK_DAYS) { p.state = "swarm"; p.t = 0; showMsg(w, "Aphids are swarming a bed — pick them off (tool 5)!"); }
    else if (p.state === "swarm") {
      // A swarm eats one growth stage per day while it feeds.
      if (p.t >= 1) {
        p.t = 0;
        bed.stage = Math.max(0, bed.stage - 1);
        bed.growth = Math.max(0, bed.growth - 1);
        showMsg(w, "Pests are eating a crop!");
      }
      if (p.t >= CFG.PEST_SPREAD_DAYS && Math.random() < 0.5) {
        const nb = w.beds.find((b) => b.crop && Math.abs(b.col - bed.col) + Math.abs(b.row - bed.row) === 1 && !w.pests.some((q) => q.bed === b));
        if (nb) { w.pests.push({ bed: nb, state: "lurk", t: 0 }); showMsg(w, "The pests are spreading to the next bed!"); }
        p.state = "spread";
      }
    }
  }
  w.pests = w.pests.filter((p) => p.state !== "gone");
  // Ladybirds arrive when a sunflower blooms and clear lurking pests.
  const blooming = w.beds.some((b) => b.crop === "sunflower" && b.stage >= 2);
  if (blooming && w.pests.length > 0 && Math.random() < 0.01) {
    const p = w.pests.find((q) => q.state === "lurk");
    if (p) { w.pests = w.pests.filter((q) => q !== p); showMsg(w, "Ladybirds ate the lurking pests!"); }
  }
}

// ---- day cycle ------------------------------------------------------------

export function endDay(w) {
  const summary = { grew: 0, sold: 0, wilted: 0 };
  // Dawn growth: each planted bed grows if it was moist at dawn.
  for (const bed of w.beds) {
    if (!bed.crop || bed.pumpkinRoot) continue;
    const c = CROPS[bed.crop];
    const inSeason = c.season === seasonOf(w.day);
    if (bed.moisture >= 1) {
      bed.growth += inSeason ? 1 : 0.5;
      summary.grew += 1;
    } else {
      // A dry day: the crop stalls, and a ripe crop left dry wilts.
      if (bed.stage >= 4) {
        bed.wilted = true;
        summary.wilted += 1;
        sfx.wilt();
      }
    }
    // Stage from growth: 5 stages spread across the crop's days.
    bed.stage = Math.min(4, Math.floor((bed.growth / c.days) * 5));
    // Moisture drains one level overnight.
    bed.moisture = Math.max(0, bed.moisture - 1);
    // A wilted crop is lost at dawn; it becomes compost material.
    if (bed.wilted) {
      const cropId = bed.crop;
      bed.crop = null; bed.stage = 0; bed.growth = 0; bed.wilted = false; bed.tilled = bed.fertility > 0;
      if (w.hasCompostBin && w.compostBrewing <= 0) { w.compostBrewing = CFG.COMPOST_DAYS; }
    }
  }
  // Compost finishes brewing.
  if (w.compostBrewing > 0) {
    w.compostBrewing -= 1;
    if (w.compostBrewing === 0) { w.compost += 1; showMsg(w, "Compost is ready!"); }
  }
  // Weather of the new day.
  w.day += 1;
  if (w.day > CFG.DAYS_TOTAL) { endGame(w, w.coins >= CFG.GOAL_COINS); return; }
  rollForecast(w);
  if (w.weather === "rain") {
    for (const bed of w.beds) bed.moisture = 2;
    sfx.rain();
    showMsg(w, `Day ${w.day} — rain! Every bed is watered free.`);
  } else if (w.weather === "storm") {
    // Storms flatten tall untrellised crops.
    for (const bed of w.beds) {
      if (bed.crop && (bed.crop === "tomato" || bed.crop === "pumpkin") && !bed.trellis) {
        bed.stage = Math.max(0, bed.stage - 1);
        bed.growth = Math.max(0, bed.growth - 1);
      }
    }
    showMsg(w, `Day ${w.day} — a storm! Tall crops took a beating.`);
  } else {
    showMsg(w, `Day ${w.day} of 28 — ${SEASONS[seasonOf(w.day)].name}.`);
  }
  w.time = 0;
  w.can = w.canMax;
  spawnPest(w);
  // Bees drift in when sunflowers bloom.
  if (w.beds.some((b) => b.crop === "sunflower" && b.stage >= 2)) {
    w.bees = [{ x: rand(100, 860), y: rand(80, 200), tx: 0, ty: 0 }];
  }
  w.summary = summary;
  w.mode = "summary";
}

export function updateWorld(w, dt, input) {
  if (w.mode !== "playing") return;
  w.time += dt;
  if (w.msgTimer > 0) w.msgTimer -= dt;
  const p = w.player;
  const mv = input.moveVector();
  const speed = 2.8;
  const step = dt * 60;
  p.x = clamp(p.x + mv.dx * speed * step, 24, 936);
  p.y = clamp(p.y + mv.dy * speed * step, 100, 516);
  if (mv.dx) p.facing = mv.dx > 0 ? 1 : -1;

  // Click: use the selected tool on a bed, refill at the well, or use
  // the market stall.
  if (input.mouse.clicked) {
    input.mouse.clicked = false;
    const mx = input.mouse.x, my = input.mouse.y;
    if (dist(mx, my, CFG.WELL_X, CFG.WELL_Y) < 46) {
      if (w.can < w.canMax) { w.can = w.canMax; sfx.water(); showMsg(w, "Can refilled at the well."); }
      else showMsg(w, "The can is already full.");
    } else if (dist(mx, my, CFG.STALL_X, CFG.STALL_Y) < 46) {
      sellAll(w);
    } else {
      const bed = bedAt(w, mx, my);
      if (bed) useTool(w, bed);
    }
  }
  updatePests(w, dt);
  // Bees drift between blooming sunflowers.
  for (const bee of w.bees) {
    bee.x += rand(-0.6, 0.6);
    bee.y += rand(-0.4, 0.4);
    bee.x = clamp(bee.x, 60, 900);
    bee.y = clamp(bee.y, 80, 300);
  }
  // Day ends when the timer runs out (or the player sleeps with N).
  if (w.time >= CFG.DAY_LEN) endDay(w);
  // Particles.
  for (const pt of w.particles) { pt.x += pt.vx; pt.y += pt.vy; pt.life -= 1; }
  w.particles = w.particles.filter((pt) => pt.life > 0);
}

export function endGame(w, win) {
  w.mode = win ? "win" : "over";
  w.cause = win ? "" : (w.coins < CFG.GOAL_COINS ? "short" : "bankrupt");
  w.best = Math.max(w.best, w.earned);
  if (win) sfx.win(); else sfx.lose();
}
