'use strict';
/* GOLFFELLAS — Cart Path Only: Arizona. The Arizona Desert Cup at Coyote Wash Golf Club (fictional). */
{
let W = 512, H = 288, OY = 0, HC = 130; const PH = 288, HC0 = 130, FOCAL = 300, DEG = Math.PI / 180, PICKUP = 12;
/* World units are METERS. Course layouts are authored in yards (HOLES_YD) and converted once; the HUD speaks yards and feet. */
const U = .9144, yd = v => v * U, toYd = m => m / U, toFt = m => m / U * 3;
const GRAV = 10.7 * U, WIND_K = .055 * U, RES = 2, TPM = RES / U, CHIP_MAX = 45 * U; // RES: texels per yard while building; TPM: texels per meter
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function hash2(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), sx), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), sx), sy); }
const rgb = (r, g, b) => ((255 << 24) | (clamp(b | 0, 0, 255) << 16) | (clamp(g | 0, 0, 255) << 8) | clamp(r | 0, 0, 255)) >>> 0;
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
let TINT = [1, 1, 1];
const shade = (c, k) => rgb(c[0] * k * TINT[0], c[1] * k * TINT[1], c[2] * k * TINT[2]);
const angDiff = a => Math.atan2(Math.sin(a), Math.cos(a));

/* ---------- storage ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } }
};
const SKEY = 'cpo-az:settings', TKEY = 'cpo-az:cup-v2';
const RM = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
const settings = Object.assign({ sfx: true, music: true, mute: false, reduce: RM, optFly: true, optLot: true, optVoice: true, optItems: true, liveSky: true }, store.get(SKEY, {}));
const saveSettings = () => store.set(SKEY, settings);

/* Aura Clash's effects can ask for a tiny negative arc radius on the frame a control shrinks away; clamp instead of throwing. */
{ const arc0 = CanvasRenderingContext2D.prototype.arc; CanvasRenderingContext2D.prototype.arc = function (x, y, r, ...k) { return arc0.call(this, x, y, Math.max(0, r), ...k); }; }
/* ---------- audio ---------- */
const Snd = {
  ctx: null, sfx: null, mus: null, step: 0, next: 0,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.sfx = this.ctx.createGain(); this.sfx.connect(this.ctx.destination);
      this.mus = this.ctx.createGain(); this.mus.connect(this.ctx.destination); this.trackInit(); this.apply(); this.setEnv(this.env); this.next = this.ctx.currentTime + .1; setInterval(() => this.sched(), 90);
    } catch (e) { this.ctx = null; }
  },
  apply() { if (!this.ctx) return; const m = settings.mute ? 0 : 1; this.sfx.gain.value = settings.sfx ? .5 * m : 0; this.mus.gain.value = settings.music ? (this.amb ? .05 : .14) * m : 0; this.trackSync(); if (this.ambG) this.ambG.gain.value = this.amb && !settings.mute && settings.sfx ? .22 : 0; if (this.windG) this.setEnv(this.env); },
  /* Soundtrack: the Bluenote '96 live set streams under everything (replaces the chiptune loop); it picks up where it left off. */
  track: null, trackOk: false,
  trackInit() { if (this.track) return; const a = new Audio(); a.src = 'music/bluenote-1996.mp3'; a.loop = true; a.preload = 'auto'; this.track = a;
    a.addEventListener('playing', () => { this.trackOk = true; }); a.addEventListener('error', () => { this.trackOk = false; this.track = null; });
    a.addEventListener('loadedmetadata', () => { const t = +store.get('gfTrackT', 0) || 0; if (t > 0 && t < a.duration - 5) a.currentTime = t; });
    setInterval(() => { if (this.track && !this.track.paused) store.set('gfTrackT', Math.floor(this.track.currentTime)); }, 5000);
    document.addEventListener('visibilitychange', () => this.trackSync()); },
  trackSync() { const a = this.track; if (!a) return; const on = settings.music && !settings.mute && !G.mute && !document.hidden;
    a.volume = this.amb ? .18 : .55; if (on && a.paused) a.play().catch(() => { }); else if (!on && !a.paused) a.pause(); },
  ambStart() { if (!this.ctx) return; this.amb = true; this.trackSync(); if (this.windG) this.setEnv(this.env); if (!this.ambG) { const c = this.ctx, n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v = v * .985 + (Math.random() * 2 - 1) * .1; a[i] = v; }
    const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 420; this.ambG = c.createGain(); s.connect(f); f.connect(this.ambG); this.ambG.connect(c.destination); s.start(); } this.apply(); },
  ambStop() { setTimeout(() => { if (this.windG) this.setEnv(this.env); }, 1750); if (!this.ctx || !this.ambG) { this.amb = false; this.trackSync(); return; } const g = this.ambG.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + 1.6); this.amb = false; this.trackSync(); setTimeout(() => this.apply(), 1700); },
  tone(f, d, type = 'square', v = .2, slide = 0, at = 0, out) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(out || this.sfx); o.start(t); o.stop(t + d + .02);
  },
  noise(d, v, f0, f1, at = 0, out) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + at, n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; fl.type = 'bandpass'; fl.Q.value = 1.2;
    fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    s.connect(fl); fl.connect(g); g.connect(out || this.sfx); s.start(t);
  },
  smp: {}, loadSamples() { if (this.smpLoading || !this.ctx) return; this.smpLoading = true; // special-move stings: Aura Clash UI samples (MIT), crushed to lo-fi mono
    ['sp-arm', 'sp-fire', 'sp-off', 'sp-tilt', 'sp-kick', 'sp-check', 'k-pickup', 'k-boost', 'k-super', 'k-item', 'k-count', 'k-go', 'k-crash', 'k-bump', 'k-door', 'k-cactus', 'k-path', 'k-medal', 'hap-drop', 'hap-land', 'hap-win', 'hap-shine', 'hap-start', 'hap-select', 'hap-score', 'hap-check'].forEach(k => fetch('sfx/' + k + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(a => this.ctx.decodeAudioData(a)).then(b => { this.smp[k] = b; }).catch(() => {})); },
  loadAura() { if (this.auraLoaded || !this.ctx) return; this.auraLoaded = true; [['aLv1', 'lv1-ignite'], ['aLv2', 'lv2-overclock'], ['aLv3', 'lv3-max']].forEach(([k, f]) => fetch('vendor/aura-clash/sounds/' + f + '.wav').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(a => this.ctx.decodeAudioData(a)).then(b => { this.smp[k] = b; }).catch(() => {})); },
  sample(k, v = .7) { const b = this.smp[k]; if (!b) return false; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; g.gain.value = v; s.connect(g); g.connect(this.sfx); s.start(); return true; },
  play(n) {
    if (!this.ctx || !settings.sfx || settings.mute || G.mute) return; this.loadSamples(); this.loadAura();
    const SM = { spArm: 'sp-arm', spFire: 'sp-fire', spOff: 'sp-off', spTilt: 'sp-tilt', spKick: 'sp-kick', spCheck: 'sp-check', // Kenney Digital Audio + Impact Sounds (CC0)
      pickup: 'k-pickup', boost: 'k-boost', super: 'k-super', kitem: 'k-item', dcount: 'k-count', dgo: 'k-go', crash: 'k-crash', bump: 'k-bump', door: 'k-door', cactus: 'k-cactus', path: 'k-path', medal: 'k-medal', hapDrop: 'hap-drop', hapLand: 'hap-land', hapWin: 'hap-win', hapShine: 'hap-shine', hapStart: 'hap-start', hapSel: 'hap-select', hapScore: 'hap-score', hapCheck: 'hap-check' }; // HAP 8-Bit SFX (Hunter Audio Production)
    if ((n === 'aLv1' || n === 'aLv2' || n === 'aLv3') && this.sample(n, .55)) return; if (n === 'aLv1' || n === 'aLv2' || n === 'aLv3') n = 'lock';
    if (SM[n] && this.sample(SM[n], n === 'crash' || n === 'bump' ? .55 : .7)) return; n = ({ hapDrop: 'swoosh', hapLand: 'clack', hapWin: 'pickup', hapShine: 'pickup', hapStart: 'start', hapSel: 'lock', hapScore: 'cheer', hapCheck: 'par', super: 'boost', kitem: 'spArm', dcount: 'tick', dgo: 'cheer', crash: 'clack', bump: 'clack', door: 'ui', medal: 'par' })[n] || n;
    const T = this.tone.bind(this), N = this.noise.bind(this);
    ({ ui: () => { N(.018, .45, 3600, 2200); T(170, .05, 'triangle', .32, -60); T(1240, .022, 'square', .05); }, // keycap clack
      hover: () => T(1760, .022, 'square', .035), pop: () => { T(520, .06, 'square', .09, 380); T(988, .06, 'square', .07, 0, .05); }, back: () => { T(740, .06, 'square', .09, -320); T(440, .07, 'square', .07, -160, .05); },
      swoosh: () => N(.2, .16, 700, 2600), club: () => { T(2637, .14, 'triangle', .11); T(3520, .09, 'triangle', .06, 0, .012); N(.02, .14, 6500, 4500); },
      clap: () => { for (let i = 0; i < 34; i++) { const a = Math.random() ** .7 * 1.5; N(.028, (.12 + Math.random() * .16) * (1 - a / 1.9), 1400 + Math.random() * 900, 900, a); } },
      groan: () => { [196, 233, 262, 311].forEach((f, i) => T(f, .85, 'sawtooth', .035, -70, i * .02)); N(.7, .05, 700, 300); },
      chirp: () => { const b = 2600 + Math.random() * 1200, n = 3 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) T(b + Math.random() * 500, .05, 'sine', .045, (Math.random() < .5 ? 1 : -1) * 900, i * .085); },
      hawk: () => { T(2100, .75, 'sawtooth', .022, -900); T(2160, .75, 'sine', .03, -950); N(.7, .025, 3000, 1500); },
      engine: () => { for (let i = 0; i < 10; i++) T(70 + i * 4, .07, 'sawtooth', .12 - i * .008, 10, i * .07); },
      tick: () => T(1320, .03, 'square', .06), pickup: () => { [660, 880, 1320].forEach((f, i) => T(f, .07, 'square', .09, 0, i * .055)); },
      lighter: () => { N(.05, .3, 5000, 3000); N(.5, .1, 1800, 700, .12); T(90, .4, 'sawtooth', .02, 0, .12); }, start: () => T(440, .08, 'square', .1, 220), lock: () => T(660, .07, 'square', .12),
      whoosh: () => N(.22, .35, 500, 3000), boost: () => { N(.6, .3, 300, 2400); T(70, .6, 'sawtooth', .18, 160); T(140, .5, 'square', .06, 300, .05); }, hit: () => { N(.025, .6, 5000, 2500); T(2100, .035, 'square', .18, -1500); T(140, .09, 'triangle', .4, -60); }, putt: () => { T(900, .05, 'triangle', .25, -300); N(.02, .2, 3000, 2000); },
      path: () => { T(2400, .03, 'square', .2, -1700); T(1600, .05, 'square', .12, -900, .03); N(.05, .35, 4000, 2500); T(90, .08, 'triangle', .35, -40); },
      winner: () => { setTimeout(() => this.play('clap'), 500); setTimeout(() => this.play('clap'), 1300); [392, 523, 659, 784].forEach((f, i) => T(f, .16, 'square', .16, 0, i * .11)); [523, 659, 784, 1046].forEach(f => T(f, .9, 'triangle', .12, 0, .5)); T(1046, .9, 'square', .08, 0, .5); N(.6, .12, 8000, 3000, .5); },
      bark: () => { T(520, .07, 'sawtooth', .2, -200); T(480, .08, 'sawtooth', .18, -220, .12); }, alarm: () => [0, .12, .24].forEach(a => T(1300, .08, 'square', .06, 0, a)), step: () => N(.03, .06, 1800, 900), rattle: () => [0, .05, .1, .16].forEach((a, i) => T(900 + i * 140, .04, 'square', .07, 0, a)),
      land: () => N(.1, .25, 400, 150), sand: () => { N(.35, .35, 900, 200); N(.12, .2, 2500, 800, .02); }, clack: () => T(1500, .04, 'square', .12, -600), bank: () => { T(1700, .05, 'square', .16, -900); T(1200, .05, 'square', .1, -500, .07); },
      leaf: () => N(.25, .3, 2500, 900), cup: () => { [0, .06, .11, .15].forEach((a, i) => T(1200 - i * 160, .04, 'square', .12, 0, a)); T(180, .25, 'triangle', .4, -90, .2); N(.08, .2, 600, 200, .2); },
      cheer: () => { [523, 659, 784, 1046].forEach((f, i) => T(f, .14, 'square', .14, 0, i * .09)); setTimeout(() => this.play('clap'), 120); }, par: () => [523, 659].forEach((f, i) => T(f, .12, 'square', .12, 0, i * .1)),
      spArm: () => [330, 440, 554, 660].forEach((f, i) => T(f, .09, 'square', .1, 40, i * .06)), spFire: () => { T(220, .35, 'sawtooth', .16, 660); N(.3, .3, 800, 5000); }, spOff: () => T(660, .12, 'square', .1, -440), spTilt: () => { T(1800, .08, 'square', .16, -900); T(2600, .2, 'triangle', .1, -400, .03); }, spKick: () => { T(1400, .06, 'square', .16, 1200); N(.15, .3, 3000, 6000); }, spCheck: () => [880, 1320].forEach((f, i) => T(f, .07, 'square', .1, 0, i * .07)),
      bad: () => T(220, .3, 'sawtooth', .14, -110), cactus: () => { T(300, .08, 'square', .16, 400); T(160, .25, 'sawtooth', .12, -60, .08); } })[n]?.();
  },
  /* Two loops. "title": desert surf-twang over a backbeat for the menus; "course": the original, calmer loop for play. 16th steps. */
  songs: {
    title: { bpm: 128, lead: [76, 0, 74, 76, 79, 0, 76, 0, 74, 0, 71, 0, 69, 71, 0, 0, 76, 0, 74, 76, 79, 0, 81, 0, 83, 0, 81, 79, 76, 0, 0, 0,
                              76, 0, 74, 76, 79, 0, 76, 0, 74, 0, 71, 0, 69, 0, 67, 0, 69, 0, 71, 0, 74, 0, 71, 69, 64, 0, 0, 0, 0, 0, 0, 0],
             bass: [40, 0, 40, 52, 40, 0, 47, 0, 45, 0, 45, 57, 43, 0, 47, 0, 40, 0, 40, 52, 40, 0, 47, 0, 43, 0, 43, 55, 47, 0, 45, 47],
             drum: 'KhShKhShKhShKKSh', lv: .085, bv: .3 },
    course: { bpm: 112, lead: [64, 0, 67, 68, 71, 0, 68, 67, 65, 0, 64, 0, 0, 0, 59, 0, 64, 0, 67, 68, 71, 72, 71, 68, 67, 0, 65, 64, 0, 0, 0, 0],
              bass: [40, 0, 0, 47, 0, 0, 40, 0, 41, 0, 0, 48, 0, 0, 40, 0], drum: '..h...h...h...h.', lv: .1, bv: .35 }
  },
  song: 'title',
  setSong(k) { if (k === this.song || !this.songs[k]) return; this.song = k; this.step = 0; if (this.ctx) this.next = Math.max(this.next, this.ctx.currentTime + .05); },
  kick(at) { const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .12); g.gain.setValueAtTime(.55, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); o.connect(g); g.connect(this.mus); o.start(t); o.stop(t + .18); },
  sched() { if (!this.ctx) return; const S = this.songs[this.song], spb = 60 / S.bpm / 4 * 2;
    while (this.next < this.ctx.currentTime + .25) { const i = this.step, at = this.next - this.ctx.currentTime;
      if (settings.music && !this.track) { const l = S.lead[i % S.lead.length], b = S.bass[i % S.bass.length], d = S.drum[i % S.drum.length];
        if (l) this.tone(440 * 2 ** ((l - 69) / 12), spb * 1.6, 'square', S.lv, 0, at, this.mus); if (b) this.tone(440 * 2 ** ((b - 69) / 12), spb * 1.8, 'triangle', S.bv, 0, at, this.mus);
        if (d === 'h') this.noise(.03, .08, 6000, 5000, at, this.mus); else if (d === 'K') this.kick(at); else if (d === 'S') { this.noise(.12, .3, 2200, 900, at, this.mus); this.tone(220, .06, 'triangle', .15, -60, at, this.mus); } }
      this.step++; this.next += spb; }
    this.envTick(); },
  /* Ambience: soft desert wind under play, plus cactus-wren chatter and the odd hawk; the menus get just the birds. */
  env: null, envNext: 0,
  setEnv(k) { this.env = k; if (!this.ctx) return; if (!this.windG) { const c = this.ctx, n = c.sampleRate * 3, b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0); let v = 0;
      for (let i = 0; i < n; i++) { v = v * .99 + (Math.random() * 2 - 1) * .08; a[i] = v * (.75 + .25 * Math.sin(i / n * Math.PI * 2)); }
      const src = c.createBufferSource(), f = c.createBiquadFilter(); src.buffer = b; src.loop = true; f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = .6; this.windG = c.createGain(); this.windG.gain.value = 0; src.connect(f); f.connect(this.windG); this.windG.connect(c.destination); src.start(); }
    const on = k === 'course' && settings.sfx && !settings.mute && !this.amb, g = this.windG.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(on ? .16 : 0, t + 1.2); },
  envTick() { if (!this.env || this.amb || !settings.sfx || settings.mute || G.mute) return; const t = this.ctx.currentTime; if (!this.envNext) this.envNext = t + 2;
    if (t > this.envNext) { const r = Math.random(); if (this.env === 'course' && r < .12) this.play('hawk'); else this.play('chirp'); this.envNext = t + (this.env === 'course' ? 4 : 6) + Math.random() * 6; } },
  /* Swing meter: a thin square tone that climbs with the power bar and falls on the way back. */
  meter(u) { if (!this.ctx) return; const on = u >= 0 && settings.sfx && !settings.mute && !G.mute;
    if (on && !this.mo) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'square'; g.gain.value = 0; o.connect(g); g.connect(this.sfx); o.start(); this.mo = o; this.mg = g; }
    if (!this.mo) return; const t = this.ctx.currentTime; if (on) { this.mo.frequency.setTargetAtTime(220 + Math.max(0, u) * 660, t, .02); this.mg.gain.setTargetAtTime(.035, t, .02); }
    else { this.mg.gain.setTargetAtTime(0, t, .03); const o = this.mo; this.mo = null; setTimeout(() => { try { o.stop(); } catch (e) { } }, 200); } }
};

/* ---------- roster + sprites (single data source) ---------- */
let ROSTER = [], STATS = [], SPR = {}, REAR = {}, REAR_META = null, FRONT_SWING = null;
/* One world scale for every golfer: the median visible height of the front art (cap to sole, no padding, no club) is a 1.8 m adult.
   MPF = meters per full-size art pixel; the rear swing sheets are drawn at REAR_META.gameScale of that, so MPR = MPF / gameScale. */
let CARS = null; // Kenney Car Kit (CC0) parked cars, pre-rendered views
let CART3D = null, LOTSPR = null, SEATED = null; // SEATED: 4-view seated drivers for the carts // uploaded 3D cart (pre-rendered billboards) + walk/cart-sit, brawl and women sheets
const ADULT_M = 1.8; let ART = {}, MPF = 1.8 / 172, MPR = 2 * 1.8 / 172;
function visBox(img, minRun) { // visible body: first row with a solid run (a hat or head, not a thin club shaft) down to the lowest opaque row
  const [c, x] = cv(img.width, img.height); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, img.width, img.height).data, w = img.width, h = img.height, op = (i, j) => d[(j * w + i) * 4 + 3] > 128;
  let top = -1, bot = -1; for (let j = 0; j < h; j++) { let run = 0, best = 0, any = false; for (let i = 0; i < w; i++) { if (op(i, j)) { any = true; run++; if (run > best) best = run; } else run = 0; } if (any) bot = j; if (top < 0 && best >= minRun) top = j; }
  let x0 = w, x1 = -1; for (let j = Math.max(0, bot - 10); j <= bot; j++) for (let i = 0; i < w; i++) if (op(i, j)) { if (i < x0) x0 = i; if (i > x1) x1 = i; }
  let bx0 = w, bx1 = -1; for (let j = Math.max(0, top); j <= bot; j++) for (let i = 0; i < w; i++) if (op(i, j)) { if (i < bx0) bx0 = i; if (i > bx1) bx1 = i; }
  return { top, bot, h: bot - top + 1, footX: (x0 + x1 + 1) / 2, w: bx1 - bx0 + 1 };
}
/* Setup options: pixel check rows (replaced the Aura Clash checkbox, whose demo labels didn't fit the '96 look) */
const OPT_KEYS = ['optFly', 'optLot', 'optVoice', 'optItems'];
function bindOpts() { document.querySelectorAll('#setupOpts .opt').forEach(b => b.addEventListener('click', () => { const k = b.dataset.k; settings[k] = settings[k] === false; saveSettings(); Snd.play('ui'); syncAura(); })); }
function syncAura() { document.querySelectorAll('#setupOpts .opt').forEach(b => b.setAttribute('aria-pressed', settings[b.dataset.k] !== false ? 'true' : 'false')); }
/* Loading: a segmented pixel bar with a ball rolling along it */
function loadStep(f) { const pc = Math.round(clamp(f, 0, 1) * 100), m = $('#loadBar'); if (!m) return; m.style.setProperty('--p', pc); m.setAttribute('aria-valuenow', pc); const n = $('#loadPct'); if (n) n.textContent = pc + '%'; }
let FONTS_P = null;
async function loadData() {
  FONTS_P = Promise.race([Promise.all([document.fonts.load('8px "Press Start 2P"'), document.fonts.load('16px "Press Start 2P"'), document.fonts.load('20px VT323'), document.fonts.load('22px "Lilita One"')]), new Promise(r => setTimeout(r, 1500))]); // fonts load alongside the data, never longer than 1.5 s
  const [r, a] = await Promise.all([fetch('data/roster.json').then(x => x.json()), fetch('sprites/atlas.json').then(x => x.json())]);
  ROSTER = r.golfers; STATS = r.stats; loadStep(.2);
  ROSTER.forEach(g => { const t = STATS.reduce((s, k) => s + g[k.key], 0); if (t !== 35) console.warn(g.name + ' totals ' + t); });
  await Promise.all(ROSTER.map(g => new Promise((res, rej) => {
    const s = a.sprites[g.name]; if (!s) return rej(new Error('No sprite for ' + g.name + ' in atlas.json'));
    const img = new Image(); img.onload = () => { const [sil, c] = cv(s.w, s.h); c.drawImage(img, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#2a0e2a'; c.fillRect(0, 0, s.w, s.h);
      const hw = Math.ceil(s.w / 2), hh = Math.ceil(s.h / 2), [half, hc] = cv(hw, hh); hc.imageSmoothingEnabled = false; hc.drawImage(img, 0, 0, hw, hh); // nearest-neighbor: no blended pixels
      const id = hc.getImageData(0, 0, hw, hh); for (let k = 3; k < id.data.length; k += 4) id.data[k] = id.data[k] > 110 ? 255 : 0; hc.putImageData(id, 0, 0);
      SPR[g.name] = { img, sil, half, w: s.w, h: s.h, ax: s.anchorX, ay: s.anchorY, grip: s.grip, src: 'sprites/' + (s.full || s.file) };
      const full = new Image(); full.onload = () => { const S = SPR[g.name], vb = visBox(full, 9), [fs, fc] = cv(full.width, full.height); fc.drawImage(full, 0, 0); fc.globalCompositeOperation = 'source-in'; fc.fillStyle = '#2a0e2a'; fc.fillRect(0, 0, full.width, full.height);
        Object.assign(S, { full, fullSil: fs, vis: vb }); res(); }; full.onerror = () => rej(new Error('Missing ' + s.full)); full.src = 'sprites/' + (s.full || s.file); };
    img.onerror = () => rej(new Error('Missing ' + s.file)); img.src = 'sprites/' + s.file;
  })));
  { const hs = ROSTER.map(g => SPR[g.name].vis.h).sort((a, b) => a - b), med = hs[hs.length >> 1]; MPF = ADULT_M / med; MPR = MPF * 2; // relative heights stay exactly as drawn
    ROSTER.forEach(g => { SPR[g.name].Hm = SPR[g.name].vis.h * MPF; }); }
  loadStep(.45); await loadVfx(); loadStep(.6);
  try { const rs = await fetch('sprites/rear-swing.json').then(x => x.json()); REAR_META = rs;
    await Promise.all(rs.golfers.map(g => new Promise(res => { const img = new Image(); img.onload = () => { const [sil, c] = cv(img.width, img.height); c.drawImage(img, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#2a0e2a'; c.fillRect(0, 0, img.width, img.height);
      let acc = 0; const starts = g.frames.map(f => { const s0 = acc; acc += f.durationMs; return s0; }); REAR[g.name] = { img, sil, frames: g.frames, starts, total: acc, contact: g.ballContactPx, pivot: rs.pivot }; res(); }; img.onerror = res; img.src = 'sprites/' + g.sheet; })));
    MPR = MPF / (rs.gameScale || .5);
  } catch (e) { console.warn('rear swing sheets missing', e); }
  try { const fs = await fetch('sprites/front-swing.json').then(x => x.json()); FRONT_SWING = fs; } catch (e) { }
  const img = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = 'sprites/' + src; });
  loadStep(.75); try { CART3D = await fetch('sprites/cart3d/cart3d.json').then(x => x.json()); for (const k in CART3D.sets) CART3D.sets[k].img = await img('cart3d/' + CART3D.sets[k].file); } catch (e) { CART3D = null; }
  try { CARS = await fetch('sprites/cars/cars.json').then(x => x.json()); for (const k in CARS.models) { const m = CARS.models[k]; m.img = await img('cars/' + m.file); m.top.img = await img('cars/' + m.top.file); } } catch (e) { CARS = null; }
  try { LOTSPR = await fetch('sprites/lot/lot.json').then(x => x.json()); const L = LOTSPR.lot; L.brawl.imgs = await Promise.all(L.brawl.files.map(img)); L.women.img = await img(L.women.file); L.scuffle.img = await img(L.scuffle.file); if (L.npcs) L.npcs.img = await img(L.npcs.file); if (L.dog) L.dog.img = await img(L.dog.file);
    for (const n in LOTSPR.walk) if (n[0] !== '_') LOTSPR.walk[n].img = await img(LOTSPR.walk[n].file); } catch (e) { LOTSPR = null; }
  try { SEATED = await fetch('sprites/seated/seated.json').then(x => x.json()); for (const n in SEATED.golfers) SEATED.golfers[n].img = await img(SEATED.golfers[n].file); } catch (e) { SEATED = null; }
  try { await FONTS_P; } catch (e) { }
}

/* ---------- bag + surfaces ---------- */
const CLUBS = [
  { id: 'DR', name: 'DRIVER', carry: yd(240), T: 5.6, apex: yd(25), keep: .26 },
  { id: 'HY', name: 'HYBRID', carry: yd(195), T: 5.2, apex: yd(25), keep: .17 },
  { id: '7I', name: '7-IRON', carry: yd(160), T: 4.9, apex: yd(28), keep: .11 },
  { id: 'WG', name: 'WEDGE', carry: yd(110), T: 4.5, apex: yd(29), keep: .06 },
  { id: 'PT', name: 'PUTTER', putter: true }];
const PT = 4, WG = 3;
const T = { DESERT: 0, ROUGH: 1, FAIR: 2, GREEN: 3, FRINGE: 4, SAND: 5, WASH: 6, PATH: 7, TEE: 8, ROCK: 9, HARD: 10, LOT: 11, OB: 255 };
const SURF = {
  0: { dec: 12, keep: .5, b: .15, name: 'DESERT', lie: .8, zone: .7 },
  1: { dec: 8, keep: .5, b: .12, name: 'ROUGH', lie: .8, zone: .8 },
  2: { dec: 2.8, keep: 1, b: .3, name: 'FAIRWAY', lie: 1, zone: 1 },
  3: { dec: 1.05, keep: .8, b: .2, name: 'GREEN', lie: 1, zone: 1 },
  4: { dec: 2.4, keep: .85, b: .22, name: 'FRINGE', lie: .97, zone: 1 },
  5: { dec: 24, keep: .05, b: 0, name: 'BUNKER', lie: .75, zone: .8 },
  6: { dec: 9, keep: .45, b: .12, name: 'THE WASH', lie: .85, zone: .85 },
  7: { dec: .8, keep: 1.7, b: .55, name: 'CART PATH', lie: .95, zone: .9 },
  8: { dec: 2.8, keep: 1, b: .3, name: 'TEE BOX', lie: 1, zone: 1 },
  9: { dec: 14, keep: .4, b: .45, name: 'RED ROCK', lie: .8, zone: .7 },
  10: { dec: 2.0, keep: 1.35, b: .4, name: 'HARDPAN', lie: .92, zone: .9 },
  11: { dec: 1.6, keep: 1.4, b: .5, name: 'BACK LOT', lie: .9, zone: .9 }};
for (const k in SURF) SURF[k].dec *= U; // decelerations in m/s²
const PENALTY = t => t === T.DESERT || t === T.ROCK || t === T.LOT;

/* ---------- the course: three holes ---------- */
function dune(x, y) { return (vnoise(x / 24 + 3, y / 24) - .5) * 2.6 + (vnoise(x / 9 + 7, y / 9) - .5) * .7; }
function norm(x, y) { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; }
function segDist(px, py, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t); }
const ell = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
const P1 = (() => { const p = [[9, -3], [15, 3], [20, 9]]; for (let y = 14; y <= 150; y += 4) p.push([25 + 6 * Math.sin(y / 22), y]); p.push([24, 155], [18, 160], [10, 162]); return p; })();
const HOLES_YD = [{
  n: 1, name: 'THE WASH', par: 3, tee: [0, 0], pin: [2, 142], bounds: [-70, -25, 70, 185], cacti: 60, shadow: 1.8, windRange: [1, 5],
  blurb: 'Carry the wash to a small raised green.', elev: (x, y) => { const gd = Math.min(Math.hypot(x - 5, y - 141) - 10, Math.hypot(x + 5, y - 147) - 7); if (gd < 0) return 1.3; if (gd < 5) return 1.3 * (1 - gd / 5); const wc = 71 + .18 * x + 3 * Math.sin(x / 11); return Math.abs(y - wc) < 8 ? -.8 : 0; }, hazard: { name: 'THE WASH', x: 0, y: 71 }, teeAim: [3, 140],
  aims: [{ x: 3, y: 140, tag: 'safe' }, { x: 21.5, y: 119, tag: 'bank' }],
  lines: { fair: { pts: [[0, 28], [1, 50], [2, 62]], r: 20 }, apron: { pts: [[2, 82], [3, 102], [3, 124]], r: 20 }, path: { pts: P1, r: 3 } },
  bank: { y0: 106, y1: 132, k: .3 },
  type(x, y, D) {
    const gd = Math.min(Math.hypot(x - 5, y - 141) - 10, Math.hypot(x + 5, y - 147) - 7);
    if (gd < 0) return T.GREEN;
    if (ell(x, y, -17, 142, 6.5, 10.5) < 1 && ell(x, y, -12.5, 142.5, 5.5, 9) > 1) return T.SAND; // crescent bunker
    if (gd < 2.2) return T.FRINGE;
    if (D.path < (y > 106 && y < 132 ? 2.6 : 1.4)) return T.PATH;
    if (x > -8 && x < 8 && y > -6 && y < 7) return T.TEE;
    const wc = 71 + .18 * x + 3 * Math.sin(x / 11), ww = 7.5 + 2 * Math.sin(x / 6 + 1);
    if (Math.abs(y - wc) < ww) return T.WASH;
    if (D.fair < 12 || D.apron < 13) return T.FAIR;
    if (x > 6 && y > 106 && y < 150 && D.path < 9) return T.FAIR; // runway from the bank to the green
    if (gd < 7) return T.ROUGH;
    if (D.fair < 17 || D.apron < 18) return T.ROUGH;
    if (x > -11 && x < 11 && y > -9 && y < 10) return T.ROUGH;
    if (vnoise(x / 9 + 30, y / 9) > .74 && Math.abs(x) > 16) return T.ROCK;
    return T.DESERT;
  },
  slope(x, y, t) {
    if (t === T.GREEN) return [0, .015];
    if (t === T.PATH && y > this.bank.y0 && y < this.bank.y1) { const k = norm(this.pin[0] - x, this.pin[1] - y); return [-k[0] * .035, -k[1] * .035]; }
    return null;
  },
  height(x, y, t) { // yards: raised tee, the wash dips, apron bowls to a small raised green
    const wc = 71 + .18 * x + 3 * Math.sin(x / 11), w = Math.abs(y - wc), gd = Math.min(Math.hypot(x - 5, y - 141) - 10, Math.hypot(x + 5, y - 147) - 7);
    let h = dune(x, y) * (t === T.DESERT || t === T.ROCK ? 1 : .25);
    h -= 2.4 * clamp(1 - (w - 6) / 6, 0, 1);
    if (Math.abs(x) < 12 && y > -10 && y < 11) h += 1.2 * clamp((12 - Math.max(Math.abs(x) - 1, Math.abs(y - .5) - 1)) / 4, 0, 1);
    if (y > 82 && y < 160) h += clamp((y - 82) / 10, 0, 1) * (2.2 - (y - 82) / 78 * .6) * clamp(1 - (gd - 2) / 12, 0, 1) * (1 - clamp(Math.abs(x - 3) / 30, 0, 1) ** 2);
    if (gd < 3) h = Math.max(h, 1.75 + .015 * (y - 142) - Math.max(0, gd) * .15);
    return h;
  },
  objects() {
    const o = []; let sd = 11; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    [[-14, -3, 7], [-15, 6, 6], [14, -2, 8], [15.5, 7, 6], [-19, 14, 5], [19, 16, 6]].forEach(([x, y, w]) => o.push({ k: 'ledge', x, y, w, h: 1.8 + r() * .8, v: Math.floor(r() * 2) }));
    for (let x = -60; x <= 60; x += 9) { const wc = 71 + .18 * x + 3 * Math.sin(x / 11), ww = 7.5 + 2 * Math.sin(x / 6 + 1); if (Math.abs(x - 25) < 6) continue;
      o.push({ k: 'ledge', x: x + r() * 3, y: wc - ww - .8, w: 5 + r() * 3, h: 1.3 + r() * .7, v: 1 }); if (r() < .6) o.push({ k: 'rock', x: x + r() * 4, y: wc + ww + .5, h: 1 + r() * .8, v: Math.floor(r() * 2) }); }
    [[22, 128, 6], [24, 150, 5], [-24, 120, 6], [-26, 156, 6]].forEach(([x, y, w]) => o.push({ k: 'ledge', x, y, w, h: 1.6, v: 0 }));
    for (let i = 0; i < 70; i++) { const x = (r() - .5) * 120, y = -12 + r() * 185; o.push({ k: 'shrub', x, y, h: 1.3 + r() * 1.4, v: Math.floor(r() * 3), pending: true }); }
    [[-11, 9], [12, 11], [-22, 2], [21, 4], [-8, 60], [30, 86]].forEach(([x, y]) => o.push({ k: 'ocotillo', x, y, h: 2.6 + r() * .8 }));
    o.push({ k: 'culvert', x: 24.6, y: 75.4, h: 2.2, w: 7 });
    return o;
  },
  dress: true
}, {
  n: 2, name: 'SAGUARO ALLEY', par: 4, tee: [0, 0], pin: [-95, 300], bounds: [-150, -25, 70, 335], cacti: 120, shadow: 2, windRange: [3, 11],
  blurb: 'Dogleg left. Big hitters can try the rock corner.', elev: (x, y) => -y / 300 * 2.5 + (ell(x, y, -38, 188, 19, 40) < 1 ? 2.5 : 0), hazard: { name: 'ROCK CORNER', x: -38, y: 188 }, teeAim: [0, 214],
  aims: [{ x: 0, y: 214, tag: 'safe' }, { x: -34, y: 262, tag: 'risky' }, { x: -40, y: 272, tag: 'fair' }, { x: -4, y: 222, tag: 'fair' }, { x: -8, y: 205, tag: 'fair' }],
  lines: { fair: { pts: [[0, 22], [0, 110], [-1, 170], [-4, 222], [-16, 250], [-42, 274], [-72, 291], [-86, 296]], r: 48 },
    path: { pts: [[9, -4], [24, 6], [33, 30], [35, 90], [44, 150], [47, 240], [36, 290], [0, 318], [-50, 322], [-80, 318], [-90, 314]], r: 2 } },
  type(x, y, D) {
    if (x < -117 && y > 283) return T.LOT;
    const ge = Math.sqrt(ell(x, y, -95, 300, 13, 10)), gd = (ge - 1) * 11;
    if (gd < 0) return T.GREEN;
    if (ell(x, y, -109, 291, 5, 3) < 1 || ell(x, y, -83, 310.5, 5, 2.6) < 1) return T.SAND;
    if (gd < 2.2) return T.FRINGE;
    if (D.path < 1.4) return T.PATH;
    if (x > -6 && x < 6 && y > -5 && y < 5) return T.TEE;
    const ce = ell(x, y, -38, 188, 19, 40);
    if (ce < 1) return T.ROCK;
    const hw = (y > 160 && y < 240 && x > -20) ? 19 : 13;
    if (D.fair < hw) return T.FAIR;
    if (D.fair < hw + 6 || gd < 7) return T.ROUGH;
    if (x > -9 && x < 9 && y > -8 && y < 8) return T.ROUGH;
    if (ce < 2.1) return T.HARD;
    if (y > 140 && y < 268 && x > 0 && x < 42) return T.HARD;
    if (gd < 15) return T.HARD;
    if (vnoise(x / 9 + 50, y / 9) > .76 && Math.abs(x + 20) > 40) return T.ROCK;
    return T.DESERT;
  },
  slope(x, y, t) { if (t === T.GREEN) return [.022, .004]; return null; },
  height(x, y, t) { // elevated tee, fairway falls to the landing area, rock mound at the corner, green up a step
    let h = dune(x, y) * (t === T.DESERT || t === T.ROCK || t === T.HARD ? 1 : .3);
    h += 3.2 * clamp(1 - y / 200, 0, 1) * clamp(1 - Math.abs(x) / 60, 0, 1);
    const ce = ell(x, y, -38, 188, 19, 40); h += 5.5 * clamp(1.6 - ce, 0, 1.2) / 1.2;
    const gd = (Math.sqrt(ell(x, y, -95, 300, 13, 10)) - 1) * 11; h += 1.4 * clamp(1 - (gd - 2) / 14, 0, 1);
    if (t === T.LOT) h = -.4;
    if (gd < 2.5) h = 1.4 + .022 * (x + 95) + .004 * (y - 300);
    return h;
  },
  objects() {
    const o = [];
    for (let y = 166, i = 0; y <= 252; y += 14, i++) o.push({ k: 'tree', x: 26 + (i % 2) * 1.5, y, r: 2.6, low: 2.3, top: 5.4, h: 5.4 });
    o.push({ k: 'tree', x: -22, y: 238, r: 2.4, low: 2.2, top: 5, h: 5 });
    [[-40, 175, 5, 4.5], [-30, 196, 6, 5.5], [-48, 195, 5, 4], [-36, 213, 6, 5], [-28, 180, 4, 3.5]].forEach(([x, y, w, h]) => o.push({ k: 'mesa', x, y, w, h }));
    for (let y = 285; y < 334; y += 4) o.push({ k: 'fence', x: -116.6, y: y + 2, h: 2, w: 4 }); for (let x = -148; x < -117; x += 4) o.push({ k: 'fence', x: x + 2, y: 282.6, h: 2, w: 4 });
    o.push({ k: 'truck', x: -130, y: 298, h: 2.2, w: 5.5, v: 0, yaw: 1.75 }, { k: 'truck', x: -138, y: 318, h: 2.2, w: 5.5, v: 3, yaw: -1.4 }, { k: 'cart', x: -125, y: 326, h: 1.9, v: 1 });
    return o;
  }
}, {
  n: 3, name: 'LAST LIGHT', par: 5, tee: [0, 0], pin: [36, 480], bounds: [-90, -25, 95, 515], cacti: 90, shadow: 2.9, golden: true, windRange: [2, 8],
  blurb: 'Golden hour. Split fairway, big bunker, back shelf.', elev: (x, y) => y / 480 * 2.4 + (y > 477.5 && ell(x, y, 36, 474, 14, 13) < 1 ? .6 : 0), hazard: { name: 'BIG BUNKER', x: 12, y: 280 }, teeAim: [-17, 248],
  aims: [{ x: -17, y: 248, tag: 'safe' }, { x: 37, y: 262, tag: 'risky' }, { x: -14, y: 352, tag: 'layup' }, { x: 34, y: 372, tag: 'layup' }, { x: 33, y: 440, tag: 'fair' }],
  lines: { f1: { pts: [[8, 28], [8, 120], [4, 224]], r: 40 }, left: { pts: [[-18, 222], [-20, 300], [-16, 368]], r: 25 }, inside: { pts: [[37, 226], [37, 332]], r: 15 },
    upper: { pts: [[35, 330], [35, 400], [36, 456]], r: 28 }, pre: { pts: [[0, 420], [20, 440], [34, 456]], r: 22 },
    path: { pts: [[-9, -4], [-30, 10], [-52, 40], [-56, 200], [-58, 330], [-52, 440], [-30, 498], [10, 505], [52, 498], [62, 486]], r: 2 } },
  type(x, y, D) {
    const ge = Math.sqrt(ell(x, y, 36, 474, 14, 13)), gd = (ge - 1) * 13;
    if (gd < 0) return T.GREEN;
    if (ell(x, y, 22, 462, 5, 3) < 1 || ell(x, y, 50, 470, 3, 5) < 1) return T.SAND;
    if (ell(x, y, 12, 280, 15, 50) < 1) return T.SAND;
    if (gd < 2.2) return T.FRINGE;
    if (D.path < 1.4) return T.PATH;
    if (x > -6 && x < 6 && y > -5 && y < 5) return T.TEE;
    const ry = 392 + 6 * Math.sin(x / 7);
    if (Math.abs(y - ry) < 15 && x < 12 + 3 * Math.sin(y / 5)) return T.ROCK;
    if (D.f1 < 30 || D.left < 17 || D.inside < 7 || D.upper < 20 || D.pre < 14) return T.FAIR;
    if (D.f1 < 36 || D.left < 23 || D.inside < 10 || D.upper < 26 || D.pre < 20 || gd < 7) return T.ROUGH;
    if (x > -9 && x < 9 && y > -8 && y < 8) return T.ROUGH;
    if (x > 44 && x < 56 && y > 215 && y < 345) return T.HARD;
    if (vnoise(x / 9 + 70, y / 9) > .75 && Math.abs(x - 10) > 50) return T.ROCK;
    return T.DESERT;
  },
  slope(x, y, t) { if (t !== T.GREEN) return null; if (y > 477.5) return [0, .004]; if (y > 474) return [0, .05]; return [0, .012]; },
  height(x, y, t) { // rolling fairway, sunken bunker, red ridge, green up the hill with a back shelf
    let h = dune(x, y) * (t === T.DESERT || t === T.ROCK || t === T.HARD ? 1 : .35) + 1.8 * Math.sin(y / 30) * Math.cos(x / 37) + y / 480 * 2.6;
    if (t === T.SAND) h -= 1.1 * clamp((1 - ell(x, y, 12, 280, 15, 50)) * 3, 0, 1);
    const ry = 392 + 6 * Math.sin(x / 7); if (x < 16) h += 3.4 * clamp(1 - (Math.abs(y - ry) - 8) / 14, 0, 1) * clamp((16 - x) / 8, 0, 1);
    const gd = (Math.sqrt(ell(x, y, 36, 474, 14, 13)) - 1) * 13; h += 1.2 * clamp(1 - (gd - 2) / 14, 0, 1);
    if (gd < 2.5) h = 3.8 + (y < 474 ? .012 * (y - 474) : y < 477.5 ? .05 * (y - 474) : .175 + .004 * (y - 477.5));
    return h;
  },
  objects() { const o = []; [[-20, 400, 5, 4], [-6, 395, 6, 5], [-34, 390, 5, 3.5], [6, 402, 4, 3.5]].forEach(([x, y, w, h]) => o.push({ k: 'mesa', x, y, w, h })); return o; }
}, {
  /* CART DASH · SIDEWINDER: a short desert par 4 built for racing. A paved path winds up the left, a sandy wash cuts straight up the right
     (shorter but slow without Sand Tires), and a parking-lot detour on the far left holds an item box. Desert is still a penalty for the ball. */
  n: 4, name: 'SIDEWINDER', par: 4, dash: true, tee: [0, 0], pin: [60, 372], bounds: [-110, -25, 130, 405], cacti: 110, shadow: 2.2, windRange: [2, 8],
  blurb: 'Race it. Path left, wash right, lot detour.', hazard: { name: 'THE WASH', x: 50, y: 200 }, teeAim: [6, 228],
  aims: [{ x: 6, y: 228, tag: 'safe' }, { x: 34, y: 296, tag: 'fair' }, { x: 50, y: 340, tag: 'layup' }],
  lines: { fair: { pts: [[0, 30], [2, 120], [8, 210], [28, 282], [50, 342]], r: 34 },
    path: { pts: [[-12, -6], [-24, 30], [-22, 80], [-36, 130], [-40, 180], [-24, 236], [2, 278], [26, 312], [48, 350], [78, 360], [86, 372]], r: 2 },
    wash: { pts: [[34, 20], [44, 100], [50, 180], [60, 260], [80, 320], [96, 352]], r: 10 },
    lotlane: { pts: [[-40, 160], [-58, 170], [-74, 186], [-58, 204], [-38, 198]], r: 2 } },
  washEdge(x, y) { let d = 1e9; const P = this.lines.wash.pts; for (let i = 0; i < P.length - 1; i++) d = Math.min(d, segDist(x, y, P[i], P[i + 1])); return 6.5 + 1.5 * Math.sin(y / 17) - d; },
  lotStripe(x, y) { return x > -84 && x < -48 && Math.abs(((y - 150) % 6) - 3) < .25 && Math.abs(x + 66) > 3 ? 1 : 0; },
  type(x, y, D) {
    const ge = Math.sqrt(ell(x, y, 60, 372, 14, 12)), gd = (ge - 1) * 12;
    if (gd < 0) return T.GREEN;
    if (ell(x, y, 42, 366, 4, 6) < 1 || ell(x, y, 76, 386, 5, 3.5) < 1) return T.SAND;
    if (gd < 2.2) return T.FRINGE;
    if (D.path < 1.6 || D.lotlane < 1.4) return T.PATH;
    if (x > -7 && x < 7 && y > -5 && y < 6) return T.TEE;
    if (x > -86 && x < -46 && y > 148 && y < 214) return T.LOT;
    if (D.wash < 6.5 + 1.5 * Math.sin(y / 17)) return T.WASH;
    if (ell(x, y, 16, 226, 6, 10) < 1 || ell(x, y, -6, 300, 7, 5) < 1) return T.SAND;
    if (D.fair < 22) return T.FAIR;
    if (D.fair < 30 || gd < 8) return T.ROUGH;
    if (x > -10 && x < 10 && y > -8 && y < 9) return T.ROUGH;
    if (x > 66 && x < 82 && y > 140 && y < 240) return T.HARD;
    if (vnoise(x / 9 + 41, y / 9) > .76 && (x < -50 || x > 100)) return T.ROCK;
    return T.DESERT;
  },
  slope(x, y, t) { return t === T.GREEN ? [.008, .012] : null; },
  height(x, y, t) {
    let h = dune(x, y) * (t === T.DESERT || t === T.ROCK || t === T.HARD ? 1 : .3) + 1.2 * Math.sin(y / 40) * Math.cos(x / 50);
    let dw = 1e9; const P = this.lines.wash.pts; for (let i = 0; i < P.length - 1; i++) dw = Math.min(dw, segDist(x, y, P[i], P[i + 1]));
    h -= 1.6 * clamp(1 - (dw - 5) / 5, 0, 1);
    const gd = (Math.sqrt(ell(x, y, 60, 372, 14, 12)) - 1) * 12; h += 1.3 * clamp(1 - (gd - 2) / 12, 0, 1);
    if (gd < 2.5) h = 1.9 + .01 * (y - 372) + .006 * (x - 60);
    if (x > -88 && x < -44 && y > 146 && y < 216) h = .4;
    return h;
  },
  objects() {
    const o = []; let sd = 23; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    [[-80, 158, 0, 1.57], [-52, 166, 2, -1.57], [-80, 196, 4, 1.62], [-52, 206, 1, -1.5]].forEach(([x, y, v, yaw]) => o.push({ k: 'truck', x, y, h: 2.2, w: 5.5, v, yaw }));
    for (let x = -88; x <= -44; x += 4) { o.push({ k: 'fence', x: x + 2, y: 145.5, h: 2, w: 4 }); }
    [[110, 120, 7, 6], [104, 150, 6, 5], [-100, 280, 7, 6], [-96, 310, 5, 4]].forEach(([x, y, w, h]) => o.push({ k: 'mesa', x, y, w, h }));
    const P = this.lines.wash.pts; for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 3; k++) { const t = r(), x = P[i][0] + (P[i + 1][0] - P[i][0]) * t, y = P[i][1] + (P[i + 1][1] - P[i][1]) * t, sd2 = r() < .5 ? -1 : 1;
      o.push({ k: 'ledge', x: x + sd2 * (9 + r() * 2), y, w: 4 + r() * 3, h: 1.1 + r() * .6, v: 1 }); }
    for (let i = 0; i < 60; i++) { const x = -100 + r() * 220, y = -15 + r() * 410; o.push({ k: 'shrub', x, y, h: 1.2 + r() * 1.3, v: Math.floor(r() * 3), pending: true }); }
    [[-12, 10], [12, 12], [-30, 60], [28, 150], [-55, 250], [92, 300]].forEach(([x, y]) => o.push({ k: 'ocotillo', x, y, h: 2.6 + r() * .8 }));
    return o;
  },
  dress: true
}];

const CUPN = 3; // the Desert Cup is holes 0-2; Cart Dash's own holes come after
const sc2 = p => p && [p[0] * U, p[1] * U];
const HOLES = HOLES_YD.map(h0 => ({ // metric view of each hole: positions in meters, slopes unitless
  n: h0.n, name: h0.name, par: h0.par, blurb: h0.blurb, shadow: h0.shadow, golden: h0.golden, windRange: h0.windRange, cacti: h0.cacti, dress: h0.dress, src: h0,
  tee: sc2(h0.tee), pin: sc2(h0.pin), teeAim: sc2(h0.teeAim), bounds: h0.bounds.map(v => v * U),
  aims: h0.aims.map(a => ({ x: a.x * U, y: a.y * U, tag: a.tag })), hazard: { name: h0.hazard.name, x: h0.hazard.x * U, y: h0.hazard.y * U },
  bank: h0.bank && { y0: h0.bank.y0 * U, y1: h0.bank.y1 * U, k: h0.bank.k },
  slope(x, y, t) { return h0.slope.call(h0, x / U, y / U, t); }
}));
const PAL = {
  desert: hex('#c8874f'), desert2: hex('#d69c60'), desert3: hex('#b5743f'), pebble: hex('#8e5a36'),
  shrub: hex('#7d8a34'), shrubL: hex('#a3ad48'), shrubD: hex('#4f5a24'),
  rough: hex('#3f7f2a'), fair: hex('#7cbd3b'), green: hex('#9ad853'), fringe: hex('#6aae38'),
  sand: hex('#f6e6b8'), wash: hex('#cdbf9f'), washD: hex('#9a8a72'), bank: hex('#b8744a'),
  path: hex('#d9d4c8'), pathE: hex('#7c766c'), rock: hex('#a94a28'), rockL: hex('#d9703c'), rockD: hex('#6e2a1a'),
  hard: hex('#c9a271'), hardC: hex('#93704a')
};
function desertColor(x, y) {
  const n = vnoise(x / 6, y / 6), h = hash2(Math.floor(x * 2), Math.floor(y * 2));
  const cx = Math.floor(x / 3), cy = Math.floor(y / 3), hc = hash2(cx + 99, cy);
  if (hc < .14) { const ox = cx * 3 + 1.5 + (hash2(cx, cy + 7) - .5) * 1.4, oy = cy * 3 + 1.5 + (hash2(cx + 3, cy) - .5) * 1.4, d = Math.hypot(x - ox, y - oy), r = .6 + hc * 4;
    if (d < r) { const k = (x - ox) + (y - oy) * .6; return shade(k < -.2 ? PAL.shrubL : k > .3 ? PAL.shrubD : PAL.shrub, 1); }
    if (d < r + .7 && x > ox && y < oy + .4) return shade(PAL.desert3, .82); }
  if (h < .035) return shade(PAL.pebble, 1);
  return shade(n > .62 ? PAL.desert2 : n < .32 ? PAL.desert3 : PAL.desert, .94 + h * .1);
}
function distField(C, pts, maxR) {
  const f = new Float32Array(C.tw * C.th).fill(1e9);
  for (let s = 0; s < pts.length - 1; s++) { const a = pts[s], b = pts[s + 1];
    const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - maxR - C.x0) * RES)), i1 = Math.min(C.tw - 1, Math.ceil((Math.max(a[0], b[0]) + maxR - C.x0) * RES));
    const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - maxR - C.y0) * RES)), j1 = Math.min(C.th - 1, Math.ceil((Math.max(a[1], b[1]) + maxR - C.y0) * RES));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = segDist(C.x0 + (i + .5) / RES, C.y0 + (j + .5) / RES, a, b), k = j * C.tw + i; if (d < f[k]) f[k] = d; } }
  return f;
}
const courseCache = {};
function buildCourse(hi) {
  if (courseCache[hi]) return courseCache[hi];
  const h = HOLES_YD[hi], [bx0, by0, bx1, by1] = h.bounds, tw = (bx1 - bx0) * RES, th = (by1 - by0) * RES;
  const C = { hi, hole: h, x0: bx0, y0: by0, tw, th, grid: new Uint8Array(tw * th), tex: new Uint32Array(tw * th), texIn: new Uint32Array(tw * th), edge: new Uint8Array(tw * th) };
  const DF = {}; for (const k in h.lines) DF[k] = distField(C, h.lines[k].pts, h.lines[k].r);
  const D = {}, keysD = Object.keys(DF);
  for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) { const k = j * tw + i; for (const n of keysD) D[n] = DF[n][k]; C.grid[k] = h.type(bx0 + (i + .5) / RES, by0 + (j + .5) / RES, D); }
  { const raw = new Float32Array(tw * th), edge = (x, y) => clamp(Math.min(x - bx0, bx1 - x, y - by0, by1 - y) / 14, 0, 1);
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) { const x = bx0 + (i + .5) / RES, y = by0 + (j + .5) / RES; raw[j * tw + i] = h.height(x, y, C.grid[j * tw + i]) * edge(x, y); }
    const blurH = (src, R) => { const d = new Float32Array(tw * th); for (let j = 0; j < th; j++) { let acc = 0, n = 0; for (let i = 0; i <= R && i < tw; i++) { acc += src[j * tw + i]; n++; }
        for (let i = 0; i < tw; i++) { d[j * tw + i] = acc / n; const a = i - R, b = i + R + 1; if (a >= 0) { acc -= src[j * tw + a]; n--; } if (b < tw) { acc += src[j * tw + b]; n++; } } } return d; };
    const blurV = (src, R) => { const d = new Float32Array(tw * th); for (let i = 0; i < tw; i++) { let acc = 0, n = 0; for (let j = 0; j <= R && j < th; j++) { acc += src[j * tw + i]; n++; }
        for (let j = 0; j < th; j++) { d[j * tw + i] = acc / n; const a = j - R, b = j + R + 1; if (a >= 0) { acc -= src[a * tw + i]; n--; } if (b < th) { acc += src[b * tw + i]; n++; } } } return d; };
    const out = blurV(blurH(blurV(blurH(raw, 4), 4), 4), 4);
    for (let k = 0; k < tw * th; k++) if (C.grid[k] === T.GREEN || (C.grid[k] === T.PATH && h.bank)) { const x = bx0 + (k % tw + .5) / RES, y = by0 + (((k / tw) | 0) + .5) / RES; if (C.grid[k] === T.GREEN) out[k] = h.height(x, y, T.GREEN); }
    C.hgt = out; }
  TINT = h.golden ? [1.07, .93, .8] : [1, 1, 1];
  const at = (i, j) => (i < 0 || j < 0 || i >= tw || j >= th) ? T.DESERT : C.grid[j * tw + i];
  for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
    const x = bx0 + (i + .5) / RES, y = by0 + (j + .5) / RES, t = C.grid[j * tw + i], hh = hash2(i, j); let c;
    switch (t) {
      case T.FAIR: case T.TEE: c = shade(PAL.fair, (Math.floor((y + 400) / 5) % 2 ? 1.07 : .95) * (.97 + hh * .05)); break;
      case T.GREEN: c = shade(PAL.green, (Math.floor((x + y + 800) / 2.5) % 2 ? 1.04 : .98) * (.98 + hh * .04)); break;
      case T.FRINGE: c = shade(PAL.fringe, .96 + hh * .07); break;
      case T.ROUGH: c = shade(PAL.rough, .85 + vnoise(x / 2, y / 2) * .22 + hh * .06); break;
      case T.SAND: c = shade(PAL.sand, (Math.floor((x * 1.5 + y * .5) * 2) % 3 === 0 ? .93 : 1) * (.98 + hh * .04)); break;
      case T.HARD: { const cr = vnoise(x * 1.3, y * 1.3), cr2 = Math.abs(cr - .5) < .03 || Math.abs(vnoise(x * .9 + 9, y * .9) - .5) < .025;
        c = cr2 ? shade(PAL.hardC, 1) : shade(PAL.hard, .94 + hh * .08); break; }
      case T.WASH: { const wc = 71 + .18 * x + 3 * Math.sin(x / 11), ww = 7.5 + 2 * Math.sin(x / 6 + 1), e = h.washEdge ? h.washEdge(x, y) : ww - Math.abs(y - wc);
        c = e < 1.1 ? shade(PAL.bank, .9 + hh * .15) : hh < .14 ? shade(PAL.washD, 1) : hh > .98 ? shade(PAL.pebble, 1.1) : shade(PAL.wash, .95 + vnoise(x / 3, y) * .1); break; }
      case T.PATH: { const edge = at(i - 1, j) !== T.PATH || at(i + 1, j) !== T.PATH || at(i, j - 1) !== T.PATH || at(i, j + 1) !== T.PATH;
        const bank = h.bank && y > h.bank.y0 && y < h.bank.y1; c = edge ? shade(PAL.pathE, 1) : shade(PAL.path, (bank ? (Math.floor(y) % 3 ? .9 : .82) : .97) + hh * .05); break; }
      case T.ROCK: { const n0 = vnoise(x / 7 + 30, y / 7), gx = vnoise(x / 7 + 30.2, y / 7) - n0, gy = vnoise(x / 7 + 30, y / 7 + .2) - n0, k = -gx + gy * .5;
        c = shade(k > .004 ? PAL.rockL : k < -.004 ? PAL.rockD : PAL.rock, (Math.floor(y * 2) % 3 === 0 ? .88 : 1) * (.95 + hh * .08)); break; }
      case T.LOT: { const stripe = h.lotStripe ? h.lotStripe(x, y) : (Math.abs(((y - 283) % 6) - 3) < .25 && x < -121) ? 1 : 0, crack = Math.abs(vnoise(x * .8, y * .8) - .5) < .02;
        c = stripe ? shade(hex('#e8d890'), .9) : crack ? shade(hex('#2e2a30'), 1) : shade(hex('#55505a'), .92 + hh * .1 + vnoise(x / 4, y / 4) * .1); break; }
      default: c = desertColor(x, y);
    }
    const grass = t === T.FAIR || t === T.ROUGH || t === T.FRINGE || t === T.TEE || t === T.GREEN, c0 = c;
    if (grass) { const n = [at(i - 1, j), at(i + 1, j), at(i, j - 1), at(i, j + 1)];
      if (n.some(v => v === T.DESERT || v === T.ROCK || v === T.WASH || v === T.HARD)) c = shade(hex('#33601d'), 1);
      else if (t === T.GREEN && n.some(v => v !== T.GREEN)) c = shade(hex('#4f8f2c'), 1);
      else if (t === T.FAIR && n.some(v => v === T.ROUGH)) c = shade(PAL.fair, .86); }
    if (t === T.SAND && [at(i - 1, j), at(i, j + 1), at(i + 1, j)].some(v => v !== T.SAND)) c = shade(hex('#b89a62'), 1);
    { // hillshade: low west-southwest sun, so slopes read at gameplay zoom
      const hg = C.hgt, i0 = Math.max(0, i - 1), i1 = Math.min(tw - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(th - 1, j + 1);
      const dx = (hg[j * tw + i1] - hg[j * tw + i0]) * RES / (i1 - i0), dy = (hg[j1 * tw + i] - hg[j0 * tw + i]) * RES / (j1 - j0);
      const k = clamp(1 + (dx * .93 + dy * .36) * 2.4, .58, 1.42), cr = c & 255, cg = (c >> 8) & 255, cb = (c >> 16) & 255;
      c = rgb(cr * k, cg * k, cb * (k * .9 + .1));
      if (c0 !== c) { const r0 = c0 & 255, g0 = (c0 >> 8) & 255, b0 = (c0 >> 16) & 255; C.texIn[j * tw + i] = rgb(r0 * k, g0 * k, b0 * (k * .9 + .1));
        let e = 0; [at(i - 1, j), at(i + 1, j), at(i, j - 1), at(i, j + 1)].forEach((v, q) => { if (v !== t) e |= 1 << q; }); C.edge[j * tw + i] = e || 15; } else C.texIn[j * tw + i] = c; }
    C.tex[j * tw + i] = c;
  }
  // billboards
  const objs = h.objects(); let seed = 7 + hi * 1000;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tAt = (x, y) => { const i = Math.floor((x - bx0) * RES), j = Math.floor((y - by0) * RES); return (i < 0 || j < 0 || i >= tw || j >= th) ? 255 : C.grid[j * tw + i]; };
  let made = 0;
  for (let k = 0; made < h.cacti && k < 9000; k++) {
    const x = bx0 + 3 + rnd() * (bx1 - bx0 - 6), y = by0 + 3 + rnd() * (by1 - by0 - 6);
    if (tAt(x, y) !== T.DESERT || [[3, 0], [-3, 0], [0, 3], [0, -3]].some(([a, b]) => tAt(x + a, y + b) !== T.DESERT && tAt(x + a, y + b) !== T.ROCK)) continue;
    if (objs.some(o => Math.hypot(o.x - x, o.y - y) < 7)) continue;
    if (rnd() < .72) objs.push({ k: 'cactus', x, y, h: 4.2 + rnd() * 3.2, v: Math.floor(rnd() * 3) }); else objs.push({ k: 'rock', x, y, h: 1.2 + rnd() * 1.2, v: Math.floor(rnd() * 2) });
    made++;
  }
  for (let y = by0 + 6; y < by1; y += 16) objs.push({ k: 'stake', x: bx0 + .6, y, h: 1.1 }, { k: 'stake', x: bx1 - .6, y, h: 1.1 });
  const tx = h.tee[0], ty = h.tee[1];
  void tx; void ty;
  for (let i = objs.length - 1; i >= 0; i--) if (objs[i].pending) { const t = tAt(objs[i].x, objs[i].y); if (t !== T.DESERT || objs.some(q => q !== objs[i] && q.k === 'cactus' && Math.hypot(q.x - objs[i].x, q.y - objs[i].y) < 3)) objs.splice(i, 1); }
  // publish in meters: grid/texture arrays are unchanged, only their coordinates and heights are relabeled
  C.hole = HOLES[hi]; C.x0 = bx0 * U; C.y0 = by0 * U; C.res = TPM; for (let k = 0; k < C.hgt.length; k++) C.hgt[k] *= U;
  objs.forEach(o => { o.x *= U; o.y *= U; for (const f of ['h', 'w', 'r', 'low', 'top']) if (o[f] != null) o[f] *= U; });
  { // reference-sized props (meters): a 1.8 m adult, a 2.4 m cart, 0.3 m tee blocks, saguaros of every age
    const Hm = HOLES[hi], tee = Hm.tee, ta = Hm.teeAim, F = norm(ta[0] - tee[0], ta[1] - tee[1]), Rt = [F[1], -F[0]], at = (r, f) => [tee[0] + Rt[0] * r + F[0] * f, tee[1] + Rt[1] * r + F[1] * f];
    C.teeF = F; C.teeR = Rt; C.teeAt = at;
    for (const sd of [-2.6, 2.6]) { const [x, y] = at(sd, .5); objs.push({ k: 'marker', x, y, h: .3, w: .36 }); }
    const ty = Math.atan2(F[0], F[1]); [[-6.7, 11.5, 0, -1.45], [-9.6, 15.2, 1, -1.2]].forEach(([r, f, v, hd]) => { const [x, y] = at(r, f); objs.push({ k: 'cart', x, y, h: CART.h, w: CART.len, v, yaw: ty + hd }); });
    objs.forEach(o => { if (o.k === 'cactus') o.h = 2.4 + hash2(Math.floor(o.x * 7), Math.floor(o.y * 7)) ** 1.7 * 8.6; // 2.4 m youngsters to 11 m old-timers
      else if (o.k === 'truck') { o.h = 1.9; o.w = 5.6; } else if (o.k === 'cart') { o.h = CART.h; o.w = CART.len; } else if (o.k === 'stake') o.h = 1; }); }
  try { C.lights = holeLights(HOLES[hi], C); for (const L of C.lights) objs.push({ k: 'tower', x: L.x, y: L.y, h: 20, w: 3.1 }); } catch (e) { C.lights = []; }
  objs.forEach(o => o.gz = gzC(C, o.x, o.y)); C.objs = objs; C.col = objs.filter(o => o.k === 'cactus' || o.k === 'tree' || o.k === 'mesa');
  // minimap
  const mkMap = (mxW, mxH) => { const sc = Math.min(mxW / tw, mxH / th), mw = Math.round(tw * sc), mh = Math.round(th * sc), [mm, mc] = cv(mw, mh), md = mc.createImageData(mw, mh), m32 = new Uint32Array(md.data.buffer);
    for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) m32[(mh - 1 - j) * mw + i] = C.tex[Math.min(th - 1, Math.floor(j / sc)) * tw + Math.min(tw - 1, Math.floor(i / sc))];
    mc.putImageData(md, 0, 0); return { mm, mw, mh }; };
  { const a = mkMap(48, 104), b = mkMap(78, 146); C.mm = a.mm; C.mmW = a.mw; C.mmH = a.mh; C.mmBig = b; }
  C.playable = []; for (let k = 0; k < tw * th; k++) { const t = C.grid[k]; if (t === T.ROUGH || t === T.FAIR || t === T.FRINGE || t === T.WASH || t === T.HARD) C.playable.push(k); }
  TINT = [1, 1, 1];
  return (courseCache[hi] = C);
}
function gzC(C, x, y) { // bilinear terrain height in meters
  const fx = (x - C.x0) * TPM - .5, fy = (y - C.y0) * TPM - .5, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, tw = C.tw, th = C.th, H = C.hgt;
  const g = (a, b) => (a < 0 || b < 0 || a >= tw || b >= th) ? 0 : H[b * tw + a];
  return lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), v);
}
function gradC(C, x, y) { const e = .55; return [(gzC(C, x + e, y) - gzC(C, x - e, y)) / (2 * e), (gzC(C, x, y + e) - gzC(C, x, y - e)) / (2 * e)]; }
function typeAtC(C, x, y) { const i = Math.floor((x - C.x0) * TPM), j = Math.floor((y - C.y0) * TPM); if (i < 0 || j < 0 || i >= C.tw || j >= C.th) return T.OB; return C.grid[j * C.tw + i]; }
function makeDesertTile() { const a = new Uint32Array(128 * 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) a[j * 128 + i] = desertColor(i / RES + 500, j / RES + 500); return a; }
function reliefSpot(C, x, y) { // nearest playable spot, no nearer the hole
  const pin = C.hole.pin, d0 = Math.hypot(pin[0] - x, pin[1] - y); let best = -1, bd = 1e18, any = -1, ad = 1e18;
  for (const k of C.playable) { const px = C.x0 + (k % C.tw + .5) / TPM, py = C.y0 + (((k / C.tw) | 0) + .5) / TPM, dd = (px - x) ** 2 + (py - y) ** 2;
    if (dd < ad) { ad = dd; any = k; } if (dd < bd && Math.hypot(pin[0] - px, pin[1] - py) >= d0 - yd(.5)) { bd = dd; best = k; } }
  const k = best >= 0 ? best : any; return [C.x0 + (k % C.tw + .5) / TPM, C.y0 + (((k / C.tw) | 0) + .5) / TPM];
}

/* ---------- ball physics (shared by play, estimates and CPU) ---------- */
function newBall(x, y) { return { skLanded: false, soft: false, x, y, z: 0, vx: 0, vy: 0, vz: 0, ax: 0, ay: 0, g: GRAV, mode: 'rest', keep: .1, t: 0, trail: null, hit: null, hitSet: null, land: null, lipped: false, banked: false, sx: x, sy: y }; }
function launchBall(b, shot, w, C = COURSE) {
  if (w && shot.special === 'steady-line') w = { x: w.x * .15, y: w.y * .15 };
  b.sp = shot.special || null; b.luckyDone = false; b.greenHit = false;
  const dx = Math.sin(shot.yaw), dy = Math.cos(shot.yaw); b.t = 0; b.sx = b.x; b.sy = b.y; b.hit = null; b.hitSet = new Set(); b.land = null; b.banked = false; b.lipped = false; b.z = gzC(C, b.x, b.y); b.spin = shot.spin || 0; b.spinPow = shot.spinPow || 0; b.spun = false;
  if (shot.putt) { Object.assign(b, { vx: dx * shot.v0, vy: dy * shot.v0, vz: 0, ax: 0, ay: 0, mode: 'roll', land: [b.x, b.y] }); return; }
  const vh = shot.carry / shot.T, a = 2 * shot.curve / (shot.T * shot.T);
  Object.assign(b, { vx: dx * vh, vy: dy * vh, vz: 4 * shot.apex / shot.T, g: 8 * shot.apex / (shot.T * shot.T), ax: (w ? w.x : 0) + dy * a, ay: (w ? w.y : 0) - dx * a, keep: shot.keep, mode: 'air' });
}
function groundContact(b, C, ev) {
  const t = typeAtC(C, b.x, b.y); if (t === T.OB) { b.mode = 'rest'; return; }
  const S = SURF[t], h = C.hole, bk = h.bank;
  if (t === T.PATH && bk && !b.banked && b.y > bk.y0 && b.y < bk.y1) {
    if (!b.land) b.land = [b.x, b.y]; const sp = Math.hypot(b.vx, b.vy), k = norm(h.pin[0] - b.x, h.pin[1] - b.y);
    b.vx = k[0] * sp * bk.k; b.vy = k[1] * sp * bk.k; b.vz = Math.max(Math.abs(b.vz) * .5, yd(2)); b.banked = true; b.mode = 'hop'; ev && ev('bank');
    if (b.sp === 'lucky-kick' && !b.luckyDone) { b.luckyDone = true; b.vx *= 1.3; b.vy *= 1.3; b.vz += yd(1.2); ev && ev('lucky'); } return;
  }
  const roller = b.sp === 'heavy-roller' && b.mode === 'air' && (t === T.FAIR || t === T.HARD || t === T.TEE) ? 1.12 : 1, green = (t === T.GREEN || t === T.FRINGE) && b.sp === 'planned-that' && !b.greenHit ? 1.6 : 1; if (t === T.GREEN || t === T.FRINGE) b.greenHit = true;
  let k = Math.min(.97, (b.mode === 'air' ? (b.hit ? .2 : b.keep) * S.keep : .85) * roller * green); if (green > 1) k = Math.max(k, .5); const vin = Math.abs(b.vz), first = b.mode === 'air';
  if (b.soft) k *= first ? .42 : .7; // Cart Dash Soft Landing: less bounce and rollout
  b.vx *= k; b.vy *= k; b.vz = Math.abs(b.vz) * S.b * (b.mode === 'air' ? .35 : .5);
  if (first && b.spin && !b.hit && t !== T.SAND) { const sp = Math.hypot(b.vx, b.vy) || 1, dx = b.vx / sp, dy = b.vy / sp, add = b.spin * b.spinPow * (t === T.GREEN || t === T.FRINGE ? 1 : .6); b.vx += dx * add; b.vy += dy * add; b.spun = true; ev && ev(b.spin < 0 ? 'backspin' : 'topspin'); }
  { const gr = gradC(C, b.x, b.y), kick = vin * (first ? .45 : .3); b.vx -= gr[0] * kick; b.vy -= gr[1] * kick; }
  if (t === T.PATH && b.sp === 'lucky-kick' && !b.luckyDone) { b.luckyDone = true; const sp = Math.hypot(b.vx, b.vy) || 1; b.vx *= Math.max(1.8, yd(6) / sp); b.vy *= Math.max(1.8, yd(6) / sp); b.vz = Math.max(b.vz, yd(2.5)); b.mode = 'hop'; ev && ev('lucky'); }
  if (b.track) b.bounces = (b.bounces || []).concat([[b.x, b.y, t]]);
  if (!b.land) b.land = [b.x, b.y]; if (t === T.PATH) b.pathHit = true;
  ev && ev(t === T.SAND ? 'sand' : t === T.PATH ? 'path' : t === T.HARD || t === T.LOT ? 'clack' : 'land');
  if (b.vz > yd(.8)) b.mode = 'hop'; else { b.vz = 0; b.mode = 'roll'; }
}
function cupCheck(b, C, ev) {
  const pin = C.hole.pin, d = Math.hypot(b.x - pin[0], b.y - pin[1]) / U; if (b.z - gzC(C, b.x, b.y) > yd(.2)) return false; const sp = Math.hypot(b.vx, b.vy) / U; // compared in yards
  if (d < .068 && sp < 1.9 * (1 - (d / .068) ** 2 * .45)) { b.mode = 'cup'; b.x = pin[0]; b.y = pin[1]; b.vx = b.vy = 0; b.z = gzC(C, b.x, b.y); return true; }
  if (d < .1 && !b.lipped && sp >= 1) { // caught the edge
    { if (d < .068 || sp > 1.5) { b.lipped = true; const a = (b.x - pin[0]) * b.vy - (b.y - pin[1]) * b.vx > 0 ? 1 : -1, ang = a * (.5 + Math.min(.6, sp * .08)), c = Math.cos(ang), s = Math.sin(ang);
      [b.vx, b.vy] = [(b.vx * c - b.vy * s) * .55, (b.vx * s + b.vy * c) * .55]; b.lipOut = true; ev && ev('lip'); } }
  }
  return false;
}
function stepBall(b, dt, C, ev) {
  b.t += dt;
  if (b.mode === 'air') {
    b.vx += b.ax * dt; b.vy += b.ay * dt; b.vz -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.trail && b.trail.length < 1500) b.trail.push([b.x, b.y, b.z]);
    for (const o of C.col) { const dx = o.x - b.x, dy = o.y - b.y; if (dx > 2.8 || dx < -2.8 || dy > 2.8 || dy < -2.8 || b.hitSet.has(o)) continue;
      const oz = b.z - (o.gz || 0);
      if (o.k === 'cactus' && oz < o.h * .95 && dx * dx + dy * dy < .3) { b.hitSet.add(o); b.hit = 'cactus'; b.vx *= -.12; b.vy *= -.12; b.vz = Math.min(b.vz, 0); b.ax = b.ay = 0; ev && ev('cactus'); }
      else if (o.k === 'tree' && oz > o.low && oz < o.top && dx * dx + dy * dy < o.r * o.r) { b.hitSet.add(o); b.hit = 'tree'; b.vx *= .22; b.vy *= .22; b.vz = Math.min(b.vz, 0) * .3; b.ax = b.ay = 0; ev && ev('tree'); }
      else if (o.k === 'mesa' && oz < o.h && Math.abs(dx) < o.w / 2 && Math.abs(dy) < o.w / 2) { b.hitSet.add(o); b.hit = 'mesa'; b.vx *= -.3; b.vy *= -.3; b.vz = Math.min(b.vz, 0); b.ax = b.ay = 0; ev && ev('mesa'); } }
    const g0 = gzC(C, b.x, b.y); if (b.z <= g0 && b.t > .05) { b.z = g0; groundContact(b, C, ev); if (b.mode !== 'rest') cupCheck(b, C, ev); }
  } else if (b.mode === 'hop') {
    b.vz -= GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    const g1 = gzC(C, b.x, b.y); if (b.z <= g1) { b.z = g1; groundContact(b, C, ev); }
    if (b.mode !== 'rest') cupCheck(b, C, ev);
  } else if (b.mode === 'roll') {
    const t = typeAtC(C, b.x, b.y); if (t === T.OB) { b.mode = 'rest'; return; }
    const S0 = SURF[t], S = (b.sp === 'heavy-roller' && (t === T.FAIR || t === T.HARD)) || (b.sp === 'planned-that' && (t === T.GREEN || t === T.FRINGE)) ? Object.assign({}, S0, { dec: S0.dec * (b.sp === 'heavy-roller' ? .85 : .7) }) : S0, s = C.hole.slope(b.x, b.y, t) || gradC(C, b.x, b.y);
    if (b.track && (b.track.length === 0 || Math.hypot(b.x - b.track[b.track.length - 1][0], b.y - b.track[b.track.length - 1][1]) > .55)) b.track.push([b.x, b.y]);
    if (s) { b.vx -= s[0] * GRAV * .9 * dt; b.vy -= s[1] * GRAV * .9 * dt; }
    const sp = Math.hypot(b.vx, b.vy), ns = Math.max(0, sp - S.dec * dt); if (sp > 0) { b.vx *= ns / sp; b.vy *= ns / sp; }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z = gzC(C, b.x, b.y);
    if (cupCheck(b, C, ev)) return;
    if (ns < yd(.035) && (!s || Math.hypot(s[0], s[1]) * GRAV * .9 < S.dec * .95)) { b.vx = b.vy = 0; b.mode = 'rest'; }
  }
}
function runBall(b, C, dt, ev, maxT = 40) { while (b.mode !== 'rest' && b.mode !== 'cup' && b.t < maxT) stepBall(b, dt, C, ev); if (b.mode !== 'cup') b.mode = 'rest'; return b; }

/* ---------- shot model: ratings drive it ---------- */
const powerMult = g => 1 + (g.power - 7) * .035;
/* signature specials: one charge per Desert Cup; the golfer's normal stats stay active */
const SPECIAL = {
  'heavy-roller': { col: '#ffb04a', ok: (p, k) => k === 'full' && p.club <= 1 ? null : 'Driver or hybrid only' },
  'steady-line': { col: '#7dd8ff', ok: (p, k) => k !== 'putt' ? null : 'Not for putts' },
  'send-it': { col: '#ff5a2a', ok: (p, k) => k === 'full' ? null : 'Full shots only' },
  'picture-perfect': { col: '#ffe680', ok: (p, k) => k !== 'putt' && p.club >= 2 ? null : 'Iron or wedge only' },
  'sand-wizard': { col: '#f6e6b8', ok: (p, k) => p.lie === T.SAND && k !== 'putt' ? null : 'Bunker shots only' },
  'planned-that': { col: '#7dff6a', ok: (p, k) => p.lie === T.ROUGH && p.club === WG ? null : 'Wedge from the rough only' },
  'tilt-meter': { col: '#ff6a5a', ok: () => null },
  'lucky-kick': { col: '#ffd23f', ok: (p, k) => k !== 'putt' ? null : 'Not for putts' },
  'dialed-in': { col: '#ff8a5a', ok: (p, k) => k !== 'putt' ? null : 'Not for putts' },
  'clutch-mode': { col: '#c9a8ff', ok: (p, k) => k === 'putt' ? null : 'Putts only' }
};
const spId = p => p && p.g && p.g.special ? p.g.special.id : null;
function specialBlock(p, kind = shotKind(p)) { if (!p || !spId(p)) return 'No special'; if (p.specialUsed) return 'Used this Cup'; return SPECIAL[spId(p)].ok(p, kind); }
const armed = (p, id) => !!(p && p.armed && spId(p) === id);
function lieCarry(g, lie) { return lie === T.SAND ? .6 + .03 * g.shortGame : (SURF[lie] || SURF[2]).lie; }
function shotKind(p, club = p.club, tgt = G.tgt) { return club === PT ? 'putt' : club === WG && tgt <= CHIP_MAX + .01 && p.lie !== T.SAND ? 'chip' : 'full'; }
function carryMax(p, club = p.club, kind = shotKind(p, club), low = p.low) {
  if (kind === 'putt') return G.puttMax; const lc = armed(p, 'sand-wizard') && p.lie === T.SAND ? .92 : lieCarry(p.g, p.lie);
  if (armed(p, 'send-it') && kind === 'full') return CLUBS[club].carry * powerMult(p.g) * lc * (low ? .75 : 1) * 1.15;
  if (kind === 'chip') return CHIP_MAX * lc;
  return CLUBS[club].carry * powerMult(p.g) * lc * (low ? .75 : 1);
}
function zoneRating(p, kind) { if (kind === 'putt') return p.g.putting; if (kind === 'chip' || p.lie === T.SAND || (p.club === WG && pinDistP(p) <= yd(100))) return p.g.shortGame; return p.g.accuracy; }
function zoneW(p, kind) { const r = zoneRating(p, kind), base = (.05 + .011 * r) * (kind === 'full' ? 1 : 1.25) * (armed(p, 'send-it') ? .7 : 1) * (armed(p, 'sand-wizard') ? 1.8 : 1);
  const dsh = p.dashSteady ? 1.35 : 1;
  const itm = dsh * (kind === 'full' && settings.optItems !== false ? (p.hazy > 0 ? .85 : 1) * (p.focus > 0 ? 1.3 : 1) : 1); // HAZY SWING narrows 15%, FOCUS widens 30% (full swings only)
  if (kind === 'putt') return base; return itm * base * (p.lie === T.SAND ? .55 + .045 * p.g.shortGame : (SURF[p.lie] || SURF[2]).zone); }
function shotParams(p, kind, P, low) {
  const c = CLUBS[p.club], max = carryMax(p, p.club, kind, low), carry = max * P;
  if (kind === 'chip') return low ? { carry, T: 1.6 * (.6 + .4 * P), apex: yd(1.2), keep: .42 } : { carry, T: 2.6 * (.5 + .5 * P), apex: yd(9) * (.45 + .55 * P), keep: .16 };
  if (low) return { carry, T: c.T * (.45 + .55 * P) * .62, apex: yd(Math.min(1.9, 1 + toYd(carry) * .006)), keep: Math.max(.4, c.keep * 3) };
  if (armed(p, 'heavy-roller') && p.club <= 1 && kind === 'full') return { carry, T: c.T * (.45 + .55 * P) * .9, apex: c.apex * (.3 + .7 * P) * .5, keep: c.keep * 1.08 };
  return { carry, T: c.T * (.45 + .55 * P), apex: c.apex * (.3 + .7 * P) * (p.lie === T.SAND ? (armed(p, 'sand-wizard') ? 1.7 : 1.1) : 1), keep: c.keep };
}
function resolveShot(p, kind, P, e, yaw, det) {
  const R = det ? () => 0 : gauss, r = zoneRating(p, kind), w = zoneW(p, kind), ae = Math.abs(e), ex = Math.max(0, ae - w), sg = e < 0 ? -1 : 1, miss = 1.35 - .05 * r;
  if (kind === 'putt') {
    const D = G.puttMax * P * (1 + R() * (.035 + (10 - r) * .01)) * (1 - ex * .5), ang = ae <= w ? e / w * (1.6 - .1 * r) * DEG : sg * ((1.6 - .1 * r) + ex * 8 * miss) * DEG;
    let v0 = Math.sqrt(2 * SURF[T.GREEN].dec * Math.max(yd(.05), D)); if (p.lie !== T.GREEN) v0 *= Math.sqrt(SURF[p.lie].dec / SURF[T.GREEN].dec) * .7 + .3;
    return { putt: true, yaw: yaw + ang, v0, tag: !det && ae <= w * .25 ? 'PURE' : '', special: p.armed ? spId(p) : null };
  }
  const sp = shotParams(p, kind, P, p.low); let carry = sp.carry * (1 + R() * (kind === 'chip' ? .085 - r * .004 : .055 - r * .003)), ang, curve = 0, tag = '';
  const inA = 2.6 - .18 * r;
  const k = kind === 'chip' ? .6 : 1;
  if (ae <= w) { ang = e / w * inA * DEG * k; if (ae < w * .25) tag = 'PURE'; }
  else { ang = sg * (inA + ex * 14 * miss) * DEG * k; curve = sg * ex * carry * .15 * miss * k; carry *= 1 - ex * .3; tag = ex > .1 ? (sg > 0 ? 'SLICE' : 'HOOK') : ''; }
  if (ae > .92) { carry *= .45; ang = sg * 20 * DEG; curve = 0; tag = 'SHANK'; }
  const out = { yaw: yaw + ang, carry: Math.max(yd(1.5), carry), T: sp.T, apex: sp.apex, curve, keep: sp.keep * (1 + R() * .22), tag: det ? '' : tag, special: p.armed ? spId(p) : null };
  if (out.special === 'picture-perfect') { out.spin = -1; out.spinPow = spinPower(p) * (ae <= w ? 1.8 : 1); }
  return out;
}
function puttMaxFor(d) { return yd([4, 8, 14, 24, 40].find(m => m >= toYd(d) * 1.35) || 60); }

/* ---------- tournament state ---------- */
const G = { players: [], holeIdx: 0, winds: [], cur: -1, phase: 'idle', ff: false, banner: null, fly: 0, cpu: null, order: [], po: null, winner: -1, practice: null, speed: 1, auto: false, mute: false, tgt: yd(100), aim: 0, puttMax: yd(8), relief: null, debug: {} };
let COURSE = null;
const hole = () => HOLES[G.holeIdx];
const curP = () => G.players[G.cur];
const pinDistP = p => Math.hypot(hole().pin[0] - p.x, hole().pin[1] - p.y);
const typeAt = (x, y) => typeAtC(COURSE, x, y);
const activeIdx = () => G.po ? G.po.alive.slice() : G.players.map((_, i) => i);
const regTotal = p => p.scores.reduce((a, b) => a + (b || 0), 0);
const parThru = n => HOLES.slice(0, Math.min(n, CUPN)).reduce((a, h) => a + h.par, 0);
function newPlayer(s) { return { name: s.name, human: s.human, num: s.num, scores: [], pens: [], po: [], strokes: 0, penNow: 0, holed: false, teed: false, x: 0, y: 0, lie: T.TEE, prevX: 0, prevY: 0, prevLie: T.TEE, club: 0, low: false, specialUsed: false, armed: false, g: ROSTER.find(r => r.name === s.name) }; }
function randWinds() { return liveWinds() || HOLES.map(h => ({ mph: Math.round(h.windRange[0] + Math.random() * (h.windRange[1] - h.windRange[0])), dir: Math.random() * Math.PI * 2 })); }
const wind = () => { const w = G.winds[G.holeIdx] || { mph: 0, dir: 0 }; return { x: Math.sin(w.dir) * w.mph * WIND_K, y: Math.cos(w.dir) * w.mph * WIND_K, mph: w.mph, dir: w.dir }; };

function startTournament(slots) {
  G.practice = null; G.mode = null; G.ring = null; G.calib = false; document.body.classList.remove('calib'); $('#bReset').hidden = true; G.backlotDone = false; G.lotTime = null; G.saidCount = {}; G.players = slots.map(newPlayer); G.holeIdx = 0; G.po = null; G.winner = -1; G.winds = randWinds(); G.order = G.players.map((_, i) => i);
  startHole();
}
function prevScore(p) { if (G.po) return G.po.round === 1 ? p.scores[2] : p.po[G.po.round - 2]; return p.scores[G.holeIdx - 1]; }
function startHole() {
  COURSE = buildCourse(G.holeIdx); const act = activeIdx();
  G.voiced = new Set(); act.forEach(i => { const p = G.players[i]; p.scr = false; p.strokes = 0; p.penNow = 0; p.holed = false; p.teed = false; [p.x, p.y] = hole().tee; p.lie = T.TEE; p.prevX = p.x; p.prevY = p.y; p.prevLie = T.TEE; });
  G.players.forEach((p, i) => { if (!act.includes(i)) p.holed = true; });
  if (G.holeIdx > 0 || G.po) G.order = G.order.filter(i => act.includes(i)).sort((a, b) => prevScore(G.players[a]) - prevScore(G.players[b])); // stable: ties keep order
  else G.order = act.slice();
  G.cur = -1; G.relief = null; G.banner = null; beginFlyover(); show('game'); layout(); saveTournament();
}
function saveTournament() {
  if (G.practice || G.mode === 'rings' || G.mode === 'dash') return;
  store.set(TKEY, { v: 2, backlotDone: !!G.backlotDone, lotTime: G.lotTime || null, holeIdx: G.holeIdx, winds: G.winds, order: G.order, po: G.po, done: G.phase === 'holeDone', next: G.next || null,
    players: G.players.map(p => ({ name: p.name, human: p.human, num: p.num, specialUsed: !!p.specialUsed, item: p.item || null, hazy: p.hazy || 0, focus: p.focus || 0, scores: p.scores, pens: p.pens, po: p.po, strokes: p.strokes, penNow: p.penNow, holed: p.holed, teed: p.teed, x: p.x, y: p.y, lie: p.lie, prevX: p.prevX, prevY: p.prevY, prevLie: p.prevLie })) });
}
function resumeTournament(s) {
  G.practice = null; G.players = s.players.map(q => Object.assign(newPlayer(q), q, { g: ROSTER.find(r => r.name === q.name), club: 0, low: false, armed: false }));
  G.holeIdx = s.holeIdx; G.winds = s.winds; G.order = s.order; G.po = s.po; G.winner = -1; G.next = s.next; G.backlotDone = !!s.backlotDone; G.lotTime = s.lotTime; COURSE = buildCourse(G.holeIdx);
  if (s.done) { G.phase = 'holeDone'; showHoleScreen(); return; }
  show('game'); layout(); G.cur = -1; G.relief = null; beginFlyover(true);
}

/* ---------- camera ---------- */
const cam = { x: 0, y: -10, z: 6, yaw: 0, pitch: .3, f: FOCAL }, camT = { x: 0, y: -10, z: 6, yaw: 0, pitch: .3, f: FOCAL };
let frame = { e: .23, f: 880, yb: 225 }, B = null;
/* Shot camera: behind the ball on the aim line, which puts it behind and a little right of the golfer (he stands left of the ball).
   Its distance is set so the golfer's rear sheet lands at exactly 1:1 (one sheet pixel = one screen pixel); the elevation is solved so
   the target sits high in the frame. Everything else (carts, flags, terrain, shadows) goes through the same projection. */
const RIG = { full: { f: 880, yb: 225, yt: 66 }, chip: { f: 520, yb: 225, yt: 70 }, putt: { f: 440, yb: 222, yt: 100 } };
function rigDist(f, yb) { return f * MPR / Math.cos(Math.atan((yb - HC0) / f)); } // camera-to-ball distance that gives sheet scale 1
function solveFrame(D, kind, x = 0, y = 0, yaw = 0) {
  const R = RIG[kind] || RIG.full, f = R.f, Dist = rigDist(f, R.yb), off = Math.atan((R.yb - HC0) / f), F = [Math.sin(yaw), Math.cos(yaw)];
  const g0 = COURSE ? gz(x, y) : 0, dz = COURSE ? gz(x + F[0] * D, y + F[1] * D) - g0 : 0; let best = null;
  for (let e = 5 * DEG; e <= 58 * DEG; e += .25 * DEG) { const hc = Dist * Math.sin(e), Bk = Dist * Math.cos(e);
    if (COURSE && gz(x - F[0] * Bk, y - F[1] * Bk) + 1.4 > g0 + hc) continue; // keep the lens above the ground behind the ball
    const pitch = e - off, yT = HC0 + f * Math.tan(Math.atan2(hc - dz, Bk + D) - pitch), err = Math.abs(yT - R.yt) + (yT < 26 ? 400 : 0);
    if (!best || err < best.err) best = { e, err, f, yb: R.yb, Dist, hc, back: Bk, pitch }; }
  return best || { e: 20 * DEG, f, yb: R.yb, Dist, hc: Dist * Math.sin(20 * DEG), back: Dist * Math.cos(20 * DEG), pitch: 20 * DEG - off };
}
function frameFor(p) { const k = shotKind(p); frame = solveFrame(k === 'putt' ? clamp(G.tgt, 1.5, 40) : clamp(Math.max(G.tgt, 20), 20, 260), k, p.x, p.y, G.aim); }
function aimCamTarget(snap) {
  const p = curP(); if (!p) return; const F = [Math.sin(G.aim), Math.cos(G.aim)];
  Object.assign(camT, { x: p.x - F[0] * frame.back, y: p.y - F[1] * frame.back, z: frame.hc + gz(p.x, p.y), yaw: G.aim, pitch: frame.pitch, f: frame.f }); if (snap) Object.assign(cam, camT);
}
function basis() { const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch); B = { d: [sy * cp, cy * cp, -sp], r: [cy, -sy, 0], u: [sy * sp, cy * sp, cp] }; }
function proj(x, y, z) { const rx = x - cam.x, ry = y - cam.y, rz = z - cam.z, zc = rx * B.d[0] + ry * B.d[1] + rz * B.d[2]; if (zc < .3) return null;
  const xc = rx * B.r[0] + ry * B.r[1], yc = rx * B.u[0] + ry * B.u[1] + rz * B.u[2]; return { x: W / 2 + cam.f * xc / zc, y: HC - cam.f * yc / zc, s: cam.f / zc, z: zc }; }
const gz = (x, y) => gzC(COURSE, x, y);
function projG(x, y, dz = 0) { return proj(x, y, gz(x, y) + dz); }
function unproj(sx, sy, h0 = 0) { const v = (sy - HC) / cam.f, hx = (sx - W / 2) / cam.f, dx = B.d[0] - B.u[0] * v + B.r[0] * hx, dy = B.d[1] - B.u[1] * v + B.r[1] * hx, dz = B.d[2] - B.u[2] * v;
  if (dz >= -1e-4) return null; let t = (h0 - cam.z) / dz; for (let k = 0; k < 3; k++) { const h = gz(cam.x + dx * t, cam.y + dy * t); t = (h - cam.z) / dz; } return [cam.x + dx * t, cam.y + dy * t]; }

/* ---------- pixel art ---------- */
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function makeSaguaro(v) {
  const [c, x] = cv(22, 50), D = '#24532c', M = '#3b8444', L = '#86cc70', R = '#2d6634';
  const col = (px, py, w, h) => { x.fillStyle = M; x.fillRect(px, py, w, h); x.fillStyle = L; x.fillRect(px, py + 1, 1, h - 1); x.fillStyle = R; x.fillRect(px + w - 2, py + 1, 2, h - 1); x.fillStyle = D; x.fillRect(px + w - 1, py + 2, 1, h - 2);
    for (let r = px + 2; r < px + w - 2; r += 2) { x.fillStyle = 'rgba(20,60,25,.35)'; x.fillRect(r, py + 2, 1, h - 3); } x.fillStyle = M; x.fillRect(px + 1, py - 1, w - 2, 1); };
  col(8, 2, 7, 48); [[[2, 14, 6, 16], [2, 26, 7, 4]], [[15, 18, 6, 14], [13, 28, 6, 4], [1, 10, 6, 12], [3, 20, 6, 4]], [[15, 8, 6, 20], [13, 24, 6, 4]]][v].forEach(a => col(...a));
  x.fillStyle = '#ffe2a8'; x.fillRect(10, 1, 2, 1); return c;
}
function makeRock(v) { const [c, x] = cv(26, 16), sh = v ? [[2, 6, 22, 10], [5, 3, 14, 4], [8, 1, 8, 2]] : [[1, 7, 24, 9], [4, 4, 12, 4], [14, 5, 9, 3]];
  sh.forEach(s => { x.fillStyle = '#a94a28'; x.fillRect(...s); x.fillStyle = '#e08a4a'; x.fillRect(s[0], s[1], s[2] * .5, 2); x.fillStyle = '#6e2a1a'; x.fillRect(s[0] + s[2] * .6, s[1] + 2, s[2] * .4, s[3] - 2); });
  x.fillStyle = '#4a1a10'; x.fillRect(1, 15, 24, 1); return c; }
function makeMesa() { const [c, x] = cv(32, 30); x.fillStyle = '#a94a28'; x.fillRect(3, 6, 26, 24); x.fillRect(6, 2, 18, 5); x.fillRect(9, 0, 10, 3);
  for (let y = 4; y < 30; y += 5) { x.fillStyle = '#d9703c'; x.fillRect(3, y, 12, 2); x.fillStyle = '#7a301c'; x.fillRect(18, y + 2, 11, 2); }
  x.fillStyle = '#ef9a5a'; x.fillRect(4, 6, 2, 22); x.fillStyle = '#5a2214'; x.fillRect(26, 6, 3, 24); return c; }
function makeTree() { const [c, x] = cv(40, 34); x.fillStyle = '#5a3d26'; x.fillRect(18, 16, 4, 18); x.fillRect(14, 20, 4, 2); x.fillRect(22, 18, 5, 2);
  const blob = (cx, cy, r, col) => { x.fillStyle = col; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j) * 1.5); x.fillRect(cx - w, cy + j, w * 2, 1); } };
  blob(20, 11, 8, '#4f6b2a'); blob(12, 13, 6, '#4f6b2a'); blob(28, 13, 6, '#4f6b2a'); blob(17, 9, 5, '#7c9a3a'); blob(10, 11, 3, '#8fae46'); blob(27, 10, 3, '#6c8a34');
  for (let i = 0; i < 40; i++) { const px = 4 + Math.floor(hash2(i, 4) * 32), py = 3 + Math.floor(hash2(i, 5) * 18); x.fillStyle = hash2(i, 6) < .5 ? '#a8c25a' : '#3d5522'; if (x.getImageData(px, py, 1, 1).data[3]) x.fillRect(px, py, 1, 1); }
  return c; }
const CART = { len: 2.5, h: 1.79, seat: .89, ppm: 50 }; // the uploaded 3D cart: 2.5 m long, canopy 1.79 m, cushion 0.89 m // standard two-seat cart: 2.4 m long, roof 1.9 m, seat 0.85 m, wheels 0.46 m
function makeCart(v) { // side view, nose right; drawn at 50 px/m so seats, wheel and roof fit a 1.8 m golfer
  const k = CART.ppm, Wd = Math.round(CART.len * k) + 4, Ht = Math.round(CART.h * k) + 2, [c, x] = cv(Wd, Ht), R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
  const gy = Ht - 1, m = v => v * k, body = v ? '#e8e2d2' : '#f2efe6', bodyD = v ? '#c8c0a8' : '#d8d2c0', roof = v ? '#2f6a3a' : '#f4f0e6', roofD = v ? '#1f4a28' : '#cfc8b4';
  const disc = (cx, cy, r, col) => { x.fillStyle = col; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); x.fillRect(Math.round(cx - w), Math.round(cy + j), w * 2 + 1, 1); } };
  const wheel = cx => { const cy = gy - m(.23); disc(cx, cy, Math.round(m(.23)), '#1c1c1e'); disc(cx, cy, Math.round(m(.19)), '#2c2c30'); disc(cx, cy, Math.round(m(.1)), '#9a9aa0'); disc(cx - 1, cy - 1, Math.round(m(.04)), '#d0d0d8'); };
  R(bodyD, m(.15), gy - m(.62), m(2.2), m(.22));                                // floor pan + skirt
  R(body, m(.1), gy - m(.78), m(.5), m(.3)); R(body, m(1.75), gy - m(.8), m(.6), m(.34)); // rear basket deck, nose
  R(bodyD, m(1.75), gy - m(.5), m(.6), m(.06)); R('#ffe9a0', m(2.27), gy - m(.72), m(.08), m(.08)); // bumper line, headlight
  R(body, m(.7), gy - m(.62), m(1.05), m(.1));                                  // footwell sill
  R('#3a3a40', m(.62), gy - m(.98), m(.62), m(.14)); R('#4a4a52', m(.62), gy - m(1.38), m(.12), m(.44)); // seat cushion (0.85 m) + back
  R('#55555e', m(.64), gy - m(1.0), m(.58), m(.03));
  R('#2a2a2e', m(1.42), gy - m(1.26), m(.05), m(.56)); R('#2a2a2e', m(1.3), gy - m(1.3), m(.3), m(.07)); // steering column + wheel
  R('#3a3a40', m(.42), gy - m(1.82), m(.06), m(1.1)); R('#3a3a40', m(1.86), gy - m(1.82), m(.06), m(1.06)); // roof struts
  R('#7ab0d8', m(1.7), gy - m(1.74), m(.1), m(.6)); R('rgba(255,255,255,.5)', m(1.72), gy - m(1.7), m(.03), m(.4)); // windshield
  R(roof, m(.32), gy - m(1.9), m(1.76), m(.1)); R(roofD, m(.32), gy - m(1.81), m(1.76), m(.03));
  R('#6a4a2a', m(.12), gy - m(1.35), m(.26), m(.6)); R('#8a6a3a', m(.14), gy - m(1.33), m(.06), m(.56)); // bag on the back
  ['#c8ccd8', '#a8acb8', '#e0e4ec'].forEach((col, i) => { R(col, m(.16 + i * .07), gy - m(1.55 - i * .04), m(.02), m(.24)); R(col, m(.14 + i * .07), gy - m(1.57 - i * .04), m(.06), m(.04)); });
  wheel(m(.5)); wheel(m(1.95));
  return c;
}
function makeSky(golden) {
  const PW = 2048, PH = 150, [c, x] = cv(PW, PH), g = x.createLinearGradient(0, 0, 0, PH);
  if (golden) { g.addColorStop(0, '#3d2f7e'); g.addColorStop(.4, '#b9578a'); g.addColorStop(.75, '#ff8a4a'); g.addColorStop(1, '#ffd27a'); }
  else { g.addColorStop(0, '#4b3f96'); g.addColorStop(.45, '#a35a98'); g.addColorStop(.8, '#f08f6a'); g.addColorStop(1, '#ffc27a'); }
  x.fillStyle = g; x.fillRect(0, 0, PW, PH);
  const sx = PW * 249 / 360, sy = golden ? PH - 18 : PH - 44;
  for (let r = golden ? 90 : 60; r > 10; r -= 10) { x.fillStyle = `rgba(255,220,150,${golden ? .09 : .06})`; x.beginPath(); x.arc(sx, sy, r, 0, 7); x.fill(); }
  x.fillStyle = golden ? '#ffe9a0' : '#fff1c4'; x.fillRect(sx - 9, sy - 8, 18, 18); x.fillRect(sx - 11, sy - 6, 22, 14);
  for (let i = 0; i < 26; i++) { const cx = hash2(i, 3) * PW, cy = 10 + hash2(i, 5) * 60, w = 30 + hash2(i, 9) * 70;
    for (let k = 0; k < 6; k++) { const bx = cx + (hash2(i, k) - .5) * w, by = cy + (hash2(k, i) - .5) * 8, bw = 14 + hash2(i + k, 2) * 24;
      x.fillStyle = golden ? '#c8648a' : '#c77aa0'; x.fillRect(bx, by + 4, bw, 5); x.fillStyle = golden ? '#ffc890' : '#ffd6b0'; x.fillRect(bx + 2, by, bw - 4, 5); } }
  const ridge = (base, amp, sc, col, rim, off) => { for (let px = 0; px < PW; px++) {
    const n = vnoise(px / sc + off, 0) * .65 + vnoise(px / (sc / 3) + off, 9) * .35, n2 = vnoise((px - 1) / sc + off, 0) * .65 + vnoise((px - 1) / (sc / 3) + off, 9) * .35, top = Math.round(PH - base - n * amp);
    x.fillStyle = col; x.fillRect(px, top, 1, PH - top); if (n > n2) { x.fillStyle = rim; x.fillRect(px, top, 1, 2); } } };
  ridge(4, 46, 120, golden ? '#7a4a8e' : '#8a5a9e', golden ? '#ffb07a' : '#e7a2a8', 3); ridge(0, 24, 60, golden ? '#4f2c60' : '#5f3a72', golden ? '#ff9060' : '#c27a8c', 17);
  x.fillStyle = golden ? '#c06a50' : '#b07468'; x.fillRect(0, PH - 3, PW, 3); return { c, PW, PH };
}

/* ---------- LIVE SKY: the course follows the player's own clock and weather ----------
   Where the player is (asked once, only if they allow it; Scottsdale, AZ otherwise) -> Open-Meteo (free, no key):
   current weather, wind, sunrise and sunset. Weather codes and the sun curve adapted from amirmushichge/lofi-weather (MIT).
   Rain, wind and thunder loops: "Weather Elements" by heltonyan (CC BY 4.0). */
const WX_CODES = {
  0: ['CLEAR', 'clear', 0], 1: ['MOSTLY CLEAR', 'clear', .22], 2: ['PARTLY CLOUDY', 'cloud', .5], 3: ['OVERCAST', 'cloud', .95],
  45: ['FOG', 'fog', .85], 48: ['FOG', 'fog', .85], 51: ['DRIZZLE', 'drizzle', .3], 53: ['DRIZZLE', 'drizzle', .5], 55: ['DRIZZLE', 'drizzle', .75],
  56: ['FREEZING DRIZZLE', 'drizzle', .4], 57: ['FREEZING DRIZZLE', 'drizzle', .7], 61: ['LIGHT RAIN', 'rain', .35], 63: ['RAIN', 'rain', .65], 65: ['HEAVY RAIN', 'rain', 1],
  66: ['FREEZING RAIN', 'rain', .45], 67: ['FREEZING RAIN', 'rain', .85], 71: ['LIGHT SNOW', 'snow', .35], 73: ['SNOW', 'snow', .65], 75: ['HEAVY SNOW', 'snow', 1], 77: ['SNOW', 'snow', .3],
  80: ['SHOWERS', 'rain', .5], 81: ['SHOWERS', 'rain', .75], 82: ['DOWNPOUR', 'rain', 1], 85: ['SNOW SHOWERS', 'snow', .55], 86: ['SNOW SHOWERS', 'snow', 1],
  95: ['THUNDERSTORM', 'storm', .85], 96: ['THUNDERSTORM', 'storm', 1], 99: ['THUNDERSTORM', 'storm', 1]
};
const WX_AZ = { lat: 33.49, lon: -111.93, name: 'SCOTTSDALE, AZ' }, WX_KEY = 'gf:wx', WX_POS = 'gf:wxpos', WX_TTL = 15 * 60 * 1000;
const LIVE = { src: null, name: '', data: null, at: 0, busy: false, asked: false, label: 'CLEAR', kind: 'clear', tempF: null, mph: null, from: null,
  T: { cloud: 0, rain: 0, snow: 0, fog: 0, storm: 0, night: 0, gold: 0 }, V: { cloud: 0, rain: 0, snow: 0, fog: 0, storm: 0, night: 0, gold: 0 },
  drops: [], flash: 0, nextBolt: 0, aud: null };
const liveOn = () => settings.liveSky !== false && !!LIVE.data;
const wxMin = iso => { const m = /T(\d\d):(\d\d)/.exec(iso || ''); return m ? +m[1] * 60 + +m[2] : null; };
const sstep = (a, b, x) => smooth(clamp((x - a) / (b - a), 0, 1));
function liveNow() { const off = LIVE.data ? LIVE.data.utc_offset_seconds : -new Date().getTimezoneOffset() * 60, d = new Date(Date.now() + off * 1000);
  const h = d.getUTCHours(), m = d.getUTCMinutes(); return { min: h * 60 + m + d.getUTCSeconds() / 60, text: ((h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM') }; }
function liveTargets() { const D = LIVE.data; if (!D) return; const c = D.current || {}, [label, kind, amt] = WX_CODES[c.weather_code] || WX_CODES[1], T = LIVE.T;
  LIVE.label = label; LIVE.kind = kind; LIVE.tempF = c.temperature_2m != null ? Math.round(c.temperature_2m) : null; LIVE.mph = c.wind_speed_10m != null ? c.wind_speed_10m : null; LIVE.from = c.wind_direction_10m != null ? c.wind_direction_10m : null;
  T.cloud = kind === 'clear' || kind === 'cloud' ? amt : kind === 'fog' ? .85 : clamp(.75 + amt * .25, 0, 1);
  if (c.cloud_cover != null) T.cloud = kind === 'clear' || kind === 'cloud' ? Math.max(amt * .8, c.cloud_cover / 100) : Math.max(T.cloud, c.cloud_cover / 100);
  const rainy = kind === 'rain' || kind === 'storm'; T.rain = rainy ? Math.max(amt, clamp((c.precipitation || 0) / 6, 0, 1)) : kind === 'drizzle' ? amt * .45 : 0;
  T.snow = kind === 'snow' ? amt : 0; T.fog = kind === 'fog' ? amt : kind === 'drizzle' ? .2 : kind === 'snow' ? amt * .25 : 0; T.storm = kind === 'storm' ? 1 : 0; }
function liveSun() { const D = LIVE.data, T = LIVE.T; if (!D) return; const m = liveNow().min, rise = wxMin(D.daily && D.daily.sunrise[0]) ?? 390, set = wxMin(D.daily && D.daily.sunset[0]) ?? 1110;
  const day = sstep(rise - 35, rise + 25, m) * (1 - sstep(set - 25, set + 35, m)); T.night = 1 - day;
  T.gold = Math.max(Math.exp(-(((m - rise - 25) / 55) ** 2)), Math.exp(-(((m - set + 25) / 55) ** 2))) * (1 - T.cloud * .75); }
function liveSnap() { Object.assign(LIVE.V, LIVE.T); }
function liveSave() { store.set(WX_KEY, { at: LIVE.at, src: LIVE.src, name: LIVE.name, data: LIVE.data }); }
async function liveFetch(lat, lon, src, name) {
  const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat.toFixed(2) + '&longitude=' + lon.toFixed(2) +
    '&current=temperature_2m,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m&daily=sunrise,sunset&timezone=auto&forecast_days=1&wind_speed_unit=mph&temperature_unit=fahrenheit';
  const r = await fetch(url); if (!r.ok) throw new Error(r.status); const d = await r.json();
  LIVE.data = d; LIVE.at = Date.now(); LIVE.src = src; LIVE.name = name || String(d.timezone || '').split('/').pop().replace(/_/g, ' ').toUpperCase(); liveTargets(); liveSun(); if (!G.phase || G.phase === 'idle') liveSnap(); liveSave(); syncLiveUi(); }
function livePos() { return new Promise(res => { if (!navigator.geolocation) return res(null);
  navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lon: p.coords.longitude }), () => res(null), { maximumAge: 3600e3, timeout: 9000, enableHighAccuracy: false }); }); }
async function liveRefresh(ask) { // ask: allowed to show the browser's location prompt (only after a tap)
  if (settings.liveSky === false || LIVE.busy) return; if (LIVE.data && Date.now() - LIVE.at < WX_TTL && !(ask && LIVE.src === 'az' && !LIVE.asked)) return;
  LIVE.busy = true; try { let pos = store.get(WX_POS, null), src = 'gps';
    if (!pos || ask) { let st = 'prompt'; try { st = (await navigator.permissions.query({ name: 'geolocation' })).state; } catch (e) { }
      if (st === 'granted' || (ask && st !== 'denied')) { if (ask) LIVE.asked = true; const p = await livePos(); if (p) { pos = { lat: Math.round(p.lat * 100) / 100, lon: Math.round(p.lon * 100) / 100 }; store.set(WX_POS, pos); } } }
    if (!pos) { pos = WX_AZ; src = 'az'; }
    await liveFetch(pos.lat, pos.lon, src, src === 'az' ? WX_AZ.name : null);
  } catch (e) { syncLiveUi(); } finally { LIVE.busy = false; } }
function liveBoot() { const c = store.get(WX_KEY, null); if (c && c.data && Date.now() - c.at < 6 * 3600e3) { Object.assign(LIVE, { data: c.data, at: c.at, src: c.src, name: c.name }); liveTargets(); liveSun(); liveSnap(); }
  liveRefresh(false); setInterval(() => { if (!document.hidden) liveRefresh(false); }, 5 * 60e3); syncLiveUi(); }
/* real wind for a new round: the reading, a little gustier per hole, capped so a gale stays playable */
function liveWinds() { if (!liveOn() || LIVE.mph == null) return null; const to = ((LIVE.from || 0) + 180) * DEG;
  return HOLES.map(() => ({ mph: Math.round(clamp(LIVE.mph + (Math.random() - .5) * 4, 0, 25)), dir: to + (Math.random() - .5) * .5 })); }
function liveLine() { if (!liveOn()) return ''; return liveNow().text + ' · ' + LIVE.label + (LIVE.tempF != null ? ' ' + LIVE.tempF + '°F' : ''); }
function syncLiveUi() { const n = $('#liveNote'); if (!n) return;
  n.textContent = settings.liveSky === false ? 'Off: the course keeps its own desert sky.' : !LIVE.data ? 'Getting your sky…' : (LIVE.src === 'az' ? 'Location off, using ' : 'Live from ') + LIVE.name + ': ' + liveLine(); }
function makeNightSky() {
  const PW = 2048, PH = 150, [c, x] = cv(PW, PH), g = x.createLinearGradient(0, 0, 0, PH);
  g.addColorStop(0, '#0c0a24'); g.addColorStop(.55, '#1e1a4a'); g.addColorStop(.9, '#3a2a5e'); g.addColorStop(1, '#5a3a6a'); x.fillStyle = g; x.fillRect(0, 0, PW, PH);
  for (let i = 0; i < 260; i++) { const sx = hash2(i, 11) * PW, sy = hash2(i, 13) * 100, b = hash2(i, 17); x.fillStyle = b > .9 ? '#ffffff' : b > .6 ? '#c9c4ff' : '#7a74b8'; x.fillRect(Math.round(sx), Math.round(sy), b > .96 ? 2 : 1, b > .96 ? 2 : 1); }
  const mx = PW * 110 / 360, my = 34; x.fillStyle = 'rgba(200,200,255,.08)'; for (let r = 40; r > 10; r -= 8) { x.beginPath(); x.arc(mx, my, r, 0, 7); x.fill(); }
  x.fillStyle = '#f4f0dc'; x.fillRect(mx - 8, my - 7, 16, 14); x.fillRect(mx - 6, my - 9, 12, 18); x.fillStyle = '#c9c4ae'; x.fillRect(mx - 3, my - 3, 3, 3); x.fillRect(mx + 2, my + 2, 2, 2);
  const ridge = (base, amp, sc, col, rim, off) => { for (let px = 0; px < PW; px++) { const n = vnoise(px / sc + off, 0) * .65 + vnoise(px / (sc / 3) + off, 9) * .35, n2 = vnoise((px - 1) / sc + off, 0) * .65 + vnoise((px - 1) / (sc / 3) + off, 9) * .35, top = Math.round(PH - base - n * amp);
    x.fillStyle = col; x.fillRect(px, top, 1, PH - top); if (n > n2) { x.fillStyle = rim; x.fillRect(px, top, 1, 1); } } };
  ridge(4, 46, 120, '#2a2350', '#4a4a8a', 3); ridge(0, 24, 60, '#1a1636', '#3a3a6e', 17);
  for (let i = 0; i < 40; i++) { const lx = hash2(i, 21) * PW; x.fillStyle = hash2(i, 23) > .5 ? '#ffd27a' : '#ffefc0'; x.fillRect(Math.round(lx), PH - 6 - Math.round(hash2(i, 25) * 4), 1, 1); } // distant town lights
  x.fillStyle = '#2a1e3e'; x.fillRect(0, PH - 3, PW, 3); return { c, PW, PH };
}
function liveSky() { // which painted sky hangs behind this hole
  if (!liveOn()) return hole().golden ? ART.sky2 : ART.sky; const V = LIVE.V;
  if (V.night > .55) return ART.skyN || (ART.skyN = makeNightSky()); return V.gold > .3 || (hole().golden && V.night > .2) ? ART.sky2 : ART.sky; }
function liveSkyTop() { const s = liveSky(); return s === ART.skyN ? '#0c0a24' : s === ART.sky2 ? '#3d2f7e' : '#4b3f96'; }
function liveTick(dt) { if (!liveOn()) return; liveSun(); const k = 1 - Math.exp(-dt * 1.2); for (const key in LIVE.T) LIVE.V[key] = lerp(LIVE.V[key], LIVE.T[key], k);
  LIVE.flash = Math.max(0, LIVE.flash - dt * 2.4);
  if (LIVE.V.storm > .5 && $('#game').classList.contains('on') && !settings.reduce) { const t = performance.now() / 1000; if (!LIVE.nextBolt) LIVE.nextBolt = t + 4 + Math.random() * 6;
    if (t > LIVE.nextBolt) { LIVE.nextBolt = t + 7 + Math.random() * 12; LIVE.flash = 1; setTimeout(() => liveThunder(), 400 + Math.random() * 1400); } } }
function liveGrade() { // weather and daylight laid over the course (the HUD stays clean)
  if (!liveOn()) return; const V = LIVE.V; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (V.cloud > .05) { ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = `rgba(128,128,128,${(V.cloud * .42).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(150,150,170,${(V.cloud * .3).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
  if (V.gold > .05 && V.night < .6) { ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = `rgba(255,130,50,${(V.gold * .45).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
  if (V.night > .02) liveNight(V, clamp(Math.round(LIVE.hz == null ? 0 : LIVE.hz), 0, H));
  if (V.fog > .05) { ctx.globalCompositeOperation = 'source-over'; const g = ctx.createLinearGradient(0, 0, 0, H); const a = V.fog * (V.night > .5 ? .35 : .55);
    g.addColorStop(0, `rgba(205,200,220,${(a * .9).toFixed(3)})`); g.addColorStop(.45, `rgba(215,210,228,${a.toFixed(3)})`); g.addColorStop(1, `rgba(205,200,220,${(a * .35).toFixed(3)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  ctx.globalCompositeOperation = 'source-over'; liveBeams(V);
  const wx = clamp((LIVE.mph || 0) / 25, 0, 1) * (Math.sin(((LIVE.from || 0) + 180) * DEG - cam.yaw) || 0); // wind across the view leans the rain
  const want = Math.round(V.rain * 170 + V.snow * 120), D = LIVE.drops; while (D.length < want) D.push({ x: Math.random() * W, y: Math.random() * H, s: .6 + Math.random() * .8 }); if (D.length > want) D.length = want;
  if (D.length) { const dt = 1 / 60, snow = V.snow > V.rain; ctx.fillStyle = snow ? 'rgba(255,255,255,.85)' : V.night > .5 ? 'rgba(170,180,230,.5)' : 'rgba(215,225,255,.55)';
    for (const d of D) { if (snow) { d.y += 38 * d.s * dt; d.x += (wx * 40 + Math.sin(d.y / 14 + d.s * 9) * 10) * dt; ctx.fillRect(Math.round(d.x), Math.round(d.y), d.s > 1 ? 2 : 1, d.s > 1 ? 2 : 1); }
      else { d.y += 330 * d.s * dt; d.x += wx * 140 * d.s * dt; const len = 6 + d.s * 6; for (let i = 0; i < len; i += 2) ctx.fillRect(Math.round(d.x - wx * i * .45), Math.round(d.y - i), 1, 2);
        if (d.y > H * .62 && Math.random() < .02) ctx.fillRect(Math.round(d.x) - 1, Math.round(d.y), 3, 1); }
      if (d.y > H + 4) { d.y = -10 - Math.random() * 20; d.x = Math.random() * W; } if (d.x < -12) d.x += W + 12; else if (d.x > W + 12) d.x -= W + 12; } }
  if (LIVE.flash > 0) { ctx.fillStyle = `rgba(235,235,255,${(LIVE.flash * (LIVE.flash > .7 ? .85 : .35)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
  ctx.restore(); }
/* rain / wind loops under play and a crack of thunder now and then */
function liveAudio() { const on = liveOn() && $('#game').classList.contains('on') && !BL.on && settings.sfx && !settings.mute && !G.mute && !document.hidden;
  if (!LIVE.aud) { if (!on) return; const mk = f => { const a = new Audio('sfx/' + f + '.mp3'); a.loop = true; a.preload = 'none'; a.volume = 0; return a; };
    LIVE.aud = { rl: mk('we-rain-light'), rh: mk('we-rain-heavy'), wl: mk('we-wind-light'), wh: mk('we-wind-heavy') }; }
  const V = LIVE.T, mph = LIVE.mph || 0, want = { rl: on ? clamp(V.rain * 1.6, 0, 1) * (V.rain > .7 ? .25 : .5) : 0, rh: on && V.rain > .6 ? clamp((V.rain - .6) * 1.6, 0, .5) : 0,
    wl: on && mph > 8 ? clamp((mph - 8) / 20, 0, .35) : 0, wh: on && mph > 20 ? clamp((mph - 20) / 20, 0, .35) : 0 };
  for (const k in LIVE.aud) { const a = LIVE.aud[k], v = want[k]; a.volume = v; if (v > .01 && a.paused) a.play().catch(() => { }); else if (v <= .01 && !a.paused) a.pause(); } }
function liveThunder() { if (!liveOn() || !settings.sfx || settings.mute || G.mute || !$('#game').classList.contains('on')) return; const a = new Audio('sfx/we-thunder' + (Math.random() < .5 ? 1 : 2) + '.mp3'); a.volume = .55; a.play().catch(() => { }); }

/* ---------- night lights: towers along each hole; at night only their beams light the ground ----------
   Stepped light pools (a few hard levels instead of a smooth fade), after NullTale/LutLight2D's pixel-light idea; drawn from scratch here. */
function makeTower() { // 14 x 90 px: lattice pole, cross arm, 2 x 4 lamp bank
  const [c, x] = cv(14, 90); x.fillStyle = '#4a4e5e'; x.fillRect(6, 10, 3, 80); x.fillStyle = '#7a8094'; x.fillRect(6, 10, 1, 80);
  for (let y = 14; y < 88; y += 6) { x.fillStyle = '#3a3e4c'; x.fillRect(5, y, 5, 1); }
  x.fillStyle = '#2a2d38'; x.fillRect(0, 0, 14, 10); x.fillStyle = '#5a6070'; x.fillRect(0, 0, 14, 1);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { x.fillStyle = '#d8d4c0'; x.fillRect(1 + i * 3, 2 + j * 4, 2, 3); }
  x.fillStyle = '#3a3e4c'; x.fillRect(4, 88, 7, 2); return c; }
function holeLights(h, C) { // tower spots and the pool each one throws, from the tee down the line to the green
  const pts = [h.tee, h.teeAim || h.pin, h.pin].filter(Boolean), segs = []; let L = 0;
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > .5) { segs.push({ a, b, d, L }); L += d; } }
  const at = s => { for (const g of segs) if (s <= g.L + g.d) { const t = (s - g.L) / g.d, ux = (g.b[0] - g.a[0]) / g.d, uy = (g.b[1] - g.a[1]) / g.d; return { x: g.a[0] + ux * t * g.d, y: g.a[1] + uy * t * g.d, ux, uy }; } const g = segs[segs.length - 1]; return { x: g.b[0], y: g.b[1], ux: (g.b[0] - g.a[0]) / g.d, uy: (g.b[1] - g.a[1]) / g.d }; };
  const out = [], place = (q, side, off, poolOff, r) => { const nx = q.uy * side, ny = -q.ux * side; let tx = q.x + nx * off, ty = q.y + ny * off;
    for (let k = 0; k < 4 && C && (typeAtC(C, tx, ty) === T.WASH || typeAtC(C, tx, ty) === T.GREEN || typeAtC(C, tx, ty) === T.FAIR); k++) { tx += nx * 6; ty += ny * 6; }
    out.push({ x: tx, y: ty, px: q.x + nx * poolOff, py: q.y + ny * poolOff, r }); };
  const s0 = at(0); place({ x: s0.x - s0.ux * 4, y: s0.y - s0.uy * 4, ux: s0.ux, uy: s0.uy }, -1, 15, -3, 11);
  let side = 1; for (let s = 45; s < L - 30; s += 62) { place(at(s), side, 27, 5 * side, 30); side = -side; }
  const e = at(L); place({ x: e.x + e.ux * 8, y: e.y + e.uy * 8, ux: e.ux, uy: e.uy }, 1, 22, 2, 24); place({ x: e.x + e.ux * 8, y: e.y + e.uy * 8, ux: e.ux, uy: e.uy }, -1, 22, -2, 24);
  return out; }
const LT = { cv: null, x: null };
function liveLightsOn() { return liveOn() ? clamp((LIVE.V.night - .2) / .3, 0, 1) : 0; }
function poolPoly(L, r) { const pts = []; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, q = projG(L.px + Math.cos(a) * r, L.py + Math.sin(a) * r); if (q) pts.push(q); } return pts.length > 5 ? pts : null; }
function fillPoly(x, pts) { x.beginPath(); pts.forEach((q, i) => i ? x.lineTo(Math.round(q.x), Math.round(q.y)) : x.moveTo(Math.round(q.x), Math.round(q.y))); x.closePath(); x.fill(); }
function liveNight(V, hz) { // the night layer with holes cut where the beams land, multiplied over the course
  const on = liveLightsOn(), lights = COURSE && COURSE.lights;
  if (!LT.cv || LT.cv.width !== W || LT.cv.height !== H) { [LT.cv, LT.x] = cv(W, H); }
  const x = LT.x; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H);
  x.fillStyle = `rgba(52,62,140,${(V.night * .25).toFixed(3)})`; x.fillRect(0, 0, W, hz); x.fillStyle = `rgba(52,62,140,${(V.night * .8).toFixed(3)})`; x.fillRect(0, hz, W, H - hz);
  const pools = [];
  if (on > 0 && lights) { x.globalCompositeOperation = 'destination-out';
    for (const L of lights) { const steps = [[1, .4], [.78, .62], [.55, .85]]; // outer to inner: radius share, how much night is lifted
      for (const [k, lift] of steps) { const pts = poolPoly(L, L.r * k); if (!pts) continue; x.fillStyle = `rgba(0,0,0,${(lift * on).toFixed(3)})`; fillPoly(x, pts); if (k === .55) pools.push(pts); } } }
  ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(LT.cv, 0, 0); ctx.globalCompositeOperation = 'source-over';
  if (pools.length) { ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = `rgba(255,248,225,${(.22 * on).toFixed(3)})`; for (const p of pools) fillPoly(ctx, p); ctx.globalCompositeOperation = 'source-over'; } }
function liveBeams(V) { // lamp heads glow; beams show more in rain and fog
  const on = liveLightsOn(), lights = COURSE && COURSE.lights; if (!on || !lights) return; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter';
  const haze = clamp(.025 + V.rain * .05 + V.fog * .07 + V.snow * .04, 0, .12) * on;
  for (const L of lights) { const head = projG(L.x, L.y, 19.4); if (!head || head.z < 2) continue; const pts = poolPoly(L, L.r * .4);
    if (pts && haze > .005) { let lo = pts[0], hi = pts[0]; for (const q of pts) { if (q.x < lo.x) lo = q; if (q.x > hi.x) hi = q; } ctx.fillStyle = `rgba(255,246,215,${haze.toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(Math.round(head.x), Math.round(head.y)); ctx.lineTo(Math.round(lo.x), Math.round(lo.y)); ctx.lineTo(Math.round(hi.x), Math.round(hi.y)); ctx.closePath(); ctx.fill(); }
    const s = clamp(Math.round(head.s * 1.6), 1, 6); ctx.fillStyle = `rgba(255,250,225,${(.95 * on).toFixed(3)})`; ctx.fillRect(Math.round(head.x - s * 1.5), Math.round(head.y - s / 2), s * 3, s);
    ctx.fillStyle = `rgba(255,235,170,${(.16 * on).toFixed(3)})`; ctx.fillRect(Math.round(head.x - s * 2), Math.round(head.y - s), s * 4, s * 2); }
  ctx.restore(); }
/* ---------- the ball: round, shaded pixel sprite per size, lit from the upper left ---------- */
const BALLSPR = {};
function ballSprite(d) { if (BALLSPR[d]) return BALLSPR[d]; const [c, x] = cv(d, d), r = d / 2, L = [-.48, -.62, .62], ln = Math.hypot(...L), TONES = ['#ffffff', '#eeecf8', '#cfcbe6', '#a39ec8', '#76719e'];
  if (d <= 3) { x.fillStyle = TONES[1]; x.fillRect(1, 0, 1, 3); x.fillRect(0, 1, 3, 1); x.fillStyle = TONES[0]; x.fillRect(1, 0, 1, 1); x.fillRect(0, 1, 1, 1); x.fillStyle = TONES[3]; x.fillRect(2, 1, 1, 1); x.fillRect(1, 2, 1, 1); return (BALLSPR[d] = c); }
  for (let j = 0; j < d; j++) for (let i = 0; i < d; i++) { const px = (i + .5 - r) / r, py = (j + .5 - r) / r, q = px * px + py * py; if (q > 1) continue;
    const nz = Math.sqrt(1 - q), lam = (px * L[0] + py * L[1] + nz * L[2]) / ln; let t = lam > .82 ? 0 : lam > .55 ? 1 : lam > .25 ? 2 : lam > 0 ? 3 : 4;
    if (q > .72 && px + py > .3) t = Math.max(t, 3); if (d >= 9 && t <= 2 && ((i * 3 + j * 5) % 7 === 0)) t = Math.min(4, t + 1); // dimples
    x.fillStyle = TONES[t]; x.fillRect(i, j, 1, 1); }
  if (d >= 5) { x.fillStyle = '#ffffff'; x.fillRect(Math.round(d * .28), Math.round(d * .24), d >= 9 ? 2 : 1, d >= 9 ? 2 : 1); }
  return (BALLSPR[d] = c); }

/* ---------- renderer ---------- */
const cvs = $('#cv'), ctx = cvs.getContext('2d'); ctx.imageSmoothingEnabled = false;
let [gcan, gctx] = cv(W, H), gimg = gctx.createImageData(W, H), g32 = new Uint32Array(gimg.data.buffer);
/* The view is always 288 px tall; on wide landscape phones it gets wider (up to 640) so the course fills the screen instead of sitting between black bars. */
/* Upright phones get a full-screen view instead: W is ~300, H is the whole screen height, and OY rows of extra course and sky sit above the
   usual 288-row play band (the camera rig, meter and canvas HUD keep their band coordinates; the projection centre just moves down by OY).
   Whatever is left below the band sits under the thumb controls. */
function setView(nw, nh = PH, oy = 0) { OY = oy; HC = HC0 + oy; if (nw === W && nh === H) return; W = nw; H = nh; [gcan, gctx] = cv(W, H); gimg = gctx.createImageData(W, H); g32 = new Uint32Array(gimg.data.buffer); const c = $('#cv'); c.width = W; c.height = H; ctx.imageSmoothingEnabled = false; }
/* ---------- Pixel Plays look (after amirmushichge/pixel-plays, MIT): hue-shifted ramps (shadows drift violet, lights drift warm),
   4x4 Bayer dither between closely spaced tones on the ground, and a split-tone grade over the whole scene. ---------- */
const PPL = { on: true, bay: [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => Math.round((v + .5) / 16 * 16 - 8)), lut: null };
function ppLut() { const L = new Uint32Array(4096), COOL = [46, 38, 84], WARM = [255, 232, 180];
  for (let k = 0; k < 4096; k++) { let r = (k >> 8) * 17, g = (k >> 4 & 15) * 17, b = (k & 15) * 17; const l = (r * .3 + g * .59 + b * .11) / 255;
    const kc = l < .5 ? (.5 - l) * .55 : 0, kw = l > .62 ? (l - .62) * .45 : 0, T = kc ? COOL : WARM, kk = kc || kw;
    r += (T[0] - r) * kk; g += (T[1] - g) * kk; b += (T[2] - b) * kk; L[k] = rgb(r, g, b); }
  return L; }
function ppGround(row, py) { const L = PPL.lut || (PPL.lut = ppLut()), by = (py & 3) * 4, B = PPL.bay;
  for (let px = 0, i = row; px < W; px++, i++) { const c = g32[i]; if (!c) continue; const d = B[by + (px & 3)];
    const r = (c & 255) + d, g = (c >> 8 & 255) + d, b = (c >> 16 & 255) + d;
    g32[i] = L[(r < 0 ? 0 : r > 255 ? 15 : r >> 4) << 8 | (g < 0 ? 0 : g > 255 ? 15 : g >> 4) << 4 | (b < 0 ? 0 : b > 255 ? 15 : b >> 4)]; } }
function ppGrade() { if (!PPL.on) return; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'lighten'; ctx.fillStyle = 'rgb(40,30,72)'; ctx.fillRect(0, 0, W, H); // shadows never go black: they bottom out in violet
  ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(255,214,150,.3)'; ctx.fillRect(0, 0, W, H); // warm light over everything
  ctx.restore(); }
function renderGround() { // mode-7 floor displaced by the heightmap (3 fixed-point steps per pixel)
  const { d, r, u } = B, horizon = HC - cam.f * Math.tan(cam.pitch), start = clamp(Math.floor(horizon) + 1, 0, H), C = COURSE, tex = C.tex, texIn = C.texIn, ed = C.edge, grd = C.grid, hg = C.hgt, dt = ART.dtile, tw = C.tw, th = C.th, x0 = C.x0, y0 = C.y0, cz = cam.z;
  g32.fill(0, 0, start * W);
  for (let py = start; py < H; py++) {
    const v = (py + .5 - HC) / cam.f, dz = d[2] - u[2] * v; if (dz >= -1e-5) { g32.fill(0, py * W, py * W + W); continue; }
    const bx = d[0] - u[0] * v + r[0] * (.5 - W / 2) / cam.f, by = d[1] - u[1] * v + r[1] * (.5 - W / 2) / cam.f, sx = r[0] / cam.f, sy = r[1] / cam.f, row = py * W, t0 = -cz / dz, len = Math.hypot(bx + sx * W / 2, by + sy * W / 2, dz);
    for (let px = 0; px < W; px++) {
      const dx = bx + sx * px, dy = by + sy * px; let t = t0, ix = 0, iy = 0, fx = 0, fy = 0;
      for (let k = 0; k < 3; k++) { fx = (cam.x + dx * t - x0) * TPM; fy = (cam.y + dy * t - y0) * TPM; ix = Math.floor(fx); iy = Math.floor(fy); const h = (ix >= 0 && iy >= 0 && ix < tw && iy < th) ? hg[iy * tw + ix] : 0; const nt = (h - cz) / dz; t = nt > 0 ? nt : t; }
      if (ix >= 0 && iy >= 0 && ix < tw && iy < th) { const kk = iy * tw + ix;
        if (t * len / cam.f < .06) { // near field: a texel spans 8+ px, so give it hard sub-texel edges and per-pixel grain
          const e = ed[kk], ux = fx - ix, uy = fy - iy, onE = e && ((e & 1 && ux < .2) || (e & 2 && ux > .8) || (e & 4 && uy < .2) || (e & 8 && uy > .8)); let c = onE ? tex[kk] : texIn[kk];
          const gt = grd[kk], amp = gt === T.GREEN ? .035 : gt === T.SAND || gt === T.PATH ? .05 : gt === T.DESERT || gt === T.ROCK || gt === T.HARD ? .11 : .075;
          const n = hash2(Math.floor(fx * 9), Math.floor(fy * (gt === T.GREEN || gt === T.SAND ? 9 : 4.5))) - .5, m = 1 + n * 2 * amp;
          g32[row + px] = rgb((c & 255) * m, ((c >> 8) & 255) * m, ((c >> 16) & 255) * m);
        } else g32[row + px] = tex[kk];
      } else g32[row + px] = dt[((iy & 127) << 7) | (ix & 127)];
    }
    if (PPL.on) ppGround(row, py);
  }
  gctx.putImageData(gimg, 0, 0); return horizon;
}
const SUN = [.93, .36];
function drawShadow(x, y, h, hw) {
  const L = h * hole().shadow, px = -SUN[1], py = SUN[0];
  const pts = [[x + px * hw, y + py * hw], [x - px * hw, y - py * hw], [x + SUN[0] * L - px * hw * .5, y + SUN[1] * L - py * hw * .5], [x + SUN[0] * L + px * hw * .5, y + SUN[1] * L + py * hw * .5]].map(q => projG(q[0], q[1]));
  if (pts.some(q => !q)) return; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.fill();
}
function bill(img, p, hYd, wYd) { const hp = hYd * p.s, wp = wYd ? wYd * p.s : img.width * hp / img.height; if (hp < 1.5) return; ctx.drawImage(img, Math.round(p.x - wp / 2), Math.round(p.y - hp), Math.max(1, Math.round(wp)), Math.round(hp)); }
function drawWorld() {
  const hz = renderGround(), sky = liveSky(); LIVE.hz = hz;
  if (hz > -sky.PH) { const off = ((W / 2 - cam.yaw * sky.PW / (2 * Math.PI)) % sky.PW + sky.PW) % sky.PW, top = Math.round(hz) - sky.PH + 3;
    if (top > 0) { ctx.fillStyle = liveSkyTop(); ctx.fillRect(0, 0, W, top); }
    for (let x = off - sky.PW; x < W; x += sky.PW) ctx.drawImage(sky.c, Math.round(x), top); }
  ctx.drawImage(gcan, 0, 0);
  if (hz > -40) { const g = ctx.createLinearGradient(0, Math.max(hz, 0), 0, hz + 50); g.addColorStop(0, hole().golden ? 'rgba(255,170,110,.6)' : 'rgba(255,190,140,.55)'); g.addColorStop(1, 'rgba(255,190,140,0)'); ctx.fillStyle = g; ctx.fillRect(0, Math.max(0, hz), W, 52); }
  ctx.fillStyle = hole().golden ? 'rgba(60,15,45,.38)' : 'rgba(70,20,50,.32)';
  const vis = [];
  const add = (o, z = 0) => { const p = projG(o.x, o.y, z); if (!p || p.z < 2 || p.x < -90 || p.x > W + 90 || p.y < -10) return null; vis.push([o, p]); return p; };
  for (const o of COURSE.objs) if (add(o)) drawShadow(o.x, o.y, o.k === 'tree' ? o.top * .9 : o.h, o.k === 'cactus' ? o.h * .07 : o.k === 'tree' ? o.r * .8 : o.k === 'mesa' ? o.w * .45 : o.k === 'rock' ? o.h * .8 : o.k === 'cart' ? .62 : o.k === 'truck' ? 1.3 : o.k === 'fence' ? .05 : o.k === 'ledge' ? o.w * .4 : o.k === 'shrub' ? o.h * .6 : o.k === 'culvert' ? 2.3 : o.k === 'marker' ? .18 : .1);
  // crew waiting on the tee
  const wait = G.mode === 'dash' ? [] : G.players.map((q, i) => i).filter(i => i !== G.cur && !G.players[i].teed && !G.players[i].holed);
  { let lat = -4.2; wait.forEach((i, n) => { const S = SPR[G.players[i].name], bw = S.vis ? S.vis.w * MPF : .7, row = Math.floor(n / 5); if (n % 5 === 0) lat = -4.2 - row * .5; lat -= bw / 2;
      const [x, y] = COURSE.teeAt(lat, 8.6 + row * 1.8 + (n % 2) * .4); lat -= bw / 2 + .15; const o = { k: 'crew', x, y, q: G.players[i] }; if (add(o)) drawShadow(o.x, o.y, S.Hm || ADULT_M, bw * .3); }); }
  const pin = hole().pin; if (add({ k: 'flag', x: pin[0], y: pin[1] })) drawShadow(pin[0], pin[1], FLAG_M, .03);
  if (G.calib && curP()) { const p = curP(), F = [Math.sin(G.aim), Math.cos(G.aim)], R = [F[1], -F[0]], at = r => [p.x + R[0] * r, p.y + R[1] * r];
    { const [x, y] = at(-2.7); if (add({ k: 'crew', x, y, q: { name: 'Lil Jesse' } })) drawShadow(x, y, SPR['Lil Jesse'].Hm, .2); }
    { const [x, y] = at(1.1); if (add({ k: 'marker', x, y, h: .3, w: .36 })) drawShadow(x, y, .3, .18); }
    { const [x, y] = at(3.2); if (add({ k: 'cart', x, y, v: 0, yaw: G.aim + Math.PI / 2 })) drawShadow(x, y, CART.h, .62); } }
  if (G.mode === 'dash' && DASH.on) dashVis(add); else G.players.forEach((q, i) => { if (q.holed || i === G.cur || !q.teed) return; add({ k: 'oball', x: q.x, y: q.y, q }); });
  if (G.relief) add({ k: 'drop', x: G.relief.x, y: G.relief.y });
  vis.sort((a, b) => b[1].z - a[1].z);
  for (const [o, p] of vis) {
    if (o.k === 'tower') bill(ART.tower || (ART.tower = makeTower()), p, o.h, o.w);
    else if (o.k === 'cactus') bill(ART.sag[o.v], p, o.h);
    else if (o.k === 'rock') bill(ART.rock[o.v], p, o.h);
    else if (o.k === 'mesa') bill(ART.mesa, p, o.h, o.w);
    else if (o.k === 'tree') bill(ART.tree, p, o.top, o.r * 2.3);
    else if (o.k === 'cart') drawCart3D(o, p);
    else if (o.k === 'fence') bill(ART.fence, p, o.h, o.w);
    else if (o.k === 'truck') drawCar3D(o, p);
    else if (o.k === 'crew') billGolfer(SPR[o.q.name], p);
    else if (o.k === 'stake') { const hp = Math.max(2, o.h * p.s); ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(p.x), Math.round(p.y - hp), Math.max(1, Math.round(p.s * .08)), Math.round(hp)); }
    else if (o.k === 'marker') bill(ART.marker, p, o.h, o.w);
    else if (o.k === 'ledge') bill(ART.ledge[o.v], p, o.h, o.w);
    else if (o.k === 'shrub') bill(ART.shrub[o.v], p, o.h, o.h * 1.5);
    else if (o.k === 'ocotillo') bill(ART.ocotillo, p, o.h, o.h * .6);
    else if (o.k === 'culvert') bill(ART.culvert, p, o.h, o.w);
    else if (o.k === 'flag') drawFlag(p);
    else if (o.k === 'dash') o.draw(p);
    else if (o.k === 'oball') { const d = Math.max(2, Math.round(BALL_D * p.s)); ctx.fillStyle = 'rgba(40,10,30,.45)'; ctx.fillRect(Math.round(p.x - d / 2), Math.round(p.y), d, 1); ctx.fillStyle = o.q.human ? '#ffe680' : '#bcd4ff'; ctx.fillRect(Math.round(p.x - d / 2), Math.round(p.y - d), d, d); }
    else if (o.k === 'drop') { const r = clamp(p.s * 1.2, 5, 16); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * .5, 0, 0, 7); ctx.stroke(); ctx.strokeStyle = '#ff4a2a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(p.x, p.y, r + 2, r * .5 + 1, 0, 0, 7); ctx.stroke(); txt(G.relief.label, p.x, p.y - r * .5 - 14, 8, '#fff', 'center'); }
  }
}
const FLAG_M = 2.13, BALL_D = .0427, CUP_D = .108; // 7 ft flagstick, 1.68 in ball, 4.25 in cup
const CAR_V = ['truck', 'sedan', 'suv', 'van', 'suv-luxury', 'hatchback-sports', 'taxi']; // course 'truck' objects: v picks the model
function drawCar3D(o, p) { // nearest pre-rendered view of a parked Kenney car, anchored at its ground center
  const S = CARS && CARS.models[CAR_V[(o.v || 0) % CAR_V.length]]; if (!S || !S.img) { bill(ART.truckSide[o.v || 0], p, o.h, o.w); return; }
  const vy = Math.atan2(o.x - cam.x, o.y - cam.y), th = ((((vy - (o.yaw || 0)) / DEG) % 360) + 360) % 360, el = Math.atan2(cam.z - gz(o.x, o.y), Math.hypot(o.x - cam.x, o.y - cam.y)) / DEG;
  let best = null, bd = 1e9; for (const f of S.frames) { const d = Math.min(Math.abs(f.theta - th), 360 - Math.abs(f.theta - th)) + Math.abs(f.elev - el) * .6; if (d < bd) { bd = d; best = f; } }
  const k = p.s / S.ppm; if (best.h * k < 2) return;
  ctx.drawImage(S.img, best.x, best.y, best.w, best.h, Math.round(p.x - best.ox * k), Math.round(p.y - best.oy * k), Math.max(1, Math.round(best.w * k)), Math.max(1, Math.round(best.h * k)));
}
function drawCart3D(o, p) { // nearest pre-rendered view of the 3D cart for this camera, anchored at its ground center
  const S = CART3D && CART3D.sets.course; if (!S || !S.img) { bill(ART.cart[o.v || 0], p, ART.cart[o.v || 0].height / CART.ppm, ART.cart[o.v || 0].width / CART.ppm); return; }
  const vy = Math.atan2(o.x - cam.x, o.y - cam.y), th = ((((vy - (o.yaw || 0)) / DEG) % 360) + 360) % 360, el = Math.atan2(cam.z - gz(o.x, o.y), Math.hypot(o.x - cam.x, o.y - cam.y)) / DEG;
  let best = null, bd = 1e9; for (const f of S.frames) { const d = Math.min(Math.abs(f.theta - th), 360 - Math.abs(f.theta - th)) + Math.abs(f.elev - el) * .6; if (d < bd) { bd = d; best = f; } }
  const k = p.s / S.ppm; if (best.h * k < 2) return;
  ctx.drawImage(S.img, best.x, best.y, best.w, best.h, Math.round(p.x - best.ox * k), Math.round(p.y - best.oy * k), Math.max(1, Math.round(best.w * k)), Math.max(1, Math.round(best.h * k)));
}
function billGolfer(S, p) { // front art as a billboard: foot anchor on the ground, MPF meters per art pixel
  const k = p.s * MPF, src = S.full; if (!src || !S.vis) return; const w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k));
  if (h < 3) return; ctx.drawImage(src, Math.round(p.x - S.vis.footX * k), Math.round(p.y - (S.vis.bot + 1) * k), w, h);
}
function drawCalibration() { // scale check on The Wash tee: everything below sits at the ball's depth
  const p = curP(); if (!p) return; const F = [Math.sin(G.aim), Math.cos(G.aim)], R = [F[1], -F[0]], g = gz(p.x, p.y), P3 = (r, h) => proj(p.x + R[0] * r, p.y + R[1] * r, g + h);
  const line = (h, col, lab, dy = -9) => { const a = P3(-5.4, h), b = P3(5.4, h), l = P3(-4.5, h); if (!a || !b) return; ctx.fillStyle = col; for (let x = Math.round(a.x); x < b.x; x += 4) ctx.fillRect(x, Math.round(a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x)), 2, 1); ctx.font = '8px "Press Start 2P", monospace'; const tw = ctx.measureText(lab).width; ctx.fillStyle = 'rgba(10,16,34,.85)'; ctx.fillRect(Math.round(l.x) + 2, Math.round(l.y) + dy - 2, tw + 5, 12); txt(lab, Math.round(l.x) + 4, Math.round(l.y) + dy, 8, col, 'left'); };
  ctx.globalAlpha = 1; line(ADULT_M, '#ffe680', '1.8 M ADULT', 3); line(CART.seat, '#7dd8ff', 'CART SEAT .89 M'); line(CART.h, '#c9a8ff', 'CART ROOF 1.79 M', -10);
  const r0 = P3(-4.9, 0); if (r0) { ctx.fillStyle = '#fff'; for (let m = 0; m <= 2; m += .25) { const q = P3(-4.9, m); ctx.fillRect(Math.round(q.x) - (m % 1 ? 2 : 4), Math.round(q.y), m % 1 ? 4 : 8, 1); } const t = P3(-4.9, 2); ctx.fillRect(Math.round(r0.x), Math.round(t.y), 1, Math.round(r0.y - t.y)); txt('2 M', Math.round(t.x), Math.round(t.y) - 10, 8, '#fff', 'center'); }
  const b = projG(p.x, p.y), s = b ? b.s : 0, pl = golferPlacement(p), lj = SPR['Lil Jesse'];
  const rows = ['CALIBRATION · THE WASH TEE', `${s.toFixed(1)} PX/M AT THE BALL`, `PABLO ${SPR.Pablo.Hm.toFixed(2)} M · LIL JESSE ${lj.Hm.toFixed(2)} M`, `3D CART ${CART.len} M · ROOF ${CART.h} M · SEAT ${CART.seat} M`, `SEATED GOLFER FITS: SEE BACK LOT EXIT`, `BALL ${(BALL_D * s).toFixed(1)} PX · MARKER .30 M`, `SHEET SCALE ${pl ? pl.k.toFixed(2) : '-'} · CONTACT ON BALL`];
  plate(W - 222, 40, 216, rows.length * 11 + 8); rows.forEach((r, i) => txt(r, W - 216, 45 + i * 11, 8, i ? '#fff' : '#ffd23f'));
}
function drawFlag(p) { // true size; a marker takes over when the stick would be too short to read
  const hp = FLAG_M * p.s, x = Math.round(p.x), y = Math.round(p.y), far = hp < 14, H2 = Math.round(far ? 14 : hp), sw = Math.max(1, Math.round(.025 * p.s)), cw = Math.max(2, Math.round(CUP_D * p.s));
  ctx.fillStyle = '#1a1010'; ctx.fillRect(x - (cw >> 1), y - 1, cw, Math.max(1, Math.round(cw * .3)));
  ctx.fillStyle = '#f4f0e6'; ctx.fillRect(x, y - H2, sw, H2); if (!far) { ctx.fillStyle = '#c8c0a8'; ctx.fillRect(x + sw - 1, y - H2, 1, H2); }
  const fw = Math.max(6, Math.round(.5 * p.s)), fh = Math.max(4, Math.round(.34 * p.s)), wv = settings.reduce ? 0 : Math.sin(performance.now() / 180) > 0 ? 1 : 0;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? '#fff4e0' : '#ff3a1a'; ctx.fillRect(x + sw + Math.floor(i * fw / 4), y - H2 + Math.floor(j * fh / 2) + (i > 1 ? wv : 0), Math.ceil(fw / 4), Math.ceil(fh / 2)); }
  if (far) { const ty = y - H2 - 9, bob = settings.reduce ? 0 : Math.floor(performance.now() / 400) % 2; ctx.fillStyle = '#0a1022'; ctx.fillRect(x - 5, ty - 1 + bob, 11, 1); ctx.fillStyle = '#ffd23f'; for (let r = 0; r < 5; r++) ctx.fillRect(x - 4 + r, ty + r + bob, 9 - r * 2, 1); }
  pinTag(x, y - H2 - (far ? 13 : 4));
}
function pinTag(x, y) { // short game: the distance to the cup, hung right over the flag
  const p = curP(); if (!p || !p.human || G.ring || !['aim', 'power', 'return'].includes(G.phase)) return; const k = shotKind(p), d = pinDistP(p); if (k === 'full' && toYd(d) > 60) return;
  const s = fmtDist(d, k === 'putt'); ctx.font = '8px "Press Start 2P", monospace'; const w = Math.ceil(ctx.measureText(s).width) + 8, bx = clamp(Math.round(x - w / 2), 2, W - w - 2), by = Math.max(2, Math.round(y - 13));
  ctx.fillStyle = '#17121f'; ctx.fillRect(bx - 1, by - 1, w + 2, 14); ctx.fillStyle = '#2b2f3c'; ctx.fillRect(bx, by, w, 12); ctx.fillStyle = '#ffd23f'; ctx.fillRect(bx, by + 11, w, 1);
  ctx.fillStyle = '#17121f'; ctx.fillRect(Math.round(x) - 1, by + 13, 3, 1); ctx.fillRect(Math.round(x), by + 14, 1, 1);
  txt(s, bx + w / 2, by + 2, 8, '#ffffff', 'center', '#17121f'); }
function drawBall(b) { // true 42.7 mm ball; a 2 px floor and a flight marker keep it visible (drawing only, never collision)
  const air = b.z != null && b.z - gz(b.x, b.y) > .05, sp = projG(b.x, b.y), p = proj(b.x, b.y, b.z != null ? b.z : gz(b.x, b.y)); if (!p) return;
  const dt = BALL_D * p.s, d = clamp(Math.round(dt), 3, 24), x = Math.round(p.x - d / 2), y = Math.round(p.y - d);
  if (sp) { const h = air ? Math.max(0, (b.z - gz(b.x, b.y))) : 0, k = air ? clamp(1 - h / 25, .35, 1) : 1, sw = Math.max(3, Math.round(d * 1.1 * k)), sx = Math.round(sp.x - sw / 2 + (air ? 0 : 1)), sy = Math.round(sp.y) - 1;
    ctx.fillStyle = `rgba(30,10,30,${(.45 * k).toFixed(2)})`; if (d < 5) ctx.fillRect(sx, sy + 1, sw, 1); else { ctx.fillRect(sx + 1, sy, sw - 2, 1); ctx.fillRect(sx, sy + 1, sw, 1); if (sw > 7) ctx.fillRect(sx + 1, sy + 2, sw - 2, 1); } }
  ctx.drawImage(ballSprite(d), x, y);
  if (dt < 2 && air && G.phase === 'flight') { const r = 5, cx = Math.round(p.x), cy = Math.round(p.y - 1); ctx.fillStyle = 'rgba(255,240,180,.8)'; // subtle bracket marker
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c2]) => { ctx.fillRect(cx + a * r - (a > 0 ? 1 : 0), cy + c2 * r - (c2 > 0 ? 1 : 0), 2, 1); ctx.fillRect(cx + a * r - (a > 0 ? 0 : 0), cy + c2 * r - (c2 > 0 ? 1 : 0), 1, 2); }); }
}
function drawTrail(tr) { ctx.fillStyle = G.spTrail || (G.pureTrail ? 'rgba(255,230,110,.95)' : 'rgba(255,255,255,.75)'); for (let i = 0; i < tr.length; i += 3) { const p = proj(tr[i][0], tr[i][1], tr[i][2]); if (p) ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); } }

/* golfer + separate club layer + swing effect */
const SHORT_CUE = 80; // putts and chips: takeaway -> impact frame at 80 ms
function rearFrame(p) { // which pose of the rear swing sheet to show right now
  const R = REAR[p.name], kind = shotKind(p); if (!R) return 0;
  if (G.phase === 'power' || G.phase === 'return') return kind === 'full' ? (M.P < .45 ? 1 : 2) : 1;
  if (['swing', 'flight', 'result'].includes(G.phase)) {
    const t = M.animT || 0;
    if (kind !== 'full') return t < SHORT_CUE ? 1 : t < SHORT_CUE + 60 ? 3 : 4;
    let i = 0; while (i < R.frames.length - 1 && t >= R.starts[i + 1]) i++; return i;
  }
  return 0; // address
}
const snapK = k => Math.abs(k - 1) < .08 ? 1 : k; // the rig keeps the sheet at 1:1; elsewhere it scales with perspective
function solveFeet(p) { // where his feet go so the sheet's contact pixel sits on the ball, with the foot anchor on the ground
  const R = REAR[p.name], bz = gz(p.x, p.y), b = proj(p.x, p.y, bz); if (!R || !b) return null;
  const k = snapK(b.s * MPR), dx = (R.pivot.x - R.contact.x) * k, dy = (R.pivot.y - R.contact.y) * k;
  let w = unproj(b.x + dx, b.y + dy, bz); if (!w) return null;
  for (let it = 0; it < 2; it++) { const q = projG(w[0], w[1]); if (!q) break; w = unproj(b.x + dx, b.y + dy, gz(w[0], w[1])) || w; }
  const qf = projG(w[0], w[1]); return { x: w[0], y: w[1], adj: qf ? k / (qf.s * MPR) : 1 }; // adj: the sheet keeps the ball-depth scale (exactly 1 in the rig)
}
function golferPlacement(p) { // live during aim; frozen in the world once the swing starts, so nothing slides
  const R = REAR[p.name]; if (!R) return null;
  if (G.phase === 'aim' || G.phase === 'handoff' || !p.feet) { const f = solveFeet(p); if (f) p.feet = f; }
  if (!p.feet) return null; const q = projG(p.feet.x, p.feet.y); if (!q) return null;
  let k = q.s * MPR * (p.feet.adj || 1); if (Math.abs(k - 1) < .004) k = 1; return { R, q, k, ox: Math.round(q.x - R.pivot.x * k), oy: Math.round(q.y - R.pivot.y * k), bp: projG(p.x, p.y) };
}
function drawGolfer() {
  const p = curP(), pl = golferPlacement(p); if (!pl || pl.q.y > H + 120 || pl.q.y < -40) return;
  const { R, q, k, ox, oy } = pl, f = R.frames[rearFrame(p)], L = hole().shadow || 1.8, Hpx = (SPR[p.name].Hm || ADULT_M) / MPR;
  // shadow: the same silhouette laid on the turf toward the sun's shadow direction, projected through the camera
  const tip = projG(p.feet.x + SUN[0] * L * (SPR[p.name].Hm || ADULT_M), p.feet.y + SUN[1] * L * (SPR[p.name].Hm || ADULT_M));
  if (tip) { const c = -(tip.x - q.x) / Hpx, d = -(tip.y - q.y) / Hpx; ctx.save(); ctx.globalAlpha = .34; ctx.setTransform(k, 0, c, d, q.x - k * R.pivot.x - c * R.pivot.y, q.y - d * R.pivot.y); ctx.drawImage(R.sil, f.x, f.y, f.width, f.height, 0, 0, f.width, f.height); ctx.restore(); }
  if (k === 1) ctx.drawImage(R.img, f.x, f.y, f.width, f.height, ox, oy, f.width, f.height);
  else ctx.drawImage(R.img, f.x, f.y, f.width, f.height, ox, oy, Math.max(1, Math.round(f.width * k)), Math.max(1, Math.round(f.height * k)));
}
/* ---------- estimate (carry + roll), target marker ---------- */
let EST = null;
function estimate() {
  const p = curP(), kind = shotKind(p), key = [p.x, p.y, p.club, p.low, G.aim.toFixed(4), G.tgt.toFixed(2), G.puttMax, !!p.armed].join(); if (EST && EST.key === key) return EST;
  if (kind === 'putt') return (EST = { key, putt: true });
  const P = clamp(G.tgt / carryMax(p), 0, 1), shot = resolveShot(p, kind, P, 0, G.aim, true), b = newBall(p.x, p.y), dialed = armed(p, 'dialed-in'); b.trail = []; b.track = [];
  launchBall(b, shot, dialed ? wind() : null); runBall(b, COURSE, 1 / 120); const land = b.land || [b.x, b.y];
  const carry = Math.hypot(land[0] - p.x, land[1] - p.y), roll = Math.hypot(b.x - land[0], b.y - land[1]);
  const w = zoneW(p, kind), r = zoneRating(p, kind), spread = carry * Math.tan(((2.6 - .18 * r) * .7 + w * 4) * DEG) + carry * (.05 - r * .003) + yd(1);
  return (EST = { key, P, land, rest: [b.x, b.y], carry, roll, trail: b.trail, spread, holed: b.mode === 'cup', banked: b.banked, restType: typeAt(b.x, b.y), track: b.track, bounces: b.bounces || [], dialed });
}
const kind0 = p => shotKind(p);
function drawAimGuide(p) {
  if (!['aim', 'power', 'return'].includes(G.phase)) return;
  const mo = G.mystery && kind0(p) !== 'putt' ? G.mystery.off * Math.min(1, G.mystery.t / .6, (G.mystery.dur - G.mystery.t) / .8) : 0, F = [Math.sin(G.aim + mo), Math.cos(G.aim + mo)], kind = shotKind(p);
  if (kind === 'putt') {
    ctx.fillStyle = 'rgba(255,255,255,.85)'; for (let k = .35; k < G.tgt; k += .35) { const q = projG(p.x + F[0] * k, p.y + F[1] * k); if (q) ctx.fillRect(Math.round(q.x), Math.round(q.y), 1, 1); }
    const q = projG(p.x + F[0] * G.tgt, p.y + F[1] * G.tgt); if (q) { ctx.strokeStyle = '#ff7a2a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(q.x, q.y, 4, 2, 0, 0, 7); ctx.stroke(); }
    // slope direction (downhill arrows) before the putt
    for (let i = -4; i <= 4; i++) for (let j = 0; j <= 7; j++) { const wx = p.x + F[0] * j * 2.2 + F[1] * i * 2.2, wy = p.y + F[1] * j * 2.2 - F[0] * i * 2.2, t = typeAt(wx, wy), s = hole().slope(wx, wy, t); if (!s || t !== T.GREEN) continue;
      const m = Math.hypot(s[0], s[1]), dx = -s[0] / m, dy = -s[1] / m, len = yd(.4 + m * 18), a = projG(wx, wy), b = projG(wx + dx * len, wy + dy * len); if (!a || !b) continue;
      ctx.strokeStyle = m > .03 ? 'rgba(255,220,90,.8)' : 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.fillStyle = ctx.strokeStyle; ctx.fillRect(Math.round(b.x) - 1, Math.round(b.y) - 1, 3, 3); }
    return;
  }
  const e = estimate();
  ctx.fillStyle = '#fff'; for (let i = 0; i < e.trail.length; i += 8) { const t = e.trail[i]; const q = proj(t[0], t[1], t[2]); if (q) ctx.fillRect(Math.round(q.x), Math.round(q.y), 2, 2); }
  const L = projG(e.land[0], e.land[1]);
  if (L) { // landing area + target marker
    const perp = [F[1], -F[0]], a1 = projG(e.land[0] + perp[0] * e.spread, e.land[1] + perp[1] * e.spread), a2 = projG(e.land[0] - perp[0] * e.spread, e.land[1] - perp[1] * e.spread), d1 = projG(e.land[0] + F[0] * e.spread * .6, e.land[1] + F[1] * e.spread * .6);
    if (a1 && a2 && d1) { const rx = Math.max(4, Math.hypot(a1.x - a2.x, a1.y - a2.y) / 2), ry = Math.max(2, Math.abs(d1.y - L.y)); ctx.fillStyle = 'rgba(255,140,60,.22)'; ctx.strokeStyle = 'rgba(255,200,120,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(L.x, L.y, rx, ry, Math.atan2(a1.y - a2.y, a1.x - a2.x), 0, 7); ctx.fill(); ctx.stroke(); }
    if (p.focus > 0 && itemsOn() && kind === 'full') { const r2 = clamp(L.s * 1.2, 3, 6), pz = 1 + .25 * Math.sin(performance.now() / 120); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L.x - 10 * pz, L.y); ctx.lineTo(L.x - 4, L.y); ctx.moveTo(L.x + 4, L.y); ctx.lineTo(L.x + 10 * pz, L.y); ctx.moveTo(L.x, L.y - 6 * pz); ctx.lineTo(L.x, L.y - 3); ctx.moveTo(L.x, L.y + 3); ctx.lineTo(L.x, L.y + 6 * pz); ctx.stroke(); ctx.strokeStyle = '#7ae8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(L.x, L.y, r2 * 1.6, r2 * .9, 0, 0, 7); ctx.stroke(); }
    ctx.strokeStyle = '#ff6a1a'; ctx.lineWidth = 2; const r = clamp(L.s * 1.8, 4, 9); ctx.beginPath(); ctx.ellipse(L.x, L.y, r, r * .55, 0, 0, 7); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(L.x) - 1, Math.round(L.y) - 1, 3, 3);
  }
  // roll line to the estimated stop (Dialed In: the real bounce-and-roll path, with the first bounce marked)
  if (e.dialed) { ctx.strokeStyle = SPECIAL['dialed-in'].col; ctx.lineWidth = 2; ctx.beginPath(); [e.land].concat(e.track).concat([e.rest]).forEach((pt, i) => { const q = projG(pt[0], pt[1]); if (!q) return; i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }); ctx.stroke();
    e.bounces.slice(0, 3).forEach((bn, i) => { const q = projG(bn[0], bn[1]); if (!q) return; ctx.fillStyle = i ? '#ffb07a' : '#ffffff'; ctx.fillRect(Math.round(q.x) - 2, Math.round(q.y) - 2, 4, 4); if (i === 0) txt(bn[2] === T.PATH ? 'PATH KICK' : '1ST BOUNCE', q.x, q.y - 12, 8, SPECIAL['dialed-in'].col, 'center'); }); }
  const steps = Math.max(2, Math.ceil(e.roll / .8)); ctx.fillStyle = 'rgba(255,240,150,.9)';
  for (let i = 1; i <= (e.dialed ? 0 : steps); i++) { const q = projG(lerp(e.land[0], e.rest[0], i / steps), lerp(e.land[1], e.rest[1], i / steps)); if (q) ctx.fillRect(Math.round(q.x), Math.round(q.y), 1, 1); }
  const R = projG(e.rest[0], e.rest[1]); if (R) { ctx.strokeStyle = PENALTY(e.restType) || e.restType === T.OB ? '#ff3a3a' : '#ffe680'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(R.x - 3, R.y - 2); ctx.lineTo(R.x + 3, R.y + 2); ctx.moveTo(R.x + 3, R.y - 2); ctx.lineTo(R.x - 3, R.y + 2); ctx.stroke(); }
}

/* ---------- HUD ---------- */
function chunk(s, x, y, size, col, al = 'center') { ctx.font = size + 'px "Lilita One", sans-serif'; ctx.textAlign = al; ctx.textBaseline = 'top'; ctx.fillStyle = '#1d2029'; ctx.fillText(s, x, y + 2); ctx.fillStyle = col; ctx.fillText(s, x, y); }
function txt(s, x, y, size = 8, col = '#fff', al = 'left', sh = '#0a1022') { ctx.font = size + 'px "Press Start 2P", monospace'; ctx.textAlign = al; ctx.textBaseline = 'top'; if (sh) { ctx.fillStyle = sh; ctx.fillText(s, x + 1, y + 1); } ctx.fillStyle = col; ctx.fillText(s, x, y); }
function plate(x, y, w, h) { // slate keycap panel: dark edge, top highlight, 2 px drop
  x = Math.round(x); y = Math.round(y); ctx.fillStyle = '#1d2029'; ctx.fillRect(x + 1, y + h, w - 2, 2); ctx.fillRect(x, y + 1, w, h - 1); ctx.fillRect(x + 1, y, w - 2, 1);
  ctx.fillStyle = 'rgba(53,58,74,.96)'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2); ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(x + 2, y + 1, w - 4, 1); }
const fmtDist = (d, putt) => putt || toYd(d) < 15 ? Math.max(1, Math.round(toFt(d))) + ' FT' : Math.round(toYd(d)) + ' YD'; // d in meters
function isPressure(p) {
  if (G.practice || G.holeIdx !== 2) return false;
  const act = activeIdx(), proj2 = q => (G.po ? 0 : regTotal(q)) + q.strokes, me = proj2(p), lead = Math.min(...act.map(i => proj2(G.players[i])));
  return act.length > 1 && me - lead <= 2;
}
const isPort = () => document.body.classList.contains('port');
function drawHUD() {
  const h = hole(), p = curP(), w = wind(), port = isPort();
  // hole, distance/wind and golfer plates are live page elements (#hud); the canvas keeps the minimap and meter
  const far = p && G.phase === 'aim' && shotKind(p) !== 'putt' && !G.calib && pinFar();
  if (p && G.phase !== 'flyover' && port) { if (far && G.mode !== 'dash') drawMinimap(p, false); if (['aim', 'power', 'return', 'swing'].includes(G.phase)) drawMeter(p); }
  else if (p && G.phase !== 'flyover') {
    if (!G.calib && G.mode !== 'dash') drawMinimap(p, far);
    if (['aim', 'power', 'return', 'swing'].includes(G.phase)) drawMeter(p);
  }
  if (G.banner) { const b = G.banner, a = clamp(b.t / .2, 0, 1) * clamp((b.life - b.t) / .3, 0, 1); ctx.globalAlpha = a;
    ctx.font = '22px "Lilita One", sans-serif'; const bw = Math.max(ctx.measureText(b.big).width, b.small ? b.small.length * 8 : 0) + 30;
    plate(W / 2 - bw / 2, 106, bw, b.small ? 50 : 34); chunk(b.big, W / 2, 110, 22, b.col || '#ffd23f'); if (b.small) txt(b.small, W / 2, 140, 8, '#fff', 'center'); ctx.globalAlpha = 1; }
  if (G.phase === 'flyover') drawFlyoverLabels();
  if (p && G.mode !== 'dash' && !G.calib && ['aim', 'power', 'return'].includes(G.phase) && shotKind(p) === 'putt') try { drawGreenRead(p); } catch (e) { console.warn(e); }
}
function drawHUDBannerOnly() { const b = G.banner, a = clamp(b.t / .2, 0, 1) * clamp((b.life - b.t) / .3, 0, 1); ctx.globalAlpha = a; ctx.font = '16px "Press Start 2P", monospace'; const bw = Math.max(ctx.measureText(b.big).width, b.small ? b.small.length * 8 : 0) + 28;
  plate(W / 2 - bw / 2, 56, bw, b.small ? 46 : 32); txt(b.big, W / 2, 64, 16, b.col || '#ffd23f', 'center'); if (b.small) txt(b.small, W / 2, 86, 8, '#fff', 'center'); ctx.globalAlpha = 1; }
const CLUB_NAMES = { DR: 'DRIVER', HY: 'HYBRID', '7I': '7 IRON', WG: 'WEDGE', PT: 'PUTTER' };
let hudCache = {};
function setTxt(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; const el = document.getElementById(id); if (el) el.textContent = v; } }
function setHtml(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; const el = document.getElementById(id); if (el) el.innerHTML = v; } }
function updateHud() { // live UI over the course: hole UL, yardage + wind UR, golfer + club LL
  const el = $('#hud'), p = curP(), show = $('#game').classList.contains('on') && !BL.on && COURSE && G.phase !== 'flyover' && G.phase !== 'idle' && !!p;
  if (el.hidden === show) el.hidden = !show; if (!show) return;
  const h = hole(), w = wind(), kind = shotKind(p), putt = kind === 'putt', d = pinDistP(p), fr = frontDist(p, Math.atan2(h.pin[0] - p.x, h.pin[1] - p.y), d);
  setTxt('hName', G.ring ? 'RING SHOT' : h.name); setTxt('hSub', (G.po ? 'SUDDEN DEATH ' + G.po.round + ' · ' : '') + 'HOLE ' + h.n + ' / PAR ' + h.par + (G.ring ? ' · RINGS ' + G.ring.rings.filter(r => r.passed).length + '/' + G.ring.rings.length : G.practice ? ' · PRACTICE' : ''));
  setTxt('hWx', liveLine()); setTxt('hYd', fmtDist(d, putt)); setHtml('hWind', `WIND ${w.mph} MPH <i id="hArrow" aria-hidden="true"></i>`);
  const ar = document.getElementById('hArrow'); if (ar) ar.style.transform = `rotate(${Math.round(((w.dir - cam.yaw) * 180 / Math.PI) - 90)}deg)`;
  setTxt('hFront', fr != null ? 'FRONT ' + Math.round(toYd(fr)) + ' YD' : putt ? 'ON THE GREEN' : '');
  const tag = G.ring ? 'RING' : G.practice ? 'PRACTICE' : p.human ? 'P' + p.num : 'CPU';
  setHtml('hPlayer', `${esc(p.name.toUpperCase())}<span class="tag ${p.human ? 'hum' : 'cpu'}">${tag}</span>${isPressure(p) && ['handoff', 'aim', 'power', 'return'].includes(G.phase) ? '<span class="tag pr">PRESSURE</span>' : ''}`);
  const c = CLUBS[p.club]; setTxt('hClub', (CLUB_NAMES[c.id] || c.name) + (putt ? '' : kind === 'chip' ? ' · CHIP' : '') + (p.low && !putt ? ' · LOW' : ''));
  let info = 'LIE ' + SURF[p.lie].name; if (!putt && ['aim', 'power', 'return'].includes(G.phase)) { const e = estimate(); info += ` · CARRY ${Math.round(toYd(e.carry))} · ROLL ${Math.round(toYd(e.roll))}${e.banked ? ' · BANK' : ''}`; } else if (putt) info += ' · MAX ' + Math.round(toFt(G.puttMax)) + ' FT';
  setTxt('hInfo', info);
  { const sp = p.g.special, st = p.specialUsed ? 'USED' : p.armed ? 'ARMED' : specialBlock(p) ? '—' : 'READY'; setHtml('hSp', sp ? `<i style="color:${SPECIAL[sp.id].col}">★</i> ${esc(sp.name.toUpperCase())} <em class="s-${st === '—' ? 'na' : st.toLowerCase()}">${st}</em>` : ''); }
}
function pinFar() { const pin = hole().pin, q = projG(pin[0], pin[1]); return !q || q.y < 0 || q.x < 0 || q.x > W || FLAG_M * q.s < 14; }
function drawMinimap(p, big) { // overhead preview of the whole hole (bigger when the pin is too far to read from here)
  const C = COURSE, M = big ? C.mmBig : { mm: C.mm, mw: C.mmW, mh: C.mmH }, mw = M.mw, mh = M.mh, mx = W - 6 - mw, my = big && isPort() ? 6 : 56; plate(mx - 2, my - 2, mw + 4, mh + 4); ctx.drawImage(M.mm, mx, my);
  if (big) { txt('HOLE MAP', mx + mw / 2, my + mh - 10, 8, '#ffd23f', 'center'); }
  const sc = mw / (C.tw / TPM), mp = (x, y) => [mx + (x - C.x0) * sc, my + mh - (y - C.y0) * sc], h = hole();
  const pn = mp(h.pin[0], h.pin[1]); ctx.fillStyle = '#ff3a1a'; ctx.fillRect(Math.round(pn[0]), Math.round(pn[1]) - 3, 2, 4);
  G.players.forEach((q, i) => { if (q.holed) return; const m = mp(q.x, q.y); ctx.fillStyle = i === G.cur ? '#fff' : q.human ? '#ffd23f' : '#6aa8ff'; ctx.fillRect(Math.round(m[0]) - 1, Math.round(m[1]) - 1, 2, 2); });
  if (['aim', 'power', 'return'].includes(G.phase) && shotKind(p) !== 'putt') { const e = estimate(), a = mp(p.x, p.y), b = mp(e.land[0], e.land[1]), c = mp(e.rest[0], e.rest[1]);
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.strokeStyle = '#ffe680'; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); ctx.fillStyle = '#ff6a1a'; ctx.fillRect(Math.round(b[0]) - 1, Math.round(b[1]) - 1, 3, 3); }
}

/* ---------- three-press meter ---------- */
const A0 = .14, EW = .3;
const M = { t: 0, u: A0, P: 0, e: 0, swingT: 0, launched: false, shot: null, speedVar: 0, wob: 0 };
const meterSpec = kind => kind === 'full' ? { w: 220, up: 1.0, back: 1.35 } : armed(curP(), 'clutch-mode') && kind === 'putt' ? { w: 180, up: 2.5, back: .7 } : { w: 150, up: 1.4, back: .95 };

/* ---------- swing power: drawn on the timing strip in the Aura Clash style (see tbarFx) ---------- */
const POW = { on: false };
function powSync() { }
/* The timing strip is a page element (#tbar) laid over the canvas band; drawMeter just says which golfer it is for this frame. */
const TB = { want: null, key: '' };
function drawMeter(p) { TB.want = p; }
/* power levels on the strip: LV.1 at a third, LV.2 at two thirds, LV.3 MAX near full. Flames lick the fill, embers rise, lightning crackles at LV.2+. */
const TBX = { lv: 0, parts: [], bolts: [], t: 0, lastBolt: 0 };
function tbarFx(el, kind, going) {
  const P = going ? clamp(M.P || 0, 0, 1) : 0, lv = kind === 'putt' || !going ? 0 : P >= .97 ? 3 : P >= .66 ? 2 : P >= .33 ? 1 : 0, lvEl = el.querySelector('.tb-lv');
  if (lv !== TBX.lv) { if (lv > TBX.lv && G.phase === 'power') { Snd.play(['', 'aLv1', 'aLv2', 'aLv3'][lv]); lvEl.classList.add('pop'); setTimeout(() => lvEl.classList.remove('pop'), 160); if (lv === 3) { shake(2); try { const S = SK(), b = el.querySelector('.tb-pill').getBoundingClientRect(); if (S) { S.burst(b.right - 8, b.top + b.height / 2, { r: 46 }); skWord(S, 'MAX!', b.right - 20, b.top - 40, { size: 46, rot: -.12, life: .8 }); } } catch (e) { } } }
    TBX.lv = lv; el.classList.toggle('l1', lv === 1); el.classList.toggle('l2', lv === 2); el.classList.toggle('l3', lv === 3); lvEl.textContent = lv === 3 ? 'LV.3 MAX!' : 'LV.' + lv; }
  lvEl.style.display = kind === 'putt' ? 'none' : '';
  const cv = el.querySelector('.tb-fx'); if (!cv || settings.reduce) return; const pill = el.querySelector('.tb-pill'), pw = pill.offsetWidth, ph = pill.offsetHeight, K = 3, cw = Math.ceil((pw + 80) / K), chh = Math.ceil((ph + 70) / K);
  if (cv.width !== cw || cv.height !== chh) { cv.width = cw; cv.height = chh; cv.style.height = chh * K + 'px'; }
  const x = cv.getContext('2d'); x.clearRect(0, 0, cw, chh); TBX.t += 1 / 60; const base = chh - Math.ceil((ph + 6) / K) + 2, x0 = Math.round((40 + pw * A0) / K), x1 = Math.round((40 + pw * (A0 + (1 - A0) * P)) / K);
  if (lv > 0 && x1 > x0) { // flames: chunky pixel tongues along the top of the fill, taller with each level
    const hMax = [0, 5, 9, 14][lv];
    for (let i = x0; i < x1; i++) { const n = Math.sin(i * .9 + TBX.t * 14) * .5 + Math.sin(i * .37 - TBX.t * 9) * .5, h = Math.max(1, Math.round(hMax * (.55 + .45 * n) * Math.min(1, (x1 - i) / 4 + .3)));
      for (let k = 0; k < h; k++) { const f = k / h; x.fillStyle = f < .3 ? '#e8194a' : f < .6 ? '#ff6a1a' : f < .85 ? '#ffb04a' : '#fff3a0'; x.fillRect(i, base - k, 1, 1); } }
    if (Math.random() < .35 * lv) TBX.parts.push({ x: x0 + Math.random() * (x1 - x0), y: base - 2, vy: -(10 + Math.random() * 18), life: .6 + Math.random() * .4, t: 0, c: Math.random() < .3 ? '#7ae8ff' : '#ffe680' });
    if (lv >= 2 && TBX.t - TBX.lastBolt > (lv === 3 ? .12 : .35) + Math.random() * .2) { TBX.lastBolt = TBX.t; const pts = [], bx = x0 + Math.random() * (x1 - x0); let yy = base - hMax - 2 - Math.random() * 6, xx = bx; for (let k = 0; k < 5; k++) { pts.push([xx, yy]); xx += (Math.random() - .5) * 10; yy += 3 + Math.random() * 3; } TBX.bolts.push({ pts, t: 0 }); } }
  TBX.parts = TBX.parts.filter(q => (q.t += 1 / 60) < q.life); for (const q of TBX.parts) { q.y += q.vy / 60; x.fillStyle = q.c; x.fillRect(Math.round(q.x + Math.sin(q.t * 9) * 1.5), Math.round(q.y), 1, q.t < .2 ? 2 : 1); }
  TBX.bolts = TBX.bolts.filter(b => (b.t += 1 / 60) < .12); for (const b of TBX.bolts) { x.strokeStyle = '#17121f'; x.lineWidth = 3; x.beginPath(); b.pts.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); x.strokeStyle = b.t < .05 ? '#ffffff' : '#7ae8ff'; x.lineWidth = 1; x.stroke(); }
}
function tbarSync() {
  const el = $('#tbar'), p = TB.want; TB.want = null; if (!el) return; const show = !!p && $('#game').classList.contains('on') && !BL.on;
  el.classList.toggle('on', show); if (!show) return;
  const kind = shotKind(p), sp = meterSpec(kind), w = sp.w, x = Math.round(W / 2 - w / 2), y = PH - 32, zw = zoneW(p, kind) * EW, u = parseFloat($('#stage').style.getPropertyValue('--u')) || 1;
  const pc = v => (clamp(v, 0, 1) * 100).toFixed(2) + '%', fs = Math.max(11, Math.round(7.5 * u)), h = Math.max(12, Math.round(9 * u));
  el.style.left = Math.round(x * u) + 'px'; el.style.top = Math.round((OY + y - 2) * u) + 'px'; el.style.width = Math.round(w * u) + 'px';
  el.style.setProperty('--h', h + 'px'); el.style.setProperty('--fs', fs + 'px'); el.style.setProperty('--a0', pc(A0));
  const q = s => el.querySelector(s), fill = q('.tb-fill'), Y = q('.tb-y'), Gz = q('.tb-g'), t = q('.tb-t'), n = q('.tb-n');
  Y.style.left = pc(A0 - zw * 2.2); Y.style.width = pc(zw * 4.4); Gz.style.left = pc(A0 - zw); Gz.style.width = pc(zw * 2);
  const going = G.phase === 'power' || G.phase === 'return' || G.phase === 'swing';
  fill.style.width = going ? pc((1 - A0) * M.P) : '0%'; tbarFx(el, kind, going);
  t.style.left = pc(A0 + clamp(G.tgt / carryMax(p), 0, 1) * (1 - A0));
  el.classList.toggle('go', G.phase !== 'aim'); n.style.left = pc(M.u);
  el.classList.toggle('pres', isPressure(p) && going);
  const lab = { aim: p.human ? (kind === 'putt' ? 'Start the putt' : kind === 'chip' ? 'Start the chip' : 'Start the swing') : 'CPU reading it', power: 'Lock the power', return: 'Hit the green window!', swing: '' }[G.phase] || '';
  const club = kind === 'putt' ? 'PUTT' : kind === 'chip' ? 'CHIP' : CLUBS[p.club].id; if (TB.key !== lab + club) { TB.key = lab + club; q('.tb-lab').textContent = lab; q('.tb-club').textContent = club; }
}
function press() {
  if (G.mode === 'dash' && (G.phase === 'dash' || G.phase === 'dwait' || G.phase === 'ddone')) { if (G.phase === 'dash') dashPress(); return; }
  if (G.phase !== 'flyover' && SQ[0] && curP() && curP().human) SQ[0].s.v -= 9; // keys and pads squash the Swing button too
  if (G.phase === 'flyover') { endFlyover(); return; }
  const p = curP(); if (!p) return;
  if (G.phase === 'aim') { G.phase = 'power'; M.t = 0; M.u = A0; M.P = 0; M.retimed = false; Snd.play('start'); }
  else if (G.phase === 'power') { lockPower(); }
  else if (G.phase === 'return') { if (armed(p, 'tilt-meter') && !M.retimed) { M.retimed = true; M.u = A0 + M.P * (1 - A0); M.t = 0; Snd.play('lock'); banner('TILT METER', 'POWER LOCKED. TIME IT AGAIN', 1.1, SPECIAL['tilt-meter'].col); shake(1.5); return; } M.e = clamp((M.u - A0) / EW, -1, 1); fire(); }
}
function lockPower() { G.phase = 'return'; M.t = 0; Snd.play('lock'); }
function fire() { const p = curP(), kind = shotKind(p); G.phase = 'swing'; M.swingT = 0; M.launched = false; M.animT = kind === 'full' ? 330 : 0; M.cue = kind === 'full' ? (REAR_META ? REAR_META.impactTimeMs : 420) : SHORT_CUE; M.shot = resolveShot(p, kind, M.P, M.e, G.aim, false); if (kind !== 'putt') Snd.play('whoosh'); }
function updateMeter(dt) {
  const p = curP(); if (!p) return; const sp = meterSpec(shotKind(p)), pres = isPressure(p);
  const clutch = armed(p, 'clutch-mode'), vary = pres && !clutch ? (10 - p.g.nerves) * .07 : 0, wob = shotKind(p) === 'putt' && !clutch ? (10 - p.g.putting) * .004 : 0;
  if (G.phase === 'power') { M.t += dt; const f = 1 + vary * Math.sin(M.t * 8.3); M.u = Math.min(1, M.u + dt * (1 - A0) / sp.up * f); M.P = (M.u - A0) / (1 - A0); if (M.u >= 1) lockPower(); }
  else if (G.phase === 'return') { M.t += dt; const f = 1 + vary * Math.sin(M.t * 11 + 1.3); M.u -= dt * (1 - A0) / sp.up * sp.back * f; M.u += wob * Math.sin(M.t * 21) * dt * 8;
    if (M.u < A0 - EW * .95) { M.e = -.95; fire(); } }
  else if (G.phase === 'swing') { M.swingT += dt; M.animT += dt * 1000; if (M.animT >= M.cue && !M.launched) { M.launchAnimT = M.animT; launch(M.shot); } } // ball leaves at the sheet's impact cue
}

/* ---------- shots ---------- */
const ball = newBall(0, 0);
let shotId = 0, settledId = -1;
function launch(shot) {
  const p = curP(); p.prevX = p.x; p.prevY = p.y; p.prevLie = p.lie; if ([T.SAND, T.ROUGH, T.WASH, T.HARD].includes(p.lie) || p.penNow) p.scr = true; G.shotFrom = pinDistP(p); G.shotKind = shotKind(p); G.shotClub = p.club; G.shotTee = !p.teed; p.strokes++; p.teed = true; shotId++; G.shotCount = (G.shotCount || 0) + 1;
  Object.assign(ball, newBall(p.x, p.y)); ball.trail = []; launchBall(ball, shot, wind());
  G.shotYaw = shot.yaw; G.follow = !settings.reduce && !shot.putt && shot.carry > yd(60); G.flightT = 0; G.shotTag = shot.tag;
  ball.putt = !!shot.putt; Snd.play(shot.putt ? 'putt' : 'hit'); impactFx(p, shot);
  if (G.mode === 'dash' && DASH.on) { const r = DASH.racers[G.cur]; if (r) { dashOnLaunch(r, ball); r.lastStand = { x: p.prevX, y: p.prevY }; } }
  if (G.shotKind === 'full' && !G.practice) { if (p.hazy > 0) p.hazy--; if (p.focus > 0) p.focus = 0; } // item effects spend on committed full swings; putts and practice don't count
  G.shotSpecial = null; G.spTrail = null; if (shot.special) { p.specialUsed = true; p.armed = false; G.shotSpecial = shot.special; specialFx(p, shot); if (!G.auto) revealCard(p.name, ((p.g.special && p.g.special.name) || 'SPECIAL').toUpperCase(), SPECIAL[shot.special].col, { dur: 2.1 }); } // charge spent at launch; saved with this shot's result in finishShot
  if (shot.tag && shot.tag !== 'PURE') banner(shot.tag + '!', null, .9, '#ff8a5a');
  if (!p.human || G.auto) G.cpuSpin = G.cpu && G.cpu.spin && !ball.spin ? { dir: G.cpu.spin, at: shot.T * (.35 + Math.random() * .3) } : null;
  G.phase = 'flight'; M.launched = true; G.relief = null;
}
function ballEvent(e) {
  landFx(e, ball);
  if (e === 'cactus') { Snd.play('cactus'); shake(2); banner('CACTUS!', 'THAT ONE STINGS', 1.2, '#7dff6a'); }
  else if (e === 'tree') { Snd.play('leaf'); banner('BRANCHES!', 'KNOCKED DOWN', 1.1, '#b4e07a'); }
  else if (e === 'mesa') { Snd.play('clack'); shake(3); banner('OFF THE ROCKS', null, 1.1, '#ff8a3d'); }
  else if (e === 'bank') { Snd.play('path'); shake(2.5); banner('CART PATH KICK!', null, 1.1, '#c9d6ff'); }
  else if (e === 'path') { Snd.play('path'); shake(1.5); }
  else if (e === 'lucky') { Snd.play('spKick'); shake(3); callout('LUCKY KICK!', SPECIAL['lucky-kick'].col); fx('foam', ball.x, ball.y, gz(ball.x, ball.y) + .6, { scale: .55 }); burst(ball.x, ball.y, gz(ball.x, ball.y), 22, ['#ffd23f', '#fff6c8', '#ffffff'], 4, 6, .1, .8); }
  else if (e === 'lip') { Snd.play('rattle'); banner('LIP OUT!', null, 1.1, '#ff8a5a'); }
  else if (e === 'backspin' && ball.sp === 'picture-perfect') { Snd.play('spCheck'); callout('CHECK!', SPECIAL['picture-perfect'].col); fx('sparkle', ball.x, ball.y, gz(ball.x, ball.y) + .3, { add: true, life: .8 }); }
  else if (e === 'backspin' || e === 'topspin') Snd.play('whoosh');
  else Snd.play(e);
}
function settle() {
  if (settledId === shotId) return; settledId = shotId; // a shot resolves exactly once
  const p = curP(), b = ball, h = hole(); p.x = b.x; p.y = b.y;
  G.lastPen = false; if (b.mode === 'cup') { p.holed = true; p.lie = T.GREEN; cupFx(p, p.strokes < hole().par); if (G.shotKind === 'putt' && G.shotFrom > yd(5)) callout('WHAT A PUTT!', '#7dff6a'); else if (G.shotKind !== 'putt') callout(p.strokes === 1 ? 'ACE!!' : 'IN THE HOLE!', '#7dff6a'); scoreBanner(p); finishShot(); return; }
  const t = typeAt(p.x, p.y);
  if (t === T.OB) { p.strokes++; p.penNow++; G.relief = { x: p.prevX, y: p.prevY, label: 'REPLAY' }; p.x = p.prevX; p.y = p.prevY; p.lie = p.prevLie; if (p.lie === T.TEE) p.teed = false;
    G.lastPen = true; Snd.play('bad'); banner('OUT OF BOUNDS', '+1 STROKE. REPLAY FROM LAST SPOT', 2.2, '#ff6a5a'); }
  else if (PENALTY(t)) { p.strokes++; p.penNow++; const r = reliefSpot(COURSE, p.x, p.y); G.relief = { x: r[0], y: r[1], label: 'DROP', fromX: p.x, fromY: p.y }; try { skPenalty(p.x, p.y); } catch (e) { } p.x = r[0]; p.y = r[1];
    G.lastPen = true; Snd.play('bad'); banner(t === T.ROCK ? 'RED ROCK' : t === T.LOT ? 'IN THE BACK LOT' : 'DESERT', '+1 PENALTY. DROP AT THE MARKER', 2.2, '#ff8a3d'); }
  else { const msg = { [T.GREEN]: ['ON THE GREEN', '#7dff6a'], [T.SAND]: ['BUNKER', '#ffe9a0'], [T.WASH]: ['IN THE WASH', '#ffcf8a'], [T.PATH]: ['CART PATH ONLY!', '#c9d6ff'], [T.FAIR]: ['FAIRWAY', '#7dff6a'], [T.ROUGH]: ['ROUGH', '#b4e07a'], [T.FRINGE]: ['FRINGE', '#b4e07a'], [T.HARD]: ['HARDPAN', '#ffcf8a'], [T.TEE]: ['STILL ON THE TEE', '#ff8a5a'] }[t];
    if (msg && !(G.banner && G.banner.t < .6)) banner(msg[0], fmtDist(pinDistP(p)) + ' TO PIN', 1.3, msg[1]); }
  p.lie = typeAt(p.x, p.y); if (p.lie === T.OB || PENALTY(p.lie)) p.lie = T.ROUGH;
  if (!p.holed && pinDistP(p) < yd(.34) && p.strokes < PICKUP) { p.strokes++; p.holed = true; p.x = h.pin[0]; p.y = h.pin[1]; Snd.play('cup'); cupFx(p, p.strokes < h.par); scoreBanner(p, 'TAP-IN'); }
  if (!p.holed && p.strokes >= PICKUP) { p.strokes = PICKUP; p.holed = true; banner('PICKED UP', p.name.toUpperCase() + ' RECORDS ' + PICKUP, 2, '#ff6a5a'); }
  if (p.strokes > PICKUP) p.strokes = PICKUP;
  finishShot();
}
function finishShot() { try { reactToShot(curP()); } catch (e) { console.warn(e); } if (G.debug.onSettle) G.debug.onSettle(curP()); saveTournament(); }
function scoreName(s, par) { const d = s - par; if (s === 1) return 'ACE!!'; return { '-3': 'ALBATROSS!', '-2': 'EAGLE!', '-1': 'BIRDIE!', 0: 'PAR', 1: 'BOGEY', 2: 'DOUBLE BOGEY', 3: 'TRIPLE BOGEY' }[d] || '+' + d; }
function scoreBanner(p, pre) { const par = hole().par, d = p.strokes - par; if (!pre) Snd.play('cup'); setTimeout(() => { if (d < 0) { Snd.play('hapScore'); setTimeout(() => Snd.play('clap'), 250); } else Snd.play(d === 0 ? 'par' : 'bad'); if (d >= 2) Snd.play('groan'); }, 350);
  banner(scoreName(p.strokes, par), (pre ? pre + ' · ' : '') + p.name.toUpperCase() + ' CARDS ' + p.strokes, 2.2, d < 0 ? '#7dff6a' : d === 0 ? '#ffd23f' : '#ff8a5a'); if (d < 0 && !G.auto) revealCard(p.name, scoreName(p.strokes, par).replace(/!+$/, ''), '#7dff6a', { dur: 2.3 }); }
function banner(big, small, life = 1.4, col) { G.banner = { big, small, life, t: 0, col }; }

/* ---------- turns ---------- */
function defaultSetup(p) {
  const h = hole(), atTee = !p.teed && p.lie === T.TEE, aimPt = atTee ? h.teeAim : h.pin;
  G.aim = Math.atan2(aimPt[0] - p.x, aimPt[1] - p.y); const d = Math.hypot(aimPt[0] - p.x, aimPt[1] - p.y); p.low = false;
  if (p.lie === T.GREEN || (p.lie === T.FRINGE && pinDistP(p) < yd(14))) { p.club = PT; G.puttMax = puttMaxFor(pinDistP(p)); G.tgt = pinDistP(p); }
  else { let c = WG; for (let i = WG; i >= 0; i--) { if (atTee && i === 0 && h.par > 3) { c = 0; break; } const m = CLUBS[i].carry * powerMult(p.g) * lieCarry(p.g, p.lie); if (m >= d - (i === WG ? 0 : yd(4))) { c = i; break; } c = i; }
    if (p.lie !== T.TEE && p.lie !== T.FAIR && p.lie !== T.HARD && c === 0) c = 1;
    p.club = c; G.tgt = Math.min(d, carryMax(p)); }
  if (G.ring && p.club !== PT) { const r = G.ring.rings.find(q => !q.passed); if (r) { const dr = Math.hypot(r.x - p.x, r.y - p.y), dir = Math.atan2(r.x - p.x, r.y - p.y);
    if (dr > yd(8) && Math.abs(angDiff(dir - r.yaw)) < 1.2) { p.club = r.club; G.aim = dir; G.tgt = clamp(dr / r.fr, yd(5), carryMax(p)); } } }
  EST = null;
}
function nextTurn() {
  if (G.mode === 'dash') { dashAfterShot(); return; }
  if (G.practice) { const p = G.players[0]; if (p.holed) { practiceReset(); return; } G.cur = 0; }
  else { const left = G.order.filter(i => !G.players[i].holed); if (!left.length) { holeComplete(); return; }
    const unteed = left.filter(i => !G.players[i].teed); G.cur = unteed.length ? unteed[0] : left.slice().sort((a, b) => pinDistP(G.players[b]) - pinDistP(G.players[a]))[0]; }
  const p = curP(); G.players.forEach(q => { q.armed = false; q.feet = null; }); defaultSetup(p); frameFor(p); aimCamTarget(); Object.assign(ball, newBall(p.x, p.y));
  M.P = 0; M.u = A0; M.launched = false; G.relief = null; G.cpu = null; syncControls();
  const humans = G.players.filter(q => q.human).length;
  if (p.human && G.auto) G.cpu = planCPU(p);
  if (p.human && humans > 1 && !G.practice) { G.phase = 'handoff'; showHandoff(p); }
  else { G.phase = 'aim'; if (!p.human) { G.cpu = planCPU(p); banner(p.name.toUpperCase(), 'CPU · ' + fmtDist(pinDistP(p), shotKind(p) === 'putt') + ' TO PIN', 1.1, '#6aa8ff'); }
    else { banner(p.name.toUpperCase(), 'YOUR SHOT · ' + fmtDist(pinDistP(p), shotKind(p) === 'putt') + ' TO PIN', 1.2, '#ffd23f'); pabloCheck(p); } }
  if (G.pendingReact && G.phase === 'aim') { G.react = G.pendingReact; G.pendingReact = null; }
}
function showHandoff(p) {
  const sp = SPR[p.name]; $('#handImg').src = sp.src; $('#handImg').width = 107; $('#handImg').height = 160;
  $('#handH').textContent = 'Hand it to ' + p.name; $('#handTxt').textContent = `Player ${p.num} · ${hole().name.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())}${G.po ? ' (sudden death)' : ''} · shot ${p.strokes + 1} · ${fmtDist(pinDistP(p), p.lie === T.GREEN)} to the pin from the ${SURF[p.lie].name.toLowerCase()}${isPressure(p) ? ' · pressure shot' : ''}.${p.g.special ? ' Special ' + p.g.special.name + (p.specialUsed ? ' used.' : ' ready.') : ''}`;
  $('#ovHand').classList.add('on'); if (G.auto) setTimeout(handReady, 30); else setTimeout(() => $('#handGo').focus(), 50);
}
function handReady() { if (G.phase !== 'handoff') return; $('#ovHand').classList.remove('on'); G.phase = 'aim'; Snd.play('ui'); syncControls(); const p = curP(); if (p) pabloCheck(p); if (G.pendingReact) { G.react = G.pendingReact; G.pendingReact = null; } }

/* CPU: same clubs, stats, hazards and stroke rules; samples shots with its own error model */
function expStrokes(x, y, t, C) {
  const pin = C.hole.pin, d = Math.hypot(pin[0] - x, pin[1] - y) / U; // expectation table in yards
  if (t === T.GREEN) return d < .34 ? 1 : 1 + clamp(.15 + d * .06, 0, 1.4);
  let e = d <= 30 ? 2.3 + d * .004 : d <= 100 ? 2.42 + (d - 30) * .0045 : d <= 250 ? 2.74 + (d - 100) * .0055 : 3.56 + (d - 250) * .0045;
  e += { [T.SAND]: .35, [T.ROUGH]: .22, [T.WASH]: .25, [T.HARD]: .1, [T.PATH]: .08, [T.FRINGE]: -.08 }[t] || 0; return e;
}
function cpuErr(p, kind) { const r = zoneRating(p, kind), pres = isPressure(p) ? (10 - p.g.nerves) * .012 : 0; return { sdP: .025 + (10 - r) * .008 + pres * .5, sdE: .03 + (10 - r) * .018 + pres }; }
function simOutcome(p, kind, P, e, yaw, spin = 0) {
  const shot = resolveShot(p, kind, P, e, yaw, false), b = newBall(p.x, p.y); if (spin) { shot.spin = spin; shot.spinPow = spinPower(p); } launchBall(b, shot, kind === 'putt' ? null : wind()); runBall(b, COURSE, 1 / 60);
  if (b.mode === 'cup') return 0; const t = typeAt(b.x, b.y);
  if (t === T.OB) return 1 + expStrokes(p.x, p.y, p.lie, COURSE);
  if (PENALTY(t)) return 1.25 + expStrokes(b.x, b.y, T.ROUGH, COURSE);
  return expStrokes(b.x, b.y, t, COURSE);
}
function cpuSpecialWant(p, stage, plan) { // simple per-golfer judgement on when to spend the one charge
  if (p.specialUsed || !spId(p)) return false; const id = spId(p), h = hole(), d0 = toYd(pinDistP(p)), last = G.holeIdx === CUPN - 1 || !!G.po, kind = shotKind(p);
  if (stage === 'pre') { const tee = !p.teed && p.lie === T.TEE;
    if (id === 'sand-wizard') return p.lie === T.SAND;
    if (id === 'heavy-roller') return tee && h.par >= 4 && (last || h.par === 4 && Math.random() < .5);
    if (id === 'steady-line') return kind !== 'putt' && wind().mph >= 7 && (d0 > 60 || last);
    if (id === 'send-it') return kind === 'full' && (tee ? h.par === 5 : d0 > 200 && h.par === 5) && (last || Math.random() < .6);
    if (id === 'tilt-meter') return kind === 'full' && (isPressure(p) || last && !tee && d0 < 190);
    if (id === 'clutch-mode') return kind === 'putt' && d0 >= 2.5 && d0 <= 9 && (last || isPressure(p));
    if (id === 'dialed-in') return kind === 'full' && !tee && d0 > 60 && d0 < 260 && (last || Math.random() < .3);
    return false; }
  if (id === 'picture-perfect') return plan.club >= 2 && plan.club !== PT && d0 < 170 && d0 > 30 && (last || Math.random() < .5);
  if (id === 'planned-that') return p.lie === T.ROUGH && plan.club === WG && d0 < 50;
  if (id === 'lucky-kick') return plan.tag === 'bank' || last && !p.teed && plan.club <= 1;
  return false;
}
function planCPU(p) {
  if (p.item && itemsOn() && G.phase === 'aim' && shotKind(p) === 'full' && Math.random() < .6) activateItem(p);
  p.armed = false; if (cpuSpecialWant(p, 'pre') && !specialBlock(p)) p.armed = true; // armed before the sims, so they include its effect
  const plan = planCPU0(p);
  if (!p.armed && cpuSpecialWant(p, 'post', plan) && !specialBlock(p)) { p.armed = true; if (spId(p) === 'picture-perfect') plan.spin = 0; }
  if (p.armed && specialBlock(p)) p.armed = false;
  if (p.armed) { const id = spId(p); if (id === 'tilt-meter' && plan.execE !== undefined) plan.execE *= .45; // a retimed contact
    if (id === 'clutch-mode') plan.execP = plan.P + (plan.execP - plan.P) * .45;
    if (id === 'dialed-in') plan.execE *= .8; }
  return plan;
}
function planCPU0(p) {
  const h = hole(), err0 = cpuErr(p, shotKind(p)), plan = { wait: .7 + Math.random() * .5 };
  if (p.club === PT) {
    let best = null, bd = 1e9; const base = G.aim, d0 = pinDistP(p);
    for (let a = -14; a <= 14; a += .7) for (let f = .9; f <= 1.5; f += .05) {
      const P = d0 * f / G.puttMax; if (P > 1) continue; const shot = resolveShot(p, 'putt', P, 0, base + a * DEG, true), b = newBall(p.x, p.y); launchBall(b, shot); runBall(b, COURSE, 1 / 60);
      const sc = b.mode === 'cup' ? -1 + Math.abs(f - 1.12) * .1 : Math.hypot(b.x - h.pin[0], b.y - h.pin[1]); if (sc < bd) { bd = sc; best = { yaw: base + a * DEG, P, tgt: d0 * f }; } }
    Object.assign(plan, best, { club: PT, low: false }); plan.yaw += gauss() * (.5 + (10 - p.g.putting) * .18) * DEG; plan.P *= 1 + gauss() * (.03 + (10 - p.g.putting) * .01);
  } else {
    const d0 = pinDistP(p), atTee = !p.teed && p.lie === T.TEE, aims = [{ x: h.pin[0], y: h.pin[1], tag: 'pin' }].concat(h.aims.filter(a => Math.hypot(h.pin[0] - a.x, h.pin[1] - a.y) < d0 - yd(15) && (a.tag !== 'safe' && a.tag !== 'risky' && a.tag !== 'bank' || atTee)));
    const aggr = clamp(.35 + (p.g.power - 6) * .08 + (Math.random() - .5) * .7, 0, 1), cands = [];
    const blocked = COURSE.col.some(o => o.k === 'tree' && Math.hypot(o.x - p.x, o.y - p.y) < yd(28));
    for (const A of aims) { const d = Math.hypot(A.x - p.x, A.y - p.y), yaw = Math.atan2(A.x - p.x, A.y - p.y);
      for (let c = 0; c <= WG; c++) { if (c === 0 && !(p.lie === T.TEE || p.lie === T.FAIR || p.lie === T.HARD)) continue;
        for (const low of blocked ? [false, true] : [false]) { const save = [p.club, p.low]; p.club = c; p.low = low; const tgt = c === WG && d <= CHIP_MAX ? d : d, kind = shotKind(p, c, tgt), max = carryMax(p, c, kind, low);
          const ratio = tgt / max; if ((ratio > 1.08 && A.tag !== 'pin' && A.tag !== 'risky') || ratio < (c === WG ? .05 : .5) || ratio > 1.35) { [p.club, p.low] = save; continue; }
          for (const f of [.86, .94, 1]) { const P = clamp(ratio * f, .03, 1); const er = cpuErr(p, kind); let s = 0, s2 = 0; const N = 4;
            for (let k = 0; k < N; k++) { const v = simOutcome(p, kind, clamp(P + gauss() * er.sdP, .02, 1), clamp(gauss() * er.sdE, -1, 1), yaw); s += v; s2 += v * v; }
            const m = s / N, sd = Math.sqrt(Math.max(0, s2 / N - m * m)); cands.push({ club: c, low, P, yaw, tgt: P * max, score: m + (1 - aggr) * .7 * sd + Math.random() * .05, tag: A.tag }); }
          [p.club, p.low] = save; } } }
    cands.sort((a, b) => a.score - b.score); const best = cands[0] || { club: 1, low: false, P: 1, yaw: G.aim, tgt: carryMax(p) };
    Object.assign(plan, best);
    { const sv = [p.club, p.low]; p.club = best.club; p.low = best.low; const kind = shotKind(p, best.club, best.tgt), er = cpuErr(p, kind); let bs = 0, bv = 1e9;
      for (const sp of [0, -1, 1]) { let m = 0; for (let k = 0; k < 3; k++) m += simOutcome(p, kind, clamp(best.P + gauss() * er.sdP, .02, 1), clamp(gauss() * er.sdE, -1, 1), best.yaw, sp); m = m / 3 + (sp ? .03 : 0); if (m < bv) { bv = m; bs = sp; } }
      plan.spin = bs; [p.club, p.low] = sv; }
  }
  p.club = plan.club; p.low = plan.low; const kind = shotKind(p, plan.club, plan.tgt), er = cpuErr(p, kind);
  plan.execP = clamp(plan.P + gauss() * er.sdP, .02, 1); plan.execE = clamp(gauss() * er.sdE, -.9, .9);
  return plan;
}
function updateCPU(dt) {
  const c = G.cpu, p = curP(); if (!c || !p || (p.human && !G.auto)) return;
  if (G.phase === 'aim') { if (c.club !== undefined) { p.club = c.club; p.low = c.low; if (c.club === PT) G.puttMax = G.puttMax; }
    const d = angDiff(c.yaw - G.aim); G.aim += clamp(d, -dt * 1.6, dt * 1.6); G.tgt = lerp(G.tgt, c.tgt, Math.min(1, dt * 6)); frameFor(p); aimCamTarget(); syncControls();
    if (!c.voiced && c.wait < .5 && Math.abs(d) < .01) { c.voiced = true; G.tgt = c.tgt; EST = null; pabloCheck(p); if (G.react && G.react.name === 'Pablo') c.wait = Math.max(c.wait, 1.6); }
    c.wait -= dt; if (c.wait <= 0 && Math.abs(d) < .002) { G.tgt = c.tgt; press(); } }
  else if (G.phase === 'power' && M.P >= c.execP) { M.P = c.execP; M.u = A0 + c.execP * (1 - A0); lockPower(); }
  else if (G.phase === 'return' && (M.u - A0) / EW <= c.execE) { M.e = c.execE; fire(); }
}

/* ---------- flyover ---------- */
function beginFlyover(short) {
  const h = hole(), tee = h.tee, hz = h.hazard, pin = h.pin, y1 = Math.atan2(hz.x - tee[0], hz.y - tee[1]), y2 = Math.atan2(pin[0] - hz.x, pin[1] - hz.y);
  G.flyKeys = [{ x: tee[0] - Math.sin(y1) * yd(30), y: tee[1] - Math.cos(y1) * yd(30), z: yd(55), yaw: y1, pitch: 40 * DEG, f: FOCAL },
    { x: hz.x - Math.sin(y2) * yd(55), y: hz.y - Math.cos(y2) * yd(55), z: yd(42), yaw: y2, pitch: 34 * DEG, f: FOCAL },
    { x: pin[0] - Math.sin(y2) * yd(38), y: pin[1] - Math.cos(y2) * yd(38), z: yd(22), yaw: y2, pitch: 30 * DEG, f: FOCAL }];
  G.flyKeys.forEach(k => k.z += gz(k.x, k.y)); G.fly = short || settings.optFly === false ? 3.2 : 0; G.dioT = short || settings.optFly === false ? -1 : 0; G.phase = 'flyover'; Object.assign(cam, G.flyKeys[0]); Object.assign(camT, cam); $('#bSkip').hidden = false;
  if (G.auto || G.debug.skipFly) { G.fly = 99; G.dioT = -1; }
}
function updateFlyover(dt) {
  if (G.dioT >= 0) { G.dioT += dt; if (G.dioT > DIO_LEN) G.dioT = -1; return; }
  G.fly += dt; const k = G.flyKeys, seg = 1.7, t = G.fly / seg;
  if (G.fly > seg * 2 + 1.2) { endFlyover(); return; }
  const i = Math.min(1, Math.floor(t)), f = smooth(clamp(t - i, 0, 1)), a = k[i], b = k[i + 1];
  cam.f = FOCAL; cam.x = lerp(a.x, b.x, f); cam.y = lerp(a.y, b.y, f); cam.z = lerp(a.z, b.z, f); cam.pitch = lerp(a.pitch, b.pitch, f); cam.yaw = a.yaw + angDiff(b.yaw - a.yaw) * f; Object.assign(camT, cam);
}
function endFlyover() { G.dioT = -1; if (G.phase !== 'flyover') return; $('#bSkip').hidden = true; G.phase = 'pre'; nextTurn(); if (curP()) aimCamTarget(true); }
function drawFlyoverLabels() {
  const h = hole(), a = clamp(G.fly / .3, 0, 1); ctx.globalAlpha = a;
  const hz = projG(h.hazard.x, h.hazard.y); if (hz && hz.y > 0 && hz.y < H) { ctx.font = '8px "Press Start 2P"'; const w = ctx.measureText(h.hazard.name).width + 10; plate(Math.round(hz.x - w / 2), Math.round(hz.y) - 26, w, 14); txt(h.hazard.name, hz.x, hz.y - 23, 8, '#ff8a3d', 'center'); ctx.fillStyle = '#ff8a3d'; ctx.fillRect(Math.round(hz.x), Math.round(hz.y) - 12, 1, 10); }
  const pp = projG(h.pin[0], h.pin[1], 2.8); if (pp && pp.y > 0 && pp.y < H) { plate(Math.round(pp.x) - 16, Math.round(pp.y) - 22, 32, 14); txt('PIN', pp.x, pp.y - 19, 8, '#ffd23f', 'center'); }
  plate(W / 2 - Math.min(200, W / 2 - 4), 196, Math.min(400, W - 8), 46); txt((G.po ? 'SUDDEN DEATH · ' : '') + 'HOLE ' + h.n + ' · ' + h.name, W / 2, 202, 8, '#ffd23f', 'center');
  txt('PAR ' + h.par + ' · ' + Math.round(toYd(Math.hypot(h.pin[0] - h.tee[0], h.pin[1] - h.tee[1]))) + ' YD · WIND ' + wind().mph + ' MPH', W / 2, 215, 8, '#fff', 'center'); txt(h.blurb.toUpperCase(), W / 2, 228, 8, '#c9d6ff', 'center');
  ctx.globalAlpha = 1;
}

/* ---------- DIORAMA: tilted pixel model of the hole (intro) and of the green (putting read) ----------
   Pixel Plays-style rules: fixed ~32° orthographic camera, terrain as a lit mesh with 4 light levels and 4x4 Bayer dithering,
   shadows that shift toward violet and lights toward warm, dark edges where depth breaks, and the hole sitting on an earth slab. */
const DIO = { sun: (() => { const v = [-.5, .42, .76], n = Math.hypot(...v); return v.map(c => c / n); })(), bayer: [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] };
function dioModel(C, x0, y0, x1, y1, cs, exag, contour) { // grid mesh over a rectangle: heights, per-cell colour and per-triangle light
  const nx = Math.max(2, Math.round((x1 - x0) / cs)), ny = Math.max(2, Math.round((y1 - y0) / cs)), sx = (x1 - x0) / nx, sy = (y1 - y0) / ny;
  const hz = new Float32Array((nx + 1) * (ny + 1)); let lo = 1e9;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const v = gzC(C, x0 + i * sx, y0 + j * sy) * exag; hz[j * (nx + 1) + i] = v; if (v < lo) lo = v; }
  const col = new Uint32Array(nx * ny), L = new Float32Array(nx * ny * 2), S = DIO.sun;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const cx = x0 + (i + .5) * sx, cy = y0 + (j + .5) * sy, ti = clamp(Math.floor((cx - C.x0) * TPM), 0, C.tw - 1), tj = clamp(Math.floor((cy - C.y0) * TPM), 0, C.th - 1);
    let c = C.tex[tj * C.tw + ti];
    if (contour) { const hh = gzC(C, cx, cy); if (Math.floor(hh / contour) % 2) c = dioMul(c, .9, .93, .9); }
    col[j * nx + i] = c;
    const a = hz[j * (nx + 1) + i], b = hz[j * (nx + 1) + i + 1], d = hz[(j + 1) * (nx + 1) + i], e = hz[(j + 1) * (nx + 1) + i + 1];
    const lit = (gx, gy) => { const n = Math.hypot(gx, gy, 1); return clamp((-gx * S[0] - gy * S[1] + S[2]) / n, 0, 1); };
    L[(j * nx + i) * 2] = lit((b - a) / sx, (d - a) / sy); L[(j * nx + i) * 2 + 1] = lit((e - d) / sx, (e - b) / sy);
  }
  return { nx, ny, sx, sy, x0, y0, x1, y1, hz, col, L, lo, exag, base: lo - Math.max(4, (x1 - x0 + y1 - y0) * .035) * (exag > 4 ? .35 : 1) };
}
function dioMul(c, r, g, b) { return ((c & 0xff000000) | (clamp(((c >>> 16) & 255) * b, 0, 255) << 16) | (clamp(((c >>> 8) & 255) * g, 0, 255) << 8) | clamp((c & 255) * r, 0, 255)) >>> 0; }
function dioTone(c, l, px, py) { // 4 light levels picked with a Bayer threshold; dark levels lean violet, bright ones warm
  const q = l * 3 + DIO.bayer[(py & 3) * 4 + (px & 3)] / 16 - .5, lv = clamp(Math.round(q), 0, 3);
  return lv === 0 ? dioMul(c, .58, .52, .78) : lv === 1 ? dioMul(c, .8, .76, .9) : lv === 2 ? c : dioMul(c, 1.12, 1.07, .92);
}
function dioRender(Mo, Wd, Ht, th, el, opt = {}) { // -> { cv, P(x,y,z) screen projector, k }
  if (!DIO.cv || DIO.cv.width !== Wd || DIO.cv.height !== Ht) { DIO.cv = document.createElement('canvas'); DIO.cv.width = Wd; DIO.cv.height = Ht; DIO.cx = DIO.cv.getContext('2d'); DIO.img = DIO.cx.createImageData(Wd, Ht); DIO.px = new Uint32Array(DIO.img.data.buffer); DIO.zb = new Float32Array(Wd * Ht); }
  const px = DIO.px, zb = DIO.zb; px.fill(0); zb.fill(1e9);
  const ct = Math.cos(th), st = Math.sin(th), se = Math.sin(el), ce = Math.cos(el), mx = (Mo.x0 + Mo.x1) / 2, my = (Mo.y0 + Mo.y1) / 2;
  const U = (x, y) => (x - mx) * ct - (y - my) * st, V = (x, y) => (x - mx) * st + (y - my) * ct;
  const nx = Mo.nx, ny = Mo.ny, NV = (nx + 1) * (ny + 1), su = new Float32Array(NV), sv = new Float32Array(NV), dz = new Float32Array(NV);
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = j * (nx + 1) + i, x = Mo.x0 + i * Mo.sx, y = Mo.y0 + j * Mo.sy, u = U(x, y), v = V(x, y), z = Mo.hz[k];
    su[k] = u; sv[k] = -v * se - z * ce; dz[k] = v * ce - z * se; if (u < a0) a0 = u; if (u > a1) a1 = u; const sb = -v * se - Mo.base * ce; b0 = Math.min(b0, sv[k]); b1 = Math.max(b1, sv[k], sb); }
  const pad = opt.pad || 8, k = opt.k || Math.min((Wd - pad * 2) / (a1 - a0), (Ht - pad * 2 - (opt.top || 0)) / (b1 - b0)) * (opt.zoom || 1);
  const ox = Wd / 2 - (a0 + a1) / 2 * k, oy = (opt.top || 0) + (Ht - (opt.top || 0)) / 2 - (b0 + b1) / 2 * k + (opt.dy || 0);
  const X = new Float32Array(NV), Y = new Float32Array(NV); for (let q = 0; q < NV; q++) { X[q] = ox + su[q] * k; Y[q] = oy + sv[q] * k; }
  const tri = (x1, y1, z1, x2, y2, z2, x3, y3, z3, c, l) => {
    const minx = Math.max(0, Math.floor(Math.min(x1, x2, x3))), maxx = Math.min(Wd - 1, Math.ceil(Math.max(x1, x2, x3))), miny = Math.max(0, Math.floor(Math.min(y1, y2, y3))), maxy = Math.min(Ht - 1, Math.ceil(Math.max(y1, y2, y3)));
    const d = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3); if (Math.abs(d) < 1e-6) return;
    for (let py = miny; py <= maxy; py++) for (let qx = minx; qx <= maxx; qx++) { const cx = qx + .5, cy = py + .5;
      const w1 = ((y2 - y3) * (cx - x3) + (x3 - x2) * (cy - y3)) / d, w2 = ((y3 - y1) * (cx - x3) + (x1 - x3) * (cy - y3)) / d, w3 = 1 - w1 - w2;
      if (w1 < -1e-3 || w2 < -1e-3 || w3 < -1e-3) continue; const z = w1 * z1 + w2 * z2 + w3 * z3, o = py * Wd + qx;
      if (z < zb[o]) { zb[o] = z; px[o] = dioTone(c, l, qx, py); } } };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1, c = Mo.col[j * nx + i], q = (j * nx + i) * 2;
    tri(X[a], Y[a], dz[a], X[b], Y[b], dz[b], X[d], Y[d], dz[d], c, Mo.L[q]); tri(X[d], Y[d], dz[d], X[b], Y[b], dz[b], X[e], Y[e], dz[e], c, Mo.L[q + 1]); }
  // earth slab under the edges: banded strata, lit by which way each wall faces
  const wall = (ka, kb, lit) => { const xa = Mo.x0 + (ka % (nx + 1)) * Mo.sx, ya = Mo.y0 + Math.floor(ka / (nx + 1)) * Mo.sy, xb = Mo.x0 + (kb % (nx + 1)) * Mo.sx, yb = Mo.y0 + Math.floor(kb / (nx + 1)) * Mo.sy;
    const va = V(xa, ya), vb = V(xb, yb), Ba = oy + (-va * se - Mo.base * ce) * k, Bb = oy + (-vb * se - Mo.base * ce) * k, za = va * ce - Mo.base * se, zb2 = vb * ce - Mo.base * se;
    const h = Math.max(1, Math.max(Ba - Y[ka], Bb - Y[kb]));
    const band = (yy, top) => { const f = (yy - top) / h; return f < .08 ? rgb(150, 92, 60) : f < .45 ? rgb(122, 66, 50) : f < .7 ? rgb(104, 54, 46) : rgb(84, 44, 44); };
    const minx = Math.max(0, Math.floor(Math.min(X[ka], X[kb]))), maxx = Math.min(Wd - 1, Math.ceil(Math.max(X[ka], X[kb]))); if (maxx <= minx) return;
    for (let qx = minx; qx <= maxx; qx++) { const t = clamp((qx + .5 - X[ka]) / (X[kb] - X[ka]), 0, 1), top = Y[ka] + (Y[kb] - Y[ka]) * t, bot = Ba + (Bb - Ba) * t, z = dz[ka] + (dz[kb] - dz[ka]) * t, zB = za + (zb2 - za) * t;
      for (let py = Math.max(0, Math.floor(top)); py <= Math.min(Ht - 1, Math.ceil(bot)); py++) { const o = py * Wd + qx, zz = z + (zB - z) * clamp((py - top) / Math.max(1, bot - top), 0, 1) + .01;
        if (zz < zb[o]) { zb[o] = zz; px[o] = dioTone(band(py, top), lit, qx, py); } } } };
  const fwd = (ka, kb) => { const xa = Mo.x0 + (ka % (nx + 1)) * Mo.sx, ya = Mo.y0 + Math.floor(ka / (nx + 1)) * Mo.sy, xb = Mo.x0 + (kb % (nx + 1)) * Mo.sx, yb = Mo.y0 + Math.floor(kb / (nx + 1)) * Mo.sy;
    const ex = xb - xa, ey = yb - ya, n = [ey, -ex], nl = Math.hypot(...n); return [n[0] / nl, n[1] / nl]; };
  const sides = [[0, 0, 1, 0, nx], [nx, 0, 0, 1, ny], [nx, ny, -1, 0, nx], [0, ny, 0, -1, ny]]; // walk the rim counter-clockwise
  for (const [i0, j0, di, dj, n] of sides) for (let s = 0; s < n; s++) { const ka = (j0 + dj * s) * (nx + 1) + i0 + di * s, kb = (j0 + dj * (s + 1)) * (nx + 1) + i0 + di * (s + 1);
    const nn = fwd(ka, kb), toward = nn[0] * st + nn[1] * ct; if (toward > -.02) continue; // wall faces away from the camera
    wall(ka, kb, clamp(.55 - nn[0] * DIO.sun[0] - nn[1] * DIO.sun[1], .1, 1)); }
  const P = (x, y, z) => { const u = U(x, y), v = V(x, y); return { x: ox + u * k, y: oy + (-v * se - z * Mo.exag * ce) * k, d: v * ce - z * Mo.exag * se }; };
  const put = (x, y, c, d) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= Wd || y >= Ht) return; const o = y * Wd + x; if (d === undefined || d <= zb[o] + .8) { px[o] = c; if (d !== undefined) zb[o] = Math.min(zb[o], d - .5); } };
  if (opt.objs) opt.objs(P, put, k);
  // outline: dark pixels wherever the model meets the backdrop or the depth jumps (cliffs, slab corners)
  const out = new Uint8Array(Wd * Ht), jump = Math.max(.6, 2.2 / k);
  for (let y = 0; y < Ht; y++) for (let x = 0; x < Wd; x++) { const o = y * Wd + x; if (px[o]) continue;
    if ((x > 0 && px[o - 1]) || (x < Wd - 1 && px[o + 1]) || (y > 0 && px[o - Wd]) || (y < Ht - 1 && px[o + Wd])) out[o] = 1; }
  for (let y = 1; y < Ht; y++) for (let x = 1; x < Wd; x++) { const o = y * Wd + x; if (!px[o] || !px[o - Wd] || out[o]) continue; if (zb[o] - zb[o - Wd] > jump * 4) out[o - Wd] = 2; }
  for (let o = 0; o < Wd * Ht; o++) if (out[o] === 1) px[o] = rgb(28, 14, 30); else if (out[o] === 2) px[o] = dioMul(px[o], .55, .5, .7);
  DIO.cx.putImageData(DIO.img, 0, 0); return { cv: DIO.cv, P, k };
}
function dioSprites(C, hole, extra) { // tiny pixel props for the model; heights in model metres, scaled by k
  return (P, put, k) => {
    const s = Math.max(1, k);
    for (const o of C.objs) { const p = P(o.x, o.y, o.gz != null ? o.gz : gzC(C, o.x, o.y)); if (p.x < -4 || p.y < -20) continue;
      if (o.k === 'cactus') { const h = Math.max(2, Math.round(o.h * s * .55)), g = rgb(36, 104, 58), hi = rgb(84, 158, 82); for (let i = 0; i < h; i++) { put(p.x, p.y - i, g, p.d); put(p.x + 1, p.y - i, hi, p.d); }
        if (h > 4) { const ay = p.y - Math.round(h * .55); put(p.x - 1, ay, g, p.d); put(p.x - 2, ay, g, p.d); put(p.x - 2, ay - 1, g, p.d); put(p.x + 2, ay + 1, g, p.d); put(p.x + 3, ay + 1, hi, p.d); put(p.x + 3, ay, hi, p.d); } }
      else if (o.k === 'tree' || o.k === 'shrub') { const r = o.k === 'tree' ? Math.max(1, Math.round((o.r || 3) * s * .45)) : Math.max(1, Math.round(s * .8)), cy = p.y - (o.k === 'tree' ? Math.round((o.top || 6) * s * .45) : r);
        for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (xx * xx + yy * yy <= r * r + 1) put(p.x + xx, cy + yy, (xx + yy) < 0 ? rgb(108, 150, 70) : rgb(64, 104, 52), p.d);
        if (o.k === 'tree') for (let i = 0; i < p.y - cy - r; i++) put(p.x, p.y - i, rgb(92, 62, 42), p.d); }
      else if (o.k === 'rock' || o.k === 'ledge') { const r = Math.max(1, Math.round(s * .9)); for (let yy = -r; yy <= 0; yy++) for (let xx = -r; xx <= r; xx++) put(p.x + xx, p.y + yy, xx < 0 ? rgb(168, 110, 80) : rgb(124, 76, 62), p.d); }
      else if (o.k === 'mesa') { const w = Math.max(2, Math.round((o.w || 8) * s * .5)), h = Math.max(2, Math.round(o.h * s * .5)); for (let yy = 0; yy < h; yy++) for (let xx = -w; xx <= w; xx++) put(p.x + xx, p.y - yy, yy > h - 2 ? rgb(196, 112, 76) : xx < 0 ? rgb(160, 84, 64) : rgb(122, 62, 56), p.d); }
      else if (o.k === 'truck' || o.k === 'cart') { const c = o.k === 'cart' ? rgb(236, 236, 226) : [rgb(214, 70, 60), rgb(70, 130, 210), rgb(236, 200, 80), rgb(230, 230, 230)][(o.v || 0) % 4], w = Math.max(1, Math.round(s * (o.k === 'cart' ? 1 : 1.6)));
        for (let yy = 0; yy < w + 1; yy++) for (let xx = -w; xx <= w; xx++) put(p.x + xx, p.y - yy, yy === w ? dioMul(c, 1.1, 1.1, 1.1) : c, p.d); }
      else if (o.k === 'ocotillo') { const h = Math.max(2, Math.round(o.h * s * .5)); for (let i = 0; i < h; i++) { put(p.x - (i >> 2), p.y - i, rgb(70, 96, 54), p.d); put(p.x + (i >> 2), p.y - i, rgb(70, 96, 54), p.d); } }
    }
    const t = hole.tee; [-1.2, 1.2].forEach(dx => { const q = P(t[0] + dx * 2, t[1], gzC(C, t[0], t[1])); put(q.x, q.y, rgb(255, 255, 255), q.d); put(q.x, q.y - 1, rgb(226, 58, 70), q.d); });
    const f = P(hole.pin[0], hole.pin[1], gzC(C, hole.pin[0], hole.pin[1])), fh = Math.max(7, Math.round(2.4 * s * 1.4));
    put(f.x, f.y + 1, rgb(10, 10, 14), f.d); put(f.x + 1, f.y + 1, rgb(10, 10, 14), f.d);
    for (let i = 0; i < fh; i++) put(f.x, f.y - i, rgb(250, 250, 250), f.d - .1);
    const fw = Math.max(3, Math.round(fh * .5)); for (let yy = 0; yy < Math.ceil(fw * .6); yy++) for (let xx = 1; xx <= fw - yy; xx++) put(f.x + xx, f.y - fh + 1 + yy, yy === 0 ? rgb(255, 110, 90) : rgb(226, 40, 40), f.d - .1);
    if (extra) extra(P, put, k);
  };
}
function dioBounds(C, h) { // playable footprint (everything that isn't plain desert/out of bounds) plus a margin
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const st = 4;
  for (let j = 0; j < C.th; j += st) for (let i = 0; i < C.tw; i += st) { const t = C.grid[j * C.tw + i]; if (t === T.DESERT || t === T.OB || t === T.ROCK) continue; const x = C.x0 + i / TPM, y = C.y0 + j / TPM; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  [h.tee, h.pin].forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
  const m = 18, cb = [C.x0 + 1, C.y0 + 1, C.x0 + C.tw / TPM - 1, C.y0 + C.th / TPM - 1]; return [Math.max(cb[0], x0 - m), Math.max(cb[1], y0 - m), Math.min(cb[2], x1 + m), Math.min(cb[3], y1 + m)];
}
/* Hole intro: the model swings around for a few seconds before the camera flyover. */
const DIO_LEN = 3.6;
function dioIntroModel() { const C = COURSE, h = hole(); if (C.dioM && C.dioM.hi === G.holeIdx) return C.dioM.m; const b = dioBounds(C, h), L = Math.max(b[2] - b[0], b[3] - b[1]);
  const m = dioModel(C, b[0], b[1], b[2], b[3], Math.max(1.6, L / 120), 2.2); C.dioM = { hi: G.holeIdx, m }; return m; }
function dioSafe() { const r = $('#cv').getBoundingClientRect(), k = W / Math.max(1, r.width), tb = $('#topbtns'), ct = $('#controls');
  const top = tb && tb.offsetParent ? Math.ceil((tb.getBoundingClientRect().bottom - r.top) * k) + 4 : 4;
  let bot = H; if (ct && ct.offsetParent) { const c = ct.getBoundingClientRect(); if (c.top > r.top + r.height * .45) bot = Math.floor((c.top - r.top) * k) - 2; }
  return { top: clamp(top, 0, H * .3), bot: clamp(bot, H * .5, H) }; }
function drawDioIntro() {
  const h = hole(), t = G.dioT, m = dioIntroModel(), a = Math.atan2(h.pin[0] - h.tee[0], h.pin[1] - h.tee[1]), port = H > W * 1.15;
  const base = port ? a : a - Math.PI / 2, sweep = settings.reduce ? 0 : -.55 + 1.1 * smooth(clamp(t / DIO_LEN, 0, 1)), rise = settings.reduce ? 0 : (1 - smooth(clamp(t / .45, 0, 1))) * 40;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1e1527'); g.addColorStop(.55, '#3a2148'); g.addColorStop(1, '#7a2f52'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 2) if ((y >> 1) % 7 === 0) { ctx.fillStyle = 'rgba(255,255,255,.025)'; ctx.fillRect(0, y, W, 1); }
  const sf = dioSafe(), tH = port ? 48 : 22, top = sf.top + tH + (port ? 26 : 22), R = dioRender(m, W, Math.round(sf.bot), base + sweep, 31 * DEG, { top, pad: port ? 10 : 14, dy: rise, zoom: 1 + .04 * smooth(clamp(t / DIO_LEN, 0, 1)),
    objs: dioSprites(COURSE, h, (P, put) => G.order.forEach(i => { const q = G.players[i]; if (!q || q.holed) return; const p = P(q.x, q.y, gz(q.x, q.y)); put(p.x, p.y - 1, rgb(255, 255, 255), p.d); }) ) });
  ctx.globalAlpha = clamp(t / .25, 0, 1) * clamp((DIO_LEN - t) / .25 + .2, 0, 1); ctx.drawImage(R.cv, 0, 0);
  const lab = (x, y, z, s, col) => { const p = R.P(x, y, z); ctx.font = '8px "Press Start 2P"'; const w = ctx.measureText(s).width + 10, lx = clamp(Math.round(p.x - w / 2), 2, W - w - 2), ly = Math.round(p.y) - 30;
    ctx.fillStyle = 'rgba(28,14,30,.85)'; ctx.fillRect(Math.round(p.x), ly + 14, 1, Math.max(0, Math.round(p.y) - ly - 18)); plate(lx, ly, w, 14); txt(s, lx + w / 2, ly + 3, 8, col, 'center'); };
  if (t > .5) { lab(h.pin[0], h.pin[1], gz(h.pin[0], h.pin[1]) + 2.6, 'PIN', '#ffd23f'); lab(h.tee[0], h.tee[1], gz(h.tee[0], h.tee[1]), 'TEE', '#fff'); if (h.hazard && t > .9) lab(h.hazard.x, h.hazard.y, gz(h.hazard.x, h.hazard.y), h.hazard.name, '#ff8a3d'); }
  const pw = Math.min(W - 8, 400), ty = Math.round(sf.top) + 2, yds = Math.round(toYd(Math.hypot(h.pin[0] - h.tee[0], h.pin[1] - h.tee[1]))); plate(W / 2 - pw / 2, ty, pw, tH);
  txt((G.po ? 'SUDDEN DEATH · ' : '') + 'HOLE ' + h.n + ' · ' + h.name, W / 2, ty + 5, 8, '#ffd23f', 'center');
  if (port) { txt('PAR ' + h.par + ' · ' + yds + ' YD', W / 2, ty + 19, 8, '#fff', 'center'); txt('WIND ' + wind().mph + ' MPH', W / 2, ty + 32, 8, '#c9d6ff', 'center'); }
  else txt('PAR ' + h.par + ' · ' + yds + ' YD · WIND ' + wind().mph + ' MPH', W / 2, ty + 25, 8, '#fff', 'center');
  ctx.globalAlpha = 1;
}
/* Green read: while putting, a small tilted model of the green around the ball and cup, heights exaggerated, with height bands and fall-line ticks. */
const GREAD = { key: '', cv: null, P: null };
function drawGreenRead(p) {
  const C = COURSE, h = hole(), port = isPort(), pw = port ? Math.min(150, Math.round(W * .44)) : 150, ph = Math.round(pw * .78), mx = W - 6 - pw, my = port ? 62 : 56;
  const key = [G.holeIdx, p.x.toFixed(2), p.y.toFixed(2), G.aim.toFixed(3), (G.tgt || 0).toFixed(1), pw].join(':');
  if (GREAD.key !== key) { GREAD.key = key;
    const cx = (p.x + h.pin[0]) / 2, cy = (p.y + h.pin[1]) / 2, r = Math.max(4.5, Math.hypot(h.pin[0] - p.x, h.pin[1] - p.y) / 2 + 3);
    const m = dioModel(C, cx - r, cy - r, cx + r, cy + r, r / 24, 5, .035); m.base = m.lo - r * .14;
    const F = [Math.sin(G.aim), Math.cos(G.aim)], D = clamp(G.tgt || 3, .5, r * 2);
    const yawS = Math.round(G.aim / (Math.PI / 2)) * Math.PI / 2, R = dioRender(m, pw, ph, yawS, 50 * DEG, { pad: 5, top: 4, objs: (P, put, k) => {
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const x = cx + i * r / 3.4, y = cy + j * r / 3.4; if (typeAtC(C, x, y) !== T.GREEN) continue; const g = gradC(C, x, y), s = Math.hypot(g[0], g[1]); if (s < .004) continue;
        const L = Math.min(1.6, .5 + s * 40) * r / 22 * 3, a = P(x, y, gzC(C, x, y)), b = P(x - g[0] / s * L, y - g[1] / s * L, gzC(C, x - g[0] / s * L, y - g[1] / s * L)), n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y)));
        for (let q = 0; q <= n; q++) put(a.x + (b.x - a.x) * q / n, a.y + (b.y - a.y) * q / n, q === n ? rgb(255, 255, 255) : rgb(206, 236, 190), a.d); }
      const n = 40; for (let q = 0; q <= n; q++) { if (q % 4 > 1) continue; const x = p.x + F[0] * D * q / n, y = p.y + F[1] * D * q / n, a = P(x, y, gzC(C, x, y)); put(a.x, a.y, rgb(255, 230, 110), a.d - .5); put(a.x + 1, a.y, rgb(255, 230, 110), a.d - .5); }
      const c = P(h.pin[0], h.pin[1], gzC(C, h.pin[0], h.pin[1])); put(c.x, c.y, rgb(8, 8, 12)); put(c.x + 1, c.y, rgb(8, 8, 12)); put(c.x, c.y + 1, rgb(8, 8, 12)); put(c.x + 1, c.y + 1, rgb(8, 8, 12));
      for (let i = 2; i < 12; i++) put(c.x, c.y - i, rgb(250, 250, 250)); for (let yy = 0; yy < 3; yy++) for (let xx = 1; xx <= 5 - yy; xx++) put(c.x + xx, c.y - 11 + yy, rgb(226, 40, 40));
      const b = P(p.x, p.y, gzC(C, p.x, p.y)); for (let yy = -4; yy <= 0; yy++) for (let xx = -2; xx <= 2; xx++) { const edge = Math.abs(xx) === 2 || yy === -4 || yy === 0; if (Math.abs(xx) === 2 && (yy === -4 || yy === 0)) continue; put(b.x + xx, b.y - 1 + yy, edge ? rgb(28, 14, 30) : xx + yy < -2 ? rgb(255, 255, 255) : rgb(214, 220, 236)); } } });
    if (!GREAD.cv || GREAD.cv.width !== pw) { GREAD.cv = document.createElement('canvas'); GREAD.cv.width = pw; GREAD.cv.height = ph; }
    const gx = GREAD.cv.getContext('2d'); gx.clearRect(0, 0, pw, ph); gx.fillStyle = '#20263a'; gx.fillRect(0, 0, pw, ph); gx.drawImage(R.cv, 0, 0); }
  plate(mx - 2, my - 2, pw + 4, ph + 4); ctx.drawImage(GREAD.cv, mx, my); txt('GREEN READ', mx + 4, my + ph - 11, 8, '#ffd23f');
}

/* ---------- REVEAL CARDS: slot-symbol style golfer cards with Idle, Landing and Win animations ----------
   Idle: breathing portrait, shine sweep, corner twinkles.  Landing: drops in, squashes, white flash, shock ring, sparks, shake.
   Win: rotating rays, gold pulse, rising sparkles and confetti, flashing banner.  Sounds: HAP 8-Bit SFX (licensed for use in games). */
const RV = { list: [], crop: {} };
const rvEase = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3), rvIn = t => clamp(t, 0, 1) ** 2;
function rvPortrait(name) { // head-and-shoulders crop of the golfer's front sprite, cached per golfer
  if (RV.crop[name]) return RV.crop[name]; const s = SPR[name]; if (!s) return null; const im = s.fullImg || (s.fullImg = Object.assign(new Image(), { src: s.src })); if (!im.complete || !im.naturalWidth) return null;
  const c = document.createElement('canvas'); c.width = 84; c.height = 92; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(im, 22, 0, 84, 92, 0, 0, 84, 92); return (RV.crop[name] = c);
}
function rvStar(x, X, Y, r, col) { x.fillStyle = col; x.fillRect(Math.round(X), Math.round(Y - r), 1, r * 2 + 1); x.fillRect(Math.round(X - r), Math.round(Y), r * 2 + 1, 1); if (r > 2) { x.fillRect(Math.round(X) - 1, Math.round(Y) - 1, 3, 3); } }
/* draw one card centred at (cx, cy), w x h.  o: { name, label, col, t (s since shown), land (s since landing began, or null), win (s since win began, or null), body: fn(x, ix, iy, iw, ih) to draw the portrait yourself } */
function drawRevealCard(x, cx, cy, w, h, o) {
  const t = o.t || 0, col = o.col || '#ffd23f', W2 = Math.round(w), H2 = Math.round(h);
  let dy = 0, sx = 1, sy = 1, flash = 0, shake = 0;
  if (o.land != null && o.land < .7) { const L = o.land; if (L < .32) dy = -(1 - rvIn(L / .32)) * (cy + h); else { const k = (L - .32) / .38; sy = 1 - .16 * Math.sin(Math.min(1, k * 1.6) * Math.PI) * (1 - k); sx = 1 + (1 - sy) * .8; flash = Math.max(0, 1 - (L - .32) / .16); shake = Math.max(0, 1 - k * 2) * 3; } }
  let pulse = 0; if (o.win != null) { pulse = Math.sin(Math.min(1, o.win / .35) * Math.PI) * .1 + Math.sin(o.win * 9) * .015 * Math.min(1, o.win); sx *= 1 + pulse; sy *= 1 + pulse; }
  else if (!settings.reduce) sy *= 1 + Math.sin(t * 2.4) * .008;
  const ox = shake ? Math.round((Math.random() - .5) * shake * 2) : 0, oy = shake ? Math.round((Math.random() - .5) * shake) : 0;
  x.save(); x.imageSmoothingEnabled = false; x.translate(Math.round(cx + ox), Math.round(cy + dy + oy + h / 2)); x.scale(sx, sy); x.translate(0, -h / 2);
  const L = -W2 / 2, T = -H2 / 2;
  // win: rays and glow behind the card
  if (o.win != null && !settings.reduce) { const a = clamp(o.win / .25, 0, 1), R = Math.max(w, h) * 1.15; x.save(); x.globalAlpha = .55 * a; x.rotate(o.win * .9);
    for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? 'rgba(255,214,90,.55)' : 'rgba(255,140,60,.35)'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R, i * Math.PI / 6, i * Math.PI / 6 + Math.PI / 13); x.closePath(); x.fill(); }
    x.restore(); x.globalAlpha = .5 * a; x.fillStyle = col; x.fillRect(L - 4, T - 4, W2 + 8, H2 + 8); x.globalAlpha = 1; }
  // frame: ink, steel band, gold corner caps, rivets
  x.fillStyle = '#140a1c'; x.fillRect(L - 2, T, W2 + 4, H2); x.fillRect(L, T - 2, W2, H2 + 4);
  const st = x.createLinearGradient(0, T, 0, T + H2); st.addColorStop(0, '#e8eef8'); st.addColorStop(.18, '#9aa6c0'); st.addColorStop(.5, '#5c6784'); st.addColorStop(.82, '#8d99b6'); st.addColorStop(1, '#3c4460');
  x.fillStyle = st; x.fillRect(L, T, W2, H2);
  const b = Math.max(4, Math.round(w * .07)), iL = L + b, iT = T + b, iW = W2 - b * 2, iH = H2 - b * 2;
  x.fillStyle = '#140a1c'; x.fillRect(iL - 1, iT - 1, iW + 2, iH + 2);
  const bg = x.createLinearGradient(0, iT, 0, iT + iH); bg.addColorStop(0, '#2b1d48'); bg.addColorStop(.55, '#b2405a'); bg.addColorStop(.8, '#f08a44'); bg.addColorStop(1, '#ffc35a'); x.fillStyle = bg; x.fillRect(iL, iT, iW, iH);
  // backdrop pattern: faint pixel grid lines like a circuit board
  x.fillStyle = 'rgba(255,255,255,.06)'; for (let yy = iT + 3; yy < iT + iH; yy += 6) x.fillRect(iL, yy, iW, 1); for (let xx = iL + 3; xx < iL + iW; xx += 8) x.fillRect(xx, iT, 1, iH * .6);
  // sun disc
  x.fillStyle = 'rgba(255,214,110,.85)'; x.beginPath(); x.arc(0, iT + iH * .62, iW * .34, Math.PI, 0); x.fill();
  // portrait
  x.save(); x.beginPath(); x.rect(iL, iT, iW, iH); x.clip();
  if (o.body) o.body(x, iL, iT, iW, iH);
  else { const P = rvPortrait(o.name); if (P) { const k = Math.min(iW / P.width, (iH * .86) / P.height) * 1.08, pw = Math.round(P.width * k), ph = Math.round(P.height * k), bob = settings.reduce ? 0 : Math.round(Math.sin(t * 2.4) * 1);
    x.drawImage(P, Math.round(-pw / 2), Math.round(iT + iH - ph - iH * .1 + bob), pw, ph); } }
  // shine sweep (idle every 2.6 s, win every 0.9 s)
  if (!settings.reduce) { const per = o.win != null ? .9 : 2.6, ph = ((t % per) / per) * 2.4 - .7, sx0 = iL + ph * iW; x.globalAlpha = .55; x.fillStyle = '#fff';
    x.beginPath(); x.moveTo(sx0, iT); x.lineTo(sx0 + iW * .16, iT); x.lineTo(sx0 + iW * .16 - iH * .5, iT + iH); x.lineTo(sx0 - iH * .5, iT + iH); x.closePath(); x.fill();
    x.globalAlpha = .3; x.beginPath(); x.moveTo(sx0 + iW * .22, iT); x.lineTo(sx0 + iW * .27, iT); x.lineTo(sx0 + iW * .27 - iH * .5, iT + iH); x.lineTo(sx0 + iW * .22 - iH * .5, iT + iH); x.closePath(); x.fill(); x.globalAlpha = 1; }
  x.restore();
  // banner with the label
  const bh = Math.max(12, Math.round(h * .16)), by = T + H2 - bh - Math.round(b * .4), fs = Math.max(6, Math.min(10, Math.floor((W2 - 10) / Math.max(6, (o.label || '').length) / .95)));
  x.fillStyle = '#140a1c'; x.fillRect(L - 6, by - 1, W2 + 12, bh + 2);
  const bb = x.createLinearGradient(0, by, 0, by + bh); bb.addColorStop(0, '#5aa8ff'); bb.addColorStop(.5, '#2463c8'); bb.addColorStop(1, '#173a86'); x.fillStyle = bb; x.fillRect(L - 5, by, W2 + 10, bh);
  x.fillStyle = 'rgba(255,255,255,.45)'; x.fillRect(L - 5, by, W2 + 10, 1);
  const flashOn = o.win != null && Math.floor(o.win * 8) % 2 === 0;
  x.font = fs + 'px "Press Start 2P", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#140a1c'; x.fillText(o.label || '', 1, by + bh / 2 + 2); x.fillStyle = flashOn ? '#fff' : col; x.fillText(o.label || '', 0, by + bh / 2 + 1);
  // gold corner caps and rivets
  const cp = Math.max(5, Math.round(w * .12)); x.fillStyle = '#ffcf4a';
  [[L, T, 1, 1], [L + W2, T, -1, 1], [L, T + H2, 1, -1], [L + W2, T + H2, -1, -1]].forEach(([X, Y, ux, uy]) => { x.fillStyle = '#140a1c'; x.fillRect(X - (ux < 0 ? cp + 1 : 1), Y - (uy < 0 ? 3 : 1), cp + 2, 4); x.fillRect(X - (ux < 0 ? 3 : 1), Y - (uy < 0 ? cp + 1 : 1), 4, cp + 2);
    x.fillStyle = '#ffcf4a'; x.fillRect(X - (ux < 0 ? cp : 0), Y - (uy < 0 ? 2 : 0), cp, 2); x.fillRect(X - (ux < 0 ? 2 : 0), Y - (uy < 0 ? cp : 0), 2, cp); });
  x.fillStyle = '#e8eef8'; [[L + b / 2, T + H2 * .35], [L + W2 - b / 2, T + H2 * .35]].forEach(([X, Y]) => { x.fillRect(Math.round(X) - 1, Math.round(Y) - 1, 2, 2); });
  // landing flash
  if (flash > 0) { x.globalAlpha = flash; x.fillStyle = '#fff'; x.fillRect(L - 2, T - 2, W2 + 4, H2 + 4); x.globalAlpha = 1; }
  x.restore();
  // corner twinkles (idle) — outside the transform so they stay crisp
  if (!settings.reduce && o.land == null || (o.land != null && o.land > .7)) { const ph = (t * 1.3) % 4, k = Math.floor(ph), f = ph - k, r = Math.round(Math.sin(f * Math.PI) * 3);
    if (r > 0) { const pts = [[cx - w / 2 + 2, cy - h / 2 + 3], [cx + w / 2 - 3, cy - h / 2 + 8], [cx + w / 2 - 4, cy + h / 2 - 18], [cx - w / 2 + 4, cy + h / 2 - 22]]; rvStar(x, pts[k][0], pts[k][1], r, '#fff'); } }
}
/* particles for landing and win bursts, in the same coordinate space as the card */
function rvBurst(R, cx, cy, w, h, kind) {
  const P = R.parts || (R.parts = []);
  if (kind === 'land') { for (let i = 0; i < 18; i++) { const a = Math.PI + Math.random() * Math.PI, v = 50 + Math.random() * 90; P.push({ x: cx + (Math.random() - .5) * w, y: cy + h / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .6 - 20, life: .5 + Math.random() * .3, t: 0, c: Math.random() < .5 ? '#fff' : '#ffd23f', s: 1 + (Math.random() * 2 | 0) }); } R.ring = 0; }
  else for (let i = 0; i < 34; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.6, v = 60 + Math.random() * 120, conf = i % 3 === 0;
    P.push({ x: cx + (Math.random() - .5) * w * .6, y: cy - h * .1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 + Math.random() * .8, t: 0, g: conf ? 90 : 40, c: conf ? ['#e23a46', '#5aa8ff', '#7dff6a', '#ffd23f', '#fff'][i % 5] : (Math.random() < .5 ? '#fff' : '#ffe27a'), s: conf ? 2 : 1, star: !conf }); }
}
function rvParts(x, R, dt) { const P = R.parts || []; for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; if (p.t > p.life) { P.splice(i, 1); continue; } p.vy += (p.g || 160) * dt; p.vx *= 1 - dt * 1.5; p.x += p.vx * dt; p.y += p.vy * dt;
    x.globalAlpha = clamp(1.4 - p.t / p.life * 1.4, 0, 1); if (p.star && p.s) rvStar(x, p.x, p.y, (p.t * 10 | 0) % 3 ? 1 : 2, p.c); else { x.fillStyle = p.c; x.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); } } x.globalAlpha = 1;
  if (R.ring != null) { R.ring += dt; const k = R.ring / .45; if (k < 1) { x.strokeStyle = `rgba(255,255,255,${1 - k})`; x.lineWidth = 2; x.beginPath(); x.ellipse(R.cx, R.cy + R.h / 2, R.w * (.4 + k * .9), 4 + k * 8, 0, 0, Math.PI * 2); x.stroke(); } else R.ring = null; } }
/* In-game reveals: a card drops in, lands, then plays its win cycle, without pausing play */
function revealCard(name, label, col, opts = {}) {
  if (settings.reduce && !opts.force) { return; }
  RV.list = RV.list.filter(r => r.name !== name); RV.list.push({ name, label, col: col || '#ffd23f', t: 0, dur: opts.dur || 2.2, win: opts.win !== false, landed: false, won: false });
  if (RV.list.length > 2) RV.list.shift(); Snd.play('hapDrop');
}
function drawReveals(dt) {
  if (!RV.list.length) return; const port = isPort();
  RV.list.forEach((R, i) => { R.t += dt; });
  RV.list = RV.list.filter(R => R.t < R.dur);
  RV.list.forEach((R, i) => {
    const w = Math.round(Math.min(port ? 116 : 104, W * .42)), h = Math.round(w * 1.22), cx = Math.round(W / 2 + (RV.list.length > 1 ? (i - .5) * (w + 14) : 0)), cy = Math.round((port ? OY + PH * .2 : PH * .42) + h / 2 - (port ? 0 : h / 2));
    R.cx = cx; R.cy = cy; R.w = w; R.h = h;
    if (!R.landed && R.t >= .32) { R.landed = true; rvBurst(R, cx, cy, w, h, 'land'); Snd.play('hapLand'); shake(3); }
    if (R.win && !R.won && R.t >= .75) { R.won = true; rvBurst(R, cx, cy, w, h, 'win'); Snd.play('hapWin'); }
    const out = R.t > R.dur - .25 ? (R.dur - R.t) / .25 : 1; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = clamp(out, 0, 1);
    if (R.t > R.dur - .25) { ctx.translate(cx, cy); const s = .6 + .4 * out; ctx.scale(s, s); ctx.translate(-cx, -cy); }
    drawRevealCard(ctx, cx, cy, w, h, { name: R.name, label: R.label, col: R.col, t: R.t, land: R.t, win: R.won ? R.t - .75 : null });
    rvParts(ctx, R, dt); ctx.restore();
  });
}

/* ---------- hole end, playoffs, final ---------- */
function holeComplete() {
  if (G.mode === 'rings') { G.phase = 'idle'; ringComplete(); return; }
  if (G.phase === 'holeDone') return;
  const act = activeIdx();
  act.forEach(i => { const p = G.players[i]; if (G.debug.force) { const f = G.debug.force(p, G.po ? 'po' + G.po.round : 'h' + G.holeIdx); if (f != null) p.strokes = f; }
    if (G.po) p.po[G.po.round - 1] = p.strokes; else { p.scores[G.holeIdx] = p.strokes; p.pens[G.holeIdx] = p.penNow; } });
  G.phase = 'holeDone';
  if (!G.po && G.holeIdx < CUPN - 1) G.next = { t: G.holeIdx === 1 && !G.backlotDone && !G.debug.noLot && settings.optLot !== false ? 'backlot' : 'hole' };
  else { const pool = G.po ? G.po.alive : G.players.map((_, i) => i), key = i => G.po ? G.players[i].po[G.po.round - 1] : regTotal(G.players[i]), min = Math.min(...pool.map(key)), lead = pool.filter(i => key(i) === min);
    if (G.po) G.po.out = (G.po.out || []).concat(pool.filter(i => !lead.includes(i)).map(i => ({ i, r: G.po.round })));
    G.next = lead.length > 1 ? { t: 'playoff', alive: lead } : { t: 'final', winner: lead[0] }; }
  saveTournament(); showHoleScreen();
}
function showHoleScreen() {
  const h = hole(), nx = G.next || { t: 'hole' }, names = (nx.alive || []).map(i => G.players[i].name);
  let note = '', btn = 'Next hole';
  if (nx.t === 'playoff') { note = `<p class="note">Tied for first: ${esc(names.join(', '))}. ${G.po ? 'Still level, so they go back' : 'Sudden death! The tied leaders return'} to Last Light. Higher score is out.</p>`; btn = 'Tee off sudden death'; }
  if (nx.t === 'final') btn = 'Final leaderboard';
  if (nx.t === 'backlot') { btn = 'Walk to Last Light'; note = '<p class="note">Next: the walk across the Back Lot to the Last Light tee.</p>'; }
  $('#holeBody').innerHTML = `<div class="head"><h2>${G.po ? 'Sudden death ' + G.po.round + ' complete' : 'Hole ' + h.n + ' complete · ' + esc(h.name)}</h2><span class="muted">Par ${h.par}</span></div>
    <div class="plate box">${scoreTable(false)}${note}</div>
    <div class="foot"><button class="btn alt" id="hTitle">Save &amp; title</button><button class="btn" id="hNext">${btn}</button></div>`;
  $('#hNext').onclick = () => { Snd.play('ui'); advance(); }; setTimeout(() => Snd.play('hapCheck'), 150);
  $('#hTitle').onclick = () => { Snd.play('ui'); show('title'); };
  show('hole'); if (G.auto && !(G.debug.holdLot && nx.t === 'backlot')) setTimeout(advance, 20);
}
function advance() {
  const nx = G.next || { t: 'hole' }; G.next = null;
  if (nx.t === 'backlot') openLot();
  else if (nx.t === 'hole') { G.holeIdx++; startHole(); }
  else if (nx.t === 'playoff') { G.po = { round: G.po ? G.po.round + 1 : 1, alive: nx.alive, out: G.po ? G.po.out : [] }; G.holeIdx = 2; startHole(); }
  else { G.winner = nx.winner; finalBoard(); }
}
function standings() {
  const outRound = i => { const o = (G.po && G.po.out || []).find(q => q.i === i); return o ? o.r : 0; };
  const rows = G.players.map((p, i) => ({ p, i, tot: regTotal(p), rel: regTotal(p) - parThru(p.scores.length), win: i === G.winner, survived: i === G.winner ? 99 : outRound(i) }));
  rows.sort((a, b) => (b.win - a.win) || (a.tot - b.tot) || (b.survived - a.survived));
  rows.forEach((r, k) => { if (r.win) { r.pos = '1'; return; } const same = rows.filter(q => !q.win && q.tot === r.tot && q.survived === r.survived), first = rows.findIndex(q => !q.win && q.tot === r.tot && q.survived === r.survived) + 1; r.pos = (same.length > 1 ? 'T' : '') + first; });
  return rows;
}
const relTxt = v => v === 0 ? 'E' : v > 0 ? '+' + v : '' + v;
function scoreTable(live) {
  const rows = live ? G.order.concat(G.players.map((_, i) => i).filter(i => !G.order.includes(i))).map(i => ({ p: G.players[i], i, pos: '' })) : (G.winner >= 0 ? standings() : G.players.map((p, i) => ({ p, i, pos: '' })).sort((a, b) => regTotal(a.p) - regTotal(b.p)));
  const npo = Math.max(0, ...G.players.map(p => p.po.length));
  const head = `<tr><th>${G.winner >= 0 ? 'Pos' : ''}</th><th>Golfer</th>${HOLES.slice(0, CUPN).map(h => `<th>H${h.n}</th>`).join('')}${Array.from({ length: npo }, (_, k) => `<th>SD${k + 1}</th>`).join('')}<th>Pen</th><th>Tot</th><th>±</th></tr>`;
  const body = rows.map(r => { const p = r.p, onHole = live && !G.po && !G.practice;
    const cells = HOLES.slice(0, CUPN).map((h, k) => { let s = p.scores[k]; if (s == null && onHole && k === G.holeIdx) s = p.holed ? p.strokes : (p.strokes ? p.strokes + '*' : null); return `<td class="${s == null ? 'na' : ''}">${s == null ? '—' : esc(s)}</td>`; }).join('');
    const pocells = Array.from({ length: npo }, (_, k) => { let s = p.po[k]; if (s == null && live && G.po && G.po.round === k + 1 && G.po.alive.includes(r.i)) s = p.holed ? p.strokes : (p.strokes ? p.strokes + '*' : null); return `<td class="${s == null ? 'na' : ''}">${s == null ? '—' : esc(s)}</td>`; }).join('');
    const pens = p.pens.reduce((a, b) => a + (b || 0), 0) + (onHole ? p.penNow : 0), tot = regTotal(p) + (onHole && p.strokes && !p.scores[G.holeIdx] ? p.strokes : 0);
    const thru = p.scores.length + (onHole && p.holed && p.scores[G.holeIdx] == null ? 1 : 0), rel = regTotal(p) + (onHole && p.holed && p.scores[G.holeIdx] == null ? p.strokes : 0) - parThru(thru);
    return `<tr><td class="pos">${esc(r.pos || '')}</td><td><img class="pt" src="${SPR[p.name].src}" alt="">${esc(p.name)}<span class="tag ${p.human ? 'hum' : 'cpu'}">${p.human ? 'HUMAN P' + p.num : 'CPU'}</span>${p.g && p.g.special ? `<span class="sstar${p.specialUsed ? ' used' : ''}" title="${esc(p.g.special.name)}: ${p.specialUsed ? 'used' : 'available'}" aria-label="Special ${p.specialUsed ? 'used' : 'available'}">★</span>` : ''}</td>${cells}${pocells}<td>${pens}</td><td>${tot}</td><td class="${rel < 0 ? 'under' : rel > 0 ? 'over' : ''}">${thru ? relTxt(rel) : '—'}</td></tr>`; }).join('');
  return `<div class="scroll"><table class="sc"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}
function finalBoard() {
  store.del(TKEY); const win = G.players[G.winner], s = SPR[win.name], npo = win.po.length;
  $('#finalBody').innerHTML = `<div class="head"><h2>Arizona Desert Cup · final</h2><span class="muted">Coyote Wash Golf Club</span></div>
    <div class="plate box"><div class="champ"><div class="hp" style="width:152px;height:212px;display:flex;align-items:flex-end;justify-content:center;background:radial-gradient(ellipse at 50% 30%,#ffe28a,#f3a04a 60%,#c0602a);border:3px solid var(--gold);border-radius:6px"><img src="${s.src}" alt="${esc(win.name)}" width="128" height="192" style="margin-bottom:8px;image-rendering:pixelated"></div>
    <div><div class="px">${esc(win.name)} wins the Desert Cup</div><div style="font-size:22px">${regTotal(win)} strokes · ${relTxt(regTotal(win) - parThru(3))}${npo ? ` · won in sudden death (${npo} playoff hole${npo > 1 ? 's' : ''})` : ''}</div><div class="muted" style="font-size:19px">${win.human ? 'Human player ' + win.num : 'CPU golfer'}</div></div></div>${scoreTable(false)}</div>
    <div class="finalAura"><button class="btn alt" id="fCopy" data-t="${esc(win.name + ' won the Arizona Desert Cup at Coyote Wash: ' + regTotal(win) + ' strokes (' + relTxt(regTotal(win) - parThru(3)) + ')' + (npo ? ' in sudden death' : '') + '. GOLFFELLAS · golffellas.victorianuestra.com')}">Copy result</button></div>
    <div class="foot"><button class="btn alt" id="fTitle">Title</button><button class="btn alt" id="fSetup">New setup</button><button class="btn big" id="fRe">Rematch</button></div>`;
  $('#fRe').onclick = () => { Snd.play('ui'); startTournament(G.players.map(p => ({ name: p.name, human: p.human, num: p.num }))); }; $('#fCopy').onclick = e => { const b = e.currentTarget, t = b.dataset.t; Snd.play('ui'); const ok = () => { b.textContent = 'Copied!'; setTimeout(() => { b.textContent = 'Copy result'; }, 1600); }; try { navigator.clipboard.writeText(t).then(ok, () => { b.textContent = 'Copy failed'; }); } catch (err) { b.textContent = 'Copy failed'; } };
  $('#fSetup').onclick = () => { Snd.play('ui'); openSetup(); };
  $('#fTitle').onclick = () => { Snd.play('ui'); show('title'); };
  show('final'); Snd.play('winner');
}

/* ---------- practice ---------- */
function calibrate() { // ?calibrate: Pablo on The Wash tee with Lil Jesse, a cart, a tee block and the ball lined up at one depth
  startTournament([{ name: 'Pablo', human: true, num: 1 }]); G.practice = { hole: 0, back: null }; G.calib = true; document.body.classList.add('calib'); G.fly = 99; endFlyover(); G.react = null; G.pendingReact = null;
}
function startPractice() {
  const src = curP() && curP().human ? curP() : G.players.find(q => q.human) || G.players[0]; saveTournament();
  G.practice = { hole: G.holeIdx, back: store.get(TKEY, null) }; G.po = null;
  G.players = [newPlayer({ name: src.name, human: true, num: 1 })]; G.order = [0]; closeOv(); $('#bReset').hidden = false; $('#mExitPr').hidden = false; $('#mPractice').hidden = true;
  COURSE = buildCourse(G.holeIdx); practiceReset();
}
function practiceReset() {
  const p = G.players[0]; Object.assign(p, { strokes: 0, penNow: 0, holed: false, teed: false, lie: T.TEE, specialUsed: false, armed: false }); [p.x, p.y] = hole().tee; p.prevX = p.x; p.prevY = p.y;
  G.phase = 'pre'; G.banner = null; G.relief = null; nextTurn(); aimCamTarget(true); banner('PRACTICE', 'RESET ANY TIME. NOTHING COUNTS', 1.4, '#7dd8ff');
}
function exitPractice() { const b = G.practice && G.practice.back; G.practice = null; $('#bReset').hidden = true; $('#mExitPr').hidden = true; $('#mPractice').hidden = false; closeOv(); if (b) resumeTournament(b); else show('title'); }

/* ---------- crew voices + reactions (fictional lines, played sparingly) ---------- */
const VOICE = {
  'Big Jesse': { on: 'bigDrive', pose: 'grin', lines: ["That'll play.", 'Somebody go find that.', 'Grip it and grin.'] },
  'Brandon': { on: 'fairway', pose: 'calm', lines: ['Right where I wanted it.', 'Threaded it.', 'Fairway. Boring. Perfect.'] },
  'Load': { on: 'pure', pose: 'huge', lines: ['You see where that landed?', 'CAUGHT IT CLEAN!', 'Load it up!'] },
  'Eric': { on: 'good', pose: 'calm', lines: ['Had to make it look easy.', 'Smooth.', 'Like I drew it up.'] },
  'Weezy': { on: 'chipin', pose: 'grin', lines: ['Still counts.', "Heh. Don't need a putter.", 'Still counts, boys.'] },
  'Lil Jesse': { on: 'scramble', pose: 'shaka', lines: ['Planned the whole thing.', 'Scrambler life.', 'Never in doubt.'] },
  'Max': { on: 'lip', pose: 'fist', lines: ['That was IN.', 'How is that not in?!', 'That cup moved.'] },
  'Matt': { on: 'kick', pose: 'cheers', lines: ['That deserves a cold one.', "I'll take that bounce. And a beer.", 'Cheers to the cart path.'] },
  'Pablo': { on: 'range', pose: 'scope', lines: ["Front edge is {d}. We're good.", '{d} to the front. Easy carry.', "Carry's {c}. We're good."] },
  'Jerald': { on: 'lead', pose: 'fist', lines: ["What's the leaderboard say now?", 'Check the board.', 'Pressure? Never heard of her.'] }
};
function say(p, on, vars = {}) {
  if (settings.optVoice === false) return false;
  const v = VOICE[p.name]; if (!v || v.on !== on || G.practice && on !== 'range') return false;
  G.voiced = G.voiced || new Set(); G.saidCount = G.saidCount || {}; const n = G.saidCount[p.name] || 0;
  if (G.voiced.has(p.name)) return false;                                   // once per golfer per hole
  if (G.lastLineShot != null && (G.shotCount || 0) - G.lastLineShot < 2 && on !== 'range') return false; // let a couple of shots breathe
  if (n > 0 && Math.random() > .6) return false;                            // after the first, only sometimes
  let line = n === 0 ? v.lines[0] : v.lines[1 + Math.floor(Math.random() * (v.lines.length - 1))];
  if (on === 'range' && vars.d == null) line = v.lines[2]; line = line.replace('{d}', vars.d).replace('{c}', vars.c);
  G.voiced.add(p.name); G.saidCount[p.name] = n + 1; G.lastLineShot = G.shotCount || 0;
  G.react = { name: p.name, text: line, pose: v.pose, t: 0, life: 2.6 }; if (v.pose === 'huge') shake(3); return true;
}
function reactToShot(p) {
  const b = ball, t = typeAt(p.x, p.y), par = hole().par, good = [T.FAIR, T.GREEN, T.FRINGE].includes(t) && !G.lastPen;
  if (p.holed && b.mode === 'cup') {
    if (G.shotKind === 'chip' || (G.shotKind !== 'putt' && p.prevLie !== T.GREEN)) say(p, 'chipin');
    if (p.scr && p.strokes <= par) say(p, 'scramble');
    if (!G.po) { const mine = regTotal(p) + p.strokes, others = activeIdx().map(i => G.players[i]).filter(q => q !== p).map(q => regTotal(q) + q.strokes), before = regTotal(p) + p.strokes - 1;
      if (others.length && others.every(o => mine < o) && !others.every(o => before < o)) say(p, 'lead'); else if (others.length && others.every(o => mine < o) && G.holeIdx > 0) say(p, 'lead'); }
    return;
  }
  if (b.lipOut && !p.holed) say(p, 'lip');
  if ((b.banked || b.hit || b.pathHit) && good) say(p, 'kick');
  const carry = b.land ? Math.hypot(b.land[0] - p.prevX, b.land[1] - p.prevY) : 0;
  if (G.shotTag === 'PURE' && G.shotClub <= 1) say(p, 'pure');
  if (G.shotClub === 0 && carry >= yd(225) && (t === T.FAIR || t === T.HARD)) say(p, 'bigDrive');
  if (G.shotTee && G.holeIdx >= 1 && t === T.FAIR) say(p, 'fairway');
  if ((t === T.GREEN && G.shotFrom >= yd(60)) || (G.shotTag === 'PURE' && G.shotClub >= 1 && G.shotClub <= 3 && good)) say(p, 'good');
}
function frontDist(p, yaw, maxD) { // first green texel along a line
  if (typeAt(p.x, p.y) === T.GREEN) return null; const dx = Math.sin(yaw), dy = Math.cos(yaw);
  for (let d = yd(1); d <= maxD + yd(25); d += .45) if (typeAt(p.x + dx * d, p.y + dy * d) === T.GREEN) return d; return null;
}
function pabloCheck(p) {
  if (p.name !== 'Pablo' || shotKind(p) !== 'full' || G.tgt < yd(90)) return;
  const e = estimate(), fd = frontDist(p, G.aim, G.tgt); say(p, 'range', { d: fd != null ? Math.round(toYd(fd)) : null, c: Math.round(toYd(e.carry)) });
}
function shake(a) { if (!settings.reduce) G.shake = Math.max(G.shake || 0, a); }
function drawReact() {
  const r = G.react; if (!r || isPort()) return; const s = SPR[r.name]; if (!s) return; const a = clamp(r.t / .15, 0, 1) * clamp((r.life - r.t) / .3, 0, 1), mv = settings.reduce ? 0 : 1;
  ctx.globalAlpha = a; const w = 214, h = 64, x = 6, y = 62; plate(x, y, w, h);
  const ph = r.t * 9, jump = mv * ({ huge: Math.abs(Math.sin(ph)) * 6, fist: Math.max(0, Math.sin(ph)) * 3, grin: Math.abs(Math.sin(ph * .7)) * 2, shaka: 0, cheers: Math.abs(Math.sin(ph * .5)) * 1.5, calm: 0, scope: 0 }[r.pose] || 0);
  const hx = x + 6, hy = y + h - 4 - s.half.height - Math.round(jump); ctx.save(); ctx.beginPath(); ctx.rect(x + 1, y + 1, 56, h - 2); ctx.clip();
  ctx.fillStyle = '#e07a44'; ctx.fillRect(x + 1, y + 1, 56, h - 2); ctx.fillStyle = '#6aa93a'; ctx.fillRect(x + 1, y + h - 12, 56, 11);
  ctx.drawImage(s.half, hx + Math.round((44 - s.half.width) / 2), hy);
  const ix = hx + 36, iy = hy + 12 - Math.round(mv * Math.sin(ph) * 2);
  if (r.pose === 'fist' || r.pose === 'huge') { ctx.fillStyle = '#c98a5a'; ctx.fillRect(ix, iy, 5, 5); ctx.fillStyle = '#8a5a3a'; ctx.fillRect(ix, iy + 4, 5, 1); }
  if (r.pose === 'shaka') { const wv = mv ? Math.round(Math.sin(ph * 1.5)) : 0; ctx.fillStyle = '#c98a5a'; ctx.fillRect(ix + wv, iy + 2, 4, 3); ctx.fillRect(ix - 2 + wv, iy, 2, 2); ctx.fillRect(ix + 4 + wv, iy + 4, 2, 2); }
  if (r.pose === 'cheers') { ctx.fillStyle = '#d8dce8'; ctx.fillRect(ix, iy, 4, 6); ctx.fillStyle = '#c42a1a'; ctx.fillRect(ix, iy + 2, 4, 2); }
  if (r.pose === 'scope') { ctx.fillStyle = '#1b1b22'; ctx.fillRect(ix - 2, iy - 2, 8, 5); ctx.fillStyle = '#7ab0d8'; ctx.fillRect(ix - 1, iy - 1, 2, 2); ctx.fillRect(ix + 3, iy - 1, 2, 2); }
  ctx.restore();
  txt(r.name.toUpperCase(), x + 62, y + 6, 8, '#ff8a3d'); const words = r.text.split(' '), lines = ['']; for (const wd of words) { if ((lines[lines.length - 1] + ' ' + wd).trim().length > 18) lines.push(wd); else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + wd).trim(); }
  lines.slice(0, 4).forEach((l, i) => txt(l, x + 62, y + 19 + i * 11, 8, '#fff')); ctx.globalAlpha = 1;
}
function drawRangefinder(p) {
  const e = estimate(), L = projG(e.land[0], e.land[1]); if (!L) return; const R = 66;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(L.x, L.y, R, 0, Math.PI * 2, true); ctx.fillStyle = 'rgba(8,10,16,.86)'; ctx.fill('evenodd');
  ctx.strokeStyle = '#1b1b22'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(L.x, L.y, R, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,60,40,.9)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L.x - 20, L.y); ctx.lineTo(L.x - 5, L.y); ctx.moveTo(L.x + 5, L.y); ctx.lineTo(L.x + 20, L.y); ctx.moveTo(L.x, L.y - 20); ctx.lineTo(L.x, L.y - 5); ctx.moveTo(L.x, L.y + 5); ctx.lineTo(L.x, L.y + 20); ctx.stroke();
  ctx.strokeRect(Math.round(L.x) - 3, Math.round(L.y) - 3, 7, 7); ctx.restore();
  const hh = hole(), el = toFt(gz(e.land[0], e.land[1]) - gz(p.x, p.y)), fd = frontDist(p, G.aim, G.tgt), pin = pinDistP(p);
  const rows = [['CARRY', toYd(e.carry).toFixed(1) + ' YD'], ['ELEV', (el >= 0 ? '+' : '') + el.toFixed(1) + ' FT'], ['FRONT', fd != null ? toYd(fd).toFixed(1) + ' YD' : '--'], ['PIN', toYd(pin).toFixed(1) + ' YD']];
  const bx = clamp(Math.round(L.x + R + 8), 4, W - 124), by = clamp(Math.round(L.y - 30), 4, H - 60); ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(bx - 4, by - 4, 124, 54);
  G.rangeRows = rows; rows.forEach(([k, v], i) => { txt(k, bx, by + i * 12, 8, '#ff5a3a', 'left', null); txt(v, bx + 116, by + i * 12, 8, '#ff8a5a', 'right', null); });
  txt('RANGEFINDER · R TO CLOSE', W / 2, OY + PH - 58, 8, '#ff8a5a', 'center');
}
function makeLedge(v) { // weathered sandstone: rounded slabs lit from the west, darker undercut
  const [c, x] = cv(48, 24), base = v ? hex('#c8703a') : hex('#b45e30'), col = k => `rgb(${base.map(q => clamp(q * k, 0, 255) | 0).join(',')})`;
  const slab = (cx, cy, rw, rh) => { for (let j = -rh; j <= rh; j++) { const w = Math.round(rw * Math.sqrt(1 - (j / (rh + .5)) ** 2)); for (let i = -w; i <= w; i++) {
      const k = 1 + (-i / rw * .25) + (-j / rh * .3) + (hash2(cx + i, cy + j) - .5) * .12; x.fillStyle = col(j === -rh ? 1.35 : k); x.fillRect(cx + i, cy + j, 1, 1); } }
    x.fillStyle = col(.55); x.fillRect(cx - Math.round(rw * .8), cy + rh, Math.round(rw * 1.6), 1); };
  const n = 4 + (v ? 1 : 0); for (let i = 0; i < n; i++) { const cx = 6 + Math.round(i * 36 / (n - 1)) + Math.round((hash2(i, v) - .5) * 4), rw = 5 + Math.round(hash2(v, i) * 4), rh = 3 + Math.round(hash2(i + 3, v) * 3); slab(cx, 22 - rh - 1, rw, rh); }
  for (let i = 0; i < n - 1; i++) { const cx = 11 + Math.round(i * 28 / Math.max(1, n - 2)), rw = 4 + Math.round(hash2(i + 9, v) * 3), rh = 3; slab(cx, 12 - Math.round(hash2(i, 5 + v) * 3), rw, rh); }
  x.fillStyle = col(.7); for (let i = 0; i < 10; i++) x.fillRect(Math.floor(hash2(i, 77 + v) * 44) + 2, 14 + Math.floor(hash2(77 + v, i) * 8), 2, 1);
  return c; }
function makeShrub(v) { const [c, x] = cv(30, 20), cols = [['#9aa83a', '#c8d060', '#5f6a22'], ['#7a9a3a', '#a8c45a', '#4a5f22'], ['#b0a840', '#e0d070', '#6a6022']][v];
  const blob = (cx, cy, r, col) => { x.fillStyle = col; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j) * 1.4); x.fillRect(cx - w, cy + j, w * 2, 1); } };
  blob(15, 12, 7, cols[2]); blob(14, 11, 6, cols[0]); blob(9, 13, 4, cols[0]); blob(21, 13, 4, cols[0]); blob(12, 8, 3, cols[1]); blob(8, 11, 2, cols[1]);
  for (let i = 0; i < 18; i++) { const px = 4 + Math.floor(hash2(i, v) * 22), py = 5 + Math.floor(hash2(v, i) * 12); x.fillStyle = hash2(i, 9) < .5 ? cols[1] : cols[2]; if (x.getImageData(px, py, 1, 1).data[3]) x.fillRect(px, py, 1, 1); }
  x.fillStyle = '#5a3d26'; x.fillRect(14, 17, 2, 3); return c; }
function makeOcotillo() { const [c, x] = cv(16, 30); [[8, 0], [4, 3], [12, 2], [2, 8], [14, 7]].forEach(([tx, ty], i) => { for (let y = ty; y < 29; y++) { const px = Math.round(lerp(tx, 8, (y - ty) / (29 - ty))); x.fillStyle = y % 3 ? '#5a6a2a' : '#7a8a3a'; x.fillRect(px, y, 1, 1); }
  x.fillStyle = '#ff3a1a'; x.fillRect(tx - 1, ty, 2, 3); x.fillStyle = '#ff8a3a'; x.fillRect(tx, ty, 1, 1); }); return c; }
function makeCulvert() { const [c, x] = cv(52, 20); x.fillStyle = '#9a8a74'; x.fillRect(0, 4, 52, 16); for (let r = 0; r < 4; r++) for (let b = 0; b < 7; b++) { x.fillStyle = (r + b) % 2 ? '#b8a68a' : '#a8967a'; x.fillRect(b * 8 - (r % 2) * 4, 5 + r * 4, 7, 3); }
  x.fillStyle = '#c8b898'; x.fillRect(0, 2, 52, 3); x.fillStyle = '#7c766c'; x.fillRect(0, 1, 52, 1);
  x.fillStyle = '#2a1a14'; x.beginPath(); x.moveTo(17, 20); x.arc(26, 20, 9, Math.PI, 0); x.fill(); x.fillStyle = '#5a4a3a'; x.fillRect(17, 19, 18, 1); return c; }
function makeMarker() { const [c, x] = cv(18, 15); x.fillStyle = '#d8b88a'; x.fillRect(0, 1, 18, 14); x.fillStyle = '#f0d8a8'; x.fillRect(0, 1, 18, 3); x.fillRect(0, 1, 2, 14); x.fillStyle = '#e0761a'; x.fillRect(0, 8, 18, 3); x.fillStyle = '#b86010'; x.fillRect(14, 8, 4, 3); x.fillStyle = '#a8865a'; x.fillRect(14, 4, 4, 11); x.fillStyle = '#8a6a44'; x.fillRect(0, 14, 18, 1); return c; } // 0.36 x 0.30 m tee block
function makeFence() { const [c, x] = cv(32, 16); x.fillStyle = '#9a9aa4'; x.fillRect(0, 0, 32, 1); x.fillRect(0, 0, 1, 16); x.fillRect(31, 0, 1, 16);
  for (let i = -16; i < 32; i += 4) for (let j = 0; j < 16; j++) { const a = i + j, b = i + 16 - j; if (a >= 0 && a < 32) { x.fillStyle = 'rgba(200,200,210,.55)'; x.fillRect(a, j, 1, 1); } if (b >= 0 && b < 32) { x.fillStyle = 'rgba(160,160,175,.55)'; x.fillRect(b, j, 1, 1); } } return c; }
const TRUCK_COLS = ['#c42a1a', '#e8e2d2', '#2f5a8a', '#3a3a40', '#b08a3a', '#6a8a4a'];
function makeTruckSide(v) { const [c, x] = cv(48, 22), col = TRUCK_COLS[v % TRUCK_COLS.length];
  x.fillStyle = col; x.fillRect(2, 9, 44, 8); x.fillRect(22, 2, 16, 8); x.fillStyle = '#7ab0d8'; x.fillRect(25, 4, 10, 5); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(2, 9, 44, 1);
  x.fillStyle = '#1a1a1a'; x.fillRect(6, 15, 8, 7); x.fillRect(32, 15, 8, 7); x.fillStyle = '#9a9aa0'; x.fillRect(9, 17, 2, 2); x.fillRect(35, 17, 2, 2); x.fillStyle = '#ffe9a0'; x.fillRect(45, 11, 2, 2); return c; }

/* ---------- THE BACK LOT: playable walk from Saguaro Alley to the Last Light tee ---------- */
const LW = 1280, LH = 460;
const BL = { on: false };
const LPM = 13, LOT_Z = 2; // Back Lot: 13 lot px per meter, drawn at 2x; people/golfers render 1:1 on screen (1.8 m = ~47 px)
const VEH = { t: [2.0, 5.6], s: [1.85, 4.8], c: [1.2, 2.4] }; // pickup, sedan, golf cart: width x length in meters
const CSZ = {}; for (const k in VEH) CSZ[k] = [Math.round(VEH[k][0] * LPM) + 8, Math.round(VEH[k][1] * LPM) + 4];
const LOT_CARS = [ // parked nose-in in 3.7 m stalls: x, y (top-left), type, color
  [104, 134, 't', 0], [152, 134, 's', 5], [200, 134, 't', 4], [296, 134, 's', 2], [344, 134, 't', 1], [392, 134, 't', 0], [536, 134, 't', 3], [584, 134, 's', 2], [632, 134, 't', 1], [680, 134, 'c', 0], [776, 134, 't', 4], [824, 134, 't', 3], [872, 134, 's', 2], [920, 134, 'c', 1], [104, 338, 's', 2], [152, 338, 't', 1], [200, 338, 't', 0], [248, 338, 's', 5], [344, 338, 't', 3], [392, 338, 's', 2], [440, 338, 't', 1], [488, 338, 'c', 0], [584, 338, 't', 4], [632, 338, 't', 3], [680, 338, 's', 2], [728, 338, 'c', 1], [824, 338, 's', 5], [872, 338, 't', 4], [920, 338, 'c', 3]];
function lotRects() {
  const r = [[100, 117, 330, 5], [462, 117, 488, 5], [976, 117, 14, 5], [97, 117, 5, 153], [97, 330, 5, 92], [100, 418, 890, 5], [988, 117, 5, 140], [988, 350, 5, 72],
    [990, 106, 200, 152], [990, 350, 200, 100], [1004, 338, 124, 12], [1132, 334, 36, 16], [0, 0, LW, 6], [0, LH - 6, LW, 6], [0, 0, 6, LH], [LW - 4, 0, 4, LH]];
  for (const c of LOT_CARS) { const [vw, vl] = VEH[c[2]]; r.push([c[0] + 2, c[1] + 2, Math.round(vw * LPM), Math.round(vl * LPM)]); }
  return r;
}
const LOT_MODELS = { t: ['truck', 'van', 'suv', 'truck', 'suv-luxury', 'van'], s: ['sedan', 'suv-luxury', 'hatchback-sports', 'taxi', 'sedan', 'suv'] };
function lotCarTop(c) { // Kenney car top view (13 px/m, nose down) centered on the stall footprint, with a soft shadow to the east
  const m = CARS && LOT_MODELS[c[2]] && CARS.models[LOT_MODELS[c[2]][c[3] % 6]]; if (!m || !m.top.img) return null;
  const [cw, ch] = CSZ[c[2]], [vw, vl] = VEH[c[2]], T = m.top, w = Math.max(cw, T.w + 6), h = Math.max(ch, T.h + 4), [cv2, x] = cv(w, h);
  const cx = 2 + vw * LPM / 2, cy = 2 + vl * LPM / 2, dx = Math.round(cx - T.ox), dy = Math.round(cy - T.oy);
  x.globalAlpha = .35; x.filter = 'brightness(0)'; x.drawImage(T.img, dx + 4, dy + 3); x.filter = 'none'; x.globalAlpha = 1; x.drawImage(T.img, dx, dy); return cv2; }
function makeCarTop(kind, v) { // top view at LPM px/m, nose down; body at (2,2), shadow to the east
  const [vw, vl] = VEH[kind], bw = Math.round(vw * LPM), bl = Math.round(vl * LPM), [c, x] = cv(bw + 8, bl + 4), R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(2 + Math.round(a), 2 + Math.round(b), Math.round(w), Math.round(h)); };
  const col = hex(kind === 'c' ? (v ? '#f2efe6' : '#e8e2d2') : TRUCK_COLS[v % TRUCK_COLS.length]), C = k => `rgb(${col.map(q => clamp(q * k, 0, 255) | 0).join(',')})`, m = q => q * LPM;
  x.fillStyle = 'rgba(40,10,30,.35)'; x.fillRect(6, 5, bw, bl - 2);
  if (kind === 'c') { R('#151515', -1, m(.35), 2, m(.4)); R('#151515', bw - 1, m(.35), 2, m(.4)); R('#151515', -1, m(1.8), 2, m(.4)); R('#151515', bw - 1, m(1.8), 2, m(.4));
    R(C(1), 0, 0, bw, bl); R(v ? '#2f6a3a' : '#f4f0e6', 0, m(.25), bw, m(1.75)); R(v ? '#1f4a28' : '#cfc8b4', 0, m(1.95), bw, 1); R('#6a4a2a', m(.3), m(.05), m(.6), m(.25)); return c; }
  R('#151515', -1, m(.7), 2, m(.7)); R('#151515', bw - 1, m(.7), 2, m(.7)); R('#151515', -1, bl - m(1.45), 2, m(.7)); R('#151515', bw - 1, bl - m(1.45), 2, m(.7));
  R(C(1), 0, 0, bw, bl); R(C(1.25), 0, 0, 2, bl); R(C(.72), bw - 2, 0, 2, bl);
  if (kind === 't') { R(C(.55), 2, m(.15), bw - 4, m(2.1)); R(C(.42), 3, m(.3), bw - 6, m(.15)); R(C(1.1), 1, m(2.4), bw - 2, m(1.4)); R('#8ec2e8', 2, m(3.8), bw - 4, m(.4)); R(C(1.05), 1, m(4.25), bw - 2, m(1.3)); }
  else { R(C(1.1), 1, m(1.2), bw - 2, m(2.2)); R('#8ec2e8', 2, m(.9), bw - 4, m(.35)); R('#8ec2e8', 2, m(3.4), bw - 4, m(.4)); }
  R('#ffe9a0', 2, bl - 2, 3, 1); R('#ffe9a0', bw - 5, bl - 2, 3, 1); R('#c0c0c8', 2, bl - 1, bw - 4, 1);
  return c;
}
function makePerson(sp, pose, f = 0) { // ~20x44 adult figure, same scale as the half-size golfers
  const [c, x] = cv(24, 46), R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  const lift = f ? 1 : 0, la = pose === 'walk' ? (f ? 2 : -2) : 0;
  R('rgba(0,0,0,.25)', 4, 43, 16, 3);
  R(sp.legs, 7, 28, 4, 13 + la); R(sp.legs, 13, 28, 4, 13 - la); R(sp.shoes, 6, 41 + la, 6, 3); R(sp.shoes, 12, 41 - la, 6, 3);
  R(sp.top, 6, 15, 12, 14); R('rgba(0,0,0,.18)', 15, 15, 3, 14);
  const arm = (side, up) => { const ax = side ? 18 : 3; if (up) { R(sp.top, ax, 7, 3, 9); R(sp.skin, ax, 4, 3, 3); } else { R(sp.top, ax, 16, 3, 9); R(sp.skin, ax, 25, 3, 3); } };
  if (pose === 'up') { arm(0, 1); arm(1, 1); } else if (pose === 'reach') { arm(0, 0); R(sp.top, 18, 17, 6, 3); R(sp.skin, 21, 17, 3, 3); } else if (pose === 'point') { arm(0, 0); R(sp.top, 18, 14, 6, 3); R(sp.skin, 22, 13, 2, 3); } else { arm(0, 0); arm(1, 0); }
  R(sp.skin, 8, 4 - lift, 8, 10); R('#1a1010', 9, 8 - lift, 1, 1); R('#1a1010', 14, 8 - lift, 1, 1); R('rgba(0,0,0,.25)', 10, 12 - lift, 4, 1);
  if (sp.hair) R(sp.hair, 7, 2 - lift, 10, 4); if (sp.long) { R(sp.hair, 6, 3 - lift, 2, 14); R(sp.hair, 16, 3 - lift, 2, 14); } if (sp.pony) R(sp.hair, 16, 4 - lift, 4, 3);
  if (sp.hat) { R(sp.hat, 7, 1 - lift, 10, 4); R(sp.hat, sp.brim ? 4 : 7, 4 - lift, sp.brim ? 8 : 0, 1); } if (sp.hood) { R(sp.top, 6, 1 - lift, 12, 5); R(sp.top, 6, 4 - lift, 2, 8); R(sp.top, 16, 4 - lift, 2, 8); }
  return c;
}
const PEOPLE = {
  a: { skin: '#b07850', top: '#5a6a3a', legs: '#3a4a6a', shoes: '#2a2a2a', hat: '#6a6a72' },
  b: { skin: '#d8a070', top: '#9a3a2a', legs: '#4a4a52', shoes: '#3a2a1a', hat: '#c42a1a', brim: 1 },
  by: { skin: '#8a5a3a', top: '#6a4a8a', legs: '#2a2a3a', shoes: '#1a1a1a', hair: '#1a1a1a' },
  dealer: { skin: '#c08a60', top: '#26262e', legs: '#2a2a3a', shoes: '#e8e8e8', hood: 1 },
  buyer: { skin: '#e0b088', top: '#c8a03a', legs: '#4a5a7a', shoes: '#ddd', hair: '#5a3a1a' },
  w1: { skin: '#c48a64', top: '#2f9a9a', legs: '#e8e2d2', shoes: '#2a2a2a', hair: '#2a1a14', long: 1 },
  w2: { skin: '#f0c8a0', top: '#e8735a', legs: '#3f5f8f', shoes: '#f4f0e6', hair: '#e8c870', pony: 1 }
};
function makeDog(st, f = 0) { // 28x18
  const [c, x] = cv(28, 18), R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); }, B = '#8a5a2a', D = '#5a3a1a', L = '#c8965a';
  const low = st === 'crouch' ? 3 : 0; R('rgba(0,0,0,.25)', 3, 16, 22, 2);
  R(B, 6, 6 + low, 15, 6); R(L, 9, 10 + low, 8, 2); R(D, 2, 4 + (st === 'run' ? (f ? 0 : 2) : 1) + low, 5, 2);
  if (st === 'run') { R(D, 7, 12, 3, f ? 4 : 2); R(D, 17, 12, 3, f ? 2 : 4); R(D, 10, 12, 2, f ? 3 : 4); R(D, 15, 12, 2, f ? 4 : 3); } else if (st === 'sleep') { R(D, 7, 12, 14, 2); } else { R(D, 7, 12 + low, 3, 4 - low); R(D, 17, 12 + low, 3, 4 - low); }
  const hy = st === 'sleep' ? 7 : 2 + low; R(B, 19, hy, 7, 6); R(D, 19, hy - 2, 3, 3); R('#1a1010', 25, hy + 2, 2, 2); R('#1a1010', 22, hy + 1, 1, 1); R('#f4f0e6', 20, hy + 4, 3, 2);
  return c;
}
function makeLotArt() {
  const A = {}; A.cars = LOT_CARS.map(c => c[2] === 'c' && CART3D && CART3D.sets['lot-top'].img ? null : lotCarTop(c) || makeCarTop(c[2], c[3]));
  const up = (src, k) => { const [c, x] = cv(Math.round(src.width * k), Math.round(src.height * k)); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, c.width, c.height); return c; };
  A.tent = [['#3a6aa8', '#2a4a78'], ['#4a8a4a', '#2f5a2f'], ['#a8783a', '#785428']].map(([a, b]) => { const [c, x] = cv(40, 28); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(4, 24, 36, 4); x.fillStyle = a; x.beginPath(); x.moveTo(2, 26); x.lineTo(20, 2); x.lineTo(38, 26); x.fill(); x.fillStyle = b; x.beginPath(); x.moveTo(20, 2); x.lineTo(38, 26); x.lineTo(26, 26); x.fill(); x.fillStyle = '#1a1a22'; x.fillRect(16, 16, 7, 10); return c; }); // 3 m pop-up canopy
  { const [c, x] = cv(22, 18); x.strokeStyle = '#c8ccd8'; x.lineWidth = 1; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(3 + i * 4, 2); x.lineTo(5 + i * 3, 12); x.stroke(); } x.strokeRect(2.5, 2.5, 17, 10); x.fillStyle = '#c42a1a'; x.fillRect(1, 1, 2, 4); x.fillStyle = '#2a2a2a'; x.fillRect(4, 14, 3, 3); x.fillRect(15, 14, 3, 3); x.fillStyle = '#6a8ac8'; x.fillRect(6, 5, 10, 4); A.shop = up(c, .62); } // ~1 m shopping cart
  { const [c, x] = cv(36, 24); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(6, 20, 32, 4); x.fillStyle = '#2f5a3a'; x.fillRect(1, 4, 34, 18); x.fillStyle = '#3f7a4a'; x.fillRect(1, 2, 34, 4); x.fillStyle = '#1f3a24'; x.fillRect(1, 18, 34, 4); A.dump = c; } // 2.6 m dumpster
  A.dog = { sleep: makeDog('sleep'), sit: makeDog('sit'), crouch: makeDog('crouch'), run: [makeDog('run', 0), makeDog('run', 1)] }; // drawn 1:1 on screen like the people
  A.ppl = {}; for (const k in PEOPLE) A.ppl[k] = { idle: makePerson(PEOPLE[k], 'idle'), walk: [makePerson(PEOPLE[k], 'walk', 0), makePerson(PEOPLE[k], 'walk', 1)], up: makePerson(PEOPLE[k], 'up'), reach: makePerson(PEOPLE[k], 'reach'), point: makePerson(PEOPLE[k], 'point') };
  A.ground = buildLotGround(); return A;
}
function buildLotGround() {
  const [c, x] = cv(LW, LH), id = x.createImageData(LW, LH), d32 = new Uint32Array(id.data.buffer);
  const walk = [[30, 300], [60, 300], [60, 71], [1210, 71], [1210, 292], [1270, 292]];
  for (let j = 0; j < LH; j++) for (let i = 0; i < LW; i++) { const h = hash2(i, j + 900); let col;
    let wd = 1e9; for (let k = 0; k < walk.length - 1; k++) wd = Math.min(wd, segDist(i, j, walk[k], walk[k + 1]));
    if (i >= 100 && i < 990 && j >= 120 && j < 420) { const cr = Math.abs(vnoise(i / 22, j / 22) - .5) < .006 || Math.abs(vnoise(i / 15 + 40, j / 15) - .5) < .004, bleach = vnoise(i / 60, j / 60);
      const stripe = ((j > 132 && j < 216) || (j > 334 && j < 418)) && ((i - 102) % 48 + 48) % 48 < 1;
      col = stripe ? rgb(214, 204, 150) : cr ? rgb(40, 36, 42) : shade([84 + bleach * 40, 78 + bleach * 36, 86 + bleach * 30], .94 + h * .1); }
    else if (i >= 990 && i < 1190 && j >= 258 && j < 350) col = shade([110, 100, 98], .9 + h * .12 + (Math.abs(vnoise(i / 10, j / 10) - .5) < .015 ? -.4 : 0));
    else if (wd < 13) col = wd > 11 ? rgb(150, 140, 120) : shade([222, 214, 196], .95 + h * .06);
    else if (i > 1222) { const g = Math.floor((j + 1000) / 6) % 2; col = rgb(g ? 136 : 122, g ? 196 : 182, g ? 70 : 60); }
    else col = desertColor(i / 2 + 300, j / 2 + 300);
    d32[j * LW + i] = col; }
  x.putImageData(id, 0, 0);
  // painted walking arrows on the marked path
  x.fillStyle = '#f3c64a'; for (let i = 140; i < 1180; i += 130) { x.fillRect(i, 69, 12, 3); x.fillRect(i + 10, 66, 3, 9); x.fillRect(i + 13, 68, 2, 5); }
  for (let j = 120; j < 290; j += 60) { x.fillRect(1208, j, 3, 12); x.fillRect(1205, j + 10, 9, 3); }
  for (let j = 280; j > 100; j -= 60) { x.fillRect(59, j - 12, 3, 12); x.fillRect(56, j - 12, 9, 3); }
  // trash: crushed cups, takeout boxes, baggies by the service door
  let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 70; k++) { const tx = 70 + rnd() * 1150, ty = 60 + rnd() * 380, r = rnd();
    if (r < .45) { x.fillStyle = '#c42a1a'; x.fillRect(tx, ty, 4, 3); x.fillStyle = '#f4f0e6'; x.fillRect(tx, ty, 1, 3); }
    else if (r < .75) { x.fillStyle = '#f4f0e6'; x.fillRect(tx, ty, 7, 5); x.fillStyle = '#c8c0a8'; x.fillRect(tx, ty + 4, 7, 1); x.fillStyle = '#c42a1a'; x.fillRect(tx + 2, ty + 1, 3, 1); }
    else { x.fillStyle = '#9ab0c8'; x.fillRect(tx, ty, 5, 2); x.fillStyle = '#e8eef4'; x.fillRect(tx, ty, 2, 1); } }
  [[1138, 284], [1160, 290], [1146, 298]].forEach(([a, b]) => { x.fillStyle = 'rgba(220,235,245,.9)'; x.fillRect(a, b, 4, 3); x.fillStyle = '#7a8aa0'; x.fillRect(a, b, 4, 1); });
  x.fillStyle = 'rgba(255,255,255,.75)'; x.font = '8px "Press Start 2P", monospace'; x.fillText('CART PATH ONLY', 600, 74); return c;
}
let LOTART = null;
function startBacklot(leaderIdx) {
  if (!LOTART) LOTART = makeLotArt();
  const p = G.players[leaderIdx]; G.phase = 'walk'; COURSE = buildCourse(1);
  Object.assign(BL, { on: true, p, name: p.name, x: 40, y: 300, vx: 0, vy: 0, face: 1, stam: 2.6, winded: false, stun: 0, t: 0, done: false, fade: 0, inLot: false, zoom: LOT_Z, step: 0, joy: null, auto: G.auto,
    rects: lotRects(), bub: [], wp: 0,
    dog: { x: 300, y: 234, st: 'sleep', t: 0, face: -1, stuck: 0, lx: 300, ly: 234 },
    wom: { st: 'wait', t: 0, a: { x: 606, y: 334 }, b: { x: 640, y: 334 } },
    sc: { st: 'idle', t: 0, A: { x: 1040, y: 322 }, B: { x: 1068, y: 322 }, cart: { x: 1094, y: 326 }, by: { x: 1118, y: 270 } },
    ho: { st: 'idle', t: 0, d: { x: 1150, y: 270 }, b: { x: 1172, y: 272 } },
    brawl: [[350, 258, 1], [706, 316, 2], [262, 104, 3], [826, 98, 4], [610, 236, 0]].map(([x, y, v], i) => ({ x, y, v, t: i * 1.7, flip: i % 2 === 1, said: false })),
    extra: [{ x: 512, y: 214, row: 1, line: 'Nice swing, golfer!' }, { x: 896, y: 330, row: 4, line: 'Lookin\' good out there!' }].map(q => Object.assign(q, { t: Math.random() * 3, said: false })),
    cart: { x: 1250, y: 298, st: 'park', t: 0 }, items: itemsOn() ? lotItems() : null, foam: null });
  $('#bSkip').hidden = true;
  show('game'); document.body.classList.add('walking'); $('#walk').hidden = false; layout(); Snd.ambStart();
  banner('THE BACK LOT', 'MARKED PATH GOES AROUND. SHORTCUT CUTS THROUGH.', 2.6, '#ffd23f');
}
function bubble(x, y, text, life = 1.6, col = '#fff') { BL.bub.push({ x, y, text, t: 0, life, col, off: BL.dog && x === BL.dog.x && y === BL.dog.y ? 24 : 52 }); } // y = feet; drawn above the head in screen px
function showDlg(who, text, choices) {
  $('#dlgWho').textContent = who; $('#dlgTxt').textContent = text; const ch = $('#dlgCh'); ch.innerHTML = '';
  (choices || []).forEach((c, i) => { const b = document.createElement('button'); b.className = 'btn' + (i ? ' alt' : ''); b.textContent = c.label; b.onclick = () => { c.fn(); }; ch.appendChild(b); });
  $('#dlg').hidden = false; BL.dlg = { choices: choices || [], t: 0 };
}
function hideDlg() { $('#dlg').hidden = true; BL.dlg = null; }
function hitRect(x, y) { for (const r of BL.rects) if (x + 6 > r[0] && x - 6 < r[0] + r[2] && y + 3 > r[1] && y - 4 < r[1] + r[3]) return true;
  const sc = BL.sc; if (sc.blocking && x + 6 > 1078 && x - 6 < 1110 && y > 256 && y < 336) return true;
  for (const q of [BL.wom.a, BL.wom.b]) if (BL.wom.st === 'crowd' && Math.hypot(q.x - x, q.y - y) < 14) return true;
  for (const q of [BL.sc.A, BL.sc.B]) if (Math.hypot(q.x - x, q.y - y) < 12) return true;
  for (const q of BL.brawl || []) if (Math.abs(q.x - x) < 24 && Math.abs(q.y - y) < 6) return true;
  for (const q of BL.extra || []) if (Math.abs(q.x - x) < 9 && Math.abs(q.y - y) < 5) return true; return false; }
function moveBody(o, dx, dy) { let moved = 0; if (!hitRect(o.x + dx, o.y)) { o.x += dx; moved += Math.abs(dx); } if (!hitRect(o.x, o.y + dy)) { o.y += dy; moved += Math.abs(dy); } return moved; }
const WOMEN_REPLY = { Max: 'Not happening. Move.', Matt: "Can't. My cart's double-parked and my beer's getting warm.", Jerald: "I've got a lead to protect.", Pablo: "I'm here to golf. Tee's 60 yards that way.",
  'Lil Jesse': "I'm here to golf. Shaka, ladies.", Load: "I'm here to golf. Big swing coming.", Weezy: "Heh. I'm here to golf.", Eric: "I'm here to golf. Have a good one.", Brandon: "I'm here to golf.", 'Big Jesse': "I'm here to golf." };
function updateBacklot(dt) {
  const B = BL; if (!B.on) return; B.t += dt; try { lotItemsUpdate(B, dt); } catch (e) { } B.bub.forEach(b => b.t += dt); B.bub = B.bub.filter(b => b.t < b.life);
  if (B.dlg) B.dlg.t += dt;
  if (B.done) { B.fade += dt / 1.3; if (B.fade >= 1) finishBacklot(); return; }
  // input
  let ix = 0, iy = 0; if (keys.ArrowLeft || keys.a || keys.A || walkHold.l) ix -= 1; if (keys.ArrowRight || keys.d || keys.D || walkHold.r) ix += 1; if (keys.ArrowUp || keys.w || keys.W || walkHold.u) iy -= 1; if (keys.ArrowDown || keys.s || keys.S || walkHold.d) iy += 1;
  if (B.joy) { ix += B.joy.x; iy += B.joy.y; }
  let sprint = keys.Shift || walkHold.sprint;
  if (B.auto) { const wps = [[120, 290], [460, 285], [560, 300], [985, 290], [1236, 296]]; let w = wps[B.wp]; if (Math.hypot(w[0] - B.x, w[1] - B.y) < 14 && B.wp < wps.length - 1) w = wps[++B.wp]; const d = norm(w[0] - B.x, w[1] - B.y); ix = d[0]; iy = d[1]; sprint = B.stam > (B.dog.st === 'chase' ? .1 : 1.2);
    if (B.dlg && B.dlg.t > .5 && B.dlg.choices[0]) B.dlg.choices[0].fn(); }
  const m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; }
  if (B.stam < .15) B.winded = true; if (B.winded && B.stam > .9) B.winded = false;
  const sp = sprint && !B.winded && m > .1 ? 100 : 56; if (sp > 60) B.stam = Math.max(0, B.stam - dt); else B.stam = Math.min(2.6, B.stam + dt * .55);
  if (B.stun > 0) { B.stun -= dt; ix = iy = 0; }
  if (Math.abs(ix) > .05) B.face = ix > 0 ? 1 : -1;
  B.vx2 = ix; B.vy2 = iy; const mv = moveBody(B, ix * sp * dt, iy * sp * dt); B.step += mv; if (mv > 0 && Math.floor(B.step / 14) !== Math.floor((B.step - mv) / 14)) Snd.play('step');
  B.moving = mv > .01; B.sprinting = sp > 60 && B.moving;
  if (B.x > 100 && B.x < 990 && B.y > 122 && B.y < 418) B.inLot = true;
  // DOG
  const g = B.dog, dd = Math.hypot(g.x - B.x, g.y - B.y); g.t += dt;
  if (g.st === 'sleep' && B.y > 122 && B.x > 100 && B.x < 990 && dd < 150) { g.st = 'notice'; g.t = 0; bubble(g.x, g.y, '!', .6, '#ffd23f'); }
  else if (g.st === 'notice') { g.face = B.x > g.x ? 1 : -1; if (g.t > .55) { g.st = 'crouch'; g.t = 0; bubble(g.x, g.y, 'GRRR...', .8, '#ff8a5a'); } }
  else if (g.st === 'crouch') { g.face = B.x > g.x ? 1 : -1; if (g.t > .8) { g.st = 'chase'; g.t = 0; Snd.play('bark'); bubble(g.x, g.y, 'WOOF!', 1, '#fff'); } }
  else if (g.st === 'chase') {
    const v = norm(B.x - g.x, B.y - g.y), ox = g.x, oy = g.y; g.face = v[0] >= 0 ? 1 : -1; const mvd = moveBody(g, v[0] * 92 * dt, v[1] * 92 * dt); g.stuck = mvd < 92 * dt * .35 ? g.stuck + dt : 0;
    if (g.t % 1.2 < dt) Snd.play('bark');
    if (dd < 13) { g.st = 'flee'; g.t = 0; B.stun = 3; bubble(B.x, B.y, 'TOWEL SNAGGED! -3s', 2.2, '#ff6a5a'); Snd.play('bad'); }
    else if (B.y < 116 || dd > 230 || g.t > 6 || g.stuck > .9) { g.st = 'give'; g.t = 0; bubble(g.x, g.y, B.y < 116 ? 'whine...' : '...', 1.2, '#c9d6ff'); }
    void ox; void oy; }
  else if (g.st === 'flee') { g.x -= 110 * dt; g.y += 40 * dt; g.face = -1; if (g.t > 3) g.st = 'gone'; }
  else if (g.st === 'give') { const v = norm(g.lx - g.x, g.ly - g.y); if (Math.hypot(g.lx - g.x, g.ly - g.y) > 3) { moveBody(g, v[0] * 40 * dt, v[1] * 40 * dt); g.face = v[0] >= 0 ? 1 : -1; } else g.st = 'done'; }
  // WOMEN
  const wn = B.wom; wn.t += dt; const inLane = B.y > 205 && B.y < 345;
  if (wn.st === 'wait' && inLane && B.x > 470 && B.x < 600) { wn.st = 'step'; wn.t = 0; bubble(wn.a.x, wn.a.y, 'Hey, golfer!', 1.2, '#ffd8c8'); }
  else if (wn.st === 'step' || wn.st === 'crowd') {
    const tx = Math.max(B.x + 34, 560), ty = clamp(B.y, 225, 330), to = [[tx, ty - 12], [tx + 6, ty + 12]];
    [wn.a, wn.b].forEach((q, i) => { const v = norm(to[i][0] - q.x, to[i][1] - q.y), d = Math.hypot(to[i][0] - q.x, to[i][1] - q.y); if (d > 2) { q.x += v[0] * Math.min(d, (wn.st === 'step' ? 70 : 38) * dt); q.y += v[1] * Math.min(d, (wn.st === 'step' ? 70 : 38) * dt); } });
    if (wn.st === 'step' && wn.t > .8) { wn.st = 'crowd'; wn.t = 0;
      showDlg('Two women by a parked car', "You're coming home with us. Your buddies can finish without you.", [{ label: "I'm here to golf", fn: () => { hideDlg(); const line = WOMEN_REPLY[B.name] || "I'm here to golf."; bubble(B.x, B.y, line, 2.4, '#ffe680'); wn.st = 'leave'; wn.t = 0; setTimeout(() => BL.on && bubble(wn.a.x, wn.a.y, 'Fine. Go golf.', 1.4, '#ffd8c8'), 700); } }]); }
    if (wn.st === 'crowd' && wn.t > 1.2 && Math.min(Math.hypot(wn.a.x - B.x, wn.a.y - B.y), Math.hypot(wn.b.x - B.x, wn.b.y - B.y)) > 62) { hideDlg(); wn.st = 'leave'; wn.t = 0; bubble(wn.a.x, wn.a.y, 'Your loss!', 1.4, '#ffd8c8'); }
    if (wn.st === 'crowd' && wn.t > 7) { hideDlg(); wn.st = 'leave'; }
  } else if (wn.st === 'leave') { [[wn.a, 606, 334], [wn.b, 640, 334]].forEach(([q, hx, hy]) => { const v = norm(hx - q.x, hy - q.y), d = Math.hypot(hx - q.x, hy - q.y); if (d > 2) { q.x += v[0] * Math.min(d, 60 * dt); q.y += v[1] * Math.min(d, 60 * dt); } }); }
  B.zoom = lerp(B.zoom, !settings.reduce && (wn.st === 'step' || wn.st === 'crowd') ? LOT_Z * 1.15 : LOT_Z, Math.min(1, dt * 4));
  // ALLEY SCUFFLE
  const sc = B.sc; sc.t += dt;
  if (sc.st === 'idle' && B.x > 880) { sc.st = 'argue'; sc.t = 0; bubble(sc.A.x, sc.A.y, 'HEY!', 1.1, '#fff'); setTimeout(() => BL.on && bubble(sc.B.x, sc.B.y, "THAT'S MINE!", 1.1, '#fff'), 450); }
  else if (sc.st === 'argue' && sc.t > 1.3) { sc.st = 'scuffle'; sc.t = 0; Snd.play('rattle'); }
  else if (sc.st === 'scuffle' && sc.t > 1.3) { sc.st = 'bump'; sc.t = 0; bubble(sc.by.x, sc.by.y, 'Go around!', 2.4, '#ffe680'); }
  else if (sc.st === 'bump') { const k = clamp(sc.t / .5, 0, 1); sc.cart.y = lerp(326, 282, k); sc.A.x = lerp(1040, 1086, k); sc.B.x = lerp(1068, 1102, k); sc.blocking = k > .3; if (sc.blocking && B.x > 1072 && B.x < 1116) B.x = B.x < 1094 ? 1071 : 1117; if (sc.t > 6) { sc.st = 'clear'; sc.t = 0; } }
  else if (sc.st === 'clear') { const k = clamp(sc.t / .8, 0, 1); sc.cart.y = lerp(282, 326, k); sc.cart.x = lerp(1094, 1112, k); sc.A.x = lerp(1086, 1040, k); sc.B.x = lerp(1102, 1068, k); if (k > .5) sc.blocking = false; if (sc.t > .8) sc.st = 'done'; }
  // SERVICE-DOOR HANDOFF
  const ho = B.ho; ho.t += dt; const hd = Math.hypot(ho.d.x - B.x, ho.d.y - B.y);
  if (ho.st === 'idle' && hd < 90 && B.x < ho.d.x + 10) { ho.st = 'offer'; ho.t = 0; ho.b.walk = true;
    showDlg('Guy by the service door', 'You want anything?', [{ label: "I'm good", fn: () => { hideDlg(); bubble(B.x, B.y, "I'm good.", 1.6, '#ffe680'); setTimeout(() => BL.on && bubble(ho.d.x, ho.d.y, 'Suit yourself.', 1.4, '#fff'), 600); ho.st = 'done'; } }, { label: 'Keep walking', fn: () => { hideDlg(); ho.st = 'done'; } }]); }
  else if (ho.st === 'offer' && (B.x > ho.d.x + 40 || hd > 140)) { hideDlg(); ho.st = 'done'; }
  if (ho.b.walk) { ho.b.x += 40 * dt; ho.b.y -= 4 * dt; }
  // finish
  for (const q of B.brawl) { q.t += dt; if (!q.said && Math.hypot(q.x - B.x, q.y - B.y) < 52) { q.said = true; bubble(q.x, q.y, ['Keep walking, golfer!', 'This ain\'t your business!', 'Fore, buddy!', 'Go around!', 'Hold my beer.'][B.brawl.indexOf(q)], 1.4, '#ffd8a8'); } }
  for (const q of B.extra) { q.t += dt; if (!q.said && Math.hypot(q.x - B.x, q.y - B.y) < 46) { q.said = true; bubble(q.x, q.y, q.line, 1.4, '#ffd8c8'); } }
  const ct = B.cart; if (ct.st === 'park' && B.x > ct.x - 28 && Math.abs(B.y - ct.y) < 30 && LOTSPR) { ct.st = 'sit'; ct.t = 0; B.stun = 99; hideDlg(); }
  if (ct.st === 'sit') { ct.t += dt; B.x = ct.x - 6; B.y = ct.y + 4; if (ct.t > .95) { ct.st = 'drive'; ct.t = 0; Snd.play('start'); Snd.play('engine'); } }
  else if (ct.st === 'drive') { ct.t += dt; ct.x += dt * Math.min(70, 20 + ct.t * 60); if (ct.t > 1.4) { B.done = true; B.fade = 0; Snd.ambStop(); } }
  if (B.x > 1236 && ct.st === 'park' && !LOTSPR) { B.done = true; B.fade = 0; hideDlg(); Snd.ambStop(); }
}
function drawBacklot() {
  if (!$('#hud').hidden) $('#hud').hidden = true;
  const B = BL, Z = B.zoom, vw = W / Z, vh = H / Z; B.lead = lerp(B.lead || 0, B.face * 34, .05); const cx = clamp(B.x + B.lead - vw / 2, 0, LW - vw), cy = clamp(B.y - 10 - vh / 2, 0, LH - vh), SX = x => Math.round((x - cx) * Z), SY = y => Math.round((y - cy) * Z);
  ctx.setTransform(Z, 0, 0, Z, -cx * Z, -cy * Z); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(LOTART.ground, 0, 0);
  const L = []; // y-sorted drawables: [y, fn]
  try { lotItemsDraw(B, L); } catch (e) { }
  LOT_CARS.forEach((c, i) => L.push([c[1] + CSZ[c[2]][1] - 4, () => { if (LOTART.cars[i]) { ctx.drawImage(LOTART.cars[i], c[0], c[1]); return; }
    const S = CART3D.sets['lot-top'], f = S.frames.find(q => q.theta === 180), k = 1 / Z; void k; ctx.drawImage(S.img, f.x, f.y, f.w, f.h, Math.round(c[0] + 2 + VEH.c[0] * LPM / 2 - f.ox / 2), Math.round(c[1] + 2 + VEH.c[1] * LPM / 2 - f.oy / 2), f.w / 2, f.h / 2); }]));
  const fenceH = (x0, x1, y) => L.push([y + 2, () => { for (let x = x0; x < x1; x += 32) ctx.drawImage(ART.fence, x, y - 15, Math.min(32, x1 - x), 16); ctx.fillStyle = '#6a6a74'; for (let x = x0; x <= x1; x += 32) ctx.fillRect(x, y - 17, 2, 19); }]);
  const fenceV = (x, y0, y1) => L.push([y1, () => { ctx.fillStyle = 'rgba(170,170,180,.6)'; ctx.fillRect(x - 1, y0 - 15, 2, y1 - y0 + 15); ctx.fillStyle = '#6a6a74'; for (let y = y0; y <= y1; y += 30) ctx.fillRect(x - 1, y - 17, 3, 19); }]);
  fenceH(100, 430, 120); fenceH(462, 950, 120); fenceH(976, 990, 120); fenceH(100, 990, 420); fenceV(100, 120, 270); fenceV(100, 330, 420); fenceV(990, 120, 255); fenceV(990, 350, 420);
  L.push([120, () => { ctx.fillStyle = '#c8c8d0'; ctx.fillRect(430, 102, 2, 20); ctx.fillRect(460, 102, 2, 20); ctx.save(); ctx.translate(446, 96); ctx.scale(.5, .5); txt('GATE', 0, 0, 8, '#fff', 'center'); ctx.restore(); }]);
  // buildings
  L.push([258, () => { const m = q => Math.round(q * LPM); ctx.fillStyle = '#8a6a5a'; ctx.fillRect(990, 106, 200, 258 - m(3.4) - 106); ctx.fillStyle = '#a07a64'; ctx.fillRect(990, 106, 200, 6); // roof
    ctx.fillStyle = '#d8b894'; ctx.fillRect(990, 258 - m(3.4), 200, m(3.4)); ctx.fillStyle = '#b8987a'; ctx.fillRect(990, 252, 200, 6); ctx.fillStyle = '#c8a884'; ctx.fillRect(990, 258 - m(3.4), 200, 2);
    const dw = m(.95), dh = m(2.1), dx = 1145; ctx.fillStyle = '#5a4a44'; ctx.fillRect(dx, 258 - dh, dw, dh); ctx.fillStyle = '#3a2e2a'; ctx.fillRect(dx, 258 - dh, dw, 1); ctx.fillStyle = '#c8c8d0'; ctx.fillRect(dx + dw - 3, 258 - m(1.05), 2, 1); // door + handle at 1.05 m
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(dx + 2, 258 - dh - 4, dw - 4, 2); ctx.fillStyle = '#7a8aa0'; ctx.fillRect(1010, 258 - m(2.4), m(1.2), m(.9)); ctx.fillRect(1090, 258 - m(2.4), m(1.2), m(.9)); // lamp, windows
    ctx.fillStyle = '#3a2a24'; ctx.font = '8px "Press Start 2P", monospace'; ctx.save(); ctx.translate(dx + dw / 2, 258 - dh - 13); ctx.scale(.5, .5); ctx.textAlign = 'center'; ctx.fillText('SERVICE', 0, 0); ctx.restore(); }]);
  L.push([450, () => { ctx.fillStyle = '#d0b08c'; ctx.fillRect(990, 350, 200, 14); ctx.fillStyle = '#8a6a5a'; ctx.fillRect(990, 364, 200, 86); ctx.fillStyle = '#7a8aa0'; ctx.fillRect(1040, 390, 30, 16); }]);
  [[1004, 0], [1046, 1], [1088, 2]].forEach(([x, v]) => L.push([349, () => ctx.drawImage(LOTART.tent[v], x, 321)]));
  L.push([350, () => ctx.drawImage(LOTART.dump, 1132, 326)]);
  // signs
  L.push([300, () => { ctx.fillStyle = '#5a3a1a'; ctx.fillRect(84, 274, 2, 26); ctx.fillStyle = '#2f6a3a'; ctx.fillRect(70, 262, 32, 13); ctx.fillStyle = '#fff'; ctx.fillRect(71, 263, 30, 1); // 2.5 x 1 m sign on a 2 m post
    ctx.save(); ctx.translate(86, 265); ctx.scale(.5, .5); txt('LAST LIGHT', 0, 0, 8, '#fff', 'center', null); txt('↑ PATH', 0, 10, 8, '#ffe680', 'center', null); ctx.restore(); }]);
  // people + dog + cart
  const NP = LOTSPR && LOTSPR.lot.npcs && LOTSPR.lot.npcs.img ? LOTSPR.lot.npcs : null; // pack-style NPCs (cut from the fighter art), all drawn facing right
  const P = (key, q, pose, flip, f) => L.push([q.y, () => { const who = NP && NP.who[key];
    if (who) { const ps = who.poses[pose === 'walk' ? 'walk' + (f || 0) : pose] || who.poses.idle; ctx.save(); ctx.setTransform(flip ? -1 : 1, 0, 0, 1, SX(q.x), SY(q.y)); ctx.drawImage(NP.img, ps.col * NP.cw, who.row * NP.ch, NP.cw, NP.ch, -Math.round(ps.px), -Math.round(ps.py), NP.cw, NP.ch); ctx.restore(); return; }
    const set = LOTART.ppl[key], im = pose === 'walk' ? set.walk[f || 0] : set[pose]; ctx.save(); ctx.setTransform(1, 0, 0, 1, SX(q.x), SY(q.y)); if (flip) ctx.scale(-1, 1); ctx.drawImage(im, -12, -44); ctx.restore(); }]);
  const wn = B.wom, wf = Math.floor(B.t * 6) % 2, LS = LOTSPR && LOTSPR.lot;
  if (LS) { const LWm = LS.women, wfr = wn.st === 'wait' ? 0 : wn.st === 'step' ? 2 : wn.st === 'crowd' ? 3 : 5;
    L.push([wn.a.y, () => { ctx.save(); ctx.setTransform(wn.a.x > B.x ? -1 : 1, 0, 0, 1, SX(wn.a.x), SY(wn.a.y)); ctx.drawImage(LWm.img, wfr * LWm.cw, 1 * LWm.ch, LWm.cw, LWm.ch, -Math.round(LWm.pivot[0]), -Math.round(LWm.pivot[1]), LWm.cw, LWm.ch); ctx.restore(); }]);
    L.push([wn.b.y, () => { ctx.save(); ctx.setTransform(wn.b.x > B.x ? -1 : 1, 0, 0, 1, SX(wn.b.x), SY(wn.b.y)); ctx.drawImage(LWm.img, (wn.st === 'crowd' ? 2 : wfr === 0 ? 0 : 1) * LWm.cw, 4 * LWm.ch, LWm.cw, LWm.ch, -Math.round(LWm.pivot[0]), -Math.round(LWm.pivot[1]), LWm.cw, LWm.ch); ctx.restore(); }]); }
  else { P('w1', wn.a, wn.st === 'step' || wn.st === 'leave' ? 'walk' : wn.st === 'crowd' ? 'point' : 'idle', wn.a.x > B.x, wf); P('w2', wn.b, wn.st === 'step' || wn.st === 'leave' ? 'walk' : wn.st === 'crowd' ? 'reach' : 'idle', wn.b.x > B.x, 1 - wf); }
  const sc = B.sc, scuff = sc.st === 'scuffle', sf = Math.floor(B.t * 10) % 2;
  if (LS) { const SC = LS.scuffle, fr = sc.st === 'idle' ? 0 : sc.st === 'argue' ? (sc.t < .5 ? 0 : 1) : scuff ? 2 + sf : sc.st === 'bump' ? 4 : 5;
    L.push([sc.A.y, () => { ctx.save(); ctx.setTransform(1, 0, 0, 1, SX((sc.A.x + sc.B.x) / 2), SY(sc.A.y)); ctx.drawImage(SC.img, fr * SC.cw, 0, SC.cw, SC.ch, -Math.round(SC.pivot[0]), -Math.round(SC.pivot[1]), SC.cw, SC.ch); ctx.restore(); }]); }
  else {
  P('a', { x: sc.A.x + (scuff ? (sf ? 1.5 : -1.5) : 0), y: sc.A.y }, sc.st === 'argue' || scuff ? 'up' : 'idle', false); P('b', { x: sc.B.x - (scuff ? (sf ? 1.5 : -1.5) : 0), y: sc.B.y }, sc.st === 'argue' ? 'point' : scuff ? 'up' : sc.st === 'bump' && sc.t < .5 ? 'reach' : 'idle', true);
  }
  P('by', sc.by, sc.st === 'bump' ? 'point' : 'idle', true);
  L.push([sc.cart.y + 4, () => ctx.drawImage(LOTART.shop, Math.round(sc.cart.x - 7), Math.round(sc.cart.y - 10))]);
  if (scuff && !LS) L.push([sc.A.y + 1, () => { const cx0 = SX((sc.A.x + sc.B.x) / 2), cy0 = SY(sc.A.y) - 22; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgba(230,210,180,.9)'; for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28 + B.t * 4; ctx.fillRect(Math.round(cx0 + Math.cos(a) * 16) - 5, Math.round(cy0 + Math.sin(a) * 10) - 4, 10, 8); }
    ctx.fillStyle = '#ffd23f'; [[-12, -14], [10, -10], [0, 12]].forEach(([a, b2], k) => { const tw = Math.floor(B.t * 8 + k) % 2; ctx.fillRect(cx0 + a, cy0 + b2, 2 + tw, 2 + tw); }); ctx.restore(); }]);
  const ho = B.ho; P('dealer', ho.d, ho.st === 'offer' ? 'point' : 'reach', ho.d.x > B.x && ho.st === 'offer'); P('buyer', ho.b, ho.b.walk ? 'walk' : 'reach', !ho.b.walk, wf);
  if (ho.st === 'idle') L.push([ho.d.y + 1, () => { const k = (B.t % 1.2) / 1.2; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#e8eef4'; ctx.fillRect(Math.round(lerp(SX(ho.d.x) + 10, SX(ho.b.x) - 8, k < .5 ? k * 2 : 2 - k * 2)), SY(ho.d.y) - 27, 3, 2); ctx.restore(); }]);
  const g = B.dog; if (g.st !== 'gone') L.push([g.y, () => { const im = g.st === 'sleep' || g.st === 'done' ? LOTART.dog.sleep : g.st === 'crouch' ? LOTART.dog.crouch : g.st === 'notice' || g.st === 'give' && Math.hypot(g.lx - g.x, g.ly - g.y) < 3 ? LOTART.dog.sit : LOTART.dog.run[Math.floor(B.t * 10) % 2];
    const DS = LOTSPR && LOTSPR.lot.dog && LOTSPR.lot.dog.img ? LOTSPR.lot.dog : null; ctx.save(); ctx.setTransform(1, 0, 0, 1, SX(g.x), SY(g.y));
    if (DS) { const st = im === LOTART.dog.sleep ? 'sleep' : im === LOTART.dog.crouch ? 'crouch' : im === LOTART.dog.sit ? 'sit' : im === LOTART.dog.run[0] ? 'run0' : 'run1'; if (g.face > 0) ctx.scale(-1, 1); ctx.drawImage(DS.img, DS.cols[st] * DS.cw, 0, DS.cw, DS.ch, -DS.pivot[0], -DS.pivot[1], DS.cw, DS.ch); } else { if (g.face < 0) ctx.scale(-1, 1); ctx.drawImage(im, -14, -17); } if (g.st === 'flee') { ctx.fillStyle = '#f4f0e6'; ctx.fillRect(11, -12, 6, 8); } ctx.restore(); }]);
  const sheetAt = (img, cw, ch, col, row, px, py, x, y, flip) => { ctx.save(); ctx.setTransform(flip ? -1 : 1, 0, 0, 1, SX(x), SY(y)); ctx.drawImage(img, col * cw, row * ch, cw, ch, -Math.round(px), -Math.round(py), cw, ch); ctx.restore(); };
  const frameOf = (ms, t, loop) => { const tot = ms.reduce((a, b) => a + b, 0); let m = (loop ? (t * 1000) % tot : Math.min(t * 1000, tot - 1)), i = 0; while (i < ms.length - 1 && m >= ms[i]) { m -= ms[i]; i++; } return i; };
  if (LOTSPR) { const LB = LOTSPR.lot.brawl;
    for (const q of B.brawl) L.push([q.y, () => { const seq = LB.loop, tot = seq.map(a => LB.anims[a].ms.reduce((x, y) => x + y, 0)); let m = (q.t * 1000) % tot.reduce((x, y) => x + y, 0), a = 0; while (m >= tot[a]) { m -= tot[a]; a++; }
      const an = LB.anims[seq[a]], fr = frameOf(an.ms, m / 1000, false); ctx.save(); ctx.globalAlpha = .28; ctx.fillStyle = '#1a0c12'; ctx.fillRect(SX(q.x) - 30, SY(q.y) - 2, 60, 4); ctx.restore();
      sheetAt(LB.imgs[q.v], LB.cw, LB.ch, fr, an.row, LB.pivot[0], LB.pivot[1], q.x, q.y, q.flip); }]);
    const LW_ = LOTSPR.lot.women; for (const q of B.extra) L.push([q.y, () => sheetAt(LW_.img, LW_.cw, LW_.ch, frameOf(LW_.ms[q.row >= 3 ? 'woman-swing-distraction' : 'woman-wave-and-tease'], q.t, true), q.row, LW_.pivot[0], LW_.pivot[1], q.x, q.y, q.x > B.x)]);
    // exit cart: base, the golfer sitting down, then the near-side parts in front of him
    const ct = B.cart, CB = CART3D && CART3D.sets['lot-side-base'], CF = CART3D && CART3D.sets['lot-side-fore'];
    if (CB && CB.img) L.push([ct.y, () => { const cx0 = SX(ct.x) - Math.round(CB.ox), cy0 = SY(ct.y) - Math.round(CB.oy); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = .3; ctx.fillStyle = '#1a0c12'; ctx.fillRect(cx0 + 6, SY(ct.y) - 2, CB.w - 8, 5); ctx.globalAlpha = 1; ctx.drawImage(CB.img, cx0, cy0);
      const W_ = LOTSPR.walk[B.name]; if (W_ && ct.st !== 'park') { const fi = ct.st === 'drive' ? 3 : frameOf(W_.sit.map(f => f.ms), ct.t, false), f = W_.sit[fi];
        if (fi === 0) ctx.drawImage(W_.img, fi * W_.cw, W_.rows.sit * W_.ch, W_.cw, W_.ch, cx0 + Math.round(CB.pelvis[0] - W_.pivot[0]), SY(ct.y) + 6 - Math.round(W_.pivot[1]), W_.cw, W_.ch);
        else ctx.drawImage(W_.img, fi * W_.cw, W_.rows.sit * W_.ch, W_.cw, W_.ch, cx0 + Math.round(CB.pelvis[0] - f.pelvis[0]), cy0 + Math.round(CB.pelvis[1] - f.pelvis[1]) + 1, W_.cw, W_.ch); }
      if (CF && CF.img) ctx.drawImage(CF.img, cx0, cy0); ctx.restore(); }]); }
  // the golfer: walk cycle from the uploaded sheets (toward / side / away), else the half-size crew sprite
  const s = SPR[B.name], WS = LOTSPR && LOTSPR.walk[B.name];
  if (WS && WS.img && B.cart.st === 'park') L.push([B.y, () => { const dir = B.moving ? (Math.abs(B.vx2 || 0) >= Math.abs(B.vy2 || 0) ? 'right' : (B.vy2 || 0) > 0 ? 'toward' : 'away') : (B.lastDir || 'toward'); B.lastDir = dir;
      const fi = B.moving && !settings.reduce ? frameOf(WS.ms, B.step / (B.sprinting ? 150 : 95), true) : 0; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = .3; ctx.fillStyle = '#1a0c12'; ctx.fillRect(SX(B.x) - 9, SY(B.y) - 1, 18, 3); ctx.restore();
      sheetAt(WS.img, WS.cw, WS.ch, fi, WS.rows[dir], WS.pivot[0], WS.pivot[1], B.x, B.y, dir === 'right' && B.face < 0);
      if (B.stun > 0 && B.stun < 90) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#ffd23f'; ctx.fillRect(SX(B.x) - 1, SY(B.y) - 58, 3, 6); ctx.fillRect(SX(B.x) - 1, SY(B.y) - 50, 3, 2); ctx.restore(); } }]);
  else if (B.cart.st === 'park')
  L.push([B.y, () => { const bob = B.moving && !settings.reduce ? (Math.floor(B.step / 7) % 2) : 0, hw = s.half.width, hh = s.half.height, ax = Math.round(s.ax / 2);
    ctx.save(); ctx.globalAlpha = .3; ctx.setTransform(.5, 0, -.8, .11, SX(B.x) - ax + 1.6 * hh, SY(B.y) - .22 * hh); ctx.drawImage(s.sil, 0, 0); ctx.restore();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, SX(B.x), SY(B.y)); if (B.face < 0) ctx.scale(-1, 1); if (B.sprinting && !settings.reduce) ctx.transform(1, 0, -.12, 1, 0, 0); ctx.drawImage(s.half, -ax, -hh - bob); ctx.restore();
    if (B.stun > 0) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#ffd23f'; ctx.fillRect(SX(B.x) - 1, SY(B.y) - hh - 10, 3, 6); ctx.fillRect(SX(B.x) - 1, SY(B.y) - hh - 2, 3, 2); ctx.restore(); } void hw; }]);
  L.sort((a, b) => a[0] - b[0]).forEach(d => d[1]());
  // telegraph markers
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (g.st === 'notice' || g.st === 'crouch') { txt('!', SX(g.x), SY(g.y) - 34 - (Math.floor(B.t * 6) % 2), 16, '#ffd23f', 'center'); }
  if (sc.st === 'idle' && B.x > 760) { txt('!', SX(sc.A.x) + 14, SY(sc.A.y) - 62, 8, '#ffd23f', 'center'); }
  B.bub.forEach(b => { const a = clamp((b.life - b.t) / .25, 0, 1); ctx.globalAlpha = a; ctx.font = '8px "Press Start 2P", monospace'; const words = b.text.split(' '), lines = ['']; for (const w of words) { if ((lines[lines.length - 1] + ' ' + w).trim().length > 18) lines.push(w); else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim(); }
    const bw = Math.max(...lines.map(l => ctx.measureText(l).width)) + 10, bh = lines.length * 10 + 6, bx = Math.round(SX(b.x) - bw / 2), by = Math.round(SY(b.y) - b.off - bh - b.t * 4);
    ctx.fillStyle = 'rgba(10,16,34,.88)'; ctx.fillRect(bx, by, bw, bh); ctx.fillStyle = b.col; ctx.fillRect(bx, by + bh - 1, bw, 1); lines.forEach((l, i) => txt(l, SX(b.x), by + 4 + i * 10, 8, b.col, 'center', null)); ctx.globalAlpha = 1; });
  ctx.setTransform(Z, 0, 0, Z, -cx * Z, -cy * Z);
  // golden light toward the tee
  const gx = (1160 - cx) * Z; if (gx < W) { const gr = ctx.createLinearGradient(1150, 0, 1280, 0); gr.addColorStop(0, 'rgba(255,190,90,0)'); gr.addColorStop(1, 'rgba(255,200,100,.45)'); ctx.fillStyle = gr; ctx.fillRect(1150, 0, 130, LH); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // HUD
  { const pt = isPort(), ty = pt ? 44 : 0, tx = pt ? 6 + 128 - (W - 6) : 0, tyy = pt ? 66 : 0; ctx.translate(0, ty); // upright: below the top buttons, timer stacked under the sprint bar
  plate(6, 6, 176, 34); txt('THE BACK LOT', 12, 11, 8, '#ffd23f'); txt(B.name.toUpperCase() + ' LEADS', 12, 25, 8, '#fff');
  ctx.translate(tx, tyy); plate(W - 128, 6, 122, 34); txt(B.t.toFixed(1) + 's', W - 12, 11, 8, '#ffd23f', 'right'); txt(B.inLot ? 'SHORTCUT' : 'MARKED PATH', W - 12, 25, 8, '#c9d6ff', 'right'); ctx.translate(-tx, -tyy);
  plate(6, 44, 176, 18); ctx.fillStyle = '#0a1022'; ctx.fillRect(10, 49, 100, 8); ctx.fillStyle = B.winded ? '#ff6a5a' : '#4fd04a'; ctx.fillRect(10, 49, Math.round(100 * B.stam / 2.6), 8); txt(B.winded ? 'WINDED' : 'SPRINT', 116, 49, 8, '#fff'); ctx.setTransform(1, 0, 0, 1, 0, 0); }
  if (B.done) { ctx.fillStyle = `rgba(255,205,120,${clamp(B.fade, 0, 1)})`; ctx.fillRect(0, 0, W, H); if (B.fade > .4) txt('LAST LIGHT', W / 2, H / 2 - 8, 16, '#6a2a10', 'center', null); }
}
function finishBacklot() {
  const B = BL; B.on = false; document.body.classList.remove('walking'); $('#walk').hidden = true; hideDlg(); Snd.ambStop();
  G.backlotDone = true; G.lotTime = { t: B.t, route: B.inLot ? 'shortcut' : 'marked path', name: B.name };
  const others = G.players.filter(q => q.name !== B.name), who = others.length ? others[Math.floor(Math.random() * others.length)].name : B.name;
  G.pendingReact = { name: who, text: 'You gonna hit or what?', pose: 'calm', t: 0, life: 3 };
  G.holeIdx = 2; startHole(); banner('LAST LIGHT', B.name.toUpperCase() + ' MADE IT IN ' + B.t.toFixed(1) + 's', 2.4, '#ffd23f');
}
function openLot() {
  const humans = G.players.map((p, i) => [p, i]).filter(([p]) => p.human);
  $('#lotBody').innerHTML = `<div class="head"><h2>The Back Lot</h2><span class="muted">The walk from Saguaro Alley to Last Light</span></div>
    <div class="plate box"><p style="margin:0 0 6px">Somebody has to lead the crew across the lot. The marked path goes around. The shortcut cuts between the trucks and through the service alley. Nothing out here touches your score.</p>
    <p class="muted" style="margin:0">Move: arrows, WASD, the pad, or drag the screen. Sprint: Shift or the SPRINT button.</p>
    <h3 style="font-size:11px;color:var(--orange);margin-top:14px">${humans.length > 1 ? 'Who leads the crew?' : 'Leading the crew'}</h3>
    <div class="leaders">${humans.map(([p, i]) => `<button class="card" data-i="${i}"><span class="sp"><img src="${SPR[p.name].src}" alt="" width="64" height="96"></span><span class="nm">${esc(p.name)}</span><span class="tag hum">P${p.num}</span></button>`).join('')}</div></div>`;
  document.querySelectorAll('#lotBody .leaders .card').forEach(b => b.onclick = () => { Snd.play('ui'); startBacklot(+b.dataset.i); });
  show('lot'); if (G.auto) setTimeout(() => startBacklot(humans[0][1]), 20);
}
const walkHold = { u: false, d: false, l: false, r: false, sprint: false };

/* ---------- hit effects: PVFX pixel sheets (CC0, from Doopie Quest) + particle bursts (after Space Mission) ---------- */
let VFX = {};
async function loadVfx() {
  try { const j = await fetch('vfx/vfx.json').then(r => r.json());
    await Promise.all(Object.entries(j.fx).map(([k, f]) => new Promise(res => { const img = new Image(); img.onload = () => { VFX[k] = Object.assign({ img }, f); res(); }; img.onerror = res; img.src = 'vfx/' + f.file; })));
  } catch (e) { console.warn('effects pack missing', e); }
}
const FX = [], PARTS = []; for (let i = 0; i < 360; i++) PARTS.push({ on: false }); let partHead = 0;
function fx(key, x, y, z, o = {}) { if (!VFX[key]) return; FX.push(Object.assign({ key, x, y, z, t: 0, scale: 1, add: false, life: null }, o)); }
function emit(x, y, z, vx, vy, vz, life, size, color, grav = GRAV) { const p = PARTS[partHead]; partHead = (partHead + 1) % PARTS.length; Object.assign(p, { on: true, x, y, z, vx, vy, vz, life, max: life, size, color, grav }); }
function burst(x, y, z, n, colors, speed, up, size, life, grav) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = speed * (.35 + Math.random() * .65);
    emit(x, y, z + .05, Math.cos(a) * s, Math.sin(a) * s, up * (.5 + Math.random() * .7), life * (.6 + Math.random() * .6), size * (.6 + Math.random() * .8), colors[i % colors.length], grav); }
}
function updateFx(dt) {
  for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i], v = VFX[f.key]; f.t += dt; const fr = Math.floor(f.t * 1000 / v.ms); if (f.life != null ? f.t > f.life : (!v.loop && fr >= v.frames)) FX.splice(i, 1); }
  for (const p of PARTS) { if (!p.on) continue; p.life -= dt; if (p.life <= 0) { p.on = false; continue; } p.vz -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const g = gz(p.x, p.y); if (p.z < g) { p.z = g; p.vz *= -.25; p.vx *= .6; p.vy *= .6; } }
}
function drawFx() {
  for (const p of PARTS) { if (!p.on) continue; const q = proj(p.x, p.y, p.z); if (!q) continue; const s = clamp(p.size * q.s, 1, 4); ctx.globalAlpha = clamp(p.life / p.max * 1.6, 0, 1); ctx.fillStyle = p.color; ctx.fillRect(Math.round(q.x - s / 2), Math.round(q.y - s / 2), Math.ceil(s), Math.ceil(s)); }
  ctx.globalAlpha = 1;
  for (const f of FX) { const v = VFX[f.key], q = f.screen ? f.screen : proj(f.x, f.y, f.z); if (!q) continue;
    const fr = v.loop ? Math.floor(f.t * 1000 / v.ms) % v.frames : Math.min(v.frames - 1, Math.floor(f.t * 1000 / v.ms)), sx = (fr % 8) * v.w, sy = Math.floor(fr / 8) * v.h;
    const k = (f.screen ? 1 : clamp(q.s / 14, .3, 1.1)) * f.scale; if (f.add) ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(v.img, sx, sy, v.w, v.h, Math.round(q.x - v.px * k), Math.round(q.y - v.py * k), Math.round(v.w * k), Math.round(v.h * k)); ctx.globalCompositeOperation = 'source-over'; }
}
const DIRT = { [T.FAIR]: ['#6aa83a', '#8fd14e', '#6a4a2a'], [T.TEE]: ['#6aa83a', '#8fd14e', '#6a4a2a'], [T.ROUGH]: ['#3f7f2a', '#5a9a3a', '#5a3a1a'], [T.FRINGE]: ['#6aae38', '#9ad853'], [T.GREEN]: ['#9ad853'],
  [T.SAND]: ['#f6e6b8', '#e8d098', '#fff4d0'], [T.WASH]: ['#cdbf9f', '#9a8a72'], [T.HARD]: ['#c9a271', '#e0c090'], [T.PATH]: ['#ffffff', '#ffe680', '#d9d4c8'], [T.DESERT]: ['#d69c60', '#b5743f'], [T.LOT]: ['#8a8590', '#c8c4cc'] };

/* ---------- Sakuga VFX: drawn anime hits + manga lettering on the moments that matter ----------
   The effects live on Sakuga's own page canvas; these hooks just say where and how big. World points go through the same projection
   as everything else, so a hit far down the fairway is drawn small. Off with reduced motion. */
const SK = () => { const S = window.SakugaFX; return S && !settings.reduce && $('#game').classList.contains('on') ? S : null; };
let skTuned = false;
function skTune(S) { if (skTuned) return; skTuned = true; const P = S.P; P.fill = '#ffffff'; P.shade = '#ffd6a0'; P.line = '#2a1d36'; P.accent = '#ff4a3a'; P.ink = '#2a1d36'; P.sfx = ['#2a1d36', '#ffffff']; }
function skAt(x, y, z) { const q = proj(x, y, z); if (!q) return null; const r = $('#cv').getBoundingClientRect(), k = r.width / W;
  return { x: r.left + q.x * k, y: r.top + q.y * k, s: clamp(q.s * k / 70, .32, 1.25) }; }

/* English sound-effect lettering in the Sakuga style (Sakuga's own words are traced Japanese shapes): chunky slanted caps, a thick ink edge,
   a hard drop and optional screentone dots, landing a size too big on a spring and wobbling while it stays, then shrinking away. */
const SKW = new Map();
function skBake(text, dots, col, edge) { const key = text + dots + col; let c = SKW.get(key); if (c) return c;
  const fs = 120, f = `${fs}px "Lilita One", "Arial Black", Impact, sans-serif`, m = document.createElement('canvas').getContext('2d'); m.font = f;
  const w = Math.ceil(m.measureText(text).width) + 80, h = fs + 70; c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.font = f; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.setTransform(1, 0, -.18, 1, 30, 0); const tx = 30, ty = h / 2 + 4;
  x.fillStyle = edge; x.strokeStyle = edge; x.lineWidth = 26; x.strokeText(text, tx + 8, ty + 9); x.fillText(text, tx + 8, ty + 9);   // hard drop
  x.lineWidth = 22; x.strokeText(text, tx, ty);
  if (dots) { const t = document.createElement('canvas'); t.width = 14; t.height = 14; const y = t.getContext('2d'); y.fillStyle = '#fff'; y.fillRect(0, 0, 14, 14); y.fillStyle = col; y.beginPath(); y.arc(3.5, 3.5, 3, 0, 7); y.arc(10.5, 10.5, 3, 0, 7); y.fill(); x.fillStyle = x.createPattern(t, 'repeat'); }
  else x.fillStyle = col;
  x.fillText(text, tx, ty); x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.55)'; x.strokeText(text, tx - 2, ty - 3);
  SKW.set(key, c); return c; }
function skWord(S, text, x, y, { size = 64, rot = -.14, life = .95, dots = false, hollow = false, col } = {}) {
  const c = skBake(text, dots, col || (hollow ? '#ffffff' : '#ffd23f'), '#2a1d36'), k0 = size / 120, sp = new S.Spring(.2, 520, 17); sp.to = 1; let lt = 0;
  const h = S.persist((k, t) => { const g = S.g, sc = sp.step(t - lt) * (1 - Math.pow(Math.max(0, (k - .86) / .14), 3)) * k0; lt = t;
    g.translate(x + Math.sin(t * 31) * .8, y + Math.cos(t * 27) * .8); g.rotate(rot + Math.sin(t * 6) * .03); g.drawImage(c, -c.width / 2 * sc, -c.height / 2 * sc, c.width * sc, c.height * sc); });
  h.life = life; }
function skImpact(p, shot) { const S = SK(); if (!S) return; skTune(S); const a = skAt(p.x, p.y, gz(p.x, p.y) + .05); if (!a) return; const s = a.s, P = M.P || 0;
  if (shot.putt) { S.ticks(a.x, a.y - 8 * s, { n: 3, r: 12 * s, len: 8 * s, dir: -1.2 }); skWord(S, 'TIK!', a.x + 40 * s, a.y - 44 * s, { size: 40 * s, rot: .12, life: .7, hollow: true }); return; }
  const big = shot.tag === 'PURE' || P > .9 || !!shot.special, chip = G.shotKind === 'chip';
  S.burst(a.x, a.y, { r: (chip ? 26 : 34 + 34 * P) * s, spikes: big ? 15 : 11 });
  S.lines(a.x, a.y - 10 * s, { n: big ? 9 : 6, dir: -Math.PI / 2, len: (chip ? 34 : 60) * s, spread: 30 * s });
  if (p.lie === T.SAND) { S.puff(a.x, a.y, { n: 6, size: 16 * s, vy: -26 }); S.shards(a.x, a.y, { n: 9, size: 4 * s, speed: 170 }); }
  else if (!chip && big) S.puff(a.x + 6 * s, a.y + 4 * s, { n: 4, size: 10 * s, vx: 20, vy: -10 });
  if (shot.special) skWord(S, 'RUMBLE!', a.x + 70 * s, a.y - 110 * s, { size: 52 * s, rot: .1, life: 1.1, dots: true });
  skWord(S, big && !chip ? 'BOOM!' : 'SWISH!', a.x - 62 * s, a.y - 70 * s, { size: (big && !chip ? 72 : 46) * s, rot: -.16, life: big ? 1 : .8 }); }
function skLand(e, b) { const S = SK(); if (!S || b.skLanded || b.putt) return; const t = typeAt(b.x, b.y), sandy = e === 'sand' || t === T.SAND, dusty = [T.DESERT, T.HARD, T.WASH, T.LOT].includes(t);
  if (!(e === 'land' || e === 'sand' || e === 'path' || e === 'bank' || e === 'clack')) return; b.skLanded = true; skTune(S);
  const a = skAt(b.x, b.y, gz(b.x, b.y)); if (!a) return; const s = a.s;
  if (sandy) { S.puff(a.x, a.y, { n: 6, size: 15 * s, vy: -22 }); S.shards(a.x, a.y, { n: 8, size: 3.6 * s, speed: 150 }); skWord(S, 'POOF!', a.x + 34 * s, a.y - 40 * s, { size: 46 * s, rot: .14, dots: true }); }
  else if (e === 'path' || e === 'bank') { S.ticks(a.x, a.y - 4 * s, { n: 4, r: 12 * s, len: 9 * s }); skWord(S, 'CLACK!', a.x + 30 * s, a.y - 36 * s, { size: 42 * s, rot: .1, hollow: true }); }
  else if (dusty) { S.puff(a.x, a.y, { n: 5, size: 11 * s, vy: -16 }); skWord(S, 'SKID!', a.x + 30 * s, a.y - 34 * s, { size: 38 * s, rot: .1, life: .7, dots: true }); }
  else S.ring(a.x, a.y, { rx: 18 * s, ry: 5 * s, life: .4, w: 3 }); }
function skCup(good) { const S = SK(); if (!S) return; skTune(S); const pin = hole().pin, a = skAt(pin[0], pin[1], gz(pin[0], pin[1])); if (!a) return; const s = Math.max(.6, a.s);
  S.ticks(a.x, a.y - 10 * s, { n: 5, r: 14 * s, len: 10 * s, fan: .6 }); S.kira(a.x - 16 * s, a.y - 26 * s, { r: 10 * s }); S.kira(a.x + 18 * s, a.y - 18 * s, { r: 7 * s });
  if (good) { S.burst(a.x, a.y - 6 * s, { r: 50 * s, spikes: 15 }); skWord(S, 'SINK IT!', a.x, a.y - 70 * s, { size: 70 * s, rot: -.1 }); }
  else skWord(S, 'PLOP!', a.x + 30 * s, a.y - 50 * s, { size: 48 * s, rot: .1, hollow: true }); }
function skPenalty(x, y) { const S = SK(); if (!S) return; skTune(S); const a = skAt(x, y, gz(x, y)); if (!a) return; const s = a.s; S.puff(a.x, a.y, { n: 6, size: 13 * s, vy: -20 }); skWord(S, 'DROP!', a.x, a.y - 44 * s, { size: 46 * s, rot: -.1, dots: true }); }
function skArm(on) { const S = SK(), b = $('#bSpecial'); if (!S || !b || !on) return; skTune(S); const a = S.at(b); S.burst(a.x, a.y, { r: 40 }); S.kira(a.x + 24, a.y - 26, { r: 10 }); skWord(S, 'POWER UP!', a.x - 10, a.y - 70, { size: 44, rot: -.1, life: .9, dots: true }); }
const SQ = []; function skButtons() { const S = window.SakugaFX; if (!S || SQ.length) return; ['#swing', '#bSpecial', '#sprint'].forEach(q => { const el = $(q); if (el) SQ.push(S.squashy(el, { low: .8, wide: .5 })); }); }
function impactFx(p, shot) {
  try { skImpact(p, shot); } catch (e) { }
  const x = p.x, y = p.y, z = gz(x, y), lie = p.lie, c = DIRT[lie] || DIRT[T.FAIR], putt = shot.putt;
  if (putt) { burst(x, y, z, 4, ['#ffffff'], .6, .5, .05, .25); return; }
  fx(shot.tag === 'PURE' ? 'crit' : 'hit', x, y, z + .4, { add: true, scale: shot.tag === 'PURE' ? 1 : .8 });
  if (lie === T.SAND) { fx('pebble2', x, y, z, { scale: .9 }); burst(x, y, z, 26, c, 4, 5, .12, .9); }
  else if (lie !== T.GREEN) burst(x, y, z, lie === T.TEE ? 8 : 14, c, 2.5, 4, .1, .7);
  G.freeze = settings.reduce ? 0 : shot.tag === 'PURE' ? .13 : .05;
  if (shot.tag === 'PURE') { if (!settings.reduce) G.flash = .45; callout('NICE SHOT!', '#ffe680'); G.pureTrail = true; }
  else G.pureTrail = false;
  if (shot.tag === 'SHANK') { const s = SPR[p.name]; fx('dizzy', x - .6, y, z + 2.1 * s.h / 96, { life: 1.6 }); }
}
function landFx(e, b) {
  try { skLand(e, b); } catch (e2) { }
  const t = typeAt(b.x, b.y), z = gz(b.x, b.y), c = DIRT[t] || DIRT[T.DESERT];
  if (e === 'sand') { fx('pebble2', b.x, b.y, z, { scale: .8 }); burst(b.x, b.y, z, 24, c, 3, 5, .12, .9); }
  else if (e === 'path') { fx('spark', b.x, b.y, z + .2, { add: true, scale: .5 }); burst(b.x, b.y, z, 12, c, 4, 4, .08, .5); }
  else if (e === 'bank') { fx('spark2', b.x, b.y, z, { add: true, scale: .55 }); burst(b.x, b.y, z, 18, DIRT[T.PATH], 5, 5, .08, .6); }
  else if (e === 'land' || e === 'clack') { burst(b.x, b.y, z, t === T.GREEN ? 5 : 9, c, 1.6, 3, .08, .5); if (t === T.DESERT || t === T.HARD || t === T.WASH || t === T.LOT) fx('pebble', b.x, b.y, z, { scale: .5 }); }
  else if (e === 'backspin' || e === 'topspin') { fx('breeze', b.x, b.y, z + .3, { scale: .4, add: true }); }
  else if (e === 'cactus') fx('dizzy', b.x, b.y, z + 1.5, { life: 1.2 });
}
function cupFx(p, good) { try { skCup(good); } catch (e) { } const pin = hole().pin, z = gz(pin[0], pin[1]); fx('sparkle', pin[0], pin[1], z + .4, { add: true, life: 1.2 }); burst(pin[0], pin[1], z, 16, ['#ffe680', '#ffffff', '#ff8a3d'], 1.5, 6, .08, 1);
  if (good) { fx('levelup', pin[0], pin[1], z, { add: true, scale: .9 }); burst(pin[0], pin[1], z + .5, 40, ['#ff4a3a', '#ffd23f', '#4fd04a', '#3fa0ff', '#ff8ad8'], 3, 8, .1, 1.8, 6); } }
function drawSpinPrompt() {
  const p = curP(); if (!p || !p.human || G.auto || G.phase !== 'flight' || ball.mode !== 'air' || ball.putt) return;
  if (ball.spin) { txt(ball.spin < 0 ? 'BACKSPIN ON' : 'TOPSPIN ON', W / 2, PH - 22, 8, '#7dd8ff', 'center'); return; }
  const y = PH - 26, blink = Math.floor(performance.now() / 300) % 2; plate(W / 2 - 118, y - 6, 236, 20);
  ctx.fillStyle = blink ? '#7dd8ff' : '#ffe680'; ctx.beginPath(); ctx.moveTo(W / 2 - 108, y + 8); ctx.lineTo(W / 2 - 102, y); ctx.lineTo(W / 2 - 96, y + 8); ctx.fill(); txt('TOPSPIN', W / 2 - 92, y, 8, '#fff');
  ctx.fillStyle = blink ? '#ffe680' : '#7dd8ff'; ctx.beginPath(); ctx.moveTo(W / 2 + 4, y); ctx.lineTo(W / 2 + 10, y + 8); ctx.lineTo(W / 2 + 16, y); ctx.fill(); txt('BACKSPIN', W / 2 + 20, y, 8, '#fff');
}
/* ---------- signature specials: pixel effects ---------- */
const SP_FX = {
  'heavy-roller': (p, x, y, z) => { fx('pebble2', x, y, z, { scale: 1 }); burst(x, y, z, 30, ['#ffb04a', '#c06a2a', '#ffe0a0'], 5, 2.5, .14, .9); },
  'steady-line': (p, x, y, z) => { fx('breeze', x, y, z + .6, { scale: .8, add: true }); burst(x, y, z + .5, 16, ['#7dd8ff', '#ffffff'], 2, 1, .06, .8, 0); },
  'send-it': (p, x, y, z) => { fx('crit', x, y, z + .5, { add: true, scale: 1.3 }); burst(x, y, z + .4, 40, ['#ff5a2a', '#ffd23f', '#ffffff'], 7, 7, .12, .8); if (!settings.reduce) G.flash = .6; },
  'picture-perfect': (p, x, y, z) => { fx('sparkle', x, y, z + .6, { add: true, life: .9 }); burst(x, y, z + .5, 18, ['#ffe680', '#ffffff'], 2.5, 4, .07, .8); },
  'sand-wizard': (p, x, y, z) => { fx('splash2', x, y, z, { scale: 1.1 }); fx('sparkle', x, y, z + 1, { add: true, life: 1 }); burst(x, y, z, 40, ['#f6e6b8', '#ffffff', '#c9a8ff'], 4, 8, .1, 1.1); },
  'planned-that': (p, x, y, z) => { fx('sparkle', x, y, z + .5, { add: true, life: .8 }); burst(x, y, z, 18, ['#7dff6a', '#3f8f2a', '#ffffff'], 2.5, 4, .08, .8); },
  'tilt-meter': (p, x, y, z) => { fx('spark2', x, y, z + .5, { add: true, scale: .8 }); burst(x, y, z + .5, 20, ['#ff6a5a', '#ffd23f'], 4, 3, .08, .6); },
  'lucky-kick': (p, x, y, z) => { fx('foam', x, y, z + .6, { scale: .45 }); burst(x, y, z + .4, 14, ['#ffd23f', '#fff6c8'], 2.5, 4, .08, .7); },
  'dialed-in': (p, x, y, z) => { fx('spark', x, y, z + .5, { add: true, scale: .7 }); burst(x, y, z + .4, 14, ['#ff8a5a', '#ffffff'], 2, 2, .06, .6); },
  'clutch-mode': (p, x, y, z) => { fx('levelup', x, y, z, { add: true, scale: .6 }); burst(x, y, z + .2, 16, ['#c9a8ff', '#ffffff'], 1.5, 3, .06, .9); }
};
function auraToast(head, text, ms = 1900) { // pixel slam-in notice for specials
  const box = $('#pxToast'); if (!box || G.auto) return; box.querySelector('b').textContent = head; box.querySelector('span').textContent = text;
  box.classList.remove('show'); void box.offsetWidth; box.classList.add('show'); clearTimeout(box._tm); box._tm = setTimeout(() => box.classList.remove('show'), ms); }
function specialFx(p, shot) { const id = shot.special, z = gz(p.x, p.y); Snd.play('spFire'); auraToast(p.g.special.name.toUpperCase(), p.name + ': ' + p.g.special.desc); (SP_FX[id] || (() => {}))(p, p.x, p.y, z);
  G.spTrail = SPECIAL[id].col; G.spPlate = { name: p.g.special.name.toUpperCase(), col: SPECIAL[id].col, t: 0, life: 1.6 }; if (!settings.reduce) shake(1.5); }
function drawSpecialPlate() { // short cut-in strip, after the Aura Clash notification slam, drawn in pixels
  const c = G.spPlate; if (!c) return; const t = c.t, a = clamp((c.life - t) / .3, 0, 1), slide = settings.reduce ? 0 : Math.max(0, 1 - t / .14) * W;
  ctx.save(); ctx.globalAlpha = a; const y = 104, h = 26; ctx.fillStyle = 'rgba(20,8,22,.82)'; ctx.fillRect(0, y, W, h); ctx.fillStyle = c.col; ctx.fillRect(0, y, W, 2); ctx.fillRect(0, y + h - 2, W, 2);
  if (!settings.reduce) for (let i = 0; i < 9; i++) { const sx = ((i * 71 + t * 900) % (W + 60)) - 30; ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.35)' : c.col; ctx.fillRect(Math.round(sx), y + 5 + (i * 5) % 16, 18 + (i % 3) * 10, 1); }
  txt('★ ' + c.name + ' ★', W / 2 + slide, y + 9, 10, c.col, 'center'); ctx.restore();
}
function callout(text, col) { G.callout = { text, col, t: 0, life: 1.3 }; }
function drawCallout() {
  const c = G.callout; if (!c) return; const t = c.t, s = settings.reduce ? 1 : 1 - Math.exp(-7 * t) * Math.cos(15 * t), a = clamp((c.life - t) / .25, 0, 1);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 74); ctx.scale(s, s); if (!settings.reduce) ctx.rotate(-.06);
  ctx.font = '24px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 6; ctx.strokeStyle = '#2a0f20'; ctx.strokeText(c.text, 0, 0);
  ctx.fillStyle = '#ff5a2a'; ctx.fillText(c.text, 2, 3); ctx.fillStyle = c.col; ctx.fillText(c.text, 0, 0); ctx.restore();
}
function spinPower(p) { const c = p.club, k = shotKind(p), base = U * (k === 'chip' ? 2.6 : [1.6, 2.2, 3, 3.4][c] || 0); return base * (c === WG || k === 'chip' ? .7 + p.g.shortGame * .05 : 1); }
function applySpin(dir) { // dir: -1 backspin, +1 topspin; once per shot, while airborne
  const p = curP(); if (!p || G.phase !== 'flight' || ball.mode !== 'air' || ball.spin || ball.putt) return false;
  ball.spin = dir; ball.spinPow = spinPower(p); Snd.play('tick'); banner(dir < 0 ? 'BACKSPIN' : 'TOPSPIN', null, .8, '#7dd8ff'); fx('breeze', ball.x, ball.y, ball.z, { scale: .35, add: true }); return true;
}

/* ---------- RING SHOT: fly the ball through every ring and hole out; medals by strokes ---------- */
const MKEY = 'cpo-az:medals';
const MEDALS = ['gold', 'silver', 'bronze'];
const RING_ROUTES = [
  [{ club: 2, aim: [20.2, 118], fr: [.35, .74], r: [5, 4.5] }],
  [{ club: 0, aim: [0, 214], fr: [.5], r: [5] }, { club: -1, aim: 'pin', fr: [.6], r: [5], short: 6 }],
  [{ club: 0, aim: [37, 262], fr: [.45], r: [5] }, { club: -1, aim: [34, 400], fr: [.55], r: [5] }, { club: -1, aim: 'pin', fr: [.6], r: [5], short: 4 }]
];
function buildRings(hi, golfer) { // place rings on simulated reference shots for this golfer, so every ring is reachable
  const C = buildCourse(hi), h = HOLES[hi], p = newPlayer({ name: golfer, human: true, num: 1 }); [p.x, p.y] = h.tee; p.lie = T.TEE; const rings = [];
  for (const s of RING_ROUTES[hi]) {
    const aim = s.aim === 'pin' ? h.pin : sc2(s.aim), d = Math.hypot(aim[0] - p.x, aim[1] - p.y) - yd(s.short || 0); let club = s.club;
    if (club < 0) { club = WG; for (let c = WG; c >= 0; c--) { p.club = c; if (carryMax(p, c, 'full', false) >= d) { club = c; break; } } }
    p.club = club; p.low = false; const max = carryMax(p, club, 'full', false), P = clamp(d / max, .2, 1);
    const shot = resolveShot(p, 'full', P, 0, Math.atan2(aim[0] - p.x, aim[1] - p.y), true), b = newBall(p.x, p.y); b.trail = []; launchBall(b, shot, null, C);
    while (b.mode === 'air' && b.t < 20) stepBall(b, 1 / 120, C, null);
    const tr = b.trail; s.fr.forEach((f, i) => { const k = Math.floor(tr.length * f), a = tr[k], n = tr[Math.min(tr.length - 1, k + 2)]; rings.push({ x: a[0], y: a[1], z: a[2], r: yd(s.r[i]), yaw: Math.atan2(n[0] - a[0], n[1] - a[1]), passed: false, club, fr: f }); });
    runBall(b, C, 1 / 120); p.x = b.x; p.y = b.y; p.lie = typeAtC(C, b.x, b.y);
  }
  return rings;
}
function ringCross(prev, b) { // did the ball pass through any ring between two steps?
  for (const r of G.ring.rings) { if (r.passed) continue; const nx = Math.sin(r.yaw), ny = Math.cos(r.yaw), s0 = (prev[0] - r.x) * nx + (prev[1] - r.y) * ny, s1 = (b.x - r.x) * nx + (b.y - r.y) * ny;
    if (s0 <= 0 && s1 > 0) { const k = s0 / (s0 - s1), ix = lerp(prev[0], b.x, k), iy = lerp(prev[1], b.y, k), iz = lerp(prev[2], b.z, k);
      if (Math.hypot(ix - r.x, iy - r.y, iz - r.z) < r.r) { r.passed = true; Snd.play('cheer'); fx('sparkle', r.x, r.y, r.z, { add: true, life: .9 }); burst(r.x, r.y, r.z, 22, ['#ffe680', '#ffffff', '#7dff6a'], 3, 3, .1, .9, 2);
        const n = G.ring.rings.filter(q => q.passed).length; callout(n === G.ring.rings.length ? 'ALL RINGS!' : 'RING ' + n + '/' + G.ring.rings.length, '#ffe680'); } } }
}
function drawRings() {
  if (!G.ring) return;
  for (const r of G.ring.rings) { const rx = Math.cos(r.yaw), ry = -Math.sin(r.yaw), pts = [];
    for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.283, q = proj(r.x + rx * Math.cos(a) * r.r, r.y + ry * Math.cos(a) * r.r, r.z + Math.sin(a) * r.r); if (!q) { pts.length = 0; break; } pts.push(q); }
    if (pts.length < 2) continue; const c = r.passed ? '#5fe05a' : '#ffd23f', w = clamp(pts[0].s * .5, 1.5, 4);
    ctx.lineWidth = w + 2; ctx.strokeStyle = 'rgba(40,10,30,.6)'; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
    ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); pts.slice(2, 10).forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
    const g = projG(r.x, r.y); if (g) { ctx.fillStyle = 'rgba(40,10,30,.3)'; ctx.beginPath(); ctx.ellipse(g.x, g.y, Math.max(2, r.r * g.s * .9), Math.max(1, r.r * g.s * .25), 0, 0, 7); ctx.fill(); } }
}
function medals() { return store.get(MKEY, {}); }
let ringGolfer = null;
function openRings(result) {
  if (!ringGolfer) ringGolfer = ROSTER[0].name; const md = medals();
  $('#ringsBody').innerHTML = `<div class="advBanner big"><span>Golf Adventure</span></div><div class="head"><h2 class="sub">Ring shots · Coyote Wash</h2><button class="btn alt" id="ringsBack">Back</button></div>
    ${result ? `<div class="plate box" style="margin-bottom:14px"><div class="champ"><span class="medal ${result.medal || 'none'}" style="width:48px;height:48px"></span><div><div class="px">${result.medal ? result.medal.toUpperCase() + ' MEDAL' : result.allRings ? 'NO MEDAL' : 'MISSED A RING'}</div><div style="font-size:21px">${esc(HOLES[result.hi].name.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()))} in ${result.strokes} (par ${HOLES[result.hi].par}) · rings ${result.passed}/${result.total}${result.best ? ' · new best' : ''}</div></div></div></div>` : ''}
    <div class="plate box"><p style="margin:0 0 4px">Fly the ball through every ring, then hole out. Gold for a birdie or better, silver for par, bronze for a bogey. Miss a ring and there's no medal.</p>
    <p class="muted" style="margin:0">The rings sit on a real shot line for the golfer you pick, so every one is reachable. Spin still works in the air.</p>
    <div class="pick" role="group" aria-label="Golfer">${ROSTER.map(r => `<button data-n="${esc(r.name)}" aria-pressed="${r.name === ringGolfer}" title="${esc(r.name)}"><img src="${SPR[r.name].src}" alt="${esc(r.name)}"></button>`).join('')}</div>
    <div class="muted" style="margin:-8px 0 12px;font-size:19px">Golfer: ${esc(ringGolfer)}</div>
    ${HOLES.slice(0, CUPN).map((h, i) => { const m = md[i]; return `<div class="rh"><div><div class="t">Hole ${h.n} · ${esc(h.name)} · par ${h.par}</div><div style="font-size:19px">${RING_ROUTES[i].reduce((a, s) => a + s.fr.length, 0)} rings · best: ${m ? `<span class="medal ${m.medal}" style="width:16px;height:16px;border-width:2px"></span>${m.medal} (${m.strokes}, ${esc(m.golfer)})` : 'none yet'}</div></div><button class="btn" data-h="${i}">${result && result.hi === i ? 'Retry' : 'Play'}</button></div>`; }).join('')}</div>
    <div class="foot"><button class="btn alt" id="rBack">Title</button></div>`;
  document.querySelectorAll('#ringsBody .pick button').forEach(b => b.onclick = () => { ringGolfer = b.dataset.n; Snd.play('tick'); openRings(result); });
  document.querySelectorAll('#ringsBody [data-h]').forEach(b => b.onclick = () => { Snd.play('ui'); startRingShot(+b.dataset.h); });
  $('#rBack').onclick = () => { Snd.play('ui'); show('title'); };
  show('rings'); { const rb = $('#ringsBack'); if (rb) rb.onclick = () => { Snd.play('back'); show('modes'); }; }
}
function startRingShot(hi) {
  G.practice = null; G.po = null; G.calib = false; G.mode = 'rings'; G.players = [newPlayer({ name: ringGolfer, human: true, num: 1 })]; G.order = [0]; G.winds = HOLES.map(() => ({ mph: 0, dir: 0 }));
  G.winds[hi] = { mph: Math.round(1 + Math.random() * 3), dir: Math.random() * 6.283 };
  G.ring = { hi, rings: buildRings(hi, ringGolfer) }; G.holeIdx = hi; $('#bReset').hidden = false; startHole();
}
function ringComplete() {
  const p = G.players[0], hi = G.ring.hi, par = HOLES[hi].par, passed = G.ring.rings.filter(r => r.passed).length, all = passed === G.ring.rings.length, d = p.strokes - par;
  const medal = all ? (d <= -1 ? 'gold' : d === 0 ? 'silver' : d === 1 ? 'bronze' : null) : null, md = medals(), old = md[hi];
  const better = medal && (!old || MEDALS.indexOf(medal) < MEDALS.indexOf(old.medal) || (medal === old.medal && p.strokes < old.strokes));
  if (better) { md[hi] = { medal, strokes: p.strokes, golfer: p.name }; store.set(MKEY, md); }
  if (medal) Snd.play(medal === 'gold' ? 'winner' : 'cheer'); else Snd.play('bad');
  G.mode = null; G.ring = null; $('#bReset').hidden = true; openRings({ hi, medal, strokes: p.strokes, passed, total: RING_ROUTES[hi].reduce((a, s) => a + s.fr.length, 0), allRings: all, best: better });
}

/* ---------- main loop ---------- */
let last = performance.now(), settleT = 0, paused = false;
function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; try { pollPad(dt); } catch (e) { }
  try { powSync(dt); tbarSync(); itemTick(dt); itemHud(); } catch (e) { } SQ.forEach(q => q.step(dt));
  Snd.meter((G.phase === 'power' || G.phase === 'return') && !paused && $('#game').classList.contains('on') ? clamp(M.u, 0, 1) : -1);
  const on = $('#game').classList.contains('on') && COURSE;
  if (on && !paused) { const n = G.speed > 1 ? G.speed : 1; for (let i = 0; i < n; i++) { if (BL.on) { updateBacklot(dt); if (G.banner) { G.banner.t += dt; if (G.banner.t > G.banner.life) G.banner = null; } } else update(dt); } }
  if (on && BL.on) { drawBacklot(); ppGrade(); if (G.banner) drawHUDBannerOnly(); } else if (on) draw(); else if ($('#title').classList.contains('on')) drawTitle(now / 1000);
  requestAnimationFrame(tick);
}
function update(dt) {
  const p = curP(), fast = (G.ff && p && !p.human) ? 4 : 1, sdt = dt * fast;
  try { liveTick(dt); } catch (e) { }
  if (G.banner) { G.banner.t += sdt; if (G.banner.t > G.banner.life) G.banner = null; }
  if (G.react) { G.react.t += sdt; if (G.react.t > G.react.life) G.react = null; } G.shake = Math.max(0, (G.shake || 0) - dt * 8);
  G.flash = Math.max(0, (G.flash || 0) - dt * 2.5); if (G.callout) { G.callout.t += dt; if (G.callout.t > G.callout.life) G.callout = null; } if (G.spPlate) { G.spPlate.t += dt; if (G.spPlate.t > G.spPlate.life) G.spPlate = null; } updateFx(dt);
  if (G.freeze > 0) { G.freeze -= dt; return; }
  if (G.mode === 'dash' && typeof dashUpdate === 'function' && dashUpdate(dt)) return;
  if (G.phase === 'flyover') { updateFlyover(dt); return; }
  if (p && p.human && !G.auto && G.phase === 'aim') {
    const putt = p.club === PT, rate = (putt ? .22 : .5) * dt; let moved = false;
    const kL = keys.ArrowLeft || keys.a || keys.A || hold.l || hold.padL, kR = keys.ArrowRight || keys.d || keys.D || hold.r || hold.padR, kU = keys.ArrowUp || keys.w || keys.W || keys.padUp, kD = keys.ArrowDown || keys.s || keys.S || keys.padDn;
    if (kL) { G.aim -= rate; moved = true; } if (kR) { G.aim += rate; moved = true; }
    if (kU || kD) { const m = carryMax(p), st = (putt ? yd(2.5) : clamp(m * .35, yd(8), yd(60))) * dt; G.tgt = clamp(G.tgt + (kU ? st : -st), putt ? yd(.5) : yd(3), m); moved = true; frameFor(p); }
    if (moved) aimCamTarget();
  }
  updateMeter(sdt); updateCPU(sdt);
  if (G.phase === 'swing' && M.launched) G.phase = 'flight';
  if (G.phase === 'flight' || G.phase === 'result') M.animT = (M.animT || 0) + dt * 1000;
  if (G.phase === 'flight') {
    if (G.ring) G.prevPos = [ball.x, ball.y, ball.z];
    G.flightT += sdt; if (G.cpuSpin && G.flightT > G.cpuSpin.at) { applySpin(G.cpuSpin.dir); G.cpuSpin = null; }
    if (G.spTrail && ball.mode !== 'rest' && ball.mode !== 'cup' && Math.random() < .8) emit(ball.x, ball.y, ball.z, (Math.random() - .5) * .6, (Math.random() - .5) * .6, Math.random() * .8, .6, .12, Math.random() < .6 ? G.spTrail : '#ffffff', 0);
    if (G.pureTrail && ball.mode === 'air' && Math.random() < .7) emit(ball.x, ball.y, ball.z, (Math.random() - .5) * .8, (Math.random() - .5) * .8, (Math.random() - .5) * .8, .5, .1, Math.random() < .5 ? '#ffe680' : '#ffffff', 0);
    let acc = sdt; while (acc > 1e-6) { const h = Math.min(acc, 1 / 120), pv = [ball.x, ball.y, ball.z]; stepBall(ball, h, COURSE, ballEvent); if (G.ring && ball.mode === 'air') ringCross(pv, ball); acc -= h; if (ball.mode === 'rest' || ball.mode === 'cup' || ball.t > 40) break; }
    if (ball.t > 40) ball.mode = 'rest';
    if (G.follow && G.flightT > .35) { const F = norm(Math.sin(G.shotYaw), Math.cos(G.shotYaw)); const gb = gz(ball.x, ball.y); Object.assign(camT, { x: ball.x - F[0] * 22, y: ball.y - F[1] * 22, z: gb + 7.3 + Math.max(0, ball.z - gb) * .55, yaw: G.shotYaw, pitch: 16 * DEG, f: FOCAL }); }
    if (ball.mode === 'rest' || ball.mode === 'cup') { settleT += sdt; if (settleT > .45) { settleT = 0; G.phase = 'result'; G.resT = 0; settle(); lookAtResult(); } }
  } else if (G.phase === 'result') { G.resT += sdt; const need = Math.max(G.banner ? Math.min(G.banner.life - G.banner.t, 2.2) + .3 : .6, G.react ? G.react.life - G.react.t : 0); if (G.resT > need) { G.banner = null; G.phase = 'pre'; nextTurn(); } }
  const k = 1 - Math.exp(-dt * fast * (G.phase === 'aim' ? 14 : G.phase === 'flight' ? 3 : 4));
  cam.x = lerp(cam.x, camT.x, k); cam.y = lerp(cam.y, camT.y, k); cam.z = lerp(cam.z, camT.z, k); cam.pitch = lerp(cam.pitch, camT.pitch, k); cam.f = lerp(cam.f || FOCAL, camT.f || FOCAL, k); cam.yaw += angDiff(camT.yaw - cam.yaw) * k;
}
function lookAtResult() { // show where it ended (or the relief marker)
  const p = curP(), tx = G.relief ? G.relief.x : p.x, ty = G.relief ? G.relief.y : p.y, yaw = G.shotYaw || G.aim, F = [Math.sin(yaw), Math.cos(yaw)], fr = solveFrame(28, 'chip', tx, ty, yaw);
  Object.assign(camT, { x: tx - F[0] * fr.back, y: ty - F[1] * fr.back, z: fr.hc + gz(tx, ty), yaw, pitch: fr.pitch, f: fr.f });
}
function draw() {
  if (G.phase === 'flyover' && G.dioT >= 0) { try { drawDioIntro(); return; } catch (e) { console.warn(e); G.dioT = -1; } }
  basis(); const sk = !settings.reduce && G.shake > 0 ? G.shake : 0; ctx.setTransform(1, 0, 0, 1, Math.round((Math.random() - .5) * sk * 2), Math.round((Math.random() - .5) * sk * 2)); drawWorld(); const p = curP();
  if (p && G.phase !== 'flyover' && G.phase !== 'pre') {
    if (['flight', 'result', 'swing'].includes(G.phase) && ball.trail && ball.trail.length) drawTrail(ball.trail);
    if (p.human || G.phase !== 'aim' || true) drawAimGuide(p);
    if (['aim', 'power', 'return', 'swing', 'flight', 'handoff'].includes(G.phase)) drawGolfer();
    if (G.phase === 'flight' || (G.phase === 'result' && ball.mode !== 'cup')) drawBall(ball); else if (!p.holed && G.phase !== 'result') drawBall(p);
  }
  drawRings(); if (G.calib) drawCalibration(); drawFx(); if (G.flash > 0) { ctx.fillStyle = `rgba(255,250,230,${G.flash})`; ctx.fillRect(0, 0, W, H); }
  if (G.range && p && p.name === 'Pablo' && G.phase === 'aim') drawRangefinder(p);
  try { drawItemFx(); } catch (e) { }
  try { liveGrade(); if (liveOn() && LIVE.V.night > .35 && p && G.phase !== 'flyover' && G.phase !== 'pre') { if (G.phase === 'flight' || (G.phase === 'result' && ball.mode !== 'cup')) drawBall(ball); else if (!p.holed && G.phase !== 'result') drawBall(p); } } catch (e) { console.warn(e); }
  ppGrade();
  ctx.setTransform(1, 0, 0, 1, 0, OY); drawHUD(); drawReact(); drawSpecialPlate(); drawCallout(); drawSpinPrompt(); updateHud();
  if (G.mode === 'dash') try { dashSpeedLines(); dashHud(); } catch (e) { console.warn(e); }
  { const now = performance.now(), dt = Math.min(.05, ((now - (RV.last || now)) / 1000) * (G.ff ? 1 : 1)); RV.last = now; try { drawReveals(dt); } catch (e) { console.warn(e); } }
}

/* ---------- title scene ---------- */
const tcan = $('#titleCanvas'), tctx = tcan.getContext('2d');
let titleCache = null;
const ccan = $('#titleCrew'), cctx = ccan.getContext('2d');
function drawTitle(t) {
  if (document.body.classList.contains('posterOn')) return; // the poster is the start page; the drawn title scene stays as the fallback
  const vw = innerWidth, vh = innerHeight, Ht = vh > vw ? 420 : 288, Wt = Math.round(clamp(Ht * vw / vh, 180, 720));
  if (tcan.width !== Wt || tcan.height !== Ht) { tcan.width = Wt; tcan.height = Ht; titleCache = null; }
  const x = tctx; x.imageSmoothingEnabled = false; if (!titleCache) titleCache = buildTitleBg(Wt, Ht);
  x.drawImage(titleCache.sky, 0, 0);
  for (let i = 0; i < 6; i++) { const cx = ((hash2(i, 1) * Wt * 1.5 + t * (3 + i)) % (Wt + 120)) - 60, cy = 18 + hash2(i, 2) * Ht * .22;
    x.fillStyle = '#c77aa0'; x.fillRect(Math.round(cx), Math.round(cy + 5), 40, 5); x.fillStyle = '#ffd6b0'; x.fillRect(Math.round(cx + 4), Math.round(cy), 30, 6); x.fillRect(Math.round(cx + 12), Math.round(cy - 3), 14, 4); }
  x.drawImage(titleCache.land, 0, 0);
  /* The crew is drawn on its own layer at the screen's real resolution, straight from the full 128x192 art at a whole number of
     device pixels per art pixel, so every golfer stays crisp instead of being shrunk to the small sheet and then stretched back up. */
  const dpr = Math.min(3, devicePixelRatio || 1), cw = Math.round(vw * dpr), ch = Math.round(vh * dpr), c = cctx;
  if (ccan.width !== cw || ccan.height !== ch) { ccan.width = cw; ccan.height = ch; }
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cw, ch); c.imageSmoothingEnabled = false;
  const kx = cw / Wt, ky = ch / Ht;
  for (const m of titleCache.crew) { const s = SPR[m.name]; if (!s) continue; const art = s.full || s.img, sil = s.full ? s.fullSil : s.sil, r = art.width / s.w;
    const q0 = ky / r, q = Math.abs(q0 - Math.round(q0)) < .2 ? Math.round(q0) : q0, bob = Math.round(Math.max(0, Math.sin(t * 2.2 + m.ph))) * q * 2, X = Math.round(m.x * kx), Y = Math.round(m.y * ky);
    const ax = s.ax * r * q, ay = s.ay * r * q, h = art.height * q;
    c.save(); c.globalAlpha = .38; c.setTransform(q, 0, -1.9 * q, .22 * q, X - ax + 1.9 * h, Y - .22 * h); c.drawImage(sil, 0, 0); c.restore();
    c.drawImage(art, Math.round(X - ax), Math.round(Y - ay - bob), art.width * q, h); }
  c.drawImage(titleCache.front, 0, 0, cw, ch);
}
function buildTitleBg(Wt, Ht) {
  const port = Ht > Wt, hz = Math.round(Ht * .5), [sky, s] = cv(Wt, Ht), [land, l] = cv(Wt, Ht), [front, f] = cv(Wt, Ht);
  const g = s.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#3e3486'); g.addColorStop(.5, '#a3589a'); g.addColorStop(.85, '#f59468'); g.addColorStop(1, '#ffcf80'); s.fillStyle = g; s.fillRect(0, 0, Wt, hz + 2);
  const sx = Math.round(Wt * .14), sy = hz - 26; for (let r = 46; r > 12; r -= 8) { s.fillStyle = 'rgba(255,226,150,.08)'; s.beginPath(); s.arc(sx, sy, r, 0, 7); s.fill(); }
  s.fillStyle = '#fff3c4'; s.fillRect(sx - 9, sy - 7, 18, 14); s.fillRect(sx - 7, sy - 9, 14, 18);
  const ridge = (base, amp, sc, col, rim, off) => { for (let px = 0; px < Wt; px++) { const n = vnoise(px / sc + off, 0) * .65 + vnoise(px / (sc / 3) + off, 9) * .35, n2 = vnoise((px - 1) / sc + off, 0) * .65 + vnoise((px - 1) / (sc / 3) + off, 9) * .35, top = Math.round(hz - base - n * amp);
    s.fillStyle = col; s.fillRect(px, top, 1, hz - top + 1); if (n < n2) { s.fillStyle = rim; s.fillRect(px, top, 1, 2); } } };
  ridge(8, 54, 90, '#8a5a9e', '#f0a8a0', 5); ridge(0, 26, 46, '#5f3a72', '#d0848c', 21);
  const dg = l.createLinearGradient(0, hz, 0, Ht); dg.addColorStop(0, '#d8915a'); dg.addColorStop(1, '#b0603a'); l.fillStyle = dg; l.fillRect(0, hz, Wt, Ht - hz);
  for (let j = hz; j < Ht; j++) for (let i = 0; i < Wt; i++) { const h = hash2(i, j); if (h < .05) { l.fillStyle = h < .015 ? '#8e5a36' : '#e7a670'; l.fillRect(i, j, 1, 1); } }
  const fx = Math.round(Wt * .62); l.fillStyle = '#5f9a34'; l.fillRect(fx - 26, hz + 3, 52, 4); l.fillStyle = '#8fd14e'; l.fillRect(fx - 12, hz + 2, 24, 3); l.fillStyle = '#fff'; l.fillRect(fx, hz - 6, 1, 8); l.fillStyle = '#ff4a2a'; l.fillRect(fx + 1, hz - 6, 4, 3);
  for (let k = 0; k < Wt * .2; k++) { const x0 = Math.floor(hash2(k, 11) * Wt), y0 = hz + 4 + Math.floor(hash2(k, 12) ** 1.6 * (Ht - hz - 4)), r = 1 + Math.floor((y0 - hz) / 40);
    l.fillStyle = 'rgba(70,20,40,.3)'; l.fillRect(x0 + 1, y0 + r, r * 4, Math.max(1, r)); l.fillStyle = '#7d8a34'; l.fillRect(x0, y0, r * 2 + 1, r + 1); l.fillStyle = '#a3ad48'; l.fillRect(x0, y0, r, 1); }
  for (let j = hz + 3; j < Ht; j++) { const k = (j - hz) / (Ht - hz), cx = Wt * (.6 + .3 * k) + Math.sin(k * 7) * 16 * k, w = 2 + k * 26;
    l.fillStyle = '#d9d4c8'; l.fillRect(Math.round(cx - w / 2), j, Math.round(w), 1); l.fillStyle = '#efe9da'; l.fillRect(Math.round(cx - w / 2), j, Math.max(1, Math.round(w * .12)), 1); l.fillStyle = '#7c766c'; l.fillRect(Math.round(cx + w / 2) - 1, j, 1, 1); }
  const ty0 = Math.round(Ht * .6), ty1 = Math.round(Ht * .93), tw0 = Math.min(Wt * .62, 360), tw1 = Math.min(Wt * .96, 520), tc = Wt * .46;
  l.fillStyle = '#3c6e22'; l.beginPath(); l.moveTo(tc - tw0 / 2 - 3, ty0 - 2); l.lineTo(tc + tw0 / 2 + 3, ty0 - 2); l.lineTo(tc + tw1 / 2 + 3, ty1 + 3); l.lineTo(tc - tw1 / 2 - 3, ty1 + 3); l.fill();
  for (let j = ty0; j <= ty1; j++) { const k = (j - ty0) / (ty1 - ty0), w = lerp(tw0, tw1, k); l.fillStyle = Math.floor(k * 9) % 2 ? '#86c442' : '#74b236'; l.fillRect(Math.round(tc - w / 2), j, Math.round(w), 1); }
  l.fillStyle = '#9a6a3a'; l.fillRect(Math.round(tc - tw1 / 2 - 3), ty1 + 3, Math.round(tw1 + 6), 4);
  [[tc - tw0 * .35, ty0 + 4], [tc + tw0 * .35, ty0 + 4]].forEach(([mx, my]) => { l.fillStyle = 'rgba(70,20,40,.35)'; l.fillRect(Math.round(mx), Math.round(my) + 3, 12, 2); l.fillStyle = '#d23a2a'; l.fillRect(Math.round(mx) - 3, Math.round(my), 7, 4); l.fillStyle = '#ff8a5a'; l.fillRect(Math.round(mx) - 3, Math.round(my), 7, 1); });
  const sag = (c2, x0, y0, sc, v) => { const img = ART.sag[v], w = img.width * sc, h = img.height * sc; c2.save(); c2.globalAlpha = .32; c2.setTransform(sc, 0, -1.9 * sc, .22 * sc, x0 - w / 2 + 1.9 * h, y0 - .22 * h); c2.drawImage(img, 0, 0); c2.restore(); c2.drawImage(img, Math.round(x0 - w / 2), Math.round(y0 - h), w, h); };
  [[.05, .56, 1, 0], [.3, .53, 1, 2], [.82, .55, 1, 1], [.95, .58, 1, 0], [.7, .52, 1, 2]].forEach(([a, b, sc, v]) => { if (a * Wt > 10) sag(l, a * Wt, b * Ht, sc, v); });
  const cx0 = Math.min(Wt - 40, tc + tw0 / 2 + 22); [[cx0, ty0 + 2, 0], [cx0 + 18, ty0 + 12, 1]].forEach(([x0, y0, v]) => { if (x0 < Wt - 10) { l.fillStyle = 'rgba(70,20,40,.35)'; l.fillRect(Math.round(x0), Math.round(y0) - 2, 40, 4); l.drawImage(ART.cart[v], Math.round(x0 - 15), Math.round(y0 - 22)); } });
  sag(f, Wt * .04, Ht * 1.02, 2, 1); sag(f, Wt * .97, Ht * .98, 2, 2);
  const names = ROSTER.map(r => r.name), avg = 52; let rows = 1; while (Math.ceil(10 / rows) * avg * .78 > tw0 * 1.05 && rows < 4) rows++;
  const per = Math.ceil(10 / rows), crew = [];
  for (let r = 0; r < rows; r++) { const row = names.slice(r * per, r * per + per), y = Math.round(lerp(ty0 + 30, ty1 - 6, rows === 1 ? .6 : r / (rows - 1))), w = lerp(tw0, tw1, (y - ty0) / (ty1 - ty0)) * .86;
    row.forEach((n, i) => crew.push({ name: n, x: Math.round(tc - w / 2 + (i + .5) * w / row.length + (r % 2 ? 8 : 0)), y, ph: i + r * 2 })); }
  return { sky, land, front, crew, artK: .55 };
}

/* ---------- screens ---------- */
/* Screen change: a Bayer-dither dissolve sweeping corner to corner (original canvas code; idea from cashew-olddew/Universal-Transition-Shader) */
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function wipe(col = '#17121f', dur = 320) { if (settings.reduce || RM) return; let c = $('#wipe'); if (!c) { c = document.createElement('canvas'); c.id = 'wipe'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c); }
  const cs = 6, w = Math.ceil(innerWidth / cs), h = Math.ceil(innerHeight / cs); c.width = w; c.height = h; const x = c.getContext('2d'); c.style.display = 'block'; const t0 = performance.now(); cancelAnimationFrame(c._raf);
  const step = now => { const t = Math.min(1, (now - t0) / dur), q = Math.floor(t * 10) / 10; x.clearRect(0, 0, w, h); x.fillStyle = col;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const th = BAYER4[(i & 3) + (j & 3) * 4] / 16 * .45 + ((w - i) / w + j / h) / 2 * .55; if (th > q) x.fillRect(i, j, 1, 1); }
    if (t < 1) c._raf = requestAnimationFrame(step); else c.style.display = 'none'; }; c._raf = requestAnimationFrame(step); }
function show(id) { const prev = document.querySelector('.screen.on'); if (prev && prev.id !== id) { wipe(); if (id !== 'game') Snd.play('swoosh'); } setTimeout(liveAudio, 0); if (prev && prev.id !== id && id !== 'game') Snd.play('swoosh');
  Snd.setSong(id === 'game' ? 'course' : 'title'); Snd.setEnv(id === 'game' ? 'course' : id === 'title' ? 'title' : null); document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); document.querySelectorAll('.ov').forEach(o => o.classList.remove('on')); paused = false; if (id === 'game') layout(); }
let setupH = 1, setupC = 3; // default field: you + 3 CPU golfers
function openSetup() { show('setup'); renderSetup(); syncAura(); }
function renderSetup() {
  setupC = Math.min(setupC, 10 - setupH); $('#hVal').textContent = setupH; $('#cVal').textContent = setupC;
  $('#hMinus').disabled = setupH <= 1; $('#hPlus').disabled = setupH >= 10; $('#cMinus').disabled = setupC <= 0; $('#cPlus').disabled = setupH + setupC >= 10;
  $('#fieldNote').textContent = `Field: ${setupH + setupC} of 10 golfers. Each golfer can be picked once. The first tee goes in this order.`;
  $('#holeList').innerHTML = HOLES.slice(0, CUPN).map(h => `<li><span>Hole ${h.n} · ${esc(h.name[0] + h.name.slice(1).toLowerCase())} · Par ${h.par} · ${Math.round(toYd(Math.hypot(h.pin[0] - h.tee[0], h.pin[1] - h.tee[1])))} yd</span><span class="tag ok">READY</span></li>`).join('');
}
let picks = [], slotIdx = 0, focusName = null;
function slots() { const a = []; for (let i = 0; i < setupH; i++) a.push({ human: true, num: i + 1 }); for (let i = 0; i < setupC; i++) a.push({ human: false, num: i + 1 }); return a; }
function openSelect() { picks = []; slotIdx = 0; focusName = null; show('select'); renderSelect(); }
function renderSelect() {
  const sl = slots(), s = sl[slotIdx], taken = new Set(picks.map(p => p.name));
  if (!focusName || taken.has(focusName)) focusName = ROSTER.find(r => !taken.has(r.name)).name;
  $('#selHead').textContent = s.human ? `Player ${s.num} · pick your golfer` : `CPU ${s.num} · pick or randomize`;
  $('#selTag').className = 'tag ' + (s.human ? 'hum' : 'cpu'); $('#selTag').textContent = s.human ? 'HUMAN P' + s.num : 'CPU ' + s.num;
  $('#lineup').innerHTML = sl.map((q, i) => `<span>${q.human ? 'P' + q.num : 'CPU' + q.num}: ${picks[i] ? esc(picks[i].name) : i === slotIdx ? '…' : '—'}</span>`).join('');
  $('#cards').innerHTML = ROSTER.map(r => { const t = taken.has(r.name), sp = SPR[r.name], owner = picks.find(p => p.name === r.name);
    return `<button class="card${r.name === focusName ? ' sel' : ''}${t ? ' taken' : ''}" role="option" aria-selected="${r.name === focusName}" data-n="${esc(r.name)}" ${t ? 'aria-disabled="true"' : ''}>${owner ? `<span class="tag ${owner.human ? 'hum' : 'cpu'} who">${owner.human ? 'P' + owner.num : 'CPU'}</span>` : ''}<span class="sp"><img src="${sp.src}" alt="" width="64" height="96"></span><span class="nm">${esc(r.name)}</span><span class="spn" style="color:${SPECIAL[r.special.id].col}">★ ${esc(r.special.name)}</span></button>`; }).join('');
  const g = ROSTER.find(r => r.name === focusName), sp = SPR[g.name];
  $('#detail').innerHTML = `<div class="big"><canvas id="selAnim" width="150" height="200" role="img" aria-label="${esc(g.name)}"></canvas></div><div><h3>${esc(g.name)}</h3>${STATS.map(k => `<div class="stat"><span>${esc(k.label)}</span><span class="bar">${Array.from({ length: 10 }, (_, i) => `<i class="${i < g[k.key] ? 'f' + (g[k.key] >= 9 ? ' hi' : '') : ''}"></i>`).join('')}</span><span>${g[k.key]}</span></div>`).join('')}</div><div class="spc" style="--spc:${SPECIAL[g.special.id].col}"><b>★ SPECIAL · ${esc(g.special.name)}</b><span>${esc(g.special.desc)}</span><small>One charge per Desert Cup</small></div><div class="style">${esc(g.style)}</div>`;
  { const D = typeof dashSelect !== 'undefined' && dashSelect, Pr = typeof pracSelect !== 'undefined' && pracSelect, h4 = HOLES[3], cup = HOLES.slice(0, CUPN);
    const info = D ? `<b>CART DASH · ${esc(h4.name)}</b><br>Par ${h4.par} · ${Math.round(toYd(Math.hypot(h4.pin[0] - h4.tee[0], h4.pin[1] - h4.tee[1])))} yd. Winding cart path left, sandy wash right, parking-lot detour with an item box.` : Pr ? `<b>PRACTICE · THE WASH</b><br>Par 3 over the wash. Unlimited swings.` : `<b>THE ARIZONA DESERT CUP</b><br>${cup.map(h => `H${h.n} ${esc(h.name[0] + h.name.slice(1).toLowerCase())} · par ${h.par}`).join('<br>')}`;
    const d = $('#detail'); d.insertAdjacentHTML('beforeend', `<div class="course">${info}</div>`); }
  selAnimStart(g.name);
  $('#selRandom').style.display = s.human ? 'none' : ''; $('#selLock').textContent = slotIdx === sl.length - 1 ? 'Lock in & tee off' : 'Lock in';
}
const FS_IMG = {}; let selAnimName = null, selAnimT0 = 0, selAnimRaf = 0;
function selAnimStart(name) { // idle front sprite, then the golfer's front swing every few seconds
  if (selAnimName !== name || !SELFX.landed) { selAnimT0 = performance.now(); SELFX.landed = false; Snd.play('hapDrop'); } SELFX.won = false; selAnimName = name; const fg = FRONT_SWING && FRONT_SWING.golfers.find(g => g.name === name);
  if (fg && !FS_IMG[name]) { const im = new Image(); im.onload = () => { FS_IMG[name] = im; }; im.src = 'sprites/' + fg.sheet; }
  if (!selAnimRaf) { const loop = () => { selAnimRaf = 0; const c = document.getElementById('selAnim'); if (!c || !$('#select').classList.contains('on')) return; drawSelAnim(c); selAnimRaf = requestAnimationFrame(loop); }; selAnimRaf = requestAnimationFrame(loop); }
}
let selWin = null; const SELFX = { parts: [], last: 0 };
function drawSelAnim(c) { // the golfer sits in a reveal card: lands when focused, idles, plays its win cycle on Lock in
  const x0 = c.getContext('2d'), now = performance.now(), dt = Math.min(.05, (now - (SELFX.last || now)) / 1000); SELFX.last = now; x0.clearRect(0, 0, c.width, c.height);
  const g = ROSTER.find(r => r.name === selAnimName), land = (now - selAnimT0) / 1000, win = selWin && selWin.name === selAnimName ? (now - selWin.t0) / 1000 : null, w = c.width - 22, h = c.height - 14;
  if (land >= .32 && !SELFX.landed) { SELFX.landed = true; Object.assign(SELFX, { cx: c.width / 2, cy: c.height / 2, w, h }); rvBurst(SELFX, c.width / 2, c.height / 2, w, h, 'land'); Snd.play('hapLand'); }
  if (win != null && !SELFX.won) { SELFX.won = true; rvBurst(SELFX, c.width / 2, c.height / 2, w, h, 'win'); }
  drawRevealCard(x0, c.width / 2, c.height / 2, w, h, { name: selAnimName, label: g && g.special && g.special.name ? g.special.name.toUpperCase() : String(selAnimName || '').toUpperCase(), col: g && g.special && SPECIAL[g.special.id] ? SPECIAL[g.special.id].col : '#ffd23f', t: land, land: settings.reduce ? null : land, win,
    body: (bx, iL, iT, iW, iH) => { bx.save(); bx.translate(iL + iW / 2 - 75, iT + iH - 186); drawSelSprite(bx); bx.restore(); } });
  rvParts(x0, SELFX, dt);
}
function drawSelSprite(x) {
  const name = selAnimName, s = SPR[name], fg = FRONT_SWING && FRONT_SWING.golfers.find(g => g.name === name), im = FS_IMG[name]; x.imageSmoothingEnabled = false;
  const cyc = (performance.now() - selAnimT0) % 3600, feetY = 190;
  if (fg && im && cyc > 1600 && !settings.reduce) { let t = cyc - 1600, i = 0; while (i < fg.frames.length - 1 && t > fg.frames[i].durationMs) { t -= fg.frames[i].durationMs; i++; }
    const f = fg.frames[i], pv = FRONT_SWING.pivot, k = .8; x.drawImage(im, f.x, f.y, f.width, f.height, Math.round(75 - pv.x * k), Math.round(feetY - pv.y * k), Math.round(f.width * k), Math.round(f.height * k)); }
  else { const im2 = s.fullImg || (s.fullImg = Object.assign(new Image(), { src: s.src })); const k = .95; if (im2.complete) x.drawImage(im2, Math.round(75 - 64 * k), Math.round(feetY - 184 * k), Math.round(128 * k), Math.round(192 * k)); }
}
function lockPick(name) { // the card plays its win cycle, then the pick goes through
  if (selWin) return; if (settings.reduce || G.debug.skipFly || G.debug.fastSel) return lockPickNow(name);
  selWin = { name, t0: performance.now() }; SELFX.won = false; Snd.play('hapWin'); setTimeout(() => { selWin = null; lockPickNow(name); }, 950); }
function lockPickNow(name) { const sl = slots(); picks[slotIdx] = Object.assign({ name }, sl[slotIdx]); Snd.play('lock');
  if (slotIdx < sl.length - 1) { slotIdx++; focusName = null; renderSelect(); window.scrollTo(0, 0); } else if (pracSelect) { pracSelect = false; setupC = 3; const pk = picks.slice(); G.debug.skipFly = true; startTournament(pk); G.debug.skipFly = false; startPractice(); } else if (typeof dashSelect !== 'undefined' && dashSelect) { dashSelect = false; setupC = 3; startDash(picks.slice(), DASH.pendingMode, DASH.pendingBL); } else startTournament(picks); }

function layout() {
  const vw = document.documentElement.clientWidth || innerWidth, vh = document.documentElement.clientHeight || innerHeight, port = vh > vw * 1.05, st = $('#stage');
  document.body.classList.toggle('port', port); document.body.classList.toggle('land', !port);
  let w = vw, h;
  if (port) { const ctl = document.body.classList.contains('walking') ? $('#walk') : $('#controls'), ch = (ctl && ctl.offsetHeight) || 0, s0 = Math.max(vw / 512, (vh - ch) / (PH + 84)),
      nw = clamp(Math.round(vw / s0 / 2) * 2, 256, 512), s = vw / nw, nh = Math.max(PH, Math.round(vh / s)), below = Math.round(ch / s), oy = clamp(nh - PH - below, 0, 220); setView(nw, nh, oy); h = vh;
    st.style.setProperty('--ctlH', ((ctl && ctl.offsetHeight) || 0) + 'px'); st.style.setProperty('--bandTop', (oy * s) + 'px'); }
  else { setView(clamp(Math.round(PH * vw / vh / 2) * 2, 512, 640)); h = Math.round(vw * H / W); if (h > vh) { h = vh; w = Math.round(vh * W / H); } }
  st.style.width = w + 'px'; st.style.height = h + 'px'; st.style.setProperty('--u', (w / W) + 'px'); hudCache = {}; $('#game').style.justifyContent = port ? 'flex-start' : 'center'; titleCache = null;
}
function syncControls() {
  const p = curP(), on = !!(p && p.human && !G.auto && ['aim', 'power', 'return'].includes(G.phase)), aimOn = on && G.phase === 'aim';
  ['#bLeft', '#bRight', '#bClubDn', '#bClubUp', '#bClub', '#bLow'].forEach(s => $(s).disabled = !aimOn);
  const spinOn = !!(p && p.human && !G.auto && G.phase === 'flight' && ball.mode === 'air' && !ball.spin && !ball.putt); $('#bClubUp').textContent = spinOn ? 'TOP' : '▲'; $('#bClubDn').textContent = spinOn ? 'BACK' : '▼'; if (spinOn) { $('#bClubUp').disabled = false; $('#bClubDn').disabled = false; } $('#swing').disabled = !on && G.phase !== 'flyover';
  $('#bRange').hidden = !(p && p.name === 'Pablo' && p.human && !G.auto); $('#bRange').disabled = !aimOn || (p && p.club === PT); $('#bRange').setAttribute('aria-pressed', !!G.range); if (G.phase !== 'aim') G.range = false;
  if (p) { $('#clubLbl').textContent = CLUBS[p.club].id; $('#lowLbl').textContent = p.low ? 'LOW' : 'HIGH'; $('#bLow').setAttribute('aria-pressed', p.low); $('#bLow').disabled = !aimOn || p.club === PT; }
  document.body.classList.toggle('reduce', !!settings.reduce);
  { const b = $('#bSpecial'), why = p ? specialBlock(p) : 'No special'; if (p && p.armed && why) { p.armed = false; EST = null; } // a club or lie change can make it not apply
    b.hidden = !(p && p.human && !G.auto && spId(p)); if (!b.hidden) { const st = p.specialUsed ? 'used' : p.armed ? 'armed' : why ? 'na' : 'ready';
      b.dataset.state = st; b.style.setProperty('--spc', SPECIAL[spId(p)].col); b.disabled = !aimOn || st === 'used'; b.setAttribute('aria-pressed', !!p.armed);
      $('#spLbl').textContent = st === 'used' ? 'USED' : st === 'armed' ? 'ARMED' : 'SPECIAL'; b.title = p.g.special.name + ': ' + (st === 'used' ? 'already used this Cup' : why || p.g.special.desc);
      b.setAttribute('aria-label', 'Special, ' + p.g.special.name + ', ' + (st === 'used' ? 'used this Cup' : st === 'armed' ? 'armed' : why ? 'not available: ' + why : 'ready')); } }
  $('#swingLbl').textContent = G.phase === 'power' ? 'POWER' : G.phase === 'return' ? 'HIT' : G.phase === 'flyover' ? 'SKIP' : 'SWING';
}
function updatePhud() {
  const el = $('#phud'); if (!isPort() || !$('#game').classList.contains('on')) return; let html = '';
  if (BL.on) { html = `<div><b>THE BACK LOT</b><br>${esc(BL.name)} leads</div><div class="r"><b>${BL.t.toFixed(1)}s</b><br>${BL.inLot ? 'Shortcut' : 'Marked path'}</div><div class="full">Sprint ${'█'.repeat(Math.round(BL.stam / 2.6 * 10))}${'░'.repeat(10 - Math.round(BL.stam / 2.6 * 10))}${BL.winded ? ' winded' : ''}</div>`; }
  else { const h = hole(), p = curP(), w = wind(); html = `<div><b>${G.po ? 'SUDDEN DEATH ' + G.po.round : 'HOLE ' + h.n + ' · ' + esc(h.name)}</b><br>Par ${h.par} · ${Math.round(toYd(Math.hypot(h.pin[0] - h.tee[0], h.pin[1] - h.tee[1])))} yd</div>`;
    if (p && G.phase !== 'flyover') { const kind = shotKind(p), putt = kind === 'putt', d = pinDistP(p), fr = frontDist(p, Math.atan2(h.pin[0] - p.x, h.pin[1] - p.y), d), rel = ((w.dir - cam.yaw) * 180 / Math.PI + 720) % 360, arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][Math.round(rel / 45) % 8];
      html += `<div class="r"><b>PIN ${fmtDist(d, putt)}</b><br>${fr != null ? 'Front ' + Math.round(toYd(fr)) + ' yd' : ''} · Wind ${w.mph} ${arrow}</div>`;
      html += `<div>${esc(p.name)} <span class="tag ${p.human ? 'hum' : 'cpu'}">${G.practice ? 'PRACTICE' : p.human ? 'P' + p.num : 'CPU'}</span><br>${CLUBS[p.club].id} ${putt ? 'putt' : kind === 'chip' ? 'chip' : 'full'}${p.low && !putt ? ' low' : ''} · ${putt ? fmtDist(G.tgt, true) : Math.round(toYd(G.tgt)) + ' yd'}</div>`;
      let er = ''; if (!putt && ['aim', 'power', 'return'].includes(G.phase)) { const e = estimate(); er = `Carry ${Math.round(toYd(e.carry))} · Roll ${Math.round(toYd(e.roll))}${e.banked ? ' · bank' : ''}`; } else if (putt) er = 'Max ' + Math.round(toFt(G.puttMax)) + ' ft';
      html += `<div class="r">Lie: ${SURF[p.lie].name.toLowerCase()}<br>${er}</div>`;
      if (p.g.special) html += `<div class="full" style="color:${p.specialUsed ? '#8a7a96' : SPECIAL[p.g.special.id].col}">★ ${esc(p.g.special.name)} · ${p.specialUsed ? 'used this Cup' : p.armed ? '<b>ARMED</b>' : specialBlock(p) ? 'not for this shot' : 'ready'}</div>`;
      if (isPressure(p) && ['handoff', 'aim', 'power', 'return'].includes(G.phase)) html += `<div class="full pr"><b style="color:#ff6a5a">PRESSURE SHOT</b> · nerves rating ${p.g.nerves}</div>`;
      if (G.range && G.rangeRows) html += `<div class="full" style="color:#ff8a5a">Rangefinder: ${G.rangeRows.map(r => r[0].toLowerCase() + ' ' + r[1]).join(' · ')}</div>`; } }
  if (G.react) html += `<div class="full say"><b style="color:var(--orange)">${esc(G.react.name)}:</b> “${esc(G.react.text)}”</div>`;
  if (el.innerHTML !== html) el.innerHTML = html;
}
function setClub(c) {
  const p = curP(); if (!p || !p.human || G.phase !== 'aim') return; const before = G.tgt; p.club = clamp(c, 0, PT); if (p.club === PT) p.low = false;
  if (p.club === PT) { G.puttMax = puttMaxFor(pinDistP(p)); G.tgt = Math.min(G.puttMax, pinDistP(p)); } else G.tgt = clamp(Math.min(before > yd(3) ? Math.max(before, p.club === WG ? yd(3) : 0) : pinDistP(p), carryMax(p)), yd(3), carryMax(p));
  EST = null; frameFor(p); aimCamTarget(); syncControls(); Snd.play('club');
}

/* ---------- Back Lot items (optional, fictional arcade effects) ----------
   Picked up on foot in the Back Lot, one held at a time, used with ITEM on your next aim, consumed on use.
   joint / bud -> HAZY SWING: perfect window 15% narrower for the next two full swings (joint plays its light-up first) + a faint purple tint
   focus capsules -> FOCUS: next full swing gets a 30% wider window and a sharp landing marker, with a pulse around the golfer
   mystery capsules -> MYSTERY: a few seconds of drifting stars, a wavering horizon and a slightly shifted aim guide; no lasting effect
   None of them touch movement, hide hazards or stop a shot. "Back Lot items" in setup turns all of it off, beer cans included. */
const ITEMS = {
  joint: { name: 'Joint', label: 'HAZY SWING', img: 'joint', col: '#b88aff' },
  bud: { name: 'Weed bud', label: 'HAZY SWING', img: 'bud', col: '#8fd85a' },
  focus: { name: 'Focus capsules', label: 'FOCUS', img: 'capsule-bag', col: '#7ae8ff' },
  mystery: { name: 'Mystery capsules', label: 'MYSTERY', img: 'capsules-and-empty-bag', col: '#ff8ad8' }
};
const IIMG = {}; ['joint', 'joint-lit', 'joint-smoke', 'bud', 'capsule-bag', 'capsules-and-empty-bag', 'lot-items'].forEach(n => { const i = new Image(); i.src = 'sprites/items/' + n + '.png'; IIMG[n] = i; });
const itemsOn = () => settings.optItems !== false;
const LOT_ITEM_COL = { joint: 0, bud: 1, focus: 2, mystery: 3, can: 4, canOpen: 5 };
function lotItems() { // two on the walking route, two on side routes worth a detour; plus three beer cans
  const kinds = ['joint', 'bud', 'focus', 'mystery'].sort(() => Math.random() - .5), spots = [[470, 296], [780, 288], [214, 168], [880, 384]];
  return spots.map((q, i) => ({ x: q[0], y: q[1], kind: kinds[i], taken: false, ph: i * 1.3 })).concat([[520, 352], [700, 196], [930, 300]].map(q => ({ x: q[0], y: q[1], kind: 'can', taken: false, ph: 0 }))); }
function lotItemsUpdate(B, dt) { if (!B.items) return; const p = B.p;
  for (const it of B.items) { if (it.taken) continue; const d = Math.hypot(it.x - B.x, it.y - B.y);
    if (it.kind === 'can') { if (d < 10) { it.taken = true; it.open = true; Snd.play('pop'); bubble(it.x, it.y, 'PSSHT!', 1.1, '#ffe9a0'); B.foam = { x: it.x, y: it.y, t: 0 }; } continue; }
    if (d < 11) { if (p.item) { if (!it.full) { it.full = true; bubble(it.x, it.y, 'HANDS FULL', 1, '#c9d6ff'); } continue; }
      it.taken = true; p.item = it.kind; Snd.play('pickup'); bubble(B.x, B.y, 'GOT ' + ITEMS[it.kind].name.toUpperCase() + '!', 1.6, ITEMS[it.kind].col); saveTournament(); }
    else it.full = false; }
  if (B.foam) B.foam.t += dt; }
function lotItemsDraw(B, L) { if (!B.items) return; const sh = IIMG['lot-items']; if (!sh.complete) return;
  for (const it of B.items) { if (it.taken && it.kind !== 'can') continue;
    L.push([it.y, () => { const col = it.kind === 'can' ? (it.open ? 5 : 4) : LOT_ITEM_COL[it.kind], bob = it.kind === 'can' ? 0 : Math.round(Math.sin(B.t * 3 + it.ph) * 1.5);
      ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(it.x - 6, it.y - 1, 12, 2);
      if (it.kind !== 'can') { const a = .35 + .25 * Math.sin(B.t * 4 + it.ph); ctx.fillStyle = `rgba(255,240,170,${a})`; ctx.beginPath(); ctx.ellipse(it.x, it.y - 1, 9, 3, 0, 0, 7); ctx.fill(); }
      ctx.drawImage(sh, col * 24, 0, 24, 24, it.x - 12, it.y - 22 - bob, 24, 24);
      if (it.kind !== 'can' && Math.sin(B.t * 2.3 + it.ph) > .92) { ctx.fillStyle = '#fff'; ctx.fillRect(it.x + 5, it.y - 20 - bob, 1, 3); ctx.fillRect(it.x + 4, it.y - 19 - bob, 3, 1); } }]); }
  if (B.foam && B.foam.t < .52) { const f = B.foam; L.push([f.y + 1, () => { const fr = f.t < .12 ? 0 : f.t < .33 ? 1 : 2; fx2('foam', fr, f.x, f.y - 6, .22); }]); } }
function fx2(key, fr, x, y, k) { const V = VFX[key]; if (!V || !V.img) return; fr = Math.min(fr, V.frames - 1); const sx = (fr % 8) * V.w, sy = Math.floor(fr / 8) * V.h; ctx.drawImage(V.img, sx, sy, V.w, V.h, Math.round(x - V.w * k / 2), Math.round(y - V.h * k / 2), Math.round(V.w * k), Math.round(V.h * k)); }
function activateItem(p) { if (!p || !p.item || !itemsOn() || G.phase !== 'aim') return false; const k = p.item; p.item = null; EST = null;
  if (k === 'joint') { p.hazy = 2; G.itemAnim = { kind: 'joint', t: 0, p }; Snd.play('lighter'); }
  else if (k === 'bud') { p.hazy = 2; banner('HAZY SWING', 'TIMING WINDOW TIGHTER FOR 2 FULL SWINGS', 1.4, ITEMS.bud.col); Snd.play('spArm'); }
  else if (k === 'focus') { p.focus = 1; G.itemAnim = { kind: 'focus', t: 0, p }; banner('FOCUS', 'WIDER WINDOW + SHARP MARKER, NEXT FULL SWING', 1.4, ITEMS.focus.col); Snd.play('spCheck'); try { const S = SK(); const pl = golferPlacement(p); if (S && pl) { const r = $('#cv').getBoundingClientRect(), u = r.width / W; S.ring(r.left + pl.q.x * u, r.top + pl.q.y * u, { rx: 70, ry: 20, life: .6, w: 6 }); } } catch (e) { } }
  else if (k === 'mystery') { G.mystery = { t: 0, dur: 6, off: (Math.random() < .5 ? -1 : 1) * (.025 + Math.random() * .02) }; banner('MYSTERY CAPSULES', 'WHOA... HANG IN THERE', 1.4, ITEMS.mystery.col); Snd.play('spArm'); }
  saveTournament(); syncControls(); return true; }
function itemTick(dt) { const A = G.itemAnim; if (A) { A.t += dt;
    if (A.kind === 'joint' && A.t > 1.0 && !A.done) { A.done = true; EST = null; banner('HAZY SWING', 'TIMING WINDOW TIGHTER FOR 2 FULL SWINGS', 1.4, ITEMS.joint.col); try { const S = SK(), pl = golferPlacement(A.p); if (S && pl) { const r = $('#cv').getBoundingClientRect(), u = r.width / W; S.puff(r.left + (pl.q.x + 14) * u, r.top + (pl.q.y - 70 * pl.k) * u, { n: 6, size: 16, vy: -30 }); } } catch (e) { } }
    if (A.t > (A.kind === 'joint' ? 2.2 : 1.2)) G.itemAnim = null; }
  if (G.mystery) { G.mystery.t += dt; if (G.mystery.t > G.mystery.dur || !itemsOn()) G.mystery = null; } }
function drawItemFx() { if (!itemsOn()) return; const A = G.itemAnim, p = curP();
  if (A && A.p === p) { const pl = golferPlacement(p); if (pl) { const hx = pl.q.x + 16 * pl.k, hy = pl.q.y - 74 * pl.k;
      if (A.kind === 'joint') { const sz = Math.round(clamp(40 * pl.k, 24, 64)), k = sz / 96, jx = Math.round(hx - sz / 2), jy = Math.round(hy - sz / 2), im = IIMG[A.t < .35 ? 'joint' : 'joint-lit'];   // unlit, then lit, then the smoke plays once from the tip
        if (im.complete) ctx.drawImage(im, jx, jy, sz, sz);
        const st = A.t - .35, SM = IIMG['joint-smoke'], ends = [.13, .32, .58, .92]; if (st >= 0 && st < .92 && SM.complete) { const fr = ends.findIndex(e => st < e); ctx.drawImage(SM, fr * 160, 0, 160, 96, Math.round(jx + 70 * k - 80 * k), Math.round(jy + 26 * k - 80 * k), Math.round(160 * k), Math.round(96 * k)); } }
      if (A.kind === 'focus') { for (let i = 0; i < 3; i++) { const t = (A.t * 1.6 + i / 3) % 1, r = 10 + t * 46 * pl.k; ctx.strokeStyle = `rgba(122,232,255,${(1 - t) * .9})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(pl.q.x, pl.q.y - 2, r, r * .32, 0, 0, 7); ctx.stroke(); } } } }
  if (p && (p.hazy > 0 || G.mystery) && ['aim', 'power', 'return'].includes(G.phase)) { const pl = golferPlacement(p); if (pl) { const fr = Math.floor(performance.now() / 260) % 2, k = clamp(.42 * pl.k, .2, .7); fx2('woozy', fr, pl.q.x + 2 * pl.k, pl.q.y - 104 * pl.k, k); } } // woozy stars over the head (pack art)
  const Mx = G.mystery; if (Mx && !settings.reduce) { const k = Math.min(1, Mx.t / .6, (Mx.dur - Mx.t) / .8), hz = Math.round(HC - cam.f * Math.tan(cam.pitch)), top = Math.max(0, hz - 26), bot = Math.min(H, hz + 10);
    for (let y = top; y < bot; y++) { const dx = Math.round(Math.sin(y * .45 + Mx.t * 5) * 2.2 * k); if (dx) ctx.drawImage(ctx.canvas, 0, y, W, 1, dx, y, W, 1); }   // wavering horizon
    for (let i = 0; i < 9; i++) { const sx = (hash2(i, 9) * W + Mx.t * (14 + i * 3)) % W, sy = OY + 30 + hash2(i, 4) * 150 + Math.sin(Mx.t * 2 + i) * 6, tw = Math.sin(Mx.t * 6 + i) > 0;   // drifting stars
      ctx.fillStyle = i % 3 ? '#fff6a8' : '#ff9ae0'; ctx.globalAlpha = k; ctx.fillRect(Math.round(sx), Math.round(sy) - (tw ? 2 : 1), 1, tw ? 5 : 3); ctx.fillRect(Math.round(sx) - (tw ? 2 : 1), Math.round(sy), tw ? 5 : 3, 1); ctx.globalAlpha = 1; } } }
function itemHud() { const p = curP(), el = $('#hFx'), b = $('#bItem'), tint = $('#hazeTint'); if (!el || !b) return; const on = itemsOn() && $('#game').classList.contains('on') && !BL.on && p;
  const fx = []; if (on) { if (p.hazy > 0) fx.push(['bud', 'HAZY SWING', p.hazy + (p.hazy === 1 ? ' SWING' : ' SWINGS'), ITEMS.bud.col]); if (p.focus > 0) fx.push(['capsule-bag', 'FOCUS', 'NEXT SWING', ITEMS.focus.col]); if (G.mystery) fx.push(['capsules-and-empty-bag', 'MYSTERY', Math.ceil(G.mystery.dur - G.mystery.t) + 's', ITEMS.mystery.col]); }
  const html = fx.map(f => `<span class="fxc" style="--c:${f[3]}"><img src="sprites/items/${f[0]}.png" alt="">${f[1]} <i>${f[2]}</i></span>`).join(''); if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
  if (tint) tint.classList.toggle('on', !!(on && p.hazy > 0 && !settings.reduce));
  if (G.mode === 'dash') { if (tint) tint.classList.toggle('on', !!(on && p.hazy > 0 && !settings.reduce)); return; }
  const show = on && p.human && !G.auto && !!p.item; b.hidden = !show; if (show) { const I = ITEMS[p.item]; if (b.dataset.k !== p.item) { b.dataset.k = p.item; b.querySelector('img').src = 'sprites/items/' + I.img + '.png'; b.title = I.name + ': ' + I.label; } b.disabled = G.phase !== 'aim' || paused; } }
function toggleSpecial() {
  const p = curP(); if (!p || !p.human || G.auto || G.phase !== 'aim' || paused) return; const why = specialBlock(p);
  if (why && !p.armed) { Snd.play('bad'); banner(p.g.special.name.toUpperCase(), why.toUpperCase(), 1.1, '#9a8aa8'); return; }
  p.armed = !p.armed; EST = null; G.tgt = Math.min(G.tgt, carryMax(p)); const col = SPECIAL[spId(p)].col;
  if (p.armed) { try { skArm(true); } catch (e) { } Snd.play('spArm'); banner(p.g.special.name.toUpperCase() + ' ARMED', 'SPENT WHEN THE BALL LAUNCHES', 1.0, col); const z = gz(p.x, p.y); burst(p.x, p.y, z + .3, 14, [col, '#ffffff'], 1.6, 3, .07, .7); }
  else { Snd.play('spOff'); banner('SPECIAL OFF', 'CHARGE SAVED', .8, '#9a8aa8'); }
  syncControls();
}
function toggleLow() { const p = curP(); if (!p || !p.human || G.phase !== 'aim' || p.club === PT) return; p.low = !p.low; G.tgt = Math.min(G.tgt, carryMax(p)); EST = null; syncControls(); Snd.play('tick'); }
function openScore() { $('#scTitle').textContent = G.po ? 'Scorecard · sudden death ' + G.po.round : 'Scorecard · hole ' + hole().n + ' of 3'; $('#scBody').innerHTML = scoreTable(true) + '<p class="muted" style="font-size:17px">* strokes so far on this hole. Pen = penalty strokes. ± is against par for completed holes.</p>'; $('#ovScore').classList.add('on'); paused = true; }
function openMenu(fromTitle) { const t = fromTitle === true; $('#ovMenu').classList.toggle('fromTitle', t); $('#menuH').textContent = t ? 'Options' : 'Paused'; $('#mResume').firstChild.textContent = t ? 'Done' : 'Resume';
  syncToggles(); syncAura(); syncLiveUi(); refreshPrompts(); $('#ovMenu').classList.add('on'); paused = true; if (!t) Snd.play('pop'); }
function closeOv() { const was = ['#ovMenu', '#ovScore', '#ovResume'].some(s => $(s).classList.contains('on')); ['#ovMenu', '#ovScore', '#ovResume'].forEach(s => $(s).classList.remove('on')); paused = false; if (was) Snd.play('back');
  if ($('#title').classList.contains('on')) { const b = $('#optBtn'); if (b && document.body.dataset.input !== 'touch') b.focus({ preventScroll: true }); } }
function syncToggles() { [['#tSfx', 'sfx'], ['#mSfx', 'sfx'], ['#tMus', 'music'], ['#mMus', 'music'], ['#mMute', 'mute'], ['#mReduce', 'reduce'], ['#mLive', 'liveSky']].forEach(([s, k]) => { const b = $(s); b.setAttribute('aria-pressed', settings[k]); if (s[1] === 'm') b.textContent = settings[k] ? 'ON' : 'OFF'; });
  $('#bMute').textContent = settings.mute ? 'MUTED' : 'SND'; $('#bMute').setAttribute('aria-pressed', settings.mute); }
function toggle(k) { settings[k] = !settings[k]; saveSettings(); if (k === 'liveSky') { if (settings.liveSky) liveRefresh(true); syncLiveUi(); liveAudio(); } Snd.init(); Snd.apply(); syncToggles(); syncAura(); Snd.play('ui'); document.body.classList.toggle('reduce', !!settings.reduce); }

/* ---------- input devices: prompt icons for whatever was used last, plus gamepad play ---------- */
const PROMPT = {
  kb: { item: 'I', swing: 'kb-space', special: 'E', low: 'L', clubUp: 'kb-num', clubDn: 'kb-num', menu: 'kb-esc', score: 'TAB', aimL: 'A', aimR: 'D', tgt: 'W/S', confirm: 'kb-enter', back: 'ESC', sprint: 'kb-shift', walk: 'kb-wasd', range: 'R', ff: 'F', spin: 'W/S' },
  xbox: { item: 'L3', swing: 'xb-a', special: 'xb-y', low: 'xb-x', clubUp: 'xb-rb', clubDn: 'xb-lb', menu: 'xb-start', score: 'xb-view', aimL: 'xb-dl', aimR: 'xb-dr', tgt: 'xb-du', confirm: 'xb-a', back: 'xb-b', sprint: 'xb-rt', walk: 'stick', range: 'R3', ff: 'xb-lt', spin: 'xb-du' },
  ps: { item: 'L3', swing: 'ps-a', special: 'ps-y', low: 'ps-x', clubUp: 'ps-rb', clubDn: 'ps-lb', menu: 'ps-start', score: 'ps-view', aimL: 'ps-dl', aimR: 'ps-dr', tgt: 'ps-du', confirm: 'ps-a', back: 'ps-b', sprint: 'ps-rt', walk: 'stick', range: 'R3', ff: 'ps-lt', spin: 'ps-du' }
};
const keyCapCache = {};
function keyCap(label) { // a text key drawn in the same slate keycap style as the pack
  if (keyCapCache[label]) return keyCapCache[label]; const w = Math.max(64, 34 + label.length * 20), [c, x] = cv(w, 64);
  const rr = (X, Y, Wd, Hd, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(X, Y, Wd, Hd, r); x.fill(); };
  rr(4, 8, w - 8, 52, 14, '#262a35'); rr(6, 6, w - 12, 46, 12, '#3d4352'); rr(6, 4, w - 12, 40, 12, '#5f6779'); rr(10, 6, w - 20, 8, 6, 'rgba(255,255,255,.18)');
  x.font = '30px "Lilita One", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#262a35'; x.fillText(label, w / 2, 28); x.fillStyle = '#fff'; x.fillText(label, w / 2, 25);
  return (keyCapCache[label] = { url: c.toDataURL(), wide: w > 80 });
}
function promptFor(act, dev = document.body.dataset.input || 'kb') { const id = (PROMPT[dev] || PROMPT.kb)[act]; if (!id) return null;
  if (/^(kb|xb|ps|ms)-|^stick$/.test(id)) return { url: 'ui/icons/' + id + '.png', wide: id.startsWith('kb-') }; return keyCap(id); }
const PROMPT_AT = { '#swing': 'swing', '#bSpecial': 'special', '#bItem': 'item', '#bLow': 'low', '#bClubUp': 'clubUp', '#bClubDn': 'clubDn', '#bLeft': 'aimL', '#bRight': 'aimR', '#bMenu': 'menu', '#bScore': 'score', '#bRange': 'range', '#handGo': 'confirm', '#sprint': 'sprint', '#bSkip': 'swing', '#mResume': 'back', '#playBtn': 'confirm', '#scClose': 'back', '#rGo': 'confirm', '#setupGo': 'confirm', '#selLock': 'confirm', '#hNext': 'confirm', '#bFF': 'ff' };
function setInput(dev) { if (document.body.dataset.input === dev) return; document.body.dataset.input = dev; refreshPrompts(); }
function refreshPrompts() {
  { const h = $('#startHint'); if (h) { const d = document.body.dataset.input; h.textContent = d === 'touch' ? 'Tap to start' : d === 'kb' ? 'Press Enter to start' : 'Press A to start'; } }
  for (const sel in PROMPT_AT) { const el = $(sel); if (!el) continue; let i = el.querySelector(':scope > i.pr'); if (!i) { i = document.createElement('i'); i.className = 'pr'; i.setAttribute('aria-hidden', 'true'); el.appendChild(i); }
    const p = promptFor(PROMPT_AT[sel]); i.style.backgroundImage = p ? `url("${p.url}")` : ''; i.classList.toggle('wide', !!(p && p.wide)); }
  const tl = $('#titleLegend'); if (tl) { const dev = document.body.dataset.input || 'kb', ic = (k, alt) => { const p = promptFor(k, dev); return p ? `<img src="${p.url}" alt="">` : `<span class="keytxt">${alt}</span>`; };
    tl.innerHTML = dev === 'touch' ? '' : dev === 'kb' ? `<div><span class="keytxt">↑↓</span>Move</div><div>${ic('confirm', 'ENTER')}Select</div>` : `<div><img src="ui/icons/${dev === 'ps' ? 'ps' : 'xb'}-dpad.png" alt="">Move</div><div>${ic('confirm')}Select</div><div>${ic('back')}Back</div>`; }
  const lg = $('#ctlLegend'); if (lg) { const dev = document.body.dataset.input === 'touch' ? 'kb' : document.body.dataset.input || 'kb', rows = [['swing', 'Swing: start, power, contact'], ['aimL', 'Aim left / right', 'aimR'], ['tgt', 'Target distance'], ['clubUp', 'Change club', 'clubDn'], ['low', 'High / low shot'], ['special', 'Special (once per Cup)'], ['spin', 'Spin while the ball flies'], ['score', 'Scorecard'], ['menu', 'Pause menu'], ['ff', 'Fast-forward CPU'], ['walk', 'Back Lot: walk'], ['sprint', 'Back Lot: sprint']];
    lg.innerHTML = rows.map(([a, t, b]) => { const im = k => { const p = promptFor(k, dev); return p ? `<img src="${p.url}" alt="">` : ''; }; return `<div>${im(a)}${b && (PROMPT[dev] || PROMPT.kb)[b] !== (PROMPT[dev] || PROMPT.kb)[a] ? im(b) : ''}<span>${esc(t)}</span></div>`; }).join('');
    $('#ctlNote').textContent = dev === 'kb' ? 'Mouse: tap the course to drop the target; drag sideways to aim, up/down for distance. Arrow keys work too.' : 'Controller: left stick or D-pad aims; Back Lot uses the left stick.'; }
}
const PAD = { prev: {}, rep: 0, axHeld: null };
function pollPad(dt) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; let gp = null; for (const p of pads) if (p && p.connected) { gp = p; break; } if (!gp) return;
  const now = {}; for (let i = 0; i < Math.min(17, gp.buttons.length); i++) now[i] = gp.buttons[i].pressed || gp.buttons[i].value > .5;
  const ax = Math.abs(gp.axes[0] || 0) > .35 ? gp.axes[0] : 0, ay = Math.abs(gp.axes[1] || 0) > .35 ? gp.axes[1] : 0, down = i => now[i] && !PAD.prev[i];
  if (Object.values(now).some(Boolean) || ax || ay) setInput(/054c|playstation|dualsense|dualshock|sony/i.test(gp.id) ? 'ps' : 'xbox');
  const L = now[14] || ax < 0, R = now[15] || ax > 0, U = now[12] || ay < 0, D = now[13] || ay > 0;
  const ovOn = [...document.querySelectorAll('.ov.on')].pop(), onGame = $('#game').classList.contains('on');
  if (down(9)) { if (onGame && !$('#ovHand').classList.contains('on')) { if (paused) closeOv(); else openMenu(); } }
  else if (ovOn || !onGame) { // menus: D-pad / stick moves focus, A clicks, B backs out
    const dir = L ? 'l' : R ? 'r' : U ? 'u' : D ? 'd' : null; PAD.rep -= dt; if (dir && (dir !== PAD.axHeld || PAD.rep <= 0)) { padFocus(dir, ovOn); PAD.rep = dir !== PAD.axHeld ? .32 : .14; } PAD.axHeld = dir;
    if (down(0)) { if (ovOn && ovOn.id === 'ovHand') handReady(); else if ($('#select').classList.contains('on') && !(document.activeElement && document.activeElement.closest('button'))) dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); else if (document.activeElement && document.activeElement !== document.body) document.activeElement.click(); else padFocus('d', ovOn); }
    if (down(1)) { if (ovOn && ovOn.id !== 'ovHand') closeOv(); else { const bk = ['#selBack', '#setupBack', '#fTitle', '#hTitle'].map(q => $(q)).find(b => b && b.offsetParent); if (bk) bk.click(); } }
    if (down(8) && ovOn && ovOn.id === 'ovScore') closeOv();
  } else if (BL.on) { walkHold.l = L; walkHold.r = R; walkHold.u = U; walkHold.d = D; walkHold.sprint = now[7] || now[0]; PAD.walk = true;
    if (BL.dlg && down(0) && BL.dlg.choices[0]) BL.dlg.choices[0].fn(); else if (BL.dlg && down(1) && BL.dlg.choices[1]) BL.dlg.choices[1].fn(); }
  else if (G.mode === 'dash' && G.phase === 'dash') { // Cart Dash driving: RT gas, LT brake/reverse, stick or D-pad steer, X drift, A exit, Y or L3 item, R3 recover
    const me = DASH.racers[G.cur]; padDash.gas = !!now[7]; padDash.brake = !!now[6]; padDash.hb = !!now[2]; padDash.boost = !!now[1] || !!now[5]; padDash.steer = Math.abs(gp.axes[0] || 0) > .2 ? gp.axes[0] : 0; hold.padL = !!now[14]; hold.padR = !!now[15];
    if (down(0)) dashPress(); if (down(3) || down(10)) dashUseItem(me); if (down(11) && me && me.st === 'drive') dashRecover(me); if (down(8)) openScore(); }
  else { const p = curP(); if (PAD.walk) { PAD.walk = false; walkHold.l = walkHold.r = walkHold.u = walkHold.d = walkHold.sprint = false; }
    if (G.mode === 'dash') { padDash.gas = padDash.brake = padDash.hb = padDash.boost = false; padDash.steer = 0; }
    if (down(8)) openScore(); if (down(6)) $('#bFF').click();
    if (G.phase === 'flyover' && down(0)) endFlyover();
    else if (p && p.human && !G.auto) {
      if (G.phase === 'flight') { if (down(12)) applySpin(1); if (down(13)) applySpin(-1); }
      else { if (down(0)) { press(); syncControls(); }
        if (G.phase === 'aim') { if (down(5)) setClub(p.club - 1); if (down(4)) setClub(p.club + 1); if (down(2)) toggleLow(); if (down(3)) toggleSpecial(); if (down(10)) { if (G.mode === 'dash' && DASH.on) dashUseItem(DASH.racers[G.cur]); else activateItem(p); } if (down(11) && p.name === 'Pablo') { G.range = !G.range; syncControls(); } } } }
    hold.padL = L; hold.padR = R; keys.padUp = U || now[7]; keys.padDn = D || now[6] && false; }
  PAD.prev = now;
}
function padFocus(dir, root) { // spatial focus: nearest visible button in that direction
  const scope = root || document.querySelector('.screen.on') || document; const els = [...scope.querySelectorAll('button:not([disabled]),.card:not(.taken)')].filter(e => e.offsetParent && e.getClientRects().length);
  if (!els.length) return; const cur = document.activeElement && els.includes(document.activeElement) ? document.activeElement : null; if (!cur) { els[0].focus(); return; }
  const a = cur.getBoundingClientRect(), ac = [a.left + a.width / 2, a.top + a.height / 2]; let best = null, bd = 1e9;
  for (const e of els) { if (e === cur) continue; const r = e.getBoundingClientRect(), c = [r.left + r.width / 2, r.top + r.height / 2], dx = c[0] - ac[0], dy = c[1] - ac[1];
    const ok = dir === 'l' ? dx < -4 : dir === 'r' ? dx > 4 : dir === 'u' ? dy < -4 : dy > 4; if (!ok) continue; const d = (dir === 'l' || dir === 'r') ? Math.abs(dx) + Math.abs(dy) * 2.5 : Math.abs(dy) + Math.abs(dx) * 2.5; if (d < bd) { bd = d; best = e; } }
  if (best) { best.focus(); if (best.classList.contains('card')) best.click(); }
}
addEventListener('gamepadconnected', e => { setInput(/054c|playstation|dualsense|dualshock|sony/i.test(e.gamepad.id) ? 'ps' : 'xbox'); const n = $('#padNote'); if (n) { n.hidden = false; n.querySelector('span').textContent = 'Controller ready'; } });
addEventListener('keydown', () => setInput('kb'), { capture: true });
/* Full screen: the first tap on a phone or tablet asks for full screen and a landscape lock (where the browser allows it);
   FULL on the title and "Full screen" in the menu toggle it. Browsers without it (iPhone Safari, some embeds) hide the buttons;
   there "Add to Home Screen" opens it full screen in landscape via the manifest. */
const canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
function isFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
function goFull(on = !isFull()) { const el = document.documentElement;
  try { if (on) { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' }); Promise.resolve(r).then(() => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('portrait').catch(() => { }); } catch (e) { } }).catch(() => { }); }
    else (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { } }
function syncFull() { ['#tFull', '#mFull'].forEach(q => { const b = $(q); if (!b) return; b.hidden = !canFull; }); const t = $('#tFull'); if (t) t.setAttribute('aria-pressed', isFull()); const m = $('#mFull'); if (m) m.firstChild.textContent = isFull() ? 'Exit full screen' : 'Full screen'; }
let fullAsked = false;
addEventListener('pointerdown', e => { if (fullAsked || e.pointerType !== 'touch' || !canFull) return; fullAsked = true; if (!isFull()) goFull(true); }, { capture: true });
['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => { syncFull(); setTimeout(layout, 60); }));
{ let lastHover = null; const HOV = '.tm,.btn,.card:not(.taken),.ib,.sb,.chip,.opt';
  addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const b = e.target.closest && e.target.closest(HOV); if (b && b !== lastHover && !b.disabled) Snd.play('hover'); lastHover = b; });
  addEventListener('focusin', e => { const b = e.target.closest && e.target.closest(HOV); if (b && b.matches(':focus-visible') && b !== lastHover) Snd.play('hover'); lastHover = b; }); }
addEventListener('pointerdown', e => setInput(e.pointerType === 'touch' ? 'touch' : 'kb'), { capture: true });

/* ---------- input ---------- */
const keys = {}, hold = { l: false, r: false };
function bindHold(sel, k) { const b = $(sel); b.addEventListener('pointerdown', e => { e.preventDefault(); hold[k] = true; }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => hold[k] = false)); }
function bind() { bindOpts(); syncAura();
  addEventListener('pointerdown', () => Snd.init(), { capture: true }); addEventListener('keydown', () => Snd.init(), { capture: true });
  $('#playBtn').onclick = () => { Snd.play('hapSel'); const s = store.get(TKEY, null);
    if (s && s.v === 2 && s.players && s.players.every(q => ROSTER.some(r => r.name === q.name))) { $('#resumeTxt').textContent = `${s.po ? 'Sudden death ' + s.po.round : 'Hole ' + (s.holeIdx + 1) + ' of 3'} · ${s.players.length} golfer${s.players.length > 1 ? 's' : ''}: ${s.players.map(q => q.name).join(', ')}.`; $('#ovResume').classList.add('on'); }
    else openSetup(); };
  $('#ringBtn').onclick = () => { Snd.play('hapSel'); openRings(); };
  $('#rGo').onclick = () => { Snd.play('ui'); closeOv(); resumeTournament(store.get(TKEY, null)); };
  $('#rNew').onclick = () => { Snd.play('ui'); store.del(TKEY); closeOv(); openSetup(); };
  $('#tFull').onclick = $('#mFull').onclick = () => { Snd.play('ui'); fullAsked = true; goFull(); }; syncFull();
  $('#tSfx').onclick = $('#mSfx').onclick = () => toggle('sfx'); $('#tMus').onclick = $('#mMus').onclick = () => toggle('music');
  $('#bMute').onclick = $('#mMute').onclick = () => toggle('mute'); $('#mReduce').onclick = () => toggle('reduce'); $('#mLive').onclick = () => toggle('liveSky');
  $('#bSpecial').onclick = toggleSpecial; $('#bItem').onclick = () => { if (G.mode === 'dash' && DASH.on) dashUseItem(DASH.racers[G.cur]); else activateItem(curP()); };
  $('#bRange').onclick = () => { G.range = !G.range; Snd.play('tick'); syncControls(); };
  document.querySelectorAll('#walk .pad [data-d]').forEach(b => { const k = b.dataset.d; b.addEventListener('pointerdown', e => { e.preventDefault(); walkHold[k] = true; }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => walkHold[k] = false)); });
  { const sb = $('#sprint'); sb.addEventListener('pointerdown', e => { e.preventDefault(); walkHold.sprint = true; sb.classList.add('on'); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => sb.addEventListener(ev, () => { walkHold.sprint = false; sb.classList.remove('on'); })); }
  const st = fn => () => { fn(); Snd.play('tick'); renderSetup(); };
  $('#hMinus').onclick = st(() => setupH = Math.max(1, setupH - 1)); $('#hPlus').onclick = st(() => { setupH = Math.min(10, setupH + 1); if (setupH + setupC > 10) setupC = 10 - setupH; });
  $('#cMinus').onclick = st(() => setupC = Math.max(0, setupC - 1)); $('#cPlus').onclick = st(() => setupC = Math.min(10 - setupH, setupC + 1));
  $('#setupBack').onclick = () => { Snd.play('back'); show('modes'); };
  $('#startBtn').onclick = () => { Snd.play('hapStart'); liveRefresh(true); show('modes'); setTimeout(() => { if (document.body.dataset.input !== 'touch') $('#dashBtn').focus({ preventScroll: true }); }, 30); };
  $('#modesBack').onclick = () => { Snd.play('back'); show('title'); };
  $('#pracBtn').onclick = () => { Snd.play('hapSel'); pracSelect = true; dashSelect = false; setupH = 1; setupC = 0; openSelect(); }; $('#setupGo').onclick = () => { Snd.play('ui'); openSelect(); };
  $('#cards').addEventListener('click', e => { const c = e.target.closest('.card'); if (!c || c.classList.contains('taken')) return; focusName = c.dataset.n; Snd.play('tick'); renderSelect(); document.querySelector(`.card[data-n="${CSS.escape(focusName)}"]`)?.focus(); });
  $('#cards').addEventListener('dblclick', e => { const c = e.target.closest('.card'); if (c && !c.classList.contains('taken')) lockPick(c.dataset.n); });
  $('#selLock').onclick = () => lockPick(focusName);
  $('#selRandom').onclick = () => { const taken = new Set(picks.map(p => p.name)), free = ROSTER.filter(r => !taken.has(r.name)); lockPick(free[Math.floor(Math.random() * free.length)].name); };
  $('#selBack').onclick = () => { Snd.play('ui'); if (slotIdx > 0) { slotIdx--; picks.length = slotIdx; focusName = null; renderSelect(); } else openSetup(); };
  bindHold('#bLeft', 'l'); bindHold('#bRight', 'r');
  $('#bClubUp').onclick = () => { if (G.phase === 'flight') applySpin(1); else setClub(curP().club - 1); }; $('#bClubDn').onclick = () => { if (G.phase === 'flight') applySpin(-1); else setClub(curP().club + 1); }; $('#bClub').onclick = () => setClub((curP().club + 1) % 5); $('#bLow').onclick = toggleLow;
  $('#swing').addEventListener('pointerdown', e => { e.preventDefault(); if (G.phase === 'flyover') return endFlyover(); const p = curP(); if (p && p.human && !paused) { press(); syncControls(); } });
  $('#bSkip').onclick = endFlyover; $('#handGo').onclick = handReady;
  $('#bMenu').onclick = openMenu; $('#bScore').onclick = openScore; $('#scClose').onclick = closeOv; $('#mResume').onclick = closeOv;
  $('#bFF').onclick = () => { G.ff = !G.ff; $('#bFF').setAttribute('aria-pressed', G.ff); };
  $('#mPractice').onclick = startPractice; $('#mExitPr').onclick = exitPractice; $('#bReset').onclick = () => { if (G.practice) practiceReset(); else if (G.ring) { Snd.play('ui'); startRingShot(G.ring.hi); } };
  $('#mQuit').onclick = () => { if (G.mode === 'dash') dashExit(); if (G.ring) { G.ring = null; G.mode = null; $('#bReset').hidden = true; } if (G.practice) exitPractice(); if (BL.on) { BL.on = false; document.body.classList.remove('walking'); $('#walk').hidden = true; hideDlg(); Snd.ambStop(); } show('title'); };
  let down = null;
  cvs.addEventListener('pointerdown', e => { if (BL.on) { BL.joyStart = [e.clientX, e.clientY]; BL.joy = { x: 0, y: 0 }; cvs.setPointerCapture(e.pointerId); return; } const r = cvs.getBoundingClientRect(); down = { x: e.clientX, y: e.clientY, aim: G.aim, tgt: G.tgt, moved: false, sx: (e.clientX - r.left) / r.width * W, sy: (e.clientY - r.top) / r.height * H, sc: W / r.width }; cvs.setPointerCapture(e.pointerId); });
  cvs.addEventListener('pointermove', e => { if (G.phase === 'flight') return; if (BL.on) { if (BL.joyStart) { const dx = e.clientX - BL.joyStart[0], dy = e.clientY - BL.joyStart[1], m = Math.hypot(dx, dy); BL.joy = m < 8 ? { x: 0, y: 0 } : { x: dx / Math.max(m, 40), y: dy / Math.max(m, 40) }; } return; } const p = curP(); if (!down || !p || !p.human || G.phase !== 'aim') return; const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.hypot(dx, dy) > 7) down.moved = true;
    if (down.moved) { const putt = p.club === PT; G.aim = down.aim + dx * down.sc * (putt ? .0015 : .003); G.tgt = clamp(down.tgt - dy * down.sc * (putt ? yd(.03) : yd(.6)), putt ? yd(.5) : yd(3), carryMax(p)); aimCamTarget(); } });
  cvs.addEventListener('pointerup', e => { if (BL.on) { BL.joy = null; BL.joyStart = null; return; } if (!down) return;
    if (G.phase === 'flight' && Math.abs(e.clientY - down.y) > 30) { applySpin(e.clientY < down.y ? 1 : -1); down = null; return; } const d = down; down = null; if (d.moved) { const p = curP(); if (p) { frameFor(p); aimCamTarget(); } return; }
    if (G.phase === 'flyover') { endFlyover(); return; } const p = curP(); if (!p || !p.human) return;
    if (G.phase === 'power' || G.phase === 'return') { press(); syncControls(); return; }
    if (G.phase === 'aim') { const q = unproj(d.sx, d.sy, gz(p.x, p.y)); if (q && d.sy > 40) { G.aim = Math.atan2(q[0] - p.x, q[1] - p.y); G.tgt = clamp(Math.hypot(q[0] - p.x, q[1] - p.y), p.club === PT ? yd(.5) : yd(3), carryMax(p)); aimCamTarget(); Snd.play('tick'); } } });
  addEventListener('keydown', e => {
    if ($('#select').classList.contains('on')) { const taken = new Set(picks.map(p => p.name)), free = ROSTER.filter(r => !taken.has(r.name)).map(r => r.name), i = free.indexOf(focusName);
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { focusName = free[(i + 1) % free.length]; renderSelect(); e.preventDefault(); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { focusName = free[(i - 1 + free.length) % free.length]; renderSelect(); e.preventDefault(); }
      if (e.key === 'Enter' && !e.target.closest('button')) lockPick(focusName); return; }
    if ($('#title').classList.contains('on')) { const ov = $('#ovMenu').classList.contains('on') ? $('#ovMenu') : $('#ovResume').classList.contains('on') ? $('#ovResume') : null;
      if (e.key === 'Escape' && ov) { closeOv(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); padFocus({ ArrowDown: 'd', ArrowUp: 'u', ArrowLeft: 'l', ArrowRight: 'r' }[e.key], ov); }
      if (e.key === 'Enter' && !ov && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); $('#startBtn').click(); } return; }
    if (!$('#game').classList.contains('on')) return;
    if (G.mode === 'dash' && typeof dashKey === 'function' && dashKey(e, true)) return;
    if ($('#ovHand').classList.contains('on')) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handReady(); } return; }
    if (BL.on) { if (e.key === 'Escape') { if (paused) closeOv(); else openMenu(); return; } keys[e.key] = true; if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault(); if ((e.key === 'Enter' || e.key === ' ') && BL.dlg && BL.dlg.choices[0]) BL.dlg.choices[0].fn(); if ((e.key === '2') && BL.dlg && BL.dlg.choices[1]) BL.dlg.choices[1].fn(); return; }
    if (e.key === 'Escape') { if (paused) closeOv(); else openMenu(); return; }
    if (paused) return;
    if (e.key === 'Tab') { e.preventDefault(); openScore(); return; }
    if (e.key === 'f' || e.key === 'F') { $('#bFF').click(); return; }
    const p = curP();
    if (p && p.human && (e.key === 'r' || e.key === 'R') && p.name === 'Pablo' && G.phase === 'aim') { G.range = !G.range; syncControls(); }
    if (p && p.human && (e.key === 'e' || e.key === 'E')) { toggleSpecial(); return; }
    if (p && p.human && (e.key === 'i' || e.key === 'I')) { if (G.mode === 'dash' && DASH.on) dashUseItem(DASH.racers[G.cur]); else activateItem(p); return; }
    if (p && p.human && G.phase === 'flight' && (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W')) { e.preventDefault(); applySpin(1); return; }
    if (p && p.human && G.phase === 'flight' && (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S')) { e.preventDefault(); applySpin(-1); return; }
    if (p && p.human) { if (e.key === 'z' || e.key === 'Z') setClub(p.club - 1); if (e.key === 'x' || e.key === 'X') setClub(p.club + 1); if (e.key >= '1' && e.key <= '5') setClub(+e.key - 1); if (e.key === 'l' || e.key === 'L') toggleLow(); }
    keys[e.key] = true;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat && (G.phase === 'flyover' || (p && p.human))) { press(); syncControls(); } }
    if (e.key.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.key] = false; if (e.key.length === 1) { keys[e.key.toLowerCase()] = false; keys[e.key.toUpperCase()] = false; } if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { const p = curP(); if (p && G.phase === 'aim') { frameFor(p); aimCamTarget(); } } });
  addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 200));
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; hold.l = hold.r = false; });
  setInterval(() => { if ($('#game').classList.contains('on')) { if (!BL.on) syncControls(); updatePhud(); } }, 150);
}

/* ---------- boot ---------- */
(async () => {
  try {
    await loadData();
    ART = { sag: [0, 1, 2].map(makeSaguaro), rock: [0, 1].map(makeRock), mesa: makeMesa(), tree: makeTree(), cart: [0, 1].map(makeCart), ledge: [0, 1].map(makeLedge), shrub: [0, 1, 2].map(makeShrub), ocotillo: makeOcotillo(), culvert: makeCulvert(), marker: makeMarker(), fence: makeFence(), truckSide: [0, 1, 2, 3, 4, 5].map(makeTruckSide), sky: makeSky(false), sky2: makeSky(true), dtile: makeDesertTile() };
    { const im = $('#poster'), on = () => document.body.classList.add('posterOn'); if (im.complete && im.naturalWidth) on(); else im.addEventListener('load', on, { once: true }); }
    bind(); syncToggles(); layout(); skButtons(); liveBoot(); setInterval(liveAudio, 1500); document.addEventListener('visibilitychange', liveAudio); show('title'); $('#loading').remove(); setInput(matchMedia('(pointer: coarse)').matches ? 'touch' : 'kb'); refreshPrompts(); if (/[?&]calibrate\b/.test(location.search)) setTimeout(calibrate, 50);
    requestAnimationFrame(t => { last = t; tick(t); });
    window.__cpo = { PPL, get camFrame() { return frame; }, RIG, solveFrame, get G() { return G; }, get hole() { return hole(); }, typeAt, defaultSetup, frameFor, aimCamTarget, curP, get DASH() { return DASH; }, revealCard, RV, cam, camT, dashHold, dashUseItem, planCPU0, press, keys, startDash, dashRank, adjT, buildCourse, Snd, get ball() { return ball; }, activateItem, zoneW, ITEMS, get BL() { return BL; }, startBacklot,
      contactCheck: () => { const p = curP(), pl = golferPlacement(p); return { phase: G.phase, k: pl.k, feet: [pl.q.x, pl.q.y], frame: REAR[p.name].frames[rearFrame(p)].pose, contactScreen: [pl.ox + pl.R.contact.x * pl.k, pl.oy + pl.R.contact.y * pl.k], ballScreen: [+pl.bp.x.toFixed(2), +pl.bp.y.toFixed(2)], ballRightOfFeet: pl.bp.x > pl.ox + pl.R.pivot.x, ballAheadOfFeet: pl.bp.y < pl.oy + pl.R.pivot.y, ballScreenFrac: [+(pl.bp.x / W).toFixed(2), +(pl.bp.y / H).toFixed(2)] }; },
      swingProbe: () => { const p = curP(); return { launched: M.launched, animT: M.launchAnimT, cue: M.cue, frame: REAR[p.name].frames[rearFrame(p)].pose, phase: G.phase }; },
      camCheck: () => { const p = curP(), F = [Math.sin(G.aim), Math.cos(G.aim)]; return { lie: SURF[p.lie].name, pin: +pinDistP(p).toFixed(1), camToTarget: +Math.hypot(cam.x - camT.x, cam.y - camT.y, cam.z - camT.z).toFixed(2), camBehindBall: +(((p.x - cam.x) * F[0] + (p.y - cam.y) * F[1])).toFixed(1), ballScreenY: (() => { basis(); const q = projG(p.x, p.y); return q ? +(q.y / H).toFixed(2) : null; })() }; },
      get Gtgt() { return G.tgt; }, stepBallPub: (b, dt) => stepBall(b, dt, COURSE, null), buildRings, startRingShot, applySpin, spinPower, zoneW, shotParams, meterSpec, SPECIAL, specialBlock, toggleSpecial, estimate: () => estimate(), wind: () => wind(), get EST() { return EST; }, set EST(v) { EST = v; }, get VFX() { return VFX; }, startHoleAt: i => { G.holeIdx = i; startHole(); }, gz: (x, y) => gz(x, y), BL, startBacklot, openLot, settings, G, M, ball, curP, press, CLUBS, HOLES, ROSTER, T, SURF, buildCourse, newBall, launchBall, runBall, resolveShot, carryMax, shotKind, typeAtC, reliefSpot, planCPU, newPlayer, startTournament, store, TKEY,
      placeAt: (x, y) => { const p = curP(); p.x = x; p.y = y; p.lie = typeAt(x, y); p.teed = true; G.phase = 'pre'; G.react = null; G.pendingReact = null; nextTurn(); aimCamTarget(true); return SURF[p.lie].name; },
      calibrate, MPF: () => MPF, MPR: () => MPR, scaleInfo: () => ROSTER.map(g => ({ name: g.name, Hm: +SPR[g.name].Hm.toFixed(3), visPx: SPR[g.name].vis.h })), CART, pinFar, frame: () => frame, cam,
      setCourse: i => { G.holeIdx = i; COURSE = buildCourse(i); return COURSE; }, get COURSE() { return COURSE; }, expStrokes, wind, defaultSetup, PENALTY, isPressure, setWind: (i, w) => { G.winds[i] = w; } };
  } catch (e) { $('#loading').textContent = 'Could not load the game files: ' + e.message; console.error(e); }
})();

/* ======================================================================== CART DASH ======================================================================== */
/* GOLFFELLAS · CART DASH
   A real-time race: up to four golfers tee off together on GO, drive their own carts to their own balls, and race to hole out.
   Adjusted time = elapsed + 30 s per counted stroke; lowest wins (so the first in the cup can still lose).
   The player's shots use the normal behind-the-ball rig, meter and ball (`ball`, G.phase aim → flight → result); everything else
   (countdown, clocks, carts, walking, CPU golfers with their own balls, item boxes, results) lives here. game.js calls in at a few hooks:
   update() → dashUpdate, nextTurn() → dashAfterShot, press() → dashPress, drawWorld() → dashVis, draw() → dashHud. */
const DASH = { on: false, mode: 'quick', holes: [], hi: 0, t: 0, count: 0, racers: [], boxes: [], blItems: [], limit: 360, done: false, totals: {}, spect: null };
const DASH_COL = ['#ff4a3a', '#3fa0ff', '#ffd23f', '#7ae06a'];
const DASH_SETS = { quick: [3], cup: [3, 1, 2] }; // SIDEWINDER, then Saguaro Alley and Last Light for the Cup
const STROKE_S = 30;
const PU = { // Cart Dash power-ups (boxes); separate from signature specials and from the optional Back Lot items
  turbo: { name: 'Turbo Battery', when: 'drive', col: '#7ae06a', desc: 'Burst of speed' },
  sand: { name: 'Sand Tires', when: 'drive', col: '#ffd27a', desc: 'No rough or sand slowdown' },
  caddie: { name: 'Caddie Chip', when: 'shot', col: '#7ae8ff', desc: 'See where the next shot lands' },
  steady: { name: 'Steady Grip', when: 'shot', col: '#ffb04a', desc: 'Wider perfect window, next shot' },
  soft: { name: 'Soft Landing', when: 'shot', col: '#ff9ad8', desc: 'Less bounce and rollout, next shot' }
};
const PU_BAG = ['turbo', 'turbo', 'sand', 'sand', 'caddie', 'caddie', 'steady', 'steady', 'soft'];
const fmtT = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); };
const fmtT0 = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const adjT = r => (r.finish != null ? r.finish : DASH.t) + STROKE_S * r.p.strokes;

/* ---------- icons (drawn once, pixel style) ---------- */
const PU_ICON = {};
function puIcon(k) { if (PU_ICON[k]) return PU_ICON[k]; const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d'), R = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  if (k === 'turbo') { R(6, 5, 12, 16, '#17121f'); R(7, 6, 10, 14, '#3fd04a'); R(9, 3, 6, 3, '#17121f'); R(10, 4, 4, 2, '#c8cee0'); R(11, 8, 3, 4, '#ffe680'); R(9, 11, 6, 2, '#ffe680'); R(10, 13, 3, 4, '#ffe680'); }
  else if (k === 'sand') { R(4, 4, 16, 16, '#17121f'); R(5, 5, 14, 14, '#3a3448'); R(8, 8, 8, 8, '#17121f'); R(9, 9, 6, 6, '#c8cee0'); for (let i = 0; i < 4; i++) { R(5 + i * 4, 5, 2, 2, '#ffd27a'); R(5 + i * 4, 17, 2, 2, '#ffd27a'); } }
  else if (k === 'caddie') { R(5, 3, 14, 18, '#17121f'); R(6, 4, 12, 16, '#e8f4ff'); R(8, 7, 2, 9, '#17121f'); R(10, 7, 5, 3, '#ff3a1a'); R(7, 16, 10, 2, '#7ae8ff'); R(15, 12, 2, 2, '#7ae8ff'); }
  else if (k === 'steady') { R(6, 4, 12, 16, '#17121f'); R(7, 5, 10, 14, '#f4f0e6'); R(7, 5, 2, 7, '#d9cfbb'); R(10, 5, 2, 7, '#d9cfbb'); R(13, 5, 2, 7, '#d9cfbb'); R(7, 15, 10, 2, '#ffb04a'); }
  else if (k === 'soft') { R(3, 9, 18, 9, '#17121f'); R(4, 10, 16, 7, '#ff9ad8'); R(5, 11, 14, 2, '#ffd6ee'); R(7, 6, 2, 3, '#17121f'); R(15, 6, 2, 3, '#17121f'); }
  return (PU_ICON[k] = c.toDataURL()); }

/* ---------- setup ---------- */
function dashCourseList() { return DASH_SETS[DASH.mode] || DASH_SETS.quick; }
function startDash(slots, mode = 'quick', blItems = false) {
  DASH.mode = mode; DASH.holes = dashCourseList(); DASH.hi = 0; DASH.totals = {}; DASH.blOn = !!blItems; DASH.finished = false;
  G.practice = null; G.ring = null; G.po = null; G.calib = false; G.mode = 'dash'; G.backlotDone = true; G.auto = !!G.debug.dashAuto;
  // fill to four from the roster, keeping the player's pick first
  const names = slots.map(s => s.name), pool = ROSTER.map(r => r.name).filter(n => !names.includes(n)).sort(() => Math.random() - .5);
  while (slots.length < 4 && pool.length) slots.push({ name: pool.shift(), human: false, num: slots.length + 1 });
  G.players = slots.slice(0, 4).map(newPlayer); G.winds = randWinds(); G.order = G.players.map((_, i) => i);
  G.cur = Math.max(0, G.players.findIndex(p => p.human)); if (!G.players[G.cur].human && !G.debug.dashAuto) G.players[G.cur].human = true;
  dashStartHole();
}
function dashStartHole() {
  const hi = DASH.holes[DASH.hi]; G.holeIdx = hi; COURSE = buildCourse(hi); const h = hole(), C = COURSE, F = C.teeF, R = C.teeR;
  DASH.on = true; DASH.t = 0; DASH.count = 3.99; DASH.done = false; DASH.limit = h.par >= 5 ? 480 : 360; DASH.spect = null; DASH.radarT = 0;
  DASH.racers = G.players.map((p, i) => {
    p.strokes = 0; p.penNow = 0; p.holed = false; p.teed = false; p.lie = T.TEE; p.scr = false; p.armed = false; p.specialUsed = !!p.specialUsed; p.dashSteady = false;
    const lat = (i - 1.5) * 2.4, tx = h.tee[0] + R[0] * lat, ty = h.tee[1] + R[1] * lat; p.x = tx; p.y = ty; p.prevX = tx; p.prevY = ty; p.prevLie = T.TEE;
    const [cx, cy] = C.teeAt(-10.5 - i * 3, 3 + i * .8); // parked in a row beside the tee box, out of the shot camera
    const r = { i, p, col: DASH_COL[i], human: p.human && !G.auto, cart: { x: cx, y: cy, yaw: Math.atan2(F[0], F[1]) - .25, v: 0, steer: 0, turbo: 0, sand: 0, stuck: 0, bump: 0, last: [cx, cy] },
      st: 'tee', t: 0, ball: p.human && !G.auto ? ball : newBall(tx, ty), finish: null, item: null, shotItem: null, pos: { x: tx - F[0] * .6, y: ty - F[1] * .6 }, walk: null, face: 0, cpu: null, picked: false, sawGreen: false };
    if (!r.human) { r.cpu = { wait: 1 + Math.random() * 2.2 + i * .35, skill: (p.g.power + p.g.accuracy + p.g.shortGame) / 3 }; }
    return r; });
  Object.assign(ball, newBall(DASH.racers[G.cur].p.x, DASH.racers[G.cur].p.y));
  DASH.boxes = dashBoxSpots(h).map((q, k) => ({ x: q[0], y: q[1], t: 0, gone: 0, ph: k * .7 }));
  DASH.blItems = DASH.blOn && itemsOn() ? dashBlSpots(h).map((q, k) => ({ x: q[0], y: q[1], kind: ['joint', 'bud', 'focus', 'mystery'][k % 4], taken: false })) : [];
  G.players.forEach(q => { q.item = null; q.hazy = 0; q.focus = 0; });
  G.react = null; G.banner = null; G.relief = null; G.mystery = null; G.itemAnim = null; EST = null; M.P = 0; M.u = A0; M.launched = false;
  show('game'); document.body.classList.add('dash'); document.body.classList.remove('walking'); $('#walk').hidden = true; $('#dashHud').hidden = false; layout();
  const me = DASH.racers[G.cur]; defaultSetup(me.p); frameFor(me.p); aimCamTarget(); Object.assign(cam, camT);
  G.phase = 'dwait'; syncControls(); dashSyncCtl(); Snd.play('start');
  banner('CART DASH · ' + h.name, (DASH.mode === 'cup' ? 'HOLE ' + (DASH.hi + 1) + ' OF ' + DASH.holes.length + ' · ' : '') + 'PAR ' + h.par + ' · +30s PER STROKE', 2.4, '#ffd23f');
}
function dashBoxSpots(h) { // meters. Some on the direct route, some on side routes that make you choose
  const ydp = (a) => a.map(([x, y]) => [x * U, y * U]);
  if (h.n === 4) return ydp([[-22, 80], [-38, 172], [-66, 186], [47, 150], [58, 255], [12, 286], [70, 350]]);
  const P = h.src.lines.path ? h.src.lines.path.pts : [[0, 40], [h.src.pin[0], h.src.pin[1] - 40]]; const out = [];
  for (let i = 1; i < P.length - 1; i += 2) out.push(P[i]); out.push([(h.src.tee[0] + h.src.pin[0]) / 2 + 12, (h.src.tee[1] + h.src.pin[1]) / 2]); return ydp(out);
}
function dashBlSpots(h) { if (h.n === 4) return [[-78, 176], [-56, 196], [-70, 206], [-50, 158]].map(([x, y]) => [x * U, y * U]); const P = h.src.lines.path ? h.src.lines.path.pts : [[0, 60]]; return P.slice(1, 5).map(([x, y]) => [(x + 6) * U, (y + 4) * U]); }

/* ---------- per-frame ---------- */
const SURF_V = { [T.PATH]: 11.5, [T.LOT]: 10.5, [T.FAIR]: 8.6, [T.TEE]: 8.6, [T.HARD]: 8.2, [T.ROUGH]: 6.1, [T.DESERT]: 5.2, [T.WASH]: 4.6, [T.SAND]: 3.2, [T.ROCK]: 3 };
const NO_CART = t => t === T.GREEN || t === T.FRINGE;
function dashUpdate(dt) { // returns true when this frame belongs to the race (not the player's shot pipeline)
  if (!DASH.on) return false;
  if (DASH.count > 0) { const c0 = Math.ceil(DASH.count); DASH.count -= dt; const c1 = Math.ceil(DASH.count); if (c1 !== c0) Snd.play(c1 > 0 ? 'dcount' : 'dgo');
    if (DASH.count <= 0) { DASH.count = 0; const me = DASH.racers[G.cur]; if (me && me.human) { G.phase = 'aim'; me.st = 'shot'; syncControls(); } else G.phase = 'dash'; banner('GO!', null, .8, '#7ae06a'); }
    else { dashCam(dt); return true; } }
  if (!DASH.done) DASH.t += dt;
  for (const r of DASH.racers) { if (r.finish != null) continue; if (!r.human) dashCpu(r, dt); else dashHuman(r, dt); }
  dashCarts(dt); dashBoxesTick(dt);
  if (!DASH.done && (DASH.racers.every(r => r.finish != null) || DASH.t >= DASH.limit)) dashEndHole();
  const me = DASH.racers[G.cur]; if (me && me.finish != null && !DASH.done) dashSpectate(dt);
  if (G.phase === 'dash' || G.phase === 'dwait' || G.phase === 'ddone') { dashCam(dt); return true; }
  return false;
}
/* the player: walking, driving, entering and exiting run here; shots run through the normal pipeline */
function dashHuman(r, dt) {
  if (G.phase !== 'dash') return; r.t += dt;
  if (r.st === 'walk') { if (dashWalk(r, dt)) { if (r.walk.then === 'cart') { r.st = 'enter'; r.t = 0; Snd.play('door'); } else dashToAim(r); } }
  else if (r.st === 'enter') { if (r.t > .55) { r.st = 'drive'; r.t = 0; dashSyncCtl(); banner('DRIVE TO YOUR BALL', fmtDist(Math.hypot(r.p.x - r.cart.x, r.p.y - r.cart.y)) + ' AWAY', 1.1, r.col); } }
  else if (r.st === 'exit') { if (r.t > .4) { const d = Math.hypot(r.p.x - r.cart.x, r.p.y - r.cart.y); r.pos = { x: r.cart.x + Math.cos(r.cart.yaw) * 1.1, y: r.cart.y - Math.sin(r.cart.yaw) * 1.1 }; dashWalkTo(r, r.p.x, r.p.y, 'ball'); if (d > 60) banner('LONG WALK', 'PARK CLOSER NEXT TIME', 1, '#ff8a5a'); } }
  else if (r.st === 'drive') dashDriveInput(r, dt);
}
function dashToAim(r) { const p = r.p; r.st = 'shot'; r.walk = null; G.phase = 'aim'; Object.assign(ball, newBall(p.x, p.y)); p.feet = null; defaultSetup(p); frameFor(p); aimCamTarget(); M.P = 0; M.u = A0; M.launched = false; EST = null; syncControls(); dashSyncCtl();
  if (r.shotItem === 'caddie') banner('CADDIE CHIP', 'LANDING AREA SHOWN WITH WIND', 1, PU.caddie.col); }
function dashWalkTo(r, x, y, then) { r.walk = { x, y, then }; r.st = 'walk'; r.t = 0; dashSyncCtl(); }
function dashWalk(r, dt) { const w = r.walk, dx = w.x - r.pos.x, dy = w.y - r.pos.y, d = Math.hypot(dx, dy), sp = 3.1; // a brisk jog
  r.face = Math.atan2(dx, dy); r.walking = d > .3; if (d < .35) { r.walking = false; return true; } const m = Math.min(d, sp * dt); r.pos.x += dx / d * m; r.pos.y += dy / d * m; r.stepT = (r.stepT || 0) + dt; return false; }
function dashPress() { // swing button / E / A outside the shot: exit the cart when slow, otherwise nothing
  const r = DASH.racers[G.cur]; if (!r || !DASH.on || DASH.count > 0) return;
  if (r.st === 'drive') { if (Math.abs(r.cart.v) < 1.6) { r.cart.v = 0; r.st = 'exit'; r.t = 0; Snd.play('door'); dashSyncCtl(); } else banner('BRAKE FIRST', null, .6, '#ff8a5a'); }
}
function dashAfterShot() { // nextTurn() in a race: the shot is settled (penalties applied by settle())
  const r = DASH.racers[G.cur], p = r.p; if (!r) return; r.shotItem = null; p.dashSteady = false;
  if (p.holed) { dashFinish(r); G.phase = 'ddone'; dashSyncCtl(); return; }
  G.phase = 'dash'; r.pos = { x: r.pos.x, y: r.pos.y }; if (!r.posSet) { r.posSet = true; }
  const golfer = r.lastStand || { x: p.prevX, y: p.prevY }, dBall = Math.hypot(p.x - golfer.x, p.y - golfer.y), dCart = Math.hypot(r.cart.x - golfer.x, r.cart.y - golfer.y);
  r.pos = { x: golfer.x, y: golfer.y };
  const onGreen = p.lie === T.GREEN || p.lie === T.FRINGE;
  if (dBall < 28 || (onGreen && dBall < 60)) dashWalkTo(r, p.x, p.y, 'ball'); else if (dCart < 4) { r.st = 'enter'; r.t = 0; } else dashWalkTo(r, r.cart.x, r.cart.y, 'cart');
  dashSyncCtl();
}
function dashFinish(r) { if (r.finish != null) return; r.finish = DASH.t; r.st = 'done'; r.p.holed = true; const adj = adjT(r);
  banner(r.p.name.toUpperCase() + ' IS IN', fmtT(r.finish) + ' + ' + r.p.strokes + ' × 30s = ' + fmtT(adj), 2.2, r.col); if (!G.auto && DASH.racers.filter(q => q.finish != null).length === 1) revealCard(r.p.name, 'FIRST IN', r.col, { dur: 2.2 }); if (r.human) Snd.play('cheer'); }

/* ---------- driving ---------- */
function dashDriveInput(r, dt) {
  const k = keys, gas = k.ArrowUp || k.w || k.W || dashHold.gas || padDash.gas, brk = k.ArrowDown || k.s || k.S || dashHold.brake || padDash.brake,
    L = k.ArrowLeft || k.a || k.A || dashHold.l || hold.padL, Rt = k.ArrowRight || k.d || k.D || dashHold.r || hold.padR, hb = k[' '] || dashHold.hb || padDash.hb, bo = k.Shift || dashHold.boost || padDash.boost;
  r.ctl = { gas: !!(gas || dashTouch.on), brake: !!brk, steer: clamp((Rt ? 1 : 0) - (L ? 1 : 0) + (padDash.steer || 0) + (dashTouch.on ? dashTouch.steer : 0), -1, 1), hb: !!hb, boost: !!bo };
}
function dashCarts(dt) {
  const C = COURSE, rs = DASH.racers;
  for (const r of rs) { const c = r.cart; c.turbo = Math.max(0, c.turbo - dt); c.sand = Math.max(0, c.sand - dt); c.bump = Math.max(0, c.bump - dt);
    if (r.st !== 'drive') { c.v *= Math.exp(-dt * 6); continue; }
    const ctl = r.ctl || { gas: false, brake: false, steer: 0, hb: false }, t = typeAt(c.x, c.y);
    if (c.boost == null) c.boost = 1; const wantB = ctl.boost && c.boost > .02 && c.v > -.5; if (wantB && !c.boosting) dashBoostFx(r, false); c.boosting = !!wantB;
    if (c.boosting) c.boost = Math.max(0, c.boost - dt * .42); else c.boost = Math.min(1, c.boost + dt * .085);
    const tb = c.turbo > 0 ? 1.62 : c.boosting ? 1.38 : 1;
    let vmax = (SURF_V[t] || 5) * (c.sand > 0 ? Math.max(1, 8.6 / (SURF_V[t] || 5)) : 1) * tb * (c.bump > 0 ? .55 : 1);
    if (ctl.gas || c.boosting) c.v += (c.v < 0 ? 10 : (c.turbo > 0 ? 9 : c.boosting ? 7.5 : 4.6)) * dt; else if (ctl.brake) c.v -= (c.v > .2 ? 11 : 3.2) * dt; else c.v *= Math.exp(-dt * .9);
    if (c.v > vmax) c.v = lerp(c.v, vmax, Math.min(1, dt * 3)); if (c.v < -3.5) c.v = -3.5;
    if (ctl.hb) { c.v *= Math.exp(-dt * 1.6); }
    const turn = clamp(ctl.steer, -1, 1) * 1.65 * clamp(Math.abs(c.v) / 3.5, 0, 1) * (ctl.hb ? 1.9 : 1) * Math.sign(c.v || 1);
    c.yaw += turn * dt; const F = [Math.sin(c.yaw), Math.cos(c.yaw)];
    let nx = c.x + F[0] * c.v * dt, ny = c.y + F[1] * c.v * dt;
    if (ctl.hb && Math.abs(c.v) > 4) { const Rr = [F[1], -F[0]], slide = -clamp(ctl.steer, -1, 1) * Math.abs(c.v) * .22 * dt; nx += Rr[0] * slide; ny += Rr[1] * slide; if (r.human && Math.random() < .3) emit(c.x, c.y, gz(c.x, c.y) + .1, (Math.random() - .5), (Math.random() - .5), .6, .5, .12, '#d8c8a8', 0); }
    const nt = typeAt(nx, ny), [bx0, by0, bx1, by1] = C.hole.bounds;
    if (NO_CART(nt)) { c.v *= -.15; if (r.human && !r.greenWarn) { r.greenWarn = true; banner('NO CARTS ON THE GREEN', 'PARK HERE AND WALK', 1.1, '#ff8a5a'); } nx = c.x; ny = c.y; } else r.greenWarn = false;
    if (nx < bx0 + 2 || nx > bx1 - 2 || ny < by0 + 2 || ny > by1 - 2) { c.v *= -.2; nx = c.x; ny = c.y; }
    for (const o of dashObstacles()) { const dx = nx - o.x, dy = ny - o.y, d = Math.hypot(dx, dy), rr = o.r + 1.05; if (d < rr && d > 1e-4) { nx = o.x + dx / d * rr; ny = o.y + dy / d * rr; if (Math.abs(c.v) > 2) { c.bump = .5; if (r.human) { shake(1.4); Snd.play('crash'); } } c.v *= .35; } }
    const moved = Math.hypot(nx - c.x, ny - c.y); c.x = nx; c.y = ny;
    if ((ctl.gas || ctl.brake) && moved < .15 * dt) c.stuck += dt; else c.stuck = Math.max(0, c.stuck - dt * 2);
    if (c.stuck > 2.6) dashRecover(r);
    if (Math.abs(c.v) > 1) c.last = [c.x, c.y]; }
  // cart bumps: both slow briefly; balls and committed swings are untouched
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i].cart, b = rs[j].cart, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d < 2.3 && d > 1e-4) { const push = (2.3 - d) / 2; a.x -= dx / d * push; a.y -= dy / d * push; b.x += dx / d * push; b.y += dy / d * push;
      if (Math.abs(a.v) + Math.abs(b.v) > 2.5) { a.v *= .45; b.v *= .45; a.bump = b.bump = .7; if (rs[i].human || rs[j].human) { shake(2); Snd.play('bump'); try { const S = SK(), q = skAt((a.x + b.x) / 2, (a.y + b.y) / 2, gz(a.x, a.y) + 1); if (S && q) skWord(S, 'BONK!', q.x, q.y - 30, { size: 40, rot: -.1, life: .6, hollow: true }); } catch (e) { } } } } }
}
let DOBS = null, DOBS_C = null;
function dashObstacles() { if (DOBS_C === COURSE) return DOBS; DOBS_C = COURSE; DOBS = COURSE.objs.filter(o => ['cactus', 'tree', 'mesa', 'truck', 'ledge', 'rock', 'culvert'].includes(o.k)).map(o => ({ x: o.x, y: o.y, r: o.k === 'cactus' ? .45 : o.k === 'tree' ? (o.r || 2) * .8 : o.k === 'mesa' ? o.w * .55 : o.k === 'truck' ? 2.3 : o.k === 'ledge' ? o.w * .45 : o.k === 'rock' ? o.h * .55 : 1.5 })); return DOBS; }
function dashRecover(r) { const c = r.cart, P = dashPath(), q = nearestOnPath(P, c.x, c.y); c.x = q[0]; c.y = q[1]; c.v = 0; c.stuck = 0; const nxt = P[Math.min(P.length - 1, q[2] + 1)]; c.yaw = Math.atan2(nxt[0] - c.x, nxt[1] - c.y);
  if (r.human) banner('CART RECOVERED', 'BACK ON THE PATH', 1, '#c9d6ff'); }
function dashPath() { const h = hole().src, P = (h.lines.path ? h.lines.path.pts : [h.tee, h.pin]); return P.map(([x, y]) => [x * U, y * U]); }
function nearestOnPath(P, x, y) { let best = null, bd = 1e9; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), px = a[0] + dx * t, py = a[1] + dy * t, d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; best = [px, py, i, t]; } } return best; }

/* ---------- turbo effects ---------- */
function dashBoostFx(r, sup) { const c = r.cart; c.fxT = 0;
  if (!r.human) return; Snd.play(sup ? 'super' : 'boost'); shake(sup ? 2.6 : 1.6); G.boostKick = sup ? 1 : .7;
  try { const S = SK(), q = skAt(c.x, c.y, gz(c.x, c.y) + 1); if (S && q) { S.lines(q.x, q.y + 20, { n: sup ? 12 : 8, dir: Math.PI / 2, len: sup ? 90 : 60 }); skWord(S, sup ? 'TURBO!' : 'ZOOM!', q.x - 50, q.y - 50, { size: sup ? 60 : 48, rot: -.15, life: .8 }); } } catch (e) { } }
function dashFlames(r, c) { // twin exhaust flames from the back of the cart: orange on boost, blue on the battery's super boost
  const F = [Math.sin(c.yaw), Math.cos(c.yaw)], Rr = [F[1], -F[0]], g = gz(c.x, c.y), t = performance.now() / 60, sup = c.turbo > 0;
  for (const sd of [-.38, .38]) { const a = proj(c.x - F[0] * 1.3 + Rr[0] * sd, c.y - F[1] * 1.3 + Rr[1] * sd, g + .35), b = proj(c.x - F[0] * (2 + (Math.sin(t + sd * 5) + 1) * .35) + Rr[0] * sd, c.y - F[1] * (2 + (Math.sin(t + sd * 5) + 1) * .35) + Rr[1] * sd, g + .38); if (!a || !b) continue;
    const w = Math.max(2, Math.round(a.s * .2)); ctx.strokeStyle = sup ? '#3fa0ff' : '#ff6a1a'; ctx.lineWidth = w + 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = sup ? '#bfe8ff' : '#ffe680'; ctx.lineWidth = Math.max(1, w - 1); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo((a.x + b.x) / 2, (a.y + b.y) / 2); ctx.stroke(); ctx.lineCap = 'butt'; }
  if (Math.random() < .6) emit(c.x - F[0] * 1.6, c.y - F[1] * 1.6, g + .3, -F[0] * 2 + (Math.random() - .5), -F[1] * 2 + (Math.random() - .5), .4, .4, .12, sup ? '#7ac8ff' : Math.random() < .5 ? '#ffb04a' : '#ffffff', 0);
  if (Math.random() < .5) emit(c.x - F[0] * 1.2 + (Math.random() - .5), c.y - F[1] * 1.2, g + .05, (Math.random() - .5) * .8, (Math.random() - .5) * .8, .5, .7, .18, '#d8c8a8', 0); }
function dashSpeedLines() { // screen-edge streaks while the player boosts
  const me = DASH.racers[G.cur]; if (!me || me.st !== 'drive' || settings.reduce) return; const c = me.cart; if (!(c.turbo > 0 || c.boosting) || c.v < 6) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const n = c.turbo > 0 ? 22 : 14, cx = W / 2, cy = OY + PH * .55;
  for (let i = 0; i < n; i++) { const a = hash2(i, Math.floor(performance.now() / 70)) * 6.283, r0 = Math.max(W, PH) * (.42 + hash2(i, 3) * .1), r1 = r0 + 18 + hash2(i, 5) * 30;
    ctx.strokeStyle = c.turbo > 0 ? 'rgba(170,220,255,.7)' : 'rgba(255,255,255,.55)'; ctx.lineWidth = 1 + (i % 2); ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * .7); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * .7); ctx.stroke(); }
  ctx.restore(); }
/* ---------- item boxes ---------- */
function dashBoxesTick(dt) {
  for (const b of DASH.boxes) { b.t += dt; if (b.gone > 0) { b.gone -= dt; continue; }
    for (const r of DASH.racers) { if (r.st !== 'drive') continue; if (Math.hypot(r.cart.x - b.x, r.cart.y - b.y) > 1.9) continue;
      if (r.item) { if (r.human && !b.fullWarn) { b.fullWarn = true; banner('ITEM SLOT FULL', 'USE ' + dashItemName(r.item).toUpperCase() + ' FIRST', .8, '#c9d6ff'); } continue; }
      r.item = PU_BAG[Math.floor(Math.random() * PU_BAG.length)]; b.gone = 9; b.fullWarn = false; if (r.human) { Snd.play('pickup'); banner('GOT ' + PU[r.item].name.toUpperCase(), PU[r.item].desc.toUpperCase(), 1.2, PU[r.item].col); dashSyncCtl(); } break; } }
  if (DASH.blOn && itemsOn()) for (const it of DASH.blItems) { if (it.taken) continue; for (const r of DASH.racers) { const at = r.st === 'drive' ? r.cart : r.pos; if (Math.hypot(at.x - it.x, at.y - it.y) > 1.6 || r.item) continue;
      it.taken = true; r.item = 'bl:' + it.kind; if (r.human) { Snd.play('pickup'); banner('GOT ' + ITEMS[it.kind].name.toUpperCase(), 'BACK LOT ITEM', 1.2, ITEMS[it.kind].col); dashSyncCtl(); } break; } }
}
const dashItemName = k => k.startsWith('bl:') ? ITEMS[k.slice(3)].name : PU[k].name;
function dashItemWhen(k) { return k.startsWith('bl:') ? 'shot' : PU[k].when; }
function dashUseItem(r) { // ITEM button / I / L3
  if (!r || !r.item || DASH.count > 0) return false; const k = r.item, when = dashItemWhen(k);
  const shotReady = r.st === 'shot' && G.phase === 'aim' || !r.human && r.st === 'aim', driving = r.st === 'drive';
  if (when === 'drive' && !driving) { if (r.human) banner(PU[k].name.toUpperCase(), 'USE IT WHILE DRIVING', .9, '#c9d6ff'); return false; }
  if (when === 'shot' && !shotReady) { if (r.human) banner(dashItemName(k).toUpperCase(), 'USE IT WHEN YOU\'RE AT YOUR BALL', .9, '#c9d6ff'); return false; }
  r.item = null;
  if (k.startsWith('bl:')) { r.p.item = k.slice(3); if (r.human) activateItem(r.p); else { const q = k.slice(3); if (q === 'joint' || q === 'bud') r.p.hazy = 2; else if (q === 'focus') r.p.focus = 1; r.p.item = null; } }
  else if (k === 'turbo') { r.cart.turbo = 2.8; r.cart.boost = 1; r.cart.v = Math.max(r.cart.v, 8); dashBoostFx(r, true); if (r.human) banner('TURBO BATTERY!', 'SUPER BOOST + FULL TANK', .9, PU.turbo.col); }
  else if (k === 'sand') { r.cart.sand = 5.5; if (r.human) { Snd.play('kitem'); banner('SAND TIRES', 'ROUGH AND SAND DON\'T SLOW YOU · 5s', 1, PU.sand.col); } }
  else { r.shotItem = k; if (k === 'steady') r.p.dashSteady = true; EST = null; if (r.human) { Snd.play('kitem'); banner(PU[k].name.toUpperCase(), PU[k].desc.toUpperCase(), 1.1, PU[k].col); } }
  if (r.human) dashSyncCtl(); return true;
}
function dashOnLaunch(r, b) { // a committed shot spends the shot item, hit or miss
  if (r.shotItem === 'soft') b.soft = true; r.shotItem = null; r.p.dashSteady = false; }

/* ---------- CPU golfers ---------- */
function withPlayer(p, fn) { const save = { cur: G.cur, aim: G.aim, tgt: G.tgt, pm: G.puttMax, est: EST, cpu: G.cpu }; G.cur = G.players.indexOf(p);
  try { return fn(); } finally { G.cur = save.cur; G.aim = save.aim; G.tgt = save.tgt; G.puttMax = save.pm; EST = save.est; G.cpu = save.cpu; } }
function dashCpu(r, dt) {
  const c = r.cpu, p = r.p; r.t += dt;
  if (r.st === 'tee' || r.st === 'aim') {
    if (!c.plan) { c.plan = withPlayer(p, () => { defaultSetup(p); if (r.item && dashItemWhen(r.item) === 'shot' && Math.random() < .85) dashUseItem(Object.assign(r, { st: 'aim' })); const pl = planCPU0(p); pl.puttMax = G.puttMax; return pl; }); r.st = 'aim'; r.face = c.plan.yaw; c.wait = Math.max(c.wait || 0, .9 + Math.random() * .9); }
    c.wait -= dt; if (c.wait <= 0) { r.st = 'swing'; r.t = 0; r.lastStand = { x: r.pos.x, y: r.pos.y }; } return; }
  if (r.st === 'swing') { if (r.t >= .42 && !c.launched) { c.launched = true; const pl = c.plan;
      withPlayer(p, () => { p.club = pl.club; p.low = pl.low; G.puttMax = pl.puttMax || G.puttMax; G.tgt = pl.tgt; const kind = shotKind(p, pl.club, pl.tgt);
        p.prevX = p.x; p.prevY = p.y; p.prevLie = p.lie; const shot = resolveShot(p, kind, pl.execP, pl.execE, pl.yaw, false); r.ball = newBall(p.x, p.y); r.ball.putt = !!shot.putt; r.ball.trail = [];
        launchBall(r.ball, shot, wind()); dashOnLaunch(r, r.ball); p.strokes++; p.teed = true; if (kind === 'full' && p.hazy > 0) p.hazy--; if (kind === 'full') p.focus = 0; });
      r.st = 'flight'; r.t = 0; c.settle = 0; } return; }
  if (r.st === 'flight') { const b = r.ball; let acc = dt; while (acc > 1e-6) { const h = Math.min(acc, 1 / 120); stepBall(b, h, COURSE, null); acc -= h; if (b.mode === 'rest' || b.mode === 'cup' || b.t > 40) break; } if (b.t > 40) b.mode = 'rest';
    if (b.mode === 'rest' || b.mode === 'cup') { c.settle += dt; if (c.settle > .45) dashCpuSettle(r); } return; }
  if (r.st === 'walk') { if (dashWalk(r, dt)) { if (r.walk.then === 'cart') { r.st = 'enter'; r.t = 0; } else { r.st = 'tee'; c.plan = null; c.launched = false; c.wait = .4; } } return; }
  if (r.st === 'enter') { if (r.t > .55) { r.st = 'drive'; r.t = 0; r.cpu.driveT = 0; dashCpuRoute(r); } return; }
  if (r.st === 'exit') { if (r.t > .4) { r.pos = { x: r.cart.x + Math.cos(r.cart.yaw) * 1.1, y: r.cart.y - Math.sin(r.cart.yaw) * 1.1 }; dashWalkTo(r, p.x, p.y, 'ball'); } return; }
  if (r.st === 'drive') dashCpuDrive(r, dt);
}
function dashCpuSettle(r) { const p = r.p, b = r.ball, h = hole(); p.x = b.x; p.y = b.y; r.c = null;
  if (b.mode === 'cup') { p.holed = true; dashFinish(r); return; }
  const t = typeAt(p.x, p.y);
  if (t === T.OB) { p.strokes++; p.x = p.prevX; p.y = p.prevY; }
  else if (PENALTY(t)) { p.strokes++; const q = reliefSpot(COURSE, p.x, p.y); p.x = q[0]; p.y = q[1]; }
  p.lie = typeAt(p.x, p.y); if (p.lie === T.OB || PENALTY(p.lie)) p.lie = T.ROUGH;
  if (Math.hypot(h.pin[0] - p.x, h.pin[1] - p.y) < yd(.34) && p.strokes < PICKUP) { p.strokes++; p.holed = true; dashFinish(r); return; }
  if (p.strokes >= PICKUP) { p.strokes = PICKUP; p.holed = true; r.picked = true; dashFinish(r); return; }
  r.cpu.plan = null; r.cpu.launched = false; const g = r.lastStand || r.pos, dBall = Math.hypot(p.x - g.x, p.y - g.y), onG = p.lie === T.GREEN || p.lie === T.FRINGE; r.pos = { x: g.x, y: g.y };
  if (dBall < 28 || (onG && dBall < 60)) dashWalkTo(r, p.x, p.y, 'ball'); else if (Math.hypot(r.cart.x - g.x, r.cart.y - g.y) < 4) { r.st = 'enter'; r.t = 0; } else dashWalkTo(r, r.cart.x, r.cart.y, 'cart'); }
function dashPark(r) { // where to stop: by the ball, or at the green's edge
  const p = r.p; if (!NO_CART(typeAt(p.x, p.y))) { const F = norm(p.x - r.cart.x, p.y - r.cart.y), pin = hole().pin, side = (pin[0] - p.x) * F[1] - (pin[1] - p.y) * F[0] > 0 ? -1 : 1; return [p.x - F[0] * 2.2 + F[1] * 3.2 * side, p.y - F[1] * 2.2 - F[0] * 3.2 * side]; } // stop beside the ball, not behind it
  let best = null, bd = 1e9; for (let a = 0; a < 24; a++) for (let d = 4; d < 30; d += 1.5) { const x = p.x + Math.sin(a / 24 * 6.283) * d, y = p.y + Math.cos(a / 24 * 6.283) * d; if (NO_CART(typeAt(x, y))) continue; const sc = d + Math.hypot(x - r.cart.x, y - r.cart.y) * .15; if (sc < bd) { bd = sc; best = [x, y]; } break; } return best || [p.x, p.y - 8]; }
function routeTime(pts) { let s = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / 6));
    for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * (k + .5) / n, y = a[1] + (b[1] - a[1]) * (k + .5) / n, t = typeAt(x, y); s += d / n / (NO_CART(t) ? .8 : SURF_V[t] || 5); } } return s; }
function dashCpuRoute(r) { // direct vs path; stronger golfers weigh a detour to an item box against where their ball sits
  const c = r.cart, tgt = dashPark(r), P = dashPath(), a = nearestOnPath(P, c.x, c.y), b = nearestOnPath(P, tgt[0], tgt[1]);
  const direct = [[c.x, c.y], tgt]; let via = [[c.x, c.y], [a[0], a[1]]]; if (b[2] >= a[2]) { for (let i = a[2] + 1; i <= b[2]; i++) via.push(P[i]); } else { for (let i = a[2]; i > b[2]; i--) via.push(P[i]); } via.push([b[0], b[1]], tgt);
  let route = routeTime(direct) <= routeTime(via) ? direct : via, rt = routeTime(route);
  if (!r.item) { const lead = Math.min(...DASH.racers.map(q => pinDistP(q.p))), behind = pinDistP(r.p) - lead, willing = (r.cpu.skill - 5) * .9 + (behind > 15 ? 2.5 : 0);
    let best = null; for (const bx of DASH.boxes) { if (bx.gone > 0) continue; const alt = [[c.x, c.y], [bx.x, bx.y], tgt], extra = routeTime(alt) - rt; if (extra < willing && (!best || extra < best.e)) best = { e: extra, alt }; }
    if (best) { route = best.alt; } }
  r.cpu.route = route.slice(1); r.cpu.tgt = tgt; r.cpu.stuckT = 0; }
function dashCpuDrive(r, dt) { const c = r.cart, cp = r.cpu; if (!cp.route || !cp.route.length) dashCpuRoute(r);
  let w = cp.route[0]; const dw = Math.hypot(w[0] - c.x, w[1] - c.y); if (dw < (cp.route.length > 1 ? 4 : 1.5) && cp.route.length > 1) { cp.route.shift(); w = cp.route[0]; }
  const last = cp.route.length === 1, want = Math.atan2(w[0] - c.x, w[1] - c.y); let da = angDiff(want - c.yaw);
  for (const o of dashObstacles()) { const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy); if (d > 9) continue; const ang = angDiff(Math.atan2(dx, dy) - c.yaw); if (Math.abs(ang) < .5 && d < 7 + o.r) da += (ang > 0 ? -1 : 1) * .9 * (1 - d / (9 + o.r)); }
  const dist = Math.hypot(w[0] - c.x, w[1] - c.y), slow = last && dist < 9;
  if (c.boost == null) c.boost = 1; cp.boostOn = cp.boostOn ? c.boost > .15 && Math.abs(da) < .35 && dist > 25 : c.boost > .7 && Math.abs(da) < .12 && dist > 45 && Math.random() < dt * (1 + (cp.skill - 5) * .4);
  r.ctl = { gas: !slow || Math.abs(c.v) < 1.2 && dist > 1.6, brake: slow && c.v > 2.2, steer: clamp(da * 2.2, -1, 1), hb: Math.abs(da) > 1.1 && c.v > 6, boost: !!cp.boostOn && !slow };
  if (last && dist < 1.8 && Math.abs(c.v) < 1.6) { c.v = 0; r.st = 'exit'; r.t = 0; r.ctl = null; }
  if (r.item && dashItemWhen(r.item) === 'drive' && !last && dist > 45) { if (r.item === 'turbo' && Math.abs(da) < .2) dashUseItem(r); else if (r.item === 'sand' && [T.WASH, T.SAND, T.ROUGH, T.DESERT].includes(typeAt(c.x + Math.sin(c.yaw) * 8, c.y + Math.cos(c.yaw) * 8))) dashUseItem(r); }
  cp.driveT = (cp.driveT || 0) + dt; const dBall = Math.hypot(r.p.x - c.x, r.p.y - c.y);
  if ((c.stuck > .8 || cp.driveT > 30) && dBall < 45 || cp.driveT > 55) { c.v = 0; r.st = 'exit'; r.t = 0; r.ctl = null; cp.driveT = 0; return; } // can't get the cart there: park and walk
  if (c.stuck > 1.6) { dashRecover(r); dashCpuRoute(r); } }

/* ---------- camera ---------- */
function dashCam(dt) { const me = DASH.racers[G.cur], who = DASH.spect != null ? DASH.racers[DASH.spect] : me; if (!who) return;
  if (DASH.count > 0 && me.human) { /* the tee view */ }
  else if (who.st === 'drive' || who.st === 'enter' || who.st === 'exit') { const c = who.cart, F = [Math.sin(c.yaw), Math.cos(c.yaw)], g = gz(c.x, c.y), back = 7.4 + Math.max(0, c.v) * .18;
    const bst = (c.turbo > 0 ? 1 : c.boosting ? .6 : 0); Object.assign(camT, { x: c.x - F[0] * (back + bst * 1.6), y: c.y - F[1] * (back + bst * 1.6), z: g + 3.3, yaw: c.yaw, pitch: 12.5 * DEG, f: FOCAL * (1 - bst * .16) }); }
  else if (who.st === 'walk' && who.walk) { const yaw = Math.atan2(who.walk.x - who.pos.x, who.walk.y - who.pos.y), F = [Math.sin(yaw), Math.cos(yaw)], g = gz(who.pos.x, who.pos.y);
    Object.assign(camT, { x: who.pos.x - F[0] * 6.2, y: who.pos.y - F[1] * 6.2, z: g + 2.6, yaw, pitch: 10 * DEG, f: FOCAL }); }
  else if ((DASH.spect != null || !who.human) && (who.st === 'flight' || who.st === 'aim' || who.st === 'swing' || who.st === 'tee')) { const b = who.st === 'flight' ? who.ball : { x: who.p.x, y: who.p.y }, h = hole(), yaw = Math.atan2(h.pin[0] - b.x, h.pin[1] - b.y), F = [Math.sin(yaw), Math.cos(yaw)], g = gz(b.x, b.y);
    Object.assign(camT, { x: b.x - F[0] * 16, y: b.y - F[1] * 16, z: g + 6.5 + Math.max(0, (b.z || g) - g) * .5, yaw, pitch: 15 * DEG, f: FOCAL }); }
  const k = 1 - Math.exp(-dt * 5); cam.x = lerp(cam.x, camT.x, k); cam.y = lerp(cam.y, camT.y, k); cam.z = lerp(cam.z, camT.z, k); cam.pitch = lerp(cam.pitch, camT.pitch, k); cam.f = lerp(cam.f || FOCAL, camT.f || FOCAL, k); cam.yaw += angDiff(camT.yaw - cam.yaw) * Math.min(1, k * 1.2); }
function dashSpectate(dt) { // after you hole out: watch whoever is closest to finishing, fast-forwarded
  const left = DASH.racers.filter(r => r.finish == null); if (!left.length) return; if (DASH.spect == null || DASH.racers[DASH.spect].finish != null) { left.sort((a, b) => pinDistP(a.p) - pinDistP(b.p)); DASH.spect = left[0].i; }
  G.phase = 'ddone'; G.speed = G.ff ? 6 : 3; }

/* ---------- end of hole / results ---------- */
function dashRank(rs) { return rs.slice().sort((a, b) => { const fa = a.finish != null && !a.picked, fb = b.finish != null && !b.picked; if (fa !== fb) return fa ? -1 : 1;
  if (fa) return adjT(a) - adjT(b); return (a.p.strokes - b.p.strokes) || (pinDistP(a.p) - pinDistP(b.p)); }); }
function dashEndHole() { DASH.done = true; G.speed = 1; G.phase = 'ddone'; const rank = dashRank(DASH.racers);
  rank.forEach(r => { const k = r.p.name, rec = DASH.totals[k] || (DASH.totals[k] = { name: k, col: r.col, human: r.human, el: 0, st: 0, adj: 0, dnf: 0, holes: [] }); const fin = r.finish != null && !r.picked;
    const el = fin ? r.finish : DASH.limit; rec.el += el; rec.st += r.p.strokes; rec.adj += el + STROKE_S * r.p.strokes + (fin ? 0 : 60); rec.dnf += fin ? 0 : 1; rec.holes.push({ fin, el, st: r.p.strokes, adj: el + STROKE_S * r.p.strokes }); });
  setTimeout(() => dashResults(rank), 1300); }
function dashResults(rank) {
  const last = DASH.hi >= DASH.holes.length - 1, cup = DASH.mode === 'cup', h = hole(), first = rank[0], firstIn = DASH.racers.filter(r => r.finish != null && !r.picked).sort((a, b) => a.finish - b.finish)[0];
  const rows = rank.map((r, i) => { const fin = r.finish != null && !r.picked; return `<tr class="${r.human ? 'me' : ''}"><td>${fin && i < 3 ? `<img class="pmed" src="ui/medals/shaded_medal${[1, 3, 2][i]}.png" alt="${['Gold', 'Silver', 'Bronze'][i]}">` : `<b>${fin ? i + 1 : '—'}</b>`}</td><td><i class="dot" style="background:${r.col}"></i>${esc(r.p.name)}</td><td>${fin ? fmtT(r.finish) : 'DNF'}</td><td>${r.p.strokes}</td><td><b>${fin ? fmtT(adjT(r)) : '—'}</b></td></tr>`; }).join('');
  const note = firstIn && firstIn !== first ? `<p class="dnote">${esc(firstIn.p.name)} was first in the cup at ${fmtT(firstIn.finish)}, but ${firstIn.p.strokes} strokes made it ${fmtT(adjT(firstIn))}. ${esc(first.p.name)} wins on adjusted time.</p>` : '';
  let tot = ''; if (cup) { const T2 = Object.values(DASH.totals).sort((a, b) => (a.dnf - b.dnf) || a.adj - b.adj);
    tot = `<h3>Cup after ${DASH.hi + 1} of ${DASH.holes.length}</h3><table class="dtab"><tr><th></th><th>Golfer</th><th>Time</th><th>Strokes</th><th>Adjusted</th></tr>${T2.map((t, i) => `<tr class="${t.human ? 'me' : ''}"><td><b>${i + 1}</b></td><td><i class="dot" style="background:${t.col}"></i>${esc(t.name)}</td><td>${fmtT(t.el)}</td><td>${t.st}</td><td><b>${fmtT(t.adj)}</b>${t.dnf ? ' <small>+DNF</small>' : ''}</td></tr>`).join('')}</table>`; }
  $('#dashRes').innerHTML = `<div class="plate box"><div class="advBanner"><span>${esc(h.name)} · ${cup ? 'Hole ' + (DASH.hi + 1) : 'Quick Race'}</span></div><p class="dsub">Adjusted time = elapsed + 30s per stroke. Lowest wins.</p>
    <table class="dtab"><tr><th></th><th>Golfer</th><th>Elapsed</th><th>Strokes</th><th>Adjusted</th></tr>${rows}</table>${note}${tot}
    <div class="row">${cup && !last ? '<button class="btn" id="dNext">Next hole ▶</button>' : '<button class="btn" id="dAgain">Race again</button>'}<button class="btn alt" id="dQuit">Title</button></div></div>`;
  $('#ovDash').classList.add('on'); Snd.play(first.human ? 'winner' : 'par'); setTimeout(() => Snd.play('medal'), 450);
  const nx = $('#dNext'), ag = $('#dAgain'); if (nx) nx.onclick = () => { $('#ovDash').classList.remove('on'); DASH.hi++; dashStartHole(); };
  if (ag) ag.onclick = () => { $('#ovDash').classList.remove('on'); const me = DASH.racers.find(r => r.human); startDash([{ name: (me || DASH.racers[0]).p.name, human: true, num: 1 }], DASH.mode, DASH.blOn); };
  $('#dQuit').onclick = () => { $('#ovDash').classList.remove('on'); dashExit(); show('title'); };
  DASH.lastRank = rank.map(r => ({ name: r.p.name, finish: r.finish, strokes: r.p.strokes, adj: adjT(r), picked: r.picked })); DASH.lastFirstIn = firstIn ? firstIn.p.name : null;
}
function dashExit() { DASH.on = false; G.mode = null; G.speed = 1; document.body.classList.remove('dash'); $('#dashHud').hidden = true; $('#dashCtl').hidden = true; }

/* ---------- drawing (inside drawWorld's depth-sorted list) ---------- */
function dashVis(add) {
  const cur = G.cur;
  for (const r of DASH.racers) { const c = r.cart, inCart = r.st === 'drive' || r.st === 'enter' && r.t > .3 || r.st === 'exit' && r.t < .2;
    add({ k: 'dash', x: c.x, y: c.y, draw: p => dashDrawCart(r, p, inCart) });
    const shotMe = r.i === cur && r.human && ['aim', 'power', 'return', 'swing', 'flight', 'result'].includes(G.phase);
    if (!inCart && !shotMe && r.finish == null) { const at = r.st === 'walk' || r.st === 'exit' || r.st === 'enter' ? r.pos : r.st === 'tee' || r.st === 'aim' || r.st === 'swing' || r.st === 'flight' ? { x: r.p.x - Math.sin(r.face || 0) * .55 + Math.cos(r.face || 0) * .5, y: r.p.y - Math.cos(r.face || 0) * .55 - Math.sin(r.face || 0) * .5 } : r.pos;
      add({ k: 'dash', x: at.x, y: at.y, draw: p => dashDrawGolfer(r, p) }); }
    // balls: each golfer's own colour; the player's ball in flight is drawn by the normal pipeline
    if (r.finish == null) { if (r.human && r.i === cur && (G.phase === 'flight' || G.phase === 'result')) continue;
      const b = r.st === 'flight' ? r.ball : { x: r.p.x, y: r.p.y, z: null }; add({ k: 'dash', x: b.x, y: b.y, draw: p => dashDrawBall(r, b, p) }); } }
  for (const b of DASH.boxes) if (b.gone <= 0) add({ k: 'dash', x: b.x, y: b.y, draw: p => dashDrawBox(b, p) });
  if (DASH.blOn && itemsOn()) for (const it of DASH.blItems) if (!it.taken) add({ k: 'dash', x: it.x, y: it.y, draw: p => { const im = IIMG[ITEMS[it.kind].img]; if (!im || !im.complete) return; const s = Math.max(6, Math.round(.7 * p.s)), bob = Math.round(Math.sin(performance.now() / 300 + it.x) * s * .08); ctx.drawImage(im, Math.round(p.x - s / 2), Math.round(p.y - s - bob), s, s); } });
}
function dashDrawCart(r, p, inCart) { const c = r.cart; if (p.z < 5.5 && G.phase !== 'dash') return; const fade = G.phase !== 'dash' && G.phase !== 'ddone' && p.z < 11; if (fade) ctx.globalAlpha = .4;
  const SD = inCart && SEATED && SEATED.golfers[r.p.name]; if (SD && SD.img) { const F = [Math.sin(c.yaw), Math.cos(c.yaw)], Rr = [F[1], -F[0]], fx = F[0] * B.r[0] + F[1] * B.r[1], fz = F[0] * B.d[0] + F[1] * B.d[1];
    const v = Math.abs(fz) > Math.abs(fx) * 1.15 ? (fz > 0 ? 2 : 0) : (fx > 0 ? 1 : 3), a = proj(c.x - Rr[0] * .3 - F[0] * .1, c.y - Rr[1] * .3 - F[1] * .1, gz(c.x, c.y) + .3);
    if (a) { const k = a.s * SEATED.heightM / SD.ch, w = Math.round(SD.cw * k), h = Math.round(SD.ch * k); if (h >= 3) ctx.drawImage(SD.img, v * SD.cw, 0, SD.cw, SD.ch, Math.round(a.x - w / 2), Math.round(a.y - h), w, h); } }
  drawCart3D({ x: c.x, y: c.y, yaw: c.yaw, v: 0 }, p); ctx.globalAlpha = 1; if (c.turbo > 0 || c.boosting) dashFlames(r, c);
  const roof = proj(c.x, c.y, gz(c.x, c.y) + CART.h + .25); if (!roof) return; const s = Math.max(3, Math.round(roof.s * .32));
  ctx.fillStyle = '#17121f'; ctx.fillRect(Math.round(roof.x) - 1, Math.round(roof.y) - s * 2, 2, s * 2); ctx.fillStyle = r.col; ctx.fillRect(Math.round(roof.x) + 1, Math.round(roof.y) - s * 2, s * 2, s); // team pennant
  if (inCart && !(SEATED && SEATED.golfers[r.p.name])) { const W_ = LOTSPR && LOTSPR.walk[r.p.name]; if (W_ && W_.img) { const seat = proj(c.x, c.y, gz(c.x, c.y) + CART.seat - .2); if (!seat) return; const k = seat.s / 26.1, cw = W_.cw, ch = W_.ch, f = 3;
      const sh = Math.round(ch * .58); ctx.drawImage(W_.img, f * cw, 3 * ch, cw, sh, Math.round(seat.x - W_.pivot[0] * k), Math.round(seat.y - W_.sit[f].pelvis[1] * k), Math.round(cw * k), Math.round(sh * k)); } }
  if (c.turbo > 0 && Math.random() < .7) emit(c.x - Math.sin(c.yaw) * 1.3, c.y - Math.cos(c.yaw) * 1.3, gz(c.x, c.y) + .3, (Math.random() - .5), (Math.random() - .5), .3, .35, .1, Math.random() < .5 ? '#7ae06a' : '#ffffff', 0);
}
function dashDrawGolfer(r, p) { const W_ = LOTSPR && LOTSPR.walk[r.p.name];
  if ((r.st === 'swing' || r.st === 'aim' || r.st === 'tee' || r.st === 'flight') && FRONT_SWING) { const fg = FRONT_SWING.golfers.find(g => g.name === r.p.name), im = FS_IMG[r.p.name];
    if (fg && !im && !FS_IMG['_' + r.p.name]) { FS_IMG['_' + r.p.name] = 1; const i2 = new Image(); i2.onload = () => { FS_IMG[r.p.name] = i2; }; i2.src = 'sprites/' + fg.sheet; }
    if (fg && im) { const ms = r.st === 'swing' ? r.t * 1000 : r.st === 'flight' ? 2000 : 0; let i = 0, acc = 0; if (ms > 0) { for (i = 0; i < fg.frames.length - 1; i++) { acc += fg.frames[i].durationMs; if (ms < acc) break; } }
      const f = fg.frames[i], pv = FRONT_SWING.pivot, k = p.s * MPF * 1.0; if (f.height * k < 3) return; ctx.drawImage(im, f.x, f.y, f.width, f.height, Math.round(p.x - pv.x * k), Math.round(p.y - pv.y * k), Math.round(f.width * k), Math.round(f.height * k)); return; } }
  if (W_ && W_.img) { const rel = angDiff((r.face || 0) - cam.yaw), row = Math.abs(rel) < .7 ? 2 : Math.abs(rel) > 2.4 ? 0 : 1, flip = row === 1 && rel < 0, fr = r.walking ? Math.floor((r.stepT || 0) / .135) % 4 : 0, k = p.s / 26.1, cw = W_.cw, ch = W_.ch;
    if (ch * k < 3) return; ctx.save(); if (flip) { ctx.translate(Math.round(p.x) * 2, 0); ctx.scale(-1, 1); } ctx.drawImage(W_.img, fr * cw, row * ch, cw, ch, Math.round(p.x - W_.pivot[0] * k), Math.round(p.y - W_.pivot[1] * k), Math.round(cw * k), Math.round(ch * k)); ctx.restore(); return; }
  billGolfer(SPR[r.p.name], p); }
function dashDrawBall(r, b, p) { const air = b.z != null && b.z - gz(b.x, b.y) > .05, q = air ? proj(b.x, b.y, b.z) : p; if (!q) return; const d = Math.max(2, Math.round(BALL_D * q.s)), x = Math.round(q.x - d / 2), y = Math.round(q.y - d);
  if (!air) { ctx.fillStyle = 'rgba(40,10,30,.5)'; ctx.fillRect(x, Math.round(p.y) - 1, d, 1); } ctx.fillStyle = r.col; ctx.fillRect(x, y, d, d); ctx.fillStyle = '#fff'; if (d >= 3) ctx.fillRect(x, y, 1, 1);
  if (!air && p.z > 12) { const by = Math.round(p.y) - 9 - (Math.floor(performance.now() / 300) % 2); ctx.fillStyle = '#17121f'; ctx.fillRect(Math.round(p.x) - 3, by - 1, 7, 5); ctx.fillStyle = r.col; ctx.fillRect(Math.round(p.x) - 2, by, 5, 2); ctx.fillRect(Math.round(p.x) - 1, by + 2, 3, 1); ctx.fillRect(Math.round(p.x), by + 3, 1, 1); } }
function dashDrawBox(b, p) { const s = Math.max(4, Math.round(.95 * p.s)), bob = Math.round(Math.sin(b.t * 3 + b.ph) * s * .12), x = Math.round(p.x - s / 2), y = Math.round(p.y - s * 1.35 - bob), spin = (b.t * 1.6 + b.ph) % 1, w = Math.max(2, Math.round(s * (.55 + .45 * Math.abs(Math.cos(spin * Math.PI)))));
  ctx.fillStyle = 'rgba(40,10,30,.35)'; ctx.fillRect(Math.round(p.x - s * .45), Math.round(p.y) - 1, Math.round(s * .9), 2);
  const hue = Math.floor(b.t * 4 + b.ph * 3) % 4, cols = ['#ff4a3a', '#3fa0ff', '#ffd23f', '#7ae06a'], cx = Math.round(p.x - w / 2);
  ctx.fillStyle = '#17121f'; ctx.fillRect(cx - 1, y - 1, w + 2, s + 2); ctx.fillStyle = cols[hue]; ctx.fillRect(cx, y, w, s); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(cx, y, w, Math.max(1, Math.round(s * .18)));
  if (s >= 8 && w > s * .6) { ctx.fillStyle = '#fff'; const u = Math.max(1, Math.round(s / 8)), qx = Math.round(p.x) - u, qy = y + Math.round(s * .2); ctx.fillRect(qx - u, qy, u * 3, u); ctx.fillRect(qx + u * 2, qy + u, u, u); ctx.fillRect(qx + u, qy + u * 2, u, u); ctx.fillRect(qx, qy + u * 3, u, u); ctx.fillRect(qx, qy + u * 5, u, u); } }

/* ---------- HUD + controls ---------- */
const dashHold = { gas: false, brake: false, l: false, r: false, hb: false, boost: false }, padDash = { gas: false, brake: false, hb: false, steer: 0, boost: false }, dashTouch = { on: false, id: null, steer: 0, x: 0, y: 0 };
function dashHud() { if (!DASH.on) return; const me = DASH.racers[G.cur]; if (!me) return; const el = $('#dashHud');
  if (DASH.count > 0) { const n = Math.ceil(DASH.count); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const s = 1 + (DASH.count % 1) * .6; ctx.translate(W / 2, OY + PH * .6); ctx.scale(s, s); chunk(String(n), 0, -20, 44, '#ffd23f'); ctx.restore(); }
  // minimap with every golfer, ball and item box
  try { const C = COURSE, pt = isPort(), M_ = pt ? { mm: C.mm, mw: C.mmW, mh: C.mmH } : C.mmBig, mw = M_.mw, mh = M_.mh, mx = W - 6 - mw, my = pt ? (() => { const st = $('#stage').getBoundingClientRect(), ur = $('#hud .ur').getBoundingClientRect(), u = st.width / W; return Math.round((Math.max(ur.bottom, st.top + 110) - st.top) / u) + 6; })() : OY + 56, sc = mw / (C.tw / TPM); if (G.phase !== 'aim' || pinFar()) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); plate(mx - 2, my - 2, mw + 4, mh + 4); ctx.drawImage(M_.mm, mx, my); const P2 = (x, y) => [Math.round(mx + (x - C.x0) * sc), Math.round(my + mh - (y - C.y0) * sc)];
      for (const b of DASH.boxes) if (b.gone <= 0) { const [a, c] = P2(b.x, b.y); ctx.fillStyle = '#fff'; ctx.fillRect(a - 1, c - 1, 2, 2); }
      const pin = hole().pin, [px, py] = P2(pin[0], pin[1]); ctx.fillStyle = '#ff3a1a'; ctx.fillRect(px, py - 4, 1, 4); ctx.fillRect(px + 1, py - 4, 2, 2);
      for (const r of DASH.racers) { const [bx, by] = P2(r.p.x, r.p.y); ctx.fillStyle = r.col; if (r.finish == null) ctx.fillRect(bx - 1, by - 1, 2, 2);
        const at = r.st === 'drive' || r.st === 'enter' ? r.cart : r.st === 'walk' || r.st === 'exit' ? r.pos : null; if (at) { const [cx, cy] = P2(at.x, at.y); ctx.fillStyle = '#17121f'; ctx.fillRect(cx - 2, cy - 2, 5, 5); ctx.fillStyle = r.col; ctx.fillRect(cx - 1, cy - 1, 3, 3); } } } } catch (e) { }
  // standings (page element, updated a few times a second)
  DASH.radarT = (DASH.radarT || 0) + 1; if (DASH.radarT % 6) { if (DASH.radarT % 2 === 0) dashSyncCtl(); return; }
  const rk = dashRank(DASH.racers), stName = r => r.finish != null ? (r.picked ? 'PICKED UP' : 'IN · ' + fmtT(r.finish)) : r.st === 'drive' ? 'DRIVING' : r.st === 'walk' || r.st === 'exit' || r.st === 'enter' ? 'ON FOOT' : r.st === 'flight' || (r.human && G.phase === 'flight') ? 'BALL IN AIR' : (r.p.lie === T.GREEN ? 'ON GREEN' : 'LINING UP');
  const rows = rk.map((r, i) => `<div class="dr${r.human ? ' me' : ''}"><i style="background:${r.col}"></i><b>${i + 1}</b><span>${esc(r.p.name)}</span><em>${stName(r)}</em><u>${fmtT0(adjT(r))}</u></div>`).join('');
  const mine = `<div class="dme"><div><small>ELAPSED</small><b>${fmtT(me.finish != null ? me.finish : DASH.t)}</b></div><div><small>STROKES</small><b>${me.p.strokes}</b></div><div><small>ADJUSTED</small><b>${fmtT(adjT(me))}</b></div></div>`;
  const left = Math.max(0, DASH.limit - DASH.t), lim = left < 60 ? `<div class="dlim">TIME LIMIT ${fmtT0(left)}</div>` : '';
  const html = mine + lim + `<div class="dstand">${rows}</div>`; if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
  dashSyncCtl(); }
function dashSyncCtl() { const me = DASH.on && DASH.racers[G.cur]; const ctl = $('#dashCtl'); if (!ctl) return; const driving = !!(me && me.human && me.st === 'drive' && G.phase === 'dash');
  ctl.hidden = !driving; document.body.classList.toggle('dashDrive', driving);
  const b = $('#bItem'); if (me && me.human && DASH.on) { if (me.item) { const k = me.item, bl = k.startsWith('bl:'), src = bl ? 'sprites/items/' + ITEMS[k.slice(3)].img + '.png' : puIcon(k); b.hidden = false; if (b.dataset.k !== k) { b.dataset.k = k; b.querySelector('img').src = src; b.title = dashItemName(k); }
      const ok = dashItemWhen(k) === 'drive' ? driving : G.phase === 'aim'; b.disabled = !ok; b.querySelector('b').textContent = ok ? 'USE' : dashItemWhen(k) === 'drive' ? 'DRIVE' : 'AT BALL'; }
    else { b.hidden = true; b.dataset.k = ''; }
    const ib = $('#dItem'); if (ib) { ib.hidden = !me.item; if (me.item) { const k = me.item; ib.querySelector('img').src = k.startsWith('bl:') ? 'sprites/items/' + ITEMS[k.slice(3)].img + '.png' : puIcon(k); ib.disabled = dashItemWhen(k) !== 'drive'; } }
    const ex = $('#dExit'); if (ex) ex.disabled = !(driving && Math.abs(me.cart.v) < 1.6);
    const tb = $('#dTurbo'); if (tb) { const c = me.cart, b = c.turbo > 0 ? 1 : c.boost == null ? 1 : c.boost; tb.style.setProperty('--b', (b * 100).toFixed(0) + '%'); tb.classList.toggle('hot', c.turbo > 0 || !!c.boosting); tb.classList.toggle('low', b < .05); } }
}
function dashKey(e, down) { // keyboard while driving / walking
  if (!DASH.on || G.phase !== 'dash') return false; keys[e.key] = down; if (e.key.startsWith('Arrow') || e.key === ' ' || e.key === 'Shift') e.preventDefault();
  if (down) { const me = DASH.racers[G.cur]; if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') dashPress(); else if (e.key === 'i' || e.key === 'I') dashUseItem(me); else if ((e.key === 'r' || e.key === 'R') && me.st === 'drive') dashRecover(me); else if (e.key === 'Escape') { if (paused) closeOv(); else openMenu(); } }
  return true; }
function dashBind() {
  const bindHold = (id, k) => { const el = $(id); if (!el) return; const on = e => { e.preventDefault(); dashHold[k] = true; el.classList.add('on'); }, off = () => { dashHold[k] = false; el.classList.remove('on'); };
    el.addEventListener('pointerdown', on); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => el.addEventListener(ev, off)); };
  bindHold('#dGas', 'gas'); bindHold('#dBrake', 'brake'); bindHold('#dLeft', 'l'); bindHold('#dRight', 'r'); bindHold('#dHb', 'hb'); bindHold('#dTurbo', 'boost');
  // touch steering: hold anywhere on the course and the cart drives toward your thumb; let go to coast
  const st = $('#stage'), dot = $('#steerDot'), upd = e => { const b = st.getBoundingClientRect(); dashTouch.x = e.clientX - b.left; dashTouch.y = e.clientY - b.top; dashTouch.steer = clamp((e.clientX - (b.left + b.width / 2)) / (b.width * .28), -1, 1); dot.style.transform = `translate(${dashTouch.x}px,${dashTouch.y}px) rotate(${dashTouch.steer * 60}deg)`; };
  st.addEventListener('pointerdown', e => { if (!(DASH.on && G.phase === 'dash' && DASH.racers[G.cur] && DASH.racers[G.cur].st === 'drive')) return; if (e.target.closest('button,#dashCtl,#topbtns,.ov')) return; dashTouch.on = true; dashTouch.id = e.pointerId; try { st.setPointerCapture(e.pointerId); } catch (x) { } upd(e); dot.hidden = false; e.preventDefault(); });
  st.addEventListener('pointermove', e => { if (dashTouch.on && e.pointerId === dashTouch.id) upd(e); });
  const end = e => { if (e.pointerId !== dashTouch.id) return; dashTouch.on = false; dashTouch.id = null; dashTouch.steer = 0; dot.hidden = true; }; ['pointerup', 'pointercancel'].forEach(ev => st.addEventListener(ev, end));
  $('#dExit').onclick = () => dashPress(); $('#dItem').onclick = () => dashUseItem(DASH.racers[G.cur]); $('#dReset').onclick = () => { const me = DASH.racers[G.cur]; if (me && me.st === 'drive') dashRecover(me); };
  $('#dashBtn').onclick = () => { Snd.play('hapSel'); $('#ovDashSetup').classList.add('on'); };
  $('#playBtn').addEventListener('click', () => { dashSelect = false; pracSelect = false; if (setupC === 0) setupC = 3; }, true);
  $('#dsQuick').onclick = () => dashPick('quick'); $('#dsCup').onclick = () => dashPick('cup'); $('#dsBack').onclick = () => { Snd.play('back'); $('#ovDashSetup').classList.remove('on'); };
}
function dashPick(mode) { Snd.play('ui'); $('#ovDashSetup').classList.remove('on'); const bl = !!$('#dsBL').checked; DASH.pendingMode = mode; DASH.pendingBL = bl; dashSelect = true; setupH = 1; setupC = 0; openSelect(); }
let dashSelect = false, pracSelect = false;
document.addEventListener('DOMContentLoaded', () => { try { dashBind(); } catch (e) { console.warn(e); } });
if (document.readyState !== 'loading') { try { dashBind(); } catch (e) { } }

}
