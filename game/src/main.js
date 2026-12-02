// Mossbell Garden: the game loop, screens, and the screenshot hook.
//
// Sorrel restores her grandmother's walled garden in Mossbell. Plant,
// water, harvest, sell, and reach 600 coins by the Harvest Festival at
// the end of Day 28. The loop is requestAnimationFrame; the world
// updates in fixed steps of dt (seconds).

import { CFG, CROP_ORDER, SEASONS } from "./config.js";
import { newWorld, updateWorld, showMsg, useTool, bedAt, endDay, endGame, sellAll, buySeed, buyShop, compostBed, seasonOf } from "./world.js";
import { drawWorld, drawHUD } from "./render.js";
import { bindInput, keys, mouse, moveVector } from "./input.js";
import { sfx, startMusic, stopMusic, toggleMute } from "./audio.js";
import { stageShot } from "./shots.js";

const cv = document.getElementById("game");
const ctx = cv.getContext("2d");
const statusEl = document.getElementById("status");
const overlay = document.getElementById("overlay");
const hintEl = document.getElementById("hint");

let w = newWorld(1);

function showTitle() {
  w.mode = "title";
  overlay.style.display = "flex";
  overlay.innerHTML = `<h1>🌻 MOSSBELL GARDEN</h1>
<p class="sub">Sorrel restores her grandmother's walled garden in the valley of Mossbell.<br>28 days, 4 seasons — earn <b>600 coins</b> by the Harvest Festival at the end of Day 28.</p>
<p><b>WASD / arrows</b> walk · <b>click</b> use tool on a bed · <b>1–6</b> pick a seed · <b>Q/E</b> cycle tool<br><b>N</b> sleep (end day) · <b>P</b> pause · <b>M</b> mute · click the <b>well</b> to refill the can, the <b>market</b> to sell</p>
<button type="button" id="start">Enter the garden</button>
<p class="small">Best harvest: ${w.best ? `${w.best} coins earned` : "no run yet"} · Enter also works</p>`;
  document.getElementById("start").addEventListener("click", startGame);
  statusEl.textContent = "Mossbell Garden title screen. Press Enter to start.";
}

function startGame() {
  w = newWorld(1);
  w.mode = "playing";
  overlay.style.display = "none";
  showMsg(w, "Day 1, Spring. Till a bed (Q to pick the till), plant a seed, water it.");
  statusEl.textContent = "Playing. WASD to walk, click to use a tool, 1-6 to pick seeds.";
  startMusic(() => seasonOf(w.day) === 2);
}

function showPause() {
  w.mode = "paused";
  overlay.style.display = "flex";
  overlay.innerHTML = `<h1>⏸ A quiet moment</h1><p>The garden waits. Press P to go on.</p><button type="button" id="resume">Back to the garden</button>`;
  document.getElementById("resume").addEventListener("click", () => { w.mode = "playing"; overlay.style.display = "none"; });
}

function showSummary() {
  const s = w.summary || { grew: 0, sold: 0, wilted: 0 };
  w.mode = "summary";
  overlay.style.display = "flex";
  overlay.innerHTML = `<h1>🌙 Day ${w.day - 1} ends</h1>
<p>What grew: <b>${s.grew}</b> beds grew · Wilted: <b>${s.wilted}</b> crops<br>Coins: <b>${w.coins}</b> / ${CFG.GOAL_COINS} · Day ${w.day} of 28 is ${SEASONS[seasonOf(w.day)].name}</p>
<button type="button" id="next">Start Day ${w.day}</button>
<p class="small">Enter or click to go on</p>`;
  document.getElementById("next").addEventListener("click", () => { w.mode = "playing"; overlay.style.display = "none"; });
  statusEl.textContent = `Day ${w.day - 1} ended. ${s.grew} beds grew, ${s.wilted} wilted.`;
}

function showEnd() {
  const win = w.mode === "win";
  overlay.style.display = "flex";
  overlay.innerHTML = win
    ? `<h1>🎉 HARVEST FESTIVAL!</h1><p>Sorrel's garden is full again — ${w.coins} coins, ${w.harvested} crops harvested.<br>The valley of Mossbell feasts, and grandmother's garden lives on.</p><p class="big">Coins ${w.coins} · Harvested ${w.harvested} · Earned ${w.earned}</p><button type="button" id="again">Garden again</button><p class="small">Enter or click to play again</p>`
    : `<h1>🥀 THE GARDEN SLEEPS</h1><p>Day 28 came and the festival baskets hold only ${w.coins} coins — short of ${CFG.GOAL_COINS}.<br>${w.cause === "bankrupt" ? "Nothing left to sell, nothing left growing." : "The garden needed a little more."}</p><p class="big">Coins ${w.coins} · Harvested ${w.harvested}</p><button type="button" id="again">Try again</button><p class="small">Enter or click to play again</p>`;
  document.getElementById("again").addEventListener("click", startGame);
  statusEl.textContent = win ? "Harvest Festival! You won." : "The garden sleeps. Game over.";
  stopMusic();
}

const TOOLS = ["till", "plant", "water", "harvest", "pick"];
function cycleTool(dir) {
  const i = TOOLS.indexOf(w.tool);
  w.tool = TOOLS[(i + dir + TOOLS.length) % TOOLS.length];
  showMsg(w, `Tool: ${w.tool}.`);
}

bindInput(cv, (key) => {
  if (w.mode === "title" && (key === "Enter" || key === " ")) startGame();
  else if ((w.mode === "over" || w.mode === "win") && key === "Enter") startGame();
  else if (w.mode === "summary" && key === "Enter") { w.mode = "playing"; overlay.style.display = "none"; }
  else if (w.mode === "playing" && (key === "p" || key === "P")) showPause();
  else if (w.mode === "paused" && (key === "p" || key === "P")) { w.mode = "playing"; overlay.style.display = "none"; }
  else if (w.mode === "playing" && (key === "m" || key === "M")) { const m = toggleMute(); showMsg(w, m ? "Muted." : "Sound on."); }
  else if (w.mode === "playing" && (key === "n" || key === "N" || key === " ")) {
    endDay(w);
    if (w.mode === "summary") showSummary();
    else if (w.mode === "over" || w.mode === "win") showEnd();
  }
  else if (w.mode === "playing" && (key === "q" || key === "Q")) cycleTool(-1);
  else if (w.mode === "playing" && (key === "e" || key === "E")) cycleTool(1);
  else if (w.mode === "playing" && /^[1-6]$/.test(key)) {
    w.seedSel = CROP_ORDER[Number(key) - 1];
    w.tool = "plant";
    showMsg(w, `Seed: ${w.seedSel}. Click a tilled bed to plant.`);
  } else if (w.mode === "playing" && (key === "s" || key === "S")) {
    sellAll(w);
  }
});
overlay.addEventListener("click", (e) => {
  if (e.target.id === "again" || e.target.id === "start" || e.target.id === "resume" || e.target.id === "next") return;
  if (w.mode === "title") startGame();
  else if (w.mode === "summary") { w.mode = "playing"; overlay.style.display = "none"; }
});

let last = performance.now();
function frame(now) {
  // dt in seconds (capped at 0.05 so a tab-switch does not jump the world).
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (w.mode === "playing") {
    updateWorld(w, dt, { keys, mouse, moveVector });
    if (w.mode === "summary") showSummary();
    else if (w.mode === "over" || w.mode === "win") showEnd();
  } else if (w.mode === "title") {
    w.time += dt;
  }
  drawWorld(ctx, w);
  if (w.mode !== "title") drawHUD(ctx, w);
  requestAnimationFrame(frame);
}

hintEl.textContent = "WASD walk · click to use tool · 1-6 seeds · Q/E cycle tool · N sleep · P pause · M mute";
showTitle();
requestAnimationFrame(frame);

// ---- screenshot hook ------------------------------------------------------------
window.__garden = {
  world: () => w,
  startGame,
  setScene(name) {
    if (name === "title") {
      w = newWorld(1);
      showTitle();
    } else if (name === "play") {
      startGame();
      stageShot(w, "play");
    } else if (name === "end") {
      startGame();
      stageShot(w, "end");
      showEnd();
    }
  },
};
