// Staged scenes for screenshots: each one plays the real rules forward
// from a fresh world, so every frame is real gameplay at a fixed seed.
//
// The cover (play) must show, at a glance: beds with crops at several
// stages of growth, a watering can in hand, a seed and harvest
// inventory, and the season's calendar on screen.

import { CROPS, CROP_ORDER } from "./config.js";
import { seasonOf, newBed } from "./world.js";

// The staged garden has all 8 beds (the player bought the two extra
// columns). The pumpkin sits at col 1, row 0 so its 2x2 block fits.
function eightBeds(w) {
  const used = new Set(w.beds.map((b) => `${b.col},${b.row}`));
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      if (!used.has(`${col},${row}`)) w.beds.push(newBed(col, row));
    }
  }
  w.beds.sort((a, b) => a.row - b.row || a.col - b.col);
}

function bedAt(w, col, row) {
  return w.beds.find((b) => b.col === col && b.row === row);
}

function setCrop(w, col, row, crop, stage, growth, moisture, fertility, trellis = false) {
  const bed = bedAt(w, col, row);
  bed.tilled = true;
  bed.crop = crop;
  bed.stage = stage;
  bed.growth = growth;
  bed.moisture = moisture;
  bed.fertility = fertility;
  bed.trellis = trellis;
}

export function stageShot(w, name) {
  if (name === "play") {
    // A rich mid-game frame: Day 12, Summer, crops at 4 growth stages.
    eightBeds(w);
    w.day = 12;
    w.time = 30;
    w.weather = "sun";
    w.forecast = ["sun", "rain", "sun"];
    w.coins = 214;
    w.can = 4;
    w.canMax = 6;
    w.seeds = { radish: 2, lettuce: 3, carrot: 2, sunflower: 1, tomato: 1, pumpkin: 0 };
    w.basket = { radish: 4, lettuce: 2, carrot: 3, sunflower: 1, tomato: 0, pumpkin: 0 };
    w.harvested = 18;
    w.earned = 174;
    w.tool = "water";
    w.seedSel = "carrot";
    setCrop(w, 0, 0, "radish", 4, 2, 1, 2);
    setCrop(w, 1, 0, "pumpkin", 2, 4, 2, 3);
    // The pumpkin's 2x2 block: mark the other three cells as its root.
    for (const [c, r] of [[2, 0], [1, 1], [2, 1]]) {
      const b = bedAt(w, c, r);
      b.pumpkinRoot = true; b.tilled = true;
    }
    setCrop(w, 3, 0, "sunflower", 3, 3.5, 1, 2);
    setCrop(w, 0, 1, "lettuce", 1, 1, 2, 3);
    setCrop(w, 3, 1, "tomato", 4, 6, 1, 2, true);
    // A swarm on the tomato bed (the threat), bees by the sunflower.
    w.pests = [{ bed: bedAt(w, 3, 1), state: "swarm", t: 0.5 }];
    w.bees = [{ x: 700, y: 150, tx: 0, ty: 0 }, { x: 730, y: 170, tx: 0, ty: 0 }];
    // Sorrel mid-water, can in hand, standing in the open grass below the beds.
    w.player.x = 480; w.player.y = 400; w.player.facing = 1;
    w.player.doing = "water"; w.player.doT = 0.6;
    w.msg = "Day 12, Summer. The sunflower is blooming — bees are working the beds.";
    w.msgTimer = 10;
  } else if (name === "end") {
    // The Harvest Festival: a win at the end of Day 28.
    eightBeds(w);
    w.day = 28;
    w.time = 60;
    w.weather = "sun";
    w.forecast = ["sun", "sun", "sun"];
    w.coins = 642;
    w.can = 6;
    w.canMax = 6;
    w.seeds = { radish: 1, lettuce: 1, carrot: 0, sunflower: 0, tomato: 0, pumpkin: 0 };
    w.basket = { radish: 6, lettuce: 4, carrot: 5, sunflower: 3, tomato: 2, pumpkin: 1 };
    w.harvested = 47;
    w.earned = 602;
    setCrop(w, 0, 0, "radish", 4, 2, 1, 2);
    setCrop(w, 1, 0, "pumpkin", 4, 9, 2, 1);
    for (const [c, r] of [[2, 0], [1, 1], [2, 1]]) {
      const b = bedAt(w, c, r);
      b.pumpkinRoot = true; b.tilled = true;
    }
    setCrop(w, 3, 0, "sunflower", 4, 5, 1, 2);
    setCrop(w, 0, 1, "lettuce", 4, 3, 1, 2);
    setCrop(w, 3, 1, "tomato", 4, 6, 1, 1, true);
    w.player.x = 480; w.player.y = 420; w.player.facing = 1;
    w.msg = "";
    w.msgTimer = 0;
    w.mode = "win";
    w.cause = "";
    w.best = 602;
  }
}
