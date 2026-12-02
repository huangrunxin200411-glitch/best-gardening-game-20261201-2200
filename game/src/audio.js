// Sound — Web Audio only, no files. One beep() helper, a handful of
// garden sounds, and a tiny plucked loop. The AudioContext starts lazily
// on the first gesture, so loading never blocks.

let AC = null;
let muted = false;
export function toggleMute() { muted = !muted; return muted; }

export function beep(freq, dur, type = "sine", vol = 0.06, slideTo = null) {
  if (muted) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, AC.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, AC.currentTime + dur);
    g.gain.setValueAtTime(vol, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + dur);
    o.connect(g); g.connect(AC.destination);
    o.start(); o.stop(AC.currentTime + dur);
  } catch { /* sound is a bonus, never a failure */ }
}

export const sfx = {
  dig: () => { beep(140, 0.09, "square", 0.07); beep(90, 0.1, "triangle", 0.05); },
  plant: () => { beep(520, 0.1, "sine", 0.07); setTimeout(() => beep(660, 0.12, "sine", 0.06), 80); },
  water: () => { beep(880, 0.12, "sine", 0.05, 440); },
  harvest: () => { beep(660, 0.1, "triangle", 0.07); setTimeout(() => beep(880, 0.14, "triangle", 0.07), 90); },
  coin: () => { beep(1047, 0.08, "square", 0.05); setTimeout(() => beep(1319, 0.16, "square", 0.05), 70); },
  pest: () => beep(180, 0.2, "sawtooth", 0.06, 120),
  pick: () => beep(440, 0.08, "sine", 0.06),
  wilt: () => beep(220, 0.3, "sine", 0.06, 140),
  rain: () => beep(1200, 0.15, "sine", 0.03, 900),
  win: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => beep(f, 0.25, "triangle", 0.07), i * 130)); },
  lose: () => { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, 0.3, "sine", 0.06), i * 180)); },
};

// A gentle loop: plucked fifths, major in spring/summer, minor in autumn.
let musicTimer = null;
export function startMusic(isAutumn) {
  if (musicTimer) return;
  const notes = isAutumn() ? [220, 262, 196, 220, 175, 196, 262, 196] : [262, 330, 392, 330, 294, 392, 440, 392];
  let i = 0;
  musicTimer = setInterval(() => {
    beep(notes[i % notes.length], 0.25, "triangle", 0.022);
    if (i % 4 === 0) beep(notes[i % notes.length] / 2, 0.4, "sine", 0.015);
    i++;
  }, 300);
}
export function stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } }
