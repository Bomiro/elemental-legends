import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ================= Config ================= */
const GAME_VERSION = '3.2.0'; // Round 22
const BOOT_AT = performance.now();
type ElementId = 'water' | 'earth' | 'fire' | 'air' | 'spirit';
/* Round 15: fifth playable element «الروح» (unlockable). CORE_ELS are the
   original four (story ladder / boss cycle / tournament rotation); spirit
   is neutral in the advantage cycle and purifies status instead. */
const CORE_ELS: ElementId[] = ['water', 'earth', 'fire', 'air'];
const ALL_ELS: ElementId[] = [...CORE_ELS, 'spirit'];
interface ElementDef {
  id: ElementId; ar: string; title: string; role: string;
  color: number; colorCss: string; soft: number; model: string; height: number;
  speed: number; power: number; hp: number; beats: ElementId;
  recolor: [string, number][]; icon: string; lightName: string; heavyName: string;
}
const ICONS: Record<ElementId, string> = {
  water: '<svg viewBox="0 0 24 24" fill="#4fc3f7"><path d="M12 2.5c3.5 4.6 6.5 8.3 6.5 11.5a6.5 6.5 0 1 1-13 0C5.5 10.8 8.5 7.1 12 2.5z"/><path d="M9 14.5a3.2 3.2 0 0 0 3 3.4" stroke="#e1f5fe" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>',
  earth: '<svg viewBox="0 0 24 24" fill="#8bc34a"><path d="M3 20L9.5 6l3.5 5L15.5 8 21 20z"/><path d="M9.5 6l1.8 5.2L8 13z" fill="#c5e1a5"/></svg>',
  fire: '<svg viewBox="0 0 24 24" fill="#ff7043"><path d="M12 2c1.2 4.5-4.5 6.8-4.5 11a4.8 4.8 0 0 0 9.6 0c0-2.2-1.1-3.9-2.3-5.6-.3 1.4-1.1 2.3-2.2 2.9C13.4 7.6 13.2 4.4 12 2z"/><path d="M12 21.5a3 3 0 0 1-3-3c0-1.8 1.6-2.8 3-4.6 1.4 1.8 3 2.8 3 4.6a3 3 0 0 1-3 3z" fill="#ffca28"/></svg>',
  air: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff59d" stroke-width="2.3" stroke-linecap="round"><path d="M3 8h10a3 3 0 1 0-3-3"/><path d="M2 13h14a3 3 0 1 1-3 3"/><path d="M4 18h7"/></svg>',
  spirit: '<svg viewBox="0 0 24 24" fill="none" stroke="#b388ff" stroke-width="2"><ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(-24 12 12)"/><circle cx="12" cy="12" r="3.4" fill="#64ffda" stroke="none"/><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3" stroke="#64ffda" stroke-linecap="round"/></svg>',
};
/* Colorblind-safe element shapes (Round 12): identity never relies on color alone */
const EL_SHAPE: Record<ElementId, string> = { water: '●', earth: '▲', fire: '◆', air: '■', spirit: '✦' };
const shapeTag = (el: ElementId) => settings.shapes ? `<span class="elShape" aria-hidden="true">${EL_SHAPE[el]}</span>` : '';
const ELEMENTS: Record<ElementId, ElementDef> = {
  water: { id: 'water', ar: 'الماء', title: 'سيدة الماء', role: 'موجات دافعة وشفاء الطاقة', color: 0x2196f3, colorCss: '#4fc3f7', soft: 0xb3e5fc, model: 'models/water.glb?v=4', height: 1.72, speed: 5.4, power: 0.95, hp: 100, beats: 'fire',
    recolor: [['outfit', 0x1565c0], ['shoes', 0x0d47a1], ['hair', 0x263238]], icon: ICONS.water, lightName: 'سوط الماء', heavyName: 'الموجة العاتية' },
  earth: { id: 'earth', ar: 'الأرض', title: 'سيد الأرض', role: 'صخور ثقيلة وضرر هائل', color: 0x689f38, colorCss: '#9ccc65', soft: 0xd7ccc8, model: 'models/earth.glb?v=4', height: 1.92, speed: 4.6, power: 1.18, hp: 118, beats: 'water',
    recolor: [['wrapper', 0x33691e], ['drape', 0x4e342e], ['briefs', 0x3e2723], ['beaded', 0xffb300], ['sandal', 0x4e342e]], icon: ICONS.earth, lightName: 'رمي الصخور', heavyName: 'ثوران الصخور' },
  fire: { id: 'fire', ar: 'النار', title: 'سيد النار', role: 'كرات نار وانفجارات', color: 0xf4511e, colorCss: '#ff8a65', soft: 0xffccbc, model: 'models/fire.glb?v=4', height: 1.9, speed: 5.1, power: 1.1, hp: 104, beats: 'air',
    recolor: [['singlet', 0xb71c1c], ['shorts fabric', 0x4a148c], ['gloves', 0xe65100], ['sneaker leather', 0xbf360c]], icon: ICONS.fire, lightName: 'كرة النار', heavyName: 'الانفجار الناري' },
  air: { id: 'air', ar: 'الهواء', title: 'سيد الهواء', role: 'سرعة وإعصار وقفز مزدوج', color: 0xf9a825, colorCss: '#fff59d', soft: 0xfffde7, model: 'models/air.glb?v=4', height: 1.8, speed: 6.2, power: 0.88, hp: 94, beats: 'earth',
    recolor: [['outfit', 0xf9a825], ['hair', 0x212121]], icon: ICONS.air, lightName: 'شفرة الريح', heavyName: 'الإعصار' },
  /* Spirit reuses the Oracle (air) realistic model with a spirit material
     variant — no extra download; disclosed in the round report. */
  spirit: { id: 'spirit', ar: 'الروح', title: 'حارس الروح', role: 'إسقاط روحي وتطهير الحالات — محايد ضد العناصر', color: 0x7c4dff, colorCss: '#b388ff', soft: 0xd1c4e9, model: 'models/air.glb?v=4', height: 1.84, speed: 5.8, power: 1.0, hp: 102, beats: 'spirit',
    recolor: [['outfit', 0x4527a0], ['hair', 0xe8eaf6]], icon: ICONS.spirit, lightName: 'شرارة الروح', heavyName: 'موجة التطهير' },
};
const ARENA_R = 15.5;
const $ = (id: string) => document.getElementById(id)!;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rand = (a: number, b: number) => a + Math.random() * (b - a);
/* Persistent settings (versioned) */
interface Settings { btnScale: number; btnOpacity: number; camSens: number; music: number; sfx: number; ambient: number; lockOn: boolean; bloom: boolean; reduceFlash: boolean; bigHud: boolean; showFps: boolean; padDeadzone: number; padVibrate: boolean; layout: Record<string, { x: number; y: number }>; tutorialSeen: boolean; qualityMode: 'auto' | 'high' | 'balanced' | 'perf'; fpsCap30: boolean;
  /* Round 12 accessibility + minimal fight text (default: text must never cover the opponent) */
  fightText: 'minimal' | 'full' | 'hidden'; fsLandscape: boolean; captions: boolean; blockHold: boolean; shakeAmt: number; flashAmt: number; shapes: boolean; audioMixV: number;
  /* Round 18 readability + fighter voice */
  colorMode: 'normal' | 'deuter' | 'protan' | 'tritan'; highContrast: boolean; bigDmg: boolean; reduceMotion: boolean; voiceVol: number; barkCaptions: boolean;
  /* Round 19 battery/thermal saver preset */ batterySaver: boolean;
  /* Round 21 haptics depth */ hapticAmt: number;
  /* Round 22 language: Arabic default, English toggle (per profile) */ lang: 'ar' | 'en' }
const settings: Settings = Object.assign(
  { btnScale: 1.15, btnOpacity: 0.94, camSens: 1, music: 0.45, sfx: 1, ambient: 0.5, lockOn: true, bloom: true, reduceFlash: false, bigHud: false, showFps: false, padDeadzone: 0.18, padVibrate: true, layout: {}, tutorialSeen: false, qualityMode: 'auto', fpsCap30: false, fightText: 'minimal', fsLandscape: true, captions: true, blockHold: true, shakeAmt: 1, flashAmt: 1, shapes: true, audioMixV: 2, colorMode: 'normal', highContrast: false, bigDmg: false, reduceMotion: false, voiceVol: 0.8, barkCaptions: true, batterySaver: false, hapticAmt: 1, lang: 'ar' },
  (() => { try { return JSON.parse(localStorage.getItem('el-settings-v2') || '{}'); } catch { return {}; } })(),
);
function saveSettings() { try { localStorage.setItem('el-settings-v2', JSON.stringify(settings)); } catch { /* ignore */ } }
/* Round 18 colorblind palettes: element identity also rides on shape+name,
   these swap the hues for deuteranopia/protanopia/tritanopia-safe sets. */
const EL_PALETTES: Record<Settings['colorMode'], Record<ElementId, string> | null> = {
  normal: null,
  deuter: { water: '#56B4E9', earth: '#009E73', fire: '#D55E00', air: '#F0E442', spirit: '#CC79A7' },
  protan: { water: '#0072B2', earth: '#009E73', fire: '#E69F00', air: '#F0E442', spirit: '#CC79A7' },
  tritan: { water: '#009E73', earth: '#56B4E9', fire: '#D55E00', air: '#E69F00', spirit: '#CC79A7' },
};
const elCss = (el: ElementId) => EL_PALETTES[settings.colorMode]?.[el] ?? ELEMENTS[el].colorCss;
{ // clamp persisted values so corrupt/old storage can never break the UI or controls
  const num = (v: unknown, lo: number, hi: number, dflt: number) => (typeof v === 'number' && isFinite(v) ? clamp(v, lo, hi) : dflt);
  settings.btnScale = num(settings.btnScale, 0.8, 1.4, 1.15);
  settings.btnOpacity = num(settings.btnOpacity, 0.45, 1, 0.94);
  settings.camSens = num(settings.camSens, 0.5, 1.8, 1);
  settings.music = num(settings.music, 0, 1, 0.45);
  settings.sfx = num(settings.sfx, 0, 1, 1);
  settings.ambient = num(settings.ambient, 0, 1, 0.5);
  /* Round 12 audio pass: one-time rebalance for existing saves (music/ambient
     were overpowering SFX on phone speakers) */
  if (settings.audioMixV !== 2) { settings.music *= 0.62; settings.ambient *= 0.62; settings.audioMixV = 2; }
  settings.padDeadzone = num(settings.padDeadzone, 0.05, 0.4, 0.18);
  if (!['auto', 'high', 'balanced', 'perf'].includes(settings.qualityMode)) settings.qualityMode = 'auto';
  settings.fpsCap30 = !!settings.fpsCap30;
  settings.fsLandscape = settings.fsLandscape !== false; // default ON (Amine 2026-12-20)
  if (!['minimal', 'full', 'hidden'].includes(settings.fightText)) settings.fightText = 'minimal';
  settings.captions = settings.captions !== false;
  settings.blockHold = settings.blockHold !== false;
  settings.shapes = settings.shapes !== false;
  settings.shakeAmt = num(settings.shakeAmt, 0, 1, 1);
  settings.flashAmt = num(settings.flashAmt, 0, 1, 1);
  if (!settings.layout || typeof settings.layout !== 'object') settings.layout = {};
  if (!['normal', 'deuter', 'protan', 'tritan'].includes(settings.colorMode)) settings.colorMode = 'normal';
  settings.highContrast = !!settings.highContrast;
  settings.bigDmg = !!settings.bigDmg;
  settings.reduceMotion = !!settings.reduceMotion;
  settings.voiceVol = num(settings.voiceVol, 0, 1, 0.8);
  settings.barkCaptions = settings.barkCaptions !== false;
  settings.batterySaver = !!settings.batterySaver;
  settings.hapticAmt = num(settings.hapticAmt, 0, 1, 1);
  if (settings.lang !== 'en') settings.lang = 'ar';
}


/* ================= Fighter customization lite (Round 14) =================
   Per-element hair tint, cloth accent, accessory variant, aura intensity.
   Persisted per element, previewed live on the showcase, applied in every
   mode; online sends the choices in the lobby/ready payload (old clients
   simply ignore the extra field — protocol compatible). */
interface Cosmetic { hair: number; accent: number; acc: number; aura: number }
const HAIR_COLS: { name: string; hex: number; css: string }[] = [
  { name: 'الأصلي', hex: -1, css: 'linear-gradient(135deg,#37474f,#111)' },
  { name: 'أسود', hex: 0x14181d, css: '#14181d' }, { name: 'بني', hex: 0x5d3a1a, css: '#5d3a1a' },
  { name: 'أشقر', hex: 0xd9a441, css: '#d9a441' }, { name: 'أحمر', hex: 0xb23a1e, css: '#b23a1e' },
  { name: 'أزرق', hex: 0x1e6fd9, css: '#1e6fd9' }, { name: 'بنفسجي', hex: 0x7b3fd4, css: '#7b3fd4' },
  { name: 'فضي', hex: 0xc9d4e0, css: '#c9d4e0' }, { name: 'أخضر', hex: 0x2e9e5b, css: '#2e9e5b' },
];
const ACCENT_COLS: { name: string; hex: number; css: string }[] = [
  { name: 'الأصلي', hex: -1, css: 'linear-gradient(135deg,#78909c,#263238)' },
  { name: 'ذهبي', hex: 0xffc107, css: '#ffc107' }, { name: 'قرمزي', hex: 0xc62828, css: '#c62828' },
  { name: 'زمردي', hex: 0x00a86b, css: '#00a86b' }, { name: 'ياقوتي', hex: 0x1565d8, css: '#1565d8' },
  { name: 'بنفسجي', hex: 0x8e24aa, css: '#8e24aa' }, { name: 'وردي', hex: 0xec407a, css: '#ec407a' },
  { name: 'أبيض', hex: 0xf5f5f5, css: '#f5f5f5' }, { name: 'أسود', hex: 0x1a1a22, css: '#1a1a22' },
];
const defaultCosmetic = (): Cosmetic => ({ hair: 0, accent: 0, acc: 0, aura: 1 });
function validCosmetic(raw: unknown): Cosmetic {
  const c = defaultCosmetic();
  if (raw && typeof raw === 'object') {
    const r = raw as Record<string, unknown>;
    const idx = (v: unknown, max: number) => (typeof v === 'number' && isFinite(v) ? clamp(Math.round(v), 0, max) : 0);
    c.hair = idx(r.hair, HAIR_COLS.length - 1);
    c.accent = idx(r.accent, ACCENT_COLS.length - 1);
    c.acc = idx(r.acc, 3);
    c.aura = typeof r.aura === 'number' && isFinite(r.aura) ? clamp(r.aura, 0.3, 1.8) : 1;
  }
  return c;
}
const cosmetics: Record<ElementId, Cosmetic> = (() => {
  let raw: Record<string, unknown> = {};
  try { raw = JSON.parse(localStorage.getItem('el-cosmetics-v1') || '{}'); } catch { /* ignore */ }
  return { water: validCosmetic(raw.water), earth: validCosmetic(raw.earth), fire: validCosmetic(raw.fire), air: validCosmetic(raw.air), spirit: validCosmetic(raw.spirit) };
})();
function saveCosmetics() { try { localStorage.setItem('el-cosmetics-v1', JSON.stringify(cosmetics)); } catch { /* private mode */ } }


/* ================= Fullscreen landscape on match start (Amine 2026-12-20) =================
   «fax nbda match 9lab xaxa w khl8ha full screen» — starting a match rotates
   the screen to landscape fullscreen. Requested from the start/ready tap
   (user gesture); every failure is swallowed so it can never block a match.
   Exit + unlock on return to menu; rematch/stage transitions keep it. */
const fsState = { attempts: 0, locks: 0, lastResult: 'none', hintShown: false, pendingTap: false };
function fsHintOnce() {
  if (fsState.hintShown || innerWidth >= innerHeight) return; // already landscape: no nag
  fsState.hintShown = true;
  toast('دوّر التيليفون للأفقي باش تلعب بملء الشاشة', 3200);
}
function armFsNextTap() {
  if (fsState.pendingTap) return;
  fsState.pendingTap = true;
  addEventListener('pointerdown', () => { fsState.pendingTap = false; void enterMatchFullscreen(); }, { once: true });
}
async function enterMatchFullscreen(): Promise<string> {
  if (!settings.fsLandscape || demoMode) { fsState.lastResult = 'disabled'; return 'disabled'; }
  fsState.attempts++;
  try {
    if (!document.fullscreenElement) {
      const el = document.documentElement as HTMLElement & { requestFullscreen?: (o?: object) => Promise<void> };
      if (!el.requestFullscreen) throw new Error('no-fullscreen-api');
      try { await el.requestFullscreen({ navigationUI: 'hide' }); }
      catch { await el.requestFullscreen(); }
    }
    const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    if (orient?.lock) { await orient.lock('landscape'); fsState.locks++; }
    fsState.lastResult = 'ok';
    setTimeout(() => dispatchEvent(new Event('resize')), 80);
    return 'ok';
  } catch (e) {
    fsState.lastResult = 'rejected:' + String((e as Error)?.name || e).slice(0, 40);
    fsHintOnce();
    armFsNextTap(); // gesture chain may be lost (online auto-start): retry on next tap
    return fsState.lastResult;
  }
}
function exitMatchFullscreen() {
  try { (screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.(); } catch { /* ignore */ }
  try { if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); } catch { /* ignore */ }
  setTimeout(() => dispatchEvent(new Event('resize')), 80);
}
addEventListener('orientationchange', () => setTimeout(() => dispatchEvent(new Event('resize')), 60));
document.addEventListener('fullscreenchange', () => setTimeout(() => dispatchEvent(new Event('resize')), 60));
window.visualViewport?.addEventListener('resize', () => dispatchEvent(new Event('resize')));

/* ================= Audio (procedural) ================= */
class GameAudio {
  ctx: AudioContext | null = null; master: GainNode | null = null; musicGain: GainNode | null = null; muted = false; ambientOn = false;
  ambientFilter: BiquadFilterNode | null = null; ambientGain: GainNode | null = null; rumbleGain: GainNode | null = null; arenaMap = 'balance';
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.55 * settings.sfx;
      /* Round 12 audio pass: warmth lowpass tames phone-speaker hiss;
         music now goes through the same limiter (it bypassed it before) */
      const warmth = this.ctx.createBiquadFilter(); warmth.type = 'lowpass';
      warmth.frequency.value = 7600; warmth.Q.value = 0.4;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 24; comp.ratio.value = 10;
      comp.attack.value = 0.003; comp.release.value = 0.28;
      this.master.connect(warmth); warmth.connect(comp); comp.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = this.muted ? 0 : 0.42 * settings.music;
      this.musicGain.connect(comp);
      this.startAmbient();
      this.startMusic();
    } catch { /* no audio */ }
  }
  setMuted(m: boolean) { this.muted = m; this.applyVolumes(); }
  applyVolumes() {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55 * settings.sfx, t, 0.03);
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(this.muted ? 0 : 0.42 * settings.music, t, 0.03);
  }
  private noiseBuf(): AudioBuffer { return this.noiseBufFor(this.ctx!); }
  /* ===== Round 7: realistic per-action SFX recipes (procedural, no samples) =====
     Every action gets layered synth that imitates the real thing: a thrown
     water ball is a liquid whoosh + droplets, rock is rumble + gravel, fire
     crackles, lightning cracks then rumbles, metal zings/clangs, ice cracks
     like glass. Recipes are pure (ctx, dest, t) so they can also render in an
     OfflineAudioContext for objective waveform checks. Cached noise buffer
     (v1.6 no-realloc rule), voice cap, stereo pan + distance volume. */
  sfxLog: string[] = [];
  private voices = 0;
  private noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
  private noiseBufFor(c: BaseAudioContext): AudioBuffer {
    let b = this.noiseCache.get(c);
    if (b) return b;
    b = c.createBuffer(1, Math.floor(c.sampleRate * 1.2), c.sampleRate);
    const d = b.getChannelData(0);
    // pinkish tilt (integrated white) reads more like water/wind/fire than hiss
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = (last * 3.2 + w * 0.55) * 0.72; }
    this.noiseCache.set(c, b);
    return b;
  }
  private out(c: BaseAudioContext, dest: AudioNode, pan: number): AudioNode {
    if (pan && typeof c.createStereoPanner === 'function') {
      const p = c.createStereoPanner(); p.pan.value = clamp(pan, -0.85, 0.85); p.connect(dest); return p;
    }
    return dest;
  }
  private nz(c: BaseAudioContext, dest: AudioNode, t: number, o: { dur: number; type?: BiquadFilterType; f0: number; f1?: number; q?: number; g: number; atk?: number; pan?: number; rate?: number }) {
    const src = c.createBufferSource(); src.buffer = this.noiseBufFor(c); src.loop = true;
    src.playbackRate.value = o.rate ?? rand(0.92, 1.08);
    const f = c.createBiquadFilter(); f.type = o.type || 'bandpass'; f.Q.value = o.q ?? 0.9;
    /* cap harsh highs: nothing screams above ~4.2kHz on a phone speaker */
    const capF = (x: number) => clamp(x, 30, 4200);
    f.frequency.setValueAtTime(capF(o.f0), t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(capF(o.f1), t + o.dur);
    const g = c.createGain(); const atk = o.atk ?? 0.012;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.g, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0008, t + o.dur);
    src.connect(f); f.connect(g); g.connect(this.out(c, dest, o.pan || 0));
    src.start(t, rand(0, 0.5)); src.stop(t + o.dur + 0.05);
  }
  private tn(c: BaseAudioContext, dest: AudioNode, t: number, o: { type?: OscillatorType; f0: number; f1?: number; dur: number; g: number; atk?: number; pan?: number }) {
    const osc = c.createOscillator(); osc.type = o.type || 'sine';
    const vary = rand(0.988, 1.012); // per-trigger pitch variation: less repetition fatigue
    osc.frequency.setValueAtTime(Math.max(24, o.f0 * vary), t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(24, o.f1 * vary), t + o.dur);
    const g = c.createGain(); const atk = o.atk ?? 0.008;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.g, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0008, t + o.dur);
    osc.connect(g); g.connect(this.out(c, dest, o.pan || 0));
    osc.start(t); osc.stop(t + o.dur + 0.05);
  }
  /** short random bursts: fire crackle, gravel, ice/glass crack, sparks */
  private crack(c: BaseAudioContext, dest: AudioNode, t: number, n: number, span: number, freq: number, g: number, pan = 0, type: BiquadFilterType = 'highpass') {
    for (let i = 0; i < n; i++) {
      this.nz(c, dest, t + Math.random() * span, { dur: rand(0.02, 0.07), type, f0: Math.min(freq, 3200) * rand(0.7, 1.25), q: 0.7, g: g * 0.72 * rand(0.4, 1), atk: 0.002, pan: pan + rand(-0.15, 0.15) });
    }
  }
  /** water droplets: tiny pitch-dropping sine blips */
  private drops(c: BaseAudioContext, dest: AudioNode, t: number, n: number, span: number, g: number, pan = 0) {
    for (let i = 0; i < n; i++) {
      const f0 = rand(680, 1650); // droplet body, not piercing blips
      this.tn(c, dest, t + Math.random() * span, { f0, f1: f0 * rand(0.42, 0.6), dur: rand(0.05, 0.11), g: g * rand(0.5, 1), atk: 0.003, pan: pan + rand(-0.2, 0.2) });
    }
  }
  /** inharmonic metallic partials (blades, clang, parry ring, ice crystal) */
  private partials(c: BaseAudioContext, dest: AudioNode, t: number, base: number, ratios: number[], dur: number, g: number, pan = 0, type: OscillatorType = 'triangle') {
    ratios.forEach((r, i) => {
      this.tn(c, dest, t + i * 0.012, { type, f0: base * r * rand(0.995, 1.005), dur: dur * (1 - i * 0.14), g: g / (i + 1), atk: 0.003, pan });
    });
  }
  /** Announcer voice-ish synth: sawtooth through vowel formants with a pitch
      contour per syllable — no recorded voice, no IP, pure formant imitation. */
  private voice(c: BaseAudioContext, dest: AudioNode, t: number, syllables: { f0: number; f1: number; dur: number; formant: number }[], g: number, pan = 0) {
    let at = t;
    for (const sy of syllables) {
      const osc = c.createOscillator(); osc.type = 'triangle'; // softer than sawtooth: less robotic harshness
      osc.frequency.setValueAtTime(sy.f0, at);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, sy.f1), at + sy.dur);
      const vib = c.createOscillator(); vib.frequency.value = 26;
      const vibG = c.createGain(); vibG.gain.value = sy.f0 * 0.012;
      vib.connect(vibG); vibG.connect(osc.frequency);
      const out = c.createGain();
      out.gain.setValueAtTime(0, at);
      out.gain.linearRampToValueAtTime(g, at + 0.035);
      out.gain.setValueAtTime(g, at + Math.max(0.04, sy.dur - 0.06));
      out.gain.exponentialRampToValueAtTime(0.0008, at + sy.dur);
      for (const [mult, q, gg] of [[1, 4.5, 1], [2.4, 6, 0.32], [3.6, 8, 0.1]] as const) {
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
        f.frequency.setValueAtTime(sy.formant * mult, at);
        f.frequency.exponentialRampToValueAtTime(sy.formant * mult * 0.82, at + sy.dur);
        const fg = c.createGain(); fg.gain.value = gg;
        osc.connect(f); f.connect(fg); fg.connect(out);
      }
      const breath = c.createBiquadFilter(); breath.type = 'highpass'; breath.frequency.value = 2400;
      const bg = c.createGain(); bg.gain.value = 0.014;
      osc.connect(breath); breath.connect(bg); bg.connect(out);
      /* Warm direct body: triangle + narrow formants alone measured almost
         silent for grunt/annCombo; a lowpassed fundamental restores presence
         without bringing back sawtooth harshness. */
      const body = c.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = 900; body.Q.value = 0.5;
      const bodyG = c.createGain(); bodyG.gain.value = 0.38;
      osc.connect(body); body.connect(bodyG); bodyG.connect(out);
      out.connect(this.out(c, dest, pan));
      osc.start(at); osc.stop(at + sy.dur + 0.05);
      vib.start(at); vib.stop(at + sy.dur + 0.05);
      at += sy.dur + 0.045;
    }
  }
  private recipe(name: string, c: BaseAudioContext, dest: AudioNode, t: number, o: { pan?: number; vol?: number; big?: boolean }) {
    const v = o.vol ?? 1, p = o.pan ?? 0, big = !!o.big, s = big ? 1.45 : 1;
    /* Round 18 fighter barks: per-element voice pitch/formant, exertion /
       hurt / victory contours. Procedural formant synth, no recordings. */
    if (name.startsWith('bark-')) {
      const [, el, kind] = name.split('-');
      const base = el === 'water' ? 196 : el === 'earth' ? 98 : el === 'fire' ? 138 : el === 'air' ? 168 : 150;
      const form = el === 'water' ? 820 : el === 'earth' ? 430 : el === 'fire' ? 620 : el === 'air' ? 760 : 700;
      if (kind === 'exert') this.voice(c, dest, t, [{ f0: base * 0.92, f1: base * 1.28, dur: 0.22, formant: form }], 0.2 * v, p);
      else if (kind === 'hurt') this.voice(c, dest, t, [{ f0: base * 1.22, f1: base * 0.72, dur: 0.26, formant: form * 0.9 }], 0.22 * v, p);
      else this.voice(c, dest, t, [
        { f0: base, f1: base * 1.25, dur: 0.24, formant: form },
        { f0: base * 1.34, f1: base * 1.5, dur: 0.4, formant: form * 1.12 },
      ], 0.24 * v, p);
      return;
    }
    switch (name) {
      /* ---- throws: each element sounds like the real material in flight ---- */
      case 'throwWater': // liquid whoosh + droplets trailing
        this.nz(c, dest, t, { dur: 0.42 * s, type: 'bandpass', f0: 420, f1: 1150, q: 1.0, g: 0.42 * v, atk: 0.05, pan: p });
        this.nz(c, dest, t, { dur: 0.3 * s, type: 'lowpass', f0: 800, f1: 380, g: 0.3 * v, atk: 0.04, pan: p });
        this.tn(c, dest, t, { f0: 330, f1: 175, dur: 0.24, g: 0.1 * v, atk: 0.03, pan: p }); // liquid glug
        this.drops(c, dest, t + 0.05, big ? 7 : 5, 0.34, 0.04 * v, p);
        break;
      case 'waveCast': // a wall of water surging forward
        this.nz(c, dest, t, { dur: 0.85, type: 'lowpass', f0: 1500, f1: 380, g: 0.5 * v, atk: 0.14, pan: p });
        this.nz(c, dest, t + 0.08, { dur: 0.7, type: 'bandpass', f0: 700, f1: 1900, q: 0.8, g: 0.3 * v, atk: 0.16, pan: p });
        this.drops(c, dest, t + 0.1, 14, 0.6, 0.06 * v, p);
        this.tn(c, dest, t, { f0: 150, f1: 62, dur: 0.6, g: 0.22 * v, atk: 0.1, pan: p });
        break;
      case 'splash': // water impact burst
        this.nz(c, dest, t, { dur: 0.38 * s, type: 'lowpass', f0: 1650, f1: 430, g: 0.46 * v, atk: 0.008, pan: p });
        this.nz(c, dest, t, { dur: 0.22, type: 'bandpass', f0: 850, f1: 1500, q: 0.9, g: 0.16 * v, atk: 0.006, pan: p });
        this.drops(c, dest, t + 0.02, big ? 16 : 10, 0.42, 0.07 * v, p);
        this.tn(c, dest, t, { f0: 165, f1: 68, dur: 0.26, g: 0.2 * v, pan: p });
        break;
      case 'throwEarth': // heavy rock: low rumble + gravel shedding
        this.nz(c, dest, t, { dur: 0.5 * s, type: 'bandpass', f0: 130, f1: 330, q: 1.3, g: 0.42 * v, atk: 0.05, pan: p });
        this.nz(c, dest, t, { dur: 0.36, type: 'lowpass', f0: 620, f1: 240, g: 0.26 * v, atk: 0.04, pan: p });
        this.crack(c, dest, t + 0.03, 7, 0.3, 900, 0.07 * v, p, 'bandpass');
        this.tn(c, dest, t, { f0: 96, f1: 54, dur: 0.4, g: 0.2 * v, atk: 0.05, pan: p });
        break;
      case 'rockImpact': // stone slam + crumble
        this.tn(c, dest, t, { f0: 128, f1: 36, dur: 0.34 * s, g: 0.55 * v, pan: p });
        this.nz(c, dest, t, { dur: 0.26 * s, type: 'lowpass', f0: 820, f1: 190, g: 0.42 * v, atk: 0.005, pan: p });
        this.crack(c, dest, t + 0.02, big ? 14 : 9, 0.34, 1100, 0.1 * v, p, 'bandpass');
        this.nz(c, dest, t + 0.1, { dur: 0.4, type: 'lowpass', f0: 420, f1: 140, g: 0.16 * v, atk: 0.03, pan: p }); // settling dust
        break;
      case 'eruptionEarth': // ground tearing up
        this.nz(c, dest, t, { dur: 0.75, type: 'lowpass', f0: 900, f1: 160, g: 0.55 * v, atk: 0.02, pan: p });
        this.tn(c, dest, t, { f0: 110, f1: 30, dur: 0.7, g: 0.6 * v, atk: 0.02, pan: p });
        this.crack(c, dest, t, 16, 0.5, 800, 0.12 * v, p, 'bandpass');
        break;
      case 'armorUp': // stone plates clacking into place
        for (let i = 0; i < 5; i++) {
          this.nz(c, dest, t + i * 0.09, { dur: 0.09, type: 'bandpass', f0: rand(500, 950), q: 2.2, g: 0.2 * v, atk: 0.004, pan: p });
          this.tn(c, dest, t + i * 0.09, { f0: rand(180, 260), f1: 90, dur: 0.12, g: 0.14 * v, pan: p });
        }
        this.nz(c, dest, t, { dur: 0.6, type: 'lowpass', f0: 500, f1: 180, g: 0.2 * v, atk: 0.08, pan: p });
        break;
      case 'throwFire': // fireball: roaring whoosh + crackle
        this.nz(c, dest, t, { dur: 0.48 * s, type: 'bandpass', f0: 380, f1: 1250, q: 0.85, g: 0.38 * v, atk: 0.045, pan: p });
        this.nz(c, dest, t, { dur: 0.4 * s, type: 'lowpass', f0: 640, f1: 280, g: 0.36 * v, atk: 0.04, pan: p });
        this.crack(c, dest, t + 0.02, big ? 13 : 8, 0.4, 1750, 0.045 * v, p);
        this.tn(c, dest, t, { type: 'sawtooth', f0: 92, f1: 58, dur: 0.42, g: 0.07 * v, atk: 0.05, pan: p });
        break;
      case 'fireImpact':
        this.nz(c, dest, t, { dur: 0.42 * s, type: 'lowpass', f0: 1900, f1: 320, g: 0.44 * v, atk: 0.008, pan: p });
        this.crack(c, dest, t, big ? 14 : 9, 0.45, 1700, 0.06 * v, p);
        this.tn(c, dest, t, { f0: 140, f1: 44, dur: 0.34, g: 0.34 * v, pan: p });
        break;
      case 'explosion':
        this.tn(c, dest, t, { f0: 125, f1: 27, dur: 0.95, g: 0.72 * v, atk: 0.006, pan: p });
        this.nz(c, dest, t, { dur: 0.85, type: 'lowpass', f0: 3200, f1: 170, g: 0.58 * v, atk: 0.005, pan: p });
        this.nz(c, dest, t, { dur: 0.3, type: 'bandpass', f0: 900, f1: 260, q: 0.7, g: 0.34 * v, atk: 0.004, pan: p });
        this.crack(c, dest, t + 0.05, 14, 0.6, 2000, 0.07 * v, p);
        this.tn(c, dest, t + 0.16, { f0: 84, f1: 34, dur: 0.6, g: 0.3 * v, atk: 0.01, pan: p }); // echo thump
        break;
      case 'meteorFall': // descending scream of fire
        this.nz(c, dest, t, { dur: 0.78, type: 'bandpass', f0: 1550, f1: 430, q: 1.3, g: 0.42 * v, atk: 0.1, pan: p });
        this.crack(c, dest, t + 0.1, 12, 0.6, 2400, 0.06 * v, p);
        this.tn(c, dest, t, { type: 'sawtooth', f0: 320, f1: 90, dur: 0.78, g: 0.05 * v, atk: 0.12, pan: p });
        break;
      case 'throwAir': // wind blade gust
        this.nz(c, dest, t, { dur: 0.4 * s, type: 'bandpass', f0: 640, f1: 1550, q: 1.35, g: 0.5 * v, atk: 0.05, pan: p });
        this.nz(c, dest, t + 0.12, { dur: 0.34, type: 'bandpass', f0: 1450, f1: 620, q: 1.3, g: 0.3 * v, atk: 0.05, pan: p });
        break;
      case 'airImpact':
        this.nz(c, dest, t, { dur: 0.36 * s, type: 'bandpass', f0: 1600, f1: 520, q: 1.7, g: 0.34 * v, atk: 0.01, pan: p });
        this.tn(c, dest, t, { f0: 210, f1: 88, dur: 0.22, g: 0.16 * v, pan: p });
        break;
      case 'vortex': // tornado: layered swirling wind
        this.nz(c, dest, t, { dur: 1.15, type: 'bandpass', f0: 620, f1: 1500, q: 2.6, g: 0.34 * v, atk: 0.22, pan: p });
        this.nz(c, dest, t + 0.18, { dur: 1.0, type: 'bandpass', f0: 1400, f1: 560, q: 2.8, g: 0.26 * v, atk: 0.25, pan: p });
        this.nz(c, dest, t, { dur: 1.1, type: 'lowpass', f0: 480, f1: 220, g: 0.22 * v, atk: 0.3, pan: p });
        break;
      case 'vacuum': // suction: pitch collapses inward
        this.nz(c, dest, t, { dur: 1.2, type: 'bandpass', f0: 1650, f1: 300, q: 1.7, g: 0.38 * v, atk: 0.14, pan: p });
        this.tn(c, dest, t, { type: 'sine', f0: 880, f1: 110, dur: 1.05, g: 0.12 * v, atk: 0.16, pan: p });
        this.crack(c, dest, t + 0.15, 8, 0.8, 3000, 0.035 * v, p);
        break;
      /* ---- sub-bending ---- */
      case 'iceCast': // crystal spikes erupting
        this.partials(c, dest, t, 1175, [1, 1.335, 1.782, 2.4], 0.55, 0.11 * v, p, 'sine');
        this.crack(c, dest, t, 10, 0.3, 2900, 0.06 * v, p);
        this.nz(c, dest, t, { dur: 0.4, type: 'bandpass', f0: 2100, f1: 1100, q: 1.1, g: 0.1 * v, atk: 0.02, pan: p }); // frost hiss
        break;
      case 'iceFreeze': // prison snapping shut
        this.crack(c, dest, t, 14, 0.22, 3000, 0.08 * v, p);
        this.partials(c, dest, t + 0.04, 1175, [1, 1.5, 2.02, 2.99], 0.8, 0.15 * v, p, 'sine');
        this.nz(c, dest, t, { dur: 0.55, type: 'bandpass', f0: 2400, f1: 700, q: 1.4, g: 0.2 * v, atk: 0.03, pan: p });
        this.tn(c, dest, t, { f0: 196, f1: 82, dur: 0.4, g: 0.18 * v, pan: p });
        break;
      case 'iceCrack': // shattering
        this.crack(c, dest, t, 13, 0.26, 3000, 0.075 * v, p);
        this.partials(c, dest, t, 1568, [1, 1.26, 1.68], 0.4, 0.08 * v, p, 'sine');
        this.drops(c, dest, t + 0.05, 5, 0.3, 0.04 * v, p);
        break;
      case 'metalZing': // blade slicing air
        this.nz(c, dest, t, { dur: 0.24, type: 'bandpass', f0: 1500, f1: 3100, q: 2.2, g: 0.28 * v, atk: 0.02, pan: p });
        this.partials(c, dest, t, 1975, [1, 1.51, 2.09], 0.3, 0.09 * v, p);
        break;
      case 'metalClang':
        this.partials(c, dest, t, 932, [1, 1.5, 2.02, 2.74, 3.4], 0.5, 0.13 * v, p, 'triangle');
        this.nz(c, dest, t, { dur: 0.08, type: 'bandpass', f0: 2600, q: 1.2, g: 0.1 * v, atk: 0.002, pan: p });
        this.crack(c, dest, t + 0.02, 5, 0.18, 3000, 0.035 * v, p); // sparks
        break;
      case 'cableWhip':
        this.nz(c, dest, t, { dur: 0.3, type: 'bandpass', f0: 3400, f1: 620, q: 2.6, g: 0.3 * v, atk: 0.03, pan: p });
        this.nz(c, dest, t + 0.24, { dur: 0.05, type: 'highpass', f0: 2400, g: 0.3 * v, atk: 0.002, pan: p }); // snap
        this.partials(c, dest, t + 0.24, 1568, [1, 1.5, 2.02], 0.34, 0.1 * v, p, 'square');
        break;
      case 'lightningCharge': // crackling build-up
        this.crack(c, dest, t, 16, 0.32, 3000, 0.085 * v, p);
        this.tn(c, dest, t, { type: 'sawtooth', f0: 190, f1: 1450, dur: 0.34, g: 0.045 * v, atk: 0.1, pan: p });
        this.nz(c, dest, t, { dur: 0.34, type: 'bandpass', f0: 2600, f1: 3600, q: 1.4, g: 0.11 * v, atk: 0.12, pan: p });
        break;
      case 'thunder': // crack + rolling rumble
        this.nz(c, dest, t, { dur: 0.34, type: 'bandpass', f0: 3400, f1: 800, q: 0.9, g: 0.5 * v, atk: 0.002, pan: p });
        this.crack(c, dest, t, 8, 0.16, 3200, 0.09 * v, p);
        this.nz(c, dest, t + 0.06, { dur: 1.45, type: 'lowpass', f0: 560, f1: 80, g: 0.52 * v, atk: 0.03, pan: p });
        this.tn(c, dest, t, { f0: 118, f1: 30, dur: 0.8, g: 0.5 * v, atk: 0.004, pan: p });
        break;
      /* ---- body / combat ---- */
      case 'meleeSwing':
        this.nz(c, dest, t, { dur: 0.2 * s, type: 'bandpass', f0: 700, f1: 1900, q: 1.8, g: 0.22 * v, atk: 0.03, pan: p });
        break;
      case 'hitFlesh':
        this.tn(c, dest, t, { f0: big ? 150 : 128, f1: 48, dur: 0.24 * s, g: 0.42 * v, pan: p });
        this.nz(c, dest, t, { dur: 0.14, type: 'bandpass', f0: 820, f1: 380, q: 0.9, g: 0.3 * v, atk: 0.004, pan: p }); // slap
        break;
      case 'grabThrow':
        this.nz(c, dest, t, { dur: 0.34, type: 'bandpass', f0: 480, f1: 1300, q: 1.5, g: 0.26 * v, atk: 0.04, pan: p }); // cloth whoosh
        this.tn(c, dest, t + 0.05, { f0: 170, f1: 95, dur: 0.2, g: 0.16 * v, pan: p });
        break;
      case 'blockWater':
        this.nz(c, dest, t, { dur: 0.26, type: 'lowpass', f0: 2000, f1: 600, g: 0.3 * v, atk: 0.006, pan: p });
        this.drops(c, dest, t + 0.02, 7, 0.26, 0.05 * v, p);
        this.tn(c, dest, t, { f0: 392, f1: 262, dur: 0.18, g: 0.12 * v, pan: p });
        break;
      case 'blockEarth':
        this.nz(c, dest, t, { dur: 0.16, type: 'bandpass', f0: 640, f1: 300, q: 2, g: 0.32 * v, atk: 0.004, pan: p });
        this.crack(c, dest, t, 5, 0.12, 1300, 0.07 * v, p, 'bandpass');
        this.tn(c, dest, t, { f0: 147, f1: 74, dur: 0.2, g: 0.24 * v, pan: p });
        break;
      case 'blockFire': // sizzle against flame shield
        this.nz(c, dest, t, { dur: 0.3, type: 'bandpass', f0: 2100, f1: 2900, q: 1.1, g: 0.14 * v, atk: 0.006, pan: p });
        this.crack(c, dest, t, 9, 0.24, 2800, 0.06 * v, p);
        this.tn(c, dest, t, { f0: 330, f1: 196, dur: 0.18, g: 0.13 * v, pan: p });
        break;
      case 'blockAir':
        this.nz(c, dest, t, { dur: 0.28, type: 'bandpass', f0: 1900, f1: 700, q: 2, g: 0.28 * v, atk: 0.01, pan: p });
        this.tn(c, dest, t, { f0: 523, f1: 349, dur: 0.16, g: 0.1 * v, pan: p });
        break;
      case 'parry': // perfect deflect ring
        this.partials(c, dest, t, 1318, [1, 1.5, 2.01, 2.7], 0.6, 0.13 * v, p, 'sine');
        this.nz(c, dest, t, { dur: 0.22, type: 'bandpass', f0: 2600, f1: 900, q: 2, g: 0.2 * v, atk: 0.004, pan: p });
        break;
      case 'dashWater':
        this.nz(c, dest, t, { dur: 0.32, type: 'bandpass', f0: 620, f1: 1600, q: 1.2, g: 0.42 * v, atk: 0.04, pan: p });
        this.drops(c, dest, t + 0.04, 5, 0.24, 0.045 * v, p);
        break;
      case 'dashEarth':
        this.nz(c, dest, t, { dur: 0.34, type: 'lowpass', f0: 700, f1: 260, g: 0.46 * v, atk: 0.04, pan: p });
        this.crack(c, dest, t + 0.03, 6, 0.24, 1000, 0.09 * v, p, 'bandpass');
        break;
      case 'dashFire':
        this.nz(c, dest, t, { dur: 0.34, type: 'bandpass', f0: 460, f1: 1400, q: 0.9, g: 0.48 * v, atk: 0.04, pan: p });
        this.crack(c, dest, t, 8, 0.28, 2600, 0.05 * v, p);
        break;
      case 'dashAir':
        this.nz(c, dest, t, { dur: 0.32, type: 'bandpass', f0: 720, f1: 1650, q: 1.4, g: 0.42 * v, atk: 0.04, pan: p });
        break;
      case 'jump':
        this.nz(c, dest, t, { dur: 0.26, type: 'bandpass', f0: 760, f1: 1700, q: 1.9, g: 0.28 * v, atk: 0.04, pan: p });
        break;
      case 'land':
        this.tn(c, dest, t, { f0: 112, f1: 46, dur: 0.2, g: 0.3 * v, pan: p });
        this.nz(c, dest, t, { dur: 0.2, type: 'lowpass', f0: 560, f1: 200, g: 0.2 * v, atk: 0.006, pan: p }); // dust
        break;
      case 'ultSurge': // Avatar-State: rising choir + sub swell + wind
        [110, 164.8, 220, 329.6].forEach((fr, i) => {
          this.tn(c, dest, t, { type: i % 2 ? 'triangle' : 'sawtooth', f0: fr, f1: fr * 4, dur: 1.25, g: 0.075 * v, atk: 0.55, pan: p });
          this.tn(c, dest, t, { type: 'sine', f0: fr * 2.005, f1: fr * 8.02, dur: 1.25, g: 0.04 * v, atk: 0.6, pan: p });
        });
        this.tn(c, dest, t, { f0: 55, f1: 110, dur: 1.2, g: 0.3 * v, atk: 0.5, pan: p });
        this.nz(c, dest, t, { dur: 1.25, type: 'bandpass', f0: 500, f1: 2800, q: 1.6, g: 0.24 * v, atk: 0.5, pan: p });
        this.partials(c, dest, t + 1.02, 1318, [1, 1.5, 2.02], 0.7, 0.12 * v, p, 'sine'); // arrival chime
        break;
      case 'koBoom':
        this.tn(c, dest, t, { f0: 135, f1: 26, dur: 1.0, g: 0.7 * v, atk: 0.005, pan: p });
        this.nz(c, dest, t, { dur: 0.8, type: 'lowpass', f0: 2600, f1: 150, g: 0.5 * v, atk: 0.005, pan: p });
        this.nz(c, dest, t + 0.05, { dur: 0.7, type: 'bandpass', f0: 600, f1: 2400, q: 1.2, g: 0.22 * v, atk: 0.08, pan: p });
        break;
      /* ---- UI / stingers ---- */
      case 'uiClick':
        this.tn(c, dest, t, { type: 'triangle', f0: 660, f1: 520, dur: 0.09, g: 0.11 * v, atk: 0.004, pan: p });
        this.nz(c, dest, t, { dur: 0.04, type: 'bandpass', f0: 2100, q: 1, g: 0.03 * v, atk: 0.002, pan: p });
        break;
      case 'uiSelect': // element-tinted confirm (pitch set by vol sign hack: use pan as index)
        [523.25, 659.25, 783.99].forEach((fr, i) => this.tn(c, dest, t + i * 0.07, { type: 'triangle', f0: fr, dur: 0.34, g: 0.13 * v, atk: 0.008, pan: p }));
        break;
      case 'uiConfirm':
        [392, 523.25, 659.25, 783.99].forEach((fr, i) => this.tn(c, dest, t + i * 0.09, { type: 'triangle', f0: fr, dur: 0.5, g: 0.16 * v, atk: 0.01, pan: p }));
        this.tn(c, dest, t, { f0: 98, f1: 65, dur: 0.5, g: 0.22 * v, atk: 0.02, pan: p });
        break;
      case 'roundStart': // war drums + horn
        [0, 0.17, 0.4].forEach((off, i) => {
          this.tn(c, dest, t + off, { f0: i === 2 ? 138 : 92, f1: 38, dur: 0.42, g: 0.6 * v, atk: 0.005, pan: p });
          this.nz(c, dest, t + off, { dur: 0.12, type: 'lowpass', f0: 900, f1: 300, g: 0.2 * v, atk: 0.004, pan: p });
        });
        this.tn(c, dest, t + 0.4, { type: 'sawtooth', f0: 220, f1: 220, dur: 0.55, g: 0.07 * v, atk: 0.08, pan: p });
        this.tn(c, dest, t + 0.4, { type: 'sawtooth', f0: 331, dur: 0.55, g: 0.05 * v, atk: 0.08, pan: p });
        break;
      case 'winSting':
        [523.25, 659.25, 783.99, 1046.5].forEach((fr, i) => {
          this.tn(c, dest, t + i * 0.16, { type: 'triangle', f0: fr, dur: 0.75, g: 0.2 * v, atk: 0.015, pan: p });
          this.tn(c, dest, t + i * 0.16, { type: 'sine', f0: fr * 2, dur: 0.5, g: 0.06 * v, atk: 0.015, pan: p });
        });
        this.tn(c, dest, t, { f0: 130.8, dur: 1.1, g: 0.18 * v, atk: 0.05, pan: p });
        break;
      case 'loseSting':
        [392, 329.63, 261.63, 196].forEach((fr, i) => {
          this.tn(c, dest, t + i * 0.2, { type: 'triangle', f0: fr, f1: fr * 0.985, dur: 0.8, g: 0.18 * v, atk: 0.02, pan: p });
        });
        this.tn(c, dest, t, { f0: 98, f1: 73.4, dur: 1.2, g: 0.16 * v, atk: 0.06, pan: p });
        break;
      /* ---- announcer stingers (Round 9, formant voice synth) ---- */
      case 'annRound': // "round!" two rising syllables over war drums
        this.voice(c, dest, t, [{ f0: 128, f1: 158, dur: 0.24, formant: 640 }, { f0: 172, f1: 138, dur: 0.34, formant: 520 }], 0.24 * v, p);
        this.tn(c, dest, t, { f0: 92, f1: 40, dur: 0.4, g: 0.4 * v, pan: p });
        break;
      case 'annFight': // "fight!" one sharp shout + horn stab
        this.voice(c, dest, t, [{ f0: 196, f1: 118, dur: 0.42, formant: 860 }], 0.3 * v, p);
        this.tn(c, dest, t, { type: 'sawtooth', f0: 293.7, dur: 0.4, g: 0.07 * v, atk: 0.02, pan: p });
        this.tn(c, dest, t, { f0: 138, f1: 44, dur: 0.42, g: 0.5 * v, pan: p });
        break;
      case 'annKO': // deep long "K-O!"
        this.voice(c, dest, t, [{ f0: 104, f1: 88, dur: 0.3, formant: 480 }, { f0: 92, f1: 58, dur: 0.85, formant: 420 }], 0.27 * v, p);
        this.tn(c, dest, t + 0.36, { f0: 120, f1: 30, dur: 0.95, g: 0.44 * v, pan: p });
        break;
      case 'annCombo': // quick triple rise for combo milestones
        this.voice(c, dest, t, [
          { f0: 168, f1: 196, dur: 0.15, formant: 780 },
          { f0: 212, f1: 252, dur: 0.15, formant: 880 },
          { f0: 268, f1: 224, dur: 0.3, formant: 980 },
        ], 0.34 * v, p);
        break;
      case 'annBoss': // ominous low announcement for boss phase 2
        this.voice(c, dest, t, [{ f0: 74, f1: 66, dur: 0.42, formant: 360 }, { f0: 82, f1: 54, dur: 0.8, formant: 310 }], 0.26 * v, p);
        [55, 82.4, 110].forEach(fr => this.tn(c, dest, t, { type: 'sawtooth', f0: fr, dur: 1.25, g: 0.055 * v, atk: 0.3, pan: p }));
        break;
      case 'grunt': // effort/hurt grunt layer on heavy hits
        this.voice(c, dest, t, [{ f0: 142, f1: 92, dur: 0.19, formant: 560 }], 0.24 * v, p);
        break;
      default: // generic element whoosh fallback
        this.nz(c, dest, t, { dur: 0.36 * s, type: 'bandpass', f0: 650, f1: 1700, q: 1.2, g: 0.28 * v, atk: 0.04, pan: p });
    }
  }
  /** Play a named recipe with voice cap + log (log is the headless proof). */
  private lastPlayAt = new Map<string, number>();
  private duckUntil = 0;
  /** Duck music+ambient briefly under big SFX so hits punch through */
  private duck(amount = 0.4, holdMs = 520) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.duckUntil = performance.now() + holdMs;
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(0.42 * settings.music * amount, t, 0.03);
    setTimeout(() => {
      if (!this.ctx || performance.now() < this.duckUntil - 40) return;
      this.applyVolumes();
    }, holdMs);
  }
  play(name: string, o: { pan?: number; vol?: number; big?: boolean } = {}) {
    this.sfxLog.push(name);
    if (this.sfxLog.length > 90) this.sfxLog.shift();
    if (!this.ctx || !this.master || this.muted) return;
    const nowMs = performance.now();
    const priority = /explosion|thunder|ultSurge|koBoom|ann|roundStart|parry/.test(name) || !!o.big;
    /* same-kind cap: identical sounds can't machine-gun / stack harshly */
    const last = this.lastPlayAt.get(name) || 0;
    if (!priority && nowMs - last < 75) return;
    this.lastPlayAt.set(name, nowMs);
    if (this.voices > 26) return;
    if (!priority && this.voices > 15) return; // voice stealing: minor sounds yield first
    this.voices++;
    const durMs = /explosion|thunder|ultSurge|koBoom|vacuum|vortex/.test(name) ? 1500 : 850;
    setTimeout(() => { this.voices = Math.max(0, this.voices - 1); }, durMs);
    if (/explosion|koBoom|thunder|ultSurge|annKO/.test(name)) this.duck(0.35, 620);
    /* velocity variation + distance attenuation (far fighters sound farther) */
    let vol = (o.vol ?? 1) * rand(0.88, 1.04);
    try {
      const pl = (globalThis as unknown as { __elSep?: number }).__elSep;
      if (typeof pl === 'number' && o.pan !== undefined) vol *= clamp(1.12 - pl * 0.02, 0.58, 1);
    } catch { /* ignore */ }
    try { this.recipe(name, this.ctx, this.master, this.ctx.currentTime, { ...o, vol }); } catch { /* audio is best-effort */ }
  }
  /** Objective check: render a recipe offline, report peak/RMS (no clipping). */
  async renderOffline(name: string): Promise<{ peak: number; rms: number; dur: number }> {
    const sr = 44100;
    const oc = new OfflineAudioContext(2, sr * 2, sr);
    const g = oc.createGain(); g.gain.value = 0.55;
    const warmth = oc.createBiquadFilter(); warmth.type = 'lowpass'; warmth.frequency.value = 7600; warmth.Q.value = 0.4;
    const comp = oc.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 24; comp.ratio.value = 10; comp.attack.value = 0.003; comp.release.value = 0.28;
    g.connect(warmth); warmth.connect(comp); comp.connect(oc.destination);
    this.recipe(name, oc, g, 0.02, {});
    const buf = await oc.startRendering();
    let peak = 0, sum = 0, n = 0, last = 0;
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < d.length; i++) {
        const a = Math.abs(d[i]);
        if (a > peak) peak = a;
        sum += d[i] * d[i]; n++;
        if (a > 0.004) last = Math.max(last, i);
      }
    }
    return { peak: Math.round(peak * 1000) / 1000, rms: Math.round(Math.sqrt(sum / n) * 10000) / 10000, dur: Math.round(last / sr * 100) / 100 };
  }
  /* Element dispatch helpers */
  throwEl(el: ElementId, big = false, pan = 0) {
    this.play(el === 'water' ? 'throwWater' : el === 'earth' ? 'throwEarth' : el === 'fire' ? 'throwFire' : el === 'spirit' ? 'vacuum' : 'throwAir', { big, pan });
  }
  impactEl(el: ElementId, big = false, pan = 0) {
    this.play(el === 'water' ? 'splash' : el === 'earth' ? 'rockImpact' : el === 'fire' ? 'fireImpact' : el === 'spirit' ? 'parry' : 'airImpact', { big, pan });
  }
  blockEl(el: ElementId, pan = 0) {
    this.play(el === 'water' ? 'blockWater' : el === 'earth' ? 'blockEarth' : el === 'fire' ? 'blockFire' : el === 'spirit' ? 'parry' : 'blockAir', { pan });
  }
  dashEl(el: ElementId, pan = 0) {
    this.play(el === 'water' ? 'dashWater' : el === 'earth' ? 'dashEarth' : el === 'fire' ? 'dashFire' : el === 'spirit' ? 'dashAir' : 'dashAir', { pan });
  }
  metal() { this.play('metalClang'); }
  bark(el: ElementId, kind: 'exert' | 'hurt' | 'victory', pan = 0) {
    if (settings.voiceVol <= 0.01) return;
    this.play(`bark-${el}-${kind}`, { pan, vol: settings.voiceVol });
  }
  lightning() { this.play('thunder'); }
  ice() { this.play('iceCast'); }
  vacuum() { this.play('vacuum'); }
  private startAmbient() {
    if (!this.ctx || !this.master || this.ambientOn) return; this.ambientOn = true;
    const c = this.ctx; const src = c.createBufferSource(); src.buffer = this.noiseBuf(); src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    const g = c.createGain(); g.gain.value = 0.035;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.13;
    const lg = c.createGain(); lg.gain.value = 0.02; lfo.connect(lg); lg.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(); lfo.start();
    this.ambientFilter = f; this.ambientGain = g;
    const rum = c.createOscillator(); rum.type = 'sine'; rum.frequency.value = 43;
    const rg = c.createGain(); rg.gain.value = 0; rum.connect(rg); rg.connect(this.master); rum.start();
    this.rumbleGain = rg;
    this.setArena(this.arenaMap);
    const chirp = () => {
      if (!this.ctx || !this.master) return;
      if (!this.muted && (this.arenaMap === 'spirit' || this.arenaMap === 'falls') && Math.random() < 0.85) {
        // spirit chimes: soft pentatonic bells
        const notes = [880, 1046.5, 1174.7, 1318.5, 1568];
        const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = notes[Math.floor(Math.random() * notes.length)];
        const og = c.createGain(); const t = c.currentTime;
        og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(0.028 * settings.ambient, t + 0.02);
        og.gain.exponentialRampToValueAtTime(0.0008, t + 1.6);
        o.connect(og); og.connect(this.master); o.start(t); o.stop(t + 1.7);
      } else if (!this.muted && Math.random() < 0.7) {
        const o = c.createOscillator(); const og = c.createGain(); const t = c.currentTime;
        o.frequency.setValueAtTime(rand(1700, 2300), t); o.frequency.exponentialRampToValueAtTime(rand(1300, 1700), t + 0.14);
        og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(0.012, t + 0.03); og.gain.linearRampToValueAtTime(0, t + 0.18);
        o.connect(og); og.connect(this.master); o.start(t); o.stop(t + 0.2);
      }
      setTimeout(chirp, rand(3500, 9000));
    };
    setTimeout(chirp, 2500);
  }
  setArena(map: string) {
    this.arenaMap = map;
    if (!this.ctx || !this.ambientFilter || !this.ambientGain) return;
    const presets: Record<string, [number, number, number]> = {
      balance: [380, 0.035, 0], water: [950, 0.075, 0], earth: [290, 0.03, 0],
      fire: [170, 0.055, 0.055], air: [680, 0.05, 0], night: [320, 0.024, 0], spirit: [540, 0.038, 0],
      library: [240, 0.042, 0], falls: [880, 0.085, 0], redwind: [540, 0.062, 0.018],
    };
    const [freq, gain, rumble] = presets[map] || presets.balance;
    const t = this.ctx.currentTime;
    this.ambientFilter.frequency.setTargetAtTime(freq, t, 0.6);
    this.ambientGain.gain.setTargetAtTime(gain * settings.ambient, t, 0.6);
    if (this.rumbleGain) this.rumbleGain.gain.setTargetAtTime(rumble * settings.ambient, t, 0.6);
  }
  whoosh(el: ElementId, big = false) { this.throwEl(el, big); }
  thud(big = false) { this.play('hitFlesh', { big }); }
  block() { this.play('parry'); }
  riser() { this.play('ultSurge'); }
  sting(win: boolean) { this.play(win ? 'winSting' : 'loseSting'); }
  jump() { this.play('jump'); }
  musicOn = false; musicStep = 0; musicTimer: ReturnType<typeof setInterval> | null = null;
  intensity = 0; // 0 menu, 1 fight, 2 climax
  startMusic() {
    if (!this.ctx || !this.musicGain || this.musicOn) return;
    this.musicOn = true;
    const scale = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
    const melody = [0, -1, 2, -1, 4, -1, 3, 2, 0, -1, 2, -1, 5, 4, 3, -1,
                    0, -1, 2, -1, 4, -1, 6, 5, 4, 3, 2, -1, 1, -1, 0, -1];
    const stepDur = 60 / 112 / 2; // 8th notes at 112bpm
    const tick = () => {
      if (!this.ctx || !this.musicGain) return;
      const c = this.ctx, t = c.currentTime + 0.03;
      const step = this.musicStep % 32;
      const note = melody[step];
      if (note >= 0 && !this.muted) {
        const o = c.createOscillator(); o.type = 'triangle';
        o.frequency.value = scale[note] * (this.intensity >= 2 && step % 8 === 6 ? 2 : 1);
        const g = c.createGain();
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(this.intensity >= 1 ? 0.11 : 0.075, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1450;
        o.connect(f); f.connect(g); g.connect(this.musicGain);
        o.start(t); o.stop(t + 0.45);
      }
      // drum: deep hit on beats, extra in climax
      if (!this.muted && (step % 8 === 0 || step % 8 === 4 || (this.intensity >= 2 && step % 4 === 2))) {
        const o = c.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(step % 8 === 0 ? 92 : 74, t);
        o.frequency.exponentialRampToValueAtTime(40, t + 0.2);
        const g = c.createGain();
        g.gain.setValueAtTime(this.intensity >= 1 ? 0.34 : 0.22, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        o.connect(g); g.connect(this.musicGain); o.start(t); o.stop(t + 0.3);
      }
      // shaker
      if (!this.muted && this.intensity >= 1 && step % 2 === 1) {
        const src = c.createBufferSource(); src.buffer = this.noiseBuf();
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3900; f.Q.value = 0.8;
        const g = c.createGain(); g.gain.setValueAtTime(0.018, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        src.connect(f); f.connect(g); g.connect(this.musicGain); src.start(t); src.stop(t + 0.09);
      }
      // bass drone every bar
      if (!this.muted && step % 16 === 0) {
        const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 110;
        const g = c.createGain(); g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.085, t + 0.3); g.gain.linearRampToValueAtTime(0.001, t + stepDur * 15);
        o.connect(g); g.connect(this.musicGain); o.start(t); o.stop(t + stepDur * 16);
      }
      this.musicStep++;
    };
    tick();
    this.musicTimer = setInterval(tick, stepDur * 1000);
  }
  drumSting() {
    if (!this.ctx || !this.master) return; const c = this.ctx;
    [0, 0.16, 0.38].forEach((off, i) => {
      const t = c.currentTime + off;
      const o = c.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(i === 2 ? 130 : 88, t);
      o.frequency.exponentialRampToValueAtTime(38, t + 0.3);
      const g = c.createGain(); g.gain.setValueAtTime(0.65, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      o.connect(g); g.connect(this.master!); o.start(t); o.stop(t + 0.42);
    });
  }
}
const audio = new GameAudio();
const panOf = (f: Fighter) => (f.isPlayer ? -0.28 : 0.28); // stereo side per fighter

/* ================= Renderer / Scene ================= */
let renderer: THREE.WebGLRenderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch {
  $('loadText').textContent = 'المتصفح لا يدعم WebGL — جرّب متصفحاً أحدث';
  throw new Error('no webgl');
}
/* Quality tiers: 2 high, 1 balanced, 0 performance. Round 9 rebalance:
   Amine reported the image looked very low quality — the v1.6 lag fix had
   over-corrected (auto started balanced, DPR cap 1.3, dynamic resolution
   could crater to 58% => ~0.75x CSS pixels, very soft on a ~2.6-DPR phone).
   Now auto AIMS HIGH and only steps down gently on sustained low FPS, with
   high resolution floors; manual tiers are visibly distinct and fixed. */
const isTouchDevice = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
let quality = settings.qualityMode === 'high' ? 2 : settings.qualityMode === 'balanced' ? 1 : settings.qualityMode === 'perf' ? 0 : 2;
let renderScale = 1; // dynamic resolution multiplier, adapted in the main loop (auto only)
const QUALITY_DPR = [1.15, 1.75, 2.25];
const SCALE_FLOOR = [0.7, 0.8, 0.85]; // never crater: sharpness first
const MAX_ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const effectiveDpr = () => Math.min(window.devicePixelRatio || 1, QUALITY_DPR[quality]) * renderScale;
function applyQuality() {
  const dpr = Math.min(window.devicePixelRatio || 1, QUALITY_DPR[quality]) * renderScale;
  renderer.setPixelRatio(Math.max(0.7, dpr));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = quality > 0;
  renderer.shadowMap.autoUpdate = false; // throttled in renderFrame
  if (typeof sun !== 'undefined' && sun) {
    sun.castShadow = quality > 0;
    const size = quality === 2 ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
  }
  if (typeof composer !== 'undefined' && composer) composer.setSize(innerWidth, innerHeight);
  if (detailPebbles) detailPebbles.count = [70, 170, 280][quality];
  if (detailTufts) detailTufts.count = [0, 90, 170][quality];
  if (dustMotes) dustMotes.visible = quality > 0;
  if (shaftsGroup) shaftsGroup.visible = quality > 0 && shaftsGroup.userData.arenaOk === true;
  if (distantMountains) distantMountains.count = [14, 24, 36][quality];
  if (distantTemples) distantTemples.count = [6, 10, 16][quality];
}
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
$('game').appendChild(renderer.domElement);
/* Bloom post-processing (perf-guarded: high quality only, auto-off on slow devices) */
let composer: EffectComposer | null = null;
let bloomPass: UnrealBloomPass | null = null;
/* Round 8 ground detail / atmosphere (assigned after arena build; counts by quality) */
let detailPebbles: THREE.InstancedMesh | null = null;
let detailTufts: THREE.InstancedMesh | null = null;
let dustMotes: THREE.Points | null = null;
let shaftsGroup: THREE.Group | null = null;
let distantMountains: THREE.InstancedMesh | null = null;
let distantTemples: THREE.InstancedMesh | null = null;
let heroLandmark: THREE.Group | null = null;
let heroGlowMat: THREE.MeshBasicMaterial | null = null;
function setupComposer() {
  try {
    // MSAA render target (WebGL2): without samples the bloom path lost the
    // canvas antialiasing entirely and edges went jaggy/soft.
    const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { samples: 4, type: THREE.HalfFloatType });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    // bloom at 3/4 resolution on high (was half: looked smeared)
    bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth * 0.75, innerHeight * 0.75), 0.55, 0.65, 0.82);
    const origSetSize = bloomPass.setSize.bind(bloomPass);
    bloomPass.setSize = (w: number, h: number) => origSetSize(Math.max(2, Math.round(w * 0.75)), Math.max(2, Math.round(h * 0.75)));
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  } catch { composer = null; }
}
let frameNo = 0;
function renderFrame() {
  frameNo++;
  // shadow map: every frame on high, every 2nd on balanced, off on perf
  if (quality === 2 || (quality === 1 && frameNo % 2 === 0)) renderer.shadowMap.needsUpdate = true;
  if (composer && settings.bloom && !settings.batterySaver && quality === 2) composer.render();
  else renderer.render(scene, camera);
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2e2a55);
try { // image-based lighting so metal/ice/water PBR reads realistically (one-time cost)
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  pmrem.dispose();
} catch { /* environment is optional */ }
scene.fog = new THREE.Fog(0x58406b, 38, 120);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 300);
camera.position.set(0, 3, 10);

const hemi = new THREE.HemisphereLight(0xffd9b0, 0x33415e, 0.95); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffb36b, 2.6);
sun.position.set(-22, 26, -14); sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
sun.shadow.camera.left = -17; sun.shadow.camera.right = 17; sun.shadow.camera.top = 17; sun.shadow.camera.bottom = -17;
sun.shadow.camera.far = 80; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x8fb7ff, 0.55); fill.position.set(18, 12, 20); scene.add(fill);
/* Rim/back light so fighters separate from the background (color per arena) */
const rimDir = new THREE.DirectionalLight(0xffd9a0, 1.35); rimDir.position.set(14, 9, -24); scene.add(rimDir);
setupComposer();
applyQuality();
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer?.setSize(innerWidth, innerHeight);
});

/* Sky dome with gradient */
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x2b3a7a) }, mid: { value: new THREE.Color(0xb85c7a) }, bot: { value: new THREE.Color(0xff9e57) },
    sunDir: { value: new THREE.Vector3(-0.48, 0.22, -0.85).normalize() }, sunCol: { value: new THREE.Color(0xffc98a) }, uTime: { value: 0 } },
  vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol; uniform float uTime;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
    void main(){ vec3 d=normalize(vP); float h=d.y;
      vec3 c=h>0.25?mix(mid,top,smoothstep(0.25,0.85,h)):mix(bot,mid,smoothstep(-0.08,0.25,h));
      float sd=max(dot(d,sunDir),0.0);
      c+=sunCol*(pow(sd,220.0)*1.6+pow(sd,10.0)*0.38+pow(sd,2.5)*0.14);
      vec2 cuv=d.xz/(abs(h)+0.28)*1.35+vec2(uTime*0.008,uTime*0.003);
      float cl=noise(cuv)*0.62+noise(cuv*2.7)*0.38;
      float cmask=smoothstep(0.58,0.85,cl)*smoothstep(0.02,0.22,h)*smoothstep(0.95,0.45,h);
      c=mix(c,mix(mid,vec3(1.0),0.55)+sunCol*pow(sd,3.0)*0.35,cmask*0.5);
      vec2 cuv2=d.xz/(abs(h)+0.42)*3.1+vec2(-uTime*0.005,uTime*0.002);
      float cl2=noise(cuv2)*0.6+noise(cuv2*3.3)*0.4;
      float cmask2=smoothstep(0.66,0.92,cl2)*smoothstep(0.10,0.34,h)*smoothstep(0.98,0.55,h);
      c=mix(c,mix(top,vec3(1.0),0.72)+sunCol*pow(sd,4.0)*0.28,cmask2*0.34);
      c+=bot*smoothstep(0.16,0.0,abs(h-0.015))*0.20;
      float moon=max(dot(d,normalize(vec3(0.55,0.42,-0.72))),0.0);
      c+=vec3(0.82,0.88,1.0)*(pow(moon,420.0)*0.85+pow(moon,36.0)*0.10)*smoothstep(0.45,0.05,length(top));
      gl_FragColor=vec4(c,1.0); }`,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(160, 24, 16), skyMat));
/* Sun disc + stars */
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(7, 32), new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: false, transparent: true, opacity: 0.95 }));
sunDisc.position.set(-70, 22, -120); sunDisc.lookAt(0, 4, 0); scene.add(sunDisc);
const starGeo = new THREE.BufferGeometry();
{ const p = new Float32Array(600 * 3); for (let i = 0; i < 600; i++) { const a = rand(0, Math.PI * 2), e = rand(0.15, 1.4), r = 145; p[i * 3] = Math.cos(a) * Math.cos(e) * r; p[i * 3 + 1] = Math.sin(e) * r; p[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; } starGeo.setAttribute('position', new THREE.BufferAttribute(p, 3)); }
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.35, fog: false }));
scene.add(stars);
/* Round 13 sky & hero-prop polish: distant silhouette depth layers
   (instanced mountains + temple spires, 2 draw calls, quality-scaled
   counts) and one hero landmark gate behind the arena, tinted per map. */
{
  const silMat = new THREE.MeshBasicMaterial({ color: 0x2c2a4a, fog: true });
  const silMat2 = new THREE.MeshBasicMaterial({ color: 0x1e1c38, fog: true });
  distantMountains = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 5), silMat, 36);
  distantTemples = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.62, 1, 6), silMat2, 16);
  const dummy = new THREE.Object3D();
  let seed = 12345; const srnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + srnd() * 0.14, r = 104 + srnd() * 38;
    const h = 11 + srnd() * 17, w = 15 + srnd() * 19;
    dummy.position.set(Math.cos(a) * r, h / 2 - 4, Math.sin(a) * r);
    dummy.scale.set(w, h, w); dummy.rotation.set(0, srnd() * 3, 0);
    dummy.updateMatrix(); distantMountains.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.19 + srnd() * 0.2, r = 64 + srnd() * 18;
    const h = 11 + srnd() * 13;
    dummy.position.set(Math.cos(a) * r, h / 2 - 3.4, Math.sin(a) * r);
    dummy.scale.set(4.6 + srnd() * 2.6, h, 4.6 + srnd() * 2.6); dummy.rotation.set(0, srnd() * 3, 0);
    dummy.updateMatrix(); distantTemples.setMatrixAt(i, dummy.matrix);
  }
  distantMountains.instanceMatrix.needsUpdate = true;
  distantTemples.instanceMatrix.needsUpdate = true;
  distantMountains.frustumCulled = false; distantTemples.frustumCulled = false;
  scene.add(distantMountains); scene.add(distantTemples);
  heroLandmark = new THREE.Group();
  const gateMat = new THREE.MeshStandardMaterial({ color: 0x4a4238, roughness: 0.92, flatShading: true });
  const gateTrim = new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: 0.45, metalness: 0.5, emissive: 0x6a4a12, emissiveIntensity: 0.5 });
  for (const sx of [-7.5, 7.5]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.55, 17, 8), gateMat);
    pillar.position.set(sx, 5.2, 0); heroLandmark.add(pillar);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.4, 8), gateTrim);
    cap.position.set(sx, 15.2, 0); heroLandmark.add(cap);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(19.5, 1.5, 1.7), gateMat);
  beam.position.set(0, 13.2, 0); heroLandmark.add(beam);
  const beam2 = new THREE.Mesh(new THREE.BoxGeometry(15.5, 1.1, 1.4), gateMat);
  beam2.position.set(0, 10.6, 0); heroLandmark.add(beam2);
  heroGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.85, fog: false });
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(1.55, 0), heroGlowMat);
  orb.scale.y = 1.55; orb.position.set(0, 16.6, 0); heroLandmark.add(orb);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.14, 8, 40), heroGlowMat);
  ring.position.set(0, 16.6, 0); heroLandmark.add(ring);
  heroLandmark.position.set(0, 0, -38); heroLandmark.scale.setScalar(1.18);
  scene.add(heroLandmark);
  distantMountains.count = [14, 24, 36][quality]; distantTemples.count = [6, 10, 16][quality];
}

/* ================= Arena ================= */
const arena = new THREE.Group(); scene.add(arena);
const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8d8577, roughness: 0.95 });
const darkStone = new THREE.MeshStandardMaterial({ color: 0x5d574c, roughness: 1 });
const trimMat = new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: 0.55, metalness: 0.35 });
function canvasTexture(draw: (g: CanvasRenderingContext2D, s: number) => void, size = 1024): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAX_ANISO; return t;
}
const floorTex = canvasTexture((g, s) => {
  g.fillStyle = '#7a7263'; g.fillRect(0, 0, s, s);
  const cx = s / 2;
  for (let r = s * 0.48; r > 30; r -= 64) {
    g.beginPath(); g.arc(cx, cx, r, 0, Math.PI * 2);
    g.fillStyle = (Math.floor(r / 64) % 2) ? '#847b6a' : '#71695a'; g.fill();
    g.strokeStyle = 'rgba(40,34,26,.55)'; g.lineWidth = 3; g.stroke();
    const seg = Math.max(8, Math.floor(r / 26));
    g.strokeStyle = 'rgba(40,34,26,.35)'; g.lineWidth = 2;
    for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2 + r; g.beginPath(); g.moveTo(cx + Math.cos(a) * (r - 64), cx + Math.sin(a) * (r - 64)); g.lineTo(cx + Math.cos(a) * r, cx + Math.sin(a) * r); g.stroke(); }
  }
  // element emblem quarters
  const cols = ['#2196f3', '#689f38', '#f4511e', '#f9a825'];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const x = cx + Math.cos(a) * s * 0.31, y = cx + Math.sin(a) * s * 0.31;
    g.beginPath(); g.arc(x, y, 52, 0, Math.PI * 2); g.fillStyle = cols[i] + '55'; g.fill();
    g.strokeStyle = cols[i]; g.lineWidth = 6; g.stroke();
    g.beginPath(); g.arc(x, y, 26, 0, Math.PI * 2); g.fillStyle = cols[i]; g.fill();
  }
  g.beginPath(); g.arc(cx, cx, 74, 0, Math.PI * 2); g.strokeStyle = '#c9a86a'; g.lineWidth = 8; g.stroke();
  g.beginPath(); g.arc(cx, cx, 40, 0, Math.PI * 2); g.fillStyle = 'rgba(201,168,106,.5)'; g.fill();
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rand(30, 90)},${rand(26, 70)},${rand(18, 50)},${rand(0.04, 0.16)})`; g.fillRect(rand(0, s), rand(0, s), rand(1, 4), rand(1, 4)); }
});
const floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 1.6, 56), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78, envMapIntensity: 0.55 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; arena.add(floor);
const rim = new THREE.Mesh(new THREE.TorusGeometry(ARENA_R + 1.6, 0.32, 10, 64), trimMat);
rim.rotation.x = Math.PI / 2; rim.position.y = 0.12; arena.add(rim);
const base = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 2.4, ARENA_R + 4.5, 3.2, 40), darkStone);
base.position.y = -1.65; arena.add(base);
const ground = new THREE.Mesh(new THREE.CircleGeometry(150, 32), new THREE.MeshStandardMaterial({ color: 0x3d5a3a, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -3.25; arena.add(ground);

/* Pillars + braziers */
interface Torch { flame: THREE.Mesh; light: THREE.PointLight | null; flare: number; pos: THREE.Vector3 }
const torches: Torch[] = [];
const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa726, transparent: true, opacity: 0.92 });
const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0.95 });
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
  const x = Math.cos(a) * (ARENA_R + 3.4), z = Math.sin(a) * (ARENA_R + 3.4);
  const col = new THREE.Group(); col.position.set(x, 0, z);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 6.4, 12), stoneMat);
  shaft.position.y = 3.2; shaft.castShadow = true; col.add(shaft);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 1.7), trimMat); cap.position.y = 6.6; cap.castShadow = true; col.add(cap);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.6, 1.8), darkStone); foot.position.y = 0.3; col.add(foot);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.35, 0.45, 12), new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.7, metalness: 0.4 }));
  bowl.position.y = 7.05; col.add(bowl);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.25, 10), flameMat.clone());
  flame.position.y = 7.85; col.add(flame);
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.8, 8), flameCoreMat);
  core.position.y = 7.7; col.add(core);
  let light: THREE.PointLight | null = null;
  if (i % 2 === 0) { light = new THREE.PointLight(0xff9040, 60, 26, 1.9); light.position.set(x, 7.9, z); scene.add(light); }
  torches.push({ flame, light, flare: 0, pos: new THREE.Vector3(x, 7.85, z) });
  arena.add(col);
}
/* Pond, rocks, trees, mountains, crystals */
const pondUniforms = { uTime: { value: 0 } };
const pondMat = new THREE.ShaderMaterial({
  uniforms: pondUniforms, transparent: true,
  vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform float uTime;
    void main(){ vec2 c=vUv-0.5; float r=length(c)*2.0;
      float rip=sin(r*34.0-uTime*2.6)*0.5+sin((vUv.x+vUv.y)*46.0+uTime*1.7)*0.5;
      vec3 deep=vec3(0.03,0.2,0.48), lite=vec3(0.35,0.75,1.0);
      vec3 col=mix(deep,lite,0.32+0.3*rip+0.25*(1.0-r));
      col+=vec3(1.0,0.75,0.45)*pow(max(rip,0.0),6.0)*0.35;
      float foam=smoothstep(0.86,0.99,r)*(0.55+0.45*sin(r*60.0-uTime*3.4));
      col=mix(col,vec3(0.92,0.98,1.0),foam*0.6);
      gl_FragColor=vec4(col,0.92); }`,
});
const pond = new THREE.Mesh(new THREE.CircleGeometry(4.6, 28), pondMat);
pond.rotation.x = -Math.PI / 2; pond.position.set(-ARENA_R - 8, -3.1, 7); arena.add(pond);
const pond2 = pond.clone(); pond2.position.set(ARENA_R + 9, -3.1, -6); pond2.scale.setScalar(0.75); arena.add(pond2);
const rockMat = new THREE.MeshStandardMaterial({ color: 0x6d6558, roughness: 1, flatShading: true });
for (let i = 0; i < 26; i++) {
  const a = rand(0, Math.PI * 2), r = rand(ARENA_R + 6, ARENA_R + 30);
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.7, 2.6), 0), rockMat);
  rock.position.set(Math.cos(a) * r, rand(-3.2, -1.6), Math.sin(a) * r);
  rock.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3)); arena.add(rock);
}
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 1 });
const leafMats = [0x2f6b33, 0x47753a, 0x8a6b35, 0x7a4a30].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }));
const treesGroup = new THREE.Group(); arena.add(treesGroup);
for (let i = 0; i < 30; i++) {
  const a = rand(0, Math.PI * 2), r = rand(ARENA_R + 9, ARENA_R + 42);
  const tree = new THREE.Group(); tree.position.set(Math.cos(a) * r, -3.25, Math.sin(a) * r);
  const h = rand(2.6, 4.6);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, h, 7), trunkMat); trunk.position.y = h / 2; tree.add(trunk);
  const lm = leafMats[i % leafMats.length];
  for (let k = 0; k < 3; k++) {
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(1.1, 1.9), 1), lm);
    blob.position.set(rand(-0.7, 0.7), h + rand(0.4, 1.6), rand(-0.7, 0.7)); tree.add(blob);
  }
  treesGroup.add(tree);
}
const mtnMat = new THREE.MeshStandardMaterial({ color: 0x4a4a72, roughness: 1 });
const snowMat = new THREE.MeshStandardMaterial({ color: 0xeceff5, roughness: 0.8, flatShading: true });
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * Math.PI * 2 + rand(-0.15, 0.15), r = rand(82, 118), h = rand(20, 38);
  const m = new THREE.Mesh(new THREE.ConeGeometry(rand(16, 28), h, 18), mtnMat);
  m.position.set(Math.cos(a) * r, h / 2 - 4, Math.sin(a) * r); arena.add(m);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(rand(5, 8), h * 0.3, 6), snowMat);
  cap.position.set(m.position.x, h - 4 - h * 0.14, m.position.z); arena.add(cap);
}
const crystals: THREE.Mesh[] = [];
{ const cols = [0x4fc3f7, 0x9ccc65, 0xff7043, 0xfff59d];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, r = ARENA_R + 5.2;
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(rand(0.5, 0.95), 0),
      new THREE.MeshStandardMaterial({ color: cols[i % 4], emissive: cols[i % 4], emissiveIntensity: 0.25, roughness: 0.25, transparent: true, opacity: 0.92 }));
    c.position.set(Math.cos(a) * r, rand(0.35, 0.7), Math.sin(a) * r); c.scale.set(0.72, 1.55, 0.72); c.rotation.y = rand(0, 3);
    crystals.push(c); arena.add(c);
  } }
/* Guardian statues + hanging lanterns (shared set dressing) */
const statueEyes: THREE.Mesh[] = [];
{
  const robeMat = new THREE.MeshStandardMaterial({ color: 0x6a6257, roughness: 0.95 });
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const st = new THREE.Group();
    st.position.set(Math.cos(a) * (ARENA_R + 6.4), 0, Math.sin(a) * (ARENA_R + 6.4));
    st.lookAt(0, 0, 0);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.3, 0.9, 10), darkStone); ped.position.y = 0.45; st.add(ped);
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.92, 3.1, 12), robeMat); robe.position.y = 2.45; robe.castShadow = true; st.add(robe);
    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), robeMat);
    shoulders.position.y = 3.95; shoulders.scale.set(1.25, 0.62, 0.8); st.add(shoulders);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), robeMat); head.position.y = 4.55; st.add(head);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0xffd54f, emissiveIntensity: 1.6, roughness: 0.2 });
    for (const ex of [-0.14, 0.14]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), eyeMat);
      eye.position.set(ex, 4.6, 0.36); st.add(eye); statueEyes.push(eye);
    }
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.13, 8, 20), darkStone);
    hood.position.set(0, 4.58, -0.05); hood.rotation.x = 0.35; st.add(hood);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 4.4, 7), trunkMat);
    staff.position.set(0.85, 2.9, 0.25); st.add(staff);
    const gemCols = [0x4fc3f7, 0x9ccc65, 0xff7043, 0xfff59d];
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({ color: gemCols[i], emissive: gemCols[i], emissiveIntensity: 1.4, roughness: 0.25 }));
    gem.position.set(0.85, 5.25, 0.25); st.add(gem);
    arena.add(st);
  }
  const lampCols = [0xffb74d, 0xff8a65, 0xffe082, 0xffccbc];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const x = Math.cos(a) * (ARENA_R + 2.1), z = Math.sin(a) * (ARENA_R + 2.1);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.5, 7), trunkMat);
    post.position.set(x, 1.25, z); arena.add(post);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10),
      new THREE.MeshStandardMaterial({ color: lampCols[i % 4], emissive: lampCols[i % 4], emissiveIntensity: 1.25, roughness: 0.6, transparent: true, opacity: 0.94 }));
    lamp.scale.y = 1.25; lamp.position.set(x, 2.75, z); arena.add(lamp);
    const capL = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.28, 8), darkStone);
    capL.position.set(x, 3.18, z); arena.add(capL);
  }
}
/* Destructible crates & boulders inside arena */
interface Crate { mesh: THREE.Mesh; hp: number; alive: boolean; home: THREE.Vector3 }
const crates: Crate[] = [];
const crateTex = canvasTexture((g, s2) => {
  g.fillStyle = '#8a6844'; g.fillRect(0, 0, s2, s2);
  for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#7d5c3a' : '#966f47'; g.fillRect(0, i * s2 / 5, s2, s2 / 5 - 4); }
  g.strokeStyle = '#5d4028'; g.lineWidth = 26; g.strokeRect(13, 13, s2 - 26, s2 - 26);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(s2, s2); g.moveTo(s2, 0); g.lineTo(0, s2); g.lineWidth = 20; g.stroke();
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(60,40,20,${rand(0.05, 0.25)})`; g.fillRect(rand(0, s2), rand(0, s2), rand(4, 30), 2); }
}, 512);
const crateMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.9 });
function spawnCrates() {
  for (const c of crates) arena.remove(c.mesh);
  crates.length = 0;
  const spots: [number, number][] = [[-7, -7], [7, -7], [-7, 7], [7, 7], [0, -10.5], [0, 10.5]];
  spots.forEach(([x, z], i) => {
    const isRock = i >= 4;
    const mesh = isRock
      ? new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), rockMat)
      : new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), crateMat);
    mesh.position.set(x, isRock ? 0.7 : 0.58, z); mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.rotation.y = rand(0, 1);
    arena.add(mesh);
    crates.push({ mesh, hp: isRock ? 55 : 30, alive: true, home: mesh.position.clone() });
  });
}
spawnCrates();

/* Round 15 arena interaction: breakable pillars that collapse with debris,
   an in-arena water pool that slows + splashes, lava-crack telegraphs. */
interface Pillar { group: THREE.Group; hp: number; alive: boolean; fall: number; fallDir: number }
const pillars: Pillar[] = [];
const pillarMat = new THREE.MeshStandardMaterial({ color: 0x8d8577, roughness: 0.95, flatShading: true });
const pillarGeo = new THREE.CylinderGeometry(0.42, 0.55, 3.4, 9);
const capitalGeo = new THREE.BoxGeometry(1.25, 0.34, 1.25);
function spawnPillars() {
  for (const pl of pillars) arena.remove(pl.group);
  pillars.length = 0;
  for (const [x, z] of [[-8.8, -8.8], [8.8, -8.8], [-8.8, 8.8], [8.8, 8.8]] as [number, number][]) {
    const group = new THREE.Group();
    const shaft = new THREE.Mesh(pillarGeo, pillarMat);
    shaft.position.y = 1.7; shaft.castShadow = true; shaft.receiveShadow = true;
    const cap = new THREE.Mesh(capitalGeo, darkStone);
    cap.position.y = 3.55; cap.castShadow = true;
    const base = new THREE.Mesh(capitalGeo, darkStone);
    base.position.y = 0.17; base.receiveShadow = true;
    group.add(shaft, cap, base);
    group.position.set(x, 0, z);
    arena.add(group);
    pillars.push({ group, hp: 80, alive: true, fall: 0, fallDir: rand(0, Math.PI * 2) });
  }
}
spawnPillars();
function updatePillars(dt: number) {
  for (const pl of pillars) {
    if (pl.alive || pl.fall >= 1) continue;
    pl.fall = Math.min(1, pl.fall + dt * 1.5);
    const e = pl.fall * pl.fall;
    pl.group.rotation.set(Math.cos(pl.fallDir) * e * 1.45, 0, Math.sin(pl.fallDir) * e * 1.45);
    pl.group.position.y = -e * 0.25;
    if (Math.random() < 0.7)
      spawnParticles(pl.group.position.clone().add(new THREE.Vector3(rand(-1, 1), rand(0.2, 2.4), rand(-1, 1))), 0xbcaaa4, 3, 2.6, 0.9, 1.6, -2.2, 2.2);
    if (pl.fall >= 1) {
      spawnPuffs(pl.group.position.clone().setY(0.5), 0x9e9186, 7);
      spawnParticles(pl.group.position.clone().setY(0.4), 0x8d6e63, 36, 5, 1, 4.6, -8, 2);
      shake = Math.max(shake, 0.42);
    }
  }
}
/* Water pool zone (balance / water temple / moon falls) */
const POOL_POS = new THREE.Vector3(0, 0, 5.6);
const POOL_R = 3.3;
const poolMesh = new THREE.Mesh(new THREE.CircleGeometry(POOL_R, 36),
  new THREE.MeshStandardMaterial({ color: 0x1e88c7, transparent: true, opacity: 0.55, roughness: 0.12, metalness: 0.35, emissive: 0x0d47a1, emissiveIntensity: 0.35 }));
poolMesh.rotation.x = -Math.PI / 2;
poolMesh.position.set(POOL_POS.x, 0.055, POOL_POS.z);
poolMesh.receiveShadow = true;
arena.add(poolMesh);
function inPool(f: Fighter): boolean {
  return ((currentMap === 'water' || currentMap === 'falls' || currentMap === 'balance')
    || (typeof arenaCustom !== 'undefined' && arenaCustomActive() && arenaCustom.pool))
    && f.grounded && Math.hypot(f.pos().x - POOL_POS.x, f.pos().z - POOL_POS.z) < POOL_R;
}

let arenaMode: 'sunset' | 'night' = 'sunset';
function setArenaMode(mode: 'sunset' | 'night') {
  arenaMode = mode;
  if (mode === 'sunset') {
    (skyMat.uniforms.top.value as THREE.Color).set(0x2b3a7a);
    (skyMat.uniforms.mid.value as THREE.Color).set(0xb85c7a);
    (skyMat.uniforms.bot.value as THREE.Color).set(0xff9e57);
    scene.fog!.color.set(0x58406b); sun.color.set(0xffb36b); sun.intensity = 2.6;
    hemi.intensity = 0.95; fill.intensity = 0.55; sunDisc.visible = true;
    (stars.material as THREE.PointsMaterial).opacity = 0.3;
    crystals.forEach(c => ((c.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.25));
    torches.forEach(t => { if (t.light) t.light.intensity = 60; });
  } else {
    (skyMat.uniforms.top.value as THREE.Color).set(0x050818);
    (skyMat.uniforms.mid.value as THREE.Color).set(0x14204d);
    (skyMat.uniforms.bot.value as THREE.Color).set(0x274069);
    scene.fog!.color.set(0x0c1430); sun.color.set(0x9db8ff); sun.intensity = 1.15;
    hemi.intensity = 0.5; fill.intensity = 0.3; sunDisc.visible = false;
    (stars.material as THREE.PointsMaterial).opacity = 0.95;
    crystals.forEach(c => ((c.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.6));
    torches.forEach(t => { if (t.light) t.light.intensity = 110; });
  }
}

/* ================= Round 8 atmosphere & ground detail =================
   Cheap big-game dressing: additive light shafts in temple arenas, drifting
   dust motes, instanced pebbles + grass tufts. All quality-scaled counts,
   one draw call each, no per-frame allocation. */
{
  shaftsGroup = new THREE.Group();
  const shaftMat = new THREE.MeshBasicMaterial({ color: 0xffe9c4, transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 5; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6 + i * 0.5, 26, 12, 1, true), shaftMat);
    const a = (i / 5) * Math.PI * 2 + 0.6;
    cone.position.set(Math.cos(a) * 9.5, 11.5, Math.sin(a) * 9.5);
    cone.rotation.z = 0.42; cone.rotation.x = -0.18;
    shaftsGroup.add(cone);
  }
  shaftsGroup.userData.arenaOk = true;
  scene.add(shaftsGroup);
  // dust motes hanging in the arena air
  const moteN = 240;
  const motePos = new Float32Array(moteN * 3);
  for (let i = 0; i < moteN; i++) {
    const a = rand(0, Math.PI * 2), r = rand(1.5, ARENA_R + 3);
    motePos[i * 3] = Math.cos(a) * r; motePos[i * 3 + 1] = rand(0.3, 6.5); motePos[i * 3 + 2] = Math.sin(a) * r;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  dustMotes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ color: 0xffe9c4, size: 0.09, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dustMotes);
  // instanced pebbles scattered on the arena floor
  const dummy = new THREE.Object3D();
  detailPebbles = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.11, 0),
    new THREE.MeshStandardMaterial({ color: 0x8d8577, roughness: 1, flatShading: true }), 280);
  for (let i = 0; i < 280; i++) {
    const a = rand(0, Math.PI * 2), r = Math.sqrt(Math.random()) * (ARENA_R + 1.2);
    dummy.position.set(Math.cos(a) * r, 0.035, Math.sin(a) * r);
    dummy.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    const s = rand(0.5, 1.9); dummy.scale.set(s, s * 0.55, s);
    dummy.updateMatrix(); detailPebbles.setMatrixAt(i, dummy.matrix);
  }
  detailPebbles.instanceMatrix.needsUpdate = true;
  detailPebbles.receiveShadow = true;
  arena.add(detailPebbles);
  // instanced grass tufts (temple/green arenas; recolored per arena)
  detailTufts = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.16, 0.55, 5),
    new THREE.MeshStandardMaterial({ color: 0x47753a, roughness: 0.95, flatShading: true }), 170);
  for (let i = 0; i < 170; i++) {
    const a = rand(0, Math.PI * 2), r = 9.5 + Math.sqrt(Math.random()) * (ARENA_R - 6.5);
    dummy.position.set(Math.cos(a) * r, 0.15, Math.sin(a) * r);
    dummy.rotation.set(rand(-0.22, 0.22), rand(0, 3), rand(-0.22, 0.22));
    const s = rand(0.45, 1.0); dummy.scale.set(s, s, s);
    dummy.updateMatrix(); detailTufts.setMatrixAt(i, dummy.matrix);
  }
  detailTufts.instanceMatrix.needsUpdate = true;
  arena.add(detailTufts);
}

/* ================= Particles ================= */
const PMAX = 2200;
const pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 3);
const pVel = new Float32Array(PMAX * 3), pLife = new Float32Array(PMAX), pMaxLife = new Float32Array(PMAX), pGrav = new Float32Array(PMAX);
const pBaseCol = new Float32Array(PMAX * 3);
let pCursor = 0;
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
for (let i = 0; i < PMAX; i++) pPos[i * 3 + 1] = -50;
const spriteTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.4, 'rgba(255,255,255,.75)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.3, map: spriteTex, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
particles.frustumCulled = false; scene.add(particles);
const _c = new THREE.Color();
let pActive = false;
function spawnParticles(pos: THREE.Vector3, color: number, count: number, speed = 4, life = 0.7, up = 2.5, grav = -4, spread = 1) {
  count = Math.max(1, Math.round(count * (quality === 2 ? 1 : quality === 1 ? 0.62 : 0.38) * (settings.batterySaver ? 0.45 : 1)));
  pActive = true;
  _c.set(color);
  for (let n = 0; n < count; n++) {
    const i = pCursor; pCursor = (pCursor + 1) % PMAX;
    pPos[i * 3] = pos.x + rand(-0.15, 0.15) * spread; pPos[i * 3 + 1] = pos.y + rand(-0.15, 0.15) * spread; pPos[i * 3 + 2] = pos.z + rand(-0.15, 0.15) * spread;
    const a = rand(0, Math.PI * 2), s = rand(0.25, 1) * speed;
    pVel[i * 3] = Math.cos(a) * s; pVel[i * 3 + 1] = rand(0.1, 1) * up; pVel[i * 3 + 2] = Math.sin(a) * s;
    const v = rand(0.65, 1.25);
    pBaseCol[i * 3] = _c.r * v; pBaseCol[i * 3 + 1] = _c.g * v; pBaseCol[i * 3 + 2] = _c.b * v;
    pLife[i] = pMaxLife[i] = life * rand(0.55, 1.25); pGrav[i] = grav;
  }
}
function updateParticles(dt: number) {
  if (!pActive) return;
  let anyAlive = false;
  for (let i = 0; i < PMAX; i++) {
    if (pLife[i] <= 0) continue;
    anyAlive = true;
    pLife[i] -= dt;
    if (pLife[i] <= 0) { pPos[i * 3 + 1] = -50; pCol[i * 3] = pCol[i * 3 + 1] = pCol[i * 3 + 2] = 0; continue; }
    pVel[i * 3 + 1] += pGrav[i] * dt;
    pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    if (pPos[i * 3 + 1] < 0.05) { pPos[i * 3 + 1] = 0.05; pVel[i * 3 + 1] *= -0.35; }
    const f = pLife[i] / pMaxLife[i];
    pCol[i * 3] = pBaseCol[i * 3] * f; pCol[i * 3 + 1] = pBaseCol[i * 3 + 1] * f; pCol[i * 3 + 2] = pBaseCol[i * 3 + 2] * f;
  }
  pActive = anyAlive;
  (pGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  (pGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
}
/* Expanding shockwave rings */
interface Ring { mesh: THREE.Mesh; t: number; dur: number; maxR: number; active: boolean }
const rings: Ring[] = [];
const ringGeo = new THREE.RingGeometry(0.82, 1, 40);
function spawnRing(pos: THREE.Vector3, color: number, maxR = 5, dur = 0.55, y = 0.25) {
  let r = rings.find(x => !x.active);
  if (!r) {
    if (rings.length >= 24) r = rings[0];
    else {
      const m = new THREE.Mesh(ringGeo,
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m);
      r = { mesh: m, t: 0, dur, maxR, active: false }; rings.push(r);
    }
  }
  (r.mesh.material as THREE.MeshBasicMaterial).color.set(color);
  (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9;
  r.mesh.position.set(pos.x, y, pos.z); r.mesh.visible = true;
  r.t = 0; r.dur = dur; r.maxR = maxR; r.active = true;
}
function updateRings(dt: number) {
  for (const r of rings) {
    if (!r.active) continue;
    r.t += dt; const f = r.t / r.dur;
    if (f >= 1) { r.active = false; r.mesh.visible = false; continue; }
    const s = 0.4 + f * r.maxR; r.mesh.scale.set(s, s, 1);
    (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - f);
  }
}

/* Ground impact decals (scorch / frost / cracks / swirl), pooled */
const decalTex: Record<ElementId, THREE.CanvasTexture> = {
  fire: canvasTexture((g, sz) => { g.clearRect(0, 0, sz, sz); const c = sz / 2;
    const gr = g.createRadialGradient(c, c, 10, c, c, c); gr.addColorStop(0, 'rgba(18,10,8,.92)'); gr.addColorStop(0.55, 'rgba(40,18,10,.75)'); gr.addColorStop(0.82, 'rgba(120,45,12,.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(c, c, c, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 260; i++) { const a = rand(0, 6.28), r = rand(0, c * 0.9); g.fillStyle = `rgba(255,${Math.floor(rand(90, 170))},40,${rand(0.2, 0.7)})`; g.fillRect(c + Math.cos(a) * r, c + Math.sin(a) * r, rand(2, 6), rand(2, 6)); } }, 256),
  water: canvasTexture((g, sz) => { g.clearRect(0, 0, sz, sz); const c = sz / 2;
    const gr = g.createRadialGradient(c, c, 10, c, c, c); gr.addColorStop(0, 'rgba(190,235,255,.85)'); gr.addColorStop(0.6, 'rgba(120,200,250,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(c, c, c, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 26; i++) { const a = rand(0, 6.28); g.lineWidth = rand(1, 3); g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * rand(c * 0.4, c), c + Math.sin(a) * rand(c * 0.4, c)); g.stroke(); } }, 256),
  earth: canvasTexture((g, sz) => { g.clearRect(0, 0, sz, sz); const c = sz / 2;
    const gr = g.createRadialGradient(c, c, 10, c, c, c); gr.addColorStop(0, 'rgba(62,42,26,.9)'); gr.addColorStop(0.65, 'rgba(90,64,40,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(c, c, c, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(30,20,12,.95)'; for (let i = 0; i < 20; i++) { let x = c, y = c; const a = rand(0, 6.28); g.lineWidth = rand(2, 5); g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += Math.cos(a + rand(-0.5, 0.5)) * rand(18, 42); y += Math.sin(a + rand(-0.5, 0.5)) * rand(18, 42); g.lineTo(x, y); } g.stroke(); } }, 256),
  air: canvasTexture((g, sz) => { g.clearRect(0, 0, sz, sz); const c = sz / 2;
    for (let r = c * 0.95; r > 18; r -= 20) { g.strokeStyle = `rgba(255,245,180,${0.16 + (c - r) / c * 0.4})`; g.lineWidth = rand(5, 11);
      g.beginPath(); g.arc(c, c, r, rand(0, 3), rand(3.4, 6.2)); g.stroke(); } }, 256),
  spirit: canvasTexture((g, sz) => { g.clearRect(0, 0, sz, sz); const c = sz / 2;
    const gr = g.createRadialGradient(c, c, 8, c, c, c); gr.addColorStop(0, 'rgba(209,196,233,.9)'); gr.addColorStop(0.55, 'rgba(124,77,255,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(c, c, c, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(100,255,218,.85)'; g.lineWidth = 4;
    g.beginPath(); g.ellipse(c, c, c * 0.82, c * 0.4, -0.42, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 40; i++) { const a = rand(0, 6.28), r = rand(10, c * 0.9); g.fillStyle = `rgba(255,255,255,${rand(0.3, 0.9)})`; g.fillRect(c + Math.cos(a) * r, c + Math.sin(a) * r, 3, 3); } }, 256),
};
interface Decal { mesh: THREE.Mesh; life: number }
const decals: Decal[] = [];
function spawnDecal(pos: THREE.Vector3, el: ElementId, scale = 2.6) {
  let d = decals.find(x => x.life <= 0);
  if (!d) {
    if (decals.length >= 36) d = decals[0];
    else {
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 26),
        new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0 }));
      mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 2; scene.add(mesh);
      d = { mesh, life: 0 }; decals.push(d);
    }
  }
  const m = d.mesh.material as THREE.MeshBasicMaterial;
  m.map = decalTex[el]; m.opacity = 0.88; m.needsUpdate = true;
  d.mesh.position.set(pos.x, 0.055 + Math.random() * 0.02, pos.z);
  d.mesh.rotation.z = rand(0, Math.PI * 2);
  d.mesh.scale.setScalar(scale * rand(0.85, 1.25));
  d.mesh.visible = true; d.life = 13;
}
function updateDecals(dt: number) {
  for (const d of decals) {
    if (d.life <= 0) continue;
    d.life -= dt;
    const m = d.mesh.material as THREE.MeshBasicMaterial;
    if (d.life < 3) m.opacity = Math.max(0, 0.88 * d.life / 3);
    if (d.life <= 0) d.mesh.visible = false;
  }
}

/* ================= Model loading ================= */
// fighter GLBs are Meshopt-compressed (v1.3: 15.7MB -> 6.9MB total); loader created per attempt in loadModelOnce
interface LoadedModel { scene: THREE.Group; animations: THREE.AnimationClip[] }
/* Cache by model path: spirit reuses the Oracle GLB, so spirit/air share one download+decode */
const modelCache = new Map<string, Promise<LoadedModel>>();
const modelProgressCbs = new Map<ElementId, Set<(f: number) => void>>();
function loadModelOnce(el: ElementId): Promise<LoadedModel> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => { if (!settled) { settled = true; reject(new Error('model timeout')); } }, 60000);
    // fresh loader per attempt so a failed attempt leaves no stale manager state behind
    const attemptLoader = new GLTFLoader();
    attemptLoader.setMeshoptDecoder(MeshoptDecoder);
    attemptLoader.load(ELEMENTS[el].model,
      g => { if (!settled) { settled = true; clearTimeout(timer); resolve({ scene: g.scene, animations: g.animations }); } },
      ev => { if (ev.total > 0) modelProgressCbs.get(el)?.forEach(cb => cb(ev.loaded / ev.total)); },
      err => { if (!settled) { settled = true; clearTimeout(timer); reject(err); } });
  });
}
function loadModel(el: ElementId, onProgress?: (f: number) => void): Promise<LoadedModel> {
  if (onProgress) {
    if (!modelProgressCbs.has(el)) modelProgressCbs.set(el, new Set());
    modelProgressCbs.get(el)!.add(onProgress);
  }
  const cacheKey = ELEMENTS[el].model;
  let p = modelCache.get(cacheKey);
  if (!p) {
    p = (async () => {
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try { return await loadModelOnce(el); }
        catch (e) {
          lastErr = e;
          if (attempt < 2) {
            $('loadText').textContent = `الاتصال بطيء… كنعاود تحميل ${ELEMENTS[el].title} (${attempt + 2}/3)`;
            await new Promise(r => setTimeout(r, 900 * (attempt + 1)));
          }
        }
      }
      throw lastErr;
    })();
    modelCache.set(cacheKey, p);
    // never cache a failure forever: evict so the retry button can really retry
    p.catch(() => { if (modelCache.get(cacheKey) === p) modelCache.delete(cacheKey); });
  }
  return p;
}
/* Procedural cloth: woven fabric + element trim pattern (near-white map, tinted by outfit color) */
const clothTex: Record<ElementId, THREE.CanvasTexture> = (() => {
  const make = (trim: string, motif: (g: CanvasRenderingContext2D, x: number, y: number, r: number) => void) => {
    const t = canvasTexture((g, sz) => {
      g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, sz, sz);
      const cell = sz / 32;
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        g.fillStyle = (x + y) % 2 ? 'rgba(120,120,120,.20)' : 'rgba(255,255,255,.22)';
        g.fillRect(x * cell, y * cell, cell, cell);
      }
      g.strokeStyle = 'rgba(90,90,90,.28)'; g.lineWidth = 1;
      for (let i = 0; i <= 32; i += 2) {
        g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, sz); g.stroke();
        g.beginPath(); g.moveTo(0, i * cell); g.lineTo(sz, i * cell); g.stroke();
      }
      // trim bands with motifs
      for (const yy of [sz * 0.16, sz * 0.66]) {
        g.fillStyle = trim; g.fillRect(0, yy, sz, sz * 0.035); g.fillRect(0, yy + sz * 0.13, sz, sz * 0.035);
        g.fillStyle = 'rgba(70,70,70,.55)';
        for (let i = 0; i < 6; i++) motif(g, (i + 0.5) * sz / 6, yy + sz * 0.082, sz * 0.038);
      }
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(80,80,80,${rand(0.03, 0.1)})`; g.fillRect(rand(0, sz), rand(0, sz), rand(1, 3), 1); }
    }, 256);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3);
    return t;
  };
  const diamond = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fill();
  };
  const drop = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x + r, y + r * 0.4, x, y + r);
    g.quadraticCurveTo(x - r, y + r * 0.4, x, y - r); g.fill();
  };
  const flame = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x + r * 0.9, y, x + r * 0.35, y + r);
    g.quadraticCurveTo(x, y + r * 0.55, x - r * 0.35, y + r); g.quadraticCurveTo(x - r * 0.9, y, x, y - r); g.fill();
  };
  const swirl = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    g.lineWidth = r * 0.42; g.strokeStyle = 'rgba(70,70,70,.55)';
    g.beginPath(); g.arc(x, y, r * 0.72, 0.4, Math.PI * 1.75); g.stroke();
  };
  return {
    water: make('rgba(255,255,255,.95)', drop),
    earth: make('rgba(255,236,180,.95)', diamond),
    fire: make('rgba(255,220,160,.95)', flame),
    air: make('rgba(255,255,255,.95)', swirl),
    spirit: make('rgba(100,255,218,.95)', diamond),
  };
})();
/* Alternate colorway cloth (Round 11): denser trim bands, gold/silver thread */
const clothTexAlt: Record<ElementId, THREE.CanvasTexture> = (() => {
  const makeAlt = (trim: string, band: string) => {
    const t = canvasTexture((g, sz) => {
      g.fillStyle = '#dedede'; g.fillRect(0, 0, sz, sz);
      const cell = sz / 40;
      for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
        g.fillStyle = (x + y) % 2 ? 'rgba(105,105,105,.24)' : 'rgba(255,255,255,.26)';
        g.fillRect(x * cell, y * cell, cell, cell);
      }
      for (const yy of [sz * 0.1, sz * 0.38, sz * 0.66, sz * 0.9]) {
        g.fillStyle = band; g.fillRect(0, yy, sz, sz * 0.055);
        g.fillStyle = trim;
        for (let i = 0; i < 10; i++) {
          const x = (i + 0.5) * sz / 10, y = yy + sz * 0.028, r = sz * 0.02;
          g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fill();
        }
      }
      for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(70,70,70,${rand(0.03, 0.09)})`; g.fillRect(rand(0, sz), rand(0, sz), rand(1, 3), 1); }
    }, 256);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3);
    return t;
  };
  return {
    water: makeAlt('rgba(224,247,250,.98)', 'rgba(0,105,146,.9)'),
    earth: makeAlt('rgba(255,236,179,.98)', 'rgba(62,39,35,.9)'),
    fire: makeAlt('rgba(255,224,178,.98)', 'rgba(127,0,0,.92)'),
    air: makeAlt('rgba(255,248,225,.98)', 'rgba(230,126,0,.9)'),
    spirit: makeAlt('rgba(209,196,233,.98)', 'rgba(49,27,146,.92)'),
  };
})();
/* Per-element alternate colorways (Round 11): 8 = dawn (mastery 2), 9 = legend (mastery 5) */
const OUTFIT_NAMES: Record<ElementId, [string, string]> = {
  water: ['فجر الشلال', 'أسطورة المدّ'], earth: ['فجر الوادي', 'أسطورة الجبل'],
  fire: ['فجر اللهب', 'أسطورة البركان'], air: ['فجر النسيم', 'أسطورة العاصفة'], spirit: ['فجر الروح', 'أسطورة الحارس'],
};
const OUTFIT_COLS: Record<ElementId, [number, number]> = {
  water: [0x4fc3f7, 0x0d2b5c], earth: [0xa1887f, 0x2e1a12],
  fire: [0xff8a50, 0x4a0d0d], air: [0xfff59d, 0x7a4d00], spirit: [0xb388ff, 0x1a0b38],
};
interface CosmeticMats { hair: { m: THREE.MeshStandardMaterial; base: THREE.Color }[]; cloth: { m: THREE.MeshStandardMaterial; base: THREE.Color }[] }
function recolorModel(root: THREE.Object3D, def: ElementDef, skinVariant: number, custom: Cosmetic = defaultCosmetic(), collect?: CosmeticMats) {
  root.traverse(o => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true; mesh.frustumCulled = false;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const cloned = mats.map(m => {
      const c = (m as THREE.MeshStandardMaterial).clone();
      const name = (c.name || '').toLowerCase();
      for (const [key, col] of def.recolor) {
        if (name.includes(key)) {
          const tex = skinVariant >= 8 ? clothTexAlt[def.id] : clothTex[def.id];
          c.map = tex; c.bumpMap = tex; c.bumpScale = 0.9; c.roughnessMap = tex; c.roughness = 0.66; c.envMapIntensity = 0.72; // R17 woven cloth: normal-ish bump + roughness variation + soft sheen
          c.color.set(col).lerp(new THREE.Color(0xffffff), 0.12);
          c.emissive = new THREE.Color(col); c.emissiveIntensity = 0.14;
          if (skinVariant === 1) { c.emissive = new THREE.Color(0x664d00); c.emissiveIntensity = 0.55; }
          if (skinVariant === 3) { c.color.set(0x4a148c).lerp(new THREE.Color(0xffd54f), 0.22); c.emissive = new THREE.Color(0x6a1b9a); c.emissiveIntensity = 0.5; }
          if (skinVariant === 4) { c.color.set(0x14142b).lerp(new THREE.Color(col), 0.28); c.emissive = new THREE.Color(0x7c4dff); c.emissiveIntensity = 0.42; }
          if (skinVariant === 5) { c.color.set(0xe0f2f1).lerp(new THREE.Color(col), 0.35); c.emissive = new THREE.Color(0x26a69a); c.emissiveIntensity = 0.5; }
          if (skinVariant === 6) { c.color.set(0x1a1a3e).lerp(new THREE.Color(0xffd54f), 0.3); c.emissive = new THREE.Color(0xffb300); c.emissiveIntensity = 0.62; }
          if (skinVariant === 8) { c.color.set(OUTFIT_COLS[def.id][0]).lerp(new THREE.Color(0xffffff), 0.38); c.emissive = new THREE.Color(OUTFIT_COLS[def.id][0]); c.emissiveIntensity = 0.34; }
          if (skinVariant === 9) { c.color.set(OUTFIT_COLS[def.id][1]).lerp(new THREE.Color(0xffd54f), 0.2); c.emissive = new THREE.Color(def.color); c.emissiveIntensity = 0.36; }
          if (skinVariant === 10) { c.color.set(0xe8f4fc).lerp(new THREE.Color(col), 0.3); c.emissive = new THREE.Color(0x81d4fa); c.emissiveIntensity = 0.45; }
          if (collect) collect.cloth.push({ m: c, base: c.color.clone() });
          if (custom.accent > 0) { c.color.lerp(new THREE.Color(ACCENT_COLS[custom.accent].hex), 0.48); c.emissive = new THREE.Color(ACCENT_COLS[custom.accent].hex); c.emissiveIntensity = Math.max(c.emissiveIntensity, 0.3); }
          break;
        }
      }
      const lname = name;
      if (/skin|body|face|head/.test(lname)) { c.roughness = 0.37; c.envMapIntensity = 1.02; c.metalness = 0; c.emissive = new THREE.Color(0x331a0c); c.emissiveIntensity = 0.19; } // R17 warmer fake subsurface + skin sheen
      else if (/hair|eyebrow|eyelash/.test(lname)) { c.roughness = 0.15; c.envMapIntensity = 1.55; c.emissive = new THREE.Color(def.color); c.emissiveIntensity = 0.05;
        if (collect && !/eyebrow|eyelash/.test(lname)) collect.hair.push({ m: c, base: c.color.clone() });
        if (custom.hair > 0 && !/eyebrow|eyelash/.test(lname)) { c.color.set(HAIR_COLS[custom.hair].hex); c.emissive = new THREE.Color(HAIR_COLS[custom.hair].hex); c.emissiveIntensity = 0.12; } } // hair sheen + tint
      else if (/eye/.test(lname)) { c.roughness = 0.04; c.envMapIntensity = 1.9; c.emissive = new THREE.Color(0x1a2438); c.emissiveIntensity = 0.85; } // wet eye shine
      else if (/metal|gold|buckle|beaded/.test(lname)) { c.roughness = 0.3; c.metalness = Math.max(c.metalness ?? 0, 0.55); c.envMapIntensity = 1.15; }
      else { c.roughness = Math.min(c.roughness ?? 0.85, 0.82); c.envMapIntensity = Math.max(c.envMapIntensity ?? 0.5, 0.55); }
      // keep character texture detail sharp at grazing angles (was anisotropy 1)
      for (const tex of [c.map, c.normalMap, c.roughnessMap, c.metalnessMap, c.emissiveMap, c.bumpMap])
        if (tex) tex.anisotropy = MAX_ANISO;
      if (def.id === 'spirit') { // ethereal material variant of the Oracle model
        c.emissive = new THREE.Color(0x4527a0); c.emissiveIntensity = Math.max(c.emissiveIntensity ?? 0, 0.34);
        c.roughness = Math.min(c.roughness ?? 0.8, 0.38); c.envMapIntensity = Math.max(c.envMapIntensity ?? 0.5, 1.05);
        if (/skin|body|face|head/.test(lname)) { c.color.lerp(new THREE.Color(0xd1c4e9), 0.42); c.emissive = new THREE.Color(0x311b92); c.emissiveIntensity = 0.3; }
      }
      return c;
    });
    mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
  });
}

/* ================= Arena variants (4 elemental + balance) ================= */
type MapId = 'balance' | 'water' | 'earth' | 'fire' | 'air' | 'night' | 'spirit' | 'library' | 'falls' | 'redwind';
const ALL_MAPS: MapId[] = ['balance', 'water', 'earth', 'fire', 'air', 'night', 'spirit', 'library', 'falls', 'redwind'];
/* Arena synergy elements (Round 11 arenas resonate with two/one elements) */
const MAP_SYNERGY: Partial<Record<MapId, ElementId[]>> = { library: ['earth', 'air'], falls: ['water'], spirit: ['spirit'], redwind: ['air', 'fire'] };
const mapSynergy = (map: MapId, el: ElementId) => map === el || (MAP_SYNERGY[map]?.includes(el) ?? false);
const mapGroups: Record<MapId, THREE.Group> = {
  balance: new THREE.Group(), water: new THREE.Group(), earth: new THREE.Group(), fire: new THREE.Group(), air: new THREE.Group(), night: new THREE.Group(), spirit: new THREE.Group(), library: new THREE.Group(), falls: new THREE.Group(), redwind: new THREE.Group(),
};
Object.values(mapGroups).forEach(g => { g.visible = false; arena.add(g); });
const animatedBits: { obj: THREE.Object3D; kind: string; base: number; phase: number }[] = [];

/* Raised platforms (shared, with step-up collision) */
const platforms: { pos: THREE.Vector3; r: number; h: number }[] = [
  { pos: new THREE.Vector3(-10.5, 0, 0), r: 2.3, h: 0.5 },
  { pos: new THREE.Vector3(10.5, 0, 0), r: 2.3, h: 0.5 },
];
for (const p of platforms) {
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r + 0.35, p.h, 24), stoneMat);
  disc.position.set(p.pos.x, p.h / 2, p.pos.z); disc.castShadow = true; disc.receiveShadow = true; arena.add(disc);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(p.r, 0.07, 8, 36), trimMat);
  trim.rotation.x = Math.PI / 2; trim.position.set(p.pos.x, p.h + 0.02, p.pos.z); arena.add(trim);
}
function groundHeightAt(x: number, z: number): number {
  for (const p of platforms) { const dx = x - p.pos.x, dz = z - p.pos.z; if (dx * dx + dz * dz < p.r * p.r) return p.h; }
  return 0;
}

/* --- Water arena: shallow pools, waterfall, ice, mist --- */
{
  const g = mapGroups.water;
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xbfe9ff, roughness: 0.18, metalness: 0.05, transparent: true, opacity: 0.92, emissive: 0x1a4a7a, emissiveIntensity: 0.45, flatShading: true });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rand(-0.1, 0.1), r = ARENA_R + rand(4.5, 8);
    const ice = new THREE.Mesh(new THREE.ConeGeometry(rand(0.5, 1.1), rand(2.2, 4.6), 6), iceMat);
    ice.position.set(Math.cos(a) * r, rand(0.4, 1.4), Math.sin(a) * r);
    ice.rotation.z = rand(-0.22, 0.22); ice.castShadow = true; g.add(ice);
  }
  // shallow pools at arena edges
  const poolMat = new THREE.MeshStandardMaterial({ color: 0x1e88e5, roughness: 0.08, transparent: true, opacity: 0.82, emissive: 0x0d3a6e, emissiveIntensity: 0.7 });
  [[-12.5, -9], [12.5, 9], [-12.5, 9.5], [12.5, -9.5]].forEach(([x, z]) => {
    const pool = new THREE.Mesh(new THREE.CircleGeometry(3.1, 26), poolMat);
    pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.06, z); g.add(pool);
    const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(2.7, 26),
      new THREE.MeshBasicMaterial({ map: spriteTex, color: 0xffca7a, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }));
    glowDisc.rotation.x = -Math.PI / 2; glowDisc.position.set(x + 0.7, 0.1, z - 0.5); g.add(glowDisc);
    animatedBits.push({ obj: glowDisc, kind: 'poolglow', base: 0.32, phase: rand(0, 9) });
    const ringEdge = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.14, 8, 36), iceMat);
    ringEdge.rotation.x = Math.PI / 2; ringEdge.position.set(x, 0.1, z); g.add(ringEdge);
  });
  // waterfall behind
  const fallTex = canvasTexture((c2, s) => {
    c2.fillStyle = 'rgba(120,200,255,.85)'; c2.fillRect(0, 0, s, s);
    for (let i = 0; i < 240; i++) { c2.fillStyle = `rgba(255,255,255,${rand(0.15, 0.6)})`; c2.fillRect(rand(0, s), rand(0, s), rand(2, 6), rand(30, 130)); }
  }, 512);
  fallTex.wrapS = fallTex.wrapT = THREE.RepeatWrapping;
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(13, 30),
    new THREE.MeshBasicMaterial({ map: fallTex, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false }));
  fall.position.set(0, 11, -ARENA_R - 17); g.add(fall);
  animatedBits.push({ obj: fall, kind: 'waterfall', base: 0, phase: 0 });
  const cliff = new THREE.Mesh(new THREE.ConeGeometry(15, 30, 7), new THREE.MeshStandardMaterial({ color: 0x546e7a, roughness: 1, flatShading: true }));
  cliff.position.set(0, 9, -ARENA_R - 24); g.add(cliff);
  // wooden bridges over pools
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x795548, roughness: 0.9 });
  [[-12.5, -9], [12.5, 9]].forEach(([x, z]) => {
    for (let i = -2; i <= 2; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 2.1), woodMat);
      plank.position.set(x + i * 0.95, 0.32 + Math.cos(i * 0.55) * 0.16, z); plank.castShadow = true; g.add(plank);
    }
  });
}
/* --- Earth arena: canyon walls, cracked floor, boulders --- */
{
  const g = mapGroups.earth;
  const canyonMat = new THREE.MeshStandardMaterial({ color: 0x8a6a4e, roughness: 1, flatShading: true });
  const canyonMat2 = new THREE.MeshStandardMaterial({ color: 0x6d5138, roughness: 1, flatShading: true });
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2, r = ARENA_R + rand(7.5, 11);
    const h = rand(7, 15);
    const wall = new THREE.Mesh(new THREE.ConeGeometry(rand(3.2, 5.4), h, 6), i % 2 ? canyonMat : canyonMat2);
    wall.position.set(Math.cos(a) * r, h / 2 - 3.4, Math.sin(a) * r);
    wall.rotation.y = rand(0, 3); wall.castShadow = true; g.add(wall);
  }
  const crackTex = canvasTexture((c2, s) => {
    c2.clearRect(0, 0, s, s);
    c2.strokeStyle = 'rgba(46,32,20,.85)';
    for (let i = 0; i < 46; i++) {
      c2.lineWidth = rand(2, 6); c2.beginPath();
      let x = rand(0, s), y = rand(0, s); c2.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += rand(-90, 90); y += rand(-90, 90); c2.lineTo(x, y); }
      c2.stroke();
    }
    for (let i = 0; i < 1500; i++) { c2.fillStyle = `rgba(120,90,55,${rand(0.1, 0.35)})`; c2.fillRect(rand(0, s), rand(0, s), rand(2, 7), rand(2, 7)); }
  }, 512);
  const overlay = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 1.4, 48),
    new THREE.MeshStandardMaterial({ map: crackTex, transparent: true, roughness: 1, depthWrite: false }));
  overlay.rotation.x = -Math.PI / 2; overlay.position.y = 0.03; overlay.receiveShadow = true; g.add(overlay);
  for (let i = 0; i < 10; i++) {
    const a = rand(0, Math.PI * 2), r = rand(ARENA_R + 3.5, ARENA_R + 6);
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.9, 2), 0), canyonMat2);
    b.position.set(Math.cos(a) * r, rand(-0.4, 0.7), Math.sin(a) * r); b.castShadow = true; g.add(b);
  }
  // stone arch gate
  const archMat = stoneMat;
  [-3.4, 3.4].forEach(x => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.4, 1.1), archMat);
    post.position.set(x, 3.2, -ARENA_R - 4.6); post.castShadow = true; g.add(post);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(9.4, 1, 1.3), trimMat);
  beam.position.set(0, 6.9, -ARENA_R - 4.6); beam.castShadow = true; g.add(beam);
}
/* --- Fire arena: lava channels, basalt, embers, glow --- */
{
  const g = mapGroups.fire;
  const basaltTex = canvasTexture((c2, s) => {
    c2.fillStyle = 'rgba(26,20,22,.88)'; c2.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) { c2.fillStyle = `rgba(${rand(45, 85)},${rand(32, 55)},${rand(30, 50)},${rand(0.15, 0.5)})`; c2.fillRect(rand(0, s), rand(0, s), rand(3, 12), rand(3, 12)); }
  }, 512);
  const overlay = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 1.4, 48),
    new THREE.MeshStandardMaterial({ map: basaltTex, transparent: true, roughness: 0.95, depthWrite: false }));
  overlay.rotation.x = -Math.PI / 2; overlay.position.y = 0.03; overlay.receiveShadow = true; g.add(overlay);
  const lavaUniforms = { uTime: { value: 0 } };
  const lavaMat = new THREE.ShaderMaterial({
    uniforms: lavaUniforms,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float uTime;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 p=vec2(vUv.x*9.0-uTime*0.55, vUv.y*2.2);
        float n=noise(p)*0.65+noise(p*2.6+3.7)*0.35;
        vec3 c=mix(vec3(0.32,0.05,0.01),vec3(1.0,0.36,0.02),smoothstep(0.3,0.72,n));
        c=mix(c,vec3(1.0,0.85,0.35),smoothstep(0.72,0.95,n));
        float edge=smoothstep(0.0,0.24,vUv.y)*smoothstep(1.0,0.76,vUv.y);
        gl_FragColor=vec4(c*(0.75+0.55*edge),1.0); }`,
  });
  animatedBits.push({ obj: new THREE.Object3D(), kind: 'lavaTime', base: 0, phase: 0 });
  (animatedBits[animatedBits.length - 1].obj as unknown as { uniforms: typeof lavaUniforms }).uniforms = lavaUniforms;
  const lavaCore = new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.32 });
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const chan = new THREE.Mesh(new THREE.PlaneGeometry(11, 1.15), lavaMat);
    chan.rotation.x = -Math.PI / 2; chan.rotation.z = -a;
    chan.position.set(Math.cos(a) * 9.6, 0.07, Math.sin(a) * 9.6); g.add(chan);
    const core = new THREE.Mesh(new THREE.PlaneGeometry(11, 0.2), lavaCore);
    core.rotation.x = -Math.PI / 2; core.rotation.z = -a;
    core.position.set(Math.cos(a) * 9.6, 0.09, Math.sin(a) * 9.6); g.add(core);
    animatedBits.push({ obj: core, kind: 'lava', base: 0.45, phase: i * 1.7 });
  }
  const lavaRing = new THREE.Mesh(new THREE.RingGeometry(ARENA_R - 0.4, ARENA_R + 1.2, 56), lavaMat);
  lavaRing.rotation.x = -Math.PI / 2; lavaRing.position.y = 0.05; g.add(lavaRing);
  const basaltMat = new THREE.MeshStandardMaterial({ color: 0x2b2326, roughness: 1, flatShading: true });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + rand(-0.1, 0.1), r = ARENA_R + rand(6, 12), h = rand(4, 11);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(rand(1.6, 3.2), h, 6), basaltMat);
    spire.position.set(Math.cos(a) * r, h / 2 - 3.2, Math.sin(a) * r); spire.castShadow = true; g.add(spire);
  }
  const glow = new THREE.PointLight(0xff5a00, 160, 46, 1.8); glow.position.set(0, 3.2, 0); g.add(glow);
  animatedBits.push({ obj: glow, kind: 'lavalight', base: 160, phase: 0 });
}
/* --- Air arena: sky temple, clouds, flags, floating rocks --- */
{
  const g = mapGroups.air;
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92, flatShading: true });
  for (let i = 0; i < 34; i++) {
    const a = rand(0, Math.PI * 2), r = rand(ARENA_R + 5, ARENA_R + 46);
    const cloud = new THREE.Group();
    const n = 3 + Math.floor(rand(0, 3));
    for (let k = 0; k < n; k++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(1.6, 3.4), 1), cloudMat);
      puff.position.set(rand(-2.4, 2.4), rand(-0.5, 0.6), rand(-1.4, 1.4)); puff.scale.y = 0.55; cloud.add(puff);
    }
    cloud.position.set(Math.cos(a) * r, rand(-7.5, -2.2), Math.sin(a) * r);
    g.add(cloud);
    animatedBits.push({ obj: cloud, kind: 'cloud', base: cloud.position.x, phase: rand(0, 9) });
  }
  const flagCols = [0x2196f3, 0xffffff, 0xe53935, 0x43a047, 0xfdd835];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.cos(a) * (ARENA_R + 2.6), z = Math.sin(a) * (ARENA_R + 2.6);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 6.2, 8), trunkMat);
    pole.position.set(x, 3.1, z); pole.castShadow = true; g.add(pole);
    for (let k = 0; k < 5; k++) {
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.6),
        new THREE.MeshStandardMaterial({ color: flagCols[(i + k) % 5], side: THREE.DoubleSide, roughness: 0.85 }));
      flag.position.set(x + 0.45, 5.7 - k * 0.68, z);
      flag.rotation.y = -a + Math.PI / 2;
      g.add(flag);
      animatedBits.push({ obj: flag, kind: 'flag', base: flag.rotation.y, phase: rand(0, 9) });
    }
  }
  for (let i = 0; i < 9; i++) {
    const a = rand(0, Math.PI * 2), r = rand(ARENA_R + 7, ARENA_R + 20);
    const rock = new THREE.Mesh(new THREE.ConeGeometry(rand(1.2, 2.4), rand(2.4, 4.4), 7), rockMat);
    rock.rotation.x = Math.PI;
    rock.position.set(Math.cos(a) * r, rand(1.5, 7), Math.sin(a) * r);
    rock.castShadow = true; g.add(rock);
    animatedBits.push({ obj: rock, kind: 'floatrock', base: rock.position.y, phase: rand(0, 9) });
  }
}
/* --- Spirit arena: floating islands, portal ring, spirit orbs --- */
{
  const g = mapGroups.spirit;
  const overlay = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 1.5, 52),
    new THREE.MeshStandardMaterial({ color: 0x0d3b4c, roughness: 0.35, transparent: true, opacity: 0.72, emissive: 0x0a4a5e, emissiveIntensity: 0.55, depthWrite: false }));
  overlay.rotation.x = -Math.PI / 2; overlay.position.y = 0.035; overlay.receiveShadow = true; g.add(overlay);
  const runeRing = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.09, 8, 64),
    new THREE.MeshBasicMaterial({ color: 0x64ffda, transparent: true, opacity: 0.85 }));
  runeRing.rotation.x = Math.PI / 2; runeRing.position.y = 0.09; g.add(runeRing);
  animatedBits.push({ obj: runeRing, kind: 'spiritring', base: 0, phase: 0 });
  const portal = new THREE.Mesh(new THREE.TorusGeometry(7.6, 0.34, 12, 64),
    new THREE.MeshStandardMaterial({ color: 0x26a69a, emissive: 0x64ffda, emissiveIntensity: 1.6, roughness: 0.3, transparent: true, opacity: 0.92 }));
  portal.position.set(0, 8.2, -ARENA_R - 15); g.add(portal);
  animatedBits.push({ obj: portal, kind: 'portal', base: 8.2, phase: 0 });
  const portalCore = new THREE.Mesh(new THREE.CircleGeometry(7.1, 48),
    new THREE.MeshBasicMaterial({ color: 0x7e57c2, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  portalCore.position.copy(portal.position); g.add(portalCore);
  animatedBits.push({ obj: portalCore, kind: 'portalcore', base: 0.3, phase: 1.3 });
  const isleMat = new THREE.MeshStandardMaterial({ color: 0x1d4e5e, roughness: 0.9, flatShading: true });
  const isleTop = new THREE.MeshStandardMaterial({ color: 0x2e7d6b, roughness: 0.85, flatShading: true });
  for (let i = 0; i < 16; i++) {
    const a = rand(0, Math.PI * 2), r = rand(ARENA_R + 8, ARENA_R + 38);
    const isle = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(rand(1.8, 4.2), rand(3.4, 6.5), 7), isleMat);
    cone.rotation.x = Math.PI; cone.position.y = -1.8; isle.add(cone);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(rand(1.7, 3.9), rand(1.9, 4.1), 0.7, 7), isleTop);
    top.position.y = 0.3; isle.add(top);
    if (i % 3 === 0) {
      const cry = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0),
        new THREE.MeshStandardMaterial({ color: 0x64ffda, emissive: 0x64ffda, emissiveIntensity: 1.5, roughness: 0.2 }));
      cry.position.y = 1.5; cry.scale.set(0.7, 1.7, 0.7); isle.add(cry);
    }
    isle.position.set(Math.cos(a) * r, rand(-2.5, 6.5), Math.sin(a) * r);
    g.add(isle);
    animatedBits.push({ obj: isle, kind: 'floatrock', base: isle.position.y, phase: rand(0, 9) });
  }
  for (let i = 0; i < 26; i++) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(rand(0.13, 0.3), 12, 10),
      new THREE.MeshBasicMaterial({ color: i % 3 ? 0x64ffda : 0xb388ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    const a = rand(0, Math.PI * 2), r = rand(4, ARENA_R + 9);
    orb.position.set(Math.cos(a) * r, rand(0.8, 7), Math.sin(a) * r);
    g.add(orb);
    animatedBits.push({ obj: orb, kind: 'spiritorb', base: orb.position.y, phase: rand(0, 9) });
  }
  const glow = new THREE.PointLight(0x26c6da, 130, 48, 1.8); glow.position.set(0, 5, -8); g.add(glow);
}

/* --- Library arena (Round 11): desert library ruins, earth/air synergy --- */
{
  const g = mapGroups.library;
  const sandTex = canvasTexture((c2, sz) => {
    c2.fillStyle = 'rgba(216,178,110,.92)'; c2.fillRect(0, 0, sz, sz);
    for (let i = 0; i < 5200; i++) { c2.fillStyle = `rgba(${rand(170, 240)},${rand(130, 195)},${rand(70, 120)},${rand(0.12, 0.4)})`; c2.fillRect(rand(0, sz), rand(0, sz), rand(2, 6), rand(1, 3)); }
    c2.strokeStyle = 'rgba(140,100,55,.35)';
    for (let i = 0; i < 26; i++) { c2.lineWidth = rand(2, 5); c2.beginPath(); c2.arc(rand(0, sz), rand(0, sz), rand(60, 220), rand(0, 3), rand(3, 6)); c2.stroke(); }
  }, 512);
  const overlay = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 1.6, 52),
    new THREE.MeshStandardMaterial({ map: sandTex, transparent: true, roughness: 1, depthWrite: false }));
  overlay.rotation.x = -Math.PI / 2; overlay.position.y = 0.035; overlay.receiveShadow = true; g.add(overlay);
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd8b26e, roughness: 1, flatShading: true });
  const ruinMat = new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: 0.95, flatShading: true });
  const ruinMat2 = new THREE.MeshStandardMaterial({ color: 0xa8824f, roughness: 1, flatShading: true });
  // dunes ring
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + rand(-0.12, 0.12), r = ARENA_R + rand(9, 20), h = rand(3.5, 8.5);
    const dune = new THREE.Mesh(new THREE.ConeGeometry(rand(4.5, 8), h, 7), sandMat);
    dune.position.set(Math.cos(a) * r, h / 2 - 2.6, Math.sin(a) * r); dune.scale.z = 0.62; dune.rotation.y = rand(0, 3); g.add(dune);
  }
  // broken columns + standing arches around the arena
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.31, r = ARENA_R + rand(3.6, 5.2);
    const broken = i % 3 === 1;
    const h = broken ? rand(1.6, 3) : rand(5.4, 7.6);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, h, 10), i % 2 ? ruinMat : ruinMat2);
    col.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
    if (broken) col.rotation.z = rand(-0.16, 0.16);
    col.castShadow = true; g.add(col);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 1.5), ruinMat2);
    cap.position.set(Math.cos(a) * r, h + 0.2, Math.sin(a) * r); cap.rotation.y = -a; cap.castShadow = true; g.add(cap);
    if (broken) { // fallen drum beside it
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.5, 10), ruinMat);
      drum.rotation.z = Math.PI / 2; drum.rotation.y = rand(0, 3);
      drum.position.set(Math.cos(a) * (r - 1.6), 0.55, Math.sin(a) * (r - 1.6)); drum.castShadow = true; g.add(drum);
    }
  }
  // bookshelves with instanced book spines (1 draw call for all books)
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0x6d4c2f, roughness: 0.9 });
  const bookGeo = new THREE.BoxGeometry(0.16, 0.62, 0.42);
  const bookMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const books = new THREE.InstancedMesh(bookGeo, bookMat, 240);
  const dummy = new THREE.Object3D(); const bookCols = [0xb71c1c, 0x1565c0, 0x2e7d32, 0xf9a825, 0x6a1b9a, 0x4e342e, 0x00838f, 0xef6c00];
  let bi = 0;
  for (let si = 0; si < 6; si++) {
    const a = si * Math.PI / 3 + 0.52, r = ARENA_R + 6.4;
    const sx = Math.cos(a) * r, sz2 = Math.sin(a) * r;
    const shelf = new THREE.Group(); shelf.position.set(sx, 0, sz2); shelf.rotation.y = -a - Math.PI / 2;
    for (const y of [0.35, 1.45, 2.55, 3.65]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.16, 0.72), shelfMat);
      board.position.y = y; board.castShadow = true; shelf.add(board);
    }
    for (const x of [-2.3, 0, 2.3]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.9, 0.72), shelfMat);
      side.position.set(x, 1.95, 0); side.castShadow = true; shelf.add(side);
    }
    g.add(shelf);
    shelf.updateMatrixWorld(true);
    for (const y of [0.74, 1.84, 2.94]) for (let k = 0; k < 13 && bi < 240; k++) {
      if (Math.random() < 0.14) continue; // gaps where scrolls were taken
      dummy.position.set(-2.05 + k * 0.34 + rand(-0.03, 0.03), y, rand(-0.05, 0.05));
      dummy.rotation.set(0, 0, Math.random() < 0.08 ? rand(-0.22, 0.22) : 0);
      dummy.scale.set(1, rand(0.82, 1.12), 1);
      dummy.updateMatrix();
      dummy.matrix.premultiply(shelf.matrixWorld);
      books.setMatrixAt(bi, dummy.matrix);
      books.setColorAt(bi, new THREE.Color(bookCols[Math.floor(rand(0, bookCols.length))]));
      bi++;
    }
  }
  books.count = bi; books.instanceMatrix.needsUpdate = true;
  if (books.instanceColor) books.instanceColor.needsUpdate = true;
  g.add(books);
  // giant open book monument behind the arena + floating pages
  const pageMat = new THREE.MeshStandardMaterial({ color: 0xf3e5c3, roughness: 0.9, side: THREE.DoubleSide });
  [-1, 1].forEach(side => {
    const page = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 6.4, 6, 1), pageMat);
    page.position.set(side * 2.15, 4.4, -ARENA_R - 13);
    page.rotation.y = side * -0.42; page.rotation.x = -0.12; page.castShadow = true; g.add(page);
  });
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6.8, 0.9), new THREE.MeshStandardMaterial({ color: 0x7b1f1f, roughness: 0.8 }));
  spine.position.set(0, 4.2, -ARENA_R - 13.6); g.add(spine);
  for (let i = 0; i < 22; i++) {
    const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), pageMat);
    const a = rand(0, Math.PI * 2), r = rand(3, ARENA_R + 6);
    pg.position.set(Math.cos(a) * r, rand(1, 6.5), Math.sin(a) * r);
    pg.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    g.add(pg);
    animatedBits.push({ obj: pg, kind: 'page', base: pg.position.y, phase: rand(0, 9) });
  }
  const glow = new THREE.PointLight(0xffca7a, 110, 46, 1.8); glow.position.set(0, 6, -10); g.add(glow);
}
/* --- Falls arena (Round 11): moonlit waterfall, water synergy --- */
{
  const g = mapGroups.falls;
  const poolMat = new THREE.MeshStandardMaterial({ color: 0x14406e, roughness: 0.06, transparent: true, opacity: 0.86, emissive: 0x0a2c52, emissiveIntensity: 0.8 });
  const overlay = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 1.6, 52), poolMat);
  overlay.rotation.x = -Math.PI / 2; overlay.position.y = 0.04; overlay.receiveShadow = true; g.add(overlay);
  const moonGlint = new THREE.Mesh(new THREE.CircleGeometry(5.2, 32),
    new THREE.MeshBasicMaterial({ map: spriteTex, color: 0xdceeff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
  moonGlint.rotation.x = -Math.PI / 2; moonGlint.position.set(-3.4, 0.09, -4.6); g.add(moonGlint);
  animatedBits.push({ obj: moonGlint, kind: 'poolglow', base: 0.4, phase: 2.2 });
  // twin waterfalls + cliff
  const fallTex2 = canvasTexture((c2, sz) => {
    c2.fillStyle = 'rgba(150,210,255,.8)'; c2.fillRect(0, 0, sz, sz);
    for (let i = 0; i < 320; i++) { c2.fillStyle = `rgba(255,255,255,${rand(0.2, 0.65)})`; c2.fillRect(rand(0, sz), rand(0, sz), rand(2, 5), rand(40, 150)); }
  }, 512);
  fallTex2.wrapS = fallTex2.wrapT = THREE.RepeatWrapping;
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x33465e, roughness: 1, flatShading: true });
  [[-7.5, 10, 15], [7.5, 8.5, 12.5], [0, 13, 19]].forEach(([x, w, h], i) => {
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(w, h * 1.9),
      new THREE.MeshBasicMaterial({ map: fallTex2, color: 0xeaf7ff, transparent: true, opacity: i === 2 ? 0.96 : 0.82, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    fall.position.set(x, h * 0.72, -ARENA_R - 14 - i * 2.5); g.add(fall);
    animatedBits.push({ obj: fall, kind: 'waterfall', base: 0, phase: i });
    const cliff = new THREE.Mesh(new THREE.ConeGeometry(w * 0.95, h * 2, 7), cliffMat);
    cliff.position.set(x, h * 0.55, -ARENA_R - 20 - i * 3); g.add(cliff);
    // mist burst at the base
    for (let k = 0; k < 5; k++) {
      const mist = new THREE.Mesh(new THREE.SphereGeometry(rand(0.9, 1.7), 12, 10),
        new THREE.MeshBasicMaterial({ map: spriteTex, color: 0xcfe9ff, transparent: true, opacity: 0.34, depthWrite: false }));
      mist.position.set(x + rand(-w / 3, w / 3), rand(0.5, 1.7), -ARENA_R - rand(8, 12));
      mist.scale.y = 0.55; g.add(mist);
      animatedBits.push({ obj: mist, kind: 'mist', base: mist.position.y, phase: rand(0, 9) });
    }
  });
  // wet rocks + glowing plants + fireflies orbs
  const rockMat2 = new THREE.MeshStandardMaterial({ color: 0x3d5468, roughness: 0.55, flatShading: true });
  for (let i = 0; i < 16; i++) {
    const a = rand(0, Math.PI * 2), r = rand(ARENA_R + 3, ARENA_R + 9);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.8, 2.1), 0), rockMat2);
    rock.position.set(Math.cos(a) * r, rand(-0.4, 0.8), Math.sin(a) * r);
    rock.rotation.set(rand(0, 3), rand(0, 3), 0); rock.castShadow = true; g.add(rock);
  }
  const glowPlant = new THREE.MeshStandardMaterial({ color: 0x26c6da, emissive: 0x26c6da, emissiveIntensity: 1.35, roughness: 0.4 });
  for (let i = 0; i < 26; i++) {
    const a = rand(0, Math.PI * 2), r = rand(ARENA_R - 1.2, ARENA_R + 5);
    const plant = new THREE.Mesh(new THREE.ConeGeometry(0.14, rand(0.5, 1.1), 6), glowPlant);
    plant.position.set(Math.cos(a) * r, 0.35, Math.sin(a) * r);
    plant.rotation.z = rand(-0.35, 0.35); g.add(plant);
    animatedBits.push({ obj: plant, kind: 'glowplant', base: 0, phase: rand(0, 9) });
  }
  for (let i = 0; i < 18; i++) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(rand(0.08, 0.17), 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xb3e5fc, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    const a = rand(0, Math.PI * 2), r = rand(3, ARENA_R + 7);
    orb.position.set(Math.cos(a) * r, rand(0.7, 5.5), Math.sin(a) * r);
    g.add(orb);
    animatedBits.push({ obj: orb, kind: 'spiritorb', base: orb.position.y, phase: rand(0, 9) });
  }
  const glow = new THREE.PointLight(0x7ab8ff, 120, 48, 1.8); glow.position.set(0, 5.5, -9); g.add(glow);
}
/* --- Red-wind canyon arena (Round 18): sunset strata walls, wind arch
   landmark, prayer flags, dead trees; air+fire synergy, telegraphed gusts --- */
{
  const g = mapGroups.redwind;
  const strata = [0x8a3b26, 0xa84e2e, 0xc46a3a, 0x9c452c, 0xb85a34].map(c =>
    new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true }));
  // layered canyon walls ringing the arena (merged static decor, cheap)
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + rand(-0.06, 0.06);
    const r = ARENA_R + rand(7, 13);
    const h = rand(7, 17);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(rand(2.6, 4.6), rand(4.2, 6.4), h, 7), strata[i % strata.length]);
    wall.position.set(Math.cos(a) * r, h / 2 - rand(0.5, 2), Math.sin(a) * r);
    wall.rotation.y = rand(0, 3); wall.castShadow = true; wall.receiveShadow = true; g.add(wall);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(rand(2.2, 3.6), rand(2.8, 4.2), rand(1.2, 2.4), 7), strata[(i + 2) % strata.length]);
    cap.position.set(Math.cos(a) * r, h - rand(0.5, 2) + 0.8, Math.sin(a) * r);
    cap.rotation.y = rand(0, 3); g.add(cap);
  }
  // hero landmark: natural wind arch behind the arena with a glowing ember orb
  const archMat = new THREE.MeshStandardMaterial({ color: 0x6e2f1e, roughness: 1, flatShading: true });
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.7, 11, 8), archMat);
  legL.position.set(-5.4, 5.5, -ARENA_R - 10); legL.rotation.z = 0.1; legL.castShadow = true; g.add(legL);
  const legR = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.7, 11, 8), archMat);
  legR.position.set(5.4, 5.5, -ARENA_R - 10); legR.rotation.z = -0.1; legR.castShadow = true; g.add(legR);
  const archTop = new THREE.Mesh(new THREE.TorusGeometry(5.4, 1.25, 9, 22, Math.PI), archMat);
  archTop.position.set(0, 10.6, -ARENA_R - 10); archTop.castShadow = true; g.add(archTop);
  const emberOrb = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 14),
    new THREE.MeshStandardMaterial({ color: 0xff7043, emissive: 0xff5722, emissiveIntensity: 1.7, roughness: 0.3 }));
  emberOrb.position.set(0, 13.4, -ARENA_R - 10); g.add(emberOrb);
  animatedBits.push({ obj: emberOrb, kind: 'spiritorb', base: 13.4, phase: 1.3 });
  const archGlow = new THREE.PointLight(0xff8a50, 130, 52, 1.8);
  archGlow.position.set(0, 8, -ARENA_R - 6); g.add(archGlow);
  // red sand overlay + scattered boulders (destructible crates/pillars are shared)
  const sand = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 1.6, 52),
    new THREE.MeshStandardMaterial({ color: 0x96502f, roughness: 0.96, emissive: 0x2a1006, emissiveIntensity: 0.28 }));
  sand.rotation.x = -Math.PI / 2; sand.position.y = 0.035; sand.receiveShadow = true; g.add(sand);
  for (let i = 0; i < 18; i++) {
    const a = rand(0, Math.PI * 2), r = rand(ARENA_R + 2.5, ARENA_R + 8);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.6, 1.9), 0), strata[i % strata.length]);
    rock.position.set(Math.cos(a) * r, rand(-0.3, 0.6), Math.sin(a) * r);
    rock.rotation.set(rand(0, 3), rand(0, 3), 0); rock.castShadow = true; g.add(rock);
  }
  // dead trees + prayer flags that flutter in the gusts
  const deadMat = new THREE.MeshStandardMaterial({ color: 0x4a3428, roughness: 1, flatShading: true });
  const flagCols = [0xff7043, 0xffca28, 0x4fc3f7, 0x9ccc65, 0xfff59d];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4, r = ARENA_R + rand(3.5, 6);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.2, rand(2.6, 3.8), 6), deadMat);
    trunk.position.set(x, 1.6, z); trunk.rotation.z = rand(-0.16, 0.16); trunk.castShadow = true; g.add(trunk);
    for (let k = 0; k < 3; k++) {
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, rand(1, 1.7), 5), deadMat);
      branch.position.set(x + rand(-0.5, 0.5), rand(2.6, 3.6), z + rand(-0.5, 0.5));
      branch.rotation.set(rand(-0.9, 0.9), 0, rand(-0.9, 0.9)); g.add(branch);
    }
    for (let k = 0; k < 4; k++) {
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.4),
        new THREE.MeshStandardMaterial({ color: flagCols[(i + k) % flagCols.length], side: THREE.DoubleSide, roughness: 0.9 }));
      flag.position.set(x + (k - 1.5) * 0.62, 3.1 - Math.abs(k - 1.5) * 0.14, z);
      flag.rotation.y = -a; g.add(flag);
      animatedBits.push({ obj: flag, kind: 'flag', base: flag.rotation.y, phase: rand(0, 9) });
    }
  }
}
/* --- Balance arena extras: banners + statues silhouettes --- */
const bannerTex = canvasTexture((g, sz) => {
  g.fillStyle = '#f0ead8'; g.fillRect(0, 0, sz, sz);
  g.fillStyle = 'rgba(90,70,40,.18)';
  for (let i = 0; i < 24; i++) g.fillRect(0, i * sz / 24, sz, 2);
  g.strokeStyle = 'rgba(70,52,28,.75)'; g.lineWidth = sz * 0.03; g.strokeRect(sz * 0.06, sz * 0.04, sz * 0.88, sz * 0.92);
  const cx = sz / 2, cy = sz * 0.4, r = sz * 0.24;
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.lineWidth = sz * 0.035; g.stroke();
  g.beginPath(); g.moveTo(cx, cy - r * 0.72); g.lineTo(cx + r * 0.72, cy); g.lineTo(cx, cy + r * 0.72); g.lineTo(cx - r * 0.72, cy);
  g.closePath(); g.fillStyle = 'rgba(70,52,28,.8)'; g.fill();
  g.fillStyle = 'rgba(70,52,28,.85)';
  for (let i = 0; i < 3; i++) { const y = sz * (0.72 + i * 0.09); g.fillRect(sz * 0.22, y, sz * 0.56, sz * 0.028); }
}, 256);
{
  const g = mapGroups.balance;
  const bannerCols = [0x1565c0, 0x33691e, 0xb71c1c, 0xf9a825];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const x = Math.cos(a) * (ARENA_R + 4.4), z = Math.sin(a) * (ARENA_R + 4.4);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 7.4, 8), trunkMat);
    pole.position.set(x, 3.7, z); g.add(pole);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.6),
      new THREE.MeshStandardMaterial({ color: bannerCols[i], map: bannerTex, side: THREE.DoubleSide, roughness: 0.85 }));
    banner.position.set(x, 5.2, z); banner.rotation.y = -a + Math.PI / 2; banner.castShadow = true; g.add(banner);
    animatedBits.push({ obj: banner, kind: 'banner', base: banner.rotation.y, phase: i * 2.1 });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12),
      new THREE.MeshStandardMaterial({ color: bannerCols[i], emissive: bannerCols[i], emissiveIntensity: 0.9, roughness: 0.3 }));
    orb.position.set(x, 7.65, z); g.add(orb);
  }
}

let currentMap: MapId = 'balance';
const MAP_INFO: Record<MapId, { ar: string; sky: [number, number, number]; fog: number; sun: number; sunI: number; hemiI: number; ambient: number; ambientCol: number; exp: number; fogNear: number; fogFar: number; rim: number; pebble: number; tuft: number | null; shafts: boolean }> = {
  balance: { ar: 'معبد التوازن', sky: [0x2b3a7a, 0xb85c7a, 0xff9e57], fog: 0x58406b, sun: 0xffb36b, sunI: 2.6, hemiI: 0.95, ambient: 0xffd9a0, ambientCol: 0xffca7a, exp: 1.14, fogNear: 34, fogFar: 118, rim: 0xffc98a, pebble: 0x8d8577, tuft: 0x47753a, shafts: true },
  water: { ar: 'معبد الماء والجليد', sky: [0x1a3a6e, 0x3d7ab8, 0xa8d8f0], fog: 0x5a86b8, sun: 0xd8ecff, sunI: 2.2, hemiI: 1.05, ambient: 0x9fd4ff, ambientCol: 0xbfe9ff, exp: 1.08, fogNear: 26, fogFar: 96, rim: 0xa8d8ff, pebble: 0xdceef7, tuft: 0xe8f4fb, shafts: true },
  earth: { ar: 'وادي الأرض الحجري', sky: [0x3a4a7a, 0xc98a5a, 0xf2c184], fog: 0x9a7a58, sun: 0xffcf9a, sunI: 2.7, hemiI: 0.9, ambient: 0xd8b083, ambientCol: 0xe6c79a, exp: 1.16, fogNear: 36, fogFar: 124, rim: 0xffd9a0, pebble: 0x9a7a58, tuft: 0x8a6b35, shafts: false },
  fire: { ar: 'ساحة البركان', sky: [0x14081e, 0x571f2e, 0xb23a17], fog: 0x3a1c20, sun: 0xff8a50, sunI: 1.9, hemiI: 0.62, ambient: 0xff7a30, ambientCol: 0xff9040, exp: 1.05, fogNear: 24, fogFar: 88, rim: 0xff7a30, pebble: 0x3a3230, tuft: null, shafts: false },
  night: { ar: 'معبد الليل', sky: [0x04061a, 0x14204d, 0x2c3e6e], fog: 0x0c1430, sun: 0xbdd2ff, sunI: 1.45, hemiI: 0.66, ambient: 0x9fd4ff, ambientCol: 0xbfe9ff, exp: 1.02, fogNear: 28, fogFar: 100, rim: 0x8fb7ff, pebble: 0x5d6a8a, tuft: 0x2c4a3a, shafts: true },
  air: { ar: 'معبد السماء', sky: [0x2a5aa8, 0x7ab8e8, 0xfdeec9], fog: 0xa8cbe8, sun: 0xfff2d8, sunI: 2.8, hemiI: 1.1, ambient: 0xffffff, ambientCol: 0xfff3b0, exp: 1.18, fogNear: 40, fogFar: 140, rim: 0xfff2d8, pebble: 0xb8c4cc, tuft: 0x6fae5a, shafts: true },
  library: { ar: 'مكتبة الرمال', sky: [0x3a3a6e, 0xc97a4a, 0xf7cf8a], fog: 0xb08a5a, sun: 0xffd9a0, sunI: 2.65, hemiI: 0.92, ambient: 0xffca7a, ambientCol: 0xe8c184, exp: 1.15, fogNear: 30, fogFar: 108, rim: 0xffca7a, pebble: 0xc9a86a, tuft: 0xa88a4a, shafts: true },
  falls: { ar: 'شلالات القمر', sky: [0x03081c, 0x12294d, 0x2e5a7a], fog: 0x10263e, sun: 0xcfe4ff, sunI: 1.55, hemiI: 0.72, ambient: 0x9fd4ff, ambientCol: 0xb3e5fc, exp: 1.06, fogNear: 24, fogFar: 96, rim: 0x9fd4ff, pebble: 0x4a6a86, tuft: 0x2e6a5e, shafts: true },
  redwind: { ar: 'وادي الرياح الحمراء', sky: [0x3a2a6e, 0xc25a3a, 0xff9e57], fog: 0x9c5a44, sun: 0xffa060, sunI: 2.75, hemiI: 0.9, ambient: 0xffab7a, ambientCol: 0xe08a5a, exp: 1.16, fogNear: 30, fogFar: 112, rim: 0xffab7a, pebble: 0xa85a38, tuft: 0x8a6b35, shafts: false },
  spirit: { ar: 'عالم الأرواح', sky: [0x071a2e, 0x14586e, 0x7e57c2], fog: 0x123a4d, sun: 0x9ff5e0, sunI: 1.9, hemiI: 0.92, ambient: 0x64ffda, ambientCol: 0x64ffda, exp: 1.1, fogNear: 22, fogFar: 92, rim: 0x64ffda, pebble: 0x2e6a72, tuft: 0x3aa88f, shafts: true },
};
function setMap(map: MapId) {
  currentMap = map;
  poolMesh.visible = map === 'water' || map === 'falls' || map === 'balance';
  (Object.keys(mapGroups) as MapId[]).forEach(k => { mapGroups[k].visible = k === map || (map === 'night' && k === 'balance'); });
  const info = MAP_INFO[map];
  (skyMat.uniforms.top.value as THREE.Color).set(info.sky[0]);
  (skyMat.uniforms.mid.value as THREE.Color).set(info.sky[1]);
  (skyMat.uniforms.bot.value as THREE.Color).set(info.sky[2]);
  scene.fog!.color.set(info.fog);
  (scene.fog as THREE.Fog).near = info.fogNear; (scene.fog as THREE.Fog).far = info.fogFar;
  renderer.toneMappingExposure = info.exp; // per-arena ACES grade
  { // R17 cheap arena gloss: wet/ice/spirit floors reflect light, dry stone stays matte
    const fm = floor.material as THREE.MeshStandardMaterial;
    const glossy = map === 'water' || map === 'falls' ? 0.32 : map === 'spirit' || map === 'night' ? 0.45 : map === 'balance' ? 0.58 : 0.8;
    fm.roughness = glossy; fm.envMapIntensity = glossy < 0.5 ? 1.15 : 0.55;
  }
  rimDir.color.set(info.rim);
  if (detailPebbles) (detailPebbles.material as THREE.MeshStandardMaterial).color.set(info.pebble);
  if (detailTufts) {
    detailTufts.visible = info.tuft !== null;
    if (info.tuft !== null) (detailTufts.material as THREE.MeshStandardMaterial).color.set(info.tuft);
  }
  if (shaftsGroup) { shaftsGroup.userData.arenaOk = info.shafts; shaftsGroup.visible = info.shafts && quality > 0; }
  if (dustMotes) (dustMotes.material as THREE.PointsMaterial).color.set(info.ambientCol);
  sun.color.set(info.sun); sun.intensity = info.sunI; hemi.intensity = info.hemiI;
  sunDisc.visible = map === 'night' || map === 'falls';
  (sunDisc.material as THREE.MeshBasicMaterial).color.set(map === 'night' || map === 'falls' ? 0xe8efff : 0xffd9a0);
  sunDisc.scale.setScalar(map === 'night' || map === 'falls' ? 0.55 : 1);
  (stars.material as THREE.PointsMaterial).opacity = map === 'night' || map === 'spirit' || map === 'falls' ? 1 : map === 'fire' ? 0.85 : 0.3;
  crystals.forEach(c => ((c.material as THREE.MeshStandardMaterial).emissiveIntensity = map === 'night' || map === 'spirit' || map === 'falls' ? 1.9 : map === 'fire' ? 1.1 : 0.3));
  torches.forEach(t => { if (t.light) t.light.intensity = map === 'night' ? 120 : map === 'fire' ? 95 : map === 'falls' ? 70 : 55; });
  pond.visible = pond2.visible = map === 'balance' || map === 'water' || map === 'falls';
  treesGroup.visible = map === 'balance' || map === 'earth' || map === 'air' || map === 'night' || map === 'falls';
  ground.visible = map !== 'spirit' && map !== 'air';
  (skyMat.uniforms.sunCol.value as THREE.Color).set(info.sun);
  const eyeCol = (['water', 'earth', 'fire', 'air'] as string[]).includes(map) ? ELEMENTS[map as ElementId].color
    : map === 'spirit' ? 0x64ffda : map === 'night' ? 0xb388ff : map === 'library' ? 0xffca7a : map === 'falls' ? 0x9fd4ff : map === 'redwind' ? 0xff7043 : 0xffd54f;
  for (const e of statueEyes) {
    const m = e.material as THREE.MeshStandardMaterial;
    m.color.set(eyeCol); m.emissive.set(eyeCol);
  }
  if (distantMountains) (distantMountains.material as THREE.MeshBasicMaterial).color.set(info.fog).lerp(new THREE.Color(info.sky[0]), 0.28);
  if (distantTemples) (distantTemples.material as THREE.MeshBasicMaterial).color.set(info.fog).lerp(new THREE.Color(0x0a0a18), 0.42);
  if (heroGlowMat) heroGlowMat.color.set(eyeCol);
  audio.setArena(map);
}
setMap('balance');
/* Round 12 performance audit: merge static arena decor by root+material+
   shadow flags. Animated bits, crates, crystals, statue eyes, torch flames,
   ponds, ground (visibility-toggled), instanced detail and transparent/
   shader/skinned meshes stay untouched, so map switching and animation
   behave exactly as before — only draw calls drop. Quality floors untouched. */
const perfMergeStats = { beforeMeshes: 0, afterMeshes: 0, mergedGroups: 0, mergedMeshes: 0, removedMeshes: 0 };
function mergeStaticDecor() {
  const excluded = new Set<THREE.Object3D>();
  const excludeTree = (o: THREE.Object3D) => { o.traverse(x => excluded.add(x)); };
  for (const b of animatedBits) excludeTree(b.obj);
  for (const c of crates) excluded.add(c.mesh);
  for (const c of crystals) excluded.add(c);
  for (const e of statueEyes) excluded.add(e);
  for (const t of torches) excluded.add(t.flame);
  excluded.add(pond); excluded.add(pond2); excluded.add(ground);
  if (detailPebbles) excluded.add(detailPebbles);
  if (detailTufts) excluded.add(detailTufts);
  const roots: THREE.Object3D[] = [treesGroup, ...Object.values(mapGroups), arena];
  const rootOf = (o: THREE.Object3D): THREE.Object3D => {
    let cur: THREE.Object3D | null = o;
    while (cur) { if (roots.includes(cur)) return cur; cur = cur.parent; }
    return arena;
  };
  arena.updateMatrixWorld(true);
  const candidates: THREE.Mesh[] = [];
  arena.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || excluded.has(m) || !m.visible) return;
    if ((m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
    if (Array.isArray(m.material)) return;
    const mat = m.material as THREE.Material;
    if (mat.transparent || (mat as THREE.ShaderMaterial).isShaderMaterial) return;
    if (!m.geometry?.attributes?.position) return;
    if (m.geometry.morphAttributes && Object.keys(m.geometry.morphAttributes).length) return;
    candidates.push(m);
  });
  perfMergeStats.beforeMeshes = candidates.length;
  const groups = new Map<string, { root: THREE.Object3D; mat: THREE.Material; cast: boolean; recv: boolean; order: number; meshes: THREE.Mesh[] }>();
  const worldPos = new THREE.Vector3();
  for (const m of candidates) {
    const root = rootOf(m);
    const mat = m.material as THREE.Material;
    /* Quadrant buckets keep some frustum culling after merging: one
       arena-wide merged mesh would draw every triangle every frame. */
    m.getWorldPosition(worldPos);
    const bucket = `${worldPos.x < 0 ? 0 : 1}${worldPos.z < 0 ? 0 : 1}`;
    const key = `${root.uuid}|${mat.uuid}|${m.castShadow ? 1 : 0}|${m.receiveShadow ? 1 : 0}|${m.renderOrder}|${bucket}`;
    let g = groups.get(key);
    if (!g) { g = { root, mat, cast: m.castShadow, recv: m.receiveShadow, order: m.renderOrder, meshes: [] }; groups.set(key, g); }
    g.meshes.push(m);
  }
  const invRoot = new THREE.Matrix4();
  for (const g of groups.values()) {
    if (g.meshes.length < 2) continue;
    g.root.updateMatrixWorld(true);
    invRoot.copy(g.root.matrixWorld).invert();
    const geos: THREE.BufferGeometry[] = [];
    for (const m of g.meshes) {
      let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const name of Object.keys(geo.attributes)) {
        if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name);
      }
      if (!geo.attributes.uv) {
        const count = geo.attributes.position.count;
        geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }
      if (!geo.attributes.normal) geo.computeVertexNormals();
      geo.clearGroups();
      const rel = new THREE.Matrix4().multiplyMatrices(invRoot, m.matrixWorld);
      geo.applyMatrix4(rel);
      geos.push(geo);
    }
    const merged = mergeGeometries(geos, false);
    for (const geo of geos) geo.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, g.mat);
    mesh.castShadow = g.cast; mesh.receiveShadow = g.recv; mesh.renderOrder = g.order;
    mesh.name = 'merged-static-decor';
    for (const m of g.meshes) m.parent?.remove(m);
    g.root.add(mesh);
    perfMergeStats.mergedGroups++;
    perfMergeStats.mergedMeshes += g.meshes.length;
    perfMergeStats.removedMeshes += g.meshes.length - 1;
  }
  perfMergeStats.afterMeshes = perfMergeStats.beforeMeshes - perfMergeStats.removedMeshes;
}
mergeStaticDecor();
function updateArenaBits(t: number, dt: number) {
  for (const b of animatedBits) {
    if (!b.obj.parent?.visible && b.obj.parent !== arena) { /* still cheap */ }
    switch (b.kind) {
      case 'waterfall': { const m = (b.obj as THREE.Mesh).material as THREE.MeshBasicMaterial; if (m.map) m.map.offset.y = -(t * 0.55 % 1); break; }
      case 'flag': b.obj.rotation.y = b.base + Math.sin(t * 3.2 + b.phase) * 0.38; break;
      case 'floatrock': b.obj.position.y = b.base + Math.sin(t * 0.8 + b.phase) * 0.55; b.obj.rotation.y += dt * 0.12; break;
      case 'cloud': b.obj.position.x = b.base + Math.sin(t * 0.07 + b.phase) * 3.2; break;
      case 'lava': b.obj.scale.y = 1 + Math.sin(t * 2.6 + b.phase) * 0.35; break;
      case 'lavalight': (b.obj as THREE.PointLight).intensity = b.base + Math.sin(t * 3.1) * 34; break;
      case 'spiritring': b.obj.rotation.z += dt * 0.25; break;
      case 'portal': b.obj.position.y = b.base + Math.sin(t * 0.7) * 0.5; b.obj.rotation.z += dt * 0.16; break;
      case 'portalcore': (b.obj as THREE.Mesh).material && (((b.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = b.base + Math.sin(t * 1.8 + b.phase) * 0.12); break;
      case 'page': b.obj.position.y = b.base + Math.sin(t * 0.9 + b.phase) * 0.65; b.obj.rotation.x += dt * 0.7; b.obj.rotation.y += dt * 0.9; break;
      case 'mist': b.obj.position.y = b.base + Math.sin(t * 0.7 + b.phase) * 0.3; { const ms = 1 + Math.sin(t * 1.3 + b.phase) * 0.18; b.obj.scale.set(ms, 0.55 * ms, ms); } break;
      case 'glowplant': b.obj.rotation.z = Math.sin(t * 1.8 + b.phase) * 0.16; break;
      case 'spiritorb': b.obj.position.y = b.base + Math.sin(t * 1.3 + b.phase) * 0.85; b.obj.position.x += Math.sin(t * 0.6 + b.phase) * dt * 0.7; break;
      case 'banner': b.obj.rotation.y = b.base + Math.sin(t * 2.1 + b.phase) * 0.3; b.obj.rotation.z = Math.sin(t * 2.7 + b.phase) * 0.055; b.obj.scale.x = 1 + Math.sin(t * 3.4 + b.phase) * 0.05; break;
      case 'poolglow': ((b.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = b.base + Math.sin(t * 1.7 + b.phase) * 0.13; break;
      case 'lavaTime': { const u = (b.obj as unknown as { uniforms?: { uTime: { value: number } } }).uniforms; if (u) u.uTime.value = t; break; }
    }
  }
  for (const tc of torches) {
    tc.flare = Math.max(0, tc.flare - dt * 1.6);
    const s = 1 + Math.sin(t * 11 + tc.pos.x) * 0.13 + tc.flare * 0.9;
    tc.flame.scale.set(s, 1 + Math.sin(t * 13 + tc.pos.z) * 0.18 + tc.flare * 1.2, s);
    if (tc.light) tc.light.intensity = (currentMap === 'fire' ? 95 : 55) + Math.sin(t * 9 + tc.pos.x * 2) * 9 + tc.flare * 130;
  }
  crystals.forEach((c, i) => { c.rotation.y += dt * 0.5; c.position.y += Math.sin(t * 1.6 + i) * dt * 0.14; });
  for (const e of statueEyes) (e.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.35 + Math.sin(t * 2.2) * 0.55;
  pondUniforms.uTime.value = t;
  if (heroLandmark) { heroLandmark.children[6].rotation.y += dt * 0.5; heroLandmark.children[7].rotation.z += dt * 0.32; heroLandmark.position.y = Math.sin(t * 0.5) * 0.22; }
  (skyMat.uniforms.uTime as { value: number }).value = t;
}

const blobShadowTex = canvasTexture((g, sz) => { g.clearRect(0, 0, sz, sz); const c = sz / 2;
  const gr = g.createRadialGradient(c, c, 4, c, c, c);
  gr.addColorStop(0, 'rgba(0,0,0,.95)'); gr.addColorStop(0.55, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(c, c, c, 0, Math.PI * 2); g.fill(); }, 128);
const iceShellGeo = new THREE.IcosahedronGeometry(0.92, 1);
const iceShellMat = new THREE.MeshPhysicalMaterial({ color: 0xb3e5fc, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.52, emissive: 0x4fc3f7, emissiveIntensity: 0.35, flatShading: true, depthWrite: false });
const metalMat = new THREE.MeshStandardMaterial({ color: 0xc7d3dd, roughness: 0.22, metalness: 0.95, envMapIntensity: 1.6 });
const iceMat = new THREE.MeshPhysicalMaterial({ color: 0xcfefff, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.78, emissive: 0x4fc3f7, emissiveIntensity: 0.4, flatShading: true, envMapIntensity: 1.3 });
/* ================= Fighter ================= */
const ANIM_ALIAS: Record<string, string[]> = {
  idle: ['fighting stance', 'idle'], stance: ['fighting stance', 'idle'],
  walk: ['walk'], run: ['run'], strafeL: ['strafe left'], strafeR: ['strafe right'],
  jump: ['jump'], dodge: ['side dodge left', 'side dodge right'],
  punch: ['punch'], combo: ['punch combo'], kick: ['roundhouse kick', 'front kick'],
  block: ['block'], hit: ['hit from front', 'hit reaction'], knockdown: ['knockdown'],
  death: ['death'], getup: ['get up'], push: ['push'], throw: ['throw grenade'], cheer: ['cheer'],
};
class Fighter {
  def: ElementDef; isPlayer: boolean;
  group = new THREE.Group(); model: THREE.Group | null = null;
  mixer: THREE.AnimationMixer | null = null;
  actions = new Map<string, THREE.AnimationAction>();
  current = ''; oneShotUntil = 0;
  hp: number; maxHp: number; energy = 25; stamina = 100;
  vel = new THREE.Vector3(); vy = 0; grounded = true; jumps = 0; lastGroundedAt = 0;
  facing = 0; // yaw
  cooldowns = { light: 0, heavy: 0, dash: 0, ult: 0, special: 0, sub: 0 };
  armorTime = 0; slowTime = 0; chainCount = 0; chainTimer = 0; isBoss = false; dmgMult = 1;
  frozenTime = 0; subResist = 0; iceShell: THREE.Mesh;
  /* Round 8 elemental status + combo state */
  wetTime = 0; burnTime = 0; burnTick = 0; burnBy: Fighter | null = null;
  juggleCount = 0; wallBounceUsed = false;
  blocking = false; blockStart = -9; stun = 0; invuln = 0; dashTime = 0; dashDir = new THREE.Vector3();
  /* Round 9 defensive tech + hit reactions */
  downTime = 0; techCd = 0; throwWindow = 0; throwId = 0; throwBrokenId = -1;
  comboDamage = 0; leanFwd = 0; leanSide = 0; leanT = 0;
  /* Round 12 animation polish: landing squash, block shake, hit dip,
     turn-in-place lean, run-to-stop tracking */
  landT = 0; landPower = 0; blockShakeT = 0; hitDipT = 0; hitDipAmt = 0;
  prevFacing = 0; turnLean = 0; lastLocoSpeed = 0;
  dead = false; avatarState = 0; castLock = 0; comboCount = 0; comboTimer = 0;
  aura: THREE.Mesh; shield: THREE.Mesh; orbiters: THREE.Group; eyeGlow: THREE.Group;
  contactShadow: THREE.Mesh; scarves: THREE.Mesh[] = []; modelBaseY = 0; modelScale = 1; idlePhase = Math.random() * 9;
  handBone: THREE.Object3D | null = null; headBone: THREE.Object3D | null = null;
  skinVariant = 0; auraColor: number;
  loadSpec: 'A' | 'B' = 'A'; loadSub: 'A' | 'B' = 'A'; variantDmg = 1; variantUntil = 0;
  custom: Cosmetic = defaultCosmetic();
  cosmeticMats: CosmeticMats = { hair: [], cloth: [] };
  accessoryMeshes: THREE.Mesh[] = [];
  accessoryMats: { m: THREE.MeshStandardMaterial; base: THREE.Color; baseEmissive: THREE.Color; baseEI: number }[] = [];
  constructor(def: ElementDef, isPlayer: boolean) {
    this.def = def; this.isPlayer = isPlayer;
    this.maxHp = this.hp = def.hp; this.auraColor = def.color;
    const auraMat = new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    this.aura = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.95, 36), auraMat);
    this.aura.rotation.x = -Math.PI / 2; this.aura.position.y = 0.06; this.group.add(this.aura);
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(1.25, 20, 14),
      new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.shield.position.y = 1.15; this.shield.visible = false; this.group.add(this.shield);
    this.orbiters = new THREE.Group(); this.orbiters.visible = false; this.group.add(this.orbiters);
    const orbCols = [0x4fc3f7, 0x8d6e63, 0xff7043, 0xfff59d];
    for (let i = 0; i < 8; i++) {
      const isRock = i % 2 === 0;
      const o = isRock
        ? new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), new THREE.MeshStandardMaterial({ color: 0x795548, roughness: 1, flatShading: true }))
        : new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), new THREE.MeshBasicMaterial({ color: orbCols[i % 4] }));
      const a = (i / 8) * Math.PI * 2;
      o.position.set(Math.cos(a) * 1.15, 1.1 + Math.sin(i * 2.2) * 0.55, Math.sin(a) * 1.15);
      this.orbiters.add(o);
    }
    this.eyeGlow = new THREE.Group(); this.eyeGlow.visible = false; this.group.add(this.eyeGlow);
    this.contactShadow = new THREE.Mesh(new THREE.CircleGeometry(0.62, 26),
      new THREE.MeshBasicMaterial({ map: blobShadowTex, transparent: true, opacity: 0.5, depthWrite: false }));
    this.contactShadow.rotation.x = -Math.PI / 2; this.contactShadow.position.y = 0.045; this.contactShadow.renderOrder = 1;
    this.group.add(this.contactShadow);
    // ice-prison shell (sub-bending), shared geometry/material, toggled visible
    this.iceShell = new THREE.Mesh(iceShellGeo, iceShellMat);
    this.iceShell.position.y = 0.95; this.iceShell.visible = false;
    this.group.add(this.iceShell);
    scene.add(this.group);
  }
  async load(skinVariant: number, custom: Cosmetic = defaultCosmetic()) {
    this.skinVariant = skinVariant;
    this.custom = validCosmetic(custom);
    const loaded = await loadModel(this.def.id);
    if (this.model) this.group.remove(this.model);
    const clone = SkeletonUtils.clone(loaded.scene) as THREE.Group;
    this.cosmeticMats = { hair: [], cloth: [] };
    recolorModel(clone, this.def, skinVariant, this.custom, this.cosmeticMats);
    // normalize height
    const box = new THREE.Box3().setFromObject(clone);
    const h = box.max.y - box.min.y;
    const scale = this.def.height / (h > 0.1 ? h : 1.8);
    clone.scale.setScalar(scale); this.modelScale = scale;
    clone.position.y = -box.min.y * scale; this.modelBaseY = clone.position.y;
    this.model = clone; this.group.add(clone);
    this.mixer = new THREE.AnimationMixer(clone);
    this.actions.clear();
    for (const clip of loaded.animations) {
      const name = clip.name.toLowerCase();
      for (const [key, aliases] of Object.entries(ANIM_ALIAS)) {
        if (!this.actions.has(key) && aliases.some(a => name.includes(a))) {
          this.actions.set(key, this.mixer.clipAction(clip));
        }
      }
    }
    clone.traverse(o => {
      const n = o.name.toLowerCase();
      if (!this.handBone && (n.includes('righthand') || n === 'hand_r' || n.includes('hand.r'))) this.handBone = o;
      if (!this.headBone && (n.includes('head') && !n.includes('top'))) this.headBone = o;
    });
    // eye glow sprites attached near head height
    this.eyeGlow.clear();
    [-0.09, 0.09].forEach(x => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      s.position.set(x, this.def.height - 0.14, 0.16); this.eyeGlow.add(s);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xb3e5fc, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.position.copy(s.position); this.eyeGlow.add(halo);
    });
    this.accessoryMeshes = []; this.accessoryMats = [];
    this.attachAccessories(clone);
    this.applyCosmetics(this.custom);
    this.current = ''; this.play('stance', true);
  }
  attachAccessories(root: THREE.Group) {
    // Element headband + chest sash + belt, attached to bones so they follow animation.
    const colMat = new THREE.MeshStandardMaterial({ color: this.def.color, roughness: 0.55, emissive: this.def.color, emissiveIntensity: 0.22 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: 0.35, metalness: 0.65 });
    const findBone = (keys: string[]) => {
      let found: THREE.Object3D | null = null;
      root.traverse(o => { if (!found && keys.some(k => o.name.toLowerCase().includes(k))) found = o; });
      return found as THREE.Object3D | null;
    };
    const addTo = (bone: THREE.Object3D | null, mesh: THREE.Mesh, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0]) => {
      if (!bone) return;
      const ws = new THREE.Vector3(); bone.getWorldScale(ws);
      const inv = 1 / Math.max(ws.x, 0.001);
      mesh.scale.setScalar(inv);
      mesh.position.set(pos[0] * inv, pos[1] * inv, pos[2] * inv);
      mesh.rotation.set(rot[0], rot[1], rot[2]);
      mesh.castShadow = true;
      this.accessoryMeshes.push(mesh);
      const mm = mesh.material as THREE.MeshStandardMaterial;
      if (mm && mm.color) this.accessoryMats.push({ m: mm, base: mm.color.clone(), baseEmissive: (mm.emissive ?? new THREE.Color(0)).clone(), baseEI: mm.emissiveIntensity ?? 0 });
      bone.add(mesh);
    };
    const head = findBone(['head']);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.019, 8, 24), colMat);
    addTo(head, band, [0, 0.028, 0.008], [Math.PI / 2 - 0.22, 0, 0]);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0),
      new THREE.MeshStandardMaterial({ color: this.def.color, emissive: this.def.color, emissiveIntensity: 1.5, roughness: 0.2 }));
    addTo(head, gem, [0, 0.035, 0.112]);
    const chest = findBone(['spine2', 'chest', 'spine1', 'spine']);
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 0.035), colMat);
    addTo(chest, sash, [0.02, 0.1, 0.17], [0.12, 0, 0.62]);
    const hips = findBone(['hips', 'pelvis']);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.021, 8, 24), goldMat);
    addTo(hips, belt, [0, 0.055, 0], [Math.PI / 2, 0, 0]);
    // flowing scarf tails from the neck (animated in updateVisual)
    this.scarves = [];
    /* Per-element accessory variants (Round 11) */
    const accMat = new THREE.MeshStandardMaterial({ color: this.skinVariant >= 8 ? 0xffd54f : this.def.color, roughness: 0.32, metalness: 0.55, emissive: this.def.color, emissiveIntensity: 0.5 });
    if (this.def.id === 'water') { // droplet circlet: three hanging drops
      [-0.07, 0, 0.07].forEach((x, i) => {
        const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), accMat);
        drop.scale.y = 1.7; addTo(head, drop, [x, 0.005 - (i === 1 ? 0.03 : 0), 0.105]);
      });
    } else if (this.def.id === 'earth') { // stone shoulder guards
      const shoulderL = findBone(['leftarm', 'shoulder_l', 'clavicle_l', 'leftshoulder']);
      const shoulderR = findBone(['rightarm', 'shoulder_r', 'clavicle_r', 'rightshoulder']);
      [shoulderL, shoulderR].forEach(b => {
        const guard = new THREE.Mesh(new THREE.DodecahedronGeometry(0.105, 0),
          new THREE.MeshStandardMaterial({ color: 0x6d5138, roughness: 0.95, flatShading: true, emissive: 0x33691e, emissiveIntensity: 0.22 }));
        guard.scale.set(1.15, 0.72, 1.15); addTo(b, guard, [0, 0.055, 0]);
      });
    } else if (this.def.id === 'fire') { // ember crest spikes on the headband
      [-0.06, 0, 0.06].forEach((x, i) => {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.02, i === 1 ? 0.11 : 0.08, 6), accMat);
        addTo(head, spike, [x, 0.085, 0.055], [-0.35, 0, x * 2.2]);
      });
    } else if (this.def.id === 'spirit') { // floating halo ring + orbiting orbs
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 8, 36),
        new THREE.MeshStandardMaterial({ color: 0x64ffda, emissive: 0x64ffda, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.4 }));
      addTo(head, halo, [0, 0.17, 0], [Math.PI / 2 - 0.28, 0, 0]);
      [-1, 1].forEach(side => {
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), accMat);
        addTo(head, orb, [side * 0.16, 0.02, 0.02]);
      });
    } else { // air: feather-like side fins
      [-1, 1].forEach(side => {
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.17, 5), accMat);
        fin.scale.z = 0.4; addTo(head, fin, [side * 0.105, 0.045, -0.01], [0.5, 0, side * -1.15]);
      });
    }
    const neck = findBone(['neck', 'spine2', 'chest']);
    for (let i = 0; i < 2; i++) {
      const scarf = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.62, 1, 5),
        new THREE.MeshStandardMaterial({ color: this.def.color, roughness: 0.75, side: THREE.DoubleSide, emissive: this.def.color, emissiveIntensity: 0.16 }));
      scarf.geometry.translate(0, -0.31, 0);
      addTo(neck, scarf, [(i ? 0.09 : -0.09), 0.1, -0.14], [0.5, 0, i ? 0.16 : -0.16]);
      this.scarves.push(scarf);
    }
  }
  applyCosmetics(custom: Cosmetic) {
    this.custom = validCosmetic(custom);
    for (const h of this.cosmeticMats.hair) {
      if (this.custom.hair > 0) { h.m.color.set(HAIR_COLS[this.custom.hair].hex); h.m.emissive = new THREE.Color(HAIR_COLS[this.custom.hair].hex); h.m.emissiveIntensity = 0.12; }
      else { h.m.color.copy(h.base); h.m.emissive = new THREE.Color(this.def.color); h.m.emissiveIntensity = 0.05; }
    }
    for (const c of this.cosmeticMats.cloth) {
      c.m.color.copy(c.base);
      if (this.custom.accent > 0) {
        c.m.color.lerp(new THREE.Color(ACCENT_COLS[this.custom.accent].hex), 0.48);
        c.m.emissive = new THREE.Color(ACCENT_COLS[this.custom.accent].hex);
        c.m.emissiveIntensity = Math.max(c.m.emissiveIntensity, 0.3);
      }
    }
    const showAcc = this.custom.acc !== 1;
    for (const mesh of this.accessoryMeshes) mesh.visible = showAcc;
    for (const a of this.accessoryMats) {
      if (this.custom.acc === 2) { a.m.color.set(0xd4af37); a.m.emissive = new THREE.Color(0x8a6d1f); a.m.emissiveIntensity = 0.45; a.m.metalness = 0.85; }
      else if (this.custom.acc === 3) { a.m.color.set(this.def.color); a.m.emissive = new THREE.Color(this.def.color); a.m.emissiveIntensity = 1.15; }
      else { a.m.color.copy(a.base); a.m.emissive = a.baseEmissive.clone(); a.m.emissiveIntensity = a.baseEI; }
    }
  }
  play(name: string, loop = false, speed = 1, fadeOverride?: number) {
    if (!this.mixer) return;
    const action = this.actions.get(name) || this.actions.get('stance');
    if (!action) return;
    if (this.current === name && loop) { action.timeScale = speed; return; }
    const prev = this.actions.get(this.current);
    action.reset(); action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop; action.timeScale = speed; action.enabled = true;
    /* Crossfade by action class: locomotion blends long (no pops between
       run/walk/strafe/stance), reactions snap, attacks stay crisp. */
    const fade = fadeOverride ?? (loop
      ? (name === 'block' ? 0.14 : name === 'cheer' ? 0.3 : 0.24)
      : (name === 'hit' || name === 'knockdown' || name === 'death' ? 0.06
        : name === 'dodge' || name === 'jump' || name === 'getup' ? 0.09
        : name === 'cheer' ? 0.22 : 0.08));
    action.fadeIn(fade); action.play();
    if (prev && prev !== action) prev.fadeOut(fade);
    this.current = name;
    if (!loop) this.oneShotUntil = performance.now() / 1000 + (action.getClip().duration / Math.abs(speed || 1)) * 0.92;
  }
  get busy() { return performance.now() / 1000 < this.oneShotUntil; }
  pos() { return this.group.position; }
  chestPos(out = new THREE.Vector3()) { out.copy(this.group.position); out.y += 1.25; return out; }
  handPos(out = new THREE.Vector3()) {
    if (this.handBone) { this.handBone.getWorldPosition(out); if (out.lengthSq() > 0.01) return out; }
    this.chestPos(out);
    out.x += Math.sin(this.facing) * 0.5; out.y += 0.25; out.z += Math.cos(this.facing) * 0.5;
    return out;
  }
  reset(x: number, z: number, facing: number) {
    this.hp = this.maxHp; this.energy = Math.max(this.energy, 25); this.stamina = 100;
    this.group.position.set(x, 0, z); this.facing = facing; this.group.rotation.y = facing;
    this.vel.set(0, 0, 0); this.vy = 0; this.dead = false; this.stun = 0; this.invuln = 0;
    this.blocking = false; this.avatarState = 0; this.castLock = 0; this.comboCount = 0;
    this.cooldowns = { light: 0, heavy: 0, dash: 0, ult: 0, special: 0, sub: 0 };
    this.armorTime = 0; this.slowTime = 0; this.chainCount = 0; this.chainTimer = 0;
    this.frozenTime = 0; this.subResist = 0; this.iceShell.visible = false;
    this.wetTime = 0; this.burnTime = 0; this.burnTick = 0; this.burnBy = null;
    this.juggleCount = 0; this.wallBounceUsed = false;
    this.downTime = 0; this.techCd = 0; this.throwWindow = 0; this.comboDamage = 0;
    this.leanFwd = 0; this.leanSide = 0; this.leanT = 0;
    this.landT = 0; this.landPower = 0; this.blockShakeT = 0; this.hitDipT = 0; this.hitDipAmt = 0;
    this.prevFacing = facing; this.turnLean = 0; this.lastLocoSpeed = 0;
    if (this.model) { this.model.rotation.set(0, 0, 0); this.model.position.set(0, this.modelBaseY, 0); this.model.scale.setScalar(this.modelScale); }
    this.orbiters.visible = false; this.eyeGlow.visible = false; this.shield.visible = false;
    this.oneShotUntil = 0; this.play('stance', true);
  }
  updateVisual(t: number, dt: number) {
    this.mixer?.update(dt);
    const airH = clamp(this.group.position.y, 0, 3.2);
    this.contactShadow.position.y = 0.045 - this.group.position.y + groundHeightAt(this.group.position.x, this.group.position.z);
    const cs = 0.92 + airH * 0.38; // R17 tighter grounded core, spreads with height
    this.contactShadow.scale.set(cs, cs, 1);
    (this.contactShadow.material as THREE.MeshBasicMaterial).opacity = clamp(0.6 - airH * 0.16, 0.1, 0.6);
    const speedNow = Math.hypot(this.vel.x, this.vel.z);
    this.scarves.forEach((sc, i) => {
      sc.rotation.x = 0.5 + Math.sin(t * 5.2 + i * 1.9 + (this.isPlayer ? 0 : 2.4)) * 0.3 + clamp(speedNow * 0.055, 0, 0.7);
      sc.rotation.z = (i ? 0.16 : -0.16) + Math.sin(t * 4.1 + i * 2.7) * 0.18;
      /* scarf cloth physics-lite: travelling wave down the segments, stronger with speed */
      const posAttr = sc.geometry.attributes.position as THREE.BufferAttribute;
      const amp = 0.028 + clamp(speedNow * 0.012, 0, 0.075);
      for (let v = 0; v < posAttr.count; v++) {
        const y = posAttr.getY(v); // 0 at neck .. -0.62 at tip
        const k = clamp(-y / 0.62, 0, 1);
        posAttr.setZ(v, Math.sin(t * 7.5 + i * 2.1 - k * 4.2) * amp * k * k);
        posAttr.setX(v, (v % 2 ? 0.065 : -0.065) + Math.sin(t * 5.6 + i * 1.4 - k * 3) * amp * 0.55 * k);
      }
      posAttr.needsUpdate = true;
    });
    const bossP2 = this.isBoss && bossPhase2;
    const pulse = (1 + Math.sin(t * 4 + (this.isPlayer ? 0 : 2)) * 0.08 + (this.avatarState > 0 || bossP2 ? 0.55 : 0)) * (0.82 + this.custom.aura * 0.24);
    this.aura.scale.set(pulse, pulse, 1);
    if (bossP2) (this.aura.material as THREE.MeshBasicMaterial).color.setHSL((t * 0.34) % 1, 0.95, 0.62);
    else if (this.skinVariant === 7 && this.isPlayer) (this.aura.material as THREE.MeshBasicMaterial).color.setHSL((t * 0.16) % 1, 0.92, 0.64);
    else if (this.skinVariant === 2 && this.isPlayer) (this.aura.material as THREE.MeshBasicMaterial).color.setHSL((t * 0.25) % 1, 0.9, 0.6);
    else if (this.skinVariant === 6 && this.isPlayer) (this.aura.material as THREE.MeshBasicMaterial).color.setHSL(0.13 + Math.sin(t * 2.4) * 0.035, 0.95, 0.62 + Math.sin(t * 3.1) * 0.1);
    else (this.aura.material as THREE.MeshBasicMaterial).color.set(this.auraColor);
    /* Hit-direction flinch + Round 12 body polish: turn lean, landing
       squash, block shake, hit-height dip — all decaying, none gameplay. */
    this.landT = Math.max(0, this.landT - dt);
    this.blockShakeT = Math.max(0, this.blockShakeT - dt);
    this.hitDipT = Math.max(0, this.hitDipT - dt);
    {
      let dyaw = this.facing - this.prevFacing;
      dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      this.prevFacing = this.facing;
      const yawRate = dt > 0.0001 ? dyaw / dt : 0;
      const turnTarget = this.grounded && !this.dead
        ? clamp(-yawRate * 0.045, -0.17, 0.17) * (speedNow < 1.2 ? 1 : 0.45) : 0;
      this.turnLean += (turnTarget - this.turnLean) * Math.min(1, dt * 9);
    }
    if (this.model) {
      const k = this.leanT > 0 ? Math.sin(clamp(this.leanT / 0.34, 0, 1) * Math.PI) : 0;
      const idle = this.current === 'stance' && this.grounded && !this.dead && speedNow < 0.4;
      const breath = idle ? Math.sin(t * 1.9 + this.idlePhase) : 0;
      const landK = this.landT > 0 ? Math.sin(clamp(1 - this.landT / 0.3, 0, 1) * Math.PI) * this.landPower : 0;
      const blockK = this.blockShakeT > 0 ? this.blockShakeT / 0.2 : 0;
      const dipK = this.hitDipT > 0 ? Math.sin(clamp(1 - this.hitDipT / 0.34, 0, 1) * Math.PI) * this.hitDipAmt : 0;
      this.model.rotation.x = this.leanFwd * k + breath * 0.012 + landK * 0.09;
      this.model.rotation.z = this.leanSide * k + this.turnLean + (idle ? Math.sin(t * 0.62 + this.idlePhase) * 0.02 : 0);
      this.model.position.x = Math.sin(t * 86 + (this.isPlayer ? 0 : 2.1)) * 0.034 * blockK;
      this.model.position.z = Math.cos(t * 73 + (this.isPlayer ? 1.3 : 0)) * 0.02 * blockK;
      this.model.position.y = this.modelBaseY + (idle ? breath * 0.011 : 0) - landK * 0.085 - dipK;
      const bs = 1 + (idle ? breath * 0.006 : 0);
      this.model.scale.set(
        this.modelScale * bs * (1 + landK * 0.07),
        this.modelScale * (1 - landK * 0.1),
        this.modelScale * bs * (1 + landK * 0.07));
    }
    this.iceShell.visible = this.frozenTime > 0 && !this.dead;
    if (this.iceShell.visible) { const s = 1 + Math.sin(t * 9) * 0.02; this.iceShell.scale.set(s, 1.18 * s, s); this.iceShell.rotation.y += dt * 0.4; }
    // elemental status tells: dripping wet / burning flames (pooled particles)
    if (this.wetTime > 0 && !this.dead && Math.random() < 0.55)
      spawnParticles(this.chestPos(), 0x81d4fa, 2, 0.7, 0.55, -0.6, -8, 1.1);
    if (this.burnTime > 0 && !this.dead && Math.random() < 0.8) {
      spawnParticles(this.chestPos(), Math.random() < 0.5 ? 0xff7043 : 0xffca28, 3, 1.1, 0.5, 2.6, 1.2, 1);
      if (Math.random() < 0.22) spawnPuffs(this.chestPos(), 0x555555, 1, true);
    }
    (this.aura.material as THREE.MeshBasicMaterial).opacity = clamp((this.avatarState > 0 || bossP2 ? 0.75 : 0.34) * this.custom.aura, 0.06, 0.92);
    this.shield.visible = (this.blocking || this.armorTime > 0) && !this.dead;
    (this.shield.material as THREE.MeshBasicMaterial).opacity = this.armorTime > 0 ? 0.17 : 0.15;
    if (this.shield.visible) { this.shield.rotation.y += dt * 2.4; const s = 0.92 + Math.sin(t * 7) * 0.035; this.shield.scale.set(s, s * 1.1, s); }
    this.orbiters.visible = this.avatarState > 0 || bossP2;
    this.eyeGlow.visible = this.avatarState > 0 || bossP2;
    if (this.avatarState > 0 || bossP2) {
      this.orbiters.rotation.y += dt * 5.2;
      this.orbiters.children.forEach((o, i) => { o.position.y = 1.1 + Math.sin(t * 3.4 + i * 1.7) * 0.6; o.rotation.x += dt * 4; o.rotation.y += dt * 3; });
      if (Math.random() < 0.75) spawnParticles(this.chestPos(), this.def.color, 3, 1.4, 0.6, 3.2, 1.5, 1.6);
    }
  }
}

/* ================= Projectiles & effects ================= */
interface Projectile {
  mesh: THREE.Group; vel: THREE.Vector3; owner: Fighter; el: ElementId;
  dmg: number; knock: number; life: number; radius: number; kind: string; tick: number; pull: boolean;
}
const projectiles: Projectile[] = [];
/* Shared geometries/materials + mesh pools: creating geometry/material/light
   per shot caused shader-compile and GC hitches on phones. */
const flameUniforms = { uTime: { value: 0 } };
const flameShaderMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: flameUniforms,
  vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN=normalize(normalMatrix*normal); vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `varying vec3 vN; varying vec3 vP; uniform float uTime;
    float hash(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
    float noise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void main(){
      float n = noise(vP*7.0 + vec3(0.0,-uTime*7.0,0.0))*0.65 + noise(vP*15.0 + vec3(0.0,-uTime*13.0,0.0))*0.35;
      float fres = pow(1.0-abs(vN.z), 1.4);
      float a = smoothstep(0.28,0.85,n + fres*0.55);
      vec3 col = mix(vec3(0.85,0.16,0.02), vec3(1.0,0.55,0.08), a);
      col = mix(col, vec3(1.0,0.9,0.45), smoothstep(0.75,1.0,a));
      gl_FragColor = vec4(col*1.7, a*0.92);
    }`,
});
const GEO = {
  rock: new THREE.DodecahedronGeometry(0.34, 0), moss: new THREE.DodecahedronGeometry(0.2, 0),
  blade: new THREE.TorusGeometry(0.42, 0.1, 10, 28), bladeIn: new THREE.TorusGeometry(0.26, 0.06, 8, 22),
  drop: new THREE.SphereGeometry(0.3, 18, 14), core: new THREE.SphereGeometry(0.16, 12, 10),
  ball: new THREE.SphereGeometry(0.32, 18, 14), ballCore: new THREE.SphereGeometry(0.19, 12, 10),
  shell: new THREE.SphereGeometry(0.46, 16, 12), trail: new THREE.ConeGeometry(0.3, 2.1, 12, 1, true),
  glow: new THREE.SphereGeometry(0.52, 12, 10),
  metalBlade: new THREE.OctahedronGeometry(0.42, 0), iceShard: new THREE.ConeGeometry(0.2, 1.05, 6),
  vacSphere: new THREE.SphereGeometry(0.95, 20, 14), vacRing: new THREE.TorusGeometry(1.05, 0.05, 8, 36),
};
const MAT = {
  rock: new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 1, flatShading: true }),
  moss: new THREE.MeshStandardMaterial({ color: 0x558b2f, roughness: 1, flatShading: true }),
  blade: new THREE.MeshBasicMaterial({ color: 0xfff9c4, transparent: true, opacity: 0.9 }),
  bladeIn: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }),
  drop: new THREE.MeshPhysicalMaterial({ color: 0x29b6f6, roughness: 0.05, transparent: true, opacity: 0.82, emissive: 0x01579b, emissiveIntensity: 0.7, envMapIntensity: 1.5 }),
  dropCore: new THREE.MeshBasicMaterial({ color: 0xe1f5fe }),
  ballCore: new THREE.MeshBasicMaterial({ color: 0xffe082 }),
  vac: new THREE.MeshBasicMaterial({ color: 0xfff9c4, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  vacRing: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
};
const trailMats = {} as Record<ElementId, THREE.MeshBasicMaterial>;
const glowMats = {} as Record<ElementId, THREE.MeshBasicMaterial>;
for (const el of ALL_ELS) {
  trailMats[el] = new THREE.MeshBasicMaterial({ color: ELEMENTS[el].color, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  glowMats[el] = new THREE.MeshBasicMaterial({ color: ELEMENTS[el].color, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
}
function buildProjectileMesh(el: ElementId, big: boolean, kind: string): THREE.Group {
  const g = new THREE.Group();
  const s = big ? 1.9 : 1;
  g.scale.setScalar(s);
  if (kind === 'metal') {
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(GEO.metalBlade, metalMat);
      b.scale.set(0.32, 1.25, 0.08);
      b.position.set((i - 1) * 0.34, (i % 2) * 0.22 - 0.1, -i * 0.3);
      b.rotation.z = (i - 1) * 0.5;
      g.add(b);
    }
  } else if (kind === 'ice') {
    const shard = new THREE.Mesh(GEO.iceShard, iceMat);
    shard.rotation.x = Math.PI / 2; g.add(shard);
    const shard2 = new THREE.Mesh(GEO.iceShard, iceMat);
    shard2.scale.setScalar(0.65); shard2.rotation.x = Math.PI / 2; shard2.position.set(0.3, 0.18, -0.35); g.add(shard2);
  } else if (kind === 'vacuum') {
    g.add(new THREE.Mesh(GEO.vacSphere, MAT.vac));
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(GEO.vacRing, MAT.vacRing);
      r.rotation.set(i * 1.05, i * 2.1, 0); r.name = 'vacRing'; g.add(r);
    }
    const core = new THREE.Mesh(GEO.core, MAT.bladeIn); core.scale.setScalar(0.7); g.add(core);
  } else if (el === 'spirit') {
    const orb = new THREE.Mesh(GEO.core, new THREE.MeshBasicMaterial({ color: 0xb388ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    orb.scale.setScalar(1.5); g.add(orb);
    const ring = new THREE.Mesh(GEO.vacRing, new THREE.MeshBasicMaterial({ color: 0x64ffda, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.scale.setScalar(0.62); ring.rotation.x = Math.PI / 2.6; g.add(ring);
    const core2 = new THREE.Mesh(GEO.core, MAT.bladeIn); core2.scale.setScalar(0.55); g.add(core2);
  } else if (el === 'earth') {
    const rock = new THREE.Mesh(GEO.rock, MAT.rock); rock.castShadow = true; g.add(rock);
    const moss = new THREE.Mesh(GEO.moss, MAT.moss); moss.position.set(0.18, 0.2, 0.1); g.add(moss);
  } else if (el === 'air') {
    g.add(new THREE.Mesh(GEO.blade, MAT.blade));
    g.add(new THREE.Mesh(GEO.bladeIn, MAT.bladeIn));
  } else if (el === 'water') {
    const drop = new THREE.Mesh(GEO.drop, MAT.drop);
    drop.scale.set(0.85, 0.85, 1.7); g.add(drop);
    g.add(new THREE.Mesh(GEO.core, MAT.dropCore));
    for (let i = 0; i < 3; i++) {
      const bub = new THREE.Mesh(GEO.core, MAT.dropCore);
      bub.scale.setScalar(0.32); bub.position.set(rand(-0.14, 0.14), rand(-0.14, 0.14), rand(-0.3, 0.3)); g.add(bub);
    }
  } else {
    g.add(new THREE.Mesh(GEO.ballCore, MAT.ballCore));
    g.add(new THREE.Mesh(GEO.shell, flameShaderMat));
    const inner = new THREE.Mesh(GEO.ball, flameShaderMat); inner.scale.setScalar(0.78); g.add(inner);
  }
  if (kind !== 'vacuum') {
    const trail = new THREE.Mesh(GEO.trail, kind === 'metal' ? trailMats.earth : kind === 'ice' ? trailMats.water : trailMats[el]);
    trail.rotation.x = -Math.PI / 2; trail.position.z = -1.15; g.add(trail);
    g.add(new THREE.Mesh(GEO.glow, kind === 'metal' ? glowMats.earth : kind === 'ice' ? glowMats.water : glowMats[el]));
  }
  return g;
}
const projPool = new Map<string, THREE.Group[]>();
function acquireProjectileMesh(el: ElementId, big: boolean, kind: string): THREE.Group {
  const key = `${kind}|${el}|${big ? 1 : 0}`;
  const pooled = projPool.get(key)?.pop();
  const mesh = pooled || buildProjectileMesh(el, big, kind);
  mesh.userData.poolKey = key;
  mesh.scale.setScalar(big ? 1.9 : 1);
  mesh.rotation.set(0, 0, 0);
  mesh.visible = true;
  return mesh;
}
function releaseProjectileMesh(mesh: THREE.Group) {
  scene.remove(mesh);
  mesh.visible = false;
  mesh.scale.setScalar(1);
  const key = mesh.userData.poolKey as string | undefined;
  if (!key) return;
  if (!projPool.has(key)) projPool.set(key, []);
  if (projPool.get(key)!.length < 14) projPool.get(key)!.push(mesh);
}
function makeProjectileMesh(el: ElementId, big: boolean): THREE.Group {
  return acquireProjectileMesh(el, big, 'light');
}
const _lookTmp = new THREE.Vector3();
function spawnProjectile(owner: Fighter, dir: THREE.Vector3, opts: { dmg: number; speed: number; knock: number; big?: boolean; kind?: string; radius?: number; pull?: boolean; from?: THREE.Vector3; elOverride?: ElementId; life?: number }) {
  const kind = opts.kind || 'light';
  const mesh = acquireProjectileMesh(opts.elOverride || owner.def.id, !!opts.big, kind);
  const from = opts.from || owner.handPos();
  mesh.position.copy(from);
  mesh.lookAt(_lookTmp.copy(from).add(dir));
  scene.add(mesh);
  projectiles.push({
    mesh, vel: dir.clone().normalize().multiplyScalar(opts.speed), owner, el: opts.elOverride || owner.def.id,
    dmg: opts.dmg, knock: opts.knock, life: opts.life ?? 3.2, radius: opts.radius ?? (opts.big ? 0.85 : 0.55),
    kind, tick: 0, pull: !!opts.pull,
  });
}
/* Delayed eruptions / AoE telegraphs */
interface Eruption { pos: THREE.Vector3; t: number; dur: number; owner: Fighter; dmg: number; radius: number; ring: THREE.Mesh; slow?: boolean; el?: ElementId }
const eruptions: Eruption[] = [];
const eruptionRingGeo = new THREE.RingGeometry(0.82, 1, 36);
const eruptionRingMats = {} as Record<ElementId, THREE.MeshBasicMaterial>;
for (const el of ALL_ELS)
  eruptionRingMats[el] = new THREE.MeshBasicMaterial({ color: ELEMENTS[el].color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
const eruptionRingPool: THREE.Mesh[] = [];
function spawnEruption(owner: Fighter, pos: THREE.Vector3, dmg: number, radius = 2.6, dur = 0.55, slow = false, elOverride?: ElementId) {
  const el = elOverride || owner.def.id;
  const ring = eruptionRingPool.pop() || new THREE.Mesh(eruptionRingGeo, eruptionRingMats[el]);
  ring.material = eruptionRingMats[el];
  ring.rotation.x = -Math.PI / 2; ring.position.set(pos.x, 0.12, pos.z); ring.scale.setScalar(radius); ring.visible = true; scene.add(ring);
  eruptions.push({ pos: pos.clone(), t: 0, dur, owner, dmg, radius, ring, slow, el });
}
/* Tornado visual (pooled, shared geometry/materials) */
const tornadoRingGeo = [0.42, 0.68, 0.94, 1.2, 1.46].map(r => new THREE.TorusGeometry(r, 0.085, 8, 26));
const tornadoMats = [0.34, 0.3, 0.26, 0.22, 0.18].map(o =>
  new THREE.MeshBasicMaterial({ color: 0xfff9c4, transparent: true, opacity: o, depthWrite: false }));
function makeTornado(): THREE.Group {
  const pooled = projPool.get('tornado')?.pop();
  if (pooled) { pooled.visible = true; pooled.rotation.set(0, 0, 0); return pooled; }
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const ring = new THREE.Mesh(tornadoRingGeo[i], tornadoMats[i]);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.4 + i * 0.62; g.add(ring);
  }
  g.userData.poolKey = 'tornado';
  return g;
}

/* ===== Pooled impact FX: debris chunks, smoke puffs, flash light, lightning =====
   One persistent flash PointLight (intensity 0 when idle) keeps the scene
   light count constant, so explosions never trigger shader recompiles. */
const flashLightPool = new THREE.PointLight(0xffffff, 0, 18, 1.9);
flashLightPool.position.set(0, -10, 0); scene.add(flashLightPool);
let flashLightT = 0;
function flashAt(pos: THREE.Vector3, color: number, intensity = 130) {
  flashLightPool.color.set(color);
  flashLightPool.position.copy(pos); flashLightPool.position.y += 0.7;
  flashLightPool.intensity = intensity * settings.flashAmt * (settings.reduceFlash ? 0.35 : 1);
  flashLightT = 0.34;
}
interface Debris { mesh: THREE.Mesh; vel: THREE.Vector3; rot: THREE.Vector3; life: number }
const debrisPool: Debris[] = [];
const debrisGeo = new THREE.TetrahedronGeometry(0.16, 0);
const debrisMats: Record<string, THREE.MeshStandardMaterial> = {
  earth: new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 1, flatShading: true }),
  metal: metalMat, ice: iceMat,
  fire: new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 1, flatShading: true, emissive: 0xff5722, emissiveIntensity: 0.7 }),
  water: new THREE.MeshPhysicalMaterial({ color: 0x81d4fa, roughness: 0.1, transparent: true, opacity: 0.85, flatShading: true }),
  air: new THREE.MeshStandardMaterial({ color: 0xa5d6a7, roughness: 0.9, flatShading: true }),
};
function spawnDebris(pos: THREE.Vector3, kind: string, count: number, speed = 5) {
  count = Math.max(1, Math.round(count * (quality === 2 ? 1 : quality === 1 ? 0.6 : 0.35)));
  for (let n = 0; n < count; n++) {
    let d = debrisPool.find(x => x.life <= 0);
    if (!d) {
      if (debrisPool.length >= 72) d = debrisPool[0];
      else {
        const mesh = new THREE.Mesh(debrisGeo, debrisMats.earth);
        mesh.visible = false; scene.add(mesh);
        d = { mesh, vel: new THREE.Vector3(), rot: new THREE.Vector3(), life: 0 };
        debrisPool.push(d);
      }
    }
    d.mesh.material = debrisMats[kind] || debrisMats.earth;
    d.mesh.position.copy(pos);
    d.mesh.scale.setScalar(rand(0.6, 1.9));
    d.mesh.visible = true;
    const a = rand(0, Math.PI * 2), s = rand(0.3, 1) * speed;
    d.vel.set(Math.cos(a) * s, rand(2.5, 6.5), Math.sin(a) * s);
    d.rot.set(rand(-9, 9), rand(-9, 9), rand(-9, 9));
    d.life = rand(0.55, 1.05);
  }
}
interface Puff { sprite: THREE.Sprite; life: number; maxLife: number; grow: number; rise: number }
const puffPool: Puff[] = [];
function spawnPuffs(pos: THREE.Vector3, color: number, count: number, dark = false) {
  count = Math.max(1, Math.round(count * (quality === 2 ? 1 : quality === 1 ? 0.6 : 0.35)));
  for (let n = 0; n < count; n++) {
    let p = puffPool.find(x => x.life <= 0);
    if (!p) {
      if (puffPool.length >= 36) p = puffPool[0];
      else {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: spriteTex, transparent: true, opacity: 0, depthWrite: false }));
        sprite.visible = false; scene.add(sprite);
        p = { sprite, life: 0, maxLife: 1, grow: 2, rise: 1 };
        puffPool.push(p);
      }
    }
    const m = p.sprite.material as THREE.SpriteMaterial;
    m.color.set(color);
    m.blending = dark ? THREE.NormalBlending : THREE.AdditiveBlending;
    p.sprite.position.set(pos.x + rand(-0.5, 0.5), pos.y + rand(-0.2, 0.5), pos.z + rand(-0.5, 0.5));
    p.sprite.scale.setScalar(rand(0.7, 1.3));
    p.sprite.visible = true;
    p.maxLife = p.life = rand(0.7, 1.4);
    p.grow = rand(1.6, 3.2); p.rise = rand(0.8, 1.9);
  }
}
function updateImpactFx(dt: number) {
  if (flashLightT > 0) {
    flashLightT -= dt;
    flashLightPool.intensity = Math.max(0, flashLightPool.intensity * Math.pow(0.0001, dt));
    if (flashLightT <= 0) flashLightPool.intensity = 0;
  }
  for (const d of debrisPool) {
    if (d.life <= 0) continue;
    d.life -= dt;
    if (d.life <= 0) { d.mesh.visible = false; continue; }
    d.vel.y -= 13 * dt;
    d.mesh.position.addScaledVector(d.vel, dt);
    if (d.mesh.position.y < 0.1) { d.mesh.position.y = 0.1; d.vel.y *= -0.38; d.vel.x *= 0.7; d.vel.z *= 0.7; }
    d.mesh.rotation.x += d.rot.x * dt; d.mesh.rotation.y += d.rot.y * dt; d.mesh.rotation.z += d.rot.z * dt;
  }
  updateSpikes(dt);
  for (const p of puffPool) {
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) { p.sprite.visible = false; continue; }
    const f = p.life / p.maxLife;
    p.sprite.position.y += p.rise * dt;
    const s = p.sprite.scale.x + p.grow * dt;
    p.sprite.scale.set(s, s, 1);
    (p.sprite.material as THREE.SpriteMaterial).opacity = 0.34 * Math.min(1, f * 2.2);
  }
  updateLightning(dt);
}
/* Lightning arcs: preallocated line buffers, regenerated while active */
interface Bolt { line: THREE.Line; branch: THREE.Line; life: number; from: THREE.Vector3; to: THREE.Vector3 }
const bolts: Bolt[] = [];
function makeBoltLine(points: number, color: number, opacity: number): THREE.Line {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points * 3), 3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  line.frustumCulled = false; line.visible = false; scene.add(line);
  return line;
}
function jagged(line: THREE.Line, from: THREE.Vector3, to: THREE.Vector3, amp: number) {
  const attr = line.geometry.attributes.position as THREE.BufferAttribute;
  const n = attr.count;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const j = Math.sin(f * Math.PI) * amp;
    attr.setXYZ(i,
      from.x + (to.x - from.x) * f + rand(-j, j),
      from.y + (to.y - from.y) * f + rand(-j, j) * 0.7,
      from.z + (to.z - from.z) * f + rand(-j, j));
  }
  attr.needsUpdate = true;
}
function spawnLightning(from: THREE.Vector3, to: THREE.Vector3) {
  let b = bolts.find(x => x.life <= 0);
  if (!b) {
    if (bolts.length >= 4) b = bolts[0];
    else {
      b = { line: makeBoltLine(22, 0xe8f4ff, 0.98), branch: makeBoltLine(12, 0x90caf9, 0.75), life: 0, from: new THREE.Vector3(), to: new THREE.Vector3() };
      bolts.push(b);
    }
  }
  b.from.copy(from); b.to.copy(to); b.life = 0.34;
  b.line.visible = true; b.branch.visible = true;
  jagged(b.line, b.from, b.to, 0.55);
  const mid = b.from.clone().lerp(b.to, 0.55);
  jagged(b.branch, mid, mid.clone().add(new THREE.Vector3(rand(-2.4, 2.4), rand(-1.6, 0.4), rand(-2.4, 2.4))), 0.4);
  flashAt(to, 0xbbdefb, 190);
  spawnParticles(to, 0xe3f2fd, 34, 5.5, 0.5, 3.4, -3);
  spawnParticles(to, 0x64b5f6, 20, 4, 0.65, 2.6, -2);
}
function updateLightning(dt: number) {
  for (const b of bolts) {
    if (b.life <= 0) continue;
    b.life -= dt;
    if (b.life <= 0) { b.line.visible = false; b.branch.visible = false; continue; }
    jagged(b.line, b.from, b.to, 0.55);
    (b.line.material as THREE.LineBasicMaterial).opacity = Math.min(0.98, b.life * 4);
  }
}
/* Pooled eruption spikes (rock / ice crystals), shared geometry */
interface Spike { mesh: THREE.Mesh; life: number }
const spikePool: Spike[] = [];
const spikeGeo = new THREE.ConeGeometry(0.36, 1.7, 6);
const spikeMats: Record<ElementId, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial> = {
  earth: new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.95, flatShading: true, emissive: 0x33691e, emissiveIntensity: 0.18 }),
  water: iceMat,
  fire: new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.9, flatShading: true, emissive: 0xff5722, emissiveIntensity: 0.65 }),
  air: new THREE.MeshStandardMaterial({ color: 0xd7ccc8, roughness: 0.85, flatShading: true, emissive: 0xf9a825, emissiveIntensity: 0.3 }),
  spirit: new THREE.MeshStandardMaterial({ color: 0xb39ddb, roughness: 0.35, flatShading: true, emissive: 0x7c4dff, emissiveIntensity: 0.85, transparent: true, opacity: 0.92 }),
};
function spawnSpikes(pos: THREE.Vector3, el: ElementId, radius: number, count = 9) {
  for (let k = 0; k < count; k++) {
    let s = spikePool.find(x => x.life <= 0);
    if (!s) {
      if (spikePool.length >= 54) s = spikePool[0];
      else {
        const mesh = new THREE.Mesh(spikeGeo, spikeMats.earth);
        mesh.castShadow = quality > 0; mesh.visible = false; scene.add(mesh);
        s = { mesh, life: 0 }; spikePool.push(s);
      }
    }
    const a = (k / count) * Math.PI * 2 + rand(-0.2, 0.2), r = rand(0.3, radius * 0.85);
    s.mesh.material = spikeMats[el];
    s.mesh.position.set(pos.x + Math.cos(a) * r, 0.1, pos.z + Math.sin(a) * r);
    s.mesh.rotation.set(rand(-0.24, 0.24), rand(0, 3), rand(-0.24, 0.24));
    s.mesh.scale.set(rand(0.7, 1.25), rand(0.65, 1.35), rand(0.7, 1.25));
    s.mesh.visible = true;
    s.life = 0.95;
  }
}
function updateSpikes(dt: number) {
  for (const s of spikePool) {
    if (s.life <= 0) continue;
    s.life -= dt;
    // rise fast, sink at the end
    const targetY = s.life > 0.72 ? 0.68 : s.life < 0.22 ? -0.75 : 0.68;
    s.mesh.position.y += (targetY - s.mesh.position.y) * Math.min(1, dt * 16);
    if (s.life <= 0) s.mesh.visible = false;
  }
}
/* Unified realistic impact: flash + ring + debris + puffs + particles */
function spawnImpact(pos: THREE.Vector3, el: ElementId, big = false, kind?: string) {
  const def = ELEMENTS[el];
  flashAt(pos, def.color, big ? 150 : 85);
  spawnRing(pos, def.color, big ? 5.2 : 3.1, 0.5, Math.max(0.18, pos.y - 0.9));
  spawnDebris(pos, kind || el, big ? 16 : 9, big ? 6.5 : 4.6);
  if (el === 'fire') { spawnPuffs(pos, 0x4a4a4a, big ? 7 : 4, true); spawnPuffs(pos, 0xff8a50, big ? 5 : 3); }
  else if (el === 'water') { spawnPuffs(pos, 0xb3e5fc, big ? 6 : 4); spawnParticles(pos, 0xe1f5fe, big ? 34 : 20, 3.6, 0.75, 5.2, -9, 1.4); }
  else if (el === 'earth') spawnPuffs(pos, 0xa1887f, big ? 7 : 4, true);
  else if (el === 'spirit') { spawnPuffs(pos, 0xd1c4e9, big ? 6 : 4); spawnParticles(pos, 0x64ffda, big ? 36 : 22, 3.8, 0.8, 4.6, -1.5, 1.3); }
  else spawnPuffs(pos, 0xfff9c4, big ? 5 : 3);
}

/* ================= Game state ================= */
type Phase = 'select' | 'vs' | 'intro' | 'fight' | 'roundEnd' | 'matchEnd' | 'paused';
let phase: Phase = 'select';
let prevPhase: Phase = 'fight';
let playerEl: ElementId = 'fire';
let enemyEl: ElementId = 'water';
type Difficulty = 'easy' | 'normal' | 'hard' | 'master';
let difficulty: Difficulty = 'normal'; // effective (story/daily may override per match)
let userDifficulty: Difficulty = 'normal'; // what the player picked — never overwritten by modes
let opponentChoice: ElementId | 'random' = 'random';
let lastEnemyEl: ElementId | null = null;
let rematchSame = false;
let startInFlight = false;
let storyDialogueOpen = false;
let mode: 'duel' | 'versus' | 'online' | 'training' | 'story' | 'survival' | 'daily' | 'trials' | 'tourney' | 'bossrush' | 'coop' | 'weekly' | 'tower' = 'duel';
/* Round 9 state: boss phase 2 + training dummy settings */
let bossPhase2 = false;
let bossCycleEl: ElementId = 'fire';
let bossCycleTimer = 0;
let bossBarrageTimer = 0;
const train = { dummy: 'stand' as 'stand' | 'block' | 'ai' | 'counter' | 'jump', infinite: false, dmgNumbers: true };
const trainInfo = { lastHit: 0, comboTotal: 0, lastMove: '—', counterCd: 0, jumpTimer: 0 };
let dailyModifier = '';
/* Round 13 combo trials: per-element input-sequence lessons vs a dummy */
type TrialStep = 'light' | 'heavy' | 'special' | 'sub' | 'dash' | 'jump' | 'reaction' | 'combo3' | 'combo6' | 'parry';
interface TrialDef { id: string; name: string; seq: TrialStep[]; hint: string; xp: number }
function trialDefs(el: ElementId): TrialDef[] {
  const sub = SUB_NAMES[el];
  return [
    { id: el + '-t1', name: 'سلسلة الأساس', seq: ['light', 'light', 'light'], hint: 'ثلاث ضربات خفيفة متتالية على الدمية', xp: 30 },
    { id: el + '-t2', name: sub, seq: ['light', 'light', 'sub'], hint: `خفيف، خفيف، ثم خاص = ${sub} (يحتاج 45 طاقة)`, xp: 55 },
    { id: el + '-t3', name: 'اندفاعة العقاب', seq: ['dash', 'heavy'], hint: 'اندفع نحو الدمية ثم اضرب بقوة فوراً', xp: 45 },
    { id: el + '-t4', name: 'تفاعل العناصر', seq: ['special', 'reaction'], hint: 'فعّل تفاعلاً عنصرياً (بلّل ثم برق، جمّد ثم حطّم، احرق ثم انفخ…)', xp: 70 },
    { id: el + '-t5', name: 'كومبو الستة', seq: ['combo6'], hint: 'حقق كومبو من 6 ضربات متتالية دون أن ينقطع', xp: 80 },
    { id: el + '-t6', name: 'خاتمة الأفاتار', seq: ['jump', 'light', 'heavy'], hint: 'اقفز، اضرب خفيفاً في الهواء، ثم اختم بقوة', xp: 65 },
  ];
}
const SUB_NAMES: Record<ElementId, string> = { water: 'تسخير الجليد', earth: 'تسخير الحديد', fire: 'تسخير البرق', air: 'تسخير الفراغ', spirit: 'إسقاط الروح' };
const trial = { active: null as TrialDef | null, step: 0, timer: 0, lastAt: 0 };
const TRIAL_STEP_AR: Record<TrialStep, string> = { light: 'خفيف', heavy: 'قوي', special: 'خاص', sub: 'تسخير فرعي', dash: 'اندفاع', jump: 'قفز', reaction: 'تفاعل عنصري', combo3: 'كومبو 3', combo6: 'كومبو 6', parry: 'صدّ مثالي' };
function renderTrials() {
  const panel = document.getElementById('trialPanel'); if (!panel) return;
  panel.classList.toggle('hidden', mode !== 'trials');
  if (mode !== 'trials') return;
  const defs = trialDefs(playerEl);
  const done = defs.filter(d => profile.trials[d.id]).length;
  panel.innerHTML = `<div class="tHead">تجارب كومبو ${ELEMENTS[playerEl].ar} — أنجزت ${done}/${defs.length} (المكافأة مرة واحدة لكل تجربة)</div>`
    + defs.map((d, i) => `<div class="trialRow ${profile.trials[d.id] ? 'done' : ''}"><span>${profile.trials[d.id] ? '✓ ' : ''}<b>${d.name}</b><br/><span class="seq">${d.seq.map(x => TRIAL_STEP_AR[x]).join(' ← ')} • ${d.hint} • +${d.xp} XP</span></span><button data-trial="${i}">ابدأ</button></div>`).join('');
  panel.querySelectorAll('[data-trial]').forEach(btn => btn.addEventListener('click', () => {
    const d = defs[Number((btn as HTMLElement).dataset.trial)];
    trial.active = d; trial.step = 0; trial.timer = 45;
    audio.ensure(); audio.play('uiConfirm');
    void startMatch();
  }));
}
function trialBarText() {
  const bar = document.getElementById('trialBar'); if (!bar) return;
  const show = mode === 'trials' && !!trial.active && phase !== 'select';
  bar.classList.toggle('hidden', !show);
  if (!show || !trial.active) return;
  const seq = trial.active.seq.map((x, i) => i < trial.step ? '✓' + TRIAL_STEP_AR[x] : i === trial.step ? '▶' + TRIAL_STEP_AR[x] : TRIAL_STEP_AR[x]).join(' ← ');
  bar.textContent = `${trial.active.name}: ${seq} • ${Math.ceil(trial.timer)}ث`;
}
function trialEvent(kind: TrialStep) {
  if (mode !== 'trials' || !trial.active || phase !== 'fight') return;
  const want = trial.active.seq[trial.step];
  if (kind === want) {
    trial.step++; trial.lastAt = performance.now() / 1000;
    audio.play('uiSelect', { vol: 0.7 });
    if (trial.step >= trial.active.seq.length) {
      const d = trial.active;
      const first = !profile.trials[d.id];
      if (first) { profile.trials[d.id] = true; saveProfile(); }
      const msg = [first ? awardXP(d.xp) : '', first ? awardMastery(playerEl, Math.round(d.xp / 2)) : ''].filter(Boolean).join(' • ');
      announce(`أنجزت تجربة «${d.name}»!${first ? ` +${d.xp} XP` : ''}`, 1700, '#d1c4e9', true);
      announcer('المذيع: كومبو رائع!', 'annCombo');
      if (msg) setTimeout(() => toast(msg, 3600), 600);
      spawnRing(player!.pos(), 0xb388ff, 6, 0.8, 0.3);
      trial.active = null; trial.step = 0;
      setTimeout(() => { if (mode === 'trials') backToSelect(); }, 2100);
    }
  } else if (kind === 'light' && trial.active.seq[0] === 'light' && trial.step > 0) {
    trial.step = 1; // restart chain gracefully
  }
  trialBarText();
}
function updateTrials(dt: number) {
  if (mode !== 'trials' || !trial.active || phase !== 'fight') return;
  trial.timer -= dt;
  if (player) { player.energy = clamp(player.energy + dt * 14, 0, 100); player.hp = Math.max(player.hp, player.maxHp * 0.5); }
  if (enemy && enemy.hp < enemy.maxHp * 0.35) enemy.hp = enemy.maxHp; // dummy refills, trial continues
  if (trial.timer <= 0) {
    announce('انتهى وقت التجربة — عاود المحاولة!', 1500, '#ff8a80', true);
    trial.active = null; trial.step = 0;
    setTimeout(() => { if (mode === 'trials') backToSelect(); }, 1700);
  }
  if (Math.floor(matchTime * 4) !== Math.floor((matchTime - dt) * 4)) trialBarText();
}
function dailySeed(): number { const d = new Date(); const key = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); let h = key * 2654435761 % 4294967296; h ^= h >> 13; return h >>> 0; }
let selectedMap: MapId | 'random' = 'balance';
let skinVariant = 0;
let player: Fighter | null = null;
let enemy: Fighter | null = null;
/* Round 17 local co-op boss: P2 ally fighter beside P1 vs the boss.
   ally is isPlayer=false (P2 input path) but player-side for damage/combo. */
let ally: Fighter | null = null;
let allyEl: ElementId = 'earth';
const coop = { downWho: null as Fighter | null, bleed: 0, channel: 0, revives: 0, aggro: null as Fighter | null, aggroTimer: 0 };
const isPlayerSide = (f: Fighter) => f.isPlayer || f === ally;
function bossTarget(): Fighter {
  const cands = [player, ally].filter((f): f is Fighter => !!f && !f.dead);
  if (!cands.length) return player!;
  if (coop.aggro && cands.includes(coop.aggro) && coop.aggroTimer > 0) return coop.aggro;
  if (!enemy) return cands[0];
  cands.sort((a, b) => a.pos().distanceTo(enemy!.pos()) - b.pos().distanceTo(enemy!.pos()));
  coop.aggro = cands[0]; coop.aggroTimer = 4.5; // boss commits to a target, then re-picks
  return cands[0];
}
function foeOf(f: Fighter): Fighter {
  if (mode === 'coop' && ally) return f === enemy ? bossTarget() : enemy!;
  return f === player ? enemy! : player!;
}
let previewFighter: Fighter | null = null;
/* Round 7 hero header: entry screen over the live arena (no HUD/buttons in bg) */
let heroMode = true;
let heroFighter: Fighter | null = null;
let heroToken = 0;
let round = 1, winsP = 0, winsE = 0, timer = 99, phaseTimer = 0;
let hitstop = 0, shake = 0, slowmo = 1, slowmoTimer = 0, fovKick = 0;
let camYaw = 0, camPitch = 0.34, camDist = 8.6;
let camOffsetYaw = 0, camOffsetPitch = 0, lastCamDragAt = -9;
let matchTime = 0;
const matchStats = { dealt: 0, taken: 0, maxCombo: 0, shots: 0, hits: 0, startAt: 0 };
let ladderStage = 0, survivalWave = 1;
/* Round 12: story chapter 2 with per-stage modifiers + survival boons */
let storyChapter: 1 | 2 | 3 | 4 = 1;
let bossPhase3 = false;
type StoryMod = 'none' | 'lowgrav' | 'burning' | 'storm' | 'surge' | 'echo';
let storyModifier: StoryMod = 'none';
let gravityScale = 1, hazardTimer = 0, windDir = 1;
const boons = { dmg: 1, speed: 1, regen: 1, maxHpBonus: 0 };
/* Round 15 gauntlet modifier: chosen 1-of-3 before boss rush / survival,
   kept for the whole run. Effects hook into damage/speed/regen/HP. */
type RunModId = 'none' | 'glass' | 'vampire' | 'flood' | 'swift' | 'iron';
const runMod: { id: RunModId; name: string } = { id: 'none', name: '' };
const MOD_POOL: { id: RunModId; name: string; desc: string; icon: string }[] = [
  { id: 'glass', name: 'المدفع الزجاجي', desc: 'ضررك +40% لكن صحتك القصوى −25%', icon: 'M13 2L4.5 13.5H11L9.5 22 19 10h-6.5z' },
  { id: 'vampire', name: 'ضربات مصّاصة', desc: 'كل ضربة تصيب تشفيك 9% من ضررها', icon: 'M12 21s-7-4.6-9.5-9C.9 8.9 2.6 5 6.2 5c2.2 0 3.9 1.2 5.8 3.4C13.9 6.2 15.6 5 17.8 5c3.6 0 5.3 3.9 3.7 7C19 16.4 12 21 12 21z' },
  { id: 'flood', name: 'فيض الطاقة', desc: 'شحن الطاقة ×2.2 وتبدأ كل مرحلة ممتلئاً', icon: 'M12 2l2.4 6.9L21 11l-6.6 2.1L12 20l-2.4-6.9L3 11l6.6-2.1z' },
  { id: 'swift', name: 'خطوات الريح', desc: 'سرعة حركتك +22% طوال الجولة', icon: 'M3 8h10a3 3 0 1 0-3-3M2 13h14a3 3 0 1 1-3 3M4 18h7' },
  { id: 'iron', name: 'جلد الحديد', desc: 'الضرر الذي تتلقاه −20%', icon: 'M12 2l8 3v6c0 5-3.4 8.7-8 11-4.6-2.3-8-6-8-11V5z' },
];
function showModDraft(done: () => void) {
  boonOpen = true;
  const pool = [...MOD_POOL];
  const picks: typeof MOD_POOL = [];
  while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  $('boonTitle').textContent = mode === 'bossrush' ? 'سباق الزعماء — اختر معدّلك' : mode === 'tower' ? 'برج العناصر — اختر معدّلك' : 'البقاء — اختر معدّلك';
  $('boonSub').textContent = mode === 'tower'
    ? `طوابق لا تنتهي: زعيم كل 5 طوابق، ونعمة ونقطة حفظ بعده • أعلى طابق: ${towerSave.best || '—'}`
    : mode === 'bossrush'
    ? `6 مراحل متتالية، صحتك تُحمل بينها مع شفاء جزئي • أفضل مرحلة: ${profile.rushBest}/6${profile.rushBestTime ? ` • أسرع إنهاء: ${Math.floor(profile.rushBestTime / 60)}:${String(profile.rushBestTime % 60).padStart(2, '0')}` : ''}`
    : 'يبقى المعدّل معك طوال جولة البقاء كلها';
  $('boonGrid').innerHTML = '';
  for (const m of picks) {
    const btn = document.createElement('button');
    btn.className = 'boon';
    btn.innerHTML = `<svg viewBox="0 0 24 24" fill="#ffd54f"><path d="${m.icon}"/></svg><b>${m.name}</b><span>${m.desc}</span>`;
    btn.addEventListener('click', () => {
      audio.ensure(); audio.play('uiConfirm');
      runMod.id = m.id; runMod.name = m.name;
      boonOpen = false;
      $('boonOverlay').classList.add('hidden');
      toast(`معدّل الجولة: ${m.name} — ${m.desc}`, 3200);
      done();
    });
    $('boonGrid').appendChild(btn);
  }
  $('boonOverlay').classList.remove('hidden');
}
/* Round 15 boss rush: sequential masters, carried HP + partial heal */
let rushStage = 1, rushCarryHp = 0, rushStartAt = 0;
const RUSH_STAGES: { el: ElementId; map: MapId; diff: Difficulty; boss: boolean; label: string }[] = [
  { el: 'water', map: 'water', diff: 'hard', boss: false, label: 'سيدة الماء' },
  { el: 'earth', map: 'earth', diff: 'hard', boss: false, label: 'سيد الأرض' },
  { el: 'fire', map: 'fire', diff: 'master', boss: false, label: 'سيد النار' },
  { el: 'air', map: 'air', diff: 'master', boss: false, label: 'سيد الهواء' },
  { el: 'spirit', map: 'spirit', diff: 'master', boss: true, label: 'الحارس الصامت' },
  { el: 'fire', map: 'night', diff: 'master', boss: true, label: 'سيد العناصر الأربعة' },
];
function rushTimeTxt(): string {
  const sec = Math.max(0, Math.round(performance.now() / 1000 - rushStartAt));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}
let boonOpen = false;
const STORY_MOD_INFO: Record<StoryMod, { label: string; desc: string }> = {
  none: { label: '', desc: '' },
  lowgrav: { label: 'جاذبية منخفضة', desc: 'معبد السماء: قفزات أعلى وسقوط أبطأ للجميع' },
  burning: { label: 'ساحة محترقة', desc: 'البركان يثور: دوائر نارية تحذيرية تنفجر تحت الأقدام' },
  storm: { label: 'عاصفة الأرواح', desc: 'رياح عاتية تدفع المقاتلين دورياً — ثبّت قدميك' },
  surge: { label: 'فيض العناصر', desc: 'طاقة العناصر تتدفق: شحن أسرع بكثير للطرفين' },
  echo: { label: 'صدى التوازن', desc: 'صدى المعركة الأخيرة: دوائر روحية تنفجر تحت قدميك — الزعيم يقاتل بذاكرة العناصر' },
};
function storyUnlocked2(): boolean {
  return !!profile.story.ch1Done || Object.keys(profile.endings).length > 0 || !!achState.storyDone;
}
function storyUnlocked3(): boolean { return !!profile.story.ch2Done; }
function storyUnlocked4(): boolean { return !!profile.story.ch3Done; }
function storyStageLabel(): string {
  return storyChapter === 4 ? (ladderStage >= 3 ? 'ما بعد التوازن • إعادة الزعيم' : `ما بعد التوازن • مرحلة ${ladderStage + 1}/3`) : storyChapter === 3 ? (ladderStage >= 3 ? 'الفصل الثالث • الزعيم الحقيقي' : `الفصل الثالث • مرحلة ${ladderStage + 1}/3`) : storyChapter === 2 ? `الفصل الثاني • مرحلة ${ladderStage + 1}/4` : `مرحلة ${ladderStage + 1}/4`;
}
interface StoryStage { foe: ElementId; map: MapId; diff: Difficulty; mod: StoryMod }
function storyStageInfo(): StoryStage {
  const others = CORE_ELS.filter(e => e !== playerEl);
  const bossFoe = CORE_ELS.find(e => ELEMENTS[e].beats === playerEl) ?? 'fire'; // spirit player: fire boss
  const st = Math.min(ladderStage, 3);
  if (storyChapter === 4) {
    /* Epilogue: spirit guardian, two rematch masters, then the boss again
       with the new echo modifier in the red-wind canyon finale. */
    const rot: ElementId[] = ['spirit', others[0], others[2], bossFoe];
    const maps: MapId[] = ['spirit', 'redwind', 'falls', 'redwind'];
    const mods: StoryMod[] = ['surge', 'storm', 'surge', 'echo'];
    const diffs: Difficulty[] = ['master', 'master', 'master', 'master'];
    return { foe: rot[st], map: maps[st], diff: diffs[st], mod: mods[st] };
  }
  if (storyChapter === 3) {
    const rot = [others[2], others[0], others[1], bossFoe];
    const maps: MapId[] = ['library', 'falls', 'spirit', 'night'];
    const mods: StoryMod[] = ['storm', 'surge', 'burning', 'surge'];
    const diffs: Difficulty[] = ['master', 'master', 'master', 'master'];
    return { foe: rot[st], map: maps[st], diff: diffs[st], mod: mods[st] };
  }
  if (storyChapter === 2) {
    const rot = [others[1], others[2], others[0], bossFoe];
    const maps: MapId[] = ['air', 'fire', 'spirit', 'night'];
    const mods: StoryMod[] = ['lowgrav', 'burning', 'storm', 'surge'];
    const diffs: Difficulty[] = ['hard', 'hard', 'master', 'master'];
    return { foe: rot[st], map: maps[st], diff: diffs[st], mod: mods[st] };
  }
  const ladder: ElementId[] = [...others, bossFoe];
  return { foe: ladder[st], map: st >= 3 ? 'night' : ladder[st],
    diff: (['easy', 'normal', 'hard', 'master'] as const)[st], mod: 'none' };
}
function refreshChapterUI() {
  const show = mode === 'story';
  $('chapterLabel').style.display = show ? '' : 'none';
  $('chapterGroup').style.display = show ? '' : 'none';
  $('chapterInfo').style.display = show ? '' : 'none';
  if (!show) return;
  const unlocked = storyUnlocked2();
  const b2 = $('chapter2Btn') as HTMLButtonElement;
  b2.disabled = !unlocked;
  b2.textContent = unlocked ? 'الفصل الثاني: العودة' : 'الفصل الثاني (أكمل الفصل الأول)';
  const unlocked3 = storyUnlocked3();
  const b3 = $('chapter3Btn') as HTMLButtonElement | null;
  if (b3) { b3.disabled = !unlocked3; b3.textContent = unlocked3 ? 'الفصل الثالث: الخاتمة' : 'الفصل الثالث (أكمل الفصل الثاني)'; }
  const unlocked4 = storyUnlocked4();
  const b4 = $('chapter4Btn') as HTMLButtonElement | null;
  if (b4) { b4.disabled = !unlocked4; b4.textContent = unlocked4 ? 'الفصل الرابع: ما بعد التوازن' : 'الفصل الرابع (أكمل الخاتمة)'; }
  if (!unlocked && storyChapter === 2) storyChapter = 1;
  if (!unlocked3 && storyChapter === 3) storyChapter = unlocked ? 2 : 1;
  if (!unlocked4 && storyChapter === 4) storyChapter = unlocked3 ? 3 : unlocked ? 2 : 1;
  document.querySelectorAll('#chapterGroup button').forEach(b =>
    b.classList.toggle('on', (b as HTMLElement).dataset.v === String(storyChapter)));
  const info = storyStageInfo();
  $('chapterInfo').textContent = storyChapter === 4
    ? `ما بعد التوازن: حارس الروح وسيدان ثم إعادة الزعيم بمعدّل «صدى التوازن» في وادي الرياح الحمراء • أبعد مرحلة: ${profile.story.ch4Best}/4${profile.story.ch4Done ? ` • لقبك: ${profile.story.ch4Title}` : ''} • ${STORY_MOD_INFO[info.mod].label} — ${STORY_MOD_INFO[info.mod].desc}`
    : storyChapter === 3
    ? `الخاتمة: ثلاث مراحل ثم الزعيم الحقيقي بطور ثالث عند ربع صحته • أبعد مرحلة: ${profile.story.ch3Best}/4${profile.story.ch3Done ? ' • أكملت الخاتمة!' : ''} • ${STORY_MOD_INFO[info.mod].label} — ${STORY_MOD_INFO[info.mod].desc}`
    : storyChapter === 2
    ? `عودة السادة بمعدّلات خاصة • أبعد مرحلة وصلتها: ${profile.story.ch2Best}/4${profile.story.ch2Done ? ' • أكملت الفصل الثاني!' : ''} • المرحلة ${ladderStage + 1}: ${STORY_MOD_INFO[info.mod].label} — ${STORY_MOD_INFO[info.mod].desc}`
    : 'واجه سادة العناصر الثلاثة ثم سيد العناصر الأربعة في معبد الليل.';
}
function updateStoryModifier(dt: number) {
  if (mode !== 'story' || storyChapter === 1 || phase !== 'fight' || !player || !enemy) return;
  if (storyModifier === 'echo') {
    hazardTimer -= dt;
    if (hazardTimer <= 0) {
      hazardTimer = 5.2;
      spawnEruption(enemy, player.pos().clone().add(player.vel.clone().multiplyScalar(0.3)), 8.5, 2.7, 1.05, false, 'spirit');
      announce('صدى التوازن — ابتعد عن الدائرة الروحية!', 750, '#d1c4e9');
    }
    return;
  }
  hazardTimer -= dt;
  if (storyModifier === 'burning' && hazardTimer <= 0) {
    hazardTimer = 2.9;
    const victim = Math.random() < 0.55 ? player : enemy;
    const owner = victim === player ? enemy : player;
    spawnEruption(owner, victim.pos().clone().add(victim.vel.clone().multiplyScalar(0.25)), 8, 2.7, 0.95, false, 'fire');
    announce('البركان يثور — ابتعد عن الدائرة!', 700, '#ffab40');
  } else if (storyModifier === 'storm') {
    if (hazardTimer <= 0) { hazardTimer = rand(3.4, 5); windDir = Math.random() < 0.5 ? -1 : 1; announce('هبّة عاصفة!', 650, '#b3e5fc'); audio.play('vortex', { vol: 0.5 }); }
    const push = windDir * dt * 3.1;
    for (const f of [player, enemy]) if (f.grounded && !f.dead) { f.vel.x += push; }
    if (Math.random() < 0.6) spawnParticles(player.chestPos(), 0xb3e5fc, 2, 5, 0.5, 0.6, -0.4, 2.4);
  }
}

/* ================= Round 19: endless tower «برج العناصر» =================
   Floors escalate AI difficulty, foe element, arena and a rotating floor
   modifier; every 5th floor is a boss, clearing it drafts a boon and sets
   a checkpoint. The climb (floor, carried HP, boons, run modifier) is
   persisted so it can be resumed after closing the page. */
interface TowerSave { best: number; checkpoint: number; floor: number; carryFrac: number; boons: { dmg: number; speed: number; regen: number; maxHpBonus: number }; runMod: RunModId }
const towerSave: TowerSave = (() => {
  const dflt: TowerSave = { best: 0, checkpoint: 1, floor: 1, carryFrac: 0, boons: { dmg: 1, speed: 1, regen: 1, maxHpBonus: 0 }, runMod: 'none' };
  try {
    const raw = JSON.parse(localStorage.getItem('el-tower-v1') || '{}') as Partial<TowerSave>;
    const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && isFinite(v) ? clamp(v, lo, hi) : d);
    dflt.best = Math.round(num(raw.best, 0, 9999, 0));
    dflt.checkpoint = Math.max(1, Math.round(num(raw.checkpoint, 1, 9999, 1)));
    dflt.floor = Math.max(1, Math.round(num(raw.floor, 1, 9999, 1)));
    dflt.carryFrac = num(raw.carryFrac, 0, 1, 0);
    if (raw.boons && typeof raw.boons === 'object') {
      dflt.boons.dmg = num(raw.boons.dmg, 1, 3, 1);
      dflt.boons.speed = num(raw.boons.speed, 1, 2, 1);
      dflt.boons.regen = num(raw.boons.regen, 1, 4, 1);
      dflt.boons.maxHpBonus = Math.round(num(raw.boons.maxHpBonus, 0, 200, 0));
    }
    if (raw.runMod && MOD_POOL.some(m => m.id === raw.runMod)) dflt.runMod = raw.runMod;
  } catch { /* fresh tower */ }
  return dflt;
})();
let towerFloor = 1, towerCarryHp = 0, towerHazardTimer = 5;
type TowerMod = 'none' | 'surge' | 'wind' | 'hazard';
const TOWER_MOD_AR: Record<TowerMod, string> = { none: 'طابق هادئ', surge: 'فيض طاقة البرج', wind: 'رياح البرج العاتية', hazard: 'دوائر البرج النارية' };
function towerInfo(floor: number): { foe: ElementId; map: MapId; diff: Difficulty; boss: boolean; mod: TowerMod } {
  let foe = ALL_ELS[(floor * 2 + 1) % ALL_ELS.length];
  if (foe === playerEl) foe = ALL_ELS[(floor * 2 + 2) % ALL_ELS.length];
  return {
    foe,
    map: ALL_MAPS[(floor * 3 + 2) % ALL_MAPS.length],
    diff: floor <= 2 ? 'normal' : floor <= 5 ? 'hard' : 'master',
    boss: floor % 5 === 0,
    mod: (['none', 'surge', 'wind', 'hazard'] as TowerMod[])[floor % 4],
  };
}
function saveTower() {
  towerSave.floor = towerFloor;
  towerSave.boons = { ...boons };
  towerSave.runMod = runMod.id;
  try { localStorage.setItem('el-tower-v1', JSON.stringify(towerSave)); } catch { /* private mode */ }
}
function renderTowerPanel() {
  const panel = document.getElementById('towerPanel'); if (!panel) return;
  panel.classList.toggle('hidden', mode !== 'tower');
  if (mode !== 'tower') return;
  const resume = towerSave.floor > 1;
  panel.innerHTML = `<div class="r14Head">برج العناصر — طوابق لا تنتهي، زعيم كل 5 طوابق، نعمة ونقطة حفظ بعد كل زعيم</div>`
    + `<p style="margin:4px 0">أعلى طابق وصلته: <b>${towerSave.best || '—'}</b> • نقطة الحفظ: طابق ${towerSave.checkpoint}`
    + (resume ? ` • صعود محفوظ عند الطابق ${towerSave.floor} (${TOWER_MOD_AR[towerInfo(towerSave.floor).mod]})` : ' • ابدأ الصعود من الطابق الأول')
    + `</p><div class="r14Row">`
    + (resume ? `<button class="onBtn main" id="towerResume">أكمل من الطابق ${towerSave.floor}</button>` : '')
    + `<button class="onBtn${resume ? '' : ' main'}" id="towerNew">صعود جديد من الطابق 1</button></div>`;
  document.getElementById('towerResume')?.addEventListener('click', () => { audio.ensure(); void enterMatchFullscreen(); startTower(true); });
  document.getElementById('towerNew')?.addEventListener('click', () => { audio.ensure(); void enterMatchFullscreen(); startTower(false); });
}
function startTower(resume: boolean) {
  if (resume && towerSave.floor > 1) {
    towerFloor = towerSave.floor;
    Object.assign(boons, towerSave.boons);
    runMod.id = towerSave.runMod;
    runMod.name = MOD_POOL.find(m => m.id === runMod.id)?.name ?? '';
    towerCarryHp = towerSave.carryFrac > 0 ? Math.max(1, Math.round(ELEMENTS[playerEl].hp * towerSave.carryFrac)) : 0;
    toast(`تكمل صعود البرج من الطابق ${towerFloor} — ${TOWER_MOD_AR[towerInfo(towerFloor).mod]}`, 3200);
    void startMatch();
    return;
  }
  towerFloor = 1; towerCarryHp = 0;
  towerSave.checkpoint = 1; towerSave.floor = 1; towerSave.carryFrac = 0;
  boons.dmg = 1; boons.speed = 1; boons.regen = 1; boons.maxHpBonus = 0;
  saveTower();
  showModDraft(() => { saveTower(); void startMatch(); });
}
function updateTower(dt: number) {
  if (mode !== 'tower' || phase !== 'fight' || !player || !enemy) return;
  const mod = towerInfo(towerFloor).mod;
  if (mod === 'wind') {
    towerHazardTimer -= dt;
    if (towerHazardTimer <= 0) { towerHazardTimer = rand(3.6, 5.2); windDir = Math.random() < 0.5 ? -1 : 1; announce('رياح البرج تدفعكما!', 700, '#b3e5fc'); audio.play('vortex', { vol: 0.45 }); }
    const push = windDir * dt * 2.6;
    for (const f of [player, enemy]) if (f.grounded && !f.dead) f.vel.x += push;
  } else if (mod === 'hazard') {
    towerHazardTimer -= dt;
    if (towerHazardTimer <= 0) {
      towerHazardTimer = rand(4.4, 5.8);
      for (const victim of [player, enemy]) {
        if (victim.dead) continue;
        const owner = victim === player ? enemy : player;
        spawnEruption(owner, victim.pos().clone().add(victim.vel.clone().multiplyScalar(0.3)), 7.5, 2.55, 1.1, false, 'fire');
      }
      announce('دوائر البرج — ابتعد عن النار!', 750, '#ffab40');
    }
  }
}

/* Round 15 lava cracks: fair telegraphed eruptions in the volcano arena
   (both fighters threatened equally; story burning modifier keeps its own) */
let lavaCrackTimer = 4.2;
const redGust = { timer: 5.5, warn: 0, active: 0, dir: 1 };
function updateArenaHazards(dt: number) {
  if (arenaCustom.enabled && arenaCustom.hazard === 'off' && (mode === 'duel' || mode === 'versus' || mode === 'training')) return;
  if (currentMap === 'redwind' && phase === 'fight' && player && enemy) {
    if (redGust.active > 0) {
      redGust.active -= dt;
      for (const f of [player, enemy]) if (f.grounded && !f.dead) f.vel.x += redGust.dir * dt * 7.5;
      if (Math.random() < 0.8) spawnParticles(player.chestPos(), 0xd98a5a, 3, 6, 0.6, 0.8, -0.3, 2.6);
    } else if (redGust.warn > 0) {
      redGust.warn -= dt;
      if (redGust.warn <= 0) { redGust.active = 0.85; audio.play('vortex', { vol: 0.55 }); }
    } else {
      redGust.timer -= dt;
      if (redGust.timer <= 0) {
        redGust.timer = rand(6, 9); redGust.dir = Math.random() < 0.5 ? -1 : 1; redGust.warn = 1.1;
        announce(redGust.dir > 0 ? 'هبّة رياح حمراء قادمة ←' : '→ هبّة رياح حمراء قادمة', 900, '#ffab7a');
      }
    }
    return;
  }
  if (currentMap !== 'fire' || phase !== 'fight' || !player || !enemy) return;
  if (mode === 'story' && storyModifier === 'burning') return;
  lavaCrackTimer -= dt;
  if (lavaCrackTimer > 0) return;
  lavaCrackTimer = rand(4.2, 5.6);
  for (const victim of [player, enemy]) {
    if (victim.dead) continue;
    const owner = victim === player ? enemy : player;
    const spot = victim.pos().clone().add(victim.vel.clone().multiplyScalar(0.3));
    spot.x += rand(-1.6, 1.6); spot.z += rand(-1.6, 1.6);
    spawnEruption(owner, spot, 7.5, 2.55, 1.15, false, 'fire');
  }
  announce('تشققت الحمم — ابتعد عن الدوائر!', 750, '#ffab40');
}
/* ================= Seasonal daily modifiers (Round 13) =================
   Date-seeded: season by month + daily pick. Visual weather + one small
   gameplay rule, shown in select/daily, bonus XP on daily win. */
type SeasonalId = 'storm' | 'ember' | 'moon' | 'sand' | 'frost' | 'petal';
const SEASONAL: Record<SeasonalId, { name: string; season: string; desc: string; color: number; css: string }> = {
  storm: { name: 'عاصفة الموسم', season: 'موسم العواصف', desc: 'رياح موسمية تدفع المقاتلين دورياً — ثبّت قدميك واستغل الدفع', color: 0xb3e5fc, css: '#b3e5fc' },
  ember: { name: 'مطر الجمر', season: 'موسم الجمر', desc: 'جمر يتساقط: دوائر نارية تحذيرية تنفجر في الساحة', color: 0xff8a50, css: '#ff8a50' },
  moon: { name: 'مدّ القمر', season: 'موسم القمر', desc: 'مدّ قمري يسرّع شحن طاقة العناصر للطرفين', color: 0x9fd4ff, css: '#9fd4ff' },
  sand: { name: 'ريح الرمال', season: 'موسم الرمال', desc: 'رمال تعصف: المقذوفات أبطأ والرؤية أضيق — اقترب وقاتل', color: 0xe8c184, css: '#e8c184' },
  frost: { name: 'صقيع الموسم', season: 'موسم الصقيع', desc: 'أرض زلقة: الانزلاق أطول والاندفاع أبعد', color: 0xe1f5fe, css: '#e1f5fe' },
  petal: { name: 'بتلات الربيع', season: 'موسم البتلات', desc: 'بتلات تشفي ببطء من يقف في وسط الساحة', color: 0xf8bbd0, css: '#f8bbd0' },
};
function seasonalToday(): SeasonalId {
  const d = new Date(); const m = d.getMonth();
  const pool: SeasonalId[] = m >= 11 || m <= 1 ? ['frost', 'storm', 'moon']
    : m <= 4 ? ['petal', 'storm', 'moon'] : m <= 7 ? ['ember', 'sand', 'storm'] : ['sand', 'ember', 'moon'];
  return pool[dailySeed() % pool.length];
}
let seasonalActive: SeasonalId | null = null;
let seasonalTimer = 3;
function renderSeasonal() {
  const el = document.getElementById('seasonalLine'); if (!el) return;
  const id = seasonalToday(); const s = SEASONAL[id];
  el.innerHTML = `<b>${s.season} • ${s.name}</b> — ${s.desc} <span style="opacity:.8">(يُفعَّل في تحدي اليوم • +30 XP إضافية عند الفوز)</span>`;
}
function updateSeasonal(dt: number) {
  if (!seasonalActive || phase !== 'fight' || !player || !enemy) return;
  seasonalTimer -= dt;
  const id = seasonalActive;
  if (Math.random() < 0.75) {
    const wx = new THREE.Vector3(rand(-16, 16), rand(4, 10), rand(-16, 16));
    if (id === 'ember') spawnParticles(wx, 0xff8a50, 4, 0.8, 1.6, -3.4, -6, 2.2);
    else if (id === 'frost') spawnParticles(wx, 0xe1f5fe, 4, 0.7, 2.2, -2.2, -3.4, 1.8);
    else if (id === 'sand') spawnParticles(wx.clone().setY(rand(0.4, 4)), 0xe8c184, 6, 4.2, 1.4, 0.8, -0.6, 1.7);
    else if (id === 'petal') spawnParticles(wx.clone().setY(rand(1.5, 6)), 0xf8bbd0, 3, 2.1, 2.8, 0.3, -0.55, 2);
    else if (id === 'moon') spawnParticles(wx.clone().setY(rand(0.4, 4)), 0x9fd4ff, 3, 0.7, 2.8, 0.8, 0.4, 1.7);
    else spawnParticles(wx, 0xb3e5fc, 5, 3.6, 1.1, -1.2, -2.5, 2.2);
  }
  if (id === 'moon') { player.energy = clamp(player.energy + dt * 2.6, 0, 100); enemy.energy = clamp(enemy.energy + dt * 2.6, 0, 100); }
  if (id === 'petal') for (const f of [player, enemy]) if (!f.dead && Math.hypot(f.pos().x, f.pos().z) < 4.2) f.hp = clamp(f.hp + dt * 1.15, 0, f.maxHp);
  if (seasonalTimer > 0) return;
  if (id === 'storm' || id === 'sand') {
    seasonalTimer = rand(3.6, 5.2); windDir = Math.random() < 0.5 ? -1 : 1;
    announce(id === 'storm' ? 'هبّة عاصفة موسمية!' : 'عصفة رمال!', 650, SEASONAL[id].css);
    audio.play('vortex', { vol: 0.45 });
    for (const f of [player, enemy]) if (f.grounded && !f.dead) f.vel.x += windDir * (id === 'storm' ? 4.6 : 3.1);
  } else if (id === 'ember') {
    seasonalTimer = 3.1;
    const victim = Math.random() < 0.5 ? player : enemy;
    const owner = victim === player ? enemy : player;
    spawnEruption(owner, victim.pos().clone().add(victim.vel.clone().multiplyScalar(0.25)), 7.5, 2.6, 1.0, false, 'fire');
    announce('مطر الجمر — ابتعد عن الدائرة!', 650, '#ffab40');
  } else seasonalTimer = 2.5;
}
const progress = {
  wins: parseInt(localStorage.getItem('el-wins') || '0', 10) || 0,
  save() { try { localStorage.setItem('el-wins', String(this.wins)); } catch { /* private mode */ } },
};
/* Persisted versus setup (element / opponent / difficulty / mode / arena / skin) */
const setupStore = {
  load(): Record<string, string> { try { return JSON.parse(localStorage.getItem('el-setup-v1') || '{}'); } catch { return {}; } },
  save() {
    try {
      localStorage.setItem('el-setup-v1', JSON.stringify({
        playerEl, opponentChoice, userDifficulty, mode, selectedMap, skinVariant,
      }));
    } catch { /* private mode */ }
  },
};
/* ================= Player profile: level / XP / lifetime stats (Round 8) ================= */
const profile = Object.assign(
  { xp: 0, matches: 0, losses: 0, bestCombo: 0, reactions: 0, fav: { water: 0, earth: 0, fire: 0, air: 0, spirit: 0 } as Record<ElementId, number>,
    mastery: { water: 0, earth: 0, fire: 0, air: 0, spirit: 0 } as Record<ElementId, number>,
    endings: {} as Partial<Record<ElementId, string>>,
    story: { ch1Done: false, ch2Best: 0, ch2Done: false, ch3Best: 0, ch3Done: false, ch4Best: 0, ch4Done: false, ch4Title: '' }, survivalBest: 0, trials: {} as Record<string, boolean>, rushBest: 0, rushBestTime: 0, rushClears: 0,
    rank: { points: 0, season: '', promoTarget: 0, promoWins: 0, promoLosses: 0, best: 0, seasonBest: 0 }, weeklyDone: '', coopWins: 0 },
  (() => { try { return JSON.parse(localStorage.getItem('el-profile-v1') || '{}'); } catch { return {}; } })(),
);
if (!profile.fav || typeof profile.fav !== 'object') profile.fav = { water: 0, earth: 0, fire: 0, air: 0, spirit: 0 };
if (!profile.mastery || typeof profile.mastery !== 'object') profile.mastery = { water: 0, earth: 0, fire: 0, air: 0, spirit: 0 };
if (!profile.endings || typeof profile.endings !== 'object') profile.endings = {};
if (!profile.story || typeof profile.story !== 'object') profile.story = { ch1Done: false, ch2Best: 0, ch2Done: false };
if (typeof profile.survivalBest !== 'number') profile.survivalBest = 0;
if (typeof profile.story.ch3Best !== 'number') profile.story.ch3Best = 0;
if (typeof profile.story.ch3Done !== 'boolean') profile.story.ch3Done = false;
if (typeof profile.story.ch4Best !== 'number') profile.story.ch4Best = 0;
if (typeof profile.story.ch4Done !== 'boolean') profile.story.ch4Done = false;
if (typeof profile.story.ch4Title !== 'string') profile.story.ch4Title = '';
if (!profile.trials || typeof profile.trials !== 'object') profile.trials = {};
for (const e of ALL_ELS) {
  if (typeof profile.mastery[e] !== 'number' || !isFinite(profile.mastery[e])) profile.mastery[e] = 0;
  if (typeof profile.fav[e] !== 'number' || !isFinite(profile.fav[e])) profile.fav[e] = 0;
}
if (typeof profile.rushBest !== 'number') profile.rushBest = 0;
if (typeof profile.rushBestTime !== 'number') profile.rushBestTime = 0;
if (typeof profile.rushClears !== 'number') profile.rushClears = 0;
if (!profile.rank || typeof profile.rank !== 'object') profile.rank = { points: 0, season: '', promoTarget: 0, promoWins: 0, promoLosses: 0, best: 0, seasonBest: 0 };
for (const k of ['points', 'promoTarget', 'promoWins', 'promoLosses', 'best', 'seasonBest'] as const)
  if (typeof profile.rank[k] !== 'number' || !isFinite(profile.rank[k])) profile.rank[k] = 0;
if (typeof profile.rank.season !== 'string') profile.rank.season = '';
if (typeof profile.weeklyDone !== 'string') profile.weeklyDone = '';
if (typeof profile.coopWins !== 'number') profile.coopWins = 0;
/* Per-element mastery (Round 9): XP from playing/winning with an element */
const masteryLevelOf = (xp: number) => clamp(Math.floor(Math.sqrt(Math.max(0, xp) / 60)) + 1, 1, 10);
const masteryXpFor = (lvl: number) => 60 * (lvl - 1) * (lvl - 1);
function masteryTitle(el: ElementId): string {
  const lvl = masteryLevelOf(profile.mastery[el] || 0);
  const rank = lvl >= 9 ? 'أسطورة' : lvl >= 7 ? 'سيد كبير' : lvl >= 6 ? 'سيد' : lvl >= 5 ? 'خبير'
    : lvl >= 4 ? 'متمكّن' : lvl >= 3 ? 'مسخّر' : lvl >= 2 ? 'مسخّر صاعد' : 'طالب';
  return `${rank} ${ELEMENTS[el].ar}`;
}
function awardMastery(el: ElementId, amount: number): string {
  const before = masteryLevelOf(profile.mastery[el] || 0);
  profile.mastery[el] = (profile.mastery[el] || 0) + Math.max(0, Math.round(amount));
  saveProfile();
  const after = masteryLevelOf(profile.mastery[el]);
  if (after > before) {
    if (after === 2) return `إتقان ${ELEMENTS[el].ar} مستوى ${after} — ${masteryTitle(el)}! فتحت زي «${OUTFIT_NAMES[el][0]}»`;
    if (after === 3) return `إتقان ${ELEMENTS[el].ar} مستوى ${after} — ${masteryTitle(el)}! فتحت هالة الإتقان`;
    if (after === 5) return `إتقان ${ELEMENTS[el].ar} مستوى ${after} — ${masteryTitle(el)}! فتحت زي «${OUTFIT_NAMES[el][1]}»`;
    return `إتقان ${ELEMENTS[el].ar} مستوى ${after} — ${masteryTitle(el)}!`;
  }
  return '';
}
function saveProfile() { try { localStorage.setItem('el-profile-v1', JSON.stringify(profile)); } catch { /* private mode */ } }

/* ================= Round 22: rival, shrine, style rank, hazards, EN =================
   Rival: a named local AI who remembers your habits across matches.
   Style: D->SSS creativity grade inside combos. Language: Arabic default,
   English toggle translating the UI surfaces (dictionary over text nodes;
   long story/lore prose stays Arabic — disclosed). */
interface RivalStore { name: string; el: ElementId; level: number; wins: number; losses: number;
  habits: Record<string, number>; lastWeek: string; met: number }
const RIVAL_NAMES: Record<ElementId, string> = { water: 'ليان موجة الظل', earth: 'كاين قلب الجبل', fire: 'زارا لهب الغضب', air: 'رين عاصفة الصمت', spirit: 'نورا حارسة الصدى' };
const rival: RivalStore = (() => {
  const dflt: RivalStore = { name: '', el: 'water', level: 1, wins: 0, losses: 0, habits: {}, lastWeek: '', met: 0 };
  try { const raw = JSON.parse(localStorage.getItem('el-rival-v1') || '{}'); return { ...dflt, ...raw, habits: raw.habits || {} }; }
  catch { return dflt; }
})();
if (!ALL_ELS.includes(rival.el)) rival.el = 'water';
rival.level = clamp(Math.round(rival.level) || 1, 1, 30);
if (!rival.name) { // first rival counters your favourite element
  const fav = (Object.keys(profile.fav) as ElementId[]).sort((a, b) => (profile.fav[b] || 0) - (profile.fav[a] || 0))[0] || 'fire';
  rival.el = CORE_ELS.find(e => ELEMENTS[e].beats === fav) ?? 'water';
  rival.name = RIVAL_NAMES[rival.el];
}
function saveRival() { try { localStorage.setItem('el-rival-v1', JSON.stringify(rival)); } catch { /* private mode */ } }
let rivalMatch = false;
const rivalSession: Record<string, number> = {};
const RIVAL_HABIT_AR: Record<string, string> = { light: 'الضربات الخفيفة', projectile: 'المقذوفات', block: 'الصدّ الطويل', dash: 'الاندفاع المتكرر', heavy: 'الضربات القوية', special: 'المهارات الخاصة', sub: 'التسخير الفرعي' };
function rivalTopHabit(): [string, number] {
  const e = Object.entries(rival.habits).sort((a, b) => b[1] - a[1])[0];
  return e ? [e[0], e[1]] : ['light', 0];
}
function rivalTaunt(): string {
  const [habit, n] = rivalTopHabit();
  if (rival.met === 0) return `أنا ${rival.name}. سأدرس أسلوبك… ثم أكسره.`;
  if (n >= 6) return `مازلت تعتمد على ${RIVAL_HABIT_AR[habit] || habit}؟ حفظتها عن ظهر قلب.`;
  if (rival.wins > rival.losses) return 'عدتَ مجدداً؟ النتيجة لن تتغير.';
  if (rival.losses > rival.wins) return 'هزمتني من قبل… لكني تعلّمت من كل ضربة.';
  return 'تعادلنا حتى الآن. اليوم ينكسر التعادل.';
}
function rivalWeeklyReady(): boolean { return rival.lastWeek !== weekKey(); }
function renderRivalPanel() {
  const el = document.getElementById('rivalPanel'); if (!el) return;
  const [habit, n] = rivalTopHabit();
  el.innerHTML = `<div class="r14Head">منافسك اللدود — <span style="color:${elCss(rival.el)}">${rival.name}</span> • ${ELEMENTS[rival.el].title} • مستوى ${rival.level}</div>`
    + `<div class="rivalTaunt">«${rivalTaunt()}»</div>`
    + `<div class="r14Row"><span>سجلّكما: فزتَ ${rival.losses} • فاز ${rival.wins} • لقاءات ${rival.met}</span>`
    + (n >= 3 ? `<span style="opacity:.85">يتذكّر اعتمادك على ${RIVAL_HABIT_AR[habit] || habit}</span>` : '<span style="opacity:.85">لم يحفظ أسلوبك بعد — العب وسيتعلّم</span>')
    + `<button class="onBtn main" id="rivalFightBtn">${rivalWeeklyReady() ? 'مباراة المنافس الأسبوعية' : 'واجه المنافس مجدداً'}</button>`
    + `<span style="opacity:.8">${rivalWeeklyReady() ? 'مكافأة أسبوعية عند الفوز' : 'المكافأة الأسبوعية أُخذت — العودة للثأر مفتوحة'}</span></div>`;
  document.getElementById('rivalFightBtn')?.addEventListener('click', () => startRivalMatch());
}
function startRivalMatch() {
  audio.ensure(); audio.play('uiConfirm'); void enterMatchFullscreen();
  mode = 'duel'; rivalMatch = true; opponentChoice = rival.el;
  userDifficulty = rival.level >= 6 ? 'master' : rival.level >= 3 ? 'hard' : 'normal';
  syncModeGroup(); setupStore.save(); refreshMatchup();
  toast(`${rival.name}: «${rivalTaunt()}»`, 3600);
  void startMatch();
}
function rivalLearn(won: boolean): string {
  if (demoMode || mode === 'versus' || mode === 'online' || mode === 'training' || mode === 'trials' || mode === 'coop') return '';
  for (const k of Object.keys(rivalSession)) rival.habits[k] = Math.min(40, (rival.habits[k] || 0) * 0.92 + rivalSession[k]);
  for (const k of ['light', 'projectile', 'block', 'dash']) {
    const v = (habits as unknown as Record<string, number>)[k] || 0;
    if (v > 0) rival.habits[k] = Math.min(40, (rival.habits[k] || 0) * 0.92 + v);
  }
  let msg = '';
  if (rivalMatch) {
    rival.met++;
    if (won) {
      rival.losses++;
      const weekly = rivalWeeklyReady();
      if (weekly) rival.lastWeek = weekKey();
      rival.level = clamp(rival.level + 1, 1, 30); // rival grows after defeat
      const xp = weekly ? 180 + rival.level * 10 : 60;
      msg = [awardXP(xp), awardMastery(playerEl, weekly ? 70 : 25)].filter(Boolean).join(' • ');
      msg = `هزمتَ ${rival.name}! +${xp} XP${weekly ? ' (مكافأة أسبوعية)' : ''} — صار مستوى ${rival.level} وسيعود أقوى${msg ? ' • ' + msg : ''}`;
    } else {
      rival.wins++;
      msg = `${rival.name} فاز هذه المرة… «${rivalTaunt()}»`;
    }
    rivalMatch = false;
  }
  saveRival(); renderRivalPanel();
  return msg;
}
/* ---- Style rank: creativity inside a combo (variety / reaction / air / wall) ---- */
const styleState = { score: 0, best: 0, moves: new Set<string>(), grade: 'D', bestGrade: 'D' };
const STYLE_GRADES: [number, string, string][] = [[0,'D','#b0bec5'],[18,'C','#a5d6a7'],[38,'B','#81d4fa'],[62,'A','#ffd54f'],[92,'S','#ffab40'],[130,'SS','#ff7043'],[175,'SSS','#e040fb']];
function styleGradeOf(score: number): string { let g = 'D'; for (const [at, name] of STYLE_GRADES) if (score >= at) g = name; return g; }
function styleResetMatch() { styleState.score = 0; styleState.best = 0; styleState.moves.clear(); styleState.grade = 'D'; styleState.bestGrade = 'D'; }
function styleHit(src: string, heavy: boolean, target: Fighter, reacted: boolean, counter: boolean) {
  const key = src + (heavy ? ':h' : ':l');
  const variety = !styleState.moves.has(key);
  styleState.moves.add(key);
  let pts = 4 + (variety ? 7 : 0) + (heavy ? 3 : 0) + (reacted ? 16 : 0) + (counter ? 8 : 0);
  if (!target.grounded) pts += 6; // air juggle
  const r = Math.hypot(target.pos().x, target.pos().z);
  if (r > ARENA_R - 2.2) pts += 8; // wall/edge pressure
  styleState.score += pts;
  styleState.best = Math.max(styleState.best, styleState.score);
  styleState.grade = styleGradeOf(styleState.score);
  styleState.bestGrade = styleGradeOf(styleState.best);
  const el = document.getElementById('styleRank');
  if (el) { el.textContent = `أسلوب ${styleState.grade}`; el.style.color = STYLE_GRADES.find(g => g[1] === styleState.grade)?.[2] || '#fff'; }
}
function styleComboEnd() { styleState.score = 0; styleState.moves.clear(); styleState.grade = 'D'; }
function styleXpBonus(): number { return { D: 0, C: 5, B: 10, A: 18, S: 28, SS: 42, SSS: 60 }[styleState.bestGrade] || 0; }
/* ---- Elemental shrine hub (light interactive menu scene) ---- */
const SHRINE_LORE: Record<ElementId, string> = {
  water: 'الماء يصبر ثم يجرف. سيدة الماء تعلّمك أن الدفاع الهادئ يفتح باب الهجوم، وأن الجليد يولد من صبر الماء.',
  earth: 'الأرض لا تتراجع. سيد الأرض يعلّمك الثبات والضربة الثقيلة، وأن الحديد يستجيب لمن يقف كالجبل.',
  fire: 'النار تتنفس وتشتعل. سيد النار يعلّمك الضغط المتواصل، وأن البرق هو نار السماء لمن أتقنها.',
  air: 'الهواء لا يُمسك. سيد الهواء يعلّمك الخداع والحركة، وأن الفراغ يبتلع من يظن نفسه آمناً.',
  spirit: 'الروح توازن الكل. حارس الروح يطهّر الحالات ويعبر خلف الخصم كصدى لا يُرى.',
};
let shrineEl: ElementId = 'water';
function renderShrine() {
  const box = document.getElementById('shrineStatues'); const info = document.getElementById('shrineInfo');
  if (!box || !info) return;
  box.innerHTML = ALL_ELS.map(e => `<button class="shrineStatue ${e === shrineEl ? 'on' : ''}" data-shrine="${e}" style="--sc:${elCss(e)}" aria-label="${ELEMENTS[e].ar}">
    <span class="shrineHalo"></span><span class="shrineIcon">${ELEMENTS[e].icon}</span>
    <span class="shrineFigure"><i class="sfHead"></i><i class="sfBody"></i></span>
    <span class="shrinePedestal"></span><b>${ELEMENTS[e].title}</b><small>إتقان ${masteryLevelOf(profile.mastery[e] || 0)} • ${masteryTitle(e)}</small></button>`).join('');
  const done = trialDefs(shrineEl).filter(t => profile.trials[t.id]).length;
  info.innerHTML = `<h3 style="color:${elCss(shrineEl)}">${ELEMENTS[shrineEl].title} — ${ELEMENTS[shrineEl].role}</h3>`
    + `<p>${SHRINE_LORE[shrineEl]}</p>`
    + `<p style="opacity:.85">الإتقان: مستوى ${masteryLevelOf(profile.mastery[shrineEl] || 0)} (${masteryTitle(shrineEl)}) • تجارب كومبو: ${done}/6${shrineEl === 'spirit' && !spiritUnlocked() ? ' • الروح مقفلة: أنهِ فصل القصة الأول أو بلغ المستوى 5' : ''}</p>`
    + `<div class="r14Row" style="justify-content:center"><button class="onBtn main" id="shrineTrials">تجارب كومبو ${ELEMENTS[shrineEl].ar}</button>`
    + `<button class="onBtn" id="shrineDuel">قاتل بهذا العنصر</button></div>`;
  box.querySelectorAll('[data-shrine]').forEach(b => b.addEventListener('click', () => {
    shrineEl = (b as HTMLElement).dataset.shrine as ElementId; audio.ensure(); audio.play('uiClick'); renderShrine();
  }));
  document.getElementById('shrineTrials')?.addEventListener('click', () => {
    if (shrineEl === 'spirit' && !spiritUnlocked()) { toast('الروح مقفلة بعد — أنهِ فصل القصة الأول أو بلغ المستوى 5', 3200); return; }
    playerEl = shrineEl; mode = 'trials'; $('shrineOverlay').classList.add('hidden');
    syncModeGroup(); buildCards(); refreshMatchup(); setupStore.save();
    document.getElementById('trialPanel')?.scrollIntoView({ block: 'center' });
  });
  document.getElementById('shrineDuel')?.addEventListener('click', () => {
    if (shrineEl === 'spirit' && !spiritUnlocked()) { toast('الروح مقفلة بعد — أنهِ فصل القصة الأول أو بلغ المستوى 5', 3200); return; }
    playerEl = shrineEl; mode = 'duel'; $('shrineOverlay').classList.add('hidden');
    syncModeGroup(); buildCards(); refreshMatchup(); setupStore.save();
  });
  applyLang();
}
function openShrine() { audio.ensure(); audio.play('uiClick'); shrineEl = playerEl; renderShrine(); $('shrineOverlay').classList.remove('hidden'); }
/* ---- Custom arena hazards (editor presets + intensity, fair telegraphs) ---- */
let customHazardTimer = 4;
function updateCustomHazards(dt: number) {
  if (phase !== 'fight' || !player || !enemy || demoMode) return;
  if (!arenaCustom.enabled || arenaCustom.hazard === 'auto' || arenaCustom.hazard === 'off') return;
  if (!(mode === 'duel' || mode === 'versus' || mode === 'training')) return;
  const amt = clamp(arenaCustom.hazardAmt || 1, 0.3, 2);
  customHazardTimer -= dt * amt;
  if (customHazardTimer > 0) return;
  customHazardTimer = rand(4.4, 5.8);
  const kind = arenaCustom.hazard;
  if (kind === 'gust') {
    windDir = Math.random() < 0.5 ? -1 : 1;
    announce(windDir > 0 ? 'هبّة ساحة قادمة ←' : '→ هبّة ساحة قادمة', 900, '#b3e5fc');
    setTimeout(() => { if (phase !== 'fight') return; audio.play('vortex', { vol: 0.5 });
      for (const f of [player, enemy]) if (f && f.grounded && !f.dead) f.vel.x += windDir * 4.4 * amt; }, 1000);
  } else {
    for (const victim of [player, enemy]) {
      if (victim.dead) continue;
      const owner = victim === player ? enemy : player;
      const spot = victim.pos().clone().add(victim.vel.clone().multiplyScalar(0.3));
      spot.x += rand(-1.6, 1.6); spot.z += rand(-1.6, 1.6);
      spawnEruption(owner, spot, (kind === 'lava' ? 8.5 : 7) * amt, 2.55, 1.15, kind === 'storm', kind === 'storm' ? 'air' : 'fire');
    }
    announce(kind === 'lava' ? 'حمم الساحة — ابتعد عن الدوائر!' : kind === 'storm' ? 'عاصفة الساحة — ابتعد عن الدوائر!' : 'جمر الساحة — ابتعد عن الدوائر!', 750, '#ffab40');
  }
}
/* ---- English toggle: dictionary over UI text nodes (Arabic default) ---- */
const EN_DICT: Record<string, string> = {
  'أسطورة العناصر': 'Elemental Legends', 'العب': 'Play', 'لعب سريع': 'Quick Play', 'معبد العناصر': 'Elemental Shrine',
  'عرض تجريبي — ذكاء ضد ذكاء': 'Demo — AI vs AI', 'اختر عنصرك وابدأ القتال — بالهاتف أو الحاسوب أو يد التحكم': 'Pick your element and fight — phone, computer or gamepad',
  '10 ساحات أسطورية': '10 legendary arenas', 'خمسة عناصر': 'Five elements', 'قصة من 4 فصول': '4-chapter story', 'برج العناصر': 'Element Tower',
  'بطولة محلية': 'Local tournament', 'تعاون ضد زعيم': 'Co-op boss', 'لاعبان على نفس الجهاز': '2P same device', 'أونلاين 1 ضد 1': 'Online 1v1',
  'تسخير فرعي واندماج': 'Sub-bending & fusion', 'يد تحكم مدعومة': 'Gamepad supported', 'مجانية في المتصفح': 'Free in browser',
  'اختر عنصرك… وقاتل سيد العنصر المضاد': 'Choose your element… face the opposing master',
  'دورة الأفضلية (+25% ضرر): ماء ← نار ← هواء ← أرض ← ماء': 'Advantage cycle (+25% dmg): Water > Fire > Air > Earth > Water',
  'الصعوبة': 'Difficulty', 'النمط': 'Mode', 'الخصم': 'Opponent', 'الساحة': 'Arena', 'الهالة والزي': 'Aura & outfit',
  'سهل': 'Easy', 'عادي': 'Normal', 'صعب': 'Hard', 'سيد': 'Master', 'سيد العناصر': 'Element Master',
  'قتال': 'Fight', 'قصة': 'Story', 'تحديات': 'Challenges', 'أونلاين': 'Online', 'تدريب': 'Training',
  'مبارزة': 'Duel', 'لاعبان': '2 Players', 'بطولة': 'Tournament',
  'تحدي اليوم': 'Daily Challenge', 'حدث الأسبوع': 'Weekly Event', 'بقاء': 'Survival', 'سباق الزعماء': 'Boss Rush',
  'تجارب كومبو': 'Combo Trials', 'عشوائي': 'Random', 'الماء': 'Water', 'الأرض': 'Earth', 'النار': 'Fire', 'الهواء': 'Air', 'الروح': 'Spirit',
  'التوازن': 'Balance', 'الليل': 'Night', 'الأرواح': 'Spirits', 'مكتبة الرمال': 'Sand Library', 'شلالات القمر': 'Moon Falls', 'وادي الرياح الحمراء': 'Red Wind Canyon',
  'الأصلية': 'Original', 'ذهبية': 'Golden', 'قوس قزح': 'Rainbow', 'ملكية': 'Royal', 'ليلية': 'Night', 'أرواح': 'Spirit', 'نجمية': 'Starlight', 'إتقان': 'Mastery', 'زي الفجر': 'Dawn outfit', 'زي الأسطورة': 'Legend outfit', 'الشتوية': 'Winter',
  'مهام اليوم والتحدي الأسبوعي': 'Daily missions & weekly challenge',
  'ابدأ القتال': 'Start Fight', 'إعدادات': 'Settings', 'الإعدادات': 'Settings', 'إغلاق': 'Close', 'إحصائياتي': 'My Stats',
  'قائمة الحركات': 'Move List', 'الإنجازات': 'Achievements', 'عن اللعبة': 'About', 'مشاركة': 'Share',
  'حجم الأزرار': 'Button size', 'شفافية الأزرار': 'Button opacity', 'حساسية الكاميرا': 'Camera sensitivity', 'الموسيقى': 'Music',
  'المؤثرات الصوتية': 'Sound effects', 'قفل على العدو (الكاميرا تواجهه)': 'Lock-on (camera faces enemy)', 'توهّج سينمائي (Bloom)': 'Cinematic glow (Bloom)',
  'تقليل الومضات': 'Reduce flashes', 'نصوص القتال (حتى لا تغطي الخصم)': 'Fight text (never covers opponent)', 'مصغّرة': 'Minimal', 'كاملة': 'Full', 'مخفية': 'Hidden',
  'ترجمة صوت المذيع': 'Announcer captions', 'الصدّ بالضغط المطوّل (بدل التبديل)': 'Hold to block (instead of toggle)',
  'اهتزاز الشاشة': 'Screen shake', 'شدة الومضات': 'Flash intensity', 'مؤشرات العناصر بالأشكال والأسماء': 'Element shapes & names',
  'ألوان العناصر (عمى الألوان)': 'Element colors (colorblind)', 'عادية': 'Normal', 'تباين عالٍ للواجهة': 'High-contrast UI',
  'أرقام ضرر أكبر': 'Bigger damage numbers', 'تقليل الحركة (كاميرا واهتزاز أهدأ)': 'Reduce motion', 'أصوات المقاتلين': 'Fighter voices',
  'ترجمة أصوات المقاتلين': 'Fighter voice captions', 'نص HUD أكبر': 'Bigger HUD text', 'عداد FPS': 'FPS counter',
  'جودة الرسوميات': 'Graphics quality', 'تلقائي': 'Auto', 'عالية': 'High', 'متوازنة': 'Balanced', 'أداء': 'Performance',
  'تثبيت 30 إطاراً (ثبات أكثر)': 'Cap 30 FPS (steadier)', 'ملء الشاشة الأفقي عند بدء المباراة': 'Fullscreen landscape on match start',
  'يد التحكم': 'Gamepad', 'غير موصولة': 'Not connected', 'منطقة ميتة للعصا': 'Stick deadzone', 'اهتزاز يد التحكم': 'Gamepad rumble',
  'اللغة': 'Language', 'العربية': 'Arabic', 'English': 'English',
  'تخصيص مواضع الأزرار': 'Customize button layout', 'النصر!': 'Victory!', 'الهزيمة': 'Defeat',
  'ضرر ألحقته': 'Damage dealt', 'أطول كومبو': 'Best combo', 'دقة الضربات': 'Accuracy', 'وقت القتال': 'Fight time', 'درجة الأسلوب': 'Style grade',
  'ضربة متتالية!': 'hit combo!', 'انقر للتخطي': 'Tap to skip', 'التالي': 'Next', 'تخطي': 'Skip',
  'فصل القصة': 'Story chapter', 'الفصل الأول: سادة العناصر': 'Chapter 1: Element Masters', 'الفصل الثاني: العودة': 'Chapter 2: The Return',
  'الفصل الثالث: الخاتمة': 'Chapter 3: The Finale', 'الفصل الرابع: ما بعد التوازن': 'Chapter 4: After Balance',
  'أنشئ غرفة': 'Create room', 'ادخل': 'Join', 'نسخ الكود': 'Copy code', 'تجريبي': 'Beta',
  'تخصيص المقاتل —': 'Fighter customization —', 'لون الشعر': 'Hair color', 'لمسة الزي': 'Outfit accent', 'الإكسسوار': 'Accessory', 'قوة الهالة': 'Aura strength',
  'الأصلي': 'Original', 'مخفي': 'Hidden', 'ذهبي': 'Golden', 'متوهج': 'Glowing',
  'محرّر الساحة الخفيف (مبارزة + لاعبان + تدريب)': 'Arena editor lite (duel + 2P + training)',
  'التفعيل': 'Enabled', 'مفعّل': 'On', 'معطّل': 'Off', 'الأعمدة': 'Pillars', 'البركة': 'Pool', 'الصناديق': 'Crates',
  'نعم': 'Yes', 'لا': 'No', 'الطقس': 'Weather', 'هادئ': 'Calm', 'عاصفة': 'Storm', 'الوقت': 'Time', 'نهار': 'Day', 'غروب': 'Sunset', 'ليل': 'Night',
  'المخاطر': 'Hazards', 'تلقائية': 'Auto', 'بلا مخاطر': 'None', 'حمم': 'Lava', 'جمر': 'Ember', 'هبّات': 'Gusts', 'شدة المخاطر': 'Hazard intensity',
  'حفظات': 'Presets', 'انسخ كود المشاركة': 'Copy share code', 'طبّق الكود': 'Apply code',
  'اختر الساحة الأساسية من أزرار الساحات فوق ثم عدّلها هنا': 'Pick the base arena above, then edit it here',
  'معبد العناصر الخمسة': 'Shrine of the Five Elements', 'المس تمثالاً لتعرف حكمته وإتقانك وتجاربه': 'Tap a statue for its lore, your mastery and trials',
  'منافسك اللدود': 'Your Rival', 'مباراة المنافس الأسبوعية': 'Weekly rival match', 'واجه المنافس مجدداً': 'Face your rival again',
  'مكافأة أسبوعية عند الفوز': 'Weekly reward on victory', 'المكافأة الأسبوعية أُخذت — العودة للثأر مفتوحة': 'Weekly reward claimed — rematch open',
  'لم يحفظ أسلوبك بعد — العب وسيتعلّم': 'Has not learned your style yet — play and he will',
};
const origText = new WeakMap<Text, string>();
function applyLang() {
  const en = settings.lang === 'en';
  document.documentElement.lang = en ? 'en' : 'ar';
  document.documentElement.dir = en ? 'ltr' : 'rtl';
  document.body.classList.toggle('lang-en', en);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const t = node as Text;
    if (!origText.has(t)) origText.set(t, t.data);
    const orig = origText.get(t) || '';
    const key = orig.trim();
    if (!key) continue;
    if (en && EN_DICT[key]) t.data = orig.replace(key, EN_DICT[key]);
    else if (!en && t.data !== orig) t.data = orig;
    else if (en && !EN_DICT[key] && t.data !== orig && /[\u0600-\u06FF]/.test(orig)) t.data = orig;
  }
  document.querySelectorAll('[placeholder]').forEach(el => {
    const inp = el as HTMLInputElement;
    const orig = inp.dataset.origPh || inp.placeholder;
    inp.dataset.origPh = orig;
    inp.placeholder = en && EN_DICT[orig] ? EN_DICT[orig] : orig;
  });
  const lb = document.getElementById('setLang');
  if (lb) lb.textContent = en ? 'English' : 'العربية';
}
function setLang(lang: 'ar' | 'en') { settings.lang = lang; saveSettings(); applyLang(); refreshMatchup(); return settings.lang; }

/* Round 18 save export/import: all el-* localStorage keys in one checksummed
   code (EL18-…) or JSON file. Import validates prefix/version/keys/size/
   checksum and asks before overwriting; reset needs a double confirm. */
const saveChecksum = (txt: string) => { let h = 0; for (let i = 0; i < txt.length; i++) h = (h * 31 + txt.charCodeAt(i)) >>> 0; return h.toString(36); };
function exportSaveCode(): string {
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('el-') && k !== 'el-profiles-v1') data[k] = localStorage.getItem(k) ?? '';
  }
  const body = JSON.stringify({ v: 18, at: new Date().toISOString(), data });
  return 'EL18-' + saveChecksum(body) + '-' + btoa(unescape(encodeURIComponent(body)));
}
function parseSaveCode(code: string): Record<string, string> | null {
  try {
    const m = code.trim().match(/^EL18-([a-z0-9]+)-([A-Za-z0-9+/=]+)$/);
    if (!m || m[2].length > 2_800_000) return null;
    const body = decodeURIComponent(escape(atob(m[2])));
    if (saveChecksum(body) !== m[1]) return null;
    const parsed = JSON.parse(body) as { v?: number; data?: unknown };
    if (parsed.v !== 18 || !parsed.data || typeof parsed.data !== 'object') return null;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed.data as Record<string, unknown>)) {
      if (!k.startsWith('el-') || typeof v !== 'string' || v.length > 900_000) return null;
      out[k] = v;
    }
    return Object.keys(out).length ? out : null;
  } catch { return null; }
}
function applySaveData(data: Record<string, string>) {
  const old: string[] = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('el-') && k !== 'el-profiles-v1') old.push(k); }
  old.forEach(k => localStorage.removeItem(k));
  for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
}
function wireSavePanel() {
  const box = document.getElementById('saveCode') as HTMLTextAreaElement | null;
  if (!box) return;
  $('saveExportBtn').addEventListener('click', async () => {
    const code = exportSaveCode(); box.value = code; box.select();
    try { await navigator.clipboard.writeText(code); toast('نُسخ كود الحفظ — احتفظ به في مكان آمن', 3600); }
    catch { toast('كود الحفظ جاهز في الخانة — انسخه يدوياً', 3600); }
  });
  $('saveFileBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ game: 'elemental-legends', code: exportSaveCode() }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'elemental-legends-save.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('نُزّل ملف الحفظ', 3000);
  });
  const doImport = (raw: string) => {
    let code = raw.trim();
    try { const j = JSON.parse(code) as { code?: string }; if (j.code) code = j.code; } catch { /* plain code */ }
    const data = parseSaveCode(code);
    if (!data) { toast('كود حفظ غير صالح — تأكد أنك نسخته كاملاً', 4200); return; }
    if (!confirm(`استيراد الحفظ سيستبدل تقدمك الحالي (${Object.keys(data).length} عناصر). متابعة؟`)) return;
    applySaveData(data);
    toast('تم استيراد الحفظ — إعادة تحميل…', 2400);
    setTimeout(() => location.reload(), 700);
  };
  $('saveImportBtn').addEventListener('click', () => doImport(box.value));
  const fileIn = document.getElementById('saveFileIn') as HTMLInputElement | null;
  $('saveFileImportBtn').addEventListener('click', () => fileIn?.click());
  fileIn?.addEventListener('change', () => {
    const f = fileIn.files?.[0]; if (!f) return;
    void f.text().then(doImport);
    fileIn.value = '';
  });
  $('saveResetBtn').addEventListener('click', () => {
    if (!confirm('حذف كل التقدم؟ المستوى والقصة والإتقان والإعدادات ستختفي.')) return;
    if (!confirm('تأكيد أخير: هذا الحذف لا يمكن التراجع عنه. احذف كل شيء؟')) return;
    applySaveData({});
    toast('حُذف التقدم — إعادة تحميل…', 2400);
    setTimeout(() => location.reload(), 700);
  });
}
const xpForLevel = (lvl: number) => 120 * (lvl - 1) * (lvl - 1);
function profileLevel(): number { return clamp(Math.floor(Math.sqrt(Math.max(0, profile.xp) / 120)) + 1, 1, 30); }
/* Round 15: spirit unlocks by finishing story chapter 1 or reaching level 5 */
function spiritUnlocked(): boolean { return !!profile.story.ch1Done || Object.keys(profile.endings).length > 0 || profileLevel() >= 5; }
function profileTitle(lvl: number): string {
  return lvl >= 20 ? 'أسطورة العناصر' : lvl >= 14 ? 'سيد العناصر الأربعة' : lvl >= 10 ? 'سيد تسخير'
    : lvl >= 7 ? 'مقاتل الساحات' : lvl >= 5 ? 'مسخّر نجم' : lvl >= 3 ? 'مسخّر صاعد' : 'مبتدئ العناصر';
}
function refreshProfileUI() {
  const lvl = profileLevel();
  const cur = xpForLevel(lvl), next = xpForLevel(lvl + 1);
  const pct = lvl >= 30 ? 100 : clamp((profile.xp - cur) / Math.max(1, next - cur) * 100, 2, 100);
  const title = `المستوى ${lvl} • ${profileTitle(lvl)} • ${profile.xp} XP • ${rankLabel()}`;
  for (const [lvlId, titleId, xpId] of [['heroLvl', 'heroPTitle', 'heroXp'], ['selLvl', 'selPTitle', 'selXp']] as const) {
    const a = document.getElementById(lvlId), b = document.getElementById(titleId), c = document.getElementById(xpId);
    if (a) a.textContent = String(lvl);
    if (b) b.textContent = title;
    if (c) c.style.width = pct + '%';
  }
}
/** Award XP; returns a level-up message or '' (caller shows it). */
function awardXP(amount: number): string {
  const before = profileLevel();
  profile.xp += Math.max(0, Math.round(amount));
  saveProfile(); refreshProfileUI();
  const after = profileLevel();
  if (after > before) {
    if (after === 5) return `مستوى جديد ${after}! فتحت: الهالة النجمية`;
    return `مستوى جديد ${after} — ${profileTitle(after)}!`;
  }
  return '';
}
let matchRecorded = false;
function recordMatchEnd(won: boolean): string {
  if (demoMode) return ''; // attract/demo matches never touch progression
  if (matchRecorded) return '';
  matchRecorded = true;
  profile.matches++;
  if (!won) profile.losses++;
  profile.bestCombo = Math.max(profile.bestCombo, matchStats.maxCombo);
  profile.fav[playerEl] = (profile.fav[playerEl] || 0) + 1;
  const base = mode === 'survival' ? survivalWave * 9 : won ? 60 : 25;
  const bonus = Math.min(30, matchStats.maxCombo * 2) + (mode === 'daily' && won ? 70 : 0) + styleXpBonus(); // +40 daily +30 seasonal + style grade
  const xpMsg = awardXP(base + bonus);
  const mMsg = awardMastery(playerEl, (won ? 45 : 20) + Math.min(20, matchStats.maxCombo * 2));
  if (won && mode !== 'versus') { missionEvent('winAny'); missionEvent('winEl', 1, playerEl); if (mode === 'daily') missionEvent('dailyWin'); }
  missionEvent('combo', matchStats.maxCombo, playerEl, true);
  const rankMsg = awardRank(won);
  winterMatchEnd(won); if (mode === 'online') recordRecentOpp(online.code, online.oppEl, won ? 'فزت' : 'خسرت');
  recordHistory(won);
  saveReplayHighlight(won);
  let weeklyMsg = '';
  if (mode === 'weekly' && won && profile.weeklyDone !== weeklyId()) {
    profile.weeklyDone = weeklyId(); saveProfile();
    weeklyMsg = [awardXP(150), awardMastery(playerEl, 60)].filter(Boolean).join(' • ');
    weeklyMsg = `أنجزت حدث الأسبوع! +150 XP${weeklyMsg ? ' • ' + weeklyMsg : ''}`;
    renderWeeklyPanel();
  }
  const rivalMsg = rivalLearn(won);
  return [xpMsg, mMsg, rankMsg, weeklyMsg, rivalMsg].filter(Boolean).join(' • ');
}

/* ================= Round 16: local ranked ladder «سلم التصنيف» =================
   Local-only divisions vs the AI (no fake online leaderboard — that still
   needs a backend decision). Points scale with difficulty, the master's
   personality strength and the custom-AI sliders. Crossing into a new
   division requires a promotion series (win 2 before losing 2). Monthly
   season: soft reset to 40% points + XP reward for the division reached. */
const RANK_DIVS: { name: string; at: number; col: string }[] = [
  { name: 'برونزي', at: 0, col: '#cd7f32' }, { name: 'فضي', at: 300, col: '#cfd8dc' },
  { name: 'ذهبي', at: 700, col: '#ffd54f' }, { name: 'بلاتيني', at: 1200, col: '#80deea' },
  { name: 'ماسي', at: 1800, col: '#b3e5fc' }, { name: 'سيد', at: 2600, col: '#b388ff' },
  { name: 'أسطوري', at: 3600, col: '#ff8a65' },
];
const rankSeasonId = () => new Date().toISOString().slice(0, 7);
function rankDivIndex(points = profile.rank.points): number {
  let i = 0; RANK_DIVS.forEach((d, k) => { if (points >= d.at) i = k; }); return i;
}
function rankLabel(): string {
  const r = profile.rank, d = RANK_DIVS[rankDivIndex()];
  return r.promoTarget > 0
    ? `تصنيف ${d.name} ${r.points} • ترقية ${r.promoWins}/2`
    : `تصنيف ${d.name} ${r.points}`;
}
function checkRankSeason(): string {
  const r = profile.rank, now = rankSeasonId();
  if (!r.season) { r.season = now; saveProfile(); return ''; }
  if (r.season === now) return '';
  const reached = rankDivIndex(Math.max(r.points, r.seasonBest));
  const reward = 60 + reached * 70;
  r.season = now; r.points = Math.floor(r.points * 0.4);
  r.promoTarget = 0; r.promoWins = 0; r.promoLosses = 0; r.seasonBest = r.points;
  saveProfile();
  awardXP(reward);
  return `موسم تصنيف جديد! وصلت إلى ${RANK_DIVS[reached].name} الموسم الماضي — مكافأة ${reward} XP، ونقاطك الآن ${r.points}`;
}
function awardRank(won: boolean): string {
  if (!['duel', 'daily', 'story', 'bossrush'].includes(mode)) return '';
  checkRankSeason();
  const r = profile.rank;
  const base = ({ easy: 12, normal: 22, hard: 36, master: 55 } as Record<Difficulty, number>)[difficulty];
  const pers = PERSONALITY[enemyEl];
  const persF = clamp(((pers.agg + pers.block + pers.skill) / 3), 0.75, 1.3);
  const sliderF = clamp((customAI.agg + customAI.def + customAI.skill + customAI.react) / 4, 0.7, 1.5);
  const stake = Math.round(base * persF * sliderF);
  const divBefore = rankDivIndex();
  let msg = '';
  if (r.promoTarget > 0) {
    if (won) r.promoWins++; else r.promoLosses++;
    if (r.promoWins >= 2) {
      r.points = r.promoTarget + 20; r.promoTarget = 0; r.promoWins = 0; r.promoLosses = 0;
      msg = `ترقية! صرت في قسم ${RANK_DIVS[rankDivIndex()].name} (${r.points} نقطة)`;
      awardXP(80);
    } else if (r.promoLosses >= 2) {
      r.points = Math.max(0, r.promoTarget - 90); r.promoTarget = 0; r.promoWins = 0; r.promoLosses = 0;
      msg = `فشلت سلسلة الترقية — نقاطك ${r.points}، حاول مجدداً`;
    } else msg = `سلسلة الترقية: ${r.promoWins} فوز / ${r.promoLosses} هزيمة — اربح مباراتين للصعود`;
  } else if (won) {
    r.points += stake;
    const next = RANK_DIVS[divBefore + 1];
    if (next && r.points >= next.at) {
      r.points = next.at - 1; r.promoTarget = next.at; r.promoWins = 0; r.promoLosses = 0;
      msg = `+${stake} نقطة تصنيف — وصلت باب قسم ${next.name}! سلسلة ترقية: اربح مباراتين قبل هزيمتين`;
    } else msg = `+${stake} نقطة تصنيف (${RANK_DIVS[rankDivIndex()].name} ${r.points})`;
  } else {
    const loss = Math.max(4, Math.round(stake * 0.55));
    const floor = RANK_DIVS[divBefore].at;
    r.points = Math.max(divBefore === 0 ? 0 : floor - 120, r.points - loss);
    msg = `-${loss} نقطة تصنيف (${RANK_DIVS[rankDivIndex()].name} ${r.points})`;
  }
  r.best = Math.max(r.best, r.points); r.seasonBest = Math.max(r.seasonBest, r.points);
  saveProfile(); renderRankPanel(); refreshProfileUI();
  return msg;
}
function renderRankPanel() {
  const el = document.getElementById('rankPanel'); if (!el) return;
  checkRankSeason();
  const r = profile.rank, di = rankDivIndex(), next = RANK_DIVS[di + 1];
  const pct = next ? clamp((r.points - RANK_DIVS[di].at) / (next.at - RANK_DIVS[di].at) * 100, 2, 100) : 100;
  el.innerHTML = `<div class="r14Head">سلم التصنيف المحلي — موسم ${r.season} <span style="color:${RANK_DIVS[di].col}">${RANK_DIVS[di].name} • ${r.points} نقطة</span></div>`
    + `<div class="rankBar"><div style="width:${pct}%;background:${RANK_DIVS[di].col}"></div></div>`
    + `<div class="rankDivs">${RANK_DIVS.map((d, i) => `<span class="${i === di ? 'on' : ''}" style="--rc:${d.col}">${d.name}<small>${d.at}</small></span>`).join('')}</div>`
    + `<div class="rankNote">${r.promoTarget > 0 ? `سلسلة ترقية إلى ${RANK_DIVS[di + 1]?.name ?? ''}: ${r.promoWins} فوز / ${r.promoLosses} هزيمة — اربح 2 قبل أن تخسر 2`
      : next ? `التالي: ${next.name} عند ${next.at} نقطة ثم سلسلة ترقية — النقاط تكبر مع الصعوبة وشخصية السيد ومنزلقات الذكاء`
      : 'أعلى قسم! حافظ على عرشك الأسطوري'} • أفضل نقاط: ${r.best} • الموسم يتصفّر شهرياً بمكافأة</div>`;
}

/* ================= Round 16: move loadout variants A/B =================
   Per element: special variant + sub-bending variant. A = classic balanced.
   B = faster/cheaper but weaker (special: 24 energy, quicker cast, longer
   cooldown, 0.78x damage; sub: 38 energy, 0.8x damage, shorter cooldown).
   B unlocks by mastery (special lvl 3, sub lvl 5). AI uses B on hard+. */
type Loadout = { spec: 'A' | 'B'; sub: 'A' | 'B' };
const LOADOUT_INFO: Record<ElementId, { specB: string; subB: string }> = {
  water: { specB: 'أشواك خفيفة سريعة', subB: 'جليد خاطف' },
  earth: { specB: 'درع خفيف مرن', subB: 'شفرات رشيقة' },
  fire: { specB: 'نيزك صغير سريع', subB: 'برق متسلسل خفيف' },
  air: { specB: 'دوّامة رشيقة', subB: 'فراغ خفيف' },
  spirit: { specB: 'سلاسل رقيقة سريعة', subB: 'إسقاط خاطف' },
};
const loadouts: Record<ElementId, Loadout> = (() => {
  const base = Object.fromEntries(ALL_ELS.map(e => [e, { spec: 'A', sub: 'A' }])) as Record<ElementId, Loadout>;
  try {
    const raw = JSON.parse(localStorage.getItem('el-loadout-v1') || '{}');
    for (const e of ALL_ELS) if (raw[e]) base[e] = { spec: raw[e].spec === 'B' ? 'B' : 'A', sub: raw[e].sub === 'B' ? 'B' : 'A' };
  } catch { /* ignore */ }
  return base;
})();
function saveLoadouts() { try { localStorage.setItem('el-loadout-v1', JSON.stringify(loadouts)); } catch { /* ignore */ } }
const loadoutUnlocked = (el: ElementId, kind: 'spec' | 'sub') =>
  masteryLevelOf(profile.mastery[el] || 0) >= (kind === 'spec' ? 3 : 5);
function validLoadout(el: ElementId, raw: unknown): Loadout {
  const r = (raw && typeof raw === 'object') ? raw as Record<string, unknown> : {};
  return { spec: r.spec === 'B' ? 'B' : 'A', sub: r.sub === 'B' ? 'B' : 'A' };
}
function renderLoadoutPanel() {
  const el = document.getElementById('loadoutPanel'); if (!el) return;
  const lo = loadouts[playerEl], info = LOADOUT_INFO[playerEl];
  const btn = (kind: 'spec' | 'sub', v: 'A' | 'B', label: string) => {
    const locked = v === 'B' && !loadoutUnlocked(playerEl, kind);
    return `<button data-load="${kind}:${v}" class="${lo[kind] === v ? 'on' : ''}" ${locked ? 'disabled' : ''}>${label}${locked ? ` (إتقان ${kind === 'spec' ? 3 : 5})` : ''}</button>`;
  };
  el.innerHTML = `<div class="r14Head">تجهيز الحركات — ${ELEMENTS[playerEl].title} (إتقان ${masteryLevelOf(profile.mastery[playerEl] || 0)})</div>`
    + `<div class="r14Row"><span class="lab">الخاص</span><div class="pillgroup">${btn('spec', 'A', 'A كلاسيكي')}${btn('spec', 'B', 'B ' + info.specB)}</div></div>`
    + `<div class="r14Row"><span class="lab">الفرعي</span><div class="pillgroup">${btn('sub', 'A', 'A ' + SUB[playerEl].name)}${btn('sub', 'B', 'B ' + info.subB)}</div></div>`
    + `<div class="rankNote">B أسرع وأرخص طاقة لكن أضعف ضرراً — توازن لا تفوّق</div>`;
  el.querySelectorAll('[data-load]').forEach(b => b.addEventListener('click', () => {
    const [kind, v] = ((b as HTMLElement).dataset.load || '').split(':') as ['spec' | 'sub', 'A' | 'B'];
    loadouts[playerEl][kind] = v; saveLoadouts(); renderLoadoutPanel(); refreshMatchup();
    audio.ensure(); audio.play('uiClick');
    if (mode === 'online') onlineLobbyUpdate();
  }));
}

/* ================= Round 16: arena editor lite =================
   Base arena + toggles (pillars / pool / weather / time-of-day / crates),
   3 saved presets + shareable code. Applies in versus + training. */
interface ArenaCustom { enabled: boolean; base: MapId; pillars: boolean; pool: boolean; crates: boolean; weather: 'auto' | 'calm' | 'storm'; tod: 'auto' | 'day' | 'sunset' | 'night'; hazard: 'auto' | 'off' | 'lava' | 'ember' | 'gust' | 'storm'; hazardAmt: number }
const arenaCustom: ArenaCustom = { enabled: false, base: 'balance', pillars: true, pool: true, crates: true, weather: 'auto', tod: 'auto', hazard: 'auto', hazardAmt: 1 };
const arenaPresets: (ArenaCustom | null)[] = (() => {
  try { const raw = JSON.parse(localStorage.getItem('el-arena-presets-v1') || '[]'); return [0, 1, 2].map(i => raw[i] ? { ...arenaCustom, ...raw[i] } : null); }
  catch { return [null, null, null]; }
})();
function saveArenaPresets() { try { localStorage.setItem('el-arena-presets-v1', JSON.stringify(arenaPresets)); } catch { /* ignore */ } }
const arenaCustomActive = () => arenaCustom.enabled && (mode === 'versus' || mode === 'training' || mode === 'duel');
function arenaPresetCode(c: ArenaCustom): string {
  return 'EL16-' + btoa(JSON.stringify(c)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function parseArenaCode(code: string): ArenaCustom | null {
  try {
    const raw = code.trim().replace(/^EL16-/, '').replace(/-/g, '+').replace(/_/g, '/');
    const o = JSON.parse(atob(raw));
    if (!ALL_MAPS.includes(o.base)) return null;
    return { enabled: true, base: o.base, pillars: o.pillars !== false, pool: o.pool !== false, crates: o.crates !== false,
      weather: ['auto', 'calm', 'storm'].includes(o.weather) ? o.weather : 'auto',
      tod: ['auto', 'day', 'sunset', 'night'].includes(o.tod) ? o.tod : 'auto',
      hazard: ['auto', 'off', 'lava', 'ember', 'gust', 'storm'].includes(o.hazard) ? o.hazard : 'auto',
      hazardAmt: typeof o.hazardAmt === 'number' && isFinite(o.hazardAmt) ? clamp(o.hazardAmt, 0.3, 2) : 1 };
  } catch { return null; }
}
function applyArenaCustom() {
  if (!arenaCustomActive()) return;
  if (!arenaCustom.pillars) pillars.forEach(pl => { pl.alive = false; pl.group.visible = false; });
  if (!arenaCustom.crates) crates.forEach(c => { c.alive = false; c.mesh.visible = false; });
  poolMesh.visible = arenaCustom.pool;
  if (arenaCustom.weather !== 'auto') {
    weather.level = weather.target = arenaCustom.weather === 'storm' ? 0.95 : 0.12;
    weather.timer = 9999;
  }
  if (arenaCustom.tod !== 'auto') {
    const tod = { day: { sun: 0xfff2d8, sunI: 2.9, hemi: 1.15, exp: 1.18, sky: [0x2a5aa8, 0x7ab8e8, 0xfdeec9] },
      sunset: { sun: 0xff9e57, sunI: 2.4, hemi: 0.9, exp: 1.12, sky: [0x2b3a7a, 0xb85c7a, 0xff9e57] },
      night: { sun: 0xbdd2ff, sunI: 1.4, hemi: 0.62, exp: 1.0, sky: [0x04061a, 0x14204d, 0x2c3e6e] } }[arenaCustom.tod];
    sun.color.set(tod.sun); sun.intensity = tod.sunI; hemi.intensity = tod.hemi;
    renderer.toneMappingExposure = tod.exp;
    (skyMat.uniforms.top.value as THREE.Color).set(tod.sky[0]);
    (skyMat.uniforms.mid.value as THREE.Color).set(tod.sky[1]);
    (skyMat.uniforms.bot.value as THREE.Color).set(tod.sky[2]);
  }
}
function renderArenaEditor() {
  const el = document.getElementById('arenaEditorPanel'); if (!el) return;
  const c = arenaCustom;
  const tog = (key: string, v: string, label: string, on: boolean) =>
    `<button data-ed="${key}:${v}" class="${on ? 'on' : ''}">${label}</button>`;
  el.innerHTML = `<div class="r14Head">محرّر الساحة الخفيف (مبارزة + لاعبان + تدريب) — الأساس: ${MAP_INFO[c.base].ar}</div>`
    + `<div class="r14Row"><span class="lab">التفعيل</span><div class="pillgroup">${tog('enabled', '1', 'مفعّل', c.enabled)}${tog('enabled', '0', 'معطّل', !c.enabled)}</div>`
    + `<span class="lab" style="min-width:auto">الأعمدة</span><div class="pillgroup">${tog('pillars', '1', 'نعم', c.pillars)}${tog('pillars', '0', 'لا', !c.pillars)}</div>`
    + `<span class="lab" style="min-width:auto">البركة</span><div class="pillgroup">${tog('pool', '1', 'نعم', c.pool)}${tog('pool', '0', 'لا', !c.pool)}</div>`
    + `<span class="lab" style="min-width:auto">الصناديق</span><div class="pillgroup">${tog('crates', '1', 'نعم', c.crates)}${tog('crates', '0', 'لا', !c.crates)}</div></div>`
    + `<div class="r14Row"><span class="lab">الطقس</span><div class="pillgroup">${tog('weather', 'auto', 'تلقائي', c.weather === 'auto')}${tog('weather', 'calm', 'هادئ', c.weather === 'calm')}${tog('weather', 'storm', 'عاصفة', c.weather === 'storm')}</div>`
    + `<span class="lab" style="min-width:auto">الوقت</span><div class="pillgroup">${tog('tod', 'auto', 'تلقائي', c.tod === 'auto')}${tog('tod', 'day', 'نهار', c.tod === 'day')}${tog('tod', 'sunset', 'غروب', c.tod === 'sunset')}${tog('tod', 'night', 'ليل', c.tod === 'night')}</div></div>`
    + `<div class="r14Row"><span class="lab">المخاطر</span><div class="pillgroup">${tog('hazard', 'auto', 'تلقائية', c.hazard === 'auto')}${tog('hazard', 'off', 'بلا مخاطر', c.hazard === 'off')}${tog('hazard', 'lava', 'حمم', c.hazard === 'lava')}${tog('hazard', 'ember', 'جمر', c.hazard === 'ember')}${tog('hazard', 'gust', 'هبّات', c.hazard === 'gust')}${tog('hazard', 'storm', 'عاصفة', c.hazard === 'storm')}</div></div>`
    + `<div class="r14Row"><span class="lab">شدة المخاطر</span><input type="range" id="hazardAmtRange" min="30" max="200" step="10" value="${Math.round((c.hazardAmt || 1) * 100)}"><span class="val" id="hazardAmtVal">${Math.round((c.hazardAmt || 1) * 100)}%</span></div>`
    + `<div class="r14Row"><span class="lab">حفظات</span>${[0, 1, 2].map(i =>
      `<button class="onBtn" data-preset-save="${i}">احفظ ${i + 1}</button><button class="onBtn" data-preset-load="${i}" ${arenaPresets[i] ? '' : 'disabled'}>حمّل ${i + 1}</button>`).join('')}</div>`
    + `<div class="r14Row"><button class="onBtn" id="arenaCodeCopy">انسخ كود المشاركة</button>`
    + `<input id="arenaCodeIn" placeholder="الصق كود ساحة EL16-…" style="flex:1;min-width:140px"><button class="onBtn" id="arenaCodeApply">طبّق الكود</button></div>`
    + `<div class="rankNote">اختر الساحة الأساسية من أزرار الساحات فوق ثم عدّلها هنا</div>`;
  el.querySelectorAll('[data-ed]').forEach(b => b.addEventListener('click', () => {
    const [k, v] = ((b as HTMLElement).dataset.ed || '').split(':');
    if (k === 'weather') arenaCustom.weather = v as ArenaCustom['weather'];
    else if (k === 'tod') arenaCustom.tod = v as ArenaCustom['tod'];
    else if (k === 'hazard') arenaCustom.hazard = v as ArenaCustom['hazard'];
    else (arenaCustom as unknown as Record<string, boolean>)[k] = v === '1';
    if (selectedMap !== 'random') arenaCustom.base = selectedMap;
    renderArenaEditor(); refreshMatchup(); audio.ensure(); audio.play('uiClick');
  }));
  el.querySelectorAll('[data-preset-save]').forEach(b => b.addEventListener('click', () => {
    const i = parseInt((b as HTMLElement).dataset.presetSave || '0', 10);
    if (selectedMap !== 'random') arenaCustom.base = selectedMap;
    arenaPresets[i] = { ...arenaCustom, enabled: true }; saveArenaPresets(); renderArenaEditor();
    toast(`حُفظت ساحتك في الحفظة ${i + 1}`, 2200);
  }));
  el.querySelectorAll('[data-preset-load]').forEach(b => b.addEventListener('click', () => {
    const i = parseInt((b as HTMLElement).dataset.presetLoad || '0', 10);
    const p = arenaPresets[i]; if (!p) return;
    Object.assign(arenaCustom, p); selectedMap = p.base; setMap(p.base);
    document.querySelectorAll('#arenaGroup button').forEach(x => x.classList.toggle('on', (x as HTMLElement).dataset.v === p.base));
    renderArenaEditor(); refreshMatchup(); toast(`حُمّلت الحفظة ${i + 1}: ${MAP_INFO[p.base].ar} معدّلة`, 2400);
  }));
  document.getElementById('hazardAmtRange')?.addEventListener('input', e => {
    arenaCustom.hazardAmt = parseInt((e.target as HTMLInputElement).value, 10) / 100;
    const v = document.getElementById('hazardAmtVal'); if (v) v.textContent = Math.round(arenaCustom.hazardAmt * 100) + '%';
  });
  $('arenaCodeCopy')?.addEventListener('click', () => {
    if (selectedMap !== 'random') arenaCustom.base = selectedMap;
    const code = arenaPresetCode({ ...arenaCustom, enabled: true });
    void navigator.clipboard?.writeText(code).catch(() => undefined);
    toast('نُسخ كود الساحة — شاركه مع صحابك', 2400);
  });
  $('arenaCodeApply')?.addEventListener('click', () => {
    const parsed = parseArenaCode(($('arenaCodeIn') as HTMLInputElement).value);
    if (!parsed) { toast('الكود غير صالح — تأكد أنه يبدأ بـ EL16-', 2600); return; }
    Object.assign(arenaCustom, parsed); selectedMap = parsed.base; setMap(parsed.base);
    document.querySelectorAll('#arenaGroup button').forEach(x => x.classList.toggle('on', (x as HTMLElement).dataset.v === parsed.base));
    renderArenaEditor(); refreshMatchup(); toast(`طُبّقت ساحة مشتركة: ${MAP_INFO[parsed.base].ar}`, 2400);
  });
}

/* ================= Round 16: spectator demo (attract) mode ================= */
let demoMode = false;
const demoAIState = [{ think: 0, strafe: 1 }, { think: 0, strafe: -1 }];
function demoAI(f: Fighter, foe: Fighter, dt: number, st: { think: number; strafe: number }) {
  if (f.dead || f.stun > 0 || f.frozenTime > 0) return;
  const toF = foe.pos().clone().sub(f.pos()); toF.y = 0;
  const dist = toF.length(); toF.normalize();
  const pers = PERSONALITY[f.def.id];
  st.think -= dt;
  if (st.think <= 0) {
    st.think = rand(0.32, 0.6);
    st.strafe = Math.random() < 0.5 ? -1 : 1;
    const r = Math.random();
    if (f.energy >= 100 && dist < 13 && r < 0.6) castUltimate(f, foe, Math.random() < 0.3);
    else if (f.cooldowns.sub <= 0 && f.energy >= 45 && dist > 3 && dist < 14 && r < 0.3) castSubBending(f, foe);
    else if (f.cooldowns.special <= 0 && f.energy >= 30 && dist > 3 && dist < 15 && r < 0.55) castSpecial(f, foe);
    else if (f.cooldowns.heavy <= 0 && f.energy >= 18 && dist > 3 && dist < 14 && r < 0.7) castHeavy(f, foe);
    else if (f.cooldowns.light <= 0 && dist < 15) castLight(f, foe);
    if (Math.random() < 0.14 * pers.dash && f.stamina > 30) doDash(f, toF);
    if (Math.random() < 0.09 * pers.jump) doJump(f);
    f.blocking = Math.random() < 0.22 * pers.block && f.stamina > 10;
    if (f.blocking) f.blockStart = performance.now() / 1000;
  }
  const move = new THREE.Vector3();
  if (!f.blocking) {
    if (dist > pers.pref + 1) move.add(toF);
    else if (dist < pers.pref - 2.6) move.add(toF.clone().multiplyScalar(-0.8));
    move.add(new THREE.Vector3(-toF.z * st.strafe, 0, toF.x * st.strafe).multiplyScalar(pers.strafe * 0.8));
    const fc = f.pos().clone().setY(0);
    if (fc.length() > ARENA_R - 3) move.add(fc.normalize().multiplyScalar(-1.1));
    move.normalize();
  }
  moveFighter(f, move, dt, 1.02);
  f.facing = Math.atan2(toF.x, toF.z);
}
function startDemo() {
  if (demoMode) return;
  demoMode = true;
  mode = 'duel'; difficulty = 'hard'; userDifficulty = userDifficulty; // demo AI level only
  opponentChoice = ELEMENTS[playerEl].beats;
  heroMode = false; heroToken++;
  $('hero').classList.add('hidden');
  $('select').classList.add('hidden');
  if (heroFighter) heroFighter.group.visible = false;
  audio.ensure();
  void startMatch();
}
function exitDemo() {
  if (!demoMode) return;
  demoMode = false;
  $('demoBar').classList.add('hidden');
  backToSelect();
}

/* ================= Daily missions + weekly challenge (Round 12) ================= */
type MissionKind = 'winAny' | 'winEl' | 'subBend' | 'parry' | 'combo' | 'reaction' | 'dailyWin' | 'survivalWave' | 'storyStage';
interface MissionDef { id: string; kind: MissionKind; el?: ElementId; target: number; text: string; xp: number; mastery: number }
const missionStore = Object.assign(
  { date: '', progress: {} as Record<string, number>, claimed: {} as Record<string, boolean>,
    streak: 0, lastDoneDate: '', week: '', weekProgress: 0, weekClaimed: false },
  (() => { try { return JSON.parse(localStorage.getItem('el-missions-v1') || '{}'); } catch { return {}; } })(),
);
function saveMissions() { try { localStorage.setItem('el-missions-v1', JSON.stringify(missionStore)); } catch { /* private mode */ } }
function dateKey(d = new Date()): string { return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
function weekKey(d = new Date()): string {
  const onejan = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil((((d.getTime() - onejan.getTime()) / 86400000) + onejan.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${week}`;
}
function seededRand(seed: number) { let h = seed >>> 0; return () => { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296; }; }
function dailyMissions(): MissionDef[] {
  const els: ElementId[] = ['water', 'earth', 'fire', 'air'];
  const rnd = seededRand(dailySeed() ^ 0x9e3779b9);
  const el = els[Math.floor(rnd() * 4)];
  const pool: MissionDef[] = [
    { id: 'winEl', kind: 'winEl', el, target: 1, text: `اربح مباراة بعنصر ${ELEMENTS[el].ar} ${EL_SHAPE[el]}`, xp: 45, mastery: 30 },
    { id: 'winAny2', kind: 'winAny', target: 2, text: 'اربح مباراتين اليوم', xp: 50, mastery: 15 },
    { id: 'sub2', kind: 'subBend', target: 2, text: 'نفّذ التسخير الفرعي مرتين (خفيف، خفيف، خاص)', xp: 40, mastery: 25 },
    { id: 'parry3', kind: 'parry', target: 3, text: 'نفّذ 3 صدّات مثالية', xp: 45, mastery: 20 },
    { id: 'combo8', kind: 'combo', target: 8, text: 'حقق كومبو من 8 ضربات', xp: 40, mastery: 20 },
    { id: 'react3', kind: 'reaction', target: 3, text: 'فعّل 3 تفاعلات عنصرية (ماء+برق، تحطيم جليد…)', xp: 45, mastery: 25 },
    { id: 'dailyWin', kind: 'dailyWin', target: 1, text: 'أنجز تحدي اليوم', xp: 55, mastery: 20 },
    { id: 'surv5', kind: 'survivalWave', target: 5, text: 'اصمد حتى الموجة 5 في البقاء', xp: 50, mastery: 20 },
    { id: 'story1', kind: 'storyStage', target: 1, text: 'اجتز مرحلة في القصة', xp: 45, mastery: 25 },
  ];
  const picked: MissionDef[] = [];
  const used = new Set<string>();
  while (picked.length < 3) {
    const m = pool[Math.floor(rnd() * pool.length)];
    if (used.has(m.id)) continue;
    used.add(m.id); picked.push(m);
  }
  return picked;
}
function weeklyMission(): MissionDef {
  const wk = weekKey();
  let h = 0; for (const ch of wk) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pool: MissionDef[] = [
    { id: 'wWin', kind: 'winAny', target: 8, text: 'التحدي الأسبوعي: اربح 8 مباريات', xp: 220, mastery: 90 },
    { id: 'wSub', kind: 'subBend', target: 10, text: 'التحدي الأسبوعي: نفّذ التسخير الفرعي 10 مرات', xp: 220, mastery: 110 },
    { id: 'wParry', kind: 'parry', target: 12, text: 'التحدي الأسبوعي: 12 صدّة مثالية', xp: 240, mastery: 90 },
    { id: 'wReact', kind: 'reaction', target: 12, text: 'التحدي الأسبوعي: فعّل 12 تفاعلاً عنصرياً', xp: 240, mastery: 110 },
  ];
  return pool[h % pool.length];
}
function rollMissionsIfNeeded() {
  const today = dateKey(), wk = weekKey();
  let changed = false;
  if (missionStore.date !== today) { missionStore.date = today; missionStore.progress = {}; missionStore.claimed = {}; changed = true; }
  if (missionStore.week !== wk) { missionStore.week = wk; missionStore.weekProgress = 0; missionStore.weekClaimed = false; changed = true; }
  if (changed) saveMissions();
}
function missionEvent(kind: MissionKind, amount = 1, el?: ElementId, isMax = false) {
  if (kind === 'subBend') winterProgress('sub', amount);
  rollMissionsIfNeeded();
  let dirty = false;
  for (const m of dailyMissions()) {
    if (m.kind !== kind || missionStore.claimed[m.id]) continue;
    if (m.kind === 'winEl' && m.el !== el) continue;
    const cur = missionStore.progress[m.id] || 0;
    const next = isMax ? Math.max(cur, amount) : cur + amount;
    if (next === cur) continue;
    missionStore.progress[m.id] = next; dirty = true;
    if (next >= m.target) {
      missionStore.claimed[m.id] = true;
      const xpMsg = awardXP(m.xp);
      const mMsg = awardMastery(el || playerEl, m.mastery);
      toast(`مهمة منجزة: ${m.text} (+${m.xp} XP)${xpMsg ? ' • ' + xpMsg : ''}${mMsg ? ' • ' + mMsg : ''}`, 4200);
      audio.sting(true);
      const allDone = dailyMissions().every(x => missionStore.claimed[x.id]);
      if (allDone && missionStore.lastDoneDate !== dateKey()) {
        const yesterday = dateKey(new Date(Date.now() - 86400000));
        missionStore.streak = missionStore.lastDoneDate === yesterday ? missionStore.streak + 1 : 1;
        missionStore.lastDoneDate = dateKey();
        setTimeout(() => toast(`أنجزت مهام اليوم كلها! سلسلة ${missionStore.streak} أيام`, 4200), 600);
      }
    }
  }
  const w = weeklyMission();
  if (w.kind === kind && !missionStore.weekClaimed) {
    const next = isMax ? Math.max(missionStore.weekProgress, amount) : missionStore.weekProgress + amount;
    if (next !== missionStore.weekProgress) {
      missionStore.weekProgress = next; dirty = true;
      if (next >= w.target) {
        missionStore.weekClaimed = true;
        awardXP(w.xp); awardMastery(el || playerEl, w.mastery);
        toast(`التحدي الأسبوعي منجز! (+${w.xp} XP)`, 4600);
      }
    }
  }
  if (dirty) { saveMissions(); renderMissions(); }
}
function renderMissions() {
  rollMissionsIfNeeded();
  const list = document.getElementById('missionsList');
  const streakEl = document.getElementById('missionStreak');
  const heroEl = document.getElementById('heroMissions');
  const daily = dailyMissions(), w = weeklyMission();
  const doneCount = daily.filter(m => missionStore.claimed[m.id]).length;
  if (streakEl) streakEl.textContent = `سلسلة المهام: ${missionStore.streak} أيام • اليوم ${doneCount}/3`;
  if (heroEl) heroEl.textContent = `مهام اليوم: ${doneCount}/3 منجزة • سلسلة ${missionStore.streak} أيام`;
  if (!list) return;
  const row = (m: MissionDef, prog: number, claimed: boolean) => `
    <div class="mission ${claimed ? 'done' : ''}">
      <span class="mTxt">${claimed ? '✓ ' : ''}${m.text}</span>
      <span class="mBar"><i style="width:${clamp(prog / m.target * 100, 0, 100)}%"></i></span>
      <span class="mRew">${Math.min(prog, m.target)}/${m.target} • +${m.xp} XP</span>
    </div>`;
  list.innerHTML = daily.map(m => row(m, missionStore.progress[m.id] || 0, !!missionStore.claimed[m.id])).join('')
    + row(w, missionStore.weekProgress, missionStore.weekClaimed);
}
/* ================= Replay/end share card (Round 14) =================
   PNG card from the match stats: fighters, result, best combo, arena.
   Web Share with the file when available, plain download otherwise. */
function drawShareCard(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 630;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 1200, 630);
  grad.addColorStop(0, '#0b1026'); grad.addColorStop(0.55, '#17224d'); grad.addColorStop(1, '#0b1026');
  g.fillStyle = grad; g.fillRect(0, 0, 1200, 630);
  const side = (x: number, el: ElementId) => {
    const rg = g.createRadialGradient(x, 300, 40, x, 300, 330);
    rg.addColorStop(0, ELEMENTS[el].colorCss + 'cc'); rg.addColorStop(1, ELEMENTS[el].colorCss + '00');
    g.fillStyle = rg; g.fillRect(x - 340, 0, 680, 630);
  };
  side(300, playerEl); side(900, enemyEl);
  g.strokeStyle = 'rgba(255,213,79,.8)'; g.lineWidth = 4; g.strokeRect(18, 18, 1164, 594);
  g.textAlign = 'center';
  g.fillStyle = '#ffd54f'; g.font = '900 54px Cairo, sans-serif';
  g.fillText('أسطورة العناصر', 600, 92);
  g.fillStyle = 'rgba(255,255,255,.75)'; g.font = '700 24px Cairo, sans-serif';
  g.fillText('ELEMENTAL LEGENDS', 600, 128);
  const fighter = (x: number, el: ElementId, wins: number, name: string) => {
    g.beginPath(); g.arc(x, 285, 92, 0, Math.PI * 2);
    g.fillStyle = 'rgba(8,11,26,.72)'; g.fill();
    g.lineWidth = 6; g.strokeStyle = ELEMENTS[el].colorCss; g.stroke();
    g.fillStyle = ELEMENTS[el].colorCss; g.font = '900 74px Cairo, sans-serif';
    g.fillText(EL_SHAPE[el], x, 312);
    g.fillStyle = '#fff'; g.font = '900 40px Cairo, sans-serif';
    g.fillText(name, x, 442);
    g.fillStyle = ELEMENTS[el].colorCss; g.font = '800 30px Cairo, sans-serif';
    g.fillText(ELEMENTS[el].title, x, 486);
    g.fillStyle = '#ffd54f'; g.font = '900 64px Cairo, sans-serif';
    g.fillText(String(wins), x, 562);
  };
  fighter(300, playerEl, winsP, ($('nameP').textContent || '').split('•')[0].replace(/[●▲◆■]/g, '').trim() || ELEMENTS[playerEl].ar);
  fighter(900, enemyEl, winsE, ($('nameE').textContent || '').split('•')[0].replace(/[●▲◆■]/g, '').trim() || ELEMENTS[enemyEl].ar);
  g.fillStyle = '#fff'; g.font = '900 76px Cairo, sans-serif';
  g.fillText('VS', 600, 330);
  g.fillStyle = 'rgba(255,255,255,.92)'; g.font = '800 31px Cairo, sans-serif';
  const acc = matchStats.shots ? Math.round((matchStats.hits / matchStats.shots) * 100) : 0;
  g.fillText(`أفضل كومبو ×${matchStats.maxCombo} • ضرر ${Math.round(matchStats.dealt)} • دقة ${acc}٪`, 600, 452);
  g.fillStyle = 'rgba(255,255,255,.72)'; g.font = '700 27px Cairo, sans-serif';
  g.fillText(`${MAP_INFO[currentMap].ar} • ${new Date().toLocaleDateString('ar-MA')}`, 600, 500);
  g.fillStyle = '#ffd54f'; g.font = '800 26px Cairo, sans-serif';
  g.fillText('elemental-legends.vercel.app', 600, 586);
  return c;
}
async function shareResultCard() {
  audio.ensure(); audio.play('uiConfirm');
  const canvas = drawShareCard();
  const img = $('shareCardImg') as HTMLImageElement;
  img.src = canvas.toDataURL('image/png');
  img.classList.remove('hidden');
  const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/png'));
  if (!blob) { toast('تعذر إنشاء البطاقة', 2600); return; }
  const file = new File([blob], 'elemental-legends-result.png', { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare && nav.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'أسطورة العناصر', text: 'نتيجة مباراتي في أسطورة العناصر!' }); return; }
    catch { /* user cancelled — fall through to download */ }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'elemental-legends-result.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('نُزّلت بطاقة النتيجة — شاركها مع صحابك', 3200);
}

/* ================= Round 19: match history + analytics =================
   Last 50 results persisted locally; analytics computed on demand for the
   stats screen (win rate per element/arena/mode, nemesis, combo trend). */
interface HistEntry { at: string; mode: string; el: ElementId; foe: ElementId; map: string; won: boolean; combo: number; dealt: number }
const matchHistory: HistEntry[] = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem('el-history-v1') || '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.filter((e): e is HistEntry => !!e && typeof e === 'object'
      && ALL_ELS.includes((e as HistEntry).el) && ALL_ELS.includes((e as HistEntry).foe)
      && typeof (e as HistEntry).won === 'boolean').slice(-50);
  } catch { return []; }
})();
function recordHistory(won: boolean) {
  if (demoMode) return;
  matchHistory.push({ at: new Date().toISOString().slice(0, 10), mode, el: playerEl, foe: enemyEl, map: currentMap, won, combo: matchStats.maxCombo, dealt: Math.round(matchStats.dealt) });
  while (matchHistory.length > 50) matchHistory.shift();
  try { localStorage.setItem('el-history-v1', JSON.stringify(matchHistory)); } catch { /* private mode */ }
}
function analytics() {
  const by = (key: (e: HistEntry) => string) => {
    const m = new Map<string, { n: number; w: number }>();
    for (const e of matchHistory) { const k = key(e); const v = m.get(k) ?? { n: 0, w: 0 }; v.n++; if (e.won) v.w++; m.set(k, v); }
    return [...m.entries()].map(([k, v]) => ({ k, n: v.n, w: v.w, rate: v.n ? Math.round(v.w / v.n * 100) : 0 })).sort((a, b) => b.n - a.n);
  };
  const lossesByFoe = by(e => e.foe).map(r => ({ ...r, losses: r.n - r.w })).filter(r => r.losses >= 2).sort((a, b) => b.losses - a.losses);
  return {
    total: matchHistory.length,
    wins: matchHistory.filter(e => e.won).length,
    rate: matchHistory.length ? Math.round(matchHistory.filter(e => e.won).length / matchHistory.length * 100) : 0,
    perEl: by(e => e.el), perMap: by(e => e.map), perMode: by(e => e.mode),
    nemesis: lossesByFoe[0] ?? null,
    comboTrend: matchHistory.slice(-10).map(e => e.combo),
    recent: [...matchHistory].slice(-8).reverse(),
  };
}
function renderAnalytics() {
  const box = document.getElementById('analyticsBox'); if (!box) return;
  const a = analytics();
  if (!a.total) { box.innerHTML = '<div class="r14Head">تحليلات آخر المباريات</div><p style="opacity:.8">العب مباراة وستظهر هنا نسبة فوزك بكل عنصر وساحة ونمط، وخصمك اللدود، واتجاه كومبوهاتك.</p>'; return; }
  const elName = (k: string) => ELEMENTS[k as ElementId]?.ar ?? k;
  const mapName = (k: string) => MAP_INFO[k as MapId]?.ar ?? k;
  const modeName = (k: string) => MODE_AR[k] ?? k;
  const rows = (list: { k: string; n: number; w: number; rate: number }[], name: (k: string) => string) =>
    list.map(r => `<div class="anaRow"><span>${name(r.k)}</span><span class="anaBar"><i style="width:${r.rate}%"></i></span><b>${r.rate}%</b><span class="anaN">${r.w}/${r.n}</span></div>`).join('');
  box.innerHTML = `<div class="r14Head">تحليلات آخر ${a.total} مباراة — نسبة الفوز ${a.rate}% (${a.wins} نصر)</div>`
    + (a.nemesis ? `<p class="anaNemesis">خصمك اللدود: ${ELEMENTS[a.nemesis.k as ElementId].title} — هزمك ${a.nemesis.losses} مرات من ${a.nemesis.n}. ادرس حركاته في التدريب!</p>` : '')
    + `<div class="anaCols"><div><h4>بكل عنصر</h4>${rows(a.perEl, elName)}</div><div><h4>بكل ساحة</h4>${rows(a.perMap.slice(0, 6), mapName)}</div><div><h4>بكل نمط</h4>${rows(a.perMode.slice(0, 6), modeName)}</div></div>`
    + `<h4 style="margin:10px 0 4px">اتجاه أطول كومبو (آخر ${a.comboTrend.length})</h4><canvas id="anaCombo" width="520" height="110" style="width:100%;height:110px"></canvas>`
    + `<h4 style="margin:10px 0 4px">آخر النتائج</h4>`
    + a.recent.map(e => `<div class="anaHist"><span>${e.won ? '✓ نصر' : '✗ هزيمة'}</span><span>${ELEMENTS[e.el].title} ضد ${ELEMENTS[e.foe].title}</span><span>${modeName(e.mode)} • ${mapName(e.map)}</span><span>كومبو ${e.combo}</span><span>${e.at}</span></div>`).join('');
  const cv = document.getElementById('anaCombo') as HTMLCanvasElement | null;
  const ctx = cv?.getContext('2d');
  if (cv && ctx && a.comboTrend.length) {
    const W = cv.width, H = cv.height, max = Math.max(6, ...a.comboTrend);
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) { const y = H - 14 - (H - 30) * i / 3; ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(W - 8, y); ctx.stroke(); }
    const px = (i: number) => a.comboTrend.length === 1 ? W / 2 : 16 + (W - 32) * i / (a.comboTrend.length - 1);
    const py = (v: number) => H - 14 - (H - 34) * v / max;
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.beginPath();
    a.comboTrend.forEach((v, i) => { if (i === 0) ctx.moveTo(px(i), py(v)); else ctx.lineTo(px(i), py(v)); });
    ctx.stroke();
    ctx.font = 'bold 15px Cairo, sans-serif'; ctx.textAlign = 'center';
    a.comboTrend.forEach((v, i) => { ctx.beginPath(); ctx.arc(px(i), py(v), 4.5, 0, Math.PI * 2); ctx.fillStyle = '#ff9800'; ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(String(v), px(i), py(v) - 10); });
  }
}
function renderStats() {
  const lvl = profileLevel();
  const favEl = (Object.keys(profile.fav) as ElementId[]).sort((a, b) => (profile.fav[b] || 0) - (profile.fav[a] || 0))[0];
  const winRate = profile.matches > 0 ? Math.round((profile.matches - profile.losses) / profile.matches * 100) : 0;
  $('statsHead').textContent = `المستوى ${lvl} • ${profileTitle(lvl)} • ${profile.xp} XP${lvl < 30 ? ` • التالي عند ${xpForLevel(lvl + 1)} XP` : ' • أقصى مستوى'}`;
  $('statsGrid').innerHTML = [
    [profile.matches, 'مباراة لعبتها'],
    [progress.wins, 'انتصار'],
    [profile.losses, 'هزيمة'],
    [winRate + '%', 'نسبة الفوز'],
    [profile.bestCombo, 'أطول كومبو'],
    [profile.reactions, 'تفاعل عنصري نفّذته'],
    [ELEMENTS[favEl].title, 'عنصرك المفضل'],
    [lifeStats.parries, 'صدّة مثالية'],
    [`${Object.keys(profile.endings).length}/5`, 'نهايات قصة شاهدتها'],
    [profile.survivalBest, 'أفضل موجة بقاء'],
    [towerSave.best, 'أعلى طابق في برج العناصر'],
    [`فصل 1 ${profile.story.ch1Done ? '✓' : '…'} • فصل 2 ${profile.story.ch2Best}/4${profile.story.ch2Done ? ' ✓' : ''} • فصل 3 ${profile.story.ch3Best}/4${profile.story.ch3Done ? ' ✓' : ''} • فصل 4 ${profile.story.ch4Best}/4${profile.story.ch4Done ? ' ✓ ' + profile.story.ch4Title : ''}`, 'تقدم القصة'],
    [missionStore.streak, 'سلسلة مهام يومية (أيام)'],
    [`${RANK_DIVS[rankDivIndex()].name} • ${profile.rank.points}`, `قسم التصنيف (موسم ${profile.rank.season || rankSeasonId()})`],
    [profile.rank.best, 'أفضل نقاط تصنيف'], 
    [`${Object.keys(profile.trials).length}/30`, 'تجارب كومبو منجزة'],
    ...ALL_ELS.map(e =>
      [`${masteryTitle(e)} • ${masteryLevelOf(profile.mastery[e] || 0)}`, `إتقان ${ELEMENTS[e].ar} (${profile.mastery[e] || 0} XP)`] as [string, string]),
  ].map(([v, l]) => `<div class="st"><b>${v}</b><span>${l}</span></div>`).join('');
  renderAnalytics();
}

/* ================= Achievements ================= */
const ACH_ICON = (path: string, color: string) => `<svg viewBox="0 0 24 24" fill="${color}"><path d="${path}"/></svg>`;
const ACHIEVEMENTS: { id: string; name: string; desc: string; icon: string }[] = [
  { id: 'firstWin', name: 'أول انتصار', desc: 'اربح أول مباراة لك', icon: ACH_ICON('M6 3h12v2h4v3a5 5 0 0 1-5 5h-.4A6 6 0 0 1 13 16.9V19h4v2H7v-2h4v-2.1A6 6 0 0 1 7.4 13H7a5 5 0 0 1-5-5V5h4zm-2 4v1a3 3 0 0 0 3 3V7zm16 0h-3v4a3 3 0 0 0 3-3z', '#ffd54f') },
  { id: 'combo10', name: 'سلسلة العشرة', desc: 'حقق كومبو من 10 ضربات متتالية', icon: ACH_ICON('M13 2L4.5 13.5H11L9.5 22 19 10h-6.5z', '#ffea00') },
  { id: 'parryMaster', name: 'سيد الصدّ المثالي', desc: 'نفّذ 10 صدّات مثالية (باري)', icon: ACH_ICON('M12 2l8 3v6c0 5-3.4 8.7-8 11-4.6-2.3-8-6-8-11V5zm0 4.2L7 7.9V11c0 3.4 2.1 6 5 7.6 2.9-1.6 5-4.2 5-7.6V7.9z', '#81d4fa') },
  { id: 'avatarKO', name: 'غضب الأفاتار', desc: 'اسقط خصمك وأنت في حالة الأفاتار', icon: ACH_ICON('M12 2l2.4 6.9L21 11l-6.6 2.1L12 20l-2.4-6.9L3 11l6.6-2.1z', '#b388ff') },
  { id: 'dailyStreak', name: 'المثابر اليومي', desc: 'أنجز تحدي اليوم 3 أيام متتالية', icon: ACH_ICON('M12 2a7 7 0 0 1 7 7c0 2.4-1.2 4.2-2.6 5.7-.9 1-1.4 1.8-1.4 3.3h-6c0-1.5-.5-2.3-1.4-3.3C6.2 13.2 5 11.4 5 9a7 7 0 0 1 7-7zM9 20h6v2H9z', '#ffab40') },
  { id: 'explorer', name: 'مستكشف الساحات', desc: 'قاتل في الساحات العشر كلها', icon: ACH_ICON('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.9 5.1l-2 6-6 2 2-6zM12 13.2a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4z', '#64ffda') },
  { id: 'storyDone', name: 'سيد العناصر الأربعة', desc: 'أكمل نمط القصة واهزم الزعيم الأخير', icon: ACH_ICON('M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z', '#ffd54f') },
  { id: 'subBend', name: 'التسخير الفرعي', desc: 'نفّذ كومبو التسخير الفرعي (خفيف، خفيف، خاص): حديد أو جليد أو برق أو فراغ', icon: ACH_ICON('M12 2l2 5.5L20 5l-3.6 4.4L21 12l-4.6 2.6L20 19l-6-2.5L12 22l-2-5.5L4 19l3.6-4.4L3 12l4.6-2.6L4 5l6 2.5z', '#cfd8dc') },
  { id: 'survivor', name: 'الصامد', desc: 'اصمد حتى الموجة الخامسة في نمط البقاء', icon: ACH_ICON('M12 2c1.2 4.5-4.5 6.8-4.5 11a4.8 4.8 0 0 0 9.6 0c0-2.2-1.1-3.9-2.3-5.6-.3 1.4-1.1 2.3-2.2 2.9C13.4 7.6 13.2 4.4 12 2z', '#ff7043') },
];
const achState: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem('el-achievements') || '{}'); } catch { return {}; } })();
const lifeStats = Object.assign(
  { parries: 0, arenas: [] as string[], dailyStreak: 0, lastDaily: '' },
  (() => { try { return JSON.parse(localStorage.getItem('el-stats') || '{}'); } catch { return {}; } })(),
);
function saveLifeStats() { try { localStorage.setItem('el-stats', JSON.stringify(lifeStats)); } catch { /* ignore */ } }
function unlockAchievement(id: string) {
  if (achState[id]) return;
  const def = ACHIEVEMENTS.find(a => a.id === id); if (!def) return;
  achState[id] = new Date().toISOString().slice(0, 10);
  try { localStorage.setItem('el-achievements', JSON.stringify(achState)); } catch { /* ignore */ }
  setTimeout(() => { toast(`إنجاز جديد: ${def.name} — ${def.desc}`, 4200); audio.sting(true); }, 650);
}
function renderAchievements() {
  const got = ACHIEVEMENTS.filter(a => achState[a.id]).length;
  $('achCount').textContent = `فتحت ${got} من ${ACHIEVEMENTS.length} إنجازات • صدّات مثالية: ${lifeStats.parries}/10 • ساحات زرتها: ${lifeStats.arenas.length}/10 • سلسلة التحدي اليومي: ${lifeStats.dailyStreak} أيام`;
  $('achGrid').innerHTML = ACHIEVEMENTS.map(a => `
    <div class="ach ${achState[a.id] ? 'got' : 'locked'}">
      <div class="ic">${a.icon}</div>
      <div><b>${a.name}</b><span>${a.desc}</span>${achState[a.id] ? `<span class="when">فُتح في ${achState[a.id]}</span>` : '<span>لم يُفتح بعد</span>'}</div>
    </div>`).join('');
}
const DIFF = {
  easy: { react: 0.9, aggression: 0.38, block: 0.1, dmg: 0.68, skill: 0.38, speed: 0.85, label: 'سهل' },
  normal: { react: 0.55, aggression: 0.6, block: 0.24, dmg: 0.9, skill: 0.65, speed: 0.97, label: 'عادي' },
  hard: { react: 0.34, aggression: 0.82, block: 0.42, dmg: 1.08, skill: 0.9, speed: 1.06, label: 'صعب' },
  master: { react: 0.22, aggression: 0.98, block: 0.55, dmg: 1.18, skill: 1.12, speed: 1.13, label: 'سيد العناصر' },
};

let announceTimer = 0;
/* In-fight text lives in the top strip under the health bars so it never
   covers the opponent (Amine, 2026-12-20); big=true is only for pre-fight /
   round-end moments when play is paused. */
function announce(text: string, ms = 1100, color = '#fff', big = false) {
  if (!big && settings.fightText === 'hidden') return;
  if (!big && settings.fightText === 'minimal') {
    ms = Math.min(ms, 900); // short-lived, one line only — never stacked over the opponent
    $('comboPrompt').classList.remove('show');
  }
  const el = $('announce'); el.textContent = text; el.style.color = color;
  el.classList.toggle('big', big);
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(announceTimer);
  announceTimer = window.setTimeout(() => el.classList.remove('show'), ms);
}
function flashScreen(opacity = 0.55) {
  opacity *= settings.flashAmt * (settings.reduceFlash ? 0.12 : 1);
  const f = $('flash'); f.style.transition = 'none'; f.style.opacity = String(opacity);
  requestAnimationFrame(() => { f.style.transition = 'opacity .45s'; f.style.opacity = '0'; });
}
function damageNumber(worldPos: THREE.Vector3, amount: number, colorCss: string, big = false) {
  if (mode === 'training' && !train.dmgNumbers) return;
  if (settings.fightText === 'hidden') return;
  if (settings.fightText === 'minimal') worldPos = worldPos.clone().add(new THREE.Vector3(0, 0.85, 0)); // above the head, off the body
  const v = worldPos.clone().project(camera);
  if (v.z > 1) return;
  const d = document.createElement('div'); d.className = 'dmg';
  d.textContent = String(Math.round(amount));
  d.style.left = `${(v.x * 0.5 + 0.5) * 100}%`; d.style.top = `${(-v.y * 0.5 + 0.5) * 100}%`;
  d.style.color = colorCss; d.style.fontSize = settings.bigDmg ? (big ? '30px' : '22px') : settings.fightText === 'minimal' ? (big ? '14px' : '11px') : (big ? '25px' : '17px');
  if (settings.highContrast) d.style.textShadow = '0 0 3px #000,0 2px 2px #000,0 0 8px #000';
  $('dmgLayer').appendChild(d);
  setTimeout(() => d.remove(), settings.fightText === 'minimal' ? 520 : 880);
}
function vibrate(ms: number | number[]) {
  const amt = settings.hapticAmt;
  if (amt <= 0) return;
  const pat = (Array.isArray(ms) ? ms : [ms]).map((v, i) => i % 2 ? v : Math.max(4, Math.round(v * amt)));
  try { navigator.vibrate?.(pat); } catch { /* ignore */ }
  padRumble(Math.min(220, pat.reduce((a, b) => a + b, 0)));
}
/* Round 21 haptic patterns per event weight (intensity slider scales them) */
function haptic(kind: 'light' | 'heavy' | 'block' | 'parry' | 'ko' | 'ult' | 'tap') {
  vibrate({ light: [22], heavy: [55, 30, 40], block: [16, 24, 16], parry: [12, 20, 34], ko: [90, 50, 90, 50, 140], ult: [40, 30, 60, 30, 90], tap: [8] }[kind]);
}
let toastTimer = 0;
const deferredToasts: { msg: string; ms: number }[] = [];
function toast(msg: string, ms = 3200) {
  /* Round 12: toasts NEVER appear mid-fight (they covered the opponent);
     they queue and flush at round end / select. */
  if (phase === 'fight') { deferredToasts.push({ msg, ms }); return; }
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => el.classList.remove('show'), ms);
}
function flushDeferredToasts() {
  if (phase === 'fight' || !deferredToasts.length) return;
  const t = deferredToasts.shift()!;
  toast(t.msg, t.ms);
  if (deferredToasts.length) setTimeout(flushDeferredToasts, t.ms + 250);
}
/* Announcer captions (accessibility): what the synth voice says, in text */
let captionTimer = 0;
function caption(text: string) {
  if (!settings.captions || settings.fightText === 'hidden') return;
  const el = $('caption'); el.textContent = text; el.classList.add('show');
  clearTimeout(captionTimer); captionTimer = window.setTimeout(() => el.classList.remove('show'), 1600);
}
function announcer(text: string, sound: string) { caption(text); audio.play(sound); }
/* Round 18 fighter barks: exertion on heavy/special/ult, hurt on heavy hits,
   victory on KO. Per-fighter + global cooldowns keep them sparse; captions
   are their own toggle and reuse the slim caption line (never over the foe). */
const BARK_TEXT: Record<ElementId, Record<'exert' | 'hurt' | 'victory', string>> = {
  water: { exert: 'سيدة الماء: خذ هذه الموجة!', hurt: 'سيدة الماء: آه… التيار يجرحني', victory: 'سيدة الماء: الماء يجد طريقه دائماً' },
  earth: { exert: 'سيد الأرض: اهتزّي يا أرض!', hurt: 'سيد الأرض: صخرة… لا تنكسر بسهولة', victory: 'سيد الأرض: الجبل لا يسقط' },
  fire: { exert: 'سيد النار: اشتعل!', hurt: 'سيد النار: أخ! ناري لا تنطفئ', victory: 'سيد النار: النار تحسم كل شيء' },
  air: { exert: 'سيد الهواء: مع الريح!', hurt: 'سيد الهواء: أوف… أمسكتني أخيراً', victory: 'سيد الهواء: الريح لا تُمسك أبداً' },
  spirit: { exert: 'حارس الروح: …', hurt: 'حارس الروح: الصمت يتألم أيضاً', victory: 'حارس الروح: السلام… أخيراً' },
};
const barkCd = new WeakMap<Fighter, number>();
let barkGlobalAt = 0;
function bark(f: Fighter, kind: 'exert' | 'hurt' | 'victory', force = false) {
  if (demoMode || phase !== 'fight' && kind !== 'victory') return;
  const now = performance.now() / 1000;
  if (!force && (now - (barkCd.get(f) ?? 0) < 3.2 || now - barkGlobalAt < 1.4)) return;
  barkCd.set(f, now); barkGlobalAt = now;
  audio.bark(f.def.id, kind, panOf(f));
  if (settings.barkCaptions && settings.captions && settings.fightText !== 'hidden') caption(BARK_TEXT[f.def.id][kind]);
}
/* Input buffering: taps during cast-lock/stun execute as soon as possible */
type ActionName = 'light' | 'heavy' | 'ult' | 'jump' | 'dash' | 'special';
const inputBuffer: { action: ActionName; at: number }[] = [];
const inputFeel = { lastMs: 0, avgMs: 0, samples: 0 };
function queueAction(action: ActionName) {
  if (isOnlineGuest()) { onlineSendAction(action); return; }
  /* Defensive tech intercepts first: throw-break / wake-up / air-tech */
  if (phase === 'fight' && player && enemy && tryDefensiveTech(player, enemy, action)) return;
  labRecord(action);
  inputBuffer.push({ action, at: performance.now() / 1000 });
  if (inputBuffer.length > 4) inputBuffer.shift();
  processInputBuffer();
}
function processInputBuffer() {
  if (phase !== 'fight' || !player || !enemy) { inputBuffer.length = 0; return; }
  const now = performance.now() / 1000;
  while (inputBuffer.length && now - inputBuffer[0].at > 0.38) inputBuffer.shift();
  if (!inputBuffer.length) return;
  if (player.dead || player.stun > 0 || player.frozenTime > 0 || player.castLock > 0.12) return; // cancel cast tail: snappier chains
  const queued = inputBuffer.shift()!;
  const { action } = queued;
  inputFeel.lastMs = Math.max(0, (now - queued.at) * 1000);
  inputFeel.samples++; inputFeel.avgMs += (inputFeel.lastMs - inputFeel.avgMs) / Math.min(inputFeel.samples, 40);
  if (action === 'light') { castLight(player, enemy); guideEvent('light'); }
  else if (action === 'heavy') castHeavy(player, enemy);
  else if (action === 'ult') castUltimate(player, enemy);
  else if (action === 'jump') doJump(player);
  else if (action === 'dash') doDash(player, currentMoveDir());
  else if (action === 'special') { castSpecial(player, enemy); guideEvent('special'); }
}
/* Lock-on marker above enemy */
const lockMarker = new THREE.Group();
{
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.95 }));
  diamond.scale.y = 1.7; lockMarker.add(diamond);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.88, 36),
    new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = -2.32; lockMarker.add(ring);
}
lockMarker.visible = false; scene.add(lockMarker);


/* ================= Defensive tech (Round 9) =================
   Wake-up (quick rise / roll), air-tech recovery, throw-break, guard crush.
   Prompts live in the safe top strip — never over the opponent. */
function guardCrush(f: Fighter) {
  f.blocking = false; f.stamina = 0;
  f.stun = Math.max(f.stun, 1.15);
  f.play('hit', false, 1.1);
  spawnRing(f.pos(), 0xffd54f, 3.6, 0.55, 1.2);
  spawnParticles(f.chestPos(), 0xffd54f, 34, 5, 0.6, 3.4, -3);
  audio.play('metalClang', { pan: panOf(f), big: true });
  announce(f.isPlayer ? 'تحطّم حارسك! تحمّلك نفد' : mode === 'versus' ? 'تحطّم حارس اللاعب 2!' : 'حطّمت حارس الخصم!', 950, '#ffd54f');
  shake = Math.max(shake, 0.4);
  if (f.isPlayer) vibrate(70);
}
function breakThrow(defender: Fighter, attacker: Fighter): boolean {
  if (defender.throwWindow <= 0) return false;
  defender.throwBrokenId = defender.throwId;
  defender.throwWindow = 0;
  const away = defender.pos().clone().sub(attacker.pos()).setY(0).normalize();
  defender.vel.x += away.x * 6.5; defender.vel.z += away.z * 6.5;
  attacker.vel.x -= away.x * 3.5; attacker.vel.z -= away.z * 3.5;
  defender.invuln = Math.max(defender.invuln, 0.3);
  defender.play('dodge', false, 1.6);
  spawnRing(defender.pos(), 0xffffff, 3, 0.45, 1);
  audio.play('parry', { pan: panOf(defender) });
  announce(defender.isPlayer ? 'كسرت الإمساك!' : mode === 'versus' ? 'اللاعب 2 كسر الإمساك!' : 'الخصم كسر إمساكك!', 850, '#b3e5fc');
  $('comboPrompt')?.classList.remove('show');
  return true;
}
function tryWake(f: Fighter, foe: Fighter, kind: 'rise' | 'roll', dir?: THREE.Vector3): boolean {
  if (f.downTime <= 0.12 || !f.grounded || f.dead) return false;
  f.downTime = 0; f.stun = 0;
  f.invuln = Math.max(f.invuln, kind === 'roll' ? 0.42 : 0.32);
  if (kind === 'roll') {
    const d = (dir && dir.lengthSq() > 0.05 ? dir.clone() : f.pos().clone().sub(foe.pos()).setY(0)).normalize();
    f.dashTime = 0.26; f.dashDir.copy(d);
    f.play('dodge', false, 1.8);
    announce(f.isPlayer ? 'تدحرج نهوض!' : mode === 'versus' ? 'اللاعب 2 تدحرج!' : 'الخصم تدحرج ناهضاً!', 700, '#fff59d');
  } else {
    f.play('getup', false, 1.9);
    announce(f.isPlayer ? 'نهوض سريع!' : mode === 'versus' ? 'اللاعب 2 نهض بسرعة!' : 'الخصم نهض بسرعة!', 700, '#fff59d');
  }
  spawnRing(f.pos(), f.def.color, 2.8, 0.45, 0.25);
  audio.dashEl(f.def.id, panOf(f));
  return true;
}
function tryAirTech(f: Fighter): boolean {
  if (f.grounded || f.dead || f.techCd > 0 || f.stamina < 15) return false;
  if (f.stun <= 0 && f.juggleCount <= 0) return false;
  f.techCd = 1.3; f.stamina -= 15;
  f.stun = 0; f.juggleCount = 0; f.downTime = 0;
  f.vy = Math.max(f.vy, 5.6);
  f.invuln = Math.max(f.invuln, 0.32);
  f.play('dodge', false, 1.7);
  spawnRing(f.pos(), 0xffffff, 3, 0.45, Math.max(0.3, f.pos().y));
  spawnParticles(f.chestPos(), f.def.color, 22, 3.4, 0.5, 2.6, -1);
  audio.dashEl(f.def.id, panOf(f));
  announce(f.isPlayer ? 'استعادة هوائية!' : mode === 'versus' ? 'اللاعب 2 استعاد في الهواء!' : 'الخصم استعاد في الهواء!', 750, '#b3e5fc');
  return true;
}
/** Returns true when the input was consumed by defensive tech. */
function tryDefensiveTech(f: Fighter, foe: Fighter, action: ActionName | 'block'): boolean {
  if (f.dead || phase !== 'fight') return false;
  if ((action === 'light' || action === 'block') && breakThrow(f, foe)) return true;
  if (f.downTime > 0.12 && f.grounded) {
    if (action === 'jump' || action === 'light') return tryWake(f, foe, 'rise');
    if (action === 'dash') return tryWake(f, foe, 'roll', f.isPlayer ? currentMoveDir() : p2MoveDir());
  }
  if ((action === 'jump' || action === 'dash') && !f.grounded) return tryAirTech(f);
  return false;
}

/* ================= Boss phase 2 (Round 9) ================= */
function enterBossPhase2(boss: Fighter) {
  bossPhase2 = true;
  bossCycleEl = (['water', 'earth', 'fire', 'air'] as ElementId[]).find(e => e !== boss.def.id) || 'fire';
  bossCycleTimer = 6; bossBarrageTimer = 2.2;
  boss.dmgMult = 1.42;
  boss.stun = 0; boss.downTime = 0;
  boss.invuln = Math.max(boss.invuln, 0.9);
  boss.energy = clamp(boss.energy + 45, 0, 100);
  boss.play('cheer', false, 0.9);
  slowmo = 0.38; slowmoTimer = Math.max(slowmoTimer, 0.9);
  shake = Math.max(shake, 0.8); flashScreen(0.42); fovKick = settings.reduceFlash ? 3 : 9;
  announcer('المذيع: مرحلة الزعيم الثانية!', 'annBoss'); audio.play('ultSurge', { pan: panOf(boss), vol: 0.8 });
  spawnRing(boss.pos(), 0xffffff, 9, 0.95, 0.25);
  spawnRing(boss.pos(), ELEMENTS[bossCycleEl].color, 12, 1.2, 0.4);
  spawnParticles(boss.chestPos(), 0xffd54f, 80, 6.5, 1.2, 6, -1.5, 2);
  arenaReact(boss.pos(), bossCycleEl, true);
  announce('الطور الثاني — العناصر الأربعة معاً!', 1600, '#ffd54f', true);
  setTimeout(() => toast('سيد العناصر الأربعة: «الآن… سأقاتلك بالماء والأرض والنار والهواء معاً!» — انتبه لدوائر التحذير وبدّل دفاعك مع كل عنصر', 4600), 900);
  vibrate(90);
}
/** Phase-2 pattern: telegraphed elemental barrage cycling through elements. */
function bossBarrage(boss: Fighter, foe: Fighter) {
  const el = bossCycleEl;
  announce(`الزعيم يستدعي ${ELEMENTS[el].ar}!`, 950, ELEMENTS[el].colorCss);
  announcer('المذيع: كومبو رائع!', 'annCombo');
  boss.play('combo', false, 1.25);
  boss.castLock = Math.max(boss.castLock, 0.5);
  const base = foe.pos().clone().add(foe.vel.clone().multiplyScalar(0.3));
  const spots = [base, base.clone().add(new THREE.Vector3(3.2, 0, 1.6)), base.clone().add(new THREE.Vector3(-3.2, 0, -1.6))];
  spots.forEach((pos, i) => {
    pos.x = clamp(pos.x, -ARENA_R + 2, ARENA_R - 2);
    pos.z = clamp(pos.z, -ARENA_R + 2, ARENA_R - 2);
    spawnEruption(boss, pos, 13.5, 2.7, 0.95 + i * 0.16, el === 'water', el);
  });
  // cycle to the next element for the following barrage / light attacks
  const order: ElementId[] = ['water', 'earth', 'fire', 'air'];
  bossCycleEl = order[(order.indexOf(el) + 1) % 4];
}

/* Boss phase 3 (Round 13, chapter-3 true boss at 25% HP): combined-element
   barrage — five telegraphed circles, each a different element. */
function enterBossPhase3(boss: Fighter) {
  bossPhase3 = true;
  bossBarrageTimer = 1.6; bossCycleTimer = 4;
  boss.dmgMult = 1.62;
  boss.stun = 0; boss.downTime = 0; boss.frozenTime = 0;
  boss.invuln = Math.max(boss.invuln, 1.1);
  boss.energy = 100;
  boss.play('cheer', false, 0.85);
  slowmo = 0.34; slowmoTimer = Math.max(slowmoTimer, 1.05);
  shake = Math.max(shake, 0.95); flashScreen(0.5); fovKick = settings.reduceFlash ? 3 : 11;
  announcer('المذيع: الطور الثالث — الزعيم الحقيقي!', 'annBoss'); audio.play('ultSurge', { pan: panOf(boss), vol: 0.9 });
  for (const el of ['water', 'earth', 'fire', 'air'] as ElementId[]) {
    spawnRing(boss.pos(), ELEMENTS[el].color, 10.5, 1.1, 0.3);
    spawnParticles(boss.chestPos(), ELEMENTS[el].color, 34, 6.5, 1.2, 6.5, -1, 2);
  }
  arenaReact(boss.pos(), 'fire', true);
  announce('الطور الثالث — العناصر الأربعة في ضربة واحدة!', 1800, '#ff8a80', true);
  setTimeout(() => toast('سيد العناصر الأربعة: «هذا هو وجهي الحقيقي! خمس دوائر، أربعة عناصر — اهرب إن استطعت!»', 4600), 900);
  vibrate(110);
}
function bossBarrage3(boss: Fighter, foe: Fighter) {
  announce('قصف العناصر الأربعة!', 1000, '#ff8a80');
  announcer('المذيع: كومبو رائع!', 'annCombo');
  boss.play('combo', false, 1.35);
  boss.castLock = Math.max(boss.castLock, 0.55);
  const base = foe.pos().clone().add(foe.vel.clone().multiplyScalar(0.3));
  const order: ElementId[] = ['water', 'earth', 'fire', 'air', 'fire'];
  const offs = [[0, 0], [3.6, 1.8], [-3.6, -1.8], [3.4, -2.6], [-3.4, 2.6]];
  offs.forEach(([ox, oz], i) => {
    const pos = base.clone().add(new THREE.Vector3(ox, 0, oz));
    pos.x = clamp(pos.x, -ARENA_R + 2, ARENA_R - 2);
    pos.z = clamp(pos.z, -ARENA_R + 2, ARENA_R - 2);
    spawnEruption(boss, pos, 14.5, 2.65, 1.05 + i * 0.14, order[i] === 'water', order[i]);
  });
  bossCycleEl = order[Math.floor(Math.random() * 4)];
}
/* ================= Training depth (Round 9) ================= */
function refreshTrainBar() {
  const bar = document.getElementById('trainBar');
  if (!bar) return;
  bar.classList.toggle('hidden', mode !== 'training');
  const dummyName = { stand: 'واقفة', block: 'تصدّ', ai: 'ذكاء اصطناعي', counter: 'تردّ الهجوم', jump: 'تقفز' }[train.dummy];
  const txt = `دمية: ${dummyName} • آخر ضربة: ${trainInfo.lastHit.toFixed(1)} • كومبو: ${Math.round(trainInfo.comboTotal)} • ${trainInfo.lastMove}${train.infinite ? ' • طاقة لا نهائية' : ''}`;
  $('trainInfo').textContent = txt;
  const pi = document.getElementById('trainPanelInfo');
  if (pi) pi.textContent = txt;
}
function resetPositions() {
  if (!player || !enemy) return;
  projectiles.forEach(p => releaseProjectileMesh(p.mesh)); projectiles.length = 0;
  eruptions.forEach(e => scene.remove(e.ring)); eruptions.length = 0;
  player.reset(-6.5, 0, Math.PI / 2);
  enemy.reset(6.5, 0, -Math.PI / 2);
  if (runMod.id === 'glass' && (mode === 'bossrush' || mode === 'survival' || mode === 'tower')) {
    player.maxHp = Math.round(ELEMENTS[playerEl].hp * 0.75);
    player.hp = clamp(player.hp, 1, player.maxHp);
  } else if (mode === 'bossrush' || mode === 'survival' || mode === 'tower') {
    player.maxHp = ELEMENTS[playerEl].hp + ((mode === 'survival' || mode === 'tower') ? boons.maxHpBonus : 0);
    player.hp = clamp(player.hp, 1, player.maxHp);
  }
  if (mode === 'bossrush' && rushCarryHp > 0) player.hp = clamp(rushCarryHp, 1, player.maxHp);
  if (runMod.id === 'flood' && (mode === 'bossrush' || mode === 'survival' || mode === 'tower')) player.energy = 100;
  if (mode === 'training') enemy.energy = 0;
  trainInfo.lastHit = 0; trainInfo.comboTotal = 0; trainInfo.lastMove = '—';
  refreshTrainBar(); updateHUD();
  announce('أُعيدت المواضع', 700, '#ffe9c4');
}
function updateTraining(dt: number) {
  if (!player || !enemy || mode !== 'training' || phase !== 'fight') return;
  const e = enemy, p = player;
  if (train.dummy === 'block') {
    if (!e.blocking) { e.blocking = true; e.blockStart = performance.now() / 1000 - 5; e.play('block', true); }
    e.stamina = 100; // block dummy never guard-crushes; practice pressure safely
  } else if (e.blocking && train.dummy !== 'ai') {
    e.blocking = false; if (!e.busy) e.play('stance', true);
  }
  if (train.dummy === 'jump' && !e.dead && e.stun <= 0 && e.frozenTime <= 0) {
    trainInfo.jumpTimer -= dt;
    if (trainInfo.jumpTimer <= 0) { trainInfo.jumpTimer = rand(1.2, 2); doJump(e); }
  }
  if (train.dummy === 'counter' && !e.dead && e.stun <= 0 && e.frozenTime <= 0 && e.castLock <= 0) {
    trainInfo.counterCd -= dt;
    const dist = e.pos().distanceTo(p.pos());
    const playerAttacking = p.castLock > 0.28 || projectiles.some(pr => pr.owner === p && pr.mesh.position.distanceTo(e.pos()) < 8);
    if (playerAttacking && trainInfo.counterCd <= 0 && dist < 14) {
      trainInfo.counterCd = rand(1.4, 2.4);
      e.facing = Math.atan2(p.pos().x - e.pos().x, p.pos().z - e.pos().z);
      if (dist < 3 && Math.random() < 0.6) {
        e.play('punch', false, 1.6); e.castLock = 0.35;
        audio.play('meleeSwing', { pan: panOf(e) });
        setTimeout(() => { if (phase === 'fight' && player && enemy && player.pos().distanceTo(enemy.pos()) < 3.1) dealDamage(player, enemy, 7, enemy.pos().clone().sub(player.pos()).setY(0).normalize().multiplyScalar(-1), 4); }, 180);
      } else if (e.energy >= 18 && Math.random() < 0.35) castHeavy(e, p);
      else castLight(e, p);
      announce('الدمية ردّت هجومك!', 650, '#ffccbc');
    }
  }
}

/* ================= Combat ================= */
function advantageMult(attacker: Fighter, defender: Fighter): number {
  if (attacker.def.id === 'spirit' || defender.def.id === 'spirit') return 1; // spirit is neutral
  return attacker.def.beats === defender.def.id ? 1.25 : 1;
}
type HitSource = ElementId | 'metal' | 'ice' | 'lightning';
function dealDamage(target: Fighter, attacker: Fighter, rawDmg: number, knockDir: THREE.Vector3, knockPower: number, opts: { heavy?: boolean; launch?: boolean; slow?: boolean; fx?: string; src?: HitSource } = {}) {
  if (target.dead || phase !== 'fight') return;
  const now = performance.now() / 1000;
  const src: HitSource = opts.src ?? attacker.def.id;
  const wasCasting = target.castLock > 0.14 && target.stun <= 0 && target.frozenTime <= 0;
  // Perfect parry: block pressed within 0.22s — reward: energy + stamina + brief slow-mo
  if (target.blocking && now - target.blockStart < 0.22 && target.stamina > 5) {
    spawnRing(target.pos(), 0xffffff, 2.6, 0.4, 1.1);
    spawnRing(target.pos(), 0xffd54f, 3.6, 0.55, 1.3);
    spawnParticles(target.chestPos(), 0xffffff, 26, 5, 0.5, 3, -2);
    audio.play('parry', { pan: panOf(target) });
    announce(target.isPlayer ? 'صدّ مثالي! +طاقة' : 'صدّ الخصم المثالي!', 750, '#b3e5fc');
    attacker.stun = Math.max(attacker.stun, 1.0);
    attacker.play('hit', false, 1.35);
    attacker.hitDipT = 0.34; attacker.hitDipAmt = 0.045;
    target.blockShakeT = 0.16;
    target.energy = clamp(target.energy + 18, 0, 100);
    target.stamina = clamp(target.stamina + 30, 0, 100);
    if (target.isPlayer) {
      haptic('parry'); slowmo = 0.45; slowmoTimer = Math.max(slowmoTimer, 0.45);
      lifeStats.parries++; saveLifeStats(); if (lifeStats.parries >= 10) unlockAchievement('parryMaster');
      missionEvent('parry'); trialEvent('parry');
    }
    updateHUD();
    return;
  }
  let dmg = rawDmg * attacker.def.power * advantageMult(attacker, target) * (attacker.isPlayer && (mode === 'survival' || mode === 'tower') ? boons.dmg : 1)
    * (attacker.isPlayer && runMod.id === 'glass' ? 1.4 : 1) * (target.isPlayer && runMod.id === 'iron' ? 0.8 : 1);
  if (attacker.avatarState > 0) dmg *= 1.35;
  if (mode === 'weekly' && attacker.isPlayer && attacker.def.id === weeklyEvent().boost) dmg *= 1.2; // weekly boosted element
  if (now < attacker.variantUntil) dmg *= attacker.variantDmg; // Round 16 loadout variant tradeoff window
  const blocked = target.blocking && target.stamina > 0;
  if (blocked) {
    dmg *= 0.18; target.stamina = Math.max(0, target.stamina - 26);
    target.blockShakeT = 0.2;
    {
      const fxv = Math.sin(target.facing), fzv = Math.cos(target.facing);
      target.leanFwd = clamp(knockDir.x * fxv + knockDir.z * fzv, -1, 1) * 0.11;
      target.leanSide = clamp(-(knockDir.x * fzv - knockDir.z * fxv), -1, 1) * 0.08;
      target.leanT = Math.max(target.leanT, 0.2);
    }
    spawnParticles(target.chestPos(), target.def.color, 16, 3.4, 0.45, 2.4, -3);
    audio.blockEl(target.def.id, panOf(target));
    /* Guard crush: blocking under pressure until stamina breaks = stunned open */
    if (target.stamina <= 0 && !(mode === 'training' && target === enemy && train.dummy === 'block')) guardCrush(target);
  } else {
    target.stun = Math.max(target.stun, opts.heavy ? 0.55 : 0.3);
    if (opts.heavy) target.downTime = Math.max(target.downTime, 0.9); // knockdown: wake-up game opens
    if (!target.busy || opts.heavy) target.play(opts.heavy ? 'knockdown' : 'hit', false, opts.heavy ? 1.18 : 1.42 + Math.random() * 0.16);
    audio.impactEl(attacker.def.id, !!opts.heavy, panOf(target));
    if (opts.heavy) { audio.play('hitFlesh', { big: true, pan: panOf(target), vol: 0.7 }); bark(target, 'hurt'); }
    /* Hit-direction flinch: lean away from the blow (side + height read) */
    const fxv = Math.sin(target.facing), fzv = Math.cos(target.facing);
    const fwdDot = knockDir.x * fxv + knockDir.z * fzv;
    const sideDot = knockDir.x * fzv - knockDir.z * fxv;
    const hitWeight = (opts.heavy ? 1.18 : 0.85 + Math.min(rawDmg, 30) / 110) * (target.grounded ? 1 : 1.22);
    target.leanFwd = clamp(fwdDot, -1, 1) * (opts.heavy ? 0.34 : 0.2) * hitWeight;
    target.leanSide = clamp(-sideDot, -1, 1) * (opts.heavy ? 0.3 : 0.17) * hitWeight + rand(-0.025, 0.025);
    target.leanT = 0.34;
    target.hitDipT = 0.34;
    target.hitDipAmt = opts.launch ? -0.035 : opts.heavy ? 0.075 : 0.035;
  }
  if (!isPlayerSide(attacker) && mode !== 'versus' && mode !== 'online')
    dmg *= DIFF[difficulty].dmg * attacker.dmgMult * (mode === 'training' ? 0.6 : 1);
  if (target.armorTime > 0 && !blocked) dmg *= 0.45;
  /* Counter-hit: catching the opponent mid-cast = bonus damage + distinct flash */
  if (!blocked && wasCasting) {
    dmg *= 1.3;
    spawnRing(target.pos(), 0xffd54f, 3.2, 0.45, 1.2);
    spawnParticles(target.chestPos(), 0xffd54f, 24, 5, 0.5, 3.4, -3);
    audio.play('hitFlesh', { big: true, pan: panOf(target) });
    announce(attacker.isPlayer ? 'ضربة مضادة!' : 'الخصم ضربك مضاداً!', 700, '#ffd54f');
    hitstop = Math.max(hitstop, 0.06);
  }
  /* Elemental reactions (Round 8): status interplay with caps/diminishing returns */
  let reacted = false;
  if (!blocked) {
    const react = (msg: string, color: string) => {
      reacted = true;
      announce(msg, 850, color);
      if (attacker.isPlayer) { profile.reactions++; saveProfile(); missionEvent('reaction'); trialEvent('reaction'); }
    };
    if (target.frozenTime > 0 && dmg > 5 && src !== 'ice') {
      // shatter: heavy hits on a frozen target deal bonus damage
      const shatter = !!opts.heavy;
      if (shatter) dmg *= 1.6;
      target.frozenTime = 0;
      spawnDebris(target.chestPos(), 'ice', shatter ? 22 : 14, 4.5);
      spawnParticles(target.chestPos(), 0xb3e5fc, shatter ? 44 : 30, 4.5, 0.7, 3.5, -6);
      audio.play('iceCrack', { pan: panOf(target), big: shatter });
      if (shatter) { react(attacker.isPlayer ? 'تحطيم الجليد!' : 'حطّم الخصم جليدك!', '#b3e5fc'); hitstop = Math.max(hitstop, 0.07); }
      else announce(target.isPlayer ? 'تحررت من الجليد!' : 'كسرت سجن الجليد!', 700, '#b3e5fc');
    }
    if (src === 'lightning' && target.wetTime > 0) {
      // wet target conducts: extra damage + longer stun, wet consumed
      dmg *= 1.45; target.wetTime = 0;
      target.stun = Math.max(target.stun, 1.05);
      spawnLightning(attacker.handPos(), target.chestPos());
      spawnParticles(target.chestPos(), 0x90caf9, 36, 5.5, 0.6, 3.6, -2);
      audio.play('thunder', { pan: panOf(target), vol: 0.8 });
      react(attacker.isPlayer ? 'صعقة موصلة! الماء وصّل البرق' : 'البرق وصّل فيك عبر الماء!', '#90caf9');
      hitstop = Math.max(hitstop, 0.07);
    } else if (src === 'fire' && target.wetTime > 0) {
      // soaked target: fire is quenched into steam
      dmg *= 0.55; target.wetTime = 0; target.burnTime = 0;
      spawnPuffs(target.chestPos(), 0xeceff1, 5);
      spawnParticles(target.chestPos(), 0xe1f5fe, 26, 3.4, 0.7, 3.2, -1);
      audio.play('splash', { pan: panOf(target), vol: 0.7 });
      react('بخار! الماء أطفأ النار', '#eceff1');
    } else if (src === 'water' || src === 'ice') {
      if (target.burnTime > 0) { target.burnTime = 0; spawnPuffs(target.chestPos(), 0xeceff1, 4); }
      target.wetTime = Math.max(target.wetTime, 4);
    } else if (src === 'fire') {
      target.burnTime = Math.max(target.burnTime, 3);
      target.burnBy = attacker;
    } else if (src === 'air' && target.burnTime > 0) {
      target.burnTime = Math.min(4.5, target.burnTime + 1.4);
      react('الريح أشعلت اللهب أكثر!', '#ffab40');
    } else if (src === 'earth' && target.wetTime > 0) {
      target.slowTime = Math.max(target.slowTime, 2.6);
      target.wetTime = 0;
      spawnParticles(target.pos().clone().setY(0.4), 0x6d4c41, 26, 3.4, 0.8, 2.6, -4, 1.6);
      react('طين! الخصم تباطأ', '#bcaaa4');
    } else if (src === 'spirit') {
      /* Purify: spirit hits strip every status and drain a little energy */
      const had = target.wetTime > 0 || target.burnTime > 0 || target.slowTime > 0 || target.frozenTime > 0;
      target.wetTime = 0; target.burnTime = 0; target.burnBy = null; target.slowTime = 0;
      const drained = Math.min(12, target.energy);
      target.energy -= drained; attacker.energy = clamp(attacker.energy + drained * 0.7, 0, 100);
      spawnRing(target.pos(), 0x64ffda, 3.6, 0.5, 1.1);
      spawnParticles(target.chestPos(), 0xd1c4e9, 30, 4.2, 0.8, 4.4, -1.2, 1.3);
      if (had) { dmg *= 1.22; react(attacker.isPlayer ? 'تطهير الروح! زالت حالات الخصم' : 'طهّرت الروح حالاتك!', '#d1c4e9'); }
    }
  }
  if (opts.slow) target.slowTime = Math.max(target.slowTime, 2.2);
  // combo damage scaling: long chains taper so juggles can't melt a health bar
  if (!blocked && attacker.comboCount >= 6) dmg *= Math.max(0.55, 1 - (attacker.comboCount - 5) * 0.07);
  target.hp = Math.max(0, target.hp - dmg);
  if ((mode === 'training' || mode === 'trials') && target.isPlayer) target.hp = Math.max(1, target.hp); // training/trials never KO you
  if (attacker.isPlayer) { matchStats.dealt += dmg; matchStats.hits++;
    if (runMod.id === 'vampire' && !blocked && !attacker.dead) attacker.hp = clamp(attacker.hp + dmg * 0.09, 0, attacker.maxHp); }
  if (target.isPlayer) matchStats.taken += dmg;
  target.energy = clamp(target.energy + dmg * 0.55, 0, 100);
  attacker.energy = clamp(attacker.energy + dmg * 0.75, 0, 100);
  // knockback / juggle launch (air continuation with diminishing lift)
  const kb = knockPower * (blocked ? 0.35 : 1);
  target.vel.x += knockDir.x * kb; target.vel.z += knockDir.z * kb;
  if (opts.launch && !blocked) { target.vy = Math.max(target.vy, 6.4); target.grounded = false; target.juggleCount = Math.max(target.juggleCount, 1); }
  else if (!target.grounded && !blocked) {
    target.juggleCount++;
    target.vy = Math.max(target.vy, Math.max(2.1, 4.3 - target.juggleCount * 0.55));
    if (attacker.isPlayer && target.juggleCount >= 3) announce('كومبو هوائي!', 650, '#fff59d');
  }
  // combo (+ combo damage total, announcer milestones)
  attacker.comboCount++; attacker.comboTimer = 2.2;
  attacker.comboDamage += dmg;
  if (mode === 'training' && attacker.isPlayer) {
    trainInfo.lastHit = dmg; trainInfo.comboTotal = attacker.comboDamage; refreshTrainBar();
  }
  if (isPlayerSide(attacker) && !blocked) styleHit(src, !!opts.heavy, target, reacted, wasCasting);
  if (attacker.isPlayer) { matchStats.maxCombo = Math.max(matchStats.maxCombo, attacker.comboCount); if (attacker.comboCount >= 10) unlockAchievement('combo10'); if (attacker.comboCount >= 5) missionEvent('combo', attacker.comboCount, playerEl, true); }
  if ((isPlayerSide(attacker) || mode === 'versus') && attacker.comboCount >= 2) {
    $('comboN').textContent = String(attacker.comboCount);
    if (attacker.comboCount >= 6) trialEvent('combo6'); else if (attacker.comboCount >= 3) trialEvent('combo3');
    $('comboDmg').textContent = `ضرر الكومبو: ${Math.round(attacker.comboDamage)}`;
    const cb = $('combo'); cb.classList.add('show');
    cb.classList.remove('pop'); void cb.offsetWidth; cb.classList.add('pop');
    if ([5, 10, 15, 20].includes(attacker.comboCount)) {
      announcer(`المذيع: كومبو ${attacker.comboCount} ضربات!`, 'annCombo');
      announce(`كومبو ${attacker.comboCount} ضربات!`, 900, '#ffd54f');
    }
  }
  /* Boss phase 2 at half health */
  if (target.isBoss && !bossPhase2 && target.hp > 0 && target.hp <= target.maxHp * 0.5) enterBossPhase2(target);
  if (target.isBoss && bossPhase2 && !bossPhase3 && ((mode === 'story' && storyChapter >= 3 && ladderStage >= 3) || mode === 'coop')
    && target.hp > 0 && target.hp <= target.maxHp * 0.25) enterBossPhase3(target);
  if (target.isPlayer && !blocked) {
    const dv = $('dmgVignette');
    dv.style.transition = 'none'; dv.style.opacity = opts.heavy ? '0.95' : '0.55';
    requestAnimationFrame(() => { dv.style.transition = 'opacity .55s'; dv.style.opacity = ''; });
  }
  damageNumber(target.chestPos().add(new THREE.Vector3(rand(-0.4, 0.4), 0.7, 0)), dmg, blocked ? '#cfd8dc' : attacker.def.colorCss, !!opts.heavy);
  spawnImpact(target.chestPos(), attacker.def.id, !!opts.heavy, opts.fx);
  spawnParticles(target.chestPos(), attacker.def.color, opts.heavy ? 30 : 16, opts.heavy ? 6 : 4.2, 0.65, 3.4, -5);
  if (opts.heavy) { hitstop = Math.max(hitstop, 0.075); shake = Math.max(shake, 0.5); }
  else shake = Math.max(shake, 0.16);
  if (target.isPlayer) haptic(blocked ? 'block' : opts.heavy ? 'heavy' : 'light');
  updateHUD();
  if (target.hp <= 0) onKO(target, attacker);
}
function damageCrates(pos: THREE.Vector3, radius: number, dmg: number, el: ElementId) {
  for (const pl of pillars) {
    if (!pl.alive) continue;
    const pp = pl.group.position;
    if (Math.hypot(pp.x - pos.x, pp.z - pos.z) < radius + 0.8 && pos.y < 3.6) {
      pl.hp -= dmg;
      spawnParticles(pp.clone().add(new THREE.Vector3(0, rand(0.6, 2.8), 0)), 0xbcaaa4, 16, 3.8, 0.8, 3.2, -6, 1.6);
      if (pl.hp <= 0) {
        pl.alive = false; pl.fall = 0.0001;
        pl.fallDir = Math.atan2(pp.z - pos.z, pp.x - pos.x);
        audio.play('rockImpact', { big: true, pan: clamp(pp.x / 16, -0.6, 0.6) });
        announce('انهار عمود!', 750, '#d7ccc8');
        shake = Math.max(shake, 0.35);
      } else {
        pl.group.rotation.z += rand(-0.02, 0.02);
      }
    }
  }
  for (const c of crates) {
    if (!c.alive) continue;
    if (c.mesh.position.distanceTo(pos) < radius + 0.9) {
      c.hp -= dmg;
      spawnParticles(c.mesh.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 0xa1887f, 14, 3.6, 0.7, 3.4, -7);
      if (c.hp <= 0) {
        c.alive = false; c.mesh.visible = false;
        spawnParticles(c.mesh.position.clone().add(new THREE.Vector3(0, 0.6, 0)), ELEMENTS[el].color, 30, 5.5, 0.9, 4.5, -8);
        spawnParticles(c.mesh.position.clone().add(new THREE.Vector3(0, 0.6, 0)), 0x8d6e63, 34, 5, 1, 5, -9);
        audio.play('rockImpact', { big: true, pan: clamp(c.mesh.position.x / 16, -0.6, 0.6) }); shake = Math.max(shake, 0.3);
      } else {
        c.mesh.rotation.z += rand(-0.08, 0.08);
      }
    }
  }
}
function arenaReact(pos: THREE.Vector3, el: ElementId, big = false) {
  spawnDecal(pos, el, big ? 4.4 : 2.5);
  // torches flare on fire, pond splash on water, dust on earth, leaves on air
  if (el === 'fire') for (const t of torches) if (t.pos.distanceTo(pos) < 13) t.flare = Math.min(1.4, t.flare + (big ? 1 : 0.55));
  if (el === 'water') {
    spawnRing(pos, 0x4fc3f7, big ? 6.5 : 3.6, 0.7, 0.14);
    spawnParticles(pos.clone().setY(0.25), 0x81d4fa, big ? 46 : 24, 3.4, 0.8, 5, -8, 2.2);
  }
  if (el === 'earth') spawnParticles(pos.clone().setY(0.3), 0xbcaaa4, big ? 52 : 28, 4.4, 1, 3.2, -3.4, 2.4);
  if (el === 'air') {
    spawnParticles(pos.clone().setY(0.7), 0xa5d6a7, big ? 44 : 22, 5.4, 1.1, 3.6, -1.4, 2.6);
    spawnRing(pos, 0xfff59d, big ? 6 : 3.4, 0.55, 0.3);
  }
  if (el === 'fire') spawnParticles(pos.clone().setY(0.5), 0xff7043, big ? 50 : 26, 4.6, 0.8, 4.6, -2.2, 2);
  if (el === 'spirit') {
    spawnRing(pos, 0xb388ff, big ? 6.5 : 3.8, 0.7, 0.16);
    spawnParticles(pos.clone().setY(0.6), 0x64ffda, big ? 46 : 24, 4.2, 1, 4.8, -0.8, 1.8);
  }
}

function castLight(f: Fighter, foe: Fighter) {
  if (f.cooldowns.light > 0 || f.stun > 0 || f.frozenTime > 0 || f.dead || f.castLock > 0) return;
  if (f.isPlayer) trialEvent('light');
  f.cooldowns.light = f.def.id === 'air' ? 0.42 : f.def.id === 'earth' ? 0.72 : 0.55;
  f.castLock = 0.24;
  if (f.isPlayer) { matchStats.shots++; trainInfo.lastMove = f.def.lightName; }
  if (f.isPlayer) { habits.light = Math.min(8, habits.light + 1); }
  f.chainCount = f.chainTimer > 0 ? f.chainCount + 1 : 1;
  f.chainTimer = 2.0; // forgiving combo window (also gates sub-bending)
  const finisher = f.chainCount >= 3;
  if (finisher) f.chainCount = 0;
  else if (f.chainCount === 2) showComboPrompt(f);
  const distToFoe = f.pos().distanceTo(foe.pos());
  // close range: melee chain, 3rd hit = grab & throw
  if (distToFoe < 2.45 && !foe.dead) {
    const dir = foe.pos().clone().sub(f.pos()).setY(0).normalize();
    f.facing = Math.atan2(dir.x, dir.z);
    audio.play(finisher ? 'grabThrow' : 'meleeSwing', { big: finisher, pan: panOf(f) });
    if (finisher) {
      f.play('throw', false, 1.35);
      announce(f.isPlayer ? 'إمساك ورمي!' : mode === 'versus' ? 'اللاعب 2 أمسك بك!' : mode === 'online' ? 'صديقك أمسك بك!' : 'أمسك بك!', 800, '#ffd54f');
      /* Throw-break window: defender presses light/block to escape */
      foe.throwId++; foe.throwWindow = 0.34;
      const tid = foe.throwId;
      if (foe.isPlayer || mode === 'versus') {
        const el = $('comboPrompt');
        el.innerHTML = foe.isPlayer ? 'اكسر الإمساك! <b style="color:#ffd54f">خفيف أو صدّ الآن!</b>' : 'اللاعب 2: اكسر الإمساك! <b style="color:#ffd54f">1 أو 0 الآن!</b>';
        el.classList.add('show');
        setTimeout(() => { if (foe.throwWindow <= 0) el.classList.remove('show'); }, 420);
      }
      setTimeout(() => {
        if (phase === 'fight' && !foe.dead && foe.throwBrokenId !== tid && f.pos().distanceTo(foe.pos()) < 3.1)
          dealDamage(foe, f, 11.5, dir, 9.5, { heavy: true, launch: true });
      }, 240);
    } else {
      f.play(f.chainCount === 2 ? 'kick' : 'punch', false, 1.8);
      setTimeout(() => {
        if (phase === 'fight' && !foe.dead && f.pos().distanceTo(foe.pos()) < 2.9)
          dealDamage(foe, f, 7.2, dir, 3.6);
      }, 150);
    }
    spawnParticles(f.handPos(), f.def.color, 12, 2, 0.35, 1.4, -1);
    return;
  }
  const to = foe.chestPos().sub(f.handPos());
  const dist = to.length(); to.normalize();
  // lead the target slightly
  to.add(foe.vel.clone().multiplyScalar(clamp(dist / 26, 0, 0.4) * 0.55)).normalize();
  f.facing = Math.atan2(to.x, to.z);
  f.play(f.def.id === 'earth' ? 'throw' : f.def.id === 'air' ? 'kick' : 'punch', false, 1.65);
  audio.throwEl(f.def.id, finisher, panOf(f));
  const speed = { water: 27, earth: 21, fire: 24, air: 32, spirit: 29 }[f.def.id];
  const dmg = { water: 7.5, earth: 10.5, fire: 9, air: 6.5, spirit: 8 }[f.def.id];
  if (finisher) {
    announce(f.isPlayer ? 'ضربة ختامية!' : 'ضربة ختامية من الخصم!', 750, f.def.colorCss);
  }
  if (f.isPlayer) habits.projectile = Math.min(8, habits.projectile + 1);
  spawnProjectile(f, to, { dmg: finisher ? dmg * 1.75 : dmg, speed: finisher ? speed * 1.12 : speed, knock: finisher ? 7.5 : f.def.id === 'earth' ? 4.6 : 2.6, big: finisher,
    elOverride: f.isBoss && bossPhase2 ? bossCycleEl : undefined });
  spawnParticles(f.handPos(), f.def.color, 14, 2.2, 0.4, 1.6, -1);
}
function castHeavy(f: Fighter, foe: Fighter) {
  if (f.isPlayer) rivalSession.heavy = (rivalSession.heavy || 0) + 1;
  if (f.cooldowns.heavy > 0 || f.stun > 0 || f.frozenTime > 0 || f.dead || f.castLock > 0 || f.energy < 18) {
    if (f.isPlayer && f.energy < 18 && f.cooldowns.heavy <= 0) announce('تحتاج طاقة!', 600, '#ffccbc');
    return;
  }
  if (f.isPlayer) trialEvent('heavy');
  f.energy -= 18;
  f.cooldowns.heavy = 3.4; f.castLock = 0.5;
  if (f.isPlayer) trainInfo.lastMove = f.def.heavyName;
  const to = foe.chestPos().sub(f.handPos()); to.y = 0; to.normalize();
  f.facing = Math.atan2(to.x, to.z);
  if (Math.random() < 0.55) bark(f, 'exert');
  audio.play(f.def.id === 'water' ? 'waveCast' : f.def.id === 'earth' ? 'throwEarth' : f.def.id === 'fire' ? 'throwFire' : f.def.id === 'spirit' ? 'vacuum' : 'vortex', { big: true, pan: panOf(f) });
  if (f.def.id === 'water') {
    f.play('push', false, 1.25);
    const from = f.pos().clone().add(new THREE.Vector3(to.x * 1.1, 1, to.z * 1.1));
    spawnProjectile(f, to, { dmg: 13, speed: 17, knock: 10.5, big: true, kind: 'wave', radius: 1.5, from });
    arenaReact(f.pos(), 'water', true);
  } else if (f.def.id === 'earth') {
    f.play('kick', false, 1.1);
    const targetPos = foe.pos().clone().add(foe.vel.clone().multiplyScalar(0.32));
    spawnEruption(f, targetPos, 17, 2.9, 0.55);
    shake = Math.max(shake, 0.22);
  } else if (f.def.id === 'fire') {
    f.play('throw', false, 1.15);
    spawnProjectile(f, to.clone().setY(0.06).normalize(), { dmg: 16, speed: 15.5, knock: 6.5, big: true, kind: 'explosive', radius: 1 });
  } else if (f.def.id === 'spirit') {
    // purifying wave: wide spirit orb that strips status on hit
    f.play('push', false, 1.25);
    const from = f.pos().clone().add(new THREE.Vector3(to.x * 1.1, 1.15, to.z * 1.1));
    spawnProjectile(f, to, { dmg: 14, speed: 18, knock: 8.5, big: true, kind: 'wave', radius: 1.45, from });
    spawnRing(f.pos(), 0xb388ff, 4.2, 0.55, 0.35);
    arenaReact(f.pos(), 'spirit', true);
  } else {
    f.play('combo', false, 1.3);
    const mesh = makeTornado();
    const from = f.pos().clone().add(new THREE.Vector3(to.x * 1.4, 0, to.z * 1.4));
    mesh.position.copy(from); scene.add(mesh);
    projectiles.push({ mesh, vel: to.multiplyScalar(10.5), owner: f, el: 'air', dmg: 4.2, knock: 2.2, life: 2.6, radius: 2, kind: 'tornado', tick: 0, pull: true });
    arenaReact(f.pos(), 'air', true);
  }
  updateHUD();
}
function castSpecial(f: Fighter, foe: Fighter) {
  if (f.isPlayer) rivalSession.special = (rivalSession.special || 0) + 1;
  // Light, Light, Special = sub-bending combo
  if (f.chainCount >= 2 && f.chainTimer > 0 && f.cooldowns.sub <= 0) { castSubBending(f, foe); return; }
  if (f.cooldowns.special > 0 || f.stun > 0 || f.frozenTime > 0 || f.dead || f.castLock > 0 || f.energy < (f.loadSpec === 'B' ? 24 : 30)) {
    if (f.isPlayer && f.energy < (f.loadSpec === 'B' ? 24 : 30) && f.cooldowns.special <= 0) announce(`المهارة الخاصة تحتاج ${f.loadSpec === 'B' ? 24 : 30} طاقة!`, 700, '#ffccbc');
    return;
  }
  const specB = f.loadSpec === 'B';
  f.energy -= specB ? 24 : 30; f.cooldowns.special = specB ? 8.5 : 6.5; f.castLock = specB ? 0.32 : 0.45;
  f.variantDmg = specB ? 0.78 : 1; f.variantUntil = performance.now() / 1000 + 2.2;
  if (f.isPlayer) { matchStats.shots++; trainInfo.lastMove = 'مهارة خاصة'; trialEvent('special'); }
  const to = foe.pos().clone().sub(f.pos()).setY(0).normalize();
  f.facing = Math.atan2(to.x, to.z);
  if (Math.random() < 0.6) bark(f, 'exert');
  audio.play(f.def.id === 'water' ? 'iceCast' : f.def.id === 'earth' ? 'armorUp' : f.def.id === 'fire' ? 'meteorFall' : f.def.id === 'spirit' ? 'vacuum' : 'vortex', { big: true, pan: panOf(f) });
  if (f.def.id === 'water') {
    f.play('push', false, 1.3);
    announce(f.isPlayer ? 'أشواك الجليد!' : 'أشواك جليد الخصم!', 800, '#81d4fa');
    spawnEruption(f, foe.pos().clone().add(foe.vel.clone().multiplyScalar(0.3)), 13, 2.5, 0.5, true);
  } else if (f.def.id === 'earth') {
    f.play('block', false, 1.1);
    f.armorTime = specB ? 3.1 : 4.2;
    announce(f.isPlayer ? 'درع الصخر!' : 'درع صخر الخصم!', 800, '#aed581');
    spawnRing(f.pos(), 0x8bc34a, 3.4, 0.6, 0.3);
    spawnParticles(f.chestPos(), 0x8d6e63, 46, 3.4, 0.9, 4.2, -3, 1.7);
    arenaReact(f.pos(), 'earth', true);
  } else if (f.def.id === 'fire') {
    f.play('throw', false, 1.05);
    announce(f.isPlayer ? 'نيزك ناري!' : 'نيزك الخصم!', 800, '#ff8a65');
    const targetPos = foe.pos().clone().add(foe.vel.clone().multiplyScalar(0.42));
    spawnEruption(f, targetPos, 18, 3.3, 0.85);
    const meteor = makeProjectileMesh('fire', true);
    meteor.scale.setScalar(1.7);
    meteor.position.copy(targetPos).add(new THREE.Vector3(-7, 13, -5));
    scene.add(meteor);
    const t0 = performance.now();
    const fall = () => {
      const k = (performance.now() - t0) / 780;
      if (k >= 1 || phase !== 'fight') { releaseProjectileMesh(meteor); return; }
      meteor.position.lerpVectors(targetPos.clone().add(new THREE.Vector3(-7, 13, -5)), targetPos.clone().setY(0.7), k * k);
      meteor.rotation.x += 0.3; meteor.rotation.y += 0.22;
      spawnParticles(meteor.position, 0xff7043, 5, 1.6, 0.55, 1.2, 0.5);
      requestAnimationFrame(fall);
    };
    fall();
  } else if (f.def.id === 'spirit') {
    f.play('push', false, 1.35);
    announce(f.isPlayer ? 'سلاسل الأرواح!' : 'سلاسل أرواح الخصم!', 800, '#d1c4e9');
    spawnEruption(f, foe.pos().clone().add(foe.vel.clone().multiplyScalar(0.3)), 13.5, 2.7, 0.5, true);
    arenaReact(foe.pos(), 'spirit', true);
  } else {
    f.play('combo', false, 1.35);
    announce(f.isPlayer ? 'دوّامة الرفع!' : 'دوّامة الخصم!', 800, '#fff59d');
    const dist = f.pos().distanceTo(foe.pos());
    if (dist < 8 && !foe.dead) {
      const pull = f.pos().clone().sub(foe.pos()).setY(0).normalize();
      foe.vel.x += pull.x * 5.5; foe.vel.z += pull.z * 5.5;
      foe.vy = Math.max(foe.vy, 9.2); foe.grounded = false;
      const torn = makeTornado();
      torn.position.copy(foe.pos()); scene.add(torn);
      const t0 = performance.now();
      const spin = () => {
        const k = (performance.now() - t0) / 900;
        if (k >= 1) { releaseProjectileMesh(torn); return; }
        torn.rotation.y += 0.55;
        torn.position.set(foe.pos().x, foe.pos().y, foe.pos().z);
        requestAnimationFrame(spin);
      };
      spin();
      setTimeout(() => { if (phase === 'fight' && !foe.dead) dealDamage(foe, f, 9.5, to, 3.2, { heavy: true }); }, 240);
    } else {
      const mesh = makeTornado();
      mesh.position.copy(f.pos().clone().add(new THREE.Vector3(to.x * 1.5, 0, to.z * 1.5)));
      scene.add(mesh);
      projectiles.push({ mesh, vel: to.multiplyScalar(12.5), owner: f, el: 'air', dmg: 5, knock: 3, life: 2.8, radius: 2.3, kind: 'tornado', tick: 0, pull: true });
    }
    arenaReact(f.pos(), 'air', true);
  }
  updateHUD();
}

/* ================= Sub-bending combos (Round 6) =================
   Sequence: Light, Light, then Special within the chain window (forgiving
   2.2s) unleashes the sub-bending instead of the normal special.
   Earth->metal, Water->ice prison, Fire->lightning, Air->vacuum. */
const SUB: Record<ElementId, { name: string; desc: string; color: string }> = {
  earth: { name: 'تسخير الحديد', desc: 'وابل شفرات معدنية ثم كابل يسحب الخصم إليك', color: '#cfd8dc' },
  water: { name: 'تسخير الجليد', desc: 'سجن جليدي يجمّد الخصم لحظة (ينكسر بالضرر)', color: '#b3e5fc' },
  fire: { name: 'تسخير البرق', desc: 'صاعقة خاطفة تشلّ الخصم لحظة', color: '#e3f2fd' },
  air: { name: 'تسخير الفراغ', desc: 'كرة فراغ تسحب الخصم وتستنزفه', color: '#fff9c4' },
  spirit: { name: 'إسقاط الروح', desc: 'إسقاطك الروحي ينتقل خلف الخصم ويضرب مطهّراً حالاته', color: '#d1c4e9' },
};
const SUB_COST = 45;
function showComboPrompt(f: Fighter) {
  if (!f.isPlayer && mode !== 'versus') return;
  if (settings.fightText === 'hidden') return;
  if (settings.fightText === 'minimal') $('announce').classList.remove('show'); // one slim line at a time
  const el = $('comboPrompt');
  if (!el) return;
  el.innerHTML = `${f.isPlayer ? '' : 'اللاعب 2: '}خاص الآن = <b style="color:${SUB[f.def.id].color}">${SUB[f.def.id].name}!</b>`;
  el.classList.add('show');
  clearTimeout((showComboPrompt as unknown as { t: number }).t);
  (showComboPrompt as unknown as { t: number }).t = window.setTimeout(() => el.classList.remove('show'), 2200);
}
function castSubBending(f: Fighter, foe: Fighter): boolean {
  if (f.isPlayer) rivalSession.sub = (rivalSession.sub || 0) + 1;
  if (f.cooldowns.sub > 0 || f.stun > 0 || f.frozenTime > 0 || f.dead || f.castLock > 0 || f.energy < (f.loadSub === 'B' ? 38 : SUB_COST)) {
    if (f.isPlayer && f.cooldowns.sub > 0) announce('التسخير الفرعي يحتاج وقتاً للشحن!', 700, '#ffccbc');
    else if (f.isPlayer && f.energy < (f.loadSub === 'B' ? 38 : SUB_COST)) announce(`التسخير الفرعي يحتاج ${f.loadSub === 'B' ? 38 : SUB_COST} طاقة!`, 700, '#ffccbc');
    return false;
  }
  const subB = f.loadSub === 'B';
  f.energy -= subB ? 38 : SUB_COST;
  f.cooldowns.sub = subB ? 7 : 9;
  f.variantDmg = subB ? 0.8 : 1; f.variantUntil = performance.now() / 1000 + 2.6;
  f.cooldowns.special = Math.max(f.cooldowns.special, 2.2);
  f.castLock = 0.55;
  f.chainCount = 0; f.chainTimer = 0;
  if (f.isPlayer) { matchStats.shots++; trainInfo.lastMove = SUB[f.def.id].name; unlockAchievement('subBend'); $('comboPrompt')?.classList.remove('show'); missionEvent('subBend', 1, f.def.id); trialEvent('sub'); }
  const to = foe.pos().clone().sub(f.pos()).setY(0).normalize();
  f.facing = Math.atan2(to.x, to.z);
  announce(`${SUB[f.def.id].name}!`, 1050, SUB[f.def.id].color);
  shake = Math.max(shake, 0.32);
  if (f.def.id === 'earth') {
    // METAL: blade volley + cable pull
    f.play('combo', false, 1.45);
    audio.play('metalZing', { pan: panOf(f) });
    spawnDebris(f.handPos(), 'metal', 10, 3);
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        if (phase !== 'fight' || f.dead || foe.dead) return;
        const dir = foe.chestPos().sub(f.handPos());
        dir.x += rand(-0.05, 0.05); dir.y += rand(-0.02, 0.05); dir.z += rand(-0.05, 0.05);
        dir.normalize();
        spawnProjectile(f, dir, { dmg: 5.6, speed: 34, knock: 2.2, kind: 'metal', radius: 0.5 });
        audio.play('metalZing', { pan: panOf(f), vol: 0.8 });
      }, i * 95);
    }
    setTimeout(() => {
      if (phase !== 'fight' || f.dead || foe.dead) return;
      const d = f.pos().distanceTo(foe.pos());
      if (d < 13 && foe.invuln <= 0) {
        const pull = f.pos().clone().sub(foe.pos()).setY(0).normalize();
        const strength = foe.blocking ? 2.2 : 7.5;
        foe.vel.x += pull.x * strength; foe.vel.z += pull.z * strength;
        spawnParticles(foe.chestPos(), 0xffd54f, 22, 4.5, 0.5, 2.6, -4);
        audio.play('cableWhip', { pan: panOf(foe) });
      }
    }, 560);
    arenaReact(f.pos(), 'earth', true);
  } else if (f.def.id === 'water') {
    // ICE PRISON: freeze briefly, breaks on damage, block resists
    f.play('push', false, 1.35);
    audio.play('iceFreeze', { pan: panOf(foe) });
    const dist = f.pos().distanceTo(foe.pos());
    spawnSpikes(foe.pos(), 'water', 2.1, 11);
    spawnImpact(foe.chestPos(), 'water', true, 'ice');
    arenaReact(foe.pos(), 'water', true);
    if (dist < 15.5 && foe.invuln <= 0 && !foe.dead) {
      if (foe.blocking) {
        dealDamage(foe, f, 8, to, 3.5, { fx: 'ice', src: 'ice' });
        announce(foe.isPlayer ? 'صددت سجن الجليد!' : 'الخصم صدّ الجليد!', 750, '#b3e5fc');
      } else {
        const resist = foe.subResist > 0 ? 0.45 : 1;
        foe.frozenTime = Math.max(foe.frozenTime, 1.45 * resist);
        foe.subResist = 6;
        foe.vel.x *= 0.15; foe.vel.z *= 0.15;
        dealDamage(foe, f, 12.5, to, 1.2, { heavy: true, fx: 'ice', src: 'ice' });
        // dealDamage may shatter it instantly if dmg>5 — re-apply freeze after
        if (!foe.dead) foe.frozenTime = Math.max(foe.frozenTime, 1.45 * resist);
      }
    }
  } else if (f.def.id === 'fire') {
    // LIGHTNING: charge then instant arc, brief stun, dash/invuln dodges
    f.play('combo', false, 1.15);
    audio.play('lightningCharge', { pan: panOf(f) });
    spawnParticles(f.handPos(), 0x90caf9, 26, 2.4, 0.5, 2.2, -0.5, 1.3);
    setTimeout(() => {
      if (phase !== 'fight' || f.dead) return;
      const from = f.handPos();
      const targetPos = foe.chestPos();
      spawnLightning(from, targetPos);
      audio.play('thunder', { pan: panOf(foe) });
      shake = Math.max(shake, 0.55);
      flashScreen(0.34);
      const dist = f.pos().distanceTo(foe.pos());
      if (dist < 16 && foe.invuln <= 0 && !foe.dead) {
        const wasBlocking = foe.blocking;
        dealDamage(foe, f, 19, to, 5.5, { heavy: true, fx: 'fire', src: 'lightning' });
        if (!wasBlocking && !foe.dead) {
          const resist = foe.subResist > 0 ? 0.45 : 1;
          foe.stun = Math.max(foe.stun, 0.75 * resist);
          foe.subResist = 6;
        }
        spawnDecal(foe.pos(), 'fire', 3.2);
      } else {
        announce(foe.isPlayer ? 'تفاديت البرق!' : 'البرق أخطأ الخصم!', 700, '#e3f2fd');
      }
    }, 340);
  } else if (f.def.id === 'spirit') {
    // SPIRIT PROJECTION: ghost dash through the foe, strike from behind
    f.play('combo', false, 1.5);
    audio.play('vacuum', { pan: panOf(f) });
    const startPos = f.pos().clone();
    spawnParticles(f.chestPos(), 0xb388ff, 44, 4.5, 0.8, 3.6, -0.6, 1.7);
    spawnRing(f.pos(), 0x64ffda, 4.6, 0.5, 0.3);
    const dist = f.pos().distanceTo(foe.pos());
    setTimeout(() => {
      if (phase !== 'fight' || f.dead || foe.dead) return;
      const behind = foe.pos().clone().add(foe.pos().clone().sub(startPos).setY(0).normalize().multiplyScalar(1.7));
      behind.x = clamp(behind.x, -ARENA_R + 1, ARENA_R - 1); behind.z = clamp(behind.z, -ARENA_R + 1, ARENA_R - 1);
      f.group.position.set(behind.x, f.group.position.y, behind.z);
      f.vel.set(0, 0, 0); f.invuln = Math.max(f.invuln, 0.35);
      const dir = foe.pos().clone().sub(f.pos()).setY(0).normalize();
      f.facing = Math.atan2(dir.x, dir.z);
      spawnParticles(f.chestPos(), 0x64ffda, 44, 4.5, 0.8, 3.6, -0.6, 1.7);
      spawnRing(f.pos(), 0xb388ff, 4.6, 0.5, 0.3);
      audio.play('parry', { pan: panOf(foe), big: true });
      if (dist < 16 && foe.invuln <= 0) {
        const wasBlocking = foe.blocking;
        dealDamage(foe, f, 17, dir, 6.5, { heavy: true, fx: 'spirit', src: 'spirit' });
        if (!wasBlocking && !foe.dead) { const resist = foe.subResist > 0 ? 0.45 : 1; foe.stun = Math.max(foe.stun, 0.55 * resist); foe.subResist = 6; }
      } else announce(foe.isPlayer ? 'تفاديت إسقاط الروح!' : 'إسقاط الروح أخطأ!', 700, '#d1c4e9');
      arenaReact(f.pos(), 'spirit', true);
    }, 260);
  } else {
    // VACUUM: travelling sphere that pulls and drains
    f.play('combo', false, 1.4);
    audio.play('vacuum', { pan: panOf(f) });
    const from = f.pos().clone().add(new THREE.Vector3(to.x * 1.6, 1.35, to.z * 1.6));
    spawnProjectile(f, to.clone(), { dmg: 3.8, speed: 11.5, knock: 1.4, kind: 'vacuum', radius: 2.5, pull: true, from, life: 2.4 });
    spawnRing(f.pos(), 0xfff59d, 4.6, 0.55, 0.4);
    arenaReact(f.pos(), 'air', true);
  }
  updateHUD();
  return true;
}


/* ================= Round 19: fusion ultimates =================
   When the ultimate is ready (100 energy) AND sub-bending is off cooldown,
   pressing ultimate unleashes a fusion finisher named for the element pair
   (attacker + foe), costing both: all energy + the sub-bending cooldown.
   Telegraphed eruption circles of both elements + alternating volley.
   Online-compatible: the guest still sends the plain 'ult' action and the
   host resolves fusion, so old clients never see a new message type. */
const FUSION_NAMES: Record<string, string> = {
  'earth+water': 'طوفان الطين الملكي', 'fire+water': 'انفجار البخار الأعظم',
  'air+water': 'إعصار المدّ السماوي', 'earth+fire': 'بركان الصخر المنصهر',
  'air+earth': 'عاصفة الرمال الجبلية', 'air+fire': 'إعصار اللهب الجهنمي',
  'spirit+water': 'مدّ الأرواح المطهّر', 'earth+spirit': 'جبل الأرواح الخالد',
  'fire+spirit': 'لهب الروح الأبدي', 'air+spirit': 'ريح الأرواح الحرة',
};
function fusionName(a: ElementId, b: ElementId): string {
  if (a === b) return a === 'spirit' ? 'تجلّي الروحين' : `مرآة ${ELEMENTS[a].ar} المطلقة`;
  return FUSION_NAMES[[a, b].sort().join('+')] ?? 'اندماج العناصر';
}
const fusionReady = (f: Fighter) => f.energy >= 100 && f.cooldowns.sub <= 0 && !f.dead;
let fusionPromptShown = false;
function castFusion(f: Fighter, foe: Fighter) {
  const name = fusionName(f.def.id, foe.def.id);
  f.energy = 0;
  f.cooldowns.sub = f.loadSub === 'B' ? 8 : 10; // costs the sub-bending too (R20: slightly longer, fusion was chaining too fast)
  f.avatarState = 6; f.castLock = 1.4; f.invuln = 1.4;
  bark(f, 'exert', true);
  f.play('cheer', false, 0.8);
  audio.play('ultSurge', { pan: panOf(f) }); flashScreen(0.55); shake = Math.max(shake, 0.75);
  fovKick = settings.reduceFlash ? 3 : 10;
  if (f.isPlayer) { slowmo = 0.32; slowmoTimer = 0.9; haptic('ult'); trainInfo.lastMove = name; }
  announce(`اندماج: ${name}!`, 1500, '#ffd54f', true);
  spawnRing(f.pos(), f.def.color, 9, 0.95, 0.2);
  spawnRing(f.pos(), foe.def.color, 12, 1.2, 0.35);
  spawnParticles(f.chestPos(), f.def.color, 70, 6.5, 1.2, 6, -1.5, 2);
  spawnParticles(f.chestPos(), foe.def.color, 70, 6.5, 1.2, 6, -1.5, 2);
  /* Telegraph first: alternating-element circles around the foe (~1s warning) */
  const base = foe.pos().clone();
  const offs = [[0, 0], [3.4, 1.7], [-3.4, -1.7], [3.2, -2.5], [-3.2, 2.5]];
  offs.forEach(([ox, oz], i) => {
    const pos = base.clone().add(new THREE.Vector3(ox, 0, oz));
    pos.x = clamp(pos.x, -ARENA_R + 2, ARENA_R - 2);
    pos.z = clamp(pos.z, -ARENA_R + 2, ARENA_R - 2);
    spawnEruption(f, pos, 11.5, 2.8, 1.0 + i * 0.14, i % 2 === 0, i % 2 === 0 ? f.def.id : foe.def.id);
  });
  setTimeout(() => {
    if (phase !== 'fight' || f.dead) return;
    const to = foe.chestPos().sub(f.handPos()); to.normalize();
    f.play('combo', false, 1.25); audio.play('explosion', { pan: panOf(f), vol: 0.8 });
    for (let i = 0; i < 9; i++) {
      setTimeout(() => {
        if (phase !== 'fight' || f.dead) return;
        const spread = to.clone();
        spread.x += rand(-0.15, 0.15); spread.y += rand(-0.04, 0.13); spread.z += rand(-0.15, 0.15);
        const el = i % 2 === 0 ? f.def.id : foe.def.id;
        spawnProjectile(f, spread.normalize(), { dmg: 5.0, speed: 27, knock: 4.6, big: i % 2 === 0, kind: 'ult', elOverride: el });
        audio.throwEl(el, i % 2 === 0, panOf(f));
      }, i * 115);
    }
    arenaReact(f.pos(), f.def.id, true);
    arenaReact(foe.pos(), foe.def.id, true);
  }, 1050);
  updateHUD();
}

function castUltimate(f: Fighter, foe: Fighter, allowFusion = true) {
  if (f.energy < 100 || f.stun > 0 || f.frozenTime > 0 || f.dead || f.castLock > 0) {
    if (f.isPlayer && f.energy < 100) announce('الطاقة غير ممتلئة!', 650, '#ffccbc');
    return;
  }
  /* Fusion finisher: ult ready + sub-bending ready = combined pair ultimate */
  if (allowFusion && fusionReady(f)) { castFusion(f, foe); return; }
  f.energy = 0; f.avatarState = 6; f.castLock = 1.25; f.invuln = 1.25;
  bark(f, 'exert', true);
  f.play('cheer', false, 0.85);
  audio.play('ultSurge', { pan: panOf(f) }); flashScreen(0.5); shake = Math.max(shake, 0.65); fovKick = settings.reduceFlash ? 3 : 9;
  if (f.isPlayer) { slowmo = 0.35; slowmoTimer = 0.85; haptic('ult'); }
  announce(f.def.id === 'spirit' ? (f.isPlayer ? 'تجلي الروح!' : 'تجلي روح الخصم!') : f.isPlayer ? 'حالة الأفاتار!' : 'الخصم في حالة الأفاتار!', 1300, '#b3e5fc');
  spawnRing(f.pos(), 0xffffff, 8, 0.9, 0.2);
  spawnRing(f.pos(), f.def.color, 11, 1.15, 0.35);
  spawnParticles(f.chestPos(), f.def.color, 90, 6.5, 1.2, 6, -1.5, 2);
  spawnParticles(f.chestPos(), 0xffffff, 40, 4.5, 1, 5, -1, 1.6);
  // unleash after transform
  setTimeout(() => {
    if (phase !== 'fight' || f.dead) return;
    const to = foe.chestPos().sub(f.handPos()); to.normalize();
    f.play('combo', false, 1.2); audio.play('explosion', { pan: panOf(f), vol: 0.75 });
    for (let i = 0; i < 7; i++) {
      setTimeout(() => {
        if (phase !== 'fight' || f.dead) return;
        const spread = to.clone();
        spread.x += rand(-0.16, 0.16); spread.y += rand(-0.05, 0.14); spread.z += rand(-0.16, 0.16);
        spawnProjectile(f, spread.normalize(), { dmg: 6.2, speed: 26, knock: 4.4, big: i % 2 === 0, kind: 'ult', elOverride: f.isBoss ? (['water', 'earth', 'fire', 'air'] as ElementId[])[i % 4] : undefined });
        audio.throwEl(f.def.id, i % 2 === 0, panOf(f));
      }, i * 130);
    }
    spawnEruption(f, foe.pos().clone(), 15, 3.6, 0.7);
    arenaReact(f.pos(), f.def.id, true);
  }, 1150);
  updateHUD();
}
function doDash(f: Fighter, dir: THREE.Vector3) {
  if (f.cooldowns.dash > 0 || f.stun > 0 || f.frozenTime > 0 || f.dead || f.stamina < 22) return;
  if (f.isPlayer) trialEvent('dash');
  f.stamina -= 22; f.cooldowns.dash = f.def.id === 'air' ? 0.85 : 1.25;
  if (f.isPlayer) habits.dash = Math.min(8, habits.dash + 0.8);
  f.dashTime = 0.24; f.invuln = Math.max(f.invuln, 0.3);
  f.dashDir.copy(dir).setY(0).normalize();
  if (f.dashDir.lengthSq() < 0.01) f.dashDir.set(Math.sin(f.facing), 0, Math.cos(f.facing));
  f.play('dodge', false, 1.7); audio.dashEl(f.def.id, panOf(f));
  if (f.isPlayer && !settings.reduceFlash) fovKick = Math.max(fovKick, 4.5);
  spawnParticles(f.chestPos(), f.def.color, 20, 2.6, 0.5, 1.8, -1, 1.4);
}
function doJump(f: Fighter) {
  if (f.stun > 0 || f.frozenTime > 0 || f.dead) return;
  if (f.isPlayer) trialEvent('jump');
  const maxJumps = f.def.id === 'air' ? 2 : 1;
  const coyote = performance.now() / 1000 - f.lastGroundedAt < 0.16;
  if (f.grounded || coyote || f.jumps < maxJumps) {
    f.vy = f.jumps === 0 ? 8.6 : 7.6; f.grounded = false; f.jumps++;
    f.play('jump', false, 1.25); audio.play('jump', { pan: panOf(f) });
    spawnRing(f.pos(), f.def.color, 2.2, 0.4, Math.max(0.15, f.pos().y + 0.1));
    spawnParticles(f.pos().clone().add(new THREE.Vector3(0, 0.2, 0)), f.def.soft, 14, 2.6, 0.5, 1.4, -2);
  }
}

/* ================= HUD & flow ================= */
const hudCache: Record<string, string> = {};
function hudSet(key: string, apply: () => void, value: string) {
  if (hudCache[key] === value) return;
  hudCache[key] = value; apply();
}
function updateHUD() {
  if (!player || !enemy) return;
  const hpP = Math.round(clamp(player.hp / player.maxHp * 100, 0, 100));
  const hpE = Math.round(clamp(enemy.hp / enemy.maxHp * 100, 0, 100));
  const enP = Math.round(player.energy), enE = Math.round(enemy.energy);
  const stP = Math.round(player.stamina), stE = Math.round(enemy.stamina);
  hudSet('hpP', () => { $('hpP').style.width = hpP + '%'; $('ghostP').style.width = hpP + '%'; $('hpP').classList.toggle('low', hpP < 28); $('dmgVignette').classList.toggle('lowhp', hpP < 26 && phase === 'fight'); }, String(hpP));
  hudSet('hpE', () => { $('hpE').style.width = hpE + '%'; $('ghostE').style.width = hpE + '%'; $('hpE').classList.toggle('low', hpE < 28); }, String(hpE));
  hudSet('enP', () => { $('enP').style.width = enP + '%'; $('enP').classList.toggle('full', enP >= 100); $('btnUlt').classList.toggle('ultReady', enP >= 100); }, String(enP));
  hudSet('enE', () => { $('enE').style.width = enE + '%'; $('enE').classList.toggle('full', enE >= 100); }, String(enE));
  hudSet('stP', () => { $('stP').style.width = stP + '%'; }, String(stP));
  hudSet('stE', () => { $('stE').style.width = stE + '%'; }, String(stE));
  const tSec = Math.max(0, Math.ceil(timer));
  hudSet('timer', () => { $('timer').textContent = String(tSec); $('timer').style.color = tSec < 11 ? '#ff5252' : '#fff'; }, String(tSec));
  const label = mode === 'coop' ? 'تعاون ضد زعيم' : mode === 'weekly' ? `حدث الأسبوع • الجولة ${round}` : mode === 'daily' ? 'تحدي اليوم' : mode === 'training' ? 'تدريب' : mode === 'tower' ? `البرج • طابق ${towerFloor}` : mode === 'survival' ? `موجة ${survivalWave}` : mode === 'story' ? storyStageLabel() : mode === 'versus' ? `لاعبان • الجولة ${round}` : mode === 'online' ? `أونلاين • الجولة ${round}` : `الجولة ${round}`;
  hudSet('roundLabel', () => { $('roundLabel').textContent = label; }, label);
  hudSet('pips', () => {
    document.querySelectorAll('#pipsP .pip').forEach((p, i) => p.classList.toggle('won', i < winsP));
    document.querySelectorAll('#pipsE .pip').forEach((p, i) => p.classList.toggle('won', i < winsE));
  }, `${winsP}-${winsE}`);
  if (mode === 'coop' && ally) {
    const allyF = ally;
    const aHp = Math.round(clamp(allyF.hp / allyF.maxHp * 100, 0, 100));
    const downTxt = coop.downWho ? ` • إنعاش ${Math.ceil(coop.bleed)}ث${coop.channel > 0 ? ` (${Math.round(coop.channel / 2.5 * 100)}٪)` : ''}` : '';
    hudSet('allyHud', () => {
      $('allyHp').style.width = aHp + '%';
      $('allyHud').classList.toggle('down', !!coop.downWho);
      $('allyName').textContent = `اللاعب 2 • ${ELEMENTS[allyEl].title}${allyF.dead && !coop.downWho ? ' • ساقط' : ''}${downTxt}`;
    }, `${aHp}|${downTxt}|${allyF.dead}`);
  }
  const fusionNow = phase === 'fight' && fusionReady(player) && mode !== 'versus';
  if (fusionNow && !fusionPromptShown) {
    fusionPromptShown = true;
    if (settings.fightText !== 'hidden')
      announce(`الاندماج جاهز: «${fusionName(playerEl, enemyEl)}» — اضغط أفاتار!`, 1500, '#ffd54f');
  } else if (!fusionNow) fusionPromptShown = false;
  $('btnUlt').classList.toggle('fusionReady', fusionNow);
  const cdKey = `${player.cooldowns.heavy > 0 || enP < 18}|${player.cooldowns.light > 0}|${player.cooldowns.dash > 0}|${player.cooldowns.special > 0 || enP < 30}|${player.cooldowns.sub > 0}`;
  hudSet('cds', () => {
    $('btnHeavy').classList.toggle('cd', player!.cooldowns.heavy > 0 || player!.energy < 18);
    $('btnLight').classList.toggle('cd', player!.cooldowns.light > 0);
    $('btnDash').classList.toggle('cd', player!.cooldowns.dash > 0);
    $('btnSpecial').classList.toggle('cd', player!.cooldowns.special > 0 || player!.energy < 30);
  }, cdKey);
}
function onKO(loser: Fighter, winner: Fighter) {
  if (phase !== 'fight') return;
  if (mode === 'coop' && ally && loser !== enemy) {
    // teammate down: reviveable for 20s while the mate still stands
    loser.dead = true; loser.play('death', false, 0.92); loser.blocking = false;
    const mate = loser === player ? ally : player;
    audio.play('koBoom', { pan: panOf(loser) }); shake = Math.max(shake, 0.5);
    spawnRing(loser.pos(), 0xff8a80, 6, 0.8, 0.25);
    if (mate && !mate.dead) {
      coop.downWho = loser; coop.bleed = 20; coop.channel = 0;
      announce(loser === player ? 'سقطت! صاحبك يقدر ينعشك — اقترب منه' : 'سقط صاحبك! اقترب منه لإنعاشه', 1900, '#ffab91', true);
      updateHUD(); return;
    }
    winsE = 2; phase = 'roundEnd'; phaseTimer = 2.6;
    announce('سقط الفريق… الزعيم انتصر', 1900, '#ff8a80', true);
    updateHUD(); return;
  }
  if (mode === 'coop' && loser === enemy) {
    loser.dead = true; loser.play('death', false, 0.92);
    slowmo = 0.28; slowmoTimer = 1.5; shake = Math.max(shake, 0.9); hitstop = 0.12;
    flashScreen(0.4); audio.play('koBoom', { pan: panOf(loser) });
    announcer('المذيع: الضربة القاضية!', 'annKO'); haptic('ko');
    spawnRing(loser.pos(), 0xffd54f, 10, 1, 0.25);
    spawnParticles(loser.chestPos(), 0xffd54f, 90, 7, 1.2, 6, -4);
    winsP = 2; phase = 'roundEnd'; phaseTimer = 2.8;
    announce('سقط سيد العناصر! انتصر الفريق!', 2100, '#ffd54f', true);
    updateHUD(); return;
  }
  loser.dead = true; loser.play('death', false, 0.92);
  setTimeout(() => { if (!winner.dead) bark(winner, 'victory', true); }, 650);
  if (winner.isPlayer && winner.avatarState > 0) unlockAchievement('avatarKO');
  slowmo = 0.28; slowmoTimer = 1.5; shake = Math.max(shake, 0.9); hitstop = 0.12;
  flashScreen(0.4); audio.play('koBoom', { pan: panOf(loser) });
  if (mode !== 'training') announcer('المذيع: الضربة القاضية!', 'annKO');
  spawnRing(loser.pos(), winner.def.color, 9, 1, 0.25);
  spawnParticles(loser.chestPos(), winner.def.color, 80, 7, 1.2, 6, -4);
  arenaReact(loser.pos(), winner.def.id, true);
  if (mode === 'bossrush' && winner.isPlayer) {
    announce(rushStage >= RUSH_STAGES.length ? 'سقط آخر الزعماء!' : `سقط ${RUSH_STAGES[rushStage - 1].label}!`, 1500, '#ffd54f', true);
    winsP = 1;
    phase = 'roundEnd'; phaseTimer = 2.4;
    updateHUD();
    return;
  }
  if (mode === 'tower' && winner.isPlayer) {
    announce(towerInfo(towerFloor).boss ? `سقط زعيم الطابق ${towerFloor}!` : `سقط حارس الطابق ${towerFloor}!`, 1500, '#ffd54f', true);
    winsP = 1;
    phase = 'roundEnd'; phaseTimer = 2.4;
    updateHUD();
    return;
  }
  if (mode === 'survival' && winner.isPlayer) {
    announce(`الموجة ${survivalWave} سقطت!`, 1500, '#ffd54f', true);
    survivalWave++;
    phase = 'roundEnd'; phaseTimer = 2.4;
    updateHUD();
    return;
  }
  if (mode === 'training' || mode === 'trials') {
    announce('أُسقط الدمية!', 1200, '#ffd54f');
    setTimeout(() => { if (enemy && (mode === 'training' || mode === 'trials')) { enemy.reset(enemy.pos().x, enemy.pos().z, enemy.facing); enemy.energy = 0; updateHUD(); } }, 1700);
    phase = 'fight'; return;
  }
  phase = 'roundEnd'; phaseTimer = 2.6;
  if (winner.isPlayer) winsP++; else winsE++;
  announce(mode === 'versus' ? (winner.isPlayer ? 'فاز اللاعب 1 بالجولة!' : 'فاز اللاعب 2 بالجولة!')
    : loser.isPlayer ? 'سقطت!' : 'الضربة القاضية!', 1900, loser.isPlayer && mode !== 'versus' ? '#ff8a80' : '#ffd54f', true);
  // victory pose moment while the camera pushes in (slow-mo already running)
  setTimeout(() => {
    if (phase === 'roundEnd' && !winner.dead) {
      winner.play('cheer', false, 0.95);
      spawnRing(winner.pos(), 0xffd54f, 5.5, 0.8, 0.3);
      spawnParticles(winner.chestPos(), winner.def.color, 46, 4.5, 1.1, 6, -2.5);
    }
  }, 950);
  updateHUD();
}
function endRoundByTime() {
  if (!player || !enemy || phase !== 'fight') return;
  if (mode === 'coop' && ally) {
    const teamFrac = (Math.max(0, player.hp) / player.maxHp + Math.max(0, ally.hp) / ally.maxHp) / 2;
    const bossFrac = enemy.hp / enemy.maxHp;
    if (teamFrac >= bossFrac) onKO(enemy, player); else { winsE = 2; phase = 'roundEnd'; phaseTimer = 2.4; announce('انتهى الوقت — الزعيم صمد', 1700, '#ff8a80', true); }
    return;
  }
  const pFrac = player.hp / player.maxHp, eFrac = enemy.hp / enemy.maxHp;
  if (Math.abs(pFrac - eFrac) < 0.001) { announce('تعادل!', 1600, '#fff', true); phase = 'roundEnd'; phaseTimer = 2.2; return; }
  onKO(pFrac < eFrac ? player : enemy, pFrac < eFrac ? enemy : player);
}
/* ================= VS screen (Round 8 cinematic) ================= */
let vsT = 0;
let vsResolve: (() => void) | null = null;
let vsTimeout = 0;
function skipVS() {
  if (phase !== 'vs' || !vsResolve) return;
  clearTimeout(vsTimeout);
  $('vsOverlay').classList.add('hidden');
  $('hud').classList.remove('hidden'); $('touch').classList.remove('hidden');
  $('vsOverlay').classList.remove('show');
  const done = vsResolve; vsResolve = null;
  done();
}
function showVS(): Promise<void> {
  return new Promise(resolve => {
    if (!player || !enemy) { resolve(); return; }
    vsResolve = resolve; vsT = 0;
    phase = 'vs';
    $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
    // player on the right, enemy on the left — matching the RTL name panels;
    // narrower gap in portrait so both fighters stay in frame
    const gap = innerWidth < innerHeight ? 2.1 : 3.6;
    player.reset(gap, mode === 'coop' ? -1.6 : 0, -Math.PI / 2);
    enemy.reset(-gap, 0, Math.PI / 2);
    if (mode === 'coop' && ally) ally.reset(gap, 1.6, -Math.PI / 2);
    const pers = PERSONALITY[enemyEl];
    const side = (sideId: string, emblemId: string, nameId: string, roleId: string, el: ElementId, name: string, role: string) => {
      const s = $(sideId);
      s.style.setProperty('--vc', elCss(el) + '66');
      s.style.setProperty('--vc2', elCss(el));
      $(emblemId).innerHTML = ELEMENTS[el].icon;
      $(nameId).textContent = name;
      $(nameId).style.color = elCss(el);
      $(roleId).textContent = role;
    };
    side('vsSideP', 'vsEmblemP', 'vsNameP', 'vsRoleP', playerEl,
      mode === 'versus' ? `اللاعب 1 • ${ELEMENTS[playerEl].title}` : mode === 'coop' ? `الفريق • ${ELEMENTS[playerEl].title} + ${ELEMENTS[allyEl].title}` : `أنت • ${ELEMENTS[playerEl].title}`,
      mode === 'versus' ? 'WASD + J/K/I/L أو يد التحكم 1' : mode === 'online' ? (online.isHost ? 'المضيف • غرفة ' + online.code : 'الضيف • غرفة ' + online.code) : `${ELEMENTS[playerEl].role} • ${masteryTitle(playerEl)}`);
    side('vsSideE', 'vsEmblemE', 'vsNameE', 'vsRoleE', enemyEl,
      mode === 'versus' ? `اللاعب 2 • ${ELEMENTS[enemyEl].title}`
        : mode === 'online' ? `صديقك • ${ELEMENTS[enemyEl].title}`
        : enemy.isBoss ? 'سيد العناصر الأربعة' : mode === 'weekly' ? `${ELEMENTS[enemyEl].title} • حدث الأسبوع` : ELEMENTS[enemyEl].title,
      mode === 'versus' ? 'الأسهم + 1/2/3/0 أو يد التحكم 2'
        : mode === 'online' ? 'مباراة عبر الإنترنت — الأفضل من 3 جولات'
        : enemy.isBoss ? 'يتحكم في العناصر الأربعة كلها' : `${pers.name} — ${pers.desc}`);
    $('vsArena').textContent = MAP_INFO[currentMap].ar + (mode === 'duel' || mode === 'daily' ? ` • ${rankLabel()}` : '') + ` • تجهيزك خاص ${player.loadSpec} / فرعي ${player.loadSub}`;
    $('vsSub').textContent = mode === 'story' ? `القصة • ${storyStageLabel()}${storyChapter >= 2 ? ' • ' + STORY_MOD_INFO[storyModifier].label : ''}`
      : mode === 'bossrush' ? `سباق الزعماء • المرحلة ${rushStage}/${RUSH_STAGES.length}${runMod.name ? ' • ' + runMod.name : ''}`
      : mode === 'tower' ? `برج العناصر • الطابق ${towerFloor}${towerInfo(towerFloor).boss ? ' • زعيم!' : ''} • ${TOWER_MOD_AR[towerInfo(towerFloor).mod]}${runMod.name ? ' • ' + runMod.name : ''}`
      : mode === 'survival' ? `البقاء • الموجة ${survivalWave}`
      : mode === 'daily' ? `تحدي اليوم • ${dailyModifier}${seasonalActive ? ' • ' + SEASONAL[seasonalActive].name : ''}`
      : mode === 'coop' ? 'تعاون: لاعبان ضد زعيم بثلاثة أطوار — أنعشا بعضكما'
      : mode === 'weekly' ? `حدث الأسبوع • معدّل ${runMod.name}`
      : mode === 'versus' ? 'لاعبان على نفس الجهاز — الأفضل من 3 جولات'
      : mode === 'online' ? `أونلاين 1 ضد 1 • غرفة ${online.code}${online.pingMs >= 0 ? ' • بينغ ' + online.pingMs + 'ms' : ''}`
      : `مبارزة • ${DIFF[difficulty].label}`;
    const ov = $('vsOverlay');
    ov.classList.remove('hidden');
    requestAnimationFrame(() => ov.classList.add('show'));
    audio.play('roundStart');
    vsTimeout = window.setTimeout(skipVS, 3000);
  });
}
function startRound() {
  if (!player || !enemy) return;
  clearReplayBuffer();
  spawnCrates();
  spawnPillars();
  applyArenaCustom();
  projectiles.forEach(p => releaseProjectileMesh(p.mesh)); projectiles.length = 0;
  eruptions.forEach(e => scene.remove(e.ring)); eruptions.length = 0;
  player.reset(-6.5, mode === 'coop' ? -2.3 : 0, Math.PI / 2);
  enemy.reset(6.5, 0, -Math.PI / 2);
  if (mode === 'coop' && ally) {
    ally.reset(-6.5, 2.3, Math.PI / 2);
    coop.downWho = null; coop.bleed = 0; coop.channel = 0; coop.aggro = null; coop.aggroTimer = 0;
  }
  if (mode === 'training') enemy.energy = 0;
  if (mode === 'tower' && towerCarryHp > 0) player.hp = clamp(towerCarryHp, 1, player.maxHp);
  if (mode === 'bossrush' && rushCarryHp > 0) player.hp = clamp(rushCarryHp, 1, player.maxHp);
  if (runMod.id === 'flood' && (mode === 'bossrush' || mode === 'survival' || mode === 'tower')) player.energy = 100;
  bossPhase2 = false; bossPhase3 = false; bossBarrageTimer = 0; bossCycleTimer = 0;
  if (enemy.isBoss && mode === 'story') enemy.dmgMult = storyChapter === 4 ? 1.58 : storyChapter === 3 ? 1.45 : 1.3;
  timer = mode === 'coop' ? 180 : 99; camYaw = -Math.PI / 2; camPitch = 0.32;
  weatherRoundBoost();
  phase = 'intro'; phaseTimer = 1.7;
  announce(mode === 'coop' ? 'تعاون! اهزما سيد العناصر معاً' : mode === 'weekly' ? 'حدث الأسبوع!' : mode === 'trials' ? (trial.active ? `تجربة: ${trial.active.name}` : 'تجارب الكومبو!') : mode === 'training' ? 'تدرّب بحرية!' : mode === 'bossrush' ? `سباق الزعماء • ${rushStage}/${RUSH_STAGES.length}` : mode === 'tower' ? `برج العناصر • الطابق ${towerFloor}` : mode === 'survival' ? `الموجة ${survivalWave}` : `الجولة ${round}`, 1100, '#fff', true);
  audio.play('roundStart');
  refreshTrainBar();
  if (mode !== 'training') announcer(`المذيع: الجولة ${round}!`, 'annRound');
  setTimeout(() => { if (phase === 'intro') { announce('قاتل!', 750, '#ffd54f', true); if (mode !== 'training') announcer('المذيع: قاتل!', 'annFight'); } }, 1150);
  updateHUD();
}
function fillEndStats() {
  const secs = Math.max(1, Math.round(performance.now() / 1000 - matchStats.startAt));
  const acc = matchStats.shots > 0 ? Math.round(matchStats.hits / matchStats.shots * 100) : 0;
  $('endStats').innerHTML = [
    [Math.round(matchStats.dealt), 'ضرر ألحقته'],
    [matchStats.maxCombo, 'أطول كومبو'],
    [acc + '%', 'دقة الضربات'],
    [`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 'وقت القتال'],
    [styleState.bestGrade, 'درجة الأسلوب'],
  ].map(([v, l]) => `<div class="st"><b>${v}</b><span>${l}</span></div>`).join('');
}
/* Survival boons (Round 12): choose 1 of 3 between waves, roguelite style */
const BOON_POOL: { id: string; name: string; desc: string; icon: string; apply: () => string }[] = [
  { id: 'heal', name: 'شفاء العناصر', desc: 'استعد 45% من صحتك الآن', icon: 'M12 21s-7-4.6-9.5-9C.9 8.9 2.6 5 6.2 5c2.2 0 3.9 1.2 5.8 3.4C13.9 6.2 15.6 5 17.8 5c3.6 0 5.3 3.9 3.7 7C19 16.4 12 21 12 21z',
    apply: () => { if (player) player.hp = clamp(player.hp + player.maxHp * 0.45, 0, player.maxHp); return 'شفاء +45%'; } },
  { id: 'dmg', name: 'قبضة أثقل', desc: 'ضررك +12% لبقية الجولة', icon: 'M13 2L4.5 13.5H11L9.5 22 19 10h-6.5z',
    apply: () => { boons.dmg *= 1.12; return `الضرر الآن ×${boons.dmg.toFixed(2)}`; } },
  { id: 'speed', name: 'خطوات الريح', desc: 'سرعة حركتك +10% لبقية الجولة', icon: 'M3 8h10a3 3 0 1 0-3-3M2 13h14a3 3 0 1 1-3 3M4 18h7',
    apply: () => { boons.speed *= 1.1; return `السرعة الآن ×${boons.speed.toFixed(2)}`; } },
  { id: 'regen', name: 'فيض الطاقة', desc: 'شحن الطاقة أسرع +45% وطاقة ممتلئة الآن', icon: 'M12 2l2.4 6.9L21 11l-6.6 2.1L12 20l-2.4-6.9L3 11l6.6-2.1z',
    apply: () => { boons.regen *= 1.45; if (player) player.energy = 100; return 'طاقة ممتلئة وشحن أسرع'; } },
  { id: 'maxhp', name: 'قلب الجبل', desc: 'صحتك القصوى +18 وشفاء فوري بنفس القدر', icon: 'M12 2l8 3v6c0 5-3.4 8.7-8 11-4.6-2.3-8-6-8-11V5z',
    apply: () => { boons.maxHpBonus += 18; if (player) { player.maxHp += 18; player.hp = clamp(player.hp + 18, 0, player.maxHp); } return 'صحة قصوى +18'; } },
  { id: 'stam', name: 'نَفَس لا ينقطع', desc: 'تحمّل ممتلئ وصدّ أرخص لبقية الجولة', icon: 'M12 2a7 7 0 0 1 7 7c0 2.4-1.2 4.2-2.6 5.7-.9 1-1.4 1.8-1.4 3.3h-6c0-1.5-.5-2.3-1.4-3.3C6.2 13.2 5 11.4 5 9a7 7 0 0 1 7-7zM9 20h6v2H9z',
    apply: () => { if (player) player.stamina = 100; boons.regen *= 1.2; return 'تحمّل ممتلئ'; } },
];
function showBoonChoice(done: () => void, title?: string, sub?: string) {
  boonOpen = true;
  phase = 'roundEnd'; phaseTimer = 9999; // hold the wave transition until chosen
  const pool = [...BOON_POOL];
  const picks: typeof BOON_POOL = [];
  while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  $('boonTitle').textContent = title ?? `سقطت الموجة ${survivalWave - 1}! اختر نعمة`;
  $('boonSub').textContent = sub ?? (survivalWave % 5 === 0
    ? `الموجة التالية ${survivalWave} موجة زعيم — اختر بحكمة!`
    : `الموجة التالية: ${survivalWave} • أفضل موجة وصلتها: ${profile.survivalBest}`);
  $('boonGrid').innerHTML = '';
  for (const b of picks) {
    const btn = document.createElement('button');
    btn.className = 'boon';
    btn.innerHTML = `<svg viewBox="0 0 24 24" fill="#ffd54f"><path d="${b.icon}"/></svg><b>${b.name}</b><span>${b.desc}</span>`;
    btn.addEventListener('click', () => {
      audio.ensure(); audio.play('uiConfirm');
      const msg = b.apply();
      boonOpen = false;
      $('boonOverlay').classList.add('hidden');
      toast(`نعمة: ${b.name} — ${msg}`, 3000);
      updateHUD();
      done();
    });
    $('boonGrid').appendChild(btn);
  }
  $('boonOverlay').classList.remove('hidden');
}
function continueSurvivalWave() {
  if (!enemy || !player) return;
  const bossWave = survivalWave % 5 === 0;
  enemy.isBoss = bossWave;
  enemy.maxHp = Math.round(ELEMENTS[enemyEl].hp * (1 + (survivalWave - 1) * 0.22) * (bossWave ? 1.45 : 1));
  enemy.dmgMult = (1 + (survivalWave - 1) * 0.12) * (bossWave ? 1.18 : 1);
  player.hp = clamp(player.hp + player.maxHp * 0.35, 0, player.maxHp);
  $('nameE').innerHTML = shapeTag(enemyEl) + (bossWave ? `زعيم الموجة ${survivalWave} • ${ELEMENTS[enemyEl].title}` : `${ELEMENTS[enemyEl].title} • موجة ${survivalWave}`);
  announce(bossWave ? `موجة زعيم ${survivalWave}!` : `الموجة ${survivalWave}!`, 1300, '#ff8a65', true);
  if (bossWave) announcer('المذيع: موجة زعيم!', 'annBoss');
  audio.play('roundStart');
  /* startRound resets both fighters; survival keeps the player's carried HP
     (boon + 35% between-wave heal above), only the new enemy starts full. */
  const hpKeep = player.hp;
  startRound();
  player.hp = clamp(hpKeep, 1, player.maxHp);
  updateHUD();
}
function afterRound() {
  if (demoMode) {
    if (winsP >= 2 || winsE >= 2) {
      winsP = 0; winsE = 0; round = 1;
      const els = ALL_ELS.filter(e => e !== 'spirit' || spiritUnlocked());
      playerEl = els[Math.floor(Math.random() * els.length)];
      opponentChoice = ELEMENTS[playerEl].beats;
      selectedMap = ALL_MAPS[Math.floor(Math.random() * ALL_MAPS.length)];
      void startMatch();
    } else { round++; startRound(); }
    return;
  }
  setTimeout(flushDeferredToasts, 400);
  if (afterTourneyRound()) return;
  if (mode === 'online') {
    if (winsP >= 2 || winsE >= 2) {
      phase = 'matchEnd';
      const won = winsP >= 2;
      if (player) player.play(won ? 'cheer' : 'stance', won);
      if (enemy && !won) enemy.play('cheer', true);
      audio.sting(won);
      if (won) { progress.wins++; progress.save(); unlockAchievement('firstWin'); }
      const xpMsg = recordMatchEnd(won);
      if (xpMsg) setTimeout(() => toast(xpMsg, 3800), 800);
      $('endTitle').textContent = won ? 'النصر! فزت على صديقك' : 'فاز صديقك… الانتقام في الإعادة؟';
      $('endTitle').style.color = won ? '#ffd54f' : '#ff8a80';
      $('endSub').textContent = `${ELEMENTS[playerEl].title} ${winsP} — ${winsE} ${ELEMENTS[enemyEl].title} • ${MAP_INFO[currentMap].ar} • أونلاين`;
      fillEndStats();
      online.myRematch = false; online.oppRematch = false;
      ($('rematchBtn') as HTMLButtonElement).textContent = 'إعادة — بموافقة الطرفين';
      $('endOverlay').classList.remove('hidden');
      refreshSelectMeta();
    } else { round++; startRound(); }
    return;
  }
  if (mode === 'versus') {
    if (winsP >= 2 || winsE >= 2) {
      phase = 'matchEnd';
      const p1Won = winsP >= 2;
      const winner = p1Won ? player : enemy;
      if (winner) { winner.play('cheer', true); spawnRing(winner.pos(), 0xffd54f, 7, 0.9, 0.3); spawnParticles(winner.chestPos(), winner.def.color, 70, 5.5, 1.3, 7, -3); }
      audio.sting(true);
      const mMsg = awardMastery(playerEl, 15);
      recordHistory(p1Won);
      saveReplayHighlight(p1Won);
      if (mMsg) setTimeout(() => toast(mMsg, 3600), 800);
      $('endTitle').textContent = p1Won ? 'فاز اللاعب 1!' : 'فاز اللاعب 2!';
      $('endTitle').style.color = '#ffd54f';
      $('endSub').textContent = `${ELEMENTS[playerEl].title} ${winsP} — ${winsE} ${ELEMENTS[enemyEl].title} • ${MAP_INFO[currentMap].ar} • مباراة محلية`;
      fillEndStats();
      ($('rematchBtn') as HTMLButtonElement).textContent = 'مباراة أخرى';
      $('endOverlay').classList.remove('hidden');
    } else { round++; startRound(); }
    return;
  }
  if (mode === 'coop') {
    phase = 'matchEnd';
    const won = winsP >= 2;
    recordHistory(won);
    saveReplayHighlight(won);
    if (won) {
      profile.coopWins++; saveProfile();
      if (player && !player.dead) player.play('cheer', true);
      if (ally && !ally.dead) ally.play('cheer', true);
      spawnRing(player!.pos(), 0xffd54f, 8, 1, 0.3);
      spawnParticles(player!.chestPos(), 0xffd54f, 80, 6, 1.3, 7, -3);
    } else if (enemy) enemy.play('cheer', true);
    audio.sting(won);
    const msgs = [awardXP(won ? 130 : 45), awardMastery(playerEl, won ? 55 : 22), awardMastery(allyEl, won ? 55 : 22)].filter(Boolean).join(' • ');
    if (msgs) setTimeout(() => toast(msgs, 4200), 700);
    $('endTitle').textContent = won ? 'انتصر الفريق على سيد العناصر!' : 'الزعيم انتصر… عاودا معاً';
    $('endTitle').style.color = won ? '#ffd54f' : '#ff8a80';
    $('endSub').textContent = `${ELEMENTS[playerEl].title} + ${ELEMENTS[allyEl].title} ضد سيد العناصر الأربعة • إنعاشات: ${coop.revives} • انتصارات تعاون: ${profile.coopWins}`;
    fillEndStats();
    ($('rematchBtn') as HTMLButtonElement).textContent = 'تعاون آخر';
    $('endOverlay').classList.remove('hidden');
    refreshSelectMeta();
    return;
  }
  if (mode === 'bossrush') {
    if (winsP >= 1 && player) {
      profile.rushBest = Math.max(profile.rushBest, rushStage); saveProfile();
      const xpMsg = [awardXP(35 + rushStage * 10), awardMastery(playerEl, 25)].filter(Boolean).join(' • ');
      if (rushStage >= RUSH_STAGES.length) {
        const sec = Math.max(1, Math.round(performance.now() / 1000 - rushStartAt));
        profile.rushClears++;
        if (!profile.rushBestTime || sec < profile.rushBestTime) profile.rushBestTime = sec;
        saveProfile();
        phase = 'matchEnd'; audio.sting(true);
        player.play('cheer', true);
        spawnRing(player.pos(), 0xffd54f, 8, 1, 0.3);
        $('endTitle').textContent = 'أنهيت سباق الزعماء!';
        $('endTitle').style.color = '#ffd54f';
        $('endSub').textContent = `هزمت السادة الخمسة وسيد العناصر في ${rushTimeTxt()}${runMod.name ? ` بمعدّل «${runMod.name}»` : ''} • إنهاءاتك: ${profile.rushClears} • أسرع وقت: ${Math.floor(profile.rushBestTime / 60)}:${String(profile.rushBestTime % 60).padStart(2, '0')}`;
        const bonus = [awardXP(150), awardMastery(playerEl, 60)].filter(Boolean).join(' • ');
        if (bonus || xpMsg) setTimeout(() => toast([xpMsg, bonus].filter(Boolean).join(' • '), 4200), 700);
        fillEndStats();
        ($('rematchBtn') as HTMLButtonElement).textContent = 'سباق جديد';
        $('endOverlay').classList.remove('hidden');
        refreshSelectMeta();
        return;
      }
      if (xpMsg) setTimeout(() => toast(xpMsg, 3400), 600);
      rushCarryHp = clamp(player.hp + player.maxHp * 0.3, 1, player.maxHp);
      rushStage++;
      toast(`المرحلة ${rushStage}/${RUSH_STAGES.length}: ${RUSH_STAGES[rushStage - 1].label} • شفاء جزئي +30% • الوقت ${rushTimeTxt()}`, 3400);
      void startMatch();
      return;
    }
    // player fell
    profile.rushBest = Math.max(profile.rushBest, rushStage - 1); saveProfile();
    phase = 'matchEnd'; audio.sting(false);
    if (enemy) enemy.play('cheer', true);
    $('endTitle').textContent = 'توقف السباق هنا…';
    $('endTitle').style.color = '#ff8a80';
    $('endSub').textContent = `وصلت إلى المرحلة ${rushStage}/${RUSH_STAGES.length} (${RUSH_STAGES[rushStage - 1].label}) في ${rushTimeTxt()} • أفضل مرحلة: ${profile.rushBest}/6${profile.rushClears ? ` • إنهاءات: ${profile.rushClears}` : ''}`;
    const xpMsg = recordMatchEnd(false);
    if (xpMsg) setTimeout(() => toast(xpMsg, 3600), 700);
    fillEndStats();
    ($('rematchBtn') as HTMLButtonElement).textContent = 'سباق جديد';
    $('endOverlay').classList.remove('hidden');
    refreshSelectMeta();
    return;
  }
  if (mode === 'tower') {
    if (winsP >= 1 && player) {
      const cleared = towerFloor;
      towerSave.best = Math.max(towerSave.best, cleared);
      const xpMsg = [awardXP(30 + cleared * 6), awardMastery(playerEl, 22)].filter(Boolean).join(' • ');
      if (xpMsg) setTimeout(() => toast(xpMsg, 3400), 600);
      towerFloor++;
      towerCarryHp = clamp(player.hp + player.maxHp * 0.3, 1, player.maxHp);
      towerSave.carryFrac = clamp(towerCarryHp / Math.max(1, player.maxHp), 0, 1);
      const checkpoint = cleared % 5 === 0;
      if (checkpoint) towerSave.checkpoint = towerFloor;
      saveTower();
      const next = towerInfo(towerFloor);
      if (checkpoint) {
        showBoonChoice(() => { saveTower(); void startMatch(); },
          `سقط زعيم الطابق ${cleared}! نقطة حفظ: الطابق ${towerFloor}`,
          `اختر نعمة للصعود • الطابق التالي: ${ELEMENTS[next.foe].title} في ${MAP_INFO[next.map].ar} • ${TOWER_MOD_AR[next.mod]}`);
      } else {
        toast(`الطابق ${towerFloor}: ${ELEMENTS[next.foe].title} في ${MAP_INFO[next.map].ar} • ${TOWER_MOD_AR[next.mod]} • شفاء جزئي +30%`, 3400);
        void startMatch();
      }
      return;
    }
    // fell in the tower: resume from checkpoint next time
    towerSave.best = Math.max(towerSave.best, towerFloor - 1);
    towerSave.floor = towerSave.checkpoint;
    towerSave.carryFrac = 0;
    saveTower();
    phase = 'matchEnd'; audio.sting(false);
    if (enemy) enemy.play('cheer', true);
    $('endTitle').textContent = 'سقطت في البرج…';
    $('endTitle').style.color = '#ff8a80';
    $('endSub').textContent = `وصلت إلى الطابق ${towerFloor} (${ELEMENTS[enemyEl].title}) • أعلى طابق: ${towerSave.best} • نقطة حفظك: الطابق ${towerSave.checkpoint}`;
    const xpMsg = recordMatchEnd(false);
    if (xpMsg) setTimeout(() => toast(xpMsg, 3600), 700);
    fillEndStats();
    ($('rematchBtn') as HTMLButtonElement).textContent = `أعد من نقطة الحفظ (طابق ${towerSave.checkpoint})`;
    $('endOverlay').classList.remove('hidden');
    refreshSelectMeta();
    return;
  }
  if (mode === 'survival') {
    if (enemy && player && winsE === 0) {
      profile.survivalBest = Math.max(profile.survivalBest, survivalWave - 1); saveProfile();
      missionEvent('survivalWave', survivalWave, playerEl, true);
      showBoonChoice(() => continueSurvivalWave());
      return;
    }
    // player fell: fall through to end screen
    winsE = 2;
  }
  if (mode === 'story' && winsP >= 2 && ladderStage < 3) {
    missionEvent('storyStage');
    if (storyChapter === 2) { profile.story.ch2Best = Math.max(profile.story.ch2Best, ladderStage + 1); saveProfile(); }
    if (storyChapter === 3) { profile.story.ch3Best = Math.max(profile.story.ch3Best, ladderStage + 1); saveProfile(); }
    if (storyChapter === 4) { profile.story.ch4Best = Math.max(profile.story.ch4Best, ladderStage + 1); saveProfile(); }
    ladderStage++;
    const xpMsg = [awardXP(40 + Math.min(20, matchStats.maxCombo * 2)), awardMastery(playerEl, 35)].filter(Boolean).join(' • ');
    if (xpMsg) setTimeout(() => toast(xpMsg, 3600), 700);
    phase = 'matchEnd';
    audio.sting(true);
    $('endTitle').textContent = 'انتصرت في المرحلة!';
    $('endTitle').style.color = '#ffd54f';
    $('endSub').textContent = ladderStage >= 3
      ? 'الخصم الأخير ينتظرك: سيد العناصر الأربعة في معبد الليل…'
      : `${storyStageLabel()} التالية — خصم أقوى ينتظرك${storyChapter >= 2 ? ' بمعدّل جديد' : ''}`;
    fillEndStats();
    ($('rematchBtn') as HTMLButtonElement).textContent = 'الخصم التالي';
    $('endOverlay').classList.remove('hidden');
    return;
  }
  if (winsP >= 2 || winsE >= 2) {
    if (mode === 'survival') {
      profile.survivalBest = Math.max(profile.survivalBest, survivalWave - 1); saveProfile();
      missionEvent('survivalWave', survivalWave, playerEl, true);
      if (survivalWave >= 5) unlockAchievement('survivor');
    }
    phase = 'matchEnd';
    const won = winsP >= 2;
    if (player) player.play(won ? 'cheer' : 'stance', won);
    if (won && player) { spawnRing(player.pos(), 0xffd54f, 7, 0.9, 0.3); spawnParticles(player.chestPos(), 0xffd54f, 70, 5.5, 1.3, 7, -3); }
    if (enemy && !won) enemy.play('cheer', true);
    audio.sting(won);
    let unlockMsg = '';
    if (won) {
      progress.wins++; progress.save();
      unlockAchievement('firstWin');
      if (mode === 'story' && ladderStage >= 3) {
        unlockAchievement('storyDone'); missionEvent('storyStage');
        if (storyChapter === 4) {
          if (!profile.story.ch4Done) {
            profile.story.ch4Title = 'حارس ما بعد التوازن';
            setTimeout(() => toast([awardXP(200), awardMastery(playerEl, 80)].filter(Boolean).join(' • ') + ' • لقب جديد: حارس ما بعد التوازن', 5200), 1400);
          }
          profile.story.ch4Done = true; profile.story.ch4Best = 4;
        }
        else if (storyChapter === 3) { profile.story.ch3Done = true; profile.story.ch3Best = 4; }
        else if (storyChapter === 2) { profile.story.ch2Done = true; profile.story.ch2Best = 4; }
        else profile.story.ch1Done = true;
        saveProfile();
      }
      if (progress.wins === 1) unlockMsg = 'فتحت: هالة ذهبية!';
      if (progress.wins === 3) unlockMsg = 'فتحت: صعوبة «سيد العناصر»!';
      if (progress.wins === 5) unlockMsg = 'فتحت: هالة قوس قزح!';
      if (progress.wins === 8) unlockMsg = 'فتحت: الزي الملكي!';
      if (progress.wins === 12) unlockMsg = 'فتحت: الزي الليلي!';
      if (progress.wins === 16) unlockMsg = 'فتحت: زي الأرواح!';
      if (mode === 'daily') {
        const today = new Date().toDateString();
        let dailyAlready = false;
        try { dailyAlready = localStorage.getItem('el-daily-win') === today; } catch { /* ignore */ }
        if (!dailyAlready) {
          try { localStorage.setItem('el-daily-win', today); } catch { /* ignore */ }
          const yesterday = new Date(Date.now() - 86400000).toDateString();
          lifeStats.dailyStreak = lifeStats.lastDaily === yesterday ? lifeStats.dailyStreak + 1 : 1;
          lifeStats.lastDaily = today; saveLifeStats();
          if (lifeStats.dailyStreak >= 3) unlockAchievement('dailyStreak');
          unlockMsg = (unlockMsg ? unlockMsg + ' • ' : '') + `أنجزت تحدي اليوم! سلسلة ${lifeStats.dailyStreak} أيام`;
        }
      }
    }
    $('endTitle').textContent = won ? 'النصر! أنت سيد العنصر' : 'الهزيمة… حاول مجدداً';
    $('endTitle').style.color = won ? '#ffd54f' : '#ff8a80';
    $('endSub').textContent = mode === 'story' && won
      ? (storyChapter === 4
        ? `أكملت «ما بعد التوازن»! لقبك: ${profile.story.ch4Title || 'حارس ما بعد التوازن'}${unlockMsg ? ' • ' + unlockMsg : ''} • مجموع انتصاراتك: ${progress.wins}`
        : storyChapter === 3
        ? `أكملت الخاتمة وهزمت الزعيم الحقيقي في طوره الثالث!${unlockMsg ? ' • ' + unlockMsg : ''} • مجموع انتصاراتك: ${progress.wins}`
        : storyChapter === 2
        ? `أكملت الفصل الثاني! التوازن عاد إلى المعابد الأربعة${unlockMsg ? ' • ' + unlockMsg : ''} • مجموع انتصاراتك: ${progress.wins}`
        : `أكملت القصة وهزمت سيد العناصر الأربعة! الفصل الثاني فُتح الآن${unlockMsg ? ' • ' + unlockMsg : ''} • مجموع انتصاراتك: ${progress.wins}`)
      : mode === 'survival'
        ? `صمدت حتى الموجة ${survivalWave}${survivalWave >= 5 ? ' — إنجاز «الصامد»!' : ''} • مجموع انتصاراتك: ${progress.wins}`
        : `${player?.def.title} ${winsP} — ${winsE} ${enemy?.def.title} • ${MAP_INFO[currentMap].ar}${unlockMsg ? ' • ' + unlockMsg : ''} • مجموع انتصاراتك: ${progress.wins}`;
    const xpMsg = recordMatchEnd(won);
    if (xpMsg) setTimeout(() => toast(xpMsg, 3800), 800);
    $('endSub').textContent += ` • المستوى ${profileLevel()} (${profile.xp} XP)`;
    fillEndStats();
    ($('rematchBtn') as HTMLButtonElement).textContent = 'مباراة أخرى';
    refreshSelectMeta();
    if (mode === 'story' && won && ladderStage >= 3) {
      showEnding(playerEl, () => $('endOverlay').classList.remove('hidden'), storyChapter === 4 ? 'وبعد إعادة الزعيم الأخيرة، جلس السادة الخمسة في وادي الرياح الحمراء يشاهدون الغروب. قال سيد العناصر: «التوازن ليس نهاية الحكاية… بل أن تعرف متى تضع سيفك». ومنذ ذلك اليوم صار اسمك يُروى بلقب واحد: حارس ما بعد التوازن.' : storyChapter === 3 ? 'وفي فجر اليوم التالي، لم يعد في الساحات غالبٌ ومغلوب — بل خمسة سادة يجلسون حول نار واحدة، يحكون للأطفال أن العناصر الأربعة لا تُهزم… بل تُصادَق. وهكذا انتهت الأسطورة، وبدأت الحكاية.' : storyChapter === 2 ? 'وبعد أن هدأ فيض العناصر، جلس البطل مع السادة الأربعة على مائدة واحدة لأول مرة منذ قرون — لا غالب ولا مغلوب، بل حكاية تُروى للأجيال: أن التوازن ليس أن تنتصر على العناصر، بل أن تصادقها.' : '');
    } else {
      $('endOverlay').classList.remove('hidden');
    }
  } else {
    round++; startRound();
  }
}
/* ================= Story presentation ================= */
let bossCine = false;
function storyLines(): { who: string; el: ElementId | null; text: string }[] {
  const foe = ELEMENTS[enemyEl], me = ELEMENTS[playerEl];
  if (storyChapter === 4) {
    if (ladderStage >= 3) return [
      { who: 'سيد العناصر الأربعة', el: enemyEl, text: 'عدتَ يا حارس التوازن. هذه ليست معركة على عرش… بل اختبار أخير: صدى معركتنا سيقاتل معي، فهل تهزم ذاكرتك أيضاً؟' },
      { who: me.title, el: playerEl, text: 'أنا لا أقاتل الماضي يا سيدي. أنا أشكره… ثم أتجاوزه. هيّا، آخر رقصة في وادي الرياح الحمراء!' },
    ];
    const foe4: Record<ElementId, string> = {
      water: 'بعد التوازن صار المدّ هادئاً… لكنه يشتاق لرقصة أخيرة معك.',
      earth: 'الجبل لا ينسى من صعده. تعال، لنقيس ثباتنا مرة أخرى بلا حقد.',
      fire: 'النار بعد التوازن دافئة لا حارقة… لكنها ما زالت تحب اللعب!',
      air: 'الرياح الحمراء تحمل ضحكاتنا القديمة. امسكني إن استطعت، كالعادة!',
      spirit: 'أنا الحارس الصامت. التوازن اكتمل… فماذا يبقى للحارس؟ أن يختبر قلبك مرة أخيرة.',
    };
    return [
      { who: foe.title, el: enemyEl, text: foe4[enemyEl] },
      { who: me.title, el: playerEl, text: 'ما بعد التوازن ليس سلاماً نائماً… بل صداقة تُصان باللعب الشريف. هيّا!' },
    ];
  }
  if (storyChapter === 3) {
    if (ladderStage >= 3) return [
      { who: 'سيد العناصر الأربعة', el: enemyEl, text: 'وصلتَ إلى نهاية الحكاية يا بطل. لكن اعلم: حين تنقص صحتي إلى الربع، سأخلع قناع التوازن… وأقاتلك بالعناصر الأربعة في ضربة واحدة.' },
      { who: me.title, el: playerEl, text: 'سمعتُ كل دروسك: القوة، ثم الحكمة. اليوم أضيف الدرس الأخير — القلب الذي لا يتراجع.' },
      { who: 'سيد العناصر الأربعة', el: enemyEl, text: 'إذن هيّا… آخر قتال في الأسطورة!' },
    ];
    const foe3: Record<ElementId, string> = {
      water: 'المدّ الأخير يقترب يا صديقي. إن عبرتَ تياري اليوم، فلن يقف أمامك إلا الزعيم الحقيقي نفسه.',
      earth: 'آخر جبل قبل القمة. اصعده إن استطعت — الأرض كلها تراقبك الآن.',
      fire: 'نار الخاتمة لا تنطفئ! إن أطفأتَ لهيبي، فاستعد لبركان العناصر الأربعة.',
      air: 'الريح الأخيرة تحمل اسمك إلى آخر المعابد… امسكني هذه المرة، أو دع العاصفة تحملك إليه!',
      spirit: 'أنا الحارس الصامت. عبرتَ العناصر الأربعة… فهل تعبر نفسك؟',
    };
    return [
      { who: foe.title, el: enemyEl, text: foe3[enemyEl] },
      { who: me.title, el: playerEl, text: 'ثلاث مراحل تفصلني عن الخاتمة. لن أتراجع الآن!' },
    ];
  }
  if (storyChapter === 2) {
    if (ladderStage >= 3) return [
      { who: 'سيد العناصر الأربعة', el: enemyEl, text: 'عدتَ يا بطل التوازن… لكن العناصر اليوم في فيضٍ لا يهدأ. طاقتها تتدفق فينا معاً، فلا تختبئ خلف الانتظار.' },
      { who: me.title, el: playerEl, text: 'في الفصل الأول تعلّمت القوة، وفي هذا الفصل أتعلم الحكمة. هيّا — آخر درس!' },
      { who: 'سيد العناصر الأربعة', el: enemyEl, text: 'إذن أرِني أن التوازن يسكن قلبك، لا قبضتك فقط.' },
    ];
    const foe2: Record<ElementId, string> = {
      water: 'عدنا إلى التيار يا صديقي… لكن الماء هذه المرة أعمق، وأنا أهدأ. لا تظن أن انتصارك الأول كان نهاية الدرس.',
      earth: 'الجبل يتذكر من صعده. عدتَ أقوى، فوجدتَ الصخر أصلب. هكذا هي الأرض: تحترم من يعود.',
      fire: 'لهبك صار أنضج منذ لقائنا الأول… لكن ناري أيضاً لم تنطفئ. أرِني من يحترق أطول!',
      air: 'الريح تحمل أخبارك في كل المعابد! قالوا صرتَ بطلاً… دعنا نرى إن كنتَ تستطيع إمساكي هذه المرة.',
      spirit: 'عدتَ إلى عالم الأرواح يا بطل. صمتُه أعمق هذه المرة… ودرسُه أصعب.',
    };
    const modLine: Record<StoryMod, string> = {
      none: '', lowgrav: 'انتبه: جاذبية معبد السماء خفيفة اليوم — قفزاتنا ستطول!',
      burning: 'البركان غاضب اليوم، والأرض نفسها تقاتل معنا. راقب الدوائر النارية!',
      storm: 'عاصفة الأرواح تهبّ على الساحة… ثبّت قدميك وإلا حملتك الريح.',
      surge: 'فيض العناصر يملأ الهواء — طاقتنا ستشتعل بسرعة!',
      echo: 'صدى معركتنا الأخيرة ما زال يقاتل… انتبه للدوائر الروحية!',
    };
    return [
      { who: foe.title, el: enemyEl, text: foe2[enemyEl] },
      { who: me.title, el: playerEl, text: modLine[storyModifier] || 'عدتُ لأكمل الحكاية. هيّا!' },
    ];
  }
  if (ladderStage >= 3) return [
    { who: 'سيد العناصر الأربعة', el: enemyEl, text: 'أخيراً… مقاتل جمع شجاعة العناصر كلها ووقف أمامي. أنا من وازن الماء والأرض والنار والهواء قبل أن تولد ممالكهم.' },
    { who: me.title, el: playerEl, text: 'لم آتِ لأسرق التوازن، بل لأثبت أن العناصر تُتقَن بالقلب لا بالخوف. قاتلني بكل ما عندك!' },
    { who: 'سيد العناصر الأربعة', el: enemyEl, text: 'إذن أرِني… هل تستحق لقب سيد العناصر؟' },
  ];
  const foeLines: Record<ElementId, string> = {
    water: 'الماء لا يصطدم بالصخر… بل يدور حوله حتى يفتّته. هل ستقاوم التيار أم تغرق فيه؟',
    earth: 'الأرض لا تتراجع خطوة واحدة. كل ضربة منك ستجد جبلاً ينتظرها.',
    fire: 'النار لا تعرف الانتظار! اقترب إن جرؤت، وستذوق لهيباً لا يرحم.',
    air: 'الهواء لا يُمسَك ولا يُحصَر. ستضرب الفراغ… حتى يضربك الإعصار.',
    spirit: 'الروح لا تُهزم بالقوة… بل تُطهَّر. أرِني قلبك قبل قبضتك.',
  };
  const myLines: Record<ElementId, string> = {
    water: 'سأكون الموجة التي لا تُصدّ. هيّا، أرِني قوتك!',
    earth: 'قدماي ثابتتان كالجبل، وقلبي لا يتزحزح. تقدّم!',
    fire: 'لهيبي جاهز، ولن أنطفئ قبل أن أراك تسقط!',
    air: 'ستطارد الريح اليوم… ولن تمسك بها أبداً!',
    spirit: 'روحي صافية وقلبي ثابت. هيّا، لنرَ من يطهّر من!',
  };
  return [
    { who: foe.title, el: enemyEl, text: foeLines[enemyEl] },
    { who: me.title, el: playerEl, text: myLines[playerEl] },
  ];
}
function showStoryDialogue(): Promise<void> {
  storyDialogueOpen = true;
  return new Promise(resolve => {
    const lines = storyLines();
    let i = 0;
    const overlay = $('storyOverlay'), card = $('storyCard');
    overlay.classList.remove('hidden');
    bossCine = ladderStage >= 3;
    const render = () => {
      const line = lines[i];
      $('storyName').textContent = line.who;
      $('storyStage').textContent = ladderStage >= 3 ? (storyChapter === 4 ? 'ما بعد التوازن • إعادة الزعيم' : storyChapter === 3 ? 'الفصل الثالث • الزعيم الحقيقي' : storyChapter === 2 ? 'الفصل الثاني • المواجهة الأخيرة' : 'المواجهة الأخيرة') : `${storyStageLabel()}${storyChapter >= 2 ? ' • ' + STORY_MOD_INFO[storyModifier].label : ''}`;
      $('storyPortrait').innerHTML = line.el ? ELEMENTS[line.el].icon : '';
      card.style.setProperty('--sc', line.el ? ELEMENTS[line.el].colorCss : '#ffd54f');
      $('storyText').textContent = line.text;
      ($('storyNext') as HTMLButtonElement).textContent = i >= lines.length - 1 ? 'ابدأ القتال!' : 'التالي';
    };
    const done = () => {
      storyDialogueOpen = false;
      overlay.classList.add('hidden'); bossCine = false;
      $('storyNext').removeEventListener('click', next);
      $('storySkip').removeEventListener('click', done);
      resolve();
    };
    const next = () => { audio.ensure(); i++; if (i >= lines.length) done(); else render(); };
    $('storyNext').addEventListener('click', next);
    $('storySkip').addEventListener('click', done);
    render();
  });
}

/* ================= Arcade endings (Round 11): one per element ================= */
const ENDINGS: Record<ElementId, { title: string; earned: string; cards: string[] }> = {
  water: {
    title: 'نهاية سيدة الماء', earned: 'حارسة المدّ والجزر',
    cards: [
      'سقط سيد العناصر الأربعة على ركبتيه، والماء حوله ساكن كمرآة. لم ترفع سيدة الماء يدها للضربة الأخيرة… بل مدّتها إليه.',
      '«التيار لا ينتصر حين يغرق خصمه»، قالت، «بل حين يعلّمه السباحة». ابتسم السيد العجوز لأول مرة منذ قرون، وسلّمها ختم التوازن.',
      'عادت إلى معبد الجليد والشلالات تغنّي باسمها. ومن يومها، كل موجة تصل الشاطئ تحمل درساً: القوة الحقيقية تعرف متى تهدأ.',
    ],
  },
  earth: {
    title: 'نهاية سيد الأرض', earned: 'الجبل الذي لا يتزحزح',
    cards: [
      'تشقّقت أرض معبد الليل تحت قدمي سيد الأرض، لكنه لم يتزحزح خطوة. كل عنصر رماه الزعيم تحطّم على صبره قبل صخره.',
      'حين سقط الزعيم أخيراً، غرس سيد الأرض رمحه في التراب وقال: «الأرض لا تنتقم… الأرض تبني». فاهتزّ المعبد، ونهضت أعمدته من جديد.',
      'صار حارس الوادي والمكتبة الرملية، يعلّم الصغار أن الجبل لا يصرخ ليُسمَع. اسمه محفور الآن في كل صخرة: الثبات ينتصر.',
    ],
  },
  fire: {
    title: 'نهاية سيد النار', earned: 'لهب لا ينطفئ',
    cards: [
      'اشتعلت ساحة الليل كفجرٍ ثانٍ. وقف سيد النار وسط اللهب لا يحترق، وعيناه على الزعيم: «ناري لا تأكل… ناري تُنير».',
      'أطفأ بيده آخر صاعقة، ثم أوقد من رماد المعركة مشعلاً واحداً وزرعه في قلب المعبد. انحنى سيد العناصر الأربعة احتراماً لقلبٍ روّض ناره.',
      'عاد إلى البركان بطلاً، فصارت حممه دافئة لا مدمّرة، وكل ليلة يوقد المشعل نفسه ليذكّر مملكته: الشجاعة نارٌ تُهدى، لا نارٌ تُحرق.',
    ],
  },
  air: {
    title: 'نهاية سيد الهواء', earned: 'الريح التي لا تُمسَك',
    cards: [
      'طار سيد الهواء فوق آخر عاصفة رماها الزعيم، وضحك وهو يدور حوله: «حاولتَ حبس الريح في قبضة… والريح لا تعرف القبضات».',
      'حين هدأت الساحة، نزل بخفّة ريشة وساعد الزعيم على النهوض. «الحرية»، قال، «هي أن تختار ألا تؤذي وأنت قادر».',
      'من يومها تجوب ريحه المعابد الأربعة تحمل البذور والضحكات، وكل علمٍ يرفرف في السماء يروي حكاية السيد الذي انتصر دون أن يثقل قلبه.',
    ],
  },
  spirit: {
    title: 'نهاية حارس الروح', earned: 'الحارس الصامت',
    cards: [
      'وقف حارس الروح أمام سيد العناصر الأربعة بلا غضب وبلا خوف. كل حالة رماها الزعيم — حرقاً وبللاً وتجميداً — ذابت في نورٍ بنفسجي هادئ.',
      '«أنا لا أهزم العناصر»، قال الحارس، «أنا أطهّرها من ثقلها». فانحنى السيد العجوز، وعاد عالم الأرواح يتنفس بلا صراخ.',
      'من يومها، كل من يدخل المعابد الأربعة بقلب مثقل يخرج أخفّ. يقولون إن هالة بنفسجية تراقب من بعيد… بصمت، كما يليق بالحراس.',
    ],
  },
};
let endingOpen = false;
function showEnding(el: ElementId, done: () => void, variantLine = '') {
  const def = ENDINGS[el];
  const firstTime = !profile.endings[el];
  if (firstTime) { profile.endings[el] = new Date().toISOString().slice(0, 10); saveProfile(); }
  endingOpen = true;
  const overlay = $('endingOverlay'), card = $('endingCard');
  card.style.setProperty('--ec', ELEMENTS[el].colorCss);
  overlay.style.setProperty('--ec2', ELEMENTS[el].colorCss + '55');
  $('endingEmblem').innerHTML = ELEMENTS[el].icon;
  $('endingTitle').textContent = def.title + (variantLine ? ' — الفصل الثاني' : '');
  const cards = variantLine ? [variantLine, ...def.cards] : def.cards;
  const secs = Math.max(1, Math.round(performance.now() / 1000 - matchStats.startAt));
  $('endingStats').innerHTML = [
    [`${Object.keys(profile.endings).length}/5`, 'نهايات شاهدتها'],
    [matchStats.maxCombo, 'أطول كومبو'],
    [Math.round(matchStats.dealt), 'ضرر ألحقته'],
    [`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 'وقت الحسم'],
  ].map(([v, l]) => `<div class="st"><b>${v}</b><span>${l}</span></div>`).join('');
  let i = 0;
  const render = () => {
    $('endingKicker').textContent = i >= cards.length - 1
      ? `اللقب المكتسب: ${def.earned}${firstTime ? ' • نهاية جديدة!' : ''}` : `نهاية القصة • ${i + 1} من ${cards.length}`;
    $('endingText').textContent = cards[i];
    $('endingDots').innerHTML = cards.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
    ($('endingNext') as HTMLButtonElement).textContent = i >= cards.length - 1 ? 'إلى شاشة النصر' : 'التالي';
  };
  const finish = () => {
    endingOpen = false;
    overlay.classList.add('hidden');
    $('endingNext').removeEventListener('click', next);
    $('endingSkip').removeEventListener('click', finish);
    done();
  };
  const next = () => { audio.ensure(); audio.play('uiClick'); i++; if (i >= cards.length) finish(); else render(); };
  $('endingNext').addEventListener('click', next);
  $('endingSkip').addEventListener('click', finish);
  overlay.classList.remove('hidden');
  audio.sting(true);
  render();
}

async function startMatch() {
  if (startInFlight) return;
  startInFlight = true;
  try { await startMatchInner(); } finally { startInFlight = false; }
}

/* Pre-compile every effect material during loading so first use in a fight
   never hitches on shader compilation (a classic mobile stutter source). */
let effectsWarmed = false;
function warmUpEffects() {
  if (effectsWarmed) return;
  effectsWarmed = true;
  try {
    const hidden = new THREE.Group();
    hidden.position.set(0, -30, 0);
    for (const el of ALL_ELS) {
      hidden.add(buildProjectileMesh(el, false, 'light'));
      hidden.add(buildProjectileMesh(el, true, 'light'));
    }
    hidden.add(buildProjectileMesh('earth', false, 'metal'));
    hidden.add(buildProjectileMesh('water', false, 'ice'));
    hidden.add(buildProjectileMesh('air', false, 'vacuum'));
    hidden.add(makeTornado());
    const boom = new THREE.Mesh(boomGeo, boomMats.fire); hidden.add(boom);
    const spike = new THREE.Mesh(spikeGeo, spikeMats.water); hidden.add(spike);
    const debris = new THREE.Mesh(debrisGeo, debrisMats.metal); hidden.add(debris);
    scene.add(hidden);
    renderer.compile(scene, camera);
    renderFrame();
    scene.remove(hidden);
  } catch { /* warm-up is best-effort */ }
}

async function startMatchInner() {
  audio.ensure();
  $('startBtn').setAttribute('disabled', 'true');
  $('loadBtns').classList.add('hidden');
  $('loading').classList.remove('hidden');
  $('loadBar').style.width = '0%';
  $('loadText').textContent = 'كنجهّز الساحة والمقاتلين…';
  difficulty = userDifficulty; // modes below may override for this match only
  const map: MapId = selectedMap === 'random'
    ? ALL_MAPS[Math.floor(Math.random() * ALL_MAPS.length)]
    : selectedMap;
  setMap(map);
  const others = (Object.keys(ELEMENTS) as ElementId[]).filter(e => e !== playerEl);
  let storyMap: MapId | null = null;
  storyModifier = 'none'; gravityScale = 1; hazardTimer = 2.2; seasonalActive = null;
  if (mode === 'coop') {
    allyEl = opponentChoice !== 'random' ? opponentChoice : (CORE_ELS.find(e => e !== playerEl) ?? 'earth');
    enemyEl = CORE_ELS.find(e => ELEMENTS[e].beats === playerEl) ?? 'fire'; // boss counters P1
    difficulty = userDifficulty === 'easy' ? 'normal' : userDifficulty;
    setMap('night');
    coop.downWho = null; coop.bleed = 0; coop.channel = 0; coop.revives = 0; coop.aggro = null; coop.aggroTimer = 0;
  } else if (mode === 'weekly') {
    const w = weeklyEvent();
    if (playerEl === w.banned) {
      playerEl = w.boost;
      setTimeout(() => toast(`عنصر ${ELEMENTS[w.banned].ar} ممنوع هذا الأسبوع — بدّلتك إلى المعزّز ${ELEMENTS[w.boost].title}`, 4200), 600);
    }
    enemyEl = w.foe; difficulty = 'hard'; setMap(w.map);
    runMod.id = w.mod; runMod.name = w.modName;
    setTimeout(() => toast(`حدث الأسبوع: ممنوع ${ELEMENTS[w.banned].ar} • معزّز ${ELEMENTS[w.boost].ar} +20% • معدّل ${w.modName}`, 4200), 900);
  } else if (mode === 'tower') {
    const ti = towerInfo(towerFloor);
    enemyEl = ti.foe; difficulty = ti.diff; setMap(ti.map);
    towerHazardTimer = 4.5;
  } else if (mode === 'bossrush') {
    const st = RUSH_STAGES[Math.min(rushStage, RUSH_STAGES.length) - 1];
    enemyEl = st.el; difficulty = st.diff; setMap(st.map);
  } else if (mode === 'story') {
    const info = storyStageInfo();
    enemyEl = info.foe; difficulty = info.diff; storyMap = info.map; storyModifier = info.mod;
    gravityScale = info.mod === 'lowgrav' ? 0.52 : 1;
    setMap(storyMap);
  }
  if (mode === 'survival' && survivalWave === 1) { boons.dmg = 1; boons.speed = 1; boons.regen = 1; boons.maxHpBonus = 0; } else if (mode === 'daily') {
    const seed = dailySeed();
    enemyEl = others[seed % others.length];
    const dailyMaps = ALL_MAPS;
    setMap(dailyMaps[Math.floor(seed / 9) % dailyMaps.length]);
    difficulty = 'hard';
    dailyModifier = ['خصم أشرس (+15% ضرر)', 'طاقة البداية ممتلئة جزئياً', 'خصم أسرع'][Math.floor(seed / 49) % 3];
    seasonalActive = seasonalToday(); seasonalTimer = 2.6;
  } else if (mode === 'trials') {
    enemyEl = others[0]; setMap(playerEl); difficulty = 'easy';
  } else if (mode === 'online' && online.oppEl) {
    enemyEl = online.oppEl; // each player picked their own element in the lobby
  } else if (mode === 'bossrush' || mode === 'story' || mode === 'coop' || mode === 'weekly' || mode === 'tower') {
    // enemyEl already set from the stage definition above
  } else if (rematchSame && lastEnemyEl) {
    enemyEl = lastEnemyEl; // «مباراة أخرى» = same matchup, not a surprise new opponent
  } else if (opponentChoice !== 'random') {
    enemyEl = opponentChoice; // explicit versus setup (mirror matches allowed)
  } else {
    enemyEl = others[Math.floor(Math.random() * others.length)];
  }
  if (rivalMatch && mode === 'duel') { enemyEl = rival.el; difficulty = rival.level >= 6 ? 'master' : rival.level >= 3 ? 'hard' : 'normal'; }
  else if (mode !== 'duel') rivalMatch = false;
  rematchSame = false;
  lastEnemyEl = enemyEl;
  try {
    const frac = new Map<ElementId, number>();
    const showFrac = () => {
      const vals = [...new Set([playerEl, enemyEl, ...(mode === 'coop' ? [allyEl] : [])])].map(e => frac.get(e) ?? 0);
      $('loadBar').style.width = `${Math.round(vals.reduce((a, b) => a + b, 0) / vals.length * 100)}%`;
    };
    await Promise.all([...new Set([playerEl, enemyEl, ...(mode === 'coop' ? [allyEl] : [])])].map(e =>
      loadModel(e, f => { frac.set(e, f); showFrac(); }).then(() => { frac.set(e, 1); showFrac(); })));
  } catch {
    $('loadText').textContent = 'تعذّر تحميل المقاتلين — تحقق من الاتصال وحاول مجدداً';
    $('startBtn').removeAttribute('disabled');
    showLoadFailure(() => void startMatch());
    return;
  }
  if (previewFighter) { previewFighter.group.visible = false; previewFighter.group.scale.setScalar(1); }
  heroMode = false; heroToken++; $('hero').classList.add('hidden');
  if (heroFighter) heroFighter.group.visible = false;
  pedestal.visible = false; turntable.visible = false; rimLight.visible = false; keyLight.visible = false;
  if (!player || player.def.id !== playerEl) {
    if (player) scene.remove(player.group);
    player = new Fighter(ELEMENTS[playerEl], true);
  }
  if (!enemy || enemy.def.id !== enemyEl) {
    if (enemy) scene.remove(enemy.group);
    enemy = new Fighter(ELEMENTS[enemyEl], false);
  }
  player.group.visible = true; enemy.group.visible = true;
  if (mode === 'coop') {
    if (!ally || ally.def.id !== allyEl) {
      if (ally) scene.remove(ally.group);
      ally = new Fighter(ELEMENTS[allyEl], false);
    }
    ally.group.visible = true;
    ally.loadSpec = loadouts[allyEl].spec; ally.loadSub = loadouts[allyEl].sub;
    ally.auraColor = ELEMENTS[allyEl].color;
  } else if (ally) ally.group.visible = false;
  player.loadSpec = loadouts[playerEl].spec; player.loadSub = loadouts[playerEl].sub;
  if (mode === 'online' && online.oppLoadout) { enemy.loadSpec = online.oppLoadout.spec; enemy.loadSub = online.oppLoadout.sub; }
  else if (mode === 'versus') { enemy.loadSpec = loadouts[enemyEl].spec; enemy.loadSub = loadouts[enemyEl].sub; }
  else if (difficulty === 'hard' || difficulty === 'master') {
    enemy.loadSpec = Math.random() < 0.55 ? 'B' : 'A';
    enemy.loadSub = Math.random() < 0.55 ? 'B' : 'A';
  } else { enemy.loadSpec = 'A'; enemy.loadSub = 'A'; }
  if (demoMode) { player.loadSpec = Math.random() < 0.5 ? 'B' : 'A'; enemy.loadSub = Math.random() < 0.5 ? 'B' : 'A'; }
  player.auraColor = skinVariant === 1 ? 0xffd54f : skinVariant === 4 ? 0x7c4dff : skinVariant === 5 ? 0x64ffda : skinVariant === 6 ? 0xffea00 : skinVariant === 8 ? OUTFIT_COLS[playerEl][0] : skinVariant === 10 ? 0xb3e5fc : ELEMENTS[playerEl].color;
  bossPhase2 = false; bossPhase3 = false;
  await Promise.all([player.load(skinVariant, cosmetics[playerEl]), enemy.load(mode === 'story' && ladderStage >= 3 ? 2 : mode === 'survival' ? Math.min(9, Math.floor((survivalWave - 1) / 3)) : 0, mode === 'online' ? online.oppCosmetic : defaultCosmetic()),
    ...(mode === 'coop' && ally ? [ally.load(0, cosmetics[allyEl])] : [])]);
  warmUpEffects();
  enemy.isBoss = mode === 'coop' || (mode === 'story' && ladderStage >= 3) || (mode === 'survival' && survivalWave % 5 === 0) || (mode === 'bossrush' && RUSH_STAGES[Math.min(rushStage, RUSH_STAGES.length) - 1].boss) || (mode === 'tower' && towerInfo(towerFloor).boss);
  enemy.dmgMult = mode === 'coop' ? 1.12 : mode === 'tower' ? 1 + (towerFloor - 1) * 0.038 + (enemy.isBoss ? 0.14 : 0) : mode === 'bossrush' ? 1 + (rushStage - 1) * 0.075 + (enemy.isBoss ? 0.16 : 0) : enemy.isBoss ? 1.3 : mode === 'survival' ? 1 + (survivalWave - 1) * 0.12 : mode === 'daily' && dailyModifier.startsWith('خصم أشرس') ? 1.15 : mode === 'story' && storyChapter === 4 ? 1.32 : mode === 'story' && storyChapter === 3 ? 1.22 : mode === 'story' && storyChapter === 2 ? 1.12 : 1;
  if (mode === 'daily' && dailyModifier.startsWith('طاقة')) player.energy = 55;
  if (mode === 'daily') setTimeout(() => toast(`تحدي اليوم: ${dailyModifier} • ${seasonalActive ? SEASONAL[seasonalActive].name + ': ' + SEASONAL[seasonalActive].desc : ''}`, 4200), 900);
  if (mode === 'story' && storyChapter >= 2) setTimeout(() => toast(`${storyChapter === 4 ? 'ما بعد التوازن' : storyChapter === 3 ? 'الفصل الثالث' : 'الفصل الثاني'} • ${STORY_MOD_INFO[storyModifier].label}: ${STORY_MOD_INFO[storyModifier].desc}`, 3600), 900);
  if (mode === 'survival' && survivalWave % 5 === 0) setTimeout(() => toast(`موجة زعيم! اهزم ${ELEMENTS[enemyEl].title} بمرحلتيه`, 3200), 900);
  enemy.maxHp = Math.round(ELEMENTS[enemyEl].hp * (mode === 'coop' ? 2.7 : mode === 'tower' ? (1 + Math.min(1.05, (towerFloor - 1) * 0.06)) * (enemy.isBoss ? 1.32 : 1) : mode === 'bossrush' ? 1.06 + (rushStage - 1) * 0.11 + (enemy.isBoss ? 0.32 : 0) : enemy.isBoss ? 1.5 : mode === 'survival' ? 1 + (survivalWave - 1) * 0.22 : mode === 'story' && storyChapter === 4 ? 1.38 : mode === 'story' && storyChapter === 3 ? 1.3 : mode === 'story' && storyChapter === 2 ? 1.18 : 1));
  enemy.hp = enemy.maxHp;
  /* Player max HP: boon bonus in survival/tower, glass-cannon cut in run modes */
  player.maxHp = ELEMENTS[playerEl].hp + ((mode === 'survival' || mode === 'tower') ? boons.maxHpBonus : 0);
  if (runMod.id === 'glass' && (mode === 'bossrush' || mode === 'survival' || mode === 'tower'))
    player.maxHp = Math.round(ELEMENTS[playerEl].hp * 0.75);
  player.hp = player.maxHp;
  matchStats.dealt = 0; matchStats.taken = 0; matchStats.maxCombo = 0; matchStats.shots = 0; matchStats.hits = 0;
  styleResetMatch(); for (const k of Object.keys(rivalSession)) delete rivalSession[k]; customHazardTimer = 4;
  replay.bestCount = 0; replay.bestFrames = [];
  matchStats.startAt = performance.now() / 1000;
  $('portP').innerHTML = ELEMENTS[playerEl].icon;
  $('portE').innerHTML = ELEMENTS[enemyEl].icon;
  ($('hudP') as HTMLElement).style.setProperty('--pc', elCss(playerEl));
  ($('hudE') as HTMLElement).style.setProperty('--pc', elCss(enemyEl));
  $('nameP').innerHTML = shapeTag(playerEl) + (mode === 'versus' || mode === 'coop' ? `اللاعب 1 • ${ELEMENTS[playerEl].title}` : `أنت • ${ELEMENTS[playerEl].title}`);
  $('nameE').innerHTML = shapeTag(enemyEl) + (mode === 'versus' ? `اللاعب 2 • ${ELEMENTS[enemyEl].title}`
    : mode === 'online' ? `صديقك • ${ELEMENTS[enemyEl].title}`
    : mode === 'training' ? `دمية • ${ELEMENTS[enemyEl].title}`
    : mode === 'coop' ? 'سيد العناصر الأربعة • زعيم التعاون'
    : enemy.isBoss ? 'سيد العناصر الأربعة'
    : mode === 'story' ? `${ELEMENTS[enemyEl].title} • ${storyStageLabel()}`
    : mode === 'bossrush' ? `${RUSH_STAGES[Math.min(rushStage, RUSH_STAGES.length) - 1].label} • مرحلة ${rushStage}/${RUSH_STAGES.length}`
    : mode === 'tower' ? `${towerInfo(towerFloor).boss ? 'زعيم البرج' : 'حارس البرج'} • ${ELEMENTS[enemyEl].title} • طابق ${towerFloor}`
    : rivalMatch ? `${rival.name} • منافسك مستوى ${rival.level}`
    : mode === 'weekly' ? `${ELEMENTS[enemyEl].title} • حدث الأسبوع`
    : mode === 'survival' ? `${ELEMENTS[enemyEl].title} • موجة ${survivalWave}`
    : `${ELEMENTS[enemyEl].title} • ${DIFF[difficulty].label}`);
  $('advP').textContent = playerEl !== 'spirit' && enemyEl !== 'spirit' && ELEMENTS[playerEl].beats === enemyEl ? `${EL_SHAPE[playerEl]} أفضلية ${ELEMENTS[playerEl].ar} +25%` : '';
  $('advE').textContent = playerEl !== 'spirit' && enemyEl !== 'spirit' && ELEMENTS[enemyEl].beats === playerEl ? `${EL_SHAPE[enemyEl]} أفضلية ${ELEMENTS[enemyEl].ar} +25%` : '';
  if (mapSynergy(currentMap, playerEl)) $('advP').textContent += ($('advP').textContent ? ' • ' : '') + 'تناغم+';
  winsP = 0; winsE = 0; round = 1;
  if (!lifeStats.arenas.includes(currentMap)) {
    lifeStats.arenas.push(currentMap); saveLifeStats();
    if (lifeStats.arenas.length >= 10) unlockAchievement('explorer');
  }
  $('skillHint').textContent = mode === 'online'
    ? 'أونلاين 1 ضد 1 — الكاميرا مقفلة على صديقك • خفيف+خفيف+خاص = تسخير فرعي'
    : mode === 'versus' || mode === 'coop'
    ? 'اللاعب 1: WASD + J خفيف K قوي I خاص L صدّ Shift اندفاع Space قفز U أفاتار  •  اللاعب 2: الأسهم + 1 خفيف 2 قوي 3 خاص 0 صدّ Enter قفز Shift الأيمن اندفاع 4 أفاتار'
    : 'J خفيف  •  K قوي  •  I خاص  •  خفيف+خفيف+خاص = تسخير فرعي  •  L صدّ  •  Shift اندفاع  •  Space قفز  •  U أفاتار';
  $('trainBtn').classList.toggle('hidden', mode !== 'training');
  refreshTrainBar(); trialBarText();
  $('select').classList.add('hidden');
  $('endOverlay').classList.add('hidden');
  document.body.classList.add('fighting');
  $('hud').classList.remove('hidden');
  $('touch').classList.remove('hidden');
  $('allyHud').classList.toggle('hidden', mode !== 'coop');
  if (mode === 'coop') $('allyName').textContent = `اللاعب 2 • ${ELEMENTS[allyEl].title}`;
  $('loading').classList.add('hidden');
  $('startBtn').removeAttribute('disabled');
  announce(MAP_INFO[currentMap].ar, 1400, '#ffe0b2', true);
  if (mode === 'story') {
    player.reset(-6.5, 0, Math.PI / 2);
    enemy.reset(6.5, 0, -Math.PI / 2);
    phase = 'intro'; phaseTimer = 9999;
    await showStoryDialogue();
  }
  matchRecorded = false;
  habits.light = 0; habits.projectile = 0; habits.block = 0; habits.dash = 0;
  if (demoMode) { $('hud').classList.add('hidden'); $('touch').classList.add('hidden'); $('demoBar').classList.remove('hidden'); }
  if (mode !== 'training' && mode !== 'trials' && !demoMode) await showVS();
  startRound();
  maybeShowTutorial();
}
let loadRetryAction: (() => void) | null = null;
function showLoadFailure(retry: () => void) {
  loadRetryAction = retry;
  $('loadBtns').classList.remove('hidden');
}
function backToSelect() {
  exitMatchFullscreen();
  setTimeout(flushDeferredToasts, 300);
  replay.active = false; document.body.classList.remove('replaying'); $('replayBar').classList.add('hidden');
  phase = 'select';
  $('demoBar')?.classList.add('hidden');
  $('trainBar').classList.add('hidden');
  $('trialBar').classList.add('hidden');
  $('trainOverlay').classList.add('hidden');
  heroMode = false; heroToken++;
  $('hero').classList.add('hidden');
  if (heroFighter) heroFighter.group.visible = false;
  document.body.classList.remove('fighting');
  $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
  $('pauseOverlay').classList.add('hidden'); $('endOverlay').classList.add('hidden');
  if (player) player.group.visible = false;
  if (enemy) enemy.group.visible = false;
  if (ally) ally.group.visible = false;
  $('allyHud')?.classList.add('hidden');
  if (guide.active) endGuide(false);
  projectiles.forEach(p => releaseProjectileMesh(p.mesh)); projectiles.length = 0;
  $('select').classList.remove('hidden');
  void showPreview(playerEl);
  refreshSelectMeta();
}



/* ================= Dynamic weather evolution (Round 14) =================
   Arena weather breathes over the match: it intensifies round by round,
   peaks into a storm (lightning flashes honour the flash slider +
   reduce-flash), then clears. Rain/snow leave cheap pooled accumulation
   discs (puddles / snow patches) that grow while it pours and fade as
   it clears. Particle counts scale with level AND quality tier. */
const weather = { level: 0.45, target: 0.45, timer: 14, boltTimer: 6, accum: 0, announced: '' };
const STORM_MAPS: MapId[] = ['water', 'falls', 'night', 'spirit', 'balance'];
const ACCUM_MAPS: Partial<Record<MapId, number>> = { water: 0x9fd4ff, falls: 0x9fd4ff, night: 0xe8f2ff, spirit: 0xb8fff2 };
const accumDiscs: THREE.Mesh[] = [];
function ensureAccumDiscs() {
  if (accumDiscs.length) return;
  const geo = new THREE.CircleGeometry(1, 22);
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0, depthWrite: false }));
    const a = rand(0, Math.PI * 2), r = rand(1.5, ARENA_R - 1.5);
    m.position.set(Math.cos(a) * r, 0.055 + i * 0.0006, Math.sin(a) * r);
    m.rotation.x = -Math.PI / 2;
    m.scale.setScalar(rand(0.9, 2.4));
    m.renderOrder = 2;
    m.visible = false;
    scene.add(m);
    accumDiscs.push(m);
  }
}
function weatherRoundBoost() {
  // each round the sky gets moodier; the decider round peaks
  weather.target = round >= 3 ? rand(0.88, 1) : round === 2 ? rand(0.62, 0.85) : rand(0.38, 0.58);
  weather.timer = rand(16, 26);
}
function updateWeather(dt: number) {
  if (phase !== 'fight' && phase !== 'intro' && phase !== 'roundEnd') return;
  if (arenaCustomActive() && arenaCustom.weather !== 'auto') {
    weather.level = weather.target = arenaCustom.weather === 'storm' ? 0.95 : 0.12; // editor pin
    weather.timer = 9999;
  }
  weather.timer -= dt;
  if (weather.timer <= 0) {
    weather.timer = rand(16, 28);
    // evolve: mostly intensify, sometimes clear for contrast
    weather.target = Math.random() < 0.3 ? rand(0.12, 0.34) : clamp(weather.level + rand(0.18, 0.42), 0.3, 1);
  }
  weather.level += clamp(weather.target - weather.level, -dt * 0.045, dt * 0.045);
  const lvl = weather.level;
  if (lvl > 0.82 && weather.announced !== 'storm') {
    weather.announced = 'storm';
    if (STORM_MAPS.includes(currentMap)) announce('العاصفة تشتد!', 750, '#b3e5fc');
  } else if (lvl < 0.3 && weather.announced !== 'clear') {
    weather.announced = 'clear';
    announce('السماء تصفو…', 750, '#fff9c4');
  } else if (lvl >= 0.3 && lvl <= 0.82) weather.announced = '';
  // lightning in storm peaks — flash slider + reduce-flash respected via flashScreen
  if (STORM_MAPS.includes(currentMap) && lvl > 0.74 && quality > 0) {
    weather.boltTimer -= dt * (0.5 + lvl);
    if (weather.boltTimer <= 0) {
      weather.boltTimer = rand(3.5, 8);
      flashScreen(0.16 + lvl * 0.2);
      audio.play('thunder', { vol: 0.32 + lvl * 0.3 });
      const bx = rand(-13, 13), bz = rand(-13, 13);
      spawnParticles(new THREE.Vector3(bx, 7.5, bz), 0xe1f5fe, 16, 0.5, 0.4, -9, -16, 2.6);
    }
  }
  // puddle / snow accumulation
  const accumCol = ACCUM_MAPS[currentMap];
  if (accumCol !== undefined) {
    ensureAccumDiscs();
    weather.accum = clamp(weather.accum + (lvl > 0.55 ? dt * 0.03 * lvl : -dt * 0.02), 0, 1);
    accumDiscs.forEach((d, i) => {
      const local = clamp(weather.accum * 1.5 - (i / accumDiscs.length) * 0.55, 0, 1);
      d.visible = local > 0.02;
      (d.material as THREE.MeshBasicMaterial).color.set(accumCol);
      (d.material as THREE.MeshBasicMaterial).opacity = local * (currentMap === 'night' ? 0.34 : 0.26);
    });
  } else if (accumDiscs.length) {
    weather.accum = Math.max(0, weather.accum - dt * 0.05);
    for (const d of accumDiscs) d.visible = weather.accum > 0.03;
  }
  winterSnowTick(dt); // Round 21: snow variant overrides accumulation discs
}
/* ================= Local tournament bracket (Round 14) =================
   4/8 entrants, single elimination. AI kind: Amine + AI masters (AI-vs-AI
   matches simulate instantly). Hotseat kind: named humans on one device,
   played with the local-2P controls. Persisted mid-tournament for resume. */
interface TourneyEntrant { name: string; el: ElementId; human: boolean }
interface TourneyMatch { a: number; b: number; winner: number }
interface TourneyState { size: number; kind: 'ai' | 'hotseat'; entrants: TourneyEntrant[]; rounds: TourneyMatch[][]; champion: number; xpAwarded: boolean }
let tourney: TourneyState | null = (() => {
  try { const raw = JSON.parse(localStorage.getItem('el-tourney-v1') || 'null'); return raw && Array.isArray(raw.entrants) && Array.isArray(raw.rounds) ? raw as TourneyState : null; }
  catch { return null; }
})();
let tourneyMatch: { round: number; match: number; a: number; b: number } | null = null;
let tourneySizeChoice = 4;
let tourneyKindChoice: 'ai' | 'hotseat' = 'ai';
function saveTourney() {
  try {
    if (tourney) localStorage.setItem('el-tourney-v1', JSON.stringify(tourney));
    else localStorage.removeItem('el-tourney-v1');
  } catch { /* private mode */ }
}
const tourneyRoundName = (size: number, r: number) =>
  size === 8 ? (r === 0 ? 'ربع النهائي' : r === 1 ? 'نصف النهائي' : 'النهائي')
    : (r === 0 ? 'نصف النهائي' : 'النهائي');
function createTourney(size: number, kind: 'ai' | 'hotseat', names: string[]) {
  const els: ElementId[] = ['water', 'earth', 'fire', 'air'];
  const startAt = els.indexOf(playerEl);
  const entrants: TourneyEntrant[] = [];
  for (let i = 0; i < size; i++) {
    const el = els[(startAt + i) % 4];
    if (kind === 'ai') {
      entrants.push(i === 0
        ? { name: 'أنت', el: playerEl, human: true }
        : { name: ELEMENTS[el].title, el, human: false });
    } else {
      entrants.push({ name: (names[i] || '').trim().slice(0, 18) || `لاعب ${i + 1}`, el, human: true });
    }
  }
  const rounds: TourneyMatch[][] = [];
  let count = size;
  while (count > 1) {
    const ms: TourneyMatch[] = [];
    for (let i = 0; i < count; i += 2) ms.push({ a: rounds.length === 0 ? i : -1, b: rounds.length === 0 ? i + 1 : -1, winner: -1 });
    rounds.push(ms);
    count /= 2;
  }
  tourney = { size, kind, entrants, rounds, champion: -1, xpAwarded: false };
  tourneyMatch = null;
  saveTourney();
  simulateTourneyAI();
  renderTourney();
}
function tourneyAdvance() {
  if (!tourney) return;
  for (let r = 0; r < tourney.rounds.length - 1; r++) {
    const cur = tourney.rounds[r], next = tourney.rounds[r + 1];
    for (let m = 0; m < next.length; m++) {
      if (cur[m * 2].winner >= 0) next[m].a = cur[m * 2].winner;
      if (cur[m * 2 + 1].winner >= 0) next[m].b = cur[m * 2 + 1].winner;
    }
  }
  const final = tourney.rounds[tourney.rounds.length - 1][0];
  if (final.winner >= 0) tourney.champion = final.winner;
  saveTourney();
}
/** AI-vs-AI matches resolve instantly (power + luck); human matches wait. */
function simulateTourneyAI() {
  if (!tourney || tourney.kind !== 'ai') { tourneyAdvance(); return; }
  let changed = true;
  while (changed) {
    changed = false;
    tourneyAdvance();
    for (const round of tourney.rounds) for (const m of round) {
      if (m.winner >= 0 || m.a < 0 || m.b < 0) continue;
      const ea = tourney.entrants[m.a], eb = tourney.entrants[m.b];
      if (ea.human || eb.human) continue;
      const pa = ELEMENTS[ea.el].power * (ELEMENTS[ea.el].beats === eb.el ? 1.25 : 1) * rand(0.82, 1.18);
      const pb = ELEMENTS[eb.el].power * (ELEMENTS[eb.el].beats === ea.el ? 1.25 : 1) * rand(0.82, 1.18);
      m.winner = pa >= pb ? m.a : m.b;
      changed = true;
    }
  }
  tourneyAdvance();
}
function nextTourneyMatch(): { round: number; match: number; a: number; b: number } | null {
  if (!tourney || tourney.champion >= 0) return null;
  simulateTourneyAI();
  for (let r = 0; r < tourney.rounds.length; r++)
    for (let m = 0; m < tourney.rounds[r].length; m++) {
      const mt = tourney.rounds[r][m];
      if (mt.winner < 0 && mt.a >= 0 && mt.b >= 0) return { round: r, match: m, a: mt.a, b: mt.b };
    }
  return null;
}
function renderTourney() {
  const panel = document.getElementById('tourneyPanel'); if (!panel) return;
  panel.classList.toggle('hidden', mode !== 'tourney');
  const namesRow = document.getElementById('tourneyNamesRow');
  if (namesRow) namesRow.classList.toggle('hidden', tourneyKindChoice !== 'hotseat');
  const namesBox = document.getElementById('tourneyNames');
  if (namesBox && tourneyKindChoice === 'hotseat' && namesBox.children.length !== tourneySizeChoice) {
    const old = [...namesBox.querySelectorAll('input')].map(i => (i as HTMLInputElement).value);
    namesBox.innerHTML = '';
    for (let i = 0; i < tourneySizeChoice; i++) {
      const inp = document.createElement('input');
      inp.placeholder = `اسم اللاعب ${i + 1}`;
      inp.maxLength = 18;
      inp.value = old[i] || '';
      namesBox.appendChild(inp);
    }
  }
  const view = document.getElementById('bracketView');
  const status = document.getElementById('tourneyStatus');
  if (!view || !status) return;
  if (!tourney) {
    view.innerHTML = '';
    status.textContent = 'اختر العدد والنوع ثم «بطولة جديدة» — تُحفظ البطولة وتقدر تكملها لاحقاً.';
    return;
  }
  const nxt = nextTourneyMatch();
  view.innerHTML = tourney.rounds.map((round, r) => `
    <div class="bRound"><h4>${tourneyRoundName(tourney!.size, r)}</h4>
    ${round.map((m, mi) => {
      const line = (idx: number) => {
        if (idx < 0) return '<span class="out">في الانتظار…</span>';
        const e = tourney!.entrants[idx];
        const cls = m.winner === idx ? 'win' : m.winner >= 0 ? 'out' : '';
        return `<span class="${cls}">${EL_SHAPE[e.el]} ${e.name} • ${ELEMENTS[e.el].ar}${m.winner === idx ? ' ✓' : ''}</span>`;
      };
      const isNext = !!nxt && nxt.round === r && nxt.match === mi;
      return `<div class="bMatch ${isNext ? 'next' : ''}">${line(m.a)}<br/>ضد ${line(m.b)}</div>`;
    }).join('')}
    </div>`).join('')
    + (tourney.champion >= 0
      ? `<div class="bRound"><h4>البطل</h4><div class="bMatch next"><span class="win">${EL_SHAPE[tourney.entrants[tourney.champion].el]} ${tourney.entrants[tourney.champion].name}</span><br/>${ELEMENTS[tourney.entrants[tourney.champion].el].title}</div></div>`
      : '');
  status.textContent = tourney.champion >= 0
    ? `البطل: ${tourney.entrants[tourney.champion].name}! ابدأ بطولة جديدة للتحدي التالي.`
    : nxt
      ? `المباراة التالية: ${tourney.entrants[nxt.a].name} ضد ${tourney.entrants[nxt.b].name} (${tourneyRoundName(tourney.size, nxt.round)})`
      : 'البطولة محفوظة — أكملها متى شئت.';
  const nextBtn = document.getElementById('tourneyNext') as HTMLButtonElement | null;
  if (nextBtn) nextBtn.disabled = !nxt;
}
async function startTourneyMatch() {
  if (!tourney) {
    const names = [...document.querySelectorAll('#tourneyNames input')].map(i => (i as HTMLInputElement).value);
    createTourney(tourneySizeChoice, tourneyKindChoice, names);
  }
  const nxt = nextTourneyMatch();
  if (!nxt || !tourney) { renderTourney(); toast(tourney && tourney.champion >= 0 ? `البطل ${tourney.entrants[tourney.champion].name} — ابدأ بطولة جديدة` : 'لا مباراة جاهزة الآن', 2800); return; }
  tourneyMatch = nxt;
  const ea = tourney.entrants[nxt.a], eb = tourney.entrants[nxt.b];
  // human (AI kind) always plays as the left/player fighter
  const mine = tourney.kind === 'ai' && eb.human && !ea.human ? eb : ea;
  const foe = mine === ea ? eb : ea;
  playerEl = mine.el;
  opponentChoice = foe.el;
  mode = tourney.kind === 'hotseat' ? 'versus' : 'duel';
  document.querySelectorAll('#cards .card').forEach(c => c.classList.toggle('sel', (c as HTMLElement).dataset.el === playerEl));
  renderCosmetics();
  audio.ensure(); audio.play('uiConfirm');
  toast(`بطولة • ${tourneyRoundName(tourney.size, nxt.round)}: ${ea.name} ضد ${eb.name}`, 3200);
  await startMatch();
  // entrant names on the HUD (startMatch wrote generic titles)
  $('nameP').innerHTML = shapeTag(playerEl) + `${mine.name} • ${ELEMENTS[playerEl].title}`;
  $('nameE').innerHTML = shapeTag(enemyEl) + `${foe.name} • ${ELEMENTS[enemyEl].title}`;
}
/** Intercept match end while a tournament match is live. Returns true if handled. */
function afterTourneyRound(): boolean {
  if (!tourneyMatch || !tourney) return false;
  if (winsP < 2 && winsE < 2) { round++; startRound(); return true; }
  const { round: r, match: m, a, b } = tourneyMatch;
  const ea = tourney.entrants[a], eb = tourney.entrants[b];
  const mineIsA = !(tourney.kind === 'ai' && eb.human && !ea.human);
  const winnerIdx = winsP >= 2 ? (mineIsA ? a : b) : (mineIsA ? b : a);
  tourney.rounds[r][m].winner = winnerIdx;
  tourneyMatch = null;
  simulateTourneyAI();
  phase = 'matchEnd';
  const winner = tourney.entrants[winnerIdx];
  const humanWon = tourney.kind === 'ai' ? winner.human : true;
  if (player) player.play(winsP >= 2 ? 'cheer' : 'stance', winsP >= 2);
  if (enemy && winsE >= 2) enemy.play('cheer', true);
  audio.sting(humanWon);
  let xpMsg = '';
  if (tourney.kind === 'ai') {
    xpMsg = recordMatchEnd(winner.human);
    if (winner.human) { progress.wins++; progress.save(); }
  } else {
    xpMsg = [awardXP(35), awardMastery(playerEl, 15)].filter(Boolean).join(' • ');
  }
  const isChampion = tourney.champion >= 0;
  if (isChampion && !tourney.xpAwarded) {
    tourney.xpAwarded = true; saveTourney();
    const bonus = tourney.size === 8 ? 220 : 140;
    const champMsg = awardXP(tourney.kind === 'ai' && !winner.human ? 30 : bonus);
    xpMsg = [xpMsg, champMsg, `جائزة البطولة +${bonus} XP`].filter(Boolean).join(' • ');
    spawnRing((winsP >= 2 ? player : enemy)?.pos() ?? new THREE.Vector3(), 0xffd54f, 9, 1.1, 0.3);
  }
  if (xpMsg) setTimeout(() => toast(xpMsg, 4000), 800);
  $('endTitle').textContent = isChampion ? `بطل البطولة: ${winner.name}!` : `تأهل ${winner.name}!`;
  $('endTitle').style.color = '#ffd54f';
  const nxt = nextTourneyMatch();
  $('endSub').textContent = isChampion
    ? `${winner.name} (${ELEMENTS[winner.el].title}) يرفع كأس العناصر • بطولة ${tourney.size} مشاركين`
    : `${ea.name} ${winsP} — ${winsE} ${eb.name} • ${tourneyRoundName(tourney.size, r)}${nxt ? ` • التالية: ${tourney.entrants[nxt.a].name} ضد ${tourney.entrants[nxt.b].name}` : ''}`;
  fillEndStats();
  ($('rematchBtn') as HTMLButtonElement).textContent = isChampion ? 'بطولة جديدة' : 'المباراة التالية في البطولة';
  $('endOverlay').classList.remove('hidden');
  refreshSelectMeta();
  return true;
}

/* ================= AI ================= */

/* ================= Custom AI sliders (Round 14) =================
   Versus (duel) + training dummy AI: aggression / defense / skill use /
   reaction speed multipliers with presets. Balanced = exactly the old
   behaviour (all ×1), so nothing regresses unless Amine moves a slider. */
interface CustomAI { agg: number; def: number; skill: number; react: number }
const AI_PRESETS: Record<string, CustomAI> = {
  calm: { agg: 0.55, def: 1.25, skill: 0.6, react: 0.65 },
  balanced: { agg: 1, def: 1, skill: 1, react: 1 },
  fierce: { agg: 1.55, def: 0.8, skill: 1.45, react: 1.5 },
};
const customAI: CustomAI = (() => {
  let raw: Record<string, unknown> = {};
  try { raw = JSON.parse(localStorage.getItem('el-custom-ai-v1') || '{}'); } catch { /* ignore */ }
  const n = (v: unknown) => (typeof v === 'number' && isFinite(v) ? clamp(v, 0.3, 1.8) : 1);
  return { agg: n(raw.agg), def: n(raw.def), skill: n(raw.skill), react: n(raw.react) };
})();
function saveCustomAI() { try { localStorage.setItem('el-custom-ai-v1', JSON.stringify(customAI)); } catch { /* private mode */ } }
function aiPresetName(): string {
  for (const [k, v] of Object.entries(AI_PRESETS))
    if (Math.abs(v.agg - customAI.agg) < 0.01 && Math.abs(v.def - customAI.def) < 0.01
      && Math.abs(v.skill - customAI.skill) < 0.01 && Math.abs(v.react - customAI.react) < 0.01) return k;
  return 'custom';
}
/* Per-master personalities (Round 8): same difficulty, different fighter feel */
const PERSONALITY: Record<ElementId, { name: string; desc: string; pref: number; agg: number; block: number; dash: number; jump: number; skill: number; strafe: number }> = {
  water: { name: 'المدافعة الصبورة', desc: 'تحافظ على المسافة وتردّ في اللحظة المناسبة', pref: 9.5, agg: 0.78, block: 1.45, dash: 0.8, jump: 0.7, skill: 1.05, strafe: 0.45 },
  earth: { name: 'الجبل الثابت', desc: 'يتقدم ببطء ويعاقب كل اقتراب بضربات ثقيلة', pref: 6.2, agg: 0.9, block: 1.25, dash: 0.45, jump: 0.35, skill: 0.95, strafe: 0.3 },
  fire: { name: 'المهاجم الناري', desc: 'ضغط متواصل بلا تراجع — احذر انفجاراته', pref: 6.8, agg: 1.35, block: 0.6, dash: 1.3, jump: 1, skill: 1.15, strafe: 0.6 },
  air: { name: 'المخادع الطائر', desc: 'يقفز ويدور حولك ويضرب من حيث لا تتوقع', pref: 5.6, agg: 1.05, block: 0.8, dash: 1.7, jump: 2.2, skill: 1, strafe: 1.05 },
  spirit: { name: 'الحارس الصامت', desc: 'هادئ وصبور — يطهّر حالاتك ويظهر خلفك فجأة', pref: 7.4, agg: 0.92, block: 1.3, dash: 1.25, jump: 0.9, skill: 1.18, strafe: 0.72 },
};
/* Player habit tracking for hard/master adaptation (decays over time) */
const habits = { light: 0, projectile: 0, block: 0, dash: 0 };
const ai = { think: 0, moveDir: new THREE.Vector2(0, 0), wantBlock: 0, strafeSign: 1 };
function updateAI(dt: number) {
  if (!player || !enemy || mode === 'versus' || mode === 'online' || phase !== 'fight') return;
  if (guide.active && guide.step < 3) return; // guided first fight: foe waits while you learn
  if (mode === 'trials') return; // dummy stands still for trials
  if (mode === 'training' && train.dummy !== 'ai') return;
  const d = DIFF[difficulty];
  const e = enemy, p = player;
  /* Defensive tech AI: break throws, wake up instead of lying there */
  if (!e.dead && e.throwWindow > 0 && Math.random() < dt * (2 + d.skill * 3.4)) { breakThrow(e, p); return; }
  if (!e.dead && e.downTime > 0.3 && e.grounded && Math.random() < dt * (1.4 + d.skill * 1.8)) {
    tryWake(e, p, Math.random() < 0.55 ? 'roll' : 'rise');
    return;
  }
  if (!e.dead && !e.grounded && (e.stun > 0 || e.juggleCount > 0) && Math.random() < dt * (1 + d.skill * 1.6)) tryAirTech(e);
  if (e.dead || e.stun > 0 || e.frozenTime > 0 || e.castLock > 0.35) { if (mode !== 'training') e.blocking = false; return; }
  /* Boss phase 2 pattern: cycling elemental barrage on a telegraphed timer */
  if (e.isBoss && bossPhase2) {
    bossCycleTimer -= dt; bossBarrageTimer -= dt;
    if (bossBarrageTimer <= 0) {
      bossBarrageTimer = bossPhase3 ? rand(2.9, 3.7) : rand(3.4, 4.4);
      if (bossPhase3) bossBarrage3(e, p); else bossBarrage(e, p);
    }
  }
  ai.think -= dt;
  const toP = p.pos().clone().sub(e.pos()); toP.y = 0;
  const dist = toP.length(); toP.normalize();
  const pers = PERSONALITY[e.def.id];
  const smart = difficulty === 'hard' || difficulty === 'master';
  if (ai.think <= 0) {
    ai.think = d.react * rand(0.7, 1.3) * (e.isBoss && bossPhase3 ? 0.64 : e.isBoss && bossPhase2 ? 0.78 : 1) / customAI.react;
    ai.strafeSign = Math.random() < 0.5 ? -1 : 1;
    // habits decay so adaptation follows recent play, not ancient history
    habits.light *= 0.82; habits.projectile *= 0.82; habits.block *= 0.82; habits.dash *= 0.82;
    // react to incoming projectiles
    const incoming = projectiles.some(pr => isPlayerSide(pr.owner) && pr.mesh.position.distanceTo(e.pos()) < 7);
    // dodge telegraphed eruptions underfoot
    const eruptionDanger = eruptions.some(er => isPlayerSide(er.owner) && Math.hypot(er.pos.x - e.pos().x, er.pos.z - e.pos().z) < er.radius + 0.6);
    if (eruptionDanger && Math.random() < d.skill && e.stamina > 22) {
      const away = e.pos().clone().sub(eruptions[0].pos).setY(0).normalize();
      doDash(e, away.lengthSq() > 0.01 ? away : new THREE.Vector3(-toP.x, 0, -toP.z));
    }
    /* Adaptation (hard/master): read the player's habits and answer them */
    let blockBonus = 0, dashBonus = 0, pressureBonus = 0;
    if (rivalMatch) { // rival remembers across matches, not just this one
      const [rh, rn] = rivalTopHabit();
      if (rn >= 5 && (rh === 'light' || rh === 'dash')) blockBonus += 0.3;
      if (rn >= 5 && rh === 'projectile') dashBonus += 0.35;
      if (rn >= 5 && rh === 'block') pressureBonus += 0.32;
      if (rn >= 5 && (rh === 'heavy' || rh === 'special' || rh === 'sub')) blockBonus += 0.22;
    }
    if (smart) {
      if (habits.light > 3.2) blockBonus = 0.34; // light spam -> block/parry more
      if (habits.projectile > 3.2) dashBonus = 0.4; // projectile spam -> dash through
      if (habits.block > 3) pressureBonus = 0.35; // turtle -> heavy/grab pressure
      if (habits.dash > 3.4) blockBonus += 0.18; // dash-in spam -> hold block
    }
    // anti-block: if player turtles, approach + heavy/grab pressure
    if (p.blocking && dist > 3 && Math.random() < 0.5 * d.aggression * pers.agg) ai.wantBlock = 0;
    if (incoming && Math.random() < ((d.block + 0.25) * pers.block + blockBonus) * customAI.def) ai.wantBlock = rand(0.35, 0.7);
    else if (Math.random() < (d.block * 0.4 * pers.block + blockBonus * 0.7) * customAI.def) ai.wantBlock = rand(0.3, 0.6);
    // decisions
    const r = Math.random();
    const agg = d.aggression * pers.agg * customAI.agg;
    const skill = d.skill * pers.skill * customAI.skill;
    /* Reaction plays: exploit elemental status like a human would */
    const reactionPlay = smart && (
      (e.def.id === 'fire' && p.wetTime > 0 && e.cooldowns.sub <= 0 && e.energy >= 45 && dist < 15) // lightning conducts
      || (p.frozenTime > 0 && e.cooldowns.heavy <= 0 && e.energy >= 18 && dist < 15) // shatter the ice
      || (e.def.id === 'air' && p.burnTime > 0 && e.cooldowns.light <= 0 && dist < 15)); // fan the flames
    if (reactionPlay && r < 0.85) {
      if (e.def.id === 'fire' && p.wetTime > 0) castSubBending(e, p);
      else if (p.frozenTime > 0) castHeavy(e, p);
      else castLight(e, p);
    }
    else if (e.energy >= 100 && dist < 13 && r < 0.75 * skill) castUltimate(e, p, smart && Math.random() < 0.35);
    else if (smart && e.cooldowns.sub <= 0 && e.energy >= 45 && dist > 3 && dist < 14 && r < 0.3 * skill) castSubBending(e, p);
    else if (e.cooldowns.special <= 0 && e.energy >= 30 && dist > 3 && dist < 15 && r < 0.42 * skill) castSpecial(e, p);
    else if (e.cooldowns.heavy <= 0 && e.energy >= 18 && dist > 3.5 && dist < 15 && r < 0.5 * skill + pressureBonus) castHeavy(e, p);
    else if (e.cooldowns.light <= 0 && dist > 2.2 && dist < 16 && r < 0.85 * agg + 0.25) castLight(e, p);
    else if (dist < 2.6 && r < 0.6 * pers.agg + pressureBonus) { // melee punch
      e.play('punch', false, 1.6); e.castLock = 0.35; audio.play('meleeSwing', { pan: panOf(e) });
      setTimeout(() => { if (phase === 'fight' && enemy && !p.dead && p.pos().distanceTo(enemy.pos()) < 3) dealDamage(p, enemy, 8, toP, 4.5); }, 180);
    }
    if (Math.random() < 0.16 * agg * pers.dash + dashBonus * 0.5 && e.stamina > 30) doDash(e, Math.random() < 0.6 ? toP : new THREE.Vector3(-toP.z * ai.strafeSign, 0, toP.x * ai.strafeSign));
    if (incoming && dashBonus > 0 && Math.random() < dashBonus && e.stamina > 22)
      doDash(e, new THREE.Vector3(-toP.z * ai.strafeSign, 0, toP.x * ai.strafeSign));
    if (Math.random() < 0.1 * pers.jump) doJump(e);
  }
  ai.wantBlock -= dt;
  const wasBlocking = e.blocking;
  e.blocking = ai.wantBlock > 0 && e.stamina > 8;
  if (e.blocking && !wasBlocking) { e.blockStart = performance.now() / 1000; e.play('block', true); }
  if (!e.blocking && wasBlocking && !e.busy) e.play('stance', true);
  // movement: preferred range + strafe weight from personality
  const pref = pers.pref * clamp(1.18 - customAI.agg * 0.18, 0.72, 1.25); // aggressive AI closes in, calm keeps distance
  const move = new THREE.Vector3();
  if (!e.blocking) {
    if (dist > pref + 1.2) move.add(toP);
    else if (dist < pref - 2.4) move.add(toP.clone().multiplyScalar(-0.8));
    move.add(new THREE.Vector3(-toP.z * ai.strafeSign, 0, toP.x * ai.strafeSign).multiplyScalar(pers.strafe));
    // avoid arena edge
    const fromCenter = e.pos().clone().setY(0);
    if (fromCenter.length() > ARENA_R - 3) move.add(fromCenter.normalize().multiplyScalar(-1.1));
    move.normalize();
  }
  moveFighter(e, move, dt, d.speed);
  e.facing = Math.atan2(toP.x, toP.z);
}
function moveFighter(f: Fighter, dir: THREE.Vector3, dt: number, speedMult = 1) {
  if (f.dead || f.stun > 0 || f.frozenTime > 0) return;
  const speed = f.def.speed * speedMult * (f.isPlayer && (mode === 'survival' || mode === 'tower') ? boons.speed : 1) * (f.isPlayer && runMod.id === 'swift' ? 1.22 : 1) * (f.blocking ? 0.35 : 1) * (f.avatarState > 0 ? 1.18 : 1) * (f.slowTime > 0 ? 0.55 : 1) * (f.armorTime > 0 ? 0.85 : 1) * (f.wetTime > 0 ? 0.92 : 1) * (inPool(f) ? 0.7 : 1);
  f.vel.x += dir.x * speed * dt * 7;
  f.vel.z += dir.z * speed * dt * 7;
  const moving = dir.lengthSq() > 0.05;
  const foeF = foeOf(f);
  const lockFacing = ((f.isPlayer && settings.lockOn) || ((mode === 'versus' || mode === 'coop' || (mode === 'online' && online.isHost)) && !f.isPlayer)) && foeF && !foeF.dead && phase === 'fight';
  if (lockFacing && foeF) {
    const toE = foeF.pos().clone().sub(f.pos());
    f.facing = Math.atan2(toE.x, toE.z);
  }
  if (!f.busy && f.grounded && !f.blocking) {
    const spd = Math.hypot(f.vel.x, f.vel.z);
    const wasFast = f.lastLocoSpeed > 3.2 || f.current === 'run';
    const runSpeed = clamp(0.84 + spd * 0.075, 0.92, 1.3);
    const walkSpeed = clamp(0.78 + spd * 0.16, 0.85, 1.28);
    if (spd > 0.62 && lockFacing && moving) {
      // strafe/backpedal animation relative to enemy-facing
      const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
      const fwd = dir.x * fx + dir.z * fz;
      const side = dir.x * fz - dir.z * fx;
      if (Math.abs(side) > Math.abs(fwd) * 1.15) f.play(side > 0 ? 'strafeR' : 'strafeL', true, clamp(0.95 + spd * 0.09, 1, 1.42));
      else if (fwd < -0.35) f.play('walk', true, -walkSpeed);
      else if (spd > 3.4 || (f.current === 'run' && spd > 2.85)) f.play('run', true, runSpeed);
      else f.play('walk', true, walkSpeed, wasFast ? 0.3 : undefined);
    }
    else if (spd > 3.4 || (f.current === 'run' && spd > 2.85 && moving)) f.play('run', true, runSpeed);
    else if (spd > 0.62 || (f.current === 'walk' && spd > 0.42 && moving)) f.play('walk', true, walkSpeed, wasFast ? 0.3 : undefined);
    else f.play('stance', true, 1, wasFast ? 0.38 : f.current === 'walk' || f.current.startsWith('strafe') ? 0.3 : undefined);
    f.lastLocoSpeed = spd;
  }
  if (moving && f.isPlayer && !lockFacing) {
    if (f.castLock <= 0) f.facing = Math.atan2(dir.x, dir.z);
  }
}

/* ================= Input ================= */
const keys = new Set<string>();
/* Local 2P (Round 9): P2 keyboard (arrows + 1/2/3/4/0/Enter/RShift) or pad 2 */
let p2BlockHeld = false;
let pad2Move = { x: 0, y: 0 };
const p2Buffer: { action: ActionName; at: number }[] = [];
function p2MoveDir(): THREE.Vector3 {
  if (mode === 'online' && online.isHost) return online.remoteMove.clone();
  let ix = 0, iz = 0;
  if (keys.has('arrowup')) iz += 1;
  if (keys.has('arrowdown')) iz -= 1;
  if (keys.has('arrowleft')) ix -= 1;
  if (keys.has('arrowright')) ix += 1;
  ix += pad2Move.x; iz += -pad2Move.y;
  const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
  const dir = new THREE.Vector3(-sin * iz + cos * ix, 0, -cos * iz - sin * ix);
  if (dir.lengthSq() > 1) dir.normalize();
  return dir;
}
const p2Fighter = (): Fighter | null => mode === 'coop' ? ally : enemy;
function setBlockP2(on: boolean) {
  p2BlockHeld = on;
  const f = p2Fighter();
  if (!f || f.dead || (mode !== 'versus' && mode !== 'coop' && !(mode === 'online' && online.isHost))) return;
  if (on && tryDefensiveTech(f, foeOf(f), 'block')) return;
  if (on && !f.blocking) { f.blockStart = performance.now() / 1000; f.play('block', true); }
  f.blocking = on && f.stamina > 2;
  if (!on && !f.busy) f.play('stance', true);
}
function queueActionP2(action: ActionName) {
  const f = p2Fighter();
  if (phase !== 'fight' || !player || !enemy || !f || (mode !== 'versus' && mode !== 'coop' && !(mode === 'online' && online.isHost))) return;
  if (tryDefensiveTech(f, foeOf(f), action)) return;
  p2Buffer.push({ action, at: performance.now() / 1000 });
  if (p2Buffer.length > 4) p2Buffer.shift();
  processP2Buffer();
}
function processP2Buffer() {
  const f = p2Fighter();
  if (phase !== 'fight' || !player || !enemy || !f || (mode !== 'versus' && mode !== 'coop' && !(mode === 'online' && online.isHost))) { p2Buffer.length = 0; return; }
  const now = performance.now() / 1000;
  while (p2Buffer.length && now - p2Buffer[0].at > 0.3) p2Buffer.shift();
  if (!p2Buffer.length) return;
  if (f.dead || f.stun > 0 || f.frozenTime > 0 || f.castLock > 0.05) return;
  const { action } = p2Buffer.shift()!;
  const foe = foeOf(f);
  if (action === 'light') castLight(f, foe);
  else if (action === 'heavy') castHeavy(f, foe);
  else if (action === 'ult') castUltimate(f, foe);
  else if (action === 'jump') doJump(f);
  else if (action === 'dash') doDash(f, p2MoveDir());
  else if (action === 'special') castSpecial(f, foe);
}
const joy = { active: false, x: 0, y: 0, id: -1 };
let lastJoyPushAt = -9, joyPushed = false;
let blockHeld = false;
addEventListener('keydown', e => {
  audio.ensure();
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
  if (keys.has(k)) return; keys.add(k);
  if (heroMode && (k === 'enter' || k === ' ')) { enterSelect(); return; }
  if (phase === 'vs') { skipVS(); return; }
  if (phase === 'paused' && (k === 'p' || k === 'escape')) { togglePause(false); return; }
  if (phase !== 'fight' || !player || !enemy) {
    if ((k === 'p' || k === 'escape') && (phase === 'fight')) togglePause(true);
    return;
  }
  if (mode === 'versus' || mode === 'coop') {
    if (k === '1') queueActionP2('light');
    else if (k === '2') queueActionP2('heavy');
    else if (k === '3') queueActionP2('special');
    else if (k === '4') queueActionP2('ult');
    else if (k === 'enter') queueActionP2('jump');
    else if (e.key === 'Shift' && e.location === 2) queueActionP2('dash');
    else if (k === '0') setBlockP2(true);
  }
  if (k === 'j') queueAction('light');
  else if (k === 'k') queueAction('heavy');
  else if (k === 'u') queueAction('ult');
  else if (k === 'i') queueAction('special');
  else if (k === ' ') queueAction('jump');
  else if (k === 'shift' && !((mode === 'versus' || mode === 'coop') && e.location === 2)) queueAction('dash');
  else if (k === 'l') setBlock(true);
  else if (k === 'p' || k === 'escape') togglePause(true);
  else if (k === 'm') toggleMute();
});
addEventListener('keyup', e => {
  const k = e.key.toLowerCase(); keys.delete(k);
  if (k === 'l') setBlock(false);
  if (k === '0') setBlockP2(false);
});
function setBlock(on: boolean) {
  /* Accessibility: toggle-block mode — press once to raise guard, press again to drop it */
  if (!settings.blockHold) {
    if (!on) return; // release does nothing in toggle mode
    on = !blockHeld;
  }
  blockHeld = on;
  if (isOnlineGuest()) { onlineSend({ t: 'block', on }); $('btnBlock').classList.toggle('held', on); return; }
  if (on) habits.block = Math.min(8, habits.block + 0.7);
  if (!player || player.dead) return;
  if (on) guideEvent('block');
  if (on && enemy && phase === 'fight' && tryDefensiveTech(player, enemy, 'block')) return;
  if (on && !player.blocking) { player.blockStart = performance.now() / 1000; player.play('block', true); }
  player.blocking = on && player.stamina > 2;
  if (!on && !player.busy) player.play('stance', true);
  $('btnBlock').classList.toggle('held', on);
}
function currentMoveDir(): THREE.Vector3 {
  const dir = new THREE.Vector3();
  let ix = 0, iz = 0;
  if (keys.has('w') || (mode !== 'versus' && mode !== 'coop' && keys.has('arrowup'))) iz += 1;
  if (keys.has('s') || (mode !== 'versus' && mode !== 'coop' && keys.has('arrowdown'))) iz -= 1;
  if (keys.has('a') || (mode !== 'versus' && mode !== 'coop' && keys.has('arrowleft'))) ix -= 1;
  if (keys.has('d') || (mode !== 'versus' && mode !== 'coop' && keys.has('arrowright'))) ix += 1;
  if (joy.active) { ix += joy.x; iz += -joy.y; }
  ix += padMove.x; iz += -padMove.y;
  const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
  // camera forward on ground
  dir.x = -sin * iz + cos * ix;
  dir.z = -cos * iz - sin * ix;
  if (dir.lengthSq() > 1) dir.normalize();
  return dir;
}
/* Camera drag (mouse + touch on canvas) */
let dragging = false, lastPX = 0, lastPY = 0, dragId = -1, dragMoved = 0, dragStart = 0;
const cvs = renderer.domElement;
cvs.addEventListener('pointerdown', e => {
  audio.ensure();
  if (dragging) return;
  dragging = true; dragId = e.pointerId; lastPX = e.clientX; lastPY = e.clientY; dragMoved = 0; dragStart = performance.now();
});
addEventListener('pointermove', e => {
  if (!dragging || e.pointerId !== dragId) return;
  const dx = e.clientX - lastPX, dy = e.clientY - lastPY;
  lastPX = e.clientX; lastPY = e.clientY; dragMoved += Math.abs(dx) + Math.abs(dy);
  lastCamDragAt = performance.now() / 1000;
  if (settings.lockOn && phase === 'fight') {
    camOffsetYaw = clamp(camOffsetYaw - dx * 0.0052 * settings.camSens, -1.25, 1.25);
    camOffsetPitch = clamp(camOffsetPitch + dy * 0.004 * settings.camSens, -0.28, 0.55);
  } else {
    camYaw -= dx * 0.0052 * settings.camSens;
    camPitch = clamp(camPitch + dy * 0.004 * settings.camSens, 0.06, 1.05);
  }
});
addEventListener('pointerup', e => {
  if (e.pointerId !== dragId) return;
  const quick = performance.now() - dragStart < 260 && dragMoved < 9;
  dragging = false; dragId = -1;
  if (quick && phase === 'fight' && player && enemy && e.pointerType === 'mouse') queueAction('light');
});
cvs.addEventListener('wheel', e => { camDist = clamp(camDist + Math.sign(e.deltaY) * 0.7, 5.5, 12); }, { passive: true });
addEventListener('contextmenu', e => e.preventDefault());
/* Joystick */
const joyBase = $('joyBase'), joyKnob = $('joyKnob');
function joySet(e: PointerEvent) {
  const r = joyBase.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  joy.x = dx; joy.y = dy;
  if (dy < -0.86 && Math.abs(dx) < 0.55 && !joyPushed) {
    joyPushed = true;
    const now = performance.now() / 1000;
    if (now - lastJoyPushAt < 0.38 && phase === 'fight' && player && enemy) {
      const toE = enemy.pos().clone().sub(player.pos()).setY(0).normalize();
      if (isOnlineGuest()) onlineSendAction('dash'); else doDash(player, toE);
      toast('اندفاع نحو العدو!', 900);
    }
    lastJoyPushAt = now;
  } else if (dy > -0.45) joyPushed = false;
  joyKnob.style.transform = `translate(calc(-50% + ${dx * 44}px), calc(-50% + ${dy * 44}px))`;
}
joyBase.addEventListener('pointerdown', e => { audio.ensure(); joy.active = true; joy.id = e.pointerId; joyBase.setPointerCapture(e.pointerId); joySet(e); e.preventDefault(); });
joyBase.addEventListener('pointermove', e => { if (joy.active && e.pointerId === joy.id) joySet(e); });
const joyEnd = (e: PointerEvent) => {
  if (e.pointerId !== joy.id) return;
  joy.active = false; joy.x = 0; joy.y = 0;
  joyKnob.style.transform = 'translate(-50%,-50%)';
};
joyBase.addEventListener('pointerup', joyEnd);
joyBase.addEventListener('pointercancel', joyEnd);
/* Touch buttons */
function bindBtn(id: string, down: () => void, up?: () => void) {
  const el = $(id);
  const release = () => el.classList.remove('pressed');
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); audio.ensure();
    el.classList.add('pressed'); // instant visual before the action resolves
    if (phase === 'fight') vibrate(8);
    down();
  });
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('pointerleave', release);
  if (up) { el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up); }
}
bindBtn('btnLight', () => { if (phase === 'fight') queueAction('light'); });
bindBtn('btnHeavy', () => { if (phase === 'fight') queueAction('heavy'); });
bindBtn('btnSpecial', () => { if (phase === 'fight') queueAction('special'); });
bindBtn('btnUlt', () => { if (phase === 'fight') queueAction('ult'); });
bindBtn('btnJump', () => { if (phase === 'fight') queueAction('jump'); });
bindBtn('btnDash', () => { if (phase === 'fight') queueAction('dash'); });
bindBtn('btnBlock', () => setBlock(true), () => setBlock(false));

let photoMode = false;
/* Photo mode upgrade (Round 11): free orbit/zoom, element grade filters, PNG capture */
const PHOTO_FILTERS: Record<string, string> = {
  none: 'none',
  water: 'saturate(1.25) hue-rotate(-12deg) brightness(1.06) contrast(1.05)',
  earth: 'sepia(0.38) saturate(1.15) contrast(1.08) brightness(1.02)',
  fire: 'saturate(1.45) hue-rotate(-18deg) contrast(1.12) brightness(1.04)',
  air: 'brightness(1.14) saturate(0.92) contrast(0.98) hue-rotate(8deg)',
  night: 'brightness(0.82) saturate(1.2) hue-rotate(18deg) contrast(1.14)',
};
const photoCam = { yaw: 0.6, pitch: 0.34, dist: 8.6, filter: 'none', interacted: false, pose: 'none', vignette: false };
/* Round 19 photo poses: staged presets; original spots restored on exit so
   the paused fight resumes exactly where it was. */
let photoRestore: { p: [number, number, number]; e: [number, number, number] } | null = null;
function applyPhotoPose(pose: string) {
  photoCam.pose = pose;
  document.querySelectorAll('#photoBar [data-pose]').forEach(b =>
    b.classList.toggle('on', (b as HTMLElement).dataset.pose === pose));
  if (!player || !enemy) return;
  const place = (f: Fighter, x: number, z: number, facing: number) => {
    f.group.position.set(x, 0, z); f.facing = facing; f.group.rotation.y = facing; f.vel.set(0, 0, 0);
  };
  if (pose === 'victory') {
    place(player, 0, 0, 0.35); place(enemy, 3.4, -1.6, -0.7);
    player.play('cheer', true, 0.72); enemy.play('stance', true, 0.8);
    spawnRing(player.pos(), 0xffd54f, 5.5, 0.9, 0.3);
    spawnParticles(player.chestPos(), player.def.color, 46, 4.5, 1.1, 6, -2.5);
    photoCam.dist = 6.4; photoCam.pitch = 0.24;
  } else if (pose === 'stance') {
    place(player, -1.7, 0, Math.PI / 2); place(enemy, 1.9, 0, -Math.PI / 2);
    player.play('combo', true, 0.42); enemy.play('block', true, 0.9);
    spawnParticles(player.handPos(), player.def.color, 34, 3.4, 0.9, 3, -1, 1.5);
    photoCam.dist = 7.4; photoCam.pitch = 0.3;
  } else if (pose === 'meditate') {
    place(player, 0, 0, 0.2); place(enemy, 4.6, -2.4, -0.9);
    player.play('stance', true, 0.32); enemy.play('stance', true, 0.6);
    spawnRing(player.pos(), player.def.color, 4.6, 1.1, 0.25);
    spawnRing(player.pos(), 0xffffff, 3.2, 0.9, 0.4);
    spawnParticles(player.chestPos(), player.def.soft, 40, 1.8, 1.6, 2.6, 0.6, 1.6);
    photoCam.dist = 5.6; photoCam.pitch = 0.2;
  } else if (pose === 'faceoff') {
    place(player, -1.6, 0, Math.PI / 2); place(enemy, 1.6, 0, -Math.PI / 2);
    player.play('stance', true, 0.85); enemy.play('stance', true, 0.85);
    spawnParticles(player.handPos(), player.def.color, 22, 2.4, 0.8, 2.2, -0.6, 1.2);
    spawnParticles(enemy.handPos(), enemy.def.color, 22, 2.4, 0.8, 2.2, -0.6, 1.2);
    photoCam.dist = 6.8; photoCam.pitch = 0.26;
  }
  photoCam.interacted = true;
  audio.play('uiSelect', { vol: 0.7 });
}
function setPhotoMode(on: boolean) {
  photoMode = on;
  document.body.classList.toggle('photo', on);
  $('photoBar').classList.toggle('hidden', !on);
  $('photoHint').classList.toggle('hidden', !on);
  if (on) {
    $('pauseOverlay').classList.add('hidden');
    photoCam.interacted = false;
    if (player && enemy) photoRestore = {
      p: [player.group.position.x, player.group.position.z, player.facing],
      e: [enemy.group.position.x, enemy.group.position.z, enemy.facing],
    };
    if (player && enemy) {
      photoCam.yaw = Math.atan2(camera.position.x - player.pos().x, camera.position.z - player.pos().z);
      photoCam.dist = clamp(camera.position.distanceTo(player.pos()), 4.5, 15);
    }
    toast('وضع التصوير — اسحب للتدوير، قرّب، اختر فلتراً والتقط', 2400);
  } else {
    renderer.domElement.style.filter = '';
    $('photoVignette')?.classList.add('hidden');
    if (photoRestore && player && enemy) {
      const [px, pz, pf] = photoRestore.p; const [ex, ez, ef] = photoRestore.e;
      player.group.position.set(px, player.group.position.y, pz); player.facing = pf; player.group.rotation.y = pf;
      enemy.group.position.set(ex, enemy.group.position.y, ez); enemy.facing = ef; enemy.group.rotation.y = ef;
      player.play('stance', true); enemy.play('stance', true);
      photoRestore = null;
    }
    if (phase === 'paused') $('pauseOverlay').classList.remove('hidden');
  }
}
function capturePhoto() {
  renderFrame();
  const src = renderer.domElement;
  const out = document.createElement('canvas');
  out.width = src.width; out.height = src.height;
  const ctx = out.getContext('2d');
  if (!ctx) { toast('تعذّر الالتقاط في هاد المتصفح', 2200); return; }
  try { ctx.filter = PHOTO_FILTERS[photoCam.filter] || 'none'; } catch { /* older canvas */ }
  ctx.drawImage(src, 0, 0);
  if (photoCam.vignette) { // fake depth-of-field vignette burned into the shot
    try { ctx.filter = 'none'; } catch { /* ignore */ }
    const g = ctx.createRadialGradient(out.width / 2, out.height / 2, Math.min(out.width, out.height) * 0.32,
      out.width / 2, out.height / 2, Math.max(out.width, out.height) * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,6,18,0.62)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, out.width, out.height);
  }
  out.toBlob(blob => {
    if (!blob) { toast('تعذّر الالتقاط — حاول مجدداً', 2200); return; }
    const name = `elemental-legends-${currentMap}-${Date.now()}.png`;
    const file = new File([blob], name, { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (nav.canShare?.({ files: [file] }) && navigator.share) {
      void navigator.share({ files: [file], title: 'أسطورة العناصر' })
        .then(() => toast('تمت مشاركة الصورة', 2200))
        .catch(() => undefined);
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast('تم التقاط الصورة PNG', 2200);
    }
    audio.play('uiConfirm');
  }, 'image/png');
}
{ /* photo orbit/zoom input: drag + pinch + wheel, only while photo mode is on */
  const pointers = new Map<number, { x: number; y: number }>();
  let lastPinch = 0;
  addEventListener('pointerdown', e => {
    if (!photoMode || (e.target as HTMLElement).closest('#photoBar')) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    photoCam.interacted = true;
  });
  addEventListener('pointermove', e => {
    if (!photoMode || !pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId)!;
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      photoCam.yaw -= dx * 0.006;
      photoCam.pitch = clamp(photoCam.pitch + dy * 0.004, -0.12, 1.15);
    } else if (pointers.size === 2) {
      const pts = [...pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinch > 0) photoCam.dist = clamp(photoCam.dist * (lastPinch / Math.max(20, d)), 3.6, 17);
      lastPinch = d;
    }
  });
  const endPointer = (e: PointerEvent) => { pointers.delete(e.pointerId); if (pointers.size < 2) lastPinch = 0; };
  addEventListener('pointerup', endPointer);
  addEventListener('pointercancel', endPointer);
  addEventListener('wheel', e => {
    if (!photoMode) return;
    photoCam.interacted = true;
    photoCam.dist = clamp(photoCam.dist + Math.sign(e.deltaY) * 0.7, 3.6, 17);
  }, { passive: true });
}
function togglePause(on: boolean) {
  if (mode === 'online' && online.conn) { if (on) toast('الأونلاين ما كيوقفش — المباراة كتكمل عند الطرفين', 1800); return; }
  if (on && storyDialogueOpen) return; // dialogue owns the screen; pausing here orphaned its promise
  if (on && (phase === 'fight' || phase === 'intro')) {
    prevPhase = phase; phase = 'paused'; $('pauseOverlay').classList.remove('hidden');
  } else if (!on && phase === 'paused') {
    phase = prevPhase; $('pauseOverlay').classList.add('hidden');
  }
}
function toggleMute() {
  audio.ensure(); audio.setMuted(!audio.muted);
  ($('muteWaves') as unknown as SVGElement).style.opacity = audio.muted ? '0.15' : '1';
}
$('pauseBtn').addEventListener('click', () => togglePause(true));
document.addEventListener('visibilitychange', () => { if (document.hidden && mode !== 'online') togglePause(true); });
$('muteBtn').addEventListener('click', toggleMute);
$('resumeBtn').addEventListener('click', () => togglePause(false));
$('photoBtn')?.addEventListener('click', () => setPhotoMode(true));
$('photoExit').addEventListener('click', () => setPhotoMode(false));
$('photoCapture').addEventListener('click', capturePhoto);
document.querySelectorAll('#photoBar [data-f]').forEach(b => {
  b.addEventListener('click', () => {
    photoCam.filter = (b as HTMLElement).dataset.f || 'none';
    document.querySelectorAll('#photoBar [data-f]').forEach(x => x.classList.toggle('on', x === b));
    renderer.domElement.style.filter = PHOTO_FILTERS[photoCam.filter] === 'none' ? '' : PHOTO_FILTERS[photoCam.filter];
    audio.play('uiClick');
  });
});
document.querySelectorAll('#photoBar [data-pose]').forEach(b => {
  b.addEventListener('click', () => applyPhotoPose((b as HTMLElement).dataset.pose || 'none'));
});
$('photoVignetteBtn')?.addEventListener('click', () => {
  photoCam.vignette = !photoCam.vignette;
  $('photoVignetteBtn').classList.toggle('on', photoCam.vignette);
  $('photoVignette')?.classList.toggle('hidden', !(photoCam.vignette && photoMode));
  audio.play('uiClick');
});
$('restartBtn').addEventListener('click', () => { if (mode === 'online') { toast('إعادة المباراة في الأونلاين من شاشة النهاية وبموافقة الطرفين', 2200); return; } $('pauseOverlay').classList.add('hidden'); winsP = 0; winsE = 0; round = 1; startRound(); });
$('quitBtn').addEventListener('click', () => { if (mode === 'online') onlineLeave(true); else backToSelect(); });
$('rematchBtn').addEventListener('click', () => { void enterMatchFullscreen();
  if (mode === 'online') { onlineRequestRematch(); return; }
  if (tourney && ($('rematchBtn') as HTMLButtonElement).textContent?.includes('بطولة')) {
    $('endOverlay').classList.add('hidden');
    if (tourney.champion >= 0) { mode = 'tourney'; syncModeGroup(); backToSelect(); renderTourney(); }
    else void startTourneyMatch();
    return;
  }
  $('endOverlay').classList.add('hidden');
  if (mode === 'bossrush') { rushStage = 1; rushCarryHp = 0; showModDraft(() => { rushStartAt = performance.now() / 1000; void startMatch(); }); return; }
  if (mode === 'tower') { towerFloor = towerSave.checkpoint; towerCarryHp = 0; towerSave.floor = towerFloor; towerSave.carryFrac = 0; saveTower(); void startMatch(); return; }
  if (mode === 'survival') { survivalWave = 1; showModDraft(() => void startMatch()); return; }
  rematchSame = mode !== 'story';
  void startMatch();
});
$('replayBtn').addEventListener('click', () => {
  const frames = replay.buf.slice(-Math.min(replay.buf.length, 15 * 9));
  startReplay(frames, 'إعادة لحظة الحسم', 'end');
});
$('trainReplayBtn')?.addEventListener('click', () => {
  if (replay.bestFrames.length < 4) { toast('حقّق كومبو من 3 ضربات أولاً باش تسجّل الإعادة', 2600); return; }
  startReplay(replay.bestFrames, `أفضل كومبو (${replay.bestCount} ضربات)`, 'training');
});
$('replaySlow').addEventListener('click', () => { replay.slow = !replay.slow; $('replaySlow').classList.toggle('on', replay.slow); });
$('replayRestart').addEventListener('click', () => { replay.t = 0; replay.lastPa = ''; replay.lastEa = ''; });
$('replayExit').addEventListener('click', exitReplay);
$('loadRetryBtn').addEventListener('click', () => { $('loadBtns').classList.add('hidden'); loadRetryAction?.(); });
$('loadBackBtn').addEventListener('click', () => { $('loadBtns').classList.add('hidden'); $('loading').classList.add('hidden'); backToSelect(); });
$('changeBtn').addEventListener('click', () => { if (mode === 'online') onlineLeave(true); else backToSelect(); });
$('startBtn').addEventListener('click', () => { void enterMatchFullscreen(); audio.ensure(); audio.play('uiConfirm'); if (mode === 'tourney') { void startTourneyMatch(); return; } if (mode === 'online') { toast('في الأونلاين: أنشئ غرفة أو ادخل بكود، ثم اضغط «أنا جاهز»', 2600); return; }
  if (mode === 'bossrush') { rushStage = 1; rushCarryHp = 0; showModDraft(() => { rushStartAt = performance.now() / 1000; void startMatch(); }); return; }
  if (mode === 'tower') { startTower(towerSave.floor > 1); return; }
  if (mode === 'survival' && survivalWave === 1) { showModDraft(() => void startMatch()); return; }
  runMod.id = 'none'; runMod.name = '';
  void startMatch(); });
$('heroPlay').addEventListener('click', enterSelect);
$('heroDemo')?.addEventListener('click', () => { audio.ensure(); audio.play('uiConfirm'); startDemo(); });
$('demoBar')?.addEventListener('click', exitDemo);
addEventListener('keydown', e => { if (demoMode && (e.key === 'Escape' || e.key === 'Enter')) exitDemo(); });
let heroIdleTimer = 0;
function armHeroIdle() {
  clearTimeout(heroIdleTimer);
  heroIdleTimer = window.setTimeout(() => { if (heroMode && !demoMode && phase === 'select' && !document.hidden) startDemo(); }, 60000);
}
addEventListener('pointerdown', () => { if (heroMode) armHeroIdle(); }, { passive: true });
addEventListener('keydown', () => { if (heroMode) armHeroIdle(); });
// idle attract arms only once the hero is actually shown (not during load)
$('vsOverlay').addEventListener('pointerdown', () => { audio.ensure(); skipVS(); });

/* ================= Physics / updates ================= */
function updateFighter(f: Fighter, foe: Fighter, dt: number) {
  // timers
  f.cooldowns.light = Math.max(0, f.cooldowns.light - dt);
  f.cooldowns.heavy = Math.max(0, f.cooldowns.heavy - dt);
  f.cooldowns.dash = Math.max(0, f.cooldowns.dash - dt);
  f.cooldowns.special = Math.max(0, f.cooldowns.special - dt);
  f.cooldowns.sub = Math.max(0, f.cooldowns.sub - dt);
  f.frozenTime = Math.max(0, f.frozenTime - dt);
  f.subResist = Math.max(0, f.subResist - dt);
  f.wetTime = Math.max(0, f.wetTime - dt);
  if (f.burnTime > 0 && phase === 'fight' && !f.dead) {
    f.burnTime = Math.max(0, f.burnTime - dt);
    f.burnTick += dt;
    if (f.burnTick >= 0.5) {
      f.burnTick = 0;
      const tickDmg = mode === 'training' && f === enemy ? 0 : 1.15;
      f.hp = Math.max(0, f.hp - tickDmg);
      damageNumber(f.chestPos().add(new THREE.Vector3(rand(-0.3, 0.3), 0.8, 0)), tickDmg, '#ffab40');
      if (f.burnBy?.isPlayer) matchStats.dealt += tickDmg;
      updateHUD();
      if (f.hp <= 0 && f.burnBy) { const by = f.burnBy; f.burnTime = 0; onKO(f, by); }
    }
  } else f.burnTime = Math.max(0, f.burnTime - dt);
  f.armorTime = Math.max(0, f.armorTime - dt);
  f.slowTime = Math.max(0, f.slowTime - dt);
  if (f.chainTimer > 0) { f.chainTimer -= dt; if (f.chainTimer <= 0) f.chainCount = 0; }
  f.stun = Math.max(0, f.stun - dt);
  f.downTime = Math.max(0, f.downTime - dt);
  f.techCd = Math.max(0, f.techCd - dt);
  f.throwWindow = Math.max(0, f.throwWindow - dt);
  f.leanT = Math.max(0, f.leanT - dt);
  f.invuln = Math.max(0, f.invuln - dt);
  f.castLock = Math.max(0, f.castLock - dt);
  f.avatarState = Math.max(0, f.avatarState - dt);
  if (f.comboTimer > 0) { f.comboTimer -= dt; if (f.comboTimer <= 0) { f.comboCount = 0; f.comboDamage = 0; if (isPlayerSide(f)) styleComboEnd(); if (isPlayerSide(f) || mode === 'versus') $('combo').classList.remove('show'); } }
  // regen
  const synergy = mapSynergy(currentMap, f.def.id) ? 1.7 : 1;
  if (phase === 'fight' && !f.dead) {
    f.energy = clamp(f.energy + dt * 2.1 * synergy * (f.def.id === 'water' ? 1.35 : 1) * ((storyModifier === 'surge' && mode === 'story') || (mode === 'tower' && towerInfo(towerFloor).mod === 'surge') ? 2.4 : 1) * (f.isPlayer ? boons.regen : 1) * (f.isPlayer && runMod.id === 'flood' ? 2.2 : 1), 0, 100);
    if (!f.blocking) f.stamina = clamp(f.stamina + dt * 17, 0, 100);
    else f.stamina = Math.max(0, f.stamina - dt * 11);
    if (mode === 'training' && train.infinite && f.isPlayer) { f.energy = 100; f.stamina = 100; }
    if (f.blocking && f.stamina <= 0 && !(mode === 'training' && f === enemy && train.dummy === 'block')) guardCrush(f);
  }
  // dash
  if (f.dashTime > 0) {
    f.dashTime -= dt;
    f.vel.x = f.dashDir.x * 17; f.vel.z = f.dashDir.z * 17;
    spawnParticles(f.chestPos(), f.def.color, 2, 0.8, 0.4, 0.8, 0, 1.2);
  }
  // friction
  const fr = f.grounded ? Math.pow(seasonalActive === 'frost' ? 0.06 : 0.0018, dt) : Math.pow(0.12, dt);
  if (f.dashTime <= 0) { f.vel.x *= fr; f.vel.z *= fr; }
  const p = f.pos();
  p.x += f.vel.x * dt; p.z += f.vel.z * dt;
  // gravity / ground (platforms)
  const gh = groundHeightAt(p.x, p.z) + (f.avatarState > 0 && f.castLock > 0.4 ? 0.55 : 0);
  if (!f.grounded || p.y > gh + 0.02) {
    f.vy -= 21 * gravityScale * dt; p.y += f.vy * dt;
    if (p.y <= gh) {
      const fallSpeed = -f.vy;
      if (!f.grounded && fallSpeed > 2.2) {
        f.landT = 0.3;
        f.landPower = clamp((fallSpeed - 2.2) / 8.5, 0.22, 1);
      }
      if (!f.grounded && f.vy < -5) { spawnParticles(p.clone().setY(gh + 0.15), 0xd7ccc8, 16, 3, 0.6, 1.6, -3); audio.play('land', { pan: panOf(f), vol: 0.8 }); }
      p.y = gh; f.vy = 0; f.grounded = true; f.jumps = 0; f.juggleCount = 0; f.wallBounceUsed = false;
      if (!f.busy && !f.dead) f.play('stance', true, 1, fallSpeed > 4 ? 0.3 : 0.22);
    }
  } else {
    p.y += (gh - p.y) * Math.min(1, dt * 14); // step up/down platforms smoothly
    f.grounded = true; f.jumps = 0; f.lastGroundedAt = performance.now() / 1000;
  }
  // arena bounds (+ wall/edge bounce once per combo: fast knockback rebounds for a juggle)
  const rr = Math.hypot(p.x, p.z);
  if (rr > ARENA_R - 0.55) {
    const speed = Math.hypot(f.vel.x, f.vel.z);
    if (phase === 'fight' && !f.dead && !f.wallBounceUsed && speed > 6 && (f.stun > 0 || !f.grounded)) {
      f.wallBounceUsed = true;
      const nx = p.x / rr, nz = p.z / rr;
      const dot = f.vel.x * nx + f.vel.z * nz;
      f.vel.x = (f.vel.x - 2 * dot * nx) * 0.52;
      f.vel.z = (f.vel.z - 2 * dot * nz) * 0.52;
      f.vy = Math.max(f.vy, 4.6); f.grounded = false;
      f.stun = Math.max(f.stun, 0.45);
      spawnRing(p.clone().setY(0.4), foe.def.color, 3.4, 0.5, 0.5);
      spawnParticles(f.chestPos(), 0xffe0b2, 26, 4.5, 0.6, 3.4, -5);
      audio.play('rockImpact', { pan: panOf(f), vol: 0.8 });
      shake = Math.max(shake, 0.35);
      announce(f.isPlayer ? 'ارتددت عن حافة الساحة!' : 'ارتد الخصم عن الحافة!', 750, '#ffe0b2');
    }
    const s = (ARENA_R - 0.55) / rr; p.x *= s; p.z *= s;
  }
  // obstacle collision (crates / boulders)
  for (const c of crates) {
    if (!c.alive) continue;
    const dx = p.x - c.mesh.position.x, dz = p.z - c.mesh.position.z;
    const d2 = dx * dx + dz * dz, minD = 1.15;
    if (d2 < minD * minD && d2 > 0.0001 && p.y < 1.1) {
      const d = Math.sqrt(d2);
      p.x = c.mesh.position.x + (dx / d) * minD;
      p.z = c.mesh.position.z + (dz / d) * minD;
    }
  }
  // pillar collision (until collapsed)
  for (const pl of pillars) {
    if (!pl.alive) continue;
    const dx = p.x - pl.group.position.x, dz = p.z - pl.group.position.z;
    const d2 = dx * dx + dz * dz, minD = 1.0;
    if (d2 < minD * minD && d2 > 0.0001 && p.y < 2.6) {
      const d = Math.sqrt(d2);
      p.x = pl.group.position.x + (dx / d) * minD;
      p.z = pl.group.position.z + (dz / d) * minD;
    }
  }
  // pool splash steps
  if (inPool(f) && Math.hypot(f.vel.x, f.vel.z) > 1.6 && Math.random() < dt * 9) {
    spawnParticles(f.pos().clone().setY(0.14), 0xb3e5fc, 7, 2.2, 0.55, 3.2, -7, 1.1);
    spawnRing(f.pos(), 0x81d4fa, 1.7, 0.45, 0.08);
    if (Math.random() < 0.3) audio.play('splash', { pan: panOf(f), vol: 0.35 });
  }
  // fighter separation
  if (!foe.dead) {
    const dx = p.x - foe.pos().x, dz = p.z - foe.pos().z;
    const d = Math.hypot(dx, dz);
    if (d < 1.05 && d > 0.001 && Math.abs(p.y - foe.pos().y) < 1.6) {
      p.x += (dx / d) * (1.05 - d) * 0.6; p.z += (dz / d) * (1.05 - d) * 0.6;
    }
  }
  // face smoothly
  let dy = f.facing - f.group.rotation.y;
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  f.group.rotation.y += dy * Math.min(1, dt * 13);
  // lava channels hurt in fire arena (edges of channels near diagonals) — small tick
  if (currentMap === 'fire' && phase === 'fight' && f.grounded && !f.dead) {
    const ang = Math.atan2(p.z, p.x);
    const diag = Math.abs(((ang - Math.PI / 4) % (Math.PI / 2) + Math.PI * 2) % (Math.PI / 2));
    const onChannel = (diag < 0.09 || diag > Math.PI / 2 - 0.09) && rr > 4.4 && rr < 14.6;
    if (onChannel && Math.random() < dt * 2.2) {
      f.hp = Math.max(1, f.hp - 1.6);
      spawnParticles(f.pos().clone().add(new THREE.Vector3(0, 0.4, 0)), 0xff6d00, 10, 2.4, 0.55, 3.4, -2);
      updateHUD();
    }
  }
}
function updateProjectiles(dt: number) {
  if (!player || !enemy) return;
  if (seasonalActive === 'sand') dt *= 0.78; // sand wind drags projectiles
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    pr.life -= dt;
    const target = foeOf(pr.owner);
    if (pr.kind === 'tornado' || pr.kind === 'vacuum') {
      pr.mesh.rotation.y += dt * 11;
      pr.mesh.children.forEach((c, k) => { c.rotation.z += dt * (4 + k); if (pr.kind === 'vacuum') c.rotation.x += dt * (3 + k * 1.7); });
      pr.mesh.position.addScaledVector(pr.vel, dt);
      if (pr.kind === 'vacuum') {
        // spiral debris/leaves sucked toward the sphere
        const a = performance.now() / 1000 * 7;
        spawnParticles(pr.mesh.position.clone().add(new THREE.Vector3(Math.cos(a) * 1.7, Math.sin(a * 1.3) * 0.8, Math.sin(a) * 1.7)), 0xa5d6a7, 2, 0.4, 0.4, 0.4, 0, 0.4);
        spawnParticles(pr.mesh.position.clone().add(new THREE.Vector3(Math.cos(a + 2.4) * 1.9, Math.cos(a) * 0.7, Math.sin(a + 2.4) * 1.9)), 0xfff59d, 2, 0.4, 0.4, 0.4, 0, 0.4);
      }
      // pull target
      const toT = pr.mesh.position.clone().sub(target.pos()); if (pr.kind !== 'vacuum') toT.y = 0;
      const d = toT.length();
      if (d < 4.6 && d > 0.4 && !target.dead) {
        target.vel.x += (toT.x / d) * dt * 15; target.vel.z += (toT.z / d) * dt * 15;
      }
      if (pr.kind !== 'vacuum') spawnParticles(pr.mesh.position.clone().add(new THREE.Vector3(rand(-1, 1), rand(0.2, 2.6), rand(-1, 1))), 0xfff59d, 3, 2.4, 0.6, 2.6, 0.5);
      pr.tick -= dt;
      if (d < 2.1 && pr.tick <= 0 && target.invuln <= 0) {
        pr.tick = 0.42;
        dealDamage(target, pr.owner, pr.dmg, pr.vel.clone().normalize(), 2.4, { fx: pr.kind === 'vacuum' ? 'air' : undefined, src: pr.kind === 'vacuum' ? 'air' : pr.el });
      }
    } else {
      pr.mesh.position.addScaledVector(pr.vel, dt);
      pr.mesh.rotation.x += dt * 7; pr.mesh.rotation.y += dt * 5;
      if (pr.kind === 'metal') spawnParticles(pr.mesh.position, 0xffd54f, 2, 1.6, 0.32, 0.6, -3, 0.5);
      else if (pr.kind === 'ice') spawnParticles(pr.mesh.position, 0xe1f5fe, 3, 0.9, 0.55, 0.5, -2.4, 0.8);
      else {
        spawnParticles(pr.mesh.position, ELEMENTS[pr.el].color, pr.kind === 'wave' ? 6 : 3, 1.1, 0.45, 0.9, pr.el === 'water' ? -4 : -0.6, 0.9);
        if (pr.el === 'fire' && Math.random() < 0.3) spawnPuffs(pr.mesh.position, 0x555555, 1, true);
        if (pr.el === 'water' && Math.random() < 0.5) spawnParticles(pr.mesh.position, 0xe1f5fe, 2, 0.7, 0.6, -0.5, -8, 0.7);
        if (pr.el === 'earth' && Math.random() < 0.4) spawnParticles(pr.mesh.position, 0xbcaaa4, 2, 0.8, 0.7, 0.4, -1.6, 0.9);
      }
      if (pr.el === 'fire') for (const t of torches) if (t.pos.distanceTo(pr.mesh.position) < 8) t.flare = Math.min(1.2, t.flare + dt * 2.4);
      const hitPos = pr.mesh.position;
      let remove = pr.life <= 0 || hitPos.y < 0.12 || Math.hypot(hitPos.x, hitPos.z) > ARENA_R + 2.5;
      // obstacle hit
      if (!remove) {
        for (const c of crates) {
          if (c.alive && c.mesh.position.clone().add(new THREE.Vector3(0, 0.6, 0)).distanceTo(hitPos) < 1) {
            damageCrates(hitPos, 1.4, pr.dmg * 1.6, pr.el); remove = true; break;
          }
        }
      }
      // fighter hit
      if (!remove && !target.dead && target.invuln <= 0) {
        const tc = target.chestPos();
        if (hitPos.distanceTo(tc) < pr.radius + 0.62) {
          const dir = pr.vel.clone().setY(0).normalize();
          if (pr.kind === 'explosive' || pr.kind === 'wave' || pr.kind === 'ult') {
            explodeAt(hitPos, pr);
          } else {
            dealDamage(target, pr.owner, pr.dmg, dir, pr.knock, { launch: pr.el === 'air' && Math.random() < 0.4, fx: pr.kind === 'metal' ? 'metal' : pr.kind === 'ice' ? 'ice' : undefined, src: pr.kind === 'metal' ? 'metal' : pr.kind === 'ice' ? 'ice' : pr.el });
            if (pr.kind === 'metal') { audio.play('metalClang', { pan: panOf(target), vol: 0.85 }); spawnParticles(hitPos, 0xffe082, 18, 5, 0.4, 3, -5); }
            if (pr.kind === 'ice') audio.play('iceCrack', { pan: panOf(target) });
            arenaReact(hitPos, pr.el);
          }
          remove = true;
        }
      } else if (!remove && (pr.kind === 'explosive') && hitPos.y < 0.55) {
        explodeAt(hitPos, pr); remove = true;
      }
      if (remove && pr.life > 0 && pr.kind !== 'explosive' && pr.kind !== 'wave') {
        audio.impactEl(pr.el, false, clamp(hitPos.x / 16, -0.6, 0.6));
        spawnParticles(hitPos, ELEMENTS[pr.el].color, 16, 3.6, 0.55, 2.8, -4);
        arenaReact(hitPos.clone().setY(0.2), pr.el);
        damageCrates(hitPos, 1.6, pr.dmg, pr.el);
      }
      if (remove) { releaseProjectileMesh(pr.mesh); projectiles.splice(i, 1); continue; }
    }
    if (pr.life <= 0) { releaseProjectileMesh(pr.mesh); projectiles.splice(i, 1); }
  }
  // eruptions
  for (let i = eruptions.length - 1; i >= 0; i--) {
    const er = eruptions[i]; er.t += dt;
    const f = er.t / er.dur;
    (er.ring.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(er.t * 26) * 0.35;
    er.ring.scale.setScalar(er.radius * (0.55 + f * 0.45));
    if (Math.random() < 0.6) spawnParticles(er.pos.clone().add(new THREE.Vector3(rand(-1.6, 1.6), 0.15, rand(-1.6, 1.6))), ELEMENTS[er.el || er.owner.def.id].color, 2, 1.2, 0.5, 2.4, -2, 1.4);
    if (f >= 1) {
      scene.remove(er.ring); er.ring.visible = false; if (eruptionRingPool.length < 8) eruptionRingPool.push(er.ring); eruptions.splice(i, 1);
      const target = foeOf(er.owner);
      const erEl = er.el || er.owner.def.id;
      spawnSpikes(er.pos, erEl, er.radius);
      spawnImpact(er.pos.clone().setY(0.7), erEl, true);
      spawnRing(er.pos, ELEMENTS[erEl].color, er.radius * 1.7, 0.55, 0.2);
      spawnParticles(er.pos.clone().setY(0.5), ELEMENTS[erEl].color, 58, 6, 0.95, 7, -7, 2.4);
      arenaReact(er.pos, erEl, true);
      audio.play(erEl === 'earth' ? 'eruptionEarth' : erEl === 'water' ? 'iceCast' : erEl === 'fire' ? 'explosion' : 'vortex',
        { pan: clamp(er.pos.x / 16, -0.6, 0.6), vol: erEl === 'fire' ? 0.85 : 1 });
      shake = Math.max(shake, 0.55); hitstop = Math.max(hitstop, 0.05);
      damageCrates(er.pos, er.radius + 0.6, 34, erEl);
      const d = Math.hypot(target.pos().x - er.pos.x, target.pos().z - er.pos.z);
      if (d < er.radius + 0.5 && target.invuln <= 0 && !target.dead) {
        const dir = target.pos().clone().sub(er.pos).setY(0).normalize();
        dealDamage(target, er.owner, er.dmg, dir, 7.5, { heavy: true, launch: true, slow: er.slow, src: erEl === 'water' ? 'ice' : erEl });
      }
    }
  }
}
/* Pooled explosion visuals (shared geo; per-element materials; flash light pooled) */
const boomGeo = new THREE.SphereGeometry(1, 20, 14);
const boomMats = {} as Record<ElementId, THREE.MeshBasicMaterial>;
for (const el of ALL_ELS)
  boomMats[el] = new THREE.MeshBasicMaterial({ color: ELEMENTS[el].color, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
interface Boom { mesh: THREE.Mesh; glow: THREE.Sprite; t: number; dur: number; radius: number; active: boolean }
const boomPool: Boom[] = [];
function spawnBoom(pos: THREE.Vector3, el: ElementId, radius: number) {
  let b = boomPool.find(x => !x.active);
  if (!b) {
    if (boomPool.length >= 6) b = boomPool[0];
    else {
      const mesh = new THREE.Mesh(boomGeo, boomMats[el]); mesh.visible = false; scene.add(mesh);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: spriteTex, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.visible = false; scene.add(glow);
      b = { mesh, glow, t: 0, dur: 0.34, radius, active: false }; boomPool.push(b);
    }
  }
  b.mesh.material = boomMats[el];
  (b.glow.material as THREE.SpriteMaterial).color.set(ELEMENTS[el].soft);
  b.mesh.position.copy(pos); b.glow.position.copy(pos);
  b.mesh.visible = true; b.glow.visible = true;
  b.t = 0; b.radius = radius; b.active = true;
}
function updateBooms(dt: number) {
  for (const b of boomPool) {
    if (!b.active) continue;
    b.t += dt;
    const f = b.t / b.dur;
    if (f >= 1) { b.active = false; b.mesh.visible = false; b.glow.visible = false; continue; }
    const s = 0.6 + f * b.radius;
    b.mesh.scale.set(s, s * 0.78, s);
    b.glow.scale.setScalar(1.2 + f * b.radius * 2.3);
    (b.glow.material as THREE.SpriteMaterial).opacity = 0.95 * (1 - f);
    (b.mesh.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - f);
  }
}
function explodeAt(pos: THREE.Vector3, pr: Projectile) {
  if (!player || !enemy) return;
  const target = foeOf(pr.owner);
  const radius = pr.kind === 'wave' ? 3 : 3.4;
  spawnBoom(pos, pr.el, radius);
  spawnImpact(pos, pr.el, true);
  spawnParticles(pos, ELEMENTS[pr.el].color, 64, 7.5, 0.95, 5.5, -3.5, 1.6);
  spawnParticles(pos, 0xffffff, 22, 5, 0.6, 4, -2);
  arenaReact(pos, pr.el, true);
  audio.play(pr.kind === 'wave' ? 'splash' : 'explosion', { big: true, pan: clamp(pos.x / 16, -0.6, 0.6) }); shake = Math.max(shake, 0.6); hitstop = Math.max(hitstop, 0.055);
  damageCrates(pos, radius, 36, pr.el);
  const d = target.chestPos().distanceTo(pos);
  if (d < radius + 0.6 && target.invuln <= 0 && !target.dead) {
    const dir = target.pos().clone().sub(pos).setY(0).normalize();
    const falloff = clamp(1.15 - d / (radius + 1.4), 0.45, 1);
    dealDamage(target, pr.owner, pr.dmg * falloff, dir, pr.knock, { heavy: true, launch: pr.kind !== 'wave', src: pr.el });
  }
  const od = pr.owner.chestPos().distanceTo(pos);
  if (od < 2.2) { const dir = pr.owner.pos().clone().sub(pos).setY(0).normalize(); pr.owner.vel.x += dir.x * 5; pr.owner.vel.z += dir.z * 5; }
}


/* ================= Replay ghost (Round 11) =================
   State-lite ring buffer (15 Hz, ~50s max, no video): positions/facing/HP/
   anim names for both fighters. End screen replays the final seconds/KO
   with a cinematic camera; training keeps the best-combo clip. */
interface ReplayFrame {
  t: number;
  px: number; py: number; pz: number; pf: number; php: number; pa: string;
  ex: number; ey: number; ez: number; ef: number; ehp: number; ea: string;
}
const replay = {
  buf: [] as ReplayFrame[], acc: 0, clock: 0,
  active: false, frames: [] as ReplayFrame[], t: 0, slow: false,
  label: '', returnTo: 'end' as 'end' | 'training' | 'library',
  bestCount: 0, bestFrames: [] as ReplayFrame[],
  lastPa: '', lastEa: '',
};
function clearReplayBuffer() { replay.buf.length = 0; replay.clock = 0; replay.acc = 0; }
function recordReplayFrame(dt: number) {
  if (!player || !enemy || replay.active) return;
  if (phase !== 'fight' && phase !== 'intro' && phase !== 'roundEnd') return;
  replay.clock += dt; replay.acc += dt;
  if (replay.acc < 1 / 15) return;
  replay.acc = 0;
  replay.buf.push({
    t: replay.clock,
    px: player.pos().x, py: player.pos().y, pz: player.pos().z, pf: player.facing, php: player.hp, pa: player.current || 'stance',
    ex: enemy.pos().x, ey: enemy.pos().y, ez: enemy.pos().z, ef: enemy.facing, ehp: enemy.hp, ea: enemy.current || 'stance',
  });
  if (replay.buf.length > 750) replay.buf.splice(0, replay.buf.length - 750);
  /* training best-combo clip: keep the segment ending at the latest hit */
  if (mode === 'training' && player.comboCount >= 3 && player.comboCount >= replay.bestCount) {
    replay.bestCount = player.comboCount;
    const span = Math.min(replay.buf.length, 26 + player.comboCount * 11);
    replay.bestFrames = replay.buf.slice(-span);
  }
}
function startReplay(frames: ReplayFrame[], label: string, returnTo: 'end' | 'training' | 'library') {
  if (!player || !enemy || frames.length < 4) { toast('ما كايناش إعادة مسجلة بعد — قاتل شوية أولاً', 2400); return; }
  replay.frames = frames.map(f => ({ ...f }));
  const t0 = replay.frames[0].t;
  replay.frames.forEach(f => { f.t -= t0; });
  replay.t = 0; replay.slow = false; replay.label = label; replay.returnTo = returnTo;
  replay.active = true; replay.lastPa = ''; replay.lastEa = '';
  document.body.classList.add('replaying');
  $('endOverlay').classList.add('hidden');
  $('shareCardImg').classList.add('hidden');
  ($('rematchBtn') as HTMLButtonElement).textContent = 'مباراة أخرى';
  $('pauseOverlay').classList.add('hidden');
  $('replayBar').classList.remove('hidden');
  $('replaySlow').classList.remove('on');
  projectiles.forEach(pr => releaseProjectileMesh(pr.mesh)); projectiles.length = 0;
  audio.play('uiConfirm');
}
function exitReplay() {
  if (!replay.active) return;
  replay.active = false;
  document.body.classList.remove('replaying');
  $('replayBar').classList.add('hidden');
  if (replay.returnTo === 'training') { resetPositions(); }
  else if (replay.returnTo === 'library') { backToSelect(); setTimeout(() => document.getElementById('replayPanel')?.scrollIntoView({ block: 'center' }), 350); }
  else $('endOverlay').classList.remove('hidden');
}
function updateReplay(rawDt: number, t: number) {
  if (!player || !enemy) { exitReplay(); return; }
  const frames = replay.frames;
  const dur = frames[frames.length - 1].t;
  replay.t += rawDt * (replay.slow ? 0.32 : 1);
  if (replay.t >= dur + 0.9) { replay.t = dur + 0.9; }
  const rt = Math.min(replay.t, dur);
  let i = 0;
  while (i < frames.length - 2 && frames[i + 1].t < rt) i++;
  const a = frames[i], b = frames[Math.min(i + 1, frames.length - 1)];
  const k = clamp((rt - a.t) / Math.max(0.001, b.t - a.t), 0, 1);
  const lerp = (x: number, y: number) => x + (y - x) * k;
  const lerpAng = (x: number, y: number) => { let d = y - x; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return x + d * k; };
  player.group.position.set(lerp(a.px, b.px), lerp(a.py, b.py), lerp(a.pz, b.pz));
  enemy.group.position.set(lerp(a.ex, b.ex), lerp(a.ey, b.ey), lerp(a.ez, b.ez));
  player.facing = lerpAng(a.pf, b.pf); enemy.facing = lerpAng(a.ef, b.ef);
  player.group.rotation.y = player.facing; enemy.group.rotation.y = enemy.facing;
  player.hp = lerp(a.php, b.php); enemy.hp = lerp(a.ehp, b.ehp);
  const loopAnims = ['stance', 'cheer', 'run', 'walk', 'block', 'strafeL', 'strafeR', 'back'];
  if (a.pa !== replay.lastPa) { replay.lastPa = a.pa; player.play(a.pa, loopAnims.includes(a.pa), replay.slow ? 0.45 : 1); }
  if (a.ea !== replay.lastEa) { replay.lastEa = a.ea; enemy.play(a.ea, loopAnims.includes(a.ea), replay.slow ? 0.45 : 1); }
  player.dead = player.hp <= 0.5; enemy.dead = enemy.hp <= 0.5;
  player.updateVisual(t, rawDt * (replay.slow ? 0.45 : 1));
  enemy.updateVisual(t, rawDt * (replay.slow ? 0.45 : 1));
  updateHUD();
  $('replayLabel').textContent = `${replay.label} • ${Math.min(replay.t, dur).toFixed(1)}/${dur.toFixed(1)}ث`;
  /* cinematic camera: slow orbit + push-in toward the decisive moment */
  const mid = player.pos().clone().lerp(enemy.pos(), 0.5).add(new THREE.Vector3(0, 1.45, 0));
  const sep = player.pos().distanceTo(enemy.pos());
  const prog = dur > 0 ? clamp(replay.t / dur, 0, 1) : 1;
  const ang = Math.atan2(player.pos().x - enemy.pos().x, player.pos().z - enemy.pos().z) + Math.sin(prog * Math.PI * 1.15) * 0.85;
  const R = clamp(6.4 + sep * 0.34, 7, 11.5) * (1 - prog * 0.24) * (camera.aspect < 0.85 ? 1.3 : 1);
  camera.position.lerp(new THREE.Vector3(mid.x + Math.sin(ang) * R, mid.y + 1.7 - prog * 0.5, mid.z + Math.cos(ang) * R), 0.09);
  camTarget.lerp(mid, 0.14);
  camera.lookAt(camTarget);
}


/* ================= Round 17: weekly event rotation =================
   Date-seeded by ISO week: one element banned, one boosted (+20% player
   damage), fixed arena + gauntlet modifier + hard master. Win once per
   week for the completion reward; countdown to next Monday. */
function weeklyId(d = new Date()): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - day + 3);
  const firstThu = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  const fday = (firstThu.getUTCDay() + 6) % 7; firstThu.setUTCDate(firstThu.getUTCDate() - fday + 3);
  const week = 1 + Math.round((t.getTime() - firstThu.getTime()) / 604800000);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}
interface WeeklyEvent { id: string; banned: ElementId; boost: ElementId; foe: ElementId; map: MapId; mod: RunModId; modName: string }
function weeklyEvent(): WeeklyEvent {
  const id = weeklyId();
  let h = 2166136261; for (const ch of id) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const rnd = (n: number) => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return Math.abs(h) % n; };
  const els = [...ALL_ELS];
  const banned = els.splice(rnd(els.length), 1)[0];
  const boost = els.splice(rnd(els.length), 1)[0];
  const foe = els[rnd(els.length)];
  const map = ALL_MAPS[rnd(ALL_MAPS.length)];
  const mod = MOD_POOL[rnd(MOD_POOL.length)];
  return { id, banned, boost, foe, map, mod: mod.id, modName: mod.name };
}
function weeklyCountdown(): string {
  const now = new Date(); const end = new Date(now);
  end.setDate(now.getDate() + ((8 - now.getDay()) % 7 || 7)); end.setHours(0, 0, 0, 0);
  const ms = end.getTime() - now.getTime();
  const d = Math.floor(ms / 86400000), hh = Math.floor(ms % 86400000 / 3600000);
  return d > 0 ? `${d} يوم و${hh} ساعة` : `${hh} ساعة`;
}
function renderWeeklyPanel() {
  const el = document.getElementById('weeklyPanel'); if (!el) return;
  el.classList.toggle('hidden', mode !== 'weekly');
  if (mode !== 'weekly') return;
  const w = weeklyEvent(), done = profile.weeklyDone === w.id;
  el.innerHTML = `<div class="r14Head">حدث الأسبوع ${w.id} ${done ? '— أنجزته! ✓' : ''}</div>`
    + `<div class="rankNote">ممنوع: <b style="color:${ELEMENTS[w.banned].colorCss}">${ELEMENTS[w.banned].title}</b> • معزّز +20% ضرر: <b style="color:${ELEMENTS[w.boost].colorCss}">${ELEMENTS[w.boost].title}</b> • الخصم: ${ELEMENTS[w.foe].title} (صعب) • الساحة: ${MAP_INFO[w.map].ar} • المعدّل: ${w.modName}</div>`
    + `<div class="rankNote">${done ? 'مكافأة هذا الأسبوع أُخذت — العب للمتعة أو انتظر الحدث التالي' : 'اربح مرة واحدة هذا الأسبوع: +150 XP وإتقان +60'} • ينتهي بعد ${weeklyCountdown()}</div>`;
}
function renderCoopPanel() {
  const el = document.getElementById('coopPanel'); if (!el) return;
  el.classList.toggle('hidden', mode !== 'coop');
  if (mode !== 'coop') return;
  el.innerHTML = `<div class="r14Head">تعاون ضد زعيم — لاعبان معاً ضد سيد العناصر الأربعة</div>`
    + `<div class="rankNote">أنت تختار عنصرك من البطاقات، وعنصر صاحبك من «عنصر اللاعب 2» تحت. الزعيم بثلاثة أطوار وشريط صحة مشترك. إذا سقط أحدكما اقترب منه الآخر لإنعاشه (قناة إنعاش قصيرة) قبل انتهاء عدّاد 20 ثانية. التحكم: لمس/يد1 للاعب 1، أسهم+أرقام أو يد2 للاعب 2. انتصارات التعاون: ${profile.coopWins}</div>`;
}

/* ================= Round 17: replay library =================
   Last 10 match highlights (state-lite, compact arrays) in localStorage:
   result/arena/date/best-combo marker, play or delete from select. */
interface ReplayEntry {
  id: number; at: string; mode: string; won: boolean;
  playerEl: ElementId; enemyEl: ElementId; map: MapId; combo: number;
  frames: (number | string)[][];
}
function loadReplayLib(): ReplayEntry[] {
  try { const r = JSON.parse(localStorage.getItem('el-replays-v1') || '[]'); return Array.isArray(r) ? r : []; }
  catch { return []; }
}
function saveReplayHighlight(won: boolean) {
  if (demoMode || replay.buf.length < 30) return;
  const frames = replay.buf.slice(-210).map(f => [
    Math.round(f.t * 100) / 100,
    Math.round(f.px * 100) / 100, Math.round(f.py * 100) / 100, Math.round(f.pz * 100) / 100,
    Math.round(f.pf * 100) / 100, Math.round(f.php), f.pa,
    Math.round(f.ex * 100) / 100, Math.round(f.ey * 100) / 100, Math.round(f.ez * 100) / 100,
    Math.round(f.ef * 100) / 100, Math.round(f.ehp), f.ea,
  ]);
  const entry: ReplayEntry = {
    id: Date.now(), at: new Date().toISOString().slice(0, 16).replace('T', ' '),
    mode, won, playerEl, enemyEl, map: currentMap, combo: matchStats.maxCombo, frames,
  };
  const lib = [entry, ...loadReplayLib()].slice(0, 10);
  try { localStorage.setItem('el-replays-v1', JSON.stringify(lib)); } catch { /* quota: keep newest 5 */
    try { localStorage.setItem('el-replays-v1', JSON.stringify(lib.slice(0, 5))); } catch { /* ignore */ } }
  renderReplayPanel();
}
const MODE_AR: Record<string, string> = { duel: 'مبارزة', versus: 'لاعبان', online: 'أونلاين', story: 'قصة', survival: 'بقاء', daily: 'تحدي اليوم', bossrush: 'سباق الزعماء', tourney: 'بطولة', coop: 'تعاون', weekly: 'حدث الأسبوع', training: 'تدريب', trials: 'تجارب', tower: 'برج العناصر' };
function renderReplayPanel() {
  const el = document.getElementById('replayPanel'); if (!el) return;
  const lib = loadReplayLib();
  const bestCombo = lib.reduce((m, e) => Math.max(m, e.combo), 0);
  el.innerHTML = `<div class="r14Head">مكتبة الإعادات — آخر ${lib.length}/10 لحظات حسم</div>`
    + (lib.length ? lib.map(e => `<div class="replayRow"><span>${e.won ? '✓ نصر' : '✗ هزيمة'} • ${ELEMENTS[e.playerEl]?.title ?? e.playerEl} ضد ${ELEMENTS[e.enemyEl]?.title ?? e.enemyEl}${e.combo >= 5 && e.combo === bestCombo ? ' • ★ أفضل كومبو' : ''}<br/><span class="rMeta">${MODE_AR[e.mode] ?? e.mode} • ${MAP_INFO[e.map]?.ar ?? e.map} • كومبو ${e.combo} • ${e.at}</span></span><span><button data-replay="${e.id}">شاهد</button> <button class="del" data-replay-del="${e.id}">احذف</button></span></div>`).join('')
      : '<div class="rankNote">لا إعادات بعد — العب مباراة وستُحفظ لحظة الحسم هنا تلقائياً.</div>');
  el.querySelectorAll('[data-replay]').forEach(b => b.addEventListener('click', () => {
    const e = loadReplayLib().find(x => x.id === Number((b as HTMLElement).dataset.replay));
    if (e) void playLibraryReplay(e);
  }));
  el.querySelectorAll('[data-replay-del]').forEach(b => b.addEventListener('click', () => {
    const id = Number((b as HTMLElement).dataset.replayDel);
    try { localStorage.setItem('el-replays-v1', JSON.stringify(loadReplayLib().filter(x => x.id !== id))); } catch { /* ignore */ }
    renderReplayPanel(); audio.ensure(); audio.play('uiClick');
  }));
}
async function playLibraryReplay(e: ReplayEntry) {
  audio.ensure(); audio.play('uiConfirm');
  playerEl = e.playerEl; opponentChoice = e.enemyEl; selectedMap = e.map;
  mode = 'training'; syncModeGroup();
  await startMatch();
  const frames: ReplayFrame[] = e.frames.map(a => ({
    t: Number(a[0]), px: Number(a[1]), py: Number(a[2]), pz: Number(a[3]), pf: Number(a[4]), php: Number(a[5]), pa: String(a[6]),
    ex: Number(a[7]), ey: Number(a[8]), ez: Number(a[9]), ef: Number(a[10]), ehp: Number(a[11]), ea: String(a[12]),
  }));
  startReplay(frames, `${e.won ? 'نصر' : 'هزيمة'} • ${ELEMENTS[e.playerEl].title} ضد ${ELEMENTS[e.enemyEl].title}`, 'library');
}

/* ================= Round 17: guided first fight (onboarding) =================
   First run only: 60-second guided duel — move, light, block, special —
   slim top strip, skippable, replaces the wall-of-text tutorial overlay. */
const guide = { active: false, step: 0, startPos: new THREE.Vector3(), moved: 0, timer: 0 };
const GUIDE_STEPS = [
  'تحرّك بالعصا اليسرى (أو WASD) — جرّب الاقتراب من الخصم',
  'اضرب خفيفاً: زر الخفيف (أو J) — ثلاث ضربات = سلسلة',
  'صدّ: زر الدرع (أو L) — الصدّ في اللحظة الأخيرة يشلّ الخصم',
  'مهارة خاصة: زر النجمة (أو I) عندما تكفي طاقتك — ثم أنت جاهز!',
];
function startGuide() {
  guide.active = true; guide.step = 0; guide.moved = 0; guide.timer = 75;
  if (player) { guide.startPos.copy(player.pos()); player.energy = 60; }
  $('guideBar').classList.remove('hidden');
  guideShow();
}
function guideShow() {
  $('guideText').textContent = `إرشاد ${guide.step + 1}/4: ${GUIDE_STEPS[guide.step]}`;
}
function endGuide(done: boolean) {
  guide.active = false;
  $('guideBar').classList.add('hidden');
  settings.tutorialSeen = true; saveSettings();
  if (done) { announce('أحسنت! تعلّمت الأساس — قاتل بحرية الآن', 1600, '#ffd54f', true); awardXP(30); }
}
function guideEvent(kind: 'move' | 'light' | 'block' | 'special') {
  if (!guide.active) return;
  const want = (['move', 'light', 'block', 'special'] as const)[guide.step];
  if (kind !== want) return;
  guide.step++;
  audio.play('uiSelect', { vol: 0.8 });
  if (guide.step >= GUIDE_STEPS.length) endGuide(true); else guideShow();
}
function updateGuide(dt: number) {
  if (!guide.active || phase !== 'fight' || !player) return;
  guide.timer -= dt;
  if (guide.timer <= 0) { endGuide(false); return; }
  if (player.hp < player.maxHp * 0.45) player.hp = player.maxHp * 0.45; // guided fight never KOs you
  if (guide.step === 0) {
    guide.moved = Math.max(guide.moved, player.pos().distanceTo(guide.startPos));
    if (guide.moved > 2.2) guideEvent('move');
  }
  if (guide.step === 3 && player.energy < 30) player.energy = 30;
}

/* ================= Round 17: co-op revive channel ================= */
function updateCoop(dt: number) {
  if (mode !== 'coop' || phase !== 'fight' || !player || !ally || !enemy) return;
  coop.aggroTimer = Math.max(0, coop.aggroTimer - dt);
  const down = coop.downWho;
  if (!down) return;
  coop.bleed -= dt;
  const mate = down === player ? ally : player;
  const near = !mate.dead && mate.pos().distanceTo(down.pos()) < 3.4;
  if (near && coop.bleed > 0) {
    coop.channel += dt * 1.35; // ~1.9s channel: doable under boss pressure
    if (Math.random() < 0.5) spawnParticles(down.chestPos(), 0x64ffda, 3, 1.6, 0.5, 2.6, -0.5, 1.6);
    if (coop.channel >= 2.5) {
      down.dead = false; down.hp = Math.round(down.maxHp * 0.4); down.invuln = 1.2; down.stun = 0; down.downTime = 0;
      down.play('getup', false, 1.6);
      spawnRing(down.pos(), 0x64ffda, 5, 0.8, 0.3);
      announce(down === player ? 'أنعشك صاحبك! عد للقتال' : 'أنعشتَ صاحبك! عاد للقتال', 1300, '#64ffda', true);
      audio.play('uiConfirm'); coop.revives++;
      coop.downWho = null; coop.channel = 0; updateHUD();
      return;
    }
  } else coop.channel = Math.max(0, coop.channel - dt * 0.7);
  if (coop.bleed <= 0 && coop.downWho) {
    announce(down === player ? 'سقطت نهائياً… صاحبك وحده الآن!' : 'سقط صاحبك نهائياً… أنت وحدك الآن!', 1500, '#ff8a80', true);
    coop.downWho = null; coop.channel = 0; // stays dead; mate fights on alone
  }
  updateHUD();
}

/* ================= Select screen ================= */

/* Round 14 select panels: customization + custom AI */
function renderCosmetics() {
  const c = cosmetics[playerEl];
  const nameEl = document.getElementById('customElName');
  if (nameEl) nameEl.textContent = ELEMENTS[playerEl].title;
  const mk = (boxId: string, cols: typeof HAIR_COLS, cur: number, apply: (i: number) => void) => {
    const box = document.getElementById(boxId); if (!box) return;
    box.innerHTML = '';
    cols.forEach((col, i) => {
      const b = document.createElement('button');
      b.className = 'swatch' + (i === cur ? ' on' : '');
      b.style.background = col.css;
      b.title = col.name;
      b.setAttribute('aria-label', col.name);
      b.addEventListener('click', () => { audio.ensure(); audio.play('uiClick'); apply(i); });
      box.appendChild(b);
    });
  };
  mk('hairSwatches', HAIR_COLS, c.hair, i => { cosmetics[playerEl].hair = i; saveCosmetics(); renderCosmetics(); previewFighter?.applyCosmetics(cosmetics[playerEl]); onlineLobbyUpdate(); });
  mk('accentSwatches', ACCENT_COLS, c.accent, i => { cosmetics[playerEl].accent = i; saveCosmetics(); renderCosmetics(); previewFighter?.applyCosmetics(cosmetics[playerEl]); onlineLobbyUpdate(); });
  document.querySelectorAll('#accGroup button').forEach(b =>
    b.classList.toggle('on', Number((b as HTMLElement).dataset.v) === c.acc));
  const range = document.getElementById('auraRange') as HTMLInputElement | null;
  if (range) range.value = String(Math.round(c.aura * 100));
  const val = document.getElementById('auraVal');
  if (val) val.textContent = `${Math.round(c.aura * 100)}٪`;
}
function renderCustomAI() {
  const panel = document.getElementById('aiPanel');
  if (panel) panel.classList.toggle('hidden', !(mode === 'duel' || mode === 'training' || mode === 'tourney'));
  const rows: [string, keyof CustomAI][] = [['aiAgg', 'agg'], ['aiDef', 'def'], ['aiSkill', 'skill'], ['aiReact', 'react']];
  for (const [id, key] of rows) {
    const r = document.getElementById(id) as HTMLInputElement | null;
    if (r) r.value = String(Math.round(customAI[key] * 100));
    const v = document.getElementById(id + 'Val');
    if (v) v.textContent = `${Math.round(customAI[key] * 100)}٪`;
  }
  const preset = aiPresetName();
  document.querySelectorAll('#aiPresetGroup button').forEach(b =>
    b.classList.toggle('on', (b as HTMLElement).dataset.v === preset));
}
function syncModeGroup() {
  document.querySelectorAll('#modeGroup button').forEach(b =>
    b.classList.toggle('on', (b as HTMLElement).dataset.v === mode));
}
/* Round 20 v3.0 menu coherence: quick play + last-mode resume card */
function renderQuickRow() {
  const card = document.getElementById('resumeCard') as HTMLButtonElement | null;
  if (!card) return;
  const saved = setupStore.load();
  const last = typeof saved.mode === 'string' ? saved.mode : '';
  const extra = towerSave.floor > 1 ? ` • برج: أكمل من الطابق ${towerSave.floor}`
    : tourney && tourney.champion < 0 ? ' • بطولة جارية لم تنتهِ' : '';
  if (!last || !(last in MODE_AR)) {
    if (!extra) { card.classList.add('hidden'); return; }
    card.innerHTML = `<b>أكمل:</b>${extra.replace(/^ • /, ' ')}`;
    card.classList.remove('hidden');
    card.onclick = () => selectModeFromCard(towerSave.floor > 1 ? 'tower' : 'tourney');
    return;
  }
  card.innerHTML = `<b>أكمل آخر نمط:</b> ${MODE_AR[last]}${extra}`;
  card.classList.remove('hidden');
  card.onclick = () => selectModeFromCard(last as typeof mode);
}
function selectModeFromCard(m: typeof mode) {
  audio.ensure(); audio.play('uiClick');
  mode = m; ladderStage = 0; survivalWave = 1;
  syncModeGroup(); setupStore.save(); refreshMatchup();
  document.getElementById('modeGroups')?.scrollIntoView({ block: 'center', behavior: settings.reduceMotion ? 'auto' : 'smooth' });
}
function wireQuickAndCredits() {
  document.getElementById('quickPlayBtn')?.addEventListener('click', () => {
    void enterMatchFullscreen(); audio.ensure(); audio.play('uiConfirm');
    mode = 'duel'; opponentChoice = 'random'; selectedMap = 'random';
    syncModeGroup(); setupStore.save(); refreshMatchup();
    runMod.id = 'none'; runMod.name = '';
    void startMatch();
  });
  const cv = document.getElementById('creditsVersion'); if (cv) cv.textContent = GAME_VERSION;
  document.getElementById('creditsBtn')?.addEventListener('click', () => { audio.ensure(); audio.play('uiClick'); $('creditsOverlay').classList.remove('hidden'); });
  document.getElementById('creditsClose')?.addEventListener('click', () => { audio.play('uiBack'); $('creditsOverlay').classList.add('hidden'); });
  document.getElementById('whatsNewClose')?.addEventListener('click', () => {
    audio.play('uiConfirm'); $('whatsNewOverlay').classList.add('hidden');
    try { localStorage.setItem('el-seen-v30', '1'); } catch { /* private mode */ }
  });
}
let whatsNewChecked = false;
function maybeShowWhatsNew() {
  if (whatsNewChecked) return; whatsNewChecked = true;
  try { if (!localStorage.getItem('el-seen-v30')) $('whatsNewOverlay').classList.remove('hidden'); } catch { /* private mode */ }
}
function refreshMatchup() {
  renderRivalPanel();
  renderRankPanel(); renderLoadoutPanel(); renderArenaEditor(); renderQuickRow();
  renderWeeklyPanel(); renderCoopPanel(); renderReplayPanel(); renderTowerPanel();
  refreshChapterUI();
  renderTrials();
  renderCosmetics();
  renderCustomAI();
  renderTourney();
  const me = ELEMENTS[playerEl];
  const auto = mode === 'story' || mode === 'daily' || mode === 'trials' || mode === 'tourney' || mode === 'bossrush' || mode === 'weekly' || mode === 'tower';
  $('opponentGroup').classList.toggle('off', auto || mode === 'online');
  $('diffGroup').classList.toggle('off', auto || mode === 'versus' || mode === 'online');
  $('arenaGroup').classList.toggle('off', auto || mode === 'coop' || (mode === 'online' && online.conn !== null && !online.isHost));
  $('oppLabel').textContent = mode === 'versus' ? 'عنصر اللاعب 2' : mode === 'coop' ? 'عنصر اللاعب 2 (حليفك)' : mode === 'online' ? 'عنصر صديقك يختاره هو' : 'الخصم';
  $('onlinePanel').classList.toggle('hidden', mode !== 'online');
  $('startBtn').classList.toggle('hidden', mode === 'online');
  const foeTxt = mode === 'coop'
    ? `+ ${opponentChoice === 'random' ? 'حليف عشوائي' : ELEMENTS[opponentChoice].title} ضد سيد العناصر الأربعة`
    : mode === 'weekly' ? (() => { const w = weeklyEvent(); return `حدث الأسبوع ضد ${ELEMENTS[w.foe].title} • ممنوع ${ELEMENTS[w.banned].ar} • معزّز ${ELEMENTS[w.boost].ar}`; })()
    : mode === 'versus'
    ? (opponentChoice === 'random' ? 'اللاعب 2 (عنصر عشوائي)' : `اللاعب 2 • ${ELEMENTS[opponentChoice].title}${opponentChoice === playerEl ? ' (مرآة!)' : ''}`)
    : mode === 'online' ? (online.oppEl ? `صديقك • ${ELEMENTS[online.oppEl].title}` : 'صديقك عبر الإنترنت')
    : mode === 'story' ? (storyChapter === 4 ? `ما بعد التوازن • ${STORY_MOD_INFO[storyStageInfo().mod].label}` : storyChapter === 3 ? `الفصل الثالث: الخاتمة • ${STORY_MOD_INFO[storyStageInfo().mod].label}` : storyChapter === 2 ? `الفصل الثاني: عودة السادة • ${STORY_MOD_INFO[storyStageInfo().mod].label}` : 'سادة العناصر بالترتيب… والزعيم الأخير')
    : mode === 'trials' ? 'دمية واقفة • نفّذ التسلسل قبل انتهاء الوقت'
    : mode === 'tourney' ? (tourney && tourney.champion >= 0 ? `البطل: ${tourney.entrants[tourney.champion].name}` : tourney ? `بطولة ${tourney.size} مشاركين — أكمل من الجدول` : 'بطولة إقصائية 4 أو 8 مشاركين')
    : mode === 'bossrush' ? `السادة الخمسة ثم سيد العناصر${profile.rushBest ? ` • أفضل مرحلة ${profile.rushBest}/6` : ''}`
    : mode === 'tower' ? `طوابق لا تنتهي${towerSave.best ? ` • أعلى طابق ${towerSave.best}` : ''}${towerSave.floor > 1 ? ` • أكمل من الطابق ${towerSave.floor}` : ''}`
    : mode === 'daily' ? `خصم اليوم وساحته • ${SEASONAL[seasonalToday()].name}`
    : opponentChoice === 'random' ? 'خصم عشوائي'
    : ELEMENTS[opponentChoice].title + (opponentChoice === playerEl ? ' (مرآة!)' : '');
  let adv = '';
  if (!auto && mode !== 'online' && opponentChoice !== 'random') {
    if (playerEl === 'spirit' || opponentChoice === 'spirit') adv = ' • الروح محايدة وتطهّر الحالات';
    else if (me.beats === opponentChoice) adv = ' • أفضليتك +25%';
    else if (ELEMENTS[opponentChoice].beats === playerEl) adv = ' • أفضلية الخصم +25%';
    else if (opponentChoice === playerEl) adv = ' • بلا أفضلية — المهارة تحسم';
  }
  const arenaTxt = auto ? '' : ` • ${selectedMap === 'random' ? 'ساحة عشوائية' : MAP_INFO[selectedMap].ar}`;
  const diffTxt = auto ? '' : mode === 'coop' ? ' • تعاون محلي' : mode === 'versus' ? ' • لاعبان محلياً' : mode === 'online' ? ' • أونلاين 1 ضد 1' : ` • ${DIFF[userDifficulty].label}`;
  $('matchup').innerHTML =
    `<span style="color:${elCss(playerEl)}">${me.title}</span><span class="vs">ضد</span><span>${foeTxt}</span><span style="opacity:.85">${adv}${arenaTxt}${diffTxt}</span>`;
  applyLang();
}
function refreshSelectMeta() {
  refreshMatchup();
  renderMissions();
  renderSeasonal();
  refreshProfileUI();
  $('winsLine').textContent = progress.wins > 0 ? `انتصاراتك: ${progress.wins}` : '';
  const milestones: [number, string][] = [[1, 'الهالة الذهبية'], [3, 'صعوبة سيد العناصر'], [5, 'هالة قوس قزح'], [8, 'الزي الملكي'], [12, 'الزي الليلي'], [16, 'زي الأرواح']];
  const nextM = milestones.find(([n]) => progress.wins < n);
  if (nextM) {
    const prev = [...milestones].reverse().find(([n]) => progress.wins >= n)?.[0] ?? 0;
    $('unlockText').textContent = `الفتح التالي: ${nextM[1]} عند ${nextM[0]} انتصارات (${progress.wins}/${nextM[0]})`;
    $('unlockBar').style.width = `${clamp((progress.wins - prev) / (nextM[0] - prev) * 100, 4, 100)}%`;
  } else {
    $('unlockText').textContent = 'فتحت كل الأزياء والهالات — أنت سيد العناصر!';
    $('unlockBar').style.width = '100%';
  }
  const master = $('masterBtn') as HTMLButtonElement;
  master.disabled = progress.wins < 3;
  master.textContent = progress.wins < 3 ? `سيد (3 انتصارات)` : 'سيد العناصر';
  const s1 = $('skin1') as HTMLButtonElement; s1.disabled = progress.wins < 1; s1.textContent = progress.wins < 1 ? 'ذهبية (فوز)' : 'ذهبية';
  const s2 = $('skin2') as HTMLButtonElement; s2.disabled = progress.wins < 5; s2.textContent = progress.wins < 5 ? 'قوس قزح (5)' : 'قوس قزح';
  const s3 = $('skin3') as HTMLButtonElement; s3.disabled = progress.wins < 8; s3.textContent = progress.wins < 8 ? 'ملكية (8)' : 'ملكية';
  const s4 = $('skin4') as HTMLButtonElement; if (s4) { s4.disabled = progress.wins < 12; s4.textContent = progress.wins < 12 ? 'ليلية (12)' : 'ليلية'; }
  const s5 = $('skin5') as HTMLButtonElement; if (s5) { s5.disabled = progress.wins < 16; s5.textContent = progress.wins < 16 ? 'أرواح (16)' : 'أرواح'; }
  const s6 = $('skin6') as HTMLButtonElement; if (s6) { const lv = profileLevel(); s6.disabled = lv < 5; s6.textContent = lv < 5 ? 'نجمية (مستوى 5)' : 'نجمية'; }
  const s8 = $('skin8') as HTMLButtonElement;
  if (s8) { const ml = masteryLevelOf(profile.mastery[playerEl] || 0); s8.disabled = ml < 2; s8.textContent = ml < 2 ? `${OUTFIT_NAMES[playerEl][0]} (إتقان 2)` : OUTFIT_NAMES[playerEl][0]; }
  const s9 = $('skin9') as HTMLButtonElement;
  if (s9) { const ml = masteryLevelOf(profile.mastery[playerEl] || 0); s9.disabled = ml < 5; s9.textContent = ml < 5 ? `${OUTFIT_NAMES[playerEl][1]} (إتقان 5)` : OUTFIT_NAMES[playerEl][1]; }
  const s7 = $('skin7') as HTMLButtonElement;
  if (s7) {
    const best = Math.max(...ALL_ELS.map(e => masteryLevelOf(profile.mastery[e] || 0)));
    s7.disabled = best < 3; s7.textContent = best < 3 ? 'إتقان (إتقان 3)' : 'إتقان';
  }
  buildCards();
}
function buildCards() {
  const wrap = $('cards'); wrap.innerHTML = '';
  (Object.values(ELEMENTS)).forEach(def => {
    const locked = def.id === 'spirit' && !spiritUnlocked();
    const card = document.createElement('div');
    card.className = 'card' + (def.id === playerEl ? ' sel' : '') + (locked ? ' locked' : '');
    card.style.setProperty('--c', elCss(def.id));
    card.innerHTML = `<div class="emblem">${def.icon}</div><h3 style="color:${elCss(def.id)}">${shapeTag(def.id)}${def.title}</h3>
      <div class="role">${def.role}<br/>${def.lightName} • ${def.heavyName}</div>
      <div class="stat"><span>سرعة</span><div class="bar"><i style="width:${def.speed / 6.5 * 100}%"></i></div></div>
      <div class="stat"><span>قوة</span><div class="bar"><i style="width:${def.power / 1.25 * 100}%"></i></div></div>
      <div class="stat"><span>صحة</span><div class="bar"><i style="width:${def.hp / 120 * 100}%"></i></div></div>
      <div style="font-size:11px;opacity:.85;margin-top:4px">${locked ? 'مقفل — أكمل فصل القصة الأول أو بلّغ المستوى 5' : def.id === 'spirit' ? 'محايد ضد العناصر • يطهّر الحالات' : `يتفوق على ${ELEMENTS[def.beats].ar} +25%`}</div>
      <div class="mastery">${masteryTitle(def.id)} • إتقان ${masteryLevelOf(profile.mastery[def.id] || 0)}</div>
      <div class="masteryBar"><i style="width:${clamp(((profile.mastery[def.id] || 0) - masteryXpFor(masteryLevelOf(profile.mastery[def.id] || 0))) / Math.max(1, masteryXpFor(masteryLevelOf(profile.mastery[def.id] || 0) + 1) - masteryXpFor(masteryLevelOf(profile.mastery[def.id] || 0))) * 100, 3, 100)}%"></i></div>`;
    card.addEventListener('click', () => {
      audio.ensure();
      if (locked) { toast('عنصر الروح مقفل: أكمل الفصل الأول من القصة أو بلّغ المستوى 5 لفتحه'); audio.play('uiBack'); return; }
      audio.play('uiSelect'); playerEl = def.id;
      document.querySelectorAll('.card').forEach(c => c.classList.remove('sel'));
      card.classList.add('sel');
      setupStore.save(); refreshMatchup(); refreshSelectMeta(); onlineLobbyUpdate();
      void showPreview(def.id);
    });
    wrap.appendChild(card);
  });
}
function pillGroup(id: string, cb: (v: string) => void) {
  const g = $(id);
  g.querySelectorAll('button').forEach(b => {
    b.addEventListener('click', () => {
      if ((b as HTMLButtonElement).disabled) return;
      audio.ensure(); audio.play('uiClick');
      g.querySelectorAll('button').forEach(x => x.classList.remove('on'));
      b.classList.add('on'); cb(b.dataset.v || '');
    });
  });
}
let previewToken = 0;
const pedestal = new THREE.Group();
{
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.85, 0.42, 36), darkStone);
  disc.position.y = 0.21; disc.receiveShadow = true; pedestal.add(disc);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.06, 8, 44), trimMat);
  trim.rotation.x = Math.PI / 2; trim.position.y = 0.43; pedestal.add(trim);
}
pedestal.visible = false; scene.add(pedestal);
/* Showcase turntable: rotating element ring + orbiting orbs around the fighter */
const turntable = new THREE.Group();
{
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.045, 8, 56),
    new THREE.MeshBasicMaterial({ color: 0xff8a65, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.5; turntable.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.028, 8, 56),
    new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.32; turntable.add(ring2);
  for (let i = 0; i < 4; i++) {
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({ color: [0x4fc3f7, 0x8bc34a, 0xff7043, 0xfff59d][i] }));
    const a = (i / 4) * Math.PI * 2;
    orb.position.set(Math.cos(a) * 2.05, 0.62, Math.sin(a) * 2.05);
    turntable.add(orb);
  }
}
turntable.visible = false; scene.add(turntable);
const rimLight = new THREE.PointLight(0xff8a65, 90, 22, 1.8);
rimLight.position.set(-3.4, 3.2, -3.6); rimLight.visible = false; scene.add(rimLight);
const keyLight = new THREE.PointLight(0xfff2d8, 55, 22, 1.8);
keyLight.position.set(3.2, 3.6, 4.2); keyLight.visible = false; scene.add(keyLight);
async function showPreview(el: ElementId) {
  const token = ++previewToken;
  $('loadText').textContent = `كنحمّل ${ELEMENTS[el].title}…`;
  try {
    await loadModel(el, f => { $('loadBar').style.width = `${f * 100}%`; });
  } catch {
    if (token !== previewToken) return;
    $('loading').classList.remove('hidden');
    $('loadText').textContent = `تعذّر تحميل ${ELEMENTS[el].title} — تحقق من الاتصال`;
    showLoadFailure(() => { $('loadBtns').classList.add('hidden'); void showPreview(el); });
    return;
  }
  if (token !== previewToken) return;
  if (!previewFighter || previewFighter.def.id !== el) {
    if (previewFighter) scene.remove(previewFighter.group);
    previewFighter = new Fighter(ELEMENTS[el], true);
    await previewFighter.load(skinVariant, cosmetics[playerEl]);
    if (token !== previewToken) return;
  }
  previewFighter.group.visible = true;
  rimLight.color.set(ELEMENTS[el].color);
  $('loadBtns').classList.add('hidden');
  $('loading').classList.add('hidden');
  if (heroMode) {
    // gameplay background: your fighter faces the opposing master in the arena
    const gap = innerWidth < innerHeight ? 2.05 : 3.1;
    previewFighter.reset(-gap, 0, Math.PI / 2);
    previewFighter.group.scale.setScalar(1.28);
    crates.forEach(c => { c.mesh.visible = false; }); // clean face-off, no props in the way
    previewFighter.energy = 40;
    pedestal.visible = false; turntable.visible = false; rimLight.visible = true; keyLight.visible = true;
    $('select').classList.add('hidden');
    $('hero').classList.remove('hidden');
    armHeroIdle();
    void loadHeroFoe(el, gap);
    return;
  }
  if (heroFighter) heroFighter.group.visible = false;
  $('hero').classList.add('hidden');
  previewFighter.reset(0, 0, 0.4);
  previewFighter.group.position.y = 0.42;
  previewFighter.group.scale.setScalar(1.5);
  pedestal.scale.setScalar(1.35);
  pedestal.visible = true; rimLight.visible = true; keyLight.visible = true;
  turntable.visible = true;
  (turntable.children[0] as THREE.Mesh).material = ((turntable.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).clone();
  ((turntable.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(ELEMENTS[el].color);
  camera.position.set(0, 1.8, innerWidth < innerHeight ? 7.6 : 6.4);
  camera.lookAt(0, 0.72, 0);
  previewFighter.energy = 100;
  $('select').classList.remove('hidden');
}

/* Hero foe loads in the background so the header appears fast, then the
   opposing master fades into the arena facing the player's fighter. */
async function loadHeroFoe(el: ElementId, gap: number) {
  const token = ++heroToken;
  const foeEl: ElementId = opponentChoice !== 'random' && opponentChoice !== el ? opponentChoice : ELEMENTS[el].beats;
  try { await loadModel(foeEl); } catch { return; }
  if (!heroMode || token !== heroToken) return;
  if (!heroFighter || heroFighter.def.id !== foeEl) {
    if (heroFighter) scene.remove(heroFighter.group);
    heroFighter = new Fighter(ELEMENTS[foeEl], false);
    await heroFighter.load(0, cosmetics[foeEl]);
    if (!heroMode || token !== heroToken) { heroFighter.group.visible = false; return; }
  }
  heroFighter.reset(gap, 0, -Math.PI / 2);
  heroFighter.group.scale.setScalar(1.28);
  heroFighter.energy = 40;
  heroFighter.group.visible = true;
}
function enterSelect() {
  if (!heroMode) return;
  heroMode = false; heroToken++;
  audio.ensure(); audio.play('uiConfirm');
  $('hero').classList.add('hidden');
  if (heroFighter) heroFighter.group.visible = false;
  void showPreview(playerEl);
  maybeShowWhatsNew();
}

/* ================= Main loop ================= */
const clock = new THREE.Clock();
let debugTimeScale = 1;
let elapsed = 0, fpsAcc = 0, fpsN = 0, fpsTimer = 0, ambientTimer = 0;
const camTarget = new THREE.Vector3();
let pendingDt = 0;
let goodFpsStreak = 0, lowFpsStreak = 0;
let thermalStreak = 0, thermalSuggested = false; // Round 19: suggest saver after sustained drops, never force it
function animate() {
  requestAnimationFrame(animate);
  pendingDt += Math.min(clock.getDelta(), 0.1);
  // optional 30fps cap: steadier frame pacing on weaker phones
  if ((settings.fpsCap30 || settings.batterySaver) && pendingDt < 1 / 30 && phase !== 'select') return;
  let dt = Math.min(pendingDt, 0.05) * debugTimeScale;
  pendingDt = 0;
  const rawDt = dt;
  /* Gentle dynamic resolution (Round 9): auto aims high; only sustained low
     FPS (2 consecutive windows) steps resolution down by 8% to a high floor,
     then tier; recovers scale and tier when headroom returns. Hysteresis
     stops the old crater-to-58% softness Amine complained about. */
  fpsAcc += rawDt; fpsN++; fpsTimer += rawDt;
  if (fpsTimer > 1.1) {
    const avgFps = fpsN / Math.max(fpsAcc, 0.001);
    if (settings.showFps) $('fpsCounter').textContent = `FPS ${Math.round(avgFps)} • Q${quality} • ${Math.round(renderScale * 100)}% • DPR ${effectiveDpr().toFixed(2)} • إدخال ${Math.round(inputFeel.avgMs)}ms${settings.batterySaver ? ' • موفّر البطارية' : ''}`;
    /* Thermal-style sustained drops on a phone: suggest (never force) the
       battery saver once per session. */
    if (isTouchDevice && !settings.batterySaver && !thermalSuggested && phase === 'fight') {
      if (avgFps < 26) { if (++thermalStreak >= 6) { thermalSuggested = true; toast('الجهاز يسخن والإطارات تنخفض — جرّب «موفّر البطارية والحرارة» في الإعدادات (30 إطاراً وتوهج أقل)', 5200); } }
      else if (avgFps > 40) thermalStreak = 0;
    }
    if (settings.qualityMode === 'auto') {
      if (avgFps < 30) {
        goodFpsStreak = 0; lowFpsStreak++;
        if (lowFpsStreak >= 2) {
          lowFpsStreak = 0;
          if (renderScale > SCALE_FLOOR[quality] + 0.01) { renderScale = Math.max(SCALE_FLOOR[quality], renderScale - 0.08); applyQuality(); }
          else if (quality > 0) { quality--; renderScale = 1; applyQuality(); }
        }
      } else if (avgFps > 55) {
        lowFpsStreak = 0; goodFpsStreak++;
        if (goodFpsStreak >= 2) {
          goodFpsStreak = 0;
          if (renderScale < 1) { renderScale = Math.min(1, renderScale + 0.06); applyQuality(); }
          else if (quality < 2) { quality++; applyQuality(); }
        }
      } else { lowFpsStreak = 0; goodFpsStreak = 0; }
    }
    fpsAcc = 0; fpsN = 0; fpsTimer = 0;
  }
  flameUniforms.uTime.value = elapsed;
  pollGamepad(rawDt);
  if (phase === 'paused') {
    if (photoMode && player) {
      if (!photoCam.interacted) photoCam.yaw += rawDt * 0.22; // gentle auto-orbit until touched
      const c = player.pos().clone().lerp(enemy ? enemy.pos() : player.pos(), 0.4).add(new THREE.Vector3(0, 1.5, 0));
      const cp = Math.cos(photoCam.pitch);
      camera.position.lerp(new THREE.Vector3(
        c.x + Math.sin(photoCam.yaw) * cp * photoCam.dist,
        Math.max(0.7, c.y + Math.sin(photoCam.pitch) * photoCam.dist),
        c.z + Math.cos(photoCam.yaw) * cp * photoCam.dist), 0.16);
      camera.lookAt(c);
      updateParticles(rawDt); updateRings(rawDt);
      if (previewFighter) { /* select photo not used */ }
      player.updateVisual(elapsed, rawDt); enemy?.updateVisual(elapsed, rawDt);
    }
    renderFrame(); return;
  }
  if (hitstop > 0) { hitstop -= rawDt; dt *= 0.06; }
  if (slowmoTimer > 0) { slowmoTimer -= rawDt; dt *= slowmo; if (slowmoTimer <= 0) slowmo = 1; }
  elapsed += dt; matchTime += dt;
  const t = elapsed;

  updateArenaBits(t, dt);
  if (dustMotes && dustMotes.visible) { dustMotes.rotation.y = t * 0.014; dustMotes.position.y = Math.sin(t * 0.32) * 0.35; }
  updateParticles(dt);
  updateRings(dt);
  updateDecals(dt);
  updateImpactFx(dt);
  updateBooms(dt);
  // ambient arena particles
  ambientTimer -= dt;
  if (ambientTimer <= 0) {
    ambientTimer = 0.16;
    const info = MAP_INFO[currentMap];
    const a = rand(0, Math.PI * 2), r = rand(2, ARENA_R + 4);
    const pos = new THREE.Vector3(Math.cos(a) * r, rand(0.3, 5.5), Math.sin(a) * r);
    const grav = currentMap === 'fire' ? 1.6 : currentMap === 'air' ? -0.4 : -0.7;
    spawnParticles(pos, info.ambientCol, 2, currentMap === 'air' ? 2.6 : 0.7, rand(1.6, 3), currentMap === 'fire' ? 1.8 : 0.5, grav, 1);
    // weather: rain (water), ash (fire), petals (air), spirit motes (spirit), fireflies (night)
    if (quality > 0) {
      const wx = new THREE.Vector3(rand(-16, 16), rand(6, 11), rand(-16, 16));
      if (currentMap === 'water') spawnParticles(wx, 0xa8d8ff, Math.round(3 + weather.level * 11), 0.35, 0.85, -7.5 - weather.level * 3, -13, 3.2);
      else if (currentMap === 'fire') spawnParticles(wx.clone().setY(rand(0.5, 3)), 0x9e9e9e, Math.round(1 + weather.level * 6), 0.9, 2.6, 1.1, 0.55, 2.4);
      else if (currentMap === 'air') spawnParticles(wx.clone().setY(rand(1.5, 6)), Math.random() < 0.5 ? 0xf8bbd0 : 0xa5d6a7, 3, 2.2, 2.8, 0.4, -0.55, 2);
      else if (currentMap === 'spirit') spawnParticles(wx.clone().setY(rand(0.4, 4)), Math.random() < 0.6 ? 0x64ffda : 0xb388ff, 3, 0.7, 3, 0.9, 0.5, 2);
      else if (currentMap === 'night') spawnParticles(wx.clone().setY(rand(0.4, 3.4)), weather.level > 0.74 ? 0xa8d8ff : 0xfff59d, weather.level > 0.74 ? Math.round(weather.level * 9) : 2, 0.8, 2.4, weather.level > 0.74 ? -7 : 0.5, weather.level > 0.74 ? -12 : -0.1, 1.6);
      else if (currentMap === 'library') spawnParticles(wx.clone().setY(rand(0.3, 4.5)), 0xe8c184, Math.round(2 + weather.level * 9), 3.4 + weather.level * 2.4, 1.9, 0.7, -0.5, 1.7);
      else if (currentMap === 'falls') spawnParticles(wx, 0xb3e5fc, Math.round(2 + weather.level * 9), 0.4, 0.9, -6.4 - weather.level * 3, -11, 2.6);
      else if (currentMap === 'redwind') spawnParticles(wx.clone().setY(rand(0.3, 4)), 0xd98a5a, Math.round(3 + weather.level * 10), 4.2 + weather.level * 3, 1.7, 0.6, -0.4, 2);
    }
  }

  if (replay.active) {
    updateReplay(rawDt, t);
    onlineTick(rawDt);
    renderFrame(); return;
  }
  if (phase === 'select') {
    if (heroMode) {
      // slow cinematic drift around the face-off; fighters idle in stance
      const R = camera.aspect < 0.9 ? 11.4 : 8.3;
      const a = Math.sin(t * 0.085) * 0.42;
      camera.position.lerp(new THREE.Vector3(Math.sin(a) * R, 2.25 + Math.sin(t * 0.13) * 0.3, Math.cos(a) * R), 0.045);
      camera.lookAt(0, 1.28, 0);
      const heroFov = camera.aspect < 0.9 ? 63 : 52;
      if (Math.abs(camera.fov - heroFov) > 0.05) { camera.fov += (heroFov - camera.fov) * 0.06; camera.updateProjectionMatrix(); }
      for (const f of [previewFighter, heroFighter]) {
        if (!f || !f.group.visible) continue;
        f.updateVisual(t, dt);
        if (Math.random() < 0.4) spawnParticles(f.handPos(), f.def.color, 2, 0.9, 0.8, 1.7, 0.4, 1.2);
      }
    } else {
      if (previewFighter) {
        previewFighter.group.rotation.y += dt * 0.55;
        if (turntable.visible && !settings.reduceMotion) { turntable.rotation.y -= dt * 0.85; turntable.position.y = Math.sin(t * 1.6) * 0.05; }
        previewFighter.updateVisual(t, dt);
        if (Math.random() < 0.5) spawnParticles(previewFighter.chestPos(), previewFighter.def.color, 2, 1.1, 0.9, 2.2, 0.6, 1.5);
      }
      const cr = innerWidth < innerHeight ? 7.6 : 6.4;
      camera.position.lerp(new THREE.Vector3(Math.sin(t * 0.16) * 1.1, 1.8, cr), 0.14);
      camera.lookAt(0, 0.72, 0);
      if (camera.fov !== 50) { camera.fov += (50 - camera.fov) * 0.06; camera.updateProjectionMatrix(); }
    }
  } else if (player && enemy && phase === 'vs') {
    // VS cinematic: slow sweep from the side to the face-off front
    vsT += rawDt;
    const k = clamp(vsT / 2.6, 0, 1);
    const ease = 1 - Math.pow(1 - k, 3);
    const ang = -1.02 * (1 - ease) + Math.sin(t * 0.4) * 0.03;
    const R = camera.aspect < 0.9 ? 10.8 : 8.2;
    camera.position.set(Math.sin(ang) * R, 2.5 - ease * 0.55, Math.cos(ang) * R);
    camera.lookAt(0, 1.3, 0);
    const vsFov = camera.aspect < 0.9 ? 62 : 52;
    if (Math.abs(camera.fov - vsFov) > 0.05) { camera.fov += (vsFov - camera.fov) * 0.08; camera.updateProjectionMatrix(); }
    player.updateVisual(t, dt); enemy.updateVisual(t, dt);
    if (mode === 'coop' && ally) ally.updateVisual(t, dt);
    for (const f of [player, enemy])
      if (Math.random() < 0.5) spawnParticles(f.handPos(), f.def.color, 2, 0.9, 0.8, 1.7, 0.4, 1.2);
  } else if (player && enemy) {
    if (isOnlineGuest()) {
      onlineGuestFrame(t, dt);
    } else {
    if (phase === 'intro' || phase === 'roundEnd') {
      phaseTimer -= dt;
      if (phase === 'intro' && phaseTimer <= 0) phase = 'fight';
      if (phase === 'roundEnd' && phaseTimer <= 0) afterRound();
    }
    audio.intensity = phase === 'fight'
      ? (player.hp / player.maxHp < 0.3 || enemy.hp / enemy.maxHp < 0.3 || player.avatarState > 0 || enemy.avatarState > 0 ? 2 : 1)
      : 0;
    if (phase === 'fight') {
      if (mode === 'duel' || mode === 'daily' || mode === 'versus' || mode === 'online' || mode === 'coop' || mode === 'weekly' || mode === 'tower') { timer -= dt; if (timer <= 0) { timer = 0; endRoundByTime(); } }
      if (demoMode) { demoAI(player, enemy, dt, demoAIState[0]); demoAI(enemy, player, dt, demoAIState[1]); }
      // player movement
      if (!demoMode && !player.dead && player.stun <= 0 && player.frozenTime <= 0 && player.downTime <= 0.12) {
        const dir = currentMoveDir();
        const mag = clamp(dir.length(), 0, 1);
        moveFighter(player, dir, dt);
        if (mag < 0.08 && !player.busy && player.grounded && !player.blocking) player.play('stance', true);
        // auto-face enemy when idle-ish / blocking
        if (mag < 0.08 || player.blocking) {
          const toE = enemy.pos().clone().sub(player.pos());
          player.facing = Math.atan2(toE.x, toE.z);
        }
      }
      /* Local 2P: second human drives the enemy (versus) or the ally (coop) */
      const p2f = p2Fighter();
      if ((mode === 'versus' || mode === 'coop' || (mode === 'online' && online.isHost)) && p2f && !p2f.dead && p2f.stun <= 0 && p2f.frozenTime <= 0 && p2f.downTime <= 0.12) {
        const dir2 = p2MoveDir();
        const mag2 = clamp(dir2.length(), 0, 1);
        moveFighter(p2f, dir2, dt);
        if (mag2 < 0.08 && !p2f.busy && p2f.grounded && !p2f.blocking) p2f.play('stance', true);
        if (mag2 < 0.08 || p2f.blocking) {
          const foe2 = foeOf(p2f);
          const toP = foe2.pos().clone().sub(p2f.pos());
          p2f.facing = Math.atan2(toP.x, toP.z);
        }
      }
      updateCoop(dt);
      updateGuide(dt);
      processInputBuffer();
      processP2Buffer();
      updateStoryModifier(dt);
      updateTower(dt);
      updateArenaHazards(dt);
      updateCustomHazards(dt);
      updatePillars(dt);
      updateSeasonal(dt);
      updateWeather(dt);
      updateTrials(dt);
      if (!demoMode) updateAI(dt);
      updateTraining(dt);
      if (Math.floor(matchTime * 12) !== Math.floor((matchTime - dt) * 12)) updateHUD();
    }
    updateFighter(player, enemy, dt);
    updateFighter(enemy, mode === 'coop' && ally ? bossTarget() : player, dt);
    if (mode === 'coop' && ally) updateFighter(ally, enemy, dt);
    updateProjectiles(dt);
    player.updateVisual(t, dt);
    enemy.updateVisual(t, dt);
    if (mode === 'coop' && ally) ally.updateVisual(t, dt);
    recordReplayFrame(dt);
    }
    // camera follow — default: locked behind player, facing the enemy, both framed
    const sep = player.pos().distanceTo(enemy.pos());
    (globalThis as unknown as { __elSep?: number }).__elSep = sep;
    let focus: THREE.Vector3;
    let dist: number;
    if (mode === 'versus' || mode === 'coop') {
      /* Fair 2P framing: side camera perpendicular to the fighters' axis,
         midpoint focus, distance from separation — neither side advantaged */
      const axis = Math.atan2(enemy.pos().x - player.pos().x, enemy.pos().z - player.pos().z);
      let wantYaw = axis + Math.PI / 2;
      let dyaw = wantYaw - camYaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      if (Math.abs(dyaw) > Math.PI / 2) wantYaw += Math.PI; // stay on the same side, no flips
      dyaw = wantYaw - camYaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      camYaw += dyaw * Math.min(1, dt * 2.6);
      if (performance.now() / 1000 - lastCamDragAt > 1.7) {
        camOffsetYaw *= Math.pow(0.12, dt);
        camOffsetPitch *= Math.pow(0.12, dt);
      }
      focus = player.pos().clone().lerp(enemy.pos(), 0.5).add(new THREE.Vector3(0, 1.45, 0));
      if (mode === 'coop' && ally) focus.lerp(ally.pos().clone().add(new THREE.Vector3(0, 1.45, 0)), 0.33);
      dist = clamp(7.2 + sep * 0.52, 8.2, 15.5) * (mode === 'coop' ? 1.18 : 1);
    } else if (settings.lockOn && !enemy.dead) {
      const wantYaw = Math.atan2(player.pos().x - enemy.pos().x, player.pos().z - enemy.pos().z);
      let dyaw = wantYaw - camYaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      camYaw += dyaw * Math.min(1, dt * 3.4);
      // manual drag offset eases back after ~1.7s
      if (performance.now() / 1000 - lastCamDragAt > 1.7) {
        camOffsetYaw *= Math.pow(0.12, dt);
        camOffsetPitch *= Math.pow(0.12, dt);
      }
      focus = player.pos().clone().lerp(enemy.pos(), clamp(0.24 + sep * 0.012, 0.24, 0.42)).add(new THREE.Vector3(0, 1.55, 0));
      dist = clamp(5.7 + sep * 0.29, 6.1, 10.4) + (player.avatarState > 0 ? 1.5 : 0);
    } else {
      focus = player.pos().clone().add(new THREE.Vector3(0, 1.7, 0));
      focus.lerp(enemy.pos().clone().add(new THREE.Vector3(0, 1.4, 0)), 0.16);
      dist = camDist + (player.avatarState > 0 ? 1.6 : 0);
    }
    /* Round intro sweep + KO push-in (cinematic, respects reduce-flash) */
    let introSweep = 0;
    if (phase === 'intro' && !settings.reduceFlash && !settings.reduceMotion) introSweep = clamp(phaseTimer / 1.7, 0, 1);
    if (phase === 'roundEnd' && (player.dead || enemy.dead)) {
      const winner = player.dead ? enemy : player;
      focus.lerp(winner.pos().clone().add(new THREE.Vector3(0, 1.45, 0)), 0.55);
      dist *= 0.68;
    }
    if (camera.aspect < 0.85 && phase === 'fight') focus.y += 0.62; // portrait: fighters sit below the slim HUD strip
    camTarget.lerp(focus, 1 - Math.pow(0.001, dt));
    dist *= camera.aspect < 0.85 ? 1.38 : camera.aspect < 1.25 ? 1.16 : 1;
    dist *= 1 + introSweep * 0.38;
    const effYaw = camYaw + (settings.lockOn ? camOffsetYaw : 0) + introSweep * 0.8;
    const effPitch = clamp(camPitch + (settings.lockOn ? camOffsetPitch : 0), 0.08, 1.05);
    // slight lateral offset so the player does not block the enemy
    const lat = settings.lockOn && mode !== 'versus' && mode !== 'coop' ? 0.85 : 0;
    let cx = camTarget.x + Math.sin(effYaw) * Math.cos(effPitch) * dist + Math.cos(effYaw) * lat;
    let cz = camTarget.z + Math.cos(effYaw) * Math.cos(effPitch) * dist - Math.sin(effYaw) * lat;
    const cy = camTarget.y + Math.sin(effPitch) * dist;
    // camera collision: pull in before arena pillars/walls
    const camR = Math.hypot(cx, cz), maxR = ARENA_R + 2.4;
    if (camR > maxR) { cx *= maxR / camR; cz *= maxR / camR; }
    camera.position.lerp(new THREE.Vector3(cx, Math.max(cy, 1.15), cz), 1 - Math.pow(0.0001, dt));
    if (demoMode) {
      const mid = player.pos().clone().lerp(enemy.pos(), 0.5);
      const ang = t * 0.14, R = clamp(9.5 + sep * 0.35, 10, 15);
      camera.position.lerp(new THREE.Vector3(mid.x + Math.sin(ang) * R, 3.1 + Math.sin(t * 0.21) * 0.7, mid.z + Math.cos(ang) * R), 0.05);
      camera.lookAt(mid.x, 1.35, mid.z);
    }
    // lock marker
    lockMarker.visible = settings.lockOn && mode !== 'versus' && phase === 'fight' && !enemy.dead; // coop: marker on boss helps both
    if (lockMarker.visible) {
      lockMarker.position.set(enemy.pos().x, enemy.pos().y + enemy.def.height + 0.55 + Math.sin(t * 4.2) * 0.09, enemy.pos().z);
      lockMarker.rotation.y += dt * 3.2;
    }
    shake = Math.max(0, shake - rawDt * 2.6);
    if (shake > 0.01) {
      camera.position.x += rand(-1, 1) * shake * 0.16 * settings.shakeAmt * (settings.reduceMotion ? 0.25 : 1);
      camera.position.y += rand(-1, 1) * shake * 0.13 * settings.shakeAmt;
    }
    camera.lookAt(camTarget);
    if (bossCine) {
      const a = performance.now() / 1000 * 0.32;
      camera.position.set(enemy.pos().x + Math.sin(a) * 6.4, 2.5 + Math.sin(a * 0.7) * 0.7, enemy.pos().z + Math.cos(a) * 6.4);
      camera.lookAt(enemy.pos().x, 1.7, enemy.pos().z);
    }
    fovKick = Math.max(0, fovKick - rawDt * 26);
    const targetFov = (camera.aspect < 0.85 ? 67 : 55) + fovKick + (player.dashTime > 0 ? 5 : 0);
    if (Math.abs(camera.fov - targetFov) > 0.05) { camera.fov += (targetFov - camera.fov) * 0.22; camera.updateProjectionMatrix(); }
  }
  onlineTick(rawDt);
  renderFrame();
}

/* ================= Online 1v1 (Round 10, experimental) =================
   WebRTC via PeerJS cloud signalling, room code, host-authoritative.
   CRITICAL (shooter lesson, 2026-12-20): direct phone-to-phone WebRTC
   fails on Moroccan mobile CGNAT — TURN relay on 80/443 (UDP+TCP+TLS,
   looks like web traffic) is configured from day one, with auto-retry,
   staged Arabic status + diagnostics line, and the room code stays
   alive/reusable while the host page is open. Guest sends inputs,
   host simulates both fighters (remote input drives `enemy` exactly
   like local P2) and streams 20 Hz snapshots; guest interpolates and
   prediction-lites its own fighter. No rollback, no ranked/anti-cheat
   claims — experimental until a real two-phone test passes. */
interface PeerConnLike {
  send: (data: unknown) => void; close: () => void; open: boolean;
  on: (ev: string, cb: (arg?: unknown) => void) => void;
  peerConnection?: RTCPeerConnection;
}
interface PeerLike {
  on: (ev: string, cb: (arg?: unknown) => void) => void;
  connect: (id: string, opts?: unknown) => PeerConnLike;
  destroy: () => void; reconnect?: () => void; disconnected?: boolean; destroyed?: boolean;
}
const ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478', 'stun:openrelay.metered.ca:80'] },
  { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:80?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turns:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:eu-0.turn.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' },
  { urls: 'turn:us-0.turn.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' },
];
const PEER_PREFIX = 'elemental-legends-';
const online = {
  peer: null as PeerLike | null,
  conn: null as PeerConnLike | null,
  isHost: false,
  code: '',
  stage: 'idle',
  diag: '',
  oppEl: null as ElementId | null,
  peerV: 0,
  myReady: false,
  oppReady: false,
  started: false,
  endShown: false,
  myRematch: false,
  oppRematch: false,
  pingMs: -1,
  pingHist: [] as number[],
  oppCosmetic: defaultCosmetic() as Cosmetic, oppLoadout: null as Loadout | null,
  emoteCd: 0,
  emoteRecvCd: 0,
  pingT: 0,
  snapT: 0,
  inputT: 0,
  snapCount: 0,
  inputCount: 0,
  remoteMove: new THREE.Vector3(),
  remoteBlock: false,
  candTypes: {} as Record<string, number>,
  joinTimeout: 0 as ReturnType<typeof setTimeout> | 0,
  signalTimeout: 0 as ReturnType<typeof setTimeout> | 0,
  codeRetries: 0,
  hostWaiting: false,
  wakeLock: null as { release: () => Promise<void> } | null,
  snap: null as Record<string, unknown> | null,
  snapAt: 0,
  guestProj: [] as THREE.Group[],
  lastPhase: '' as string,
  lastHpP: -1,
  lastHpE: -1,
};
function isOnlineGuest() { return mode === 'online' && !online.isHost && !!online.conn; }
function isOnlineHost() { return mode === 'online' && online.isHost && !!online.conn; }
let PeerCtor: (new (id?: string, opts?: unknown) => PeerLike) | null = null;
async function loadPeer(): Promise<new (id?: string, opts?: unknown) => PeerLike> {
  if (!PeerCtor) {
    const mod = await import('peerjs');
    PeerCtor = mod.default as unknown as new (id?: string, opts?: unknown) => PeerLike;
  }
  return PeerCtor;
}
function peerOpts(): Record<string, unknown> {
  const q = new URLSearchParams(location.search);
  const host = q.get('peerHost');
  if (host) return { host, port: Number(q.get('peerPort') ?? 9000), path: q.get('peerPath') ?? '/', secure: q.get('peerSecure') === '1', debug: 0, config: { iceServers: [] } };
  return { debug: 0, config: { iceServers: ICE_SERVERS, iceTransportPolicy: 'all', iceCandidatePoolSize: 4, bundlePolicy: 'max-bundle' } };
}
function onlineStatus(text: string) { const el = document.getElementById('onlineStatus'); if (el) el.textContent = text; }
function onlineDiag(text: string) {
  online.diag = text;
  const el = document.getElementById('onlineDiag');
  if (el) el.textContent = text;
}
function setOnlineStage(stage: string, text: string) { online.stage = stage; onlineStatus(text); }
function onlineSend(msg: Record<string, unknown>) {
  try { if (online.conn && online.conn.open) online.conn.send(msg); } catch { /* peer gone */ }
}
function connQuality(): { label: string; spark: string; avg: number } {
  const h = online.pingHist;
  if (!h.length) return { label: 'كنقيس…', spark: '', avg: -1 };
  const avg = Math.round(h.reduce((a, b) => a + b, 0) / h.length);
  const label = avg < 70 ? 'ممتاز' : avg < 140 ? 'جيد' : avg < 260 ? 'متوسط' : 'ضعيف';
  const bars = '▁▂▃▄▅▆▇';
  const spark = h.slice(-16).map(v => bars[clamp(Math.floor(v / 55), 0, 6)]).join('');
  return { label, spark, avg };
}
function refreshConnQuality() {
  const q = connQuality();
  const el = document.getElementById('onlineQuality');
  if (el) el.textContent = online.conn?.open && q.avg >= 0
    ? `جودة الاتصال: ${q.label} • متوسط ${q.avg}ms • ${q.spark}` : '';
}
/* Quick emotes (Round 13): drawn icons, safe top strip, rate-limited */
const EMOTES: { id: string; label: string; svg: string }[] = [
  { id: 'wave', label: 'سلام!', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 21v-7a2 2 0 0 1 4 0V6a1.8 1.8 0 0 1 3.6 0v7a2 2 0 0 1 4 0v3c0 3-2.4 5-5.6 5S7 19 7 16z"/></svg>' },
  { id: 'fire', label: 'نار!', svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 4-4 6-4 10a4.5 4.5 0 0 0 9 0c0-2-1-3.5-2-5-.3 1.2-1 2-2 2.5C13.6 7 13.4 4 12 2z"/></svg>' },
  { id: 'respect', label: 'احترام', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4" stroke-linecap="round"/></svg>' },
  { id: 'come', label: 'هيّا!', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 12h13M12 5l7 7-7 7"/></svg>' },
  { id: 'laugh', label: 'ههه', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M8.5 10h.01M15.5 10h.01" stroke-width="3" stroke-linecap="round"/><path d="M7.5 14.5c1.4 2 3 2.8 4.5 2.8s3.1-.8 4.5-2.8" stroke-linecap="round"/></svg>' },
  { id: 'gg', label: 'لعبة رائعة', svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h12v2h4v3a5 5 0 0 1-5 5h-.4A6 6 0 0 1 13 16.9V19h4v2H7v-2h4v-2.1A6 6 0 0 1 7.4 13H7a5 5 0 0 1-5-5V5h4z"/></svg>' },
];
let emoteTimer = 0;
function showEmote(id: string, mine: boolean) {
  const e = EMOTES.find(x => x.id === id); if (!e) return;
  const el = $('emoteShow');
  el.innerHTML = `${e.svg}<span>${mine ? 'أنت' : 'صديقك'}: ${e.label}</span>`;
  el.classList.add('show');
  clearTimeout(emoteTimer);
  emoteTimer = window.setTimeout(() => el.classList.remove('show'), 2100);
  audio.play('uiSelect', { vol: 0.55 });
}
function sendEmote(id: string) {
  const now = performance.now() / 1000;
  if (mode !== 'online' || !online.conn?.open || now < online.emoteCd) return;
  online.emoteCd = now + 2.5;
  onlineSend({ t: 'emote', id });
  showEmote(id, true);
  $('emoteWheel').classList.add('hidden');
}
function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}
function extractRoomCode(raw: string): string {
  const text = (raw ?? '').trim();
  const fromLink = text.match(/[?&]room=([A-Za-z0-9]{6})/) ?? text.match(/room=([A-Za-z0-9]{6})/);
  if (fromLink) return fromLink[1].toUpperCase();
  const cleaned = text.toUpperCase().replace(/^ELEMENTAL-LEGENDS-/, '').replace(/[^A-Z0-9]/g, '');
  return cleaned.length === 6 ? cleaned : cleaned.slice(0, 6);
}
function inviteLink(): string {
  return `${location.origin}${location.pathname}?room=${online.code}`;
}
async function copyTextOnline(text: string, okMsg: string) {
  try { await navigator.clipboard.writeText(text); toast(okMsg, 2200); }
  catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(okMsg, 2200); } catch { toast(text, 4000); }
    ta.remove();
  }
}
async function requestWakeLockOnline() {
  try {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } };
    if (nav.wakeLock && !online.wakeLock) online.wakeLock = await nav.wakeLock.request('screen');
  } catch { /* harmless */ }
}
function releaseWakeLockOnline() {
  try { void online.wakeLock?.release(); } catch { /* */ }
  online.wakeLock = null;
}
function clearOnlineTimers() {
  if (online.joinTimeout) { clearTimeout(online.joinTimeout); online.joinTimeout = 0; }
  if (online.signalTimeout) { clearTimeout(online.signalTimeout); online.signalTimeout = 0; }
}
function refreshOnlineUI() {
  const connected = !!online.conn?.open;
  $('roomRow').classList.toggle('hidden', !(online.isHost && online.code));
  if (online.code) $('roomCode').textContent = online.code;
  const ready = $('onlineReady') as HTMLButtonElement;
  ready.classList.toggle('hidden', !connected || online.started);
  ready.classList.toggle('readyOn', online.myReady);
  ready.textContent = online.myReady
    ? (online.oppReady ? 'الطرفان جاهزان — كنبداو…' : 'جاهز ✓ — كنتسنى صديقك')
    : 'أنا جاهز';
  $('onlineLeave').classList.toggle('hidden', !online.peer);
  const rr = document.getElementById('repickRow');
  if (rr) rr.classList.toggle('hidden', !(mode === 'online' && connected && phase === 'matchEnd'));
  refreshConnQuality();
  ($('onlineCreate') as HTMLButtonElement).disabled = !!online.peer;
  ($('onlineJoin') as HTMLButtonElement).disabled = !!online.peer;
  const ping = $('pingHud');
  const showPing = mode === 'online' && connected && (phase === 'fight' || phase === 'intro' || phase === 'roundEnd');
  ping.classList.toggle('hidden', !showPing);
  if (showPing) { const q = connQuality(); ping.textContent = online.pingMs >= 0 ? `بينغ ${online.pingMs}ms • ${q.label} ${q.spark} • غرفة ${online.code}` : `غرفة ${online.code} • كنقيس البينغ…`; }
  $('emoteBtn').classList.toggle('hidden', !(mode === 'online' && connected && (phase === 'fight' || phase === 'intro' || phase === 'roundEnd')));
  if (mode !== 'online' || !connected) $('emoteWheel').classList.add('hidden');
}
function onlineLobbyUpdate() {
  if (mode !== 'online' || !online.conn?.open || online.started) return;
  onlineSend({ t: 'lobby', el: playerEl, v: 260, arena: online.isHost ? selectedMap : undefined, ready: online.myReady, cos: cosmetics[playerEl], load: loadouts[playerEl] });
  refreshOnlineUI();
}
function onlineToggleReady() {
  if (!online.conn?.open || online.started) return;
  if (!online.myReady && playerEl === 'spirit' && online.peerV < 250 && online.conn) {
    toast('صديقك على نسخة قديمة لا تعرف عنصر الروح — اطلب منه تحديث اللعبة أو اختر عنصراً آخر', 4200);
    return;
  }
  online.myReady = !online.myReady;
  audio.ensure(); audio.play('uiConfirm');
  onlineLobbyUpdate();
  maybeStartOnline();
}
function maybeStartOnline() {
  if (!online.isHost || online.started || !online.myReady || !online.oppReady || !online.oppEl) return;
  const arena: MapId = selectedMap === 'random'
    ? ALL_MAPS[Math.floor(Math.random() * ALL_MAPS.length)]
    : selectedMap;
  selectedMap = arena;
  onlineSend({ t: 'start', hostEl: playerEl, guestEl: online.oppEl, arena, hostCos: cosmetics[playerEl], guestCos: online.oppCosmetic, hostLoad: loadouts[playerEl], guestLoad: online.oppLoadout });
  beginOnlineMatch();
}
function beginOnlineMatch() {
  recordRecentOpp(online.code, online.oppEl, '');
  void enterMatchFullscreen();
  online.started = true;
  online.endShown = false;
  online.myRematch = false; online.oppRematch = false;
  online.snap = null; online.lastPhase = ''; online.lastHpP = -1; online.lastHpE = -1;
  refreshOnlineUI();
  void startMatch();
}
async function onlineCreateRoom(reuseCode?: string) {
  if (online.peer && !reuseCode) { toast(`عندك غرفة مفتوحة — الكود ${online.code}`, 2400); return; }
  mode = 'online';
  document.querySelectorAll('#modeGroup button').forEach(b => b.classList.toggle('on', (b as HTMLElement).dataset.v === 'online'));
  refreshMatchup();
  setOnlineStage('signalling', 'كنتصل بخادم الإشارة…');
  const Peer = await loadPeer().catch(() => null);
  if (!Peer) { setOnlineStage('error', 'ما قدرناش نحمّلو مكتبة الاتصال — تأكد من الإنترنت وعاود.'); return; }
  online.isHost = true;
  online.hostWaiting = true;
  online.code = reuseCode ?? makeRoomCode();
  online.candTypes = {};
  const peer = new Peer(PEER_PREFIX + online.code, peerOpts());
  online.peer = peer;
  void requestWakeLockOnline();
  let reconnects = 0;
  peer.on('open', () => {
    online.codeRetries = 0; reconnects = 0;
    setOnlineStage('waiting', `الغرفة جاهزة! شارك الكود ${online.code} ولا رابط الدعوة مع صديقك — وخلي هاد الصفحة مفتوحة قدامك حتى يدخل. اختر عنصرك والساحة، وملي يدخل اضغطو بجوج «أنا جاهز».`);
    onlineDiag(`room ${online.code} · signalling ok · waiting for guest`);
    refreshOnlineUI();
  });
  peer.on('connection', (arg) => {
    const conn = arg as PeerConnLike;
    if (online.conn) {
      conn.on('open', () => { try { conn.send({ t: 'full' }); } catch { /* */ } setTimeout(() => conn.close(), 250); });
      return;
    }
    online.conn = conn;
    setOnlineStage('connecting', 'صديقك وصل! كنفتحو الاتصال بيناتكم (مباشر ولا عبر وسيط TURN)…');
    wireOnlineConn(conn);
    conn.on('open', () => {
      online.hostWaiting = false;
      setOnlineStage('connected', 'الاتصال تفتح ✓ — اختر عنصرك والساحة واضغط «أنا جاهز». كنتسنى صديقك يجهز حتى هو.');
      onlineSend({ t: 'hello', el: playerEl, v: 260, arena: selectedMap, ready: online.myReady, cos: cosmetics[playerEl], load: loadouts[playerEl] });
      refreshOnlineUI(); refreshMatchup();
    });
  });
  peer.on('error', (arg) => onOnlinePeerError(arg as { type?: string }));
  peer.on('disconnected', () => {
    if (online.peer !== peer || online.started) return;
    reconnects++;
    setOnlineStage('signalling', 'تقطع الاتصال بخادم الإشارة — كنعاودو الاتصال بنفس الكود…');
    onlineDiag(`signalling disconnected · reconnect ${reconnects}`);
    setTimeout(() => { try { peer.reconnect?.(); } catch { /* recreated on visibility return */ } }, Math.min(8000, 1000 * reconnects));
  });
  refreshOnlineUI();
}
async function onlineJoinRoom(codeRaw: string, attempt = 0) {
  const code = extractRoomCode(codeRaw);
  if (code.length !== 6) { setOnlineStage('error', 'الكود خاصو يكون 6 ديال الحروف/الأرقام — ولا لصق رابط الدعوة كامل.'); return; }
  if (online.peer && online.isHost && online.code === code && !online.started) {
    setOnlineStage('error', 'هادا الكود ديال الغرفة ديالك نتا! صيفطو لصديقك يدخل بيه من جهاز آخر، ولا غادر الغرفة ودخّل كود آخر.');
    return;
  }
  if (online.peer) cleanupOnline(false);
  mode = 'online';
  document.querySelectorAll('#modeGroup button').forEach(b => b.classList.toggle('on', (b as HTMLElement).dataset.v === 'online'));
  refreshMatchup();
  online.isHost = false;
  online.hostWaiting = false;
  online.code = code;
  online.candTypes = {};
  setOnlineStage('signalling', attempt === 0
    ? `كنتصل بخادم الإشارة باش ندخلو للغرفة ${code}…`
    : 'المحاولة الأولى تعطلات — كنعاودو باتصال جديد…');
  onlineDiag(`join ${code} · attempt ${attempt + 1}/2 · signalling…`);
  const Peer = await loadPeer().catch(() => null);
  if (!Peer) { setOnlineStage('error', 'ما قدرناش نحمّلو مكتبة الاتصال — تأكد من الإنترنت وعاود.'); return; }
  const peer = new Peer(undefined, peerOpts());
  online.peer = peer;
  void requestWakeLockOnline();
  let opened = false;
  online.signalTimeout = setTimeout(() => {
    if (online.peer !== peer || opened || online.started) return;
    if (attempt === 0) { cleanupOnline(false); void onlineJoinRoom(code, 1); return; }
    setOnlineStage('error', 'ما وصلناش لخادم الإشارة — الإنترنت ضعيفة ولا محجوبة. جرّب Wi-Fi ولا الباقة الأخرى وعاود.');
    onlineDiag('signalling timeout after 2 attempts');
    cleanupOnline(false);
  }, 12000);
  peer.on('open', () => {
    opened = true;
    if (online.signalTimeout) { clearTimeout(online.signalTimeout); online.signalTimeout = 0; }
    setOnlineStage('searching', 'متصل بخادم الإشارة ✓ — كنقلبو على الغرفة…');
    onlineDiag(`signalling ok · contacting room ${code}…`);
    const conn = peer.connect(PEER_PREFIX + code, { reliable: true });
    online.conn = conn;
    wireOnlineConn(conn);
    conn.on('open', () => {
      clearOnlineTimers();
      setOnlineStage('connected', 'الاتصال تفتح ✓ — اختر عنصرك واضغط «أنا جاهز». الساحة يختارها المضيف.');
      onlineSend({ t: 'hello', el: playerEl, v: 250, ready: online.myReady, cos: cosmetics[playerEl] });
      refreshOnlineUI(); refreshMatchup();
    });
    if (online.joinTimeout) clearTimeout(online.joinTimeout);
    online.joinTimeout = setTimeout(() => {
      if (online.started || online.peer !== peer || conn.open) return;
      if (attempt === 0) {
        setOnlineStage('retry', 'الغرفة لقيناها ولكن الاتصال تعطل — كنعاودو مرة أخرى بمسار آخر (TURN)…');
        cleanupOnline(false);
        void onlineJoinRoom(code, 1);
        return;
      }
      setOnlineStage('error', 'لقينا الغرفة ولكن الشبكة حبسات الاتصال بيناتكم. تأكد أن صديقك خلا الصفحة مفتوحة قدامو، وجرّب Wi-Fi ولا الباقة الأخرى (نتا ولا هو)، وعاود. صوّر سطر التشخيص تحت إلا بقى المشكل.');
      onlineDiag(`ICE never opened after 2 attempts · ${online.diag}`);
      cleanupOnline(false);
    }, attempt === 0 ? 15000 : 20000);
  });
  peer.on('error', (arg) => onOnlinePeerError(arg as { type?: string }));
  peer.on('disconnected', () => { try { peer.reconnect?.(); } catch { /* join timers cover it */ } });
  refreshOnlineUI();
}
function onOnlinePeerError(err: { type?: string }) {
  const type = err?.type ?? '';
  if (type === 'unavailable-id' && online.isHost && online.codeRetries < 5 && !online.started) {
    online.codeRetries++;
    const old = online.peer;
    online.peer = null;
    try { old?.destroy(); } catch { /* */ }
    void onlineCreateRoom();
    return;
  }
  if (type === 'peer-unavailable') {
    setOnlineStage('error', 'ما لقيناش هاد الغرفة — الكود غلط، ولا صديقك سكّر الغرفة ولا خرج من الصفحة. خليه يعاود ينشئ غرفة ويبقى فاتح الصفحة قدامو.');
    onlineDiag('room not found (peer-unavailable)');
    cleanupOnline(false);
    return;
  }
  if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
    setOnlineStage('error', 'مشكل في الاتصال بخادم الإشارة — تأكد من الإنترنت، جرّب Wi-Fi ولا الباقة الأخرى، وعاود.');
    onlineDiag(`signalling error: ${type}`);
    if (!online.started) cleanupOnline(false);
    return;
  }
  if (type) onlineStatus(`خطأ في الاتصال (${type}) — عاود المحاولة.`);
}
function wireOnlineConn(conn: PeerConnLike) {
  conn.on('data', (arg) => onOnlineMsg(arg as Record<string, unknown>));
  conn.on('close', () => onOnlineGone());
  conn.on('error', () => onOnlineGone());
  attachIceDiag(conn);
}
function attachIceDiag(conn: PeerConnLike) {
  let tries = 0;
  const timer = setInterval(() => {
    const pc = conn.peerConnection;
    if (!pc) { if (++tries > 40) clearInterval(timer); return; }
    clearInterval(timer);
    const report = () => {
      const cands = Object.entries(online.candTypes).map(([k, v]) => `${k}:${v}`).join(' ') || 'none yet';
      const relay = (online.candTypes.relay ?? 0) > 0;
      onlineDiag(`ICE ${pc.iceConnectionState} · conn ${pc.connectionState} · candidates ${cands}${conn.open ? (relay ? ' · relay TURN' : ' · direct') : ''}`);
      if ((pc.iceConnectionState === 'checking' || pc.iceConnectionState === 'connected') && !online.started && !conn.open) {
        setOnlineStage('connecting', online.isHost
          ? 'صديقك وصل! كنفتحو الاتصال بيناتكم (مباشر ولا عبر وسيط TURN)…'
          : 'لقينا الغرفة ✓ — كنفتحو الاتصال (مباشر ولا عبر وسيط TURN)…');
      }
    };
    pc.addEventListener('iceconnectionstatechange', report);
    pc.addEventListener('connectionstatechange', report);
    pc.addEventListener('icecandidate', (ev) => {
      const cand = (ev as RTCPeerConnectionIceEvent).candidate;
      if (cand?.candidate) {
        const m = cand.candidate.match(/ typ (\w+)/);
        const typ = m ? m[1] : 'other';
        online.candTypes[typ] = (online.candTypes[typ] ?? 0) + 1;
        report();
      }
    });
    pc.addEventListener('icecandidateerror', () => report());
    report();
  }, 250);
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (mode === 'online' && online.isHost && online.hostWaiting && !online.started) {
    void requestWakeLockOnline();
    const peer = online.peer;
    if (!peer || peer.destroyed) {
      const code = online.code;
      online.peer = null;
      setOnlineStage('signalling', 'رجعتي للصفحة — كنعاودو نفتحو الغرفة بنفس الكود…');
      void onlineCreateRoom(code);
    } else if (peer.disconnected) {
      try { peer.reconnect?.(); } catch { /* */ }
    }
  }
});
function cleanupOnline(toSelect: boolean) {
  clearOnlineTimers();
  online.hostWaiting = false;
  releaseWakeLockOnline();
  try { online.conn?.close(); } catch { /* */ }
  try { online.peer?.destroy(); } catch { /* */ }
  online.conn = null;
  online.peer = null;
  online.started = false;
  online.myReady = false; online.oppReady = false;
  online.myRematch = false; online.oppRematch = false;
  online.oppEl = null;
  online.pingMs = -1;
  online.pingHist = [];
  online.snap = null;
  online.remoteMove.set(0, 0, 0);
  online.guestProj.forEach(m => releaseProjectileMesh(m));
  online.guestProj = [];
  $('pingHud').classList.add('hidden');
  refreshOnlineUI();
  if (toSelect) backToSelect();
}
function onlineLeave(toSelect: boolean) {
  onlineSend({ t: 'leave' });
  cleanupOnline(toSelect);
  setOnlineStage('idle', 'غادرتي الغرفة. أنشئ غرفة جديدة ولا ادخل بكود آخر.');
  onlineDiag('');
  refreshMatchup();
}
function onOnlineGone() {
  if (!online.peer && !online.conn) return;
  const wasPlaying = online.started && phase !== 'matchEnd' && phase !== 'select';
  const wasLobby = !!online.conn;
  cleanupOnline(false);
  if (wasPlaying) {
    toast('انقطع الاتصال بصديقك — رجعنا للاختيار', 3600);
    announce('انقطع الاتصال!', 1600, '#ff8a80', true);
    setTimeout(() => { if (mode === 'online') backToSelect(); }, 900);
  } else if (wasLobby) {
    setOnlineStage('idle', 'انقطع الاتصال. أنشئ غرفة جديدة ولا ادخل بكود آخر.');
  }
  refreshMatchup();
}
function onlineRequestRematch() {
  if (!online.conn?.open) { onlineLeave(true); return; }
  online.myRematch = true;
  onlineSend({ t: 'rematch' });
  ($('rematchBtn') as HTMLButtonElement).textContent = online.oppRematch ? 'كنبداو الإعادة…' : 'طلبتي الإعادة — كنتسنى صديقك يوافق';
  maybeRematchOnline();
}
function maybeRematchOnline() {
  if (!online.isHost || !online.myRematch || !online.oppRematch || !online.oppEl) return;
  const arena: MapId = selectedMap === 'random' ? currentMap : selectedMap;
  selectedMap = arena;
  onlineSend({ t: 'start', hostEl: playerEl, guestEl: online.oppEl, arena, hostCos: cosmetics[playerEl], guestCos: online.oppCosmetic, hostLoad: loadouts[playerEl], guestLoad: online.oppLoadout });
  $('endOverlay').classList.add('hidden');
  beginOnlineMatch();
}
function onOnlineMsg(msg: Record<string, unknown>) {
  if (!msg || typeof msg.t !== 'string') return;
  if (msg.t === 'full') {
    setOnlineStage('error', 'هاد الغرفة عامرة — فيها جوج لاعبين أصلاً. اطلب من صديقك ينشئ غرفة جديدة.');
    cleanupOnline(false);
    return;
  }
  if (msg.t === 'leave') { onOnlineGone(); return; }
  if (msg.t === 'ping') { onlineSend({ t: 'pong', at: msg.at }); return; }
  if (msg.t === 'pong') {
    if (typeof msg.at === 'number') {
      online.pingMs = Math.max(1, Math.round(performance.now() - msg.at));
      online.pingHist.push(online.pingMs);
      if (online.pingHist.length > 24) online.pingHist.shift();
    }
    refreshOnlineUI(); refreshConnQuality();
    return;
  }
  if (msg.t === 'hello' || msg.t === 'lobby') {
    if (typeof msg.el === 'string' && ELEMENTS[msg.el as ElementId]) online.oppEl = msg.el as ElementId;
    online.peerV = typeof msg.v === 'number' ? msg.v : 0;
    online.oppReady = !!msg.ready;
    if (msg.cos) online.oppCosmetic = validCosmetic(msg.cos);
    if (online.oppEl) online.oppLoadout = validLoadout(online.oppEl, msg.load);
    if (!online.isHost && typeof msg.arena === 'string' && msg.arena !== 'random') {
      selectedMap = msg.arena as MapId;
      setMap(selectedMap);
      document.querySelectorAll('#arenaGroup button').forEach(b => b.classList.toggle('on', (b as HTMLElement).dataset.v === selectedMap));
    }
    if (msg.t === 'hello') onlineSend({ t: 'lobby', el: playerEl, v: 250, arena: online.isHost ? selectedMap : undefined, ready: online.myReady, cos: cosmetics[playerEl] });
    if (online.oppEl) {
      setOnlineStage('connected', online.oppReady
        ? `صديقك جاهز بـ${ELEMENTS[online.oppEl].title}! ${online.myReady ? 'كنبداو…' : 'اضغط «أنا جاهز» باش تبدا المباراة.'}`
        : `صديقك اختار ${ELEMENTS[online.oppEl].title}. اختر عنصرك واضغط «أنا جاهز».`);
    }
    refreshOnlineUI(); refreshMatchup();
    maybeStartOnline();
    return;
  }
  if (msg.t === 'start' && !online.isHost) {
    if (msg.hostCos) online.oppCosmetic = validCosmetic(msg.hostCos);
    online.oppLoadout = validLoadout(msg.hostEl as ElementId, msg.hostLoad);
    online.oppEl = msg.hostEl as ElementId;
    playerEl = msg.guestEl as ElementId;
    selectedMap = msg.arena as MapId;
    setMap(selectedMap);
    $('endOverlay').classList.add('hidden');
    beginOnlineMatch();
    return;
  }
  if (msg.t === 'rematch') {
    online.oppRematch = true;
    if (phase === 'matchEnd') {
      toast('صديقك بغى الإعادة!', 2600);
      if (!online.myRematch) ($('rematchBtn') as HTMLButtonElement).textContent = 'وافق على الإعادة';
    }
    maybeRematchOnline();
    return;
  }
  if (msg.t === 'emote') {
    const now = performance.now() / 1000;
    if (now >= online.emoteRecvCd) { online.emoteRecvCd = now + 2.5; showEmote(String(msg.id || ''), false); }
    return;
  }
  if (msg.t === 'repick') {
    if (msg.cos) online.oppCosmetic = validCosmetic(msg.cos);
    if (typeof msg.el === 'string' && ELEMENTS[msg.el as ElementId]) {
      online.oppEl = msg.el as ElementId;
      toast(`صديقك بدّل عنصره إلى ${ELEMENTS[online.oppEl].title} للإعادة`, 3200);
    }
    if (online.isHost && typeof msg.arena === 'string' && ALL_MAPS.includes(msg.arena as MapId)) {
      selectedMap = msg.arena as MapId; setMap(selectedMap);
      toast(`صديقك طلب ساحة ${MAP_INFO[selectedMap].ar} للإعادة — قبلناها`, 3200);
    }
    refreshMatchup();
    return;
  }
  /* Host receives guest inputs */
  if (online.isHost) {
    if (msg.t === 'input') {
      online.inputCount++;
      const mv = msg.move as number[];
      if (Array.isArray(mv)) online.remoteMove.set(clamp(mv[0] || 0, -1, 1), 0, clamp(mv[1] || 0, -1, 1));
      const blk = !!msg.block;
      if (blk !== online.remoteBlock) { online.remoteBlock = blk; setBlockP2(blk); }
      return;
    }
    if (msg.t === 'action') { queueActionP2(msg.action as ActionName); return; }
    if (msg.t === 'block') {
      const blk = !!msg.on;
      if (blk !== online.remoteBlock) { online.remoteBlock = blk; setBlockP2(blk); }
      return;
    }
  }
  /* Guest receives authoritative snapshots */
  if (!online.isHost && msg.t === 'snap') {
    online.snap = msg;
    online.snapAt = performance.now() / 1000;
    online.snapCount++;
  }
}
function onlineSendAction(action: ActionName) {
  onlineSend({ t: 'action', action });
}
function packFighter(f: Fighter): unknown[] {
  const p = f.pos();
  const flags = (f.blocking ? 1 : 0) | (f.dead ? 2 : 0) | (f.frozenTime > 0 ? 4 : 0)
    | (f.wetTime > 0 ? 8 : 0) | (f.burnTime > 0 ? 16 : 0) | (f.avatarState > 0 ? 32 : 0)
    | (f.armorTime > 0 ? 64 : 0) | (f.stun > 0 ? 128 : 0) | (f.grounded ? 256 : 0);
  return [
    Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100, Math.round(p.z * 100) / 100,
    Math.round(f.facing * 100) / 100, Math.round(f.hp), Math.round(f.energy), Math.round(f.stamina),
    f.current || 'stance', flags, f.comboCount, Math.round(f.comboDamage),
    Math.round(f.vel.x * 10) / 10, Math.round(f.vel.z * 10) / 10,
  ];
}
function sendSnapshot() {
  if (!player || !enemy) return;
  onlineSend({
    t: 'snap',
    ph: phase, round, timer: Math.round(timer * 10) / 10,
    wh: winsP, wg: winsE,
    host: packFighter(player),
    guest: packFighter(enemy),
    proj: projectiles.slice(0, 24).map(pr => [
      Math.round(pr.mesh.position.x * 100) / 100,
      Math.round(pr.mesh.position.y * 100) / 100,
      Math.round(pr.mesh.position.z * 100) / 100,
      pr.el, pr.kind, pr.mesh.scale.x > 1.4 ? 1 : 0,
    ]),
  });
}
function onlineTick(dt: number) {
  if (mode !== 'online' || !online.conn?.open) return;
  online.pingT -= dt;
  if (online.pingT <= 0) { online.pingT = 1; onlineSend({ t: 'ping', at: performance.now() }); }
  if (online.isHost && online.started && player && enemy && phase !== 'select') {
    online.snapT -= dt;
    if (online.snapT <= 0) { online.snapT = 0.05; sendSnapshot(); }
  }
  if (!online.isHost && online.started && (phase === 'fight' || phase === 'intro')) {
    online.inputT -= dt;
    if (online.inputT <= 0) {
      online.inputT = 0.05;
      const dir = currentMoveDir();
      onlineSend({ t: 'input', move: [Math.round(dir.x * 100) / 100, Math.round(dir.z * 100) / 100], block: blockHeld });
    }
  }
  if (online.started) refreshOnlineUI();
}
const LOOP_ANIMS = new Set(['stance', 'walk', 'run', 'strafeL', 'strafeR', 'block']);
function applySnapFighter(f: Fighter, data: unknown[], dt: number, predictDir: THREE.Vector3 | null) {
  const tx = data[0] as number, ty = data[1] as number, tz = data[2] as number;
  const p = f.pos();
  if (predictDir && phase === 'fight' && !f.dead) {
    p.x += predictDir.x * f.def.speed * 0.82 * dt;
    p.z += predictDir.z * f.def.speed * 0.82 * dt;
  }
  const dist = Math.hypot(tx - p.x, tz - p.z);
  const k = dist > 3.5 ? 1 : 1 - Math.exp(-(predictDir ? 7.5 : 13) * dt);
  p.x += (tx - p.x) * k;
  p.z += (tz - p.z) * k;
  p.y += (ty - p.y) * Math.min(1, 1 - Math.exp(-16 * dt));
  let dyaw = (data[3] as number) - f.facing;
  while (dyaw > Math.PI) dyaw -= Math.PI * 2;
  while (dyaw < -Math.PI) dyaw += Math.PI * 2;
  f.facing += dyaw * Math.min(1, 1 - Math.exp(-14 * dt));
  f.group.rotation.y = f.facing;
  f.hp = data[4] as number;
  f.energy = data[5] as number;
  f.stamina = data[6] as number;
  const anim = data[7] as string;
  if (anim && anim !== f.current) f.play(anim, LOOP_ANIMS.has(anim), 1.12);
  const flags = data[8] as number;
  f.blocking = !!(flags & 1);
  f.dead = !!(flags & 2);
  f.frozenTime = flags & 4 ? Math.max(f.frozenTime, 0.2) : 0;
  f.wetTime = flags & 8 ? Math.max(f.wetTime, 0.2) : 0;
  f.burnTime = flags & 16 ? Math.max(f.burnTime, 0.2) : 0;
  f.avatarState = flags & 32 ? Math.max(f.avatarState, 0.2) : 0;
  f.armorTime = flags & 64 ? Math.max(f.armorTime, 0.2) : 0;
  f.stun = flags & 128 ? Math.max(f.stun, 0.15) : 0;
  f.grounded = !!(flags & 256);
  f.comboCount = data[9] as number;
  f.comboDamage = data[10] as number;
  f.vel.set(data[11] as number, 0, data[12] as number);
}
function onlineGuestFrame(t: number, dt: number) {
  if (!player || !enemy) return;
  const snap = online.snap;
  if (snap) {
    const prevPhase = online.lastPhase;
    const newPhase = snap.ph as string;
    round = snap.round as number;
    timer = snap.timer as number;
    winsP = snap.wg as number;
    winsE = snap.wh as number;
    if (newPhase !== phase && newPhase !== 'vs' && newPhase !== 'select') {
      phase = newPhase as Phase;
      if (newPhase === 'intro' && prevPhase !== 'intro') {
        announce(`الجولة ${round}`, 1100, '#fff', true);
        audio.play('roundStart'); announcer('المذيع: جولة جديدة!', 'annRound');
        setTimeout(() => { if (phase === 'intro') { announce('قاتل!', 750, '#ffd54f', true); announcer('المذيع: قاتل!', 'annFight'); } }, 1150);
      }
      if (newPhase === 'roundEnd' && prevPhase === 'fight') {
        const iWonRound = player.hp > enemy.hp;
        announce(iWonRound ? 'الضربة القاضية!' : 'سقطت!', 1900, iWonRound ? '#ffd54f' : '#ff8a80', true);
        audio.play('koBoom'); announcer('المذيع: الضربة القاضية!', 'annKO');
        shake = Math.max(shake, 0.7);
      }
      if (newPhase === 'matchEnd' && !online.endShown) {
        online.endShown = true;
        const won = winsP >= 2;
        audio.sting(won);
        if (won) { progress.wins++; progress.save(); unlockAchievement('firstWin'); }
        const xpMsg = recordMatchEnd(won);
        if (xpMsg) setTimeout(() => toast(xpMsg, 3800), 800);
        $('endTitle').textContent = won ? 'النصر! فزت على صديقك' : 'فاز صديقك… الانتقام في الإعادة؟';
        $('endTitle').style.color = won ? '#ffd54f' : '#ff8a80';
        $('endSub').textContent = `${ELEMENTS[playerEl].title} ${winsP} — ${winsE} ${ELEMENTS[enemyEl].title} • ${MAP_INFO[currentMap].ar} • أونلاين`;
        fillEndStats();
        online.myRematch = false; online.oppRematch = false;
        ($('rematchBtn') as HTMLButtonElement).textContent = 'إعادة — بموافقة الطرفين';
        $('endOverlay').classList.remove('hidden');
        refreshSelectMeta();
      }
    }
    online.lastPhase = newPhase;
    applySnapFighter(player, snap.guest as unknown[], dt, currentMoveDir());
    applySnapFighter(enemy, snap.host as unknown[], dt, null);
    /* hit feedback from authoritative HP drops */
    if (online.lastHpP >= 0 && player.hp < online.lastHpP - 0.5) {
      damageNumber(player.chestPos(), online.lastHpP - player.hp, '#ff8a80');
      audio.play('hitFlesh', { pan: -0.2 });
      vibrate(35);
      shake = Math.max(shake, 0.3);
    }
    if (online.lastHpE >= 0 && enemy.hp < online.lastHpE - 0.5) {
      damageNumber(enemy.chestPos(), online.lastHpE - enemy.hp, '#ffe082');
      audio.play('hitFlesh', { pan: 0.2 });
    }
    online.lastHpP = player.hp;
    online.lastHpE = enemy.hp;
    /* combo counter for own combo */
    if (player.comboCount >= 2) {
      $('comboN').textContent = String(player.comboCount);
      $('comboDmg').textContent = `${Math.round(player.comboDamage)} ضرر`;
      $('combo').classList.add('show');
    } else $('combo').classList.remove('show');
    /* visual-only projectiles synced by index */
    const proj = (snap.proj as unknown[][]) || [];
    while (online.guestProj.length > proj.length) {
      const m = online.guestProj.pop()!;
      releaseProjectileMesh(m);
    }
    proj.forEach((pr, i) => {
      let mesh = online.guestProj[i];
      const key = `${pr[4]}|${pr[3]}|${pr[5] ? 1 : 0}`;
      if (!mesh || mesh.userData.poolKey !== key) {
        if (mesh) releaseProjectileMesh(mesh);
        mesh = acquireProjectileMesh(pr[3] as ElementId, !!pr[5], pr[4] as string);
        scene.add(mesh);
        online.guestProj[i] = mesh;
        audio.throwEl(pr[3] as ElementId, !!pr[5], 0);
      }
      mesh.position.x += ((pr[0] as number) - mesh.position.x) * 0.65;
      mesh.position.y += ((pr[1] as number) - mesh.position.y) * 0.65;
      mesh.position.z += ((pr[2] as number) - mesh.position.z) * 0.65;
      mesh.rotation.y += dt * 7;
    });
    updateHUD();
  }
  player.updateVisual(t, dt);
  enemy.updateVisual(t, dt);
}
/* Lobby wiring + invite link */
$('onlineCreate').addEventListener('click', () => { audio.ensure(); audio.play('uiConfirm'); void onlineCreateRoom(); });
$('onlineJoin').addEventListener('click', () => {
  audio.ensure(); audio.play('uiConfirm');
  void onlineJoinRoom(($('joinCode') as HTMLInputElement).value);
});
$('joinCode').addEventListener('keydown', (e) => {
  if ((e as KeyboardEvent).key === 'Enter') void onlineJoinRoom(($('joinCode') as HTMLInputElement).value);
});
$('copyCode').addEventListener('click', () => void copyTextOnline(online.code, 'تنسخ الكود — صيفطو لصديقك'));
$('copyLink').addEventListener('click', () => void copyTextOnline(inviteLink(), 'تنسخ رابط الدعوة — صيفطو لصديقك'));
$('shareRoom').addEventListener('click', () => {
  const url = inviteLink();
  const text = `تعال قاتلني في أسطورة العناصر! كود الغرفة: ${online.code}`;
  if (navigator.share) void navigator.share({ title: 'أسطورة العناصر — أونلاين', text, url }).catch(() => undefined);
  else void copyTextOnline(`${text}\n${url}`, 'تنسخات الدعوة — صيفطها لصديقك');
});
$('onlineReady').addEventListener('click', () => { void enterMatchFullscreen(); onlineToggleReady(); });
{ const wheel = $('emoteWheel');
  wheel.innerHTML = EMOTES.map(e => `<button data-emote="${e.id}" aria-label="${e.label}" title="${e.label}">${e.svg}</button>`).join('');
  wheel.querySelectorAll('[data-emote]').forEach(b => b.addEventListener('click', () => sendEmote((b as HTMLElement).dataset.emote!)));
  $('emoteBtn').addEventListener('click', () => { audio.ensure(); wheel.classList.toggle('hidden'); });
}
$('repickElBtn').addEventListener('click', () => {
  const els: ElementId[] = ['water', 'earth', 'fire', 'air'];
  playerEl = els[(els.indexOf(playerEl) + 1) % 4];
  buildCards(); refreshMatchup();
  onlineSend({ t: 'repick', el: playerEl, cos: cosmetics[playerEl] });
  toast(`عنصرك للإعادة: ${ELEMENTS[playerEl].title}`, 2800);
  audio.play('uiSelect');
});
$('repickArenaBtn').addEventListener('click', () => {
  const next = ALL_MAPS[(ALL_MAPS.indexOf(selectedMap === 'random' ? currentMap : selectedMap) + 1) % ALL_MAPS.length];
  selectedMap = next; setMap(next); refreshMatchup();
  document.querySelectorAll('#arenaGroup button').forEach(b => b.classList.toggle('on', (b as HTMLElement).dataset.v === next));
  onlineSend({ t: 'repick', arena: next });
  toast(online.isHost ? `ساحة الإعادة: ${MAP_INFO[next].ar}` : `طلبتي ساحة ${MAP_INFO[next].ar} من المضيف`, 3000);
  audio.play('uiSelect');
});
$('onlineLeave').addEventListener('click', () => onlineLeave(false));
{
  const roomParam = new URLSearchParams(location.search).get('room');
  if (roomParam) {
    const code = extractRoomCode(roomParam);
    if (code.length === 6) {
      mode = 'online';
      ($('joinCode') as HTMLInputElement).value = code;
      setTimeout(() => {
        if (heroMode) enterSelect();
        document.querySelectorAll('#modeGroup button').forEach(b => b.classList.toggle('on', (b as HTMLElement).dataset.v === 'online'));
        refreshMatchup();
        setOnlineStage('idle', `وصلك رابط دعوة للغرفة ${code} — اختر عنصرك ثم اضغط «ادخل».`);
        $('onlinePanel').scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 600);
    }
  }
}

/* ================= Gamepad ================= */
interface PadState { buttons: boolean[]; axes: number[] }
let padIndex: number | null = null;
let pad2Index: number | null = null;
let padPrev: PadState = { buttons: [], axes: [] };
let pad2Prev: PadState = { buttons: [], axes: [] };
let padMove = { x: 0, y: 0 };
let padMenuCooldown = 0;
function padKind(id: string): 'ps' | 'xbox' | 'generic' {
  const s = id.toLowerCase();
  if (/054c|sony|playstation|dualshock|dualsense|shanwan|ps3|ps4|ps5/.test(s)) return 'ps';
  if (/045e|xbox|microsoft/.test(s)) return 'xbox';
  return 'generic';
}
function padButtonNames(id: string): string[] {
  const k = padKind(id);
  if (k === 'ps') return ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', '↑', '↓', '←', '→'];
  if (k === 'xbox') return ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', '↑', '↓', '←', '→'];
  return ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15'];
}
/* Pure mapping: which actions fire on button edges (unit-testable with a mock) */
function padEdgeActions(prev: boolean[], cur: boolean[]): string[] {
  const map: Record<number, string> = {
    0: 'jump', 1: 'block', 2: 'light', 3: 'heavy', 4: 'dash', 5: 'special',
    6: 'blockAlt', 7: 'ult', 8: 'mute', 9: 'pause', 10: 'lockToggle', 11: 'camReset',
    12: 'menuUp', 13: 'menuDown', 14: 'menuLeft', 15: 'menuRight',
  };
  const out: string[] = [];
  cur.forEach((down, i) => { if (down && !prev[i] && map[i]) out.push(map[i]); });
  return out;
}
function padRumble(ms: number) {
  if (!settings.padVibrate || padIndex === null) return;
  try {
    const pad = navigator.getGamepads?.()[padIndex] as (Gamepad & { vibrationActuator?: { playEffect: (t: string, o: object) => Promise<unknown> } }) | null;
    void pad?.vibrationActuator?.playEffect('dual-rumble', {
      duration: Math.min(ms * 2.2, 260), strongMagnitude: 0.75, weakMagnitude: 0.45,
    }).catch(() => undefined);
  } catch { /* guarded */ }
}
function deadzone(v: number): number {
  const dz = settings.padDeadzone;
  if (Math.abs(v) < dz) return 0;
  return Math.sign(v) * (Math.abs(v) - dz) / (1 - dz);
}
addEventListener('gamepadconnected', e => {
  if (padIndex === null || padIndex === e.gamepad.index) {
    padIndex = e.gamepad.index;
    toast(`يد تحكم اللاعب 1: ${e.gamepad.id.slice(0, 38)}`);
  } else {
    pad2Index = e.gamepad.index;
    toast(`يد تحكم اللاعب 2 جاهزة — نمط «لاعبان» ينتظركم!`);
  }
  updatePadSettingsUI(e.gamepad);
});
addEventListener('gamepaddisconnected', e => {
  if (padIndex === e.gamepad.index) padIndex = null;
  if (pad2Index === e.gamepad.index) { pad2Index = null; pad2Move = { x: 0, y: 0 }; }
  padMove = { x: 0, y: 0 };
  toast('انقطعت يد التحكم');
  updatePadSettingsUI(null);
});
function updatePadSettingsUI(pad: Gamepad | null) {
  const nameEl = document.getElementById('padName');
  if (nameEl) nameEl.textContent = pad
    ? `${pad.id.slice(0, 34)}${pad.mapping !== 'standard' ? ' (تخطيط غير قياسي)' : ''}`
    : 'غير موصولة';
  const test = document.getElementById('padTest');
  if (test && !test.children.length) {
    for (let i = 0; i < 16; i++) { const d = document.createElement('i'); d.textContent = String(i); test.appendChild(d); }
  }
  if (test && pad) {
    const names = padButtonNames(pad.id);
    [...test.children].forEach((c, i) => { (c as HTMLElement).textContent = names[i] || String(i); });
  }
}
/* Menu navigation focus */
let padFocusIdx = -1;
function padFocusables(): HTMLElement[] {
  const sels = '#hero:not(.hidden) #heroPlay, #select:not(.hidden) .card, #select:not(.hidden) .pillgroup button:not(:disabled), #select:not(.hidden) #startBtn, .overlay:not(.hidden) button:not(:disabled)';
  return [...document.querySelectorAll<HTMLElement>(sels)].filter(el => el.offsetParent !== null);
}
function padMenuNav(dir: number) {
  const items = padFocusables();
  if (!items.length) return;
  padFocusIdx = ((padFocusIdx + dir) % items.length + items.length) % items.length;
  items.forEach((el, i) => el.classList.toggle('padFocus', i === padFocusIdx));
  items[padFocusIdx].scrollIntoView({ block: 'nearest' });
}
function padMenuActivate() {
  if (phase === 'vs') { skipVS(); return; }
  const items = padFocusables();
  if (padFocusIdx >= 0 && items[padFocusIdx]) items[padFocusIdx].click();
  else if (heroMode) enterSelect();
  else if (phase === 'select') void startMatch();
}
function pollGamepad(dt: number) {
  padMenuCooldown = Math.max(0, padMenuCooldown - dt);
  let pad: Gamepad | null = null;
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    if (padIndex !== null && pads[padIndex]) pad = pads[padIndex];
    else { for (const q of pads) if (q && q.connected) { pad = q; padIndex = q.index; break; } }
  } catch { pad = null; }
  if (!pad) { padMove = { x: 0, y: 0 }; return; }
  const cur: PadState = {
    buttons: pad.buttons.map(b => b.pressed || b.value > 0.45),
    axes: [...pad.axes],
  };
  // settings live test
  const test = document.getElementById('padTest');
  if (test && !$('settingsOverlay').classList.contains('hidden')) {
    if (!test.children.length) updatePadSettingsUI(pad);
    [...test.children].forEach((c, i) => c.classList.toggle('on', !!cur.buttons[i]));
    $('padSticks').textContent = `L: ${deadzone(cur.axes[0] || 0).toFixed(2)}, ${deadzone(cur.axes[1] || 0).toFixed(2)}   R: ${deadzone(cur.axes[2] || 0).toFixed(2)}, ${deadzone(cur.axes[3] || 0).toFixed(2)}`;
  }
  const actions = padEdgeActions(padPrev.buttons, cur.buttons);
  const inMenu = phase === 'select' || phase === 'paused' || phase === 'matchEnd' || phase === 'vs'
    || !$('settingsOverlay').classList.contains('hidden') || !$('movesOverlay').classList.contains('hidden');
  for (const a of actions) {
    audio.ensure();
    if (a === 'pause') { if (phase === 'paused') togglePause(false); else togglePause(true); continue; }
    if (a === 'mute') { toggleMute(); toast(audio.muted ? 'الصوت مكتوم' : 'الصوت يعمل', 1200); continue; }
    if (a === 'lockToggle') {
      settings.lockOn = !settings.lockOn; saveSettings(); applySettings();
      toast(settings.lockOn ? 'القفل على العدو: يعمل' : 'كاميرا حرة', 1500); continue;
    }
    if (a === 'camReset') { camOffsetYaw = 0; camOffsetPitch = 0; if (player && enemy) camYaw = Math.atan2(player.pos().x - enemy.pos().x, player.pos().z - enemy.pos().z); continue; }
    if (inMenu) {
      if (a === 'menuUp' || a === 'menuLeft') padMenuNav(-1);
      else if (a === 'menuDown' || a === 'menuRight') padMenuNav(1);
      else if (a === 'jump') padMenuActivate();
      else if (a === 'block') {
        $('settingsOverlay').classList.add('hidden'); $('movesOverlay').classList.add('hidden');
        if (phase === 'paused') togglePause(false);
      }
      continue;
    }
    if (phase === 'fight' && player && enemy) {
      if (a === 'jump') queueAction('jump');
      else if (a === 'light') queueAction('light');
      else if (a === 'heavy') queueAction('heavy');
      else if (a === 'special') queueAction('special');
      else if (a === 'ult') queueAction('ult');
      else if (a === 'dash') queueAction('dash');
    }
  }
  // block held (B / LT)
  const blockDown = !!(cur.buttons[1] || cur.buttons[6]);
  if (phase === 'fight' && blockDown !== blockHeld) setBlock(blockDown);
  // sticks
  let mx = deadzone(cur.axes[0] || 0), my = deadzone(cur.axes[1] || 0);
  // d-pad move fallback
  if (cur.buttons[14]) mx -= 1; if (cur.buttons[15]) mx += 1;
  if (cur.buttons[12]) my -= 1; if (cur.buttons[13]) my += 1;
  const ml = Math.hypot(mx, my);
  if (ml > 1) { mx /= ml; my /= ml; }
  padMove = { x: mx, y: my };
  if (inMenu && padMenuCooldown <= 0 && (Math.abs(my) > 0.65 || Math.abs(mx) > 0.65)) {
    padMenuNav(my > 0.65 || mx > 0.65 ? 1 : -1);
    padMenuCooldown = 0.24;
  }
  // right stick camera offset
  const rx = deadzone(cur.axes[2] || 0), ry = deadzone(cur.axes[3] || 0);
  if (Math.abs(rx) > 0.02 || Math.abs(ry) > 0.02) {
    lastCamDragAt = performance.now() / 1000;
    if (settings.lockOn) {
      camOffsetYaw = clamp(camOffsetYaw - rx * dt * 2.6 * settings.camSens, -1.25, 1.25);
      camOffsetPitch = clamp(camOffsetPitch + ry * dt * 1.8 * settings.camSens, -0.28, 0.55);
    } else {
      camYaw -= rx * dt * 2.6 * settings.camSens;
      camPitch = clamp(camPitch + ry * dt * 1.8 * settings.camSens, 0.06, 1.05);
    }
  }
  padPrev = cur;
  /* Second gamepad drives Player 2 in local versus */
  if ((mode === 'versus' || mode === 'coop') && phase === 'fight') {
    let pad2: Gamepad | null = null;
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      if (pad2Index !== null && pads[pad2Index] && pad2Index !== padIndex) pad2 = pads[pad2Index];
      else for (const q of pads) if (q && q.connected && q.index !== padIndex) { pad2 = q; pad2Index = q.index; break; }
    } catch { pad2 = null; }
    if (pad2) {
      const cur2: PadState = { buttons: pad2.buttons.map(b => b.pressed || b.value > 0.45), axes: [...pad2.axes] };
      for (const a of padEdgeActions(pad2Prev.buttons, cur2.buttons)) {
        audio.ensure();
        if (a === 'jump') queueActionP2('jump');
        else if (a === 'light') queueActionP2('light');
        else if (a === 'heavy') queueActionP2('heavy');
        else if (a === 'special') queueActionP2('special');
        else if (a === 'ult') queueActionP2('ult');
        else if (a === 'dash') queueActionP2('dash');
        else if (a === 'pause') togglePause(true);
      }
      const block2 = !!(cur2.buttons[1] || cur2.buttons[6]);
      if (block2 !== p2BlockHeld) setBlockP2(block2);
      let mx2 = deadzone(cur2.axes[0] || 0), my2 = deadzone(cur2.axes[1] || 0);
      if (cur2.buttons[14]) mx2 -= 1; if (cur2.buttons[15]) mx2 += 1;
      if (cur2.buttons[12]) my2 -= 1; if (cur2.buttons[13]) my2 += 1;
      const ml2 = Math.hypot(mx2, my2);
      if (ml2 > 1) { mx2 /= ml2; my2 /= ml2; }
      pad2Move = { x: mx2, y: my2 };
      pad2Prev = cur2;
    } else pad2Move = { x: 0, y: 0 };
  } else pad2Move = { x: 0, y: 0 };
}

/* ================= Tutorial & move list ================= */
function movesHTML(el: ElementId): string {
  const d = ELEMENTS[el];
  const pad = padIndex !== null ? navigator.getGamepads?.()[padIndex] : null;
  const names = pad ? padButtonNames(pad.id) : padButtonNames('xbox');
  const specialName = { water: 'أشواك الجليد (ضرر + إبطاء)', earth: 'درع الصخر (دفاع قوي 4 ثوانٍ)', fire: 'نيزك ناري (انفجار ضخم)', air: 'دوّامة الرفع (رفع + جذب)', spirit: 'سلاسل الأرواح (انفجار + إبطاء)' }[el];
  return `
    <b>${d.title}</b> — ${d.id === 'spirit' ? 'محايد ضد العناصر، يطهّر الحالات ويمتص طاقة' : `يتفوق على ${ELEMENTS[d.beats].ar} (+25% ضرر)`}<br/>
    <b>خفيف</b> ${d.lightName}: J / زر خفيف / ${names[2]} — ثلاث ضربات متتالية = ضربة ختامية، وعن قرب = لكم ثم إمساك ورمي<br/>
    <b>قوي</b> ${d.heavyName}: K / زر قوي / ${names[3]} (18 طاقة)<br/>
    <b>خاص</b> ${specialName} [تجهيز ${loadouts[el].spec}${loadouts[el].spec === 'B' ? ' — ' + LOADOUT_INFO[el].specB : ''}]: I / زر خاص / ${names[5]} (${loadouts[el].spec === 'B' ? 24 : 30} طاقة)<br/>
    <b>تسخير فرعي</b> ${SUB[el].name} [تجهيز ${loadouts[el].sub}${loadouts[el].sub === 'B' ? ' — ' + LOADOUT_INFO[el].subB : ''}]: خفيف ثم خفيف ثم <b>خاص</b> بسرعة (${loadouts[el].sub === 'B' ? 38 : SUB_COST} طاقة) — ${SUB[el].desc}<br/>
    <b>صدّ</b>: L / ${names[1]} — الصدّ في اللحظة الأخيرة = باري يشلّ الخصم<br/>
    <b>اندفاع</b>: Shift / ${names[4]} — لا تُقهر لحظة قصيرة، ونقر العصا مرتين نحو العدو = اندفاع إليه<br/>
    <b>قفز</b>: Space / ${names[0]}${el === 'air' ? ' — الهواء يقفز مرتين!' : ''}<br/>
    <b>حالة الأفاتار</b>: U / ${names[7]} عند امتلاء الطاقة<br/>
    <b>الاندماج</b>: إذا امتلأت الطاقة وكان التسخير الفرعي جاهزاً، زر الأفاتار يطلق ضربة اندماج باسم زوج عنصرك وعنصر الخصم (مثل انفجار البخار) — تكلف الطاقة كلها وتبريد التسخير الفرعي معاً، ودوائرها تُنذر قبل الانفجار<br/>
    <b>التفاعلات العنصرية</b>: بلّل الخصم بالماء ثم اصعقه بالبرق لضرر أكبر، أو اضرب المجمّد بضربة قوية لتحطيم الجليد، والنار تحرق مع الوقت لكن الماء يطفئها، والريح تشعل اللهب، والأرض على المبلّل تصنع طيناً يبطئه<br/>
    <b>الضربة المضادة</b>: اضرب الخصم وهو يجهّز مهارته لضرر إضافي +30%، والصدّ المثالي يعيد لك الطاقة والتحمّل<br/>
    <b>تقنيات دفاعية</b>: بعد السقوط اضغط <b>قفز</b> للنهوض السريع أو <b>اندفاع</b> للتدحرج بعيداً (مناعة قصيرة) • وأنت تُقذف في الهواء اضغط قفز/اندفاع للاستعادة الهوائية (15 تحمّل) • إذا أمسك بك الخصم اضغط <b>خفيف أو صدّ</b> فوراً لكسر الإمساك • الصدّ الطويل تحت الضغط ينفد تحمّلك ويحطّم حارسك فيشلّك — راقب شريط التحمّل الأصفر!<br/>
    <b>لاعبان محلياً</b>: اللاعب 1 بـ WASD + J/K/I/L/Shift/Space/U، واللاعب 2 بالأسهم + 1 خفيف، 2 قوي، 3 خاص، 4 أفاتار، 0 صدّ، Enter قفز، Shift الأيمن اندفاع — أو يدا تحكم (الأولى للاعب 1 والثانية للاعب 2)<br/>
    <b>التدريب</b>: غيّر سلوك الدمية (واقفة/تصدّ/ذكاء/تردّ/تقفز)، فعّل الطاقة اللا نهائية، وراقب آخر ضربة وضرر الكومبو في الشريط أسفل الشاشة<br/>
    الكاميرا مقفلة على العدو تلقائياً — اسحب لإزاحة مؤقتة، و${names[10]} للتبديل بين القفل والكاميرا الحرة`;
}
function wireTutorial() {
  $('movesBtn').addEventListener('click', () => {
    $('movesTitle').textContent = `حركات ${ELEMENTS[playerEl].title}`;
    $('movesList').innerHTML = movesHTML(playerEl);
    $('movesOverlay').classList.remove('hidden');
  });
  $('movesClose').addEventListener('click', () => $('movesOverlay').classList.add('hidden'));
  $('guideSkip')?.addEventListener('click', () => { audio.ensure(); endGuide(false); toast('تخطّيت الإرشاد — قائمة الحركات في الإيقاف المؤقت', 2600); });
  $('tutorialClose').addEventListener('click', () => {
    settings.tutorialSeen = true; saveSettings();
    $('tutorialOverlay').classList.add('hidden');
  });
}
function maybeShowTutorial() {
  if (settings.tutorialSeen || demoMode) return;
  if (mode === 'duel' || mode === 'training' || mode === 'daily') { startGuide(); return; }
  $('tutorialList').innerHTML = movesHTML(playerEl);
  $('tutorialOverlay').classList.remove('hidden');
}

/* ================= Settings UI / layout editor ================= */
const TOUCH_IDS = ['joyBase', 'btnLight', 'btnHeavy', 'btnBlock', 'btnJump', 'btnDash', 'btnUlt'];
function applySettings() {
  document.documentElement.style.setProperty('--btnScale', String(settings.btnScale));
  document.documentElement.style.setProperty('--btnOpacity', String(settings.btnOpacity));
  audio.applyVolumes();
  for (const id of TOUCH_IDS) {
    const el = $(id); const pos = settings.layout[id];
    if (pos) { el.style.left = pos.x + '%'; el.style.top = pos.y + '%'; el.style.right = 'auto'; el.style.bottom = 'auto'; }
    else { el.style.left = ''; el.style.top = ''; el.style.right = ''; el.style.bottom = ''; }
  }
  ($('setBtnSize') as HTMLInputElement).value = String(Math.round(settings.btnScale * 100));
  ($('setBtnOpacity') as HTMLInputElement).value = String(Math.round(settings.btnOpacity * 100));
  ($('setCamSens') as HTMLInputElement).value = String(Math.round(settings.camSens * 100));
  ($('setMusic') as HTMLInputElement).value = String(Math.round(settings.music * 100));
  ($('setSfx') as HTMLInputElement).value = String(Math.round(settings.sfx * 100));
  $('valBtnSize').textContent = Math.round(settings.btnScale * 100) + '%';
  $('valBtnOpacity').textContent = Math.round(settings.btnOpacity * 100) + '%';
  $('valCamSens').textContent = Math.round(settings.camSens * 100) + '%';
  $('valMusic').textContent = Math.round(settings.music * 100) + '%';
  $('valSfx').textContent = Math.round(settings.sfx * 100) + '%';
  $('setLockOn').classList.toggle('on', settings.lockOn);
  ($('setPadDead') as HTMLInputElement).value = String(Math.round(settings.padDeadzone * 100));
  $('valPadDead').textContent = Math.round(settings.padDeadzone * 100) + '%';
  $('setPadVib').classList.toggle('on', settings.padVibrate);
  $('setBloom').classList.toggle('on', settings.bloom);
  ($('setAmbient') as HTMLInputElement).value = String(Math.round(settings.ambient * 100));
  $('valAmbient').textContent = Math.round(settings.ambient * 100) + '%';
  $('setReduceFlash').classList.toggle('on', settings.reduceFlash);
  $('setBigHud').classList.toggle('on', settings.bigHud);
  $('setFps').classList.toggle('on', settings.showFps);
  document.body.classList.toggle('bigHud', settings.bigHud);
  document.body.classList.toggle('reduceFlash', settings.reduceFlash);
  $('fpsCounter').classList.toggle('hidden', !settings.showFps);
  $('setQualityMode').textContent = { auto: 'تلقائي', high: 'عالية', balanced: 'متوازنة', perf: 'أداء' }[settings.qualityMode];
  const qd = document.getElementById('qualityDesc');
  if (qd) qd.textContent = {
    auto: 'يبدأ بأعلى جودة وينقص بلطف فقط إذا هبطت الإطارات باستمرار — الأفضل لمعظم الهواتف.',
    high: 'أقصى حدة: دقة عالية + ظلال 2048 + توهج — جرّبها أولاً على هاتف قوي.',
    balanced: 'حدة جيدة مع سلاسة أكثر: دقة متوسطة وظلال 1024 دون توهج.',
    perf: 'أخف وضع للهواتف الضعيفة: دقة أقل ودون ظلال — الأولوية للسلاسة.',
  }[settings.qualityMode];
  $('setFpsCap').classList.toggle('on', settings.fpsCap30);
  document.getElementById('setBattery')?.classList.toggle('on', settings.batterySaver);
  $('setFsLandscape')?.classList.toggle('on', settings.fsLandscape);
  const lb2 = document.getElementById('setLang'); if (lb2) lb2.textContent = settings.lang === 'en' ? 'English' : 'العربية';
  const hv = document.getElementById('setHaptic') as HTMLInputElement | null;
  if (hv) hv.value = String(Math.round(settings.hapticAmt * 100));
  const hval = document.getElementById('valHaptic');
  if (hval) hval.textContent = settings.hapticAmt <= 0 ? 'مطفأ' : Math.round(settings.hapticAmt * 100) + '%';
  /* Round 12 accessibility + fight-text mode */
  document.body.classList.toggle('fightText-minimal', settings.fightText === 'minimal');
  document.body.classList.toggle('fightText-hidden', settings.fightText === 'hidden');
  $('setFightText').textContent = { minimal: 'مصغّرة', full: 'كاملة', hidden: 'مخفية' }[settings.fightText];
  $('setCaptions').classList.toggle('on', settings.captions);
  $('setBlockHold').classList.toggle('on', settings.blockHold);
  $('setShapes').classList.toggle('on', settings.shapes);
  /* Round 18 readability + voice */
  document.body.classList.toggle('highContrast', settings.highContrast);
  document.body.classList.toggle('reduceMotion', settings.reduceMotion);
  const cm = document.getElementById('setColorMode');
  if (cm) cm.textContent = { normal: 'عادية', deuter: 'ديوتيرانوبيا', protan: 'بروتانوبيا', tritan: 'تريتانوبيا' }[settings.colorMode];
  document.getElementById('setHighContrast')?.classList.toggle('on', settings.highContrast);
  document.getElementById('setBigDmg')?.classList.toggle('on', settings.bigDmg);
  document.getElementById('setReduceMotion')?.classList.toggle('on', settings.reduceMotion);
  document.getElementById('setBarkCaptions')?.classList.toggle('on', settings.barkCaptions);
  const vv = document.getElementById('setVoiceVol') as HTMLInputElement | null;
  if (vv) vv.value = String(Math.round(settings.voiceVol * 100));
  const vval = document.getElementById('valVoiceVol');
  if (vval) vval.textContent = Math.round(settings.voiceVol * 100) + '%';
  ($('setShake') as HTMLInputElement).value = String(Math.round(settings.shakeAmt * 100));
  $('valShake').textContent = Math.round(settings.shakeAmt * 100) + '%';
  ($('setFlash') as HTMLInputElement).value = String(Math.round(settings.flashAmt * 100));
  $('valFlash').textContent = Math.round(settings.flashAmt * 100) + '%';
}
function wireSettings() {
  const slider = (id: string, fn: (v: number) => void) => {
    $(id).addEventListener('input', e => { fn(parseInt((e.target as HTMLInputElement).value, 10) / 100); applySettings(); saveSettings(); });
  };
  slider('setBtnSize', v => { settings.btnScale = v; });
  slider('setBtnOpacity', v => { settings.btnOpacity = v; });
  slider('setCamSens', v => { settings.camSens = v; });
  slider('setMusic', v => { settings.music = v; audio.ensure(); });
  slider('setSfx', v => { settings.sfx = v; audio.ensure(); });
  $('setLockOn').addEventListener('click', () => { settings.lockOn = !settings.lockOn; applySettings(); saveSettings(); });
  $('setBloom').addEventListener('click', () => { settings.bloom = !settings.bloom; applySettings(); saveSettings(); });
  slider('setAmbient', v => { settings.ambient = v; audio.ensure(); audio.setArena(currentMap); });
  $('setReduceFlash').addEventListener('click', () => { settings.reduceFlash = !settings.reduceFlash; applySettings(); saveSettings(); });
  $('setBigHud').addEventListener('click', () => { settings.bigHud = !settings.bigHud; applySettings(); saveSettings(); });
  $('setFps').addEventListener('click', () => { settings.showFps = !settings.showFps; applySettings(); saveSettings(); });
  $('setQualityMode').addEventListener('click', () => {
    const order: Settings['qualityMode'][] = ['auto', 'high', 'balanced', 'perf'];
    settings.qualityMode = order[(order.indexOf(settings.qualityMode) + 1) % order.length];
    quality = settings.qualityMode === 'high' ? 2 : settings.qualityMode === 'balanced' ? 1 : settings.qualityMode === 'perf' ? 0 : 2;
    renderScale = 1;
    applyQuality(); applySettings(); saveSettings();
    toast(`الجودة: ${$('setQualityMode').textContent}`);
  });
  $('setFpsCap').addEventListener('click', () => { settings.fpsCap30 = !settings.fpsCap30; applySettings(); saveSettings(); });
  document.getElementById('setBattery')?.addEventListener('click', () => {
    settings.batterySaver = !settings.batterySaver; applySettings(); saveSettings();
    toast(settings.batterySaver ? 'موفّر البطارية والحرارة: 30 إطاراً، دون توهج، جسيمات أقل' : 'موفّر البطارية مطفأ — الجودة الكاملة عادت', 3200);
  });
  $('setFsLandscape')?.addEventListener('click', () => { settings.fsLandscape = !settings.fsLandscape; if (!settings.fsLandscape) exitMatchFullscreen(); applySettings(); saveSettings(); });
  $('setFightText').addEventListener('click', () => {
    const order: Settings['fightText'][] = ['minimal', 'full', 'hidden'];
    settings.fightText = order[(order.indexOf(settings.fightText) + 1) % order.length];
    applySettings(); saveSettings();
    toast(settings.fightText === 'minimal' ? 'نصوص القتال: مصغّرة — سطر واحد رفيع في الأعلى'
      : settings.fightText === 'full' ? 'نصوص القتال: كاملة' : 'نصوص القتال: مخفية — أشرطة الصحة فقط');
  });
  $('setCaptions').addEventListener('click', () => { settings.captions = !settings.captions; applySettings(); saveSettings(); if (settings.captions) caption('المذيع: الترجمة مفعّلة'); });
  $('setBlockHold').addEventListener('click', () => { settings.blockHold = !settings.blockHold; blockHeld = false; if (player) player.blocking = false; applySettings(); saveSettings(); });
  $('setShapes').addEventListener('click', () => { settings.shapes = !settings.shapes; applySettings(); saveSettings(); refreshSelectMeta(); });
  $('setColorMode')?.addEventListener('click', () => {
    const order: Settings['colorMode'][] = ['normal', 'deuter', 'protan', 'tritan'];
    settings.colorMode = order[(order.indexOf(settings.colorMode) + 1) % order.length];
    applySettings(); saveSettings(); buildCards(); refreshMatchup();
    toast(`ألوان العناصر: ${$('setColorMode').textContent} — الأشكال والأسماء تبقى دليلك أيضاً`, 3200);
  });
  $('setHighContrast')?.addEventListener('click', () => { settings.highContrast = !settings.highContrast; applySettings(); saveSettings(); });
  $('setBigDmg')?.addEventListener('click', () => { settings.bigDmg = !settings.bigDmg; applySettings(); saveSettings(); });
  $('setReduceMotion')?.addEventListener('click', () => { settings.reduceMotion = !settings.reduceMotion; applySettings(); saveSettings(); });
  $('setBarkCaptions')?.addEventListener('click', () => { settings.barkCaptions = !settings.barkCaptions; applySettings(); saveSettings(); if (settings.barkCaptions && player) bark(player, 'exert', true); });
  slider('setVoiceVol', v => { settings.voiceVol = v; audio.ensure(); });
  slider('setShake', v => { settings.shakeAmt = v; });
  slider('setHaptic', v => { settings.hapticAmt = v; });
  document.getElementById('setHaptic')?.addEventListener('change', () => haptic('heavy'));
  slider('setFlash', v => { settings.flashAmt = v; });
  $('setPadDead').addEventListener('input', e => { settings.padDeadzone = parseInt((e.target as HTMLInputElement).value, 10) / 100; applySettings(); saveSettings(); });
  $('setPadVib').addEventListener('click', () => { settings.padVibrate = !settings.padVibrate; applySettings(); saveSettings(); if (settings.padVibrate) padRumble(90); });
  const open = () => { audio.ensure(); $('settingsOverlay').classList.remove('hidden'); };
  $('gearBtn').addEventListener('click', open);
  $('settingsBtn2').addEventListener('click', open);
  $('settingsClose').addEventListener('click', () => $('settingsOverlay').classList.add('hidden'));
  $('editLayoutBtn').addEventListener('click', () => {
    $('settingsOverlay').classList.add('hidden');
    document.body.classList.add('editing');
    $('touch').classList.remove('hidden');
    $('editBar').classList.remove('hidden');
  });
  $('editDone').addEventListener('click', () => {
    document.body.classList.remove('editing');
    $('editBar').classList.add('hidden');
    if (phase === 'select') $('touch').classList.add('hidden');
    saveSettings();
  });
  $('editReset').addEventListener('click', () => { settings.layout = {}; applySettings(); saveSettings(); });
  // drag-to-position in edit mode
  for (const id of TOUCH_IDS) {
    const el = $(id);
    el.addEventListener('pointerdown', e => {
      if (!document.body.classList.contains('editing')) return;
      e.preventDefault(); e.stopPropagation();
      const r = el.getBoundingClientRect();
      const offX = e.clientX - r.left, offY = e.clientY - r.top;
      const move = (ev: PointerEvent) => {
        const x = clamp((ev.clientX - offX) / innerWidth * 100, 0, 92);
        const y = clamp((ev.clientY - offY) / innerHeight * 100, 4, 90);
        settings.layout[id] = { x, y };
        el.style.left = x + '%'; el.style.top = y + '%'; el.style.right = 'auto'; el.style.bottom = 'auto';
      };
      const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); saveSettings(); };
      addEventListener('pointermove', move); addEventListener('pointerup', up);
    }, true);
  }
  applySettings();
}

/* ================= Share / install / achievements UI ================= */
async function shareGame() {
  const url = 'https://elemental-legends.vercel.app/';
  const data = { title: 'أسطورة العناصر | Elemental Legends', text: 'قاتل بمهارات الماء والأرض والنار والهواء في لعبة ثلاثية الأبعاد مجانية بالمتصفح!', url };
  try {
    if (navigator.share) { await navigator.share(data); return; }
    throw new Error('no share api');
  } catch {
    try { await navigator.clipboard.writeText(url); toast('تم نسخ رابط اللعبة — الصقه وشاركه!'); }
    catch { toast(url, 6000); }
  }
}
let installPrompt: { prompt: () => Promise<void> } | null = null;
function wireShareAch() {
  $('shareBtn').addEventListener('click', () => void shareGame());
  $('shareBtn2').addEventListener('click', () => void shareGame());
$('shareCardBtn').addEventListener('click', () => { void shareResultCard(); });
pillGroup('accGroup', v => {
  cosmetics[playerEl].acc = clamp(Number(v) || 0, 0, 3);
  saveCosmetics(); previewFighter?.applyCosmetics(cosmetics[playerEl]); onlineLobbyUpdate();
});
($('auraRange') as HTMLInputElement).addEventListener('input', e => {
  cosmetics[playerEl].aura = clamp(Number((e.target as HTMLInputElement).value) / 100, 0.3, 1.8);
  saveCosmetics(); renderCosmetics(); previewFighter?.applyCosmetics(cosmetics[playerEl]);
});
pillGroup('aiPresetGroup', v => {
  if (v === 'custom') { renderCustomAI(); return; }
  Object.assign(customAI, AI_PRESETS[v]);
  saveCustomAI(); renderCustomAI();
  toast(v === 'calm' ? 'ذكاء هادئ: دفاع أكثر وهجوم أخف' : v === 'fierce' ? 'ذكاء شرس: ضغط ومهارات ورد أسرع' : 'ذكاء متوازن', 2600);
});
for (const [id, key] of [['aiAgg', 'agg'], ['aiDef', 'def'], ['aiSkill', 'skill'], ['aiReact', 'react']] as [string, keyof CustomAI][]) {
  ($(id) as HTMLInputElement).addEventListener('input', e => {
    customAI[key] = clamp(Number((e.target as HTMLInputElement).value) / 100, 0.3, 1.8);
    saveCustomAI(); renderCustomAI();
  });
}
pillGroup('tourneySizeGroup', v => { tourneySizeChoice = Number(v) === 8 ? 8 : 4; renderTourney(); });
pillGroup('tourneyKindGroup', v => { tourneyKindChoice = v === 'hotseat' ? 'hotseat' : 'ai'; renderTourney(); });
$('tourneyCreate').addEventListener('click', () => {
  audio.ensure(); audio.play('uiConfirm');
  const names = [...document.querySelectorAll('#tourneyNames input')].map(i => (i as HTMLInputElement).value);
  createTourney(tourneySizeChoice, tourneyKindChoice, names);
  refreshMatchup();
  toast(tourneyKindChoice === 'ai' ? 'بطولة جديدة ضد سادة العناصر — بالتوفيق!' : 'بطولة جديدة — كل مباراة بلاعبين على نفس الجهاز', 3200);
});
$('tourneyNext').addEventListener('click', () => { audio.ensure(); void startTourneyMatch(); });
$('tourneyReset').addEventListener('click', () => {
  tourney = null; tourneyMatch = null; saveTourney(); renderTourney(); refreshMatchup();
  toast('مُسحت البطولة المحفوظة', 2400);
});

  const openAch = () => { renderAchievements(); $('achOverlay').classList.remove('hidden'); };
  $('achBtn').addEventListener('click', openAch);
  $('achBtn2').addEventListener('click', openAch);
  $('achClose').addEventListener('click', () => $('achOverlay').classList.add('hidden'));
  $('statsBtn').addEventListener('click', () => { renderStats(); $('statsOverlay').classList.remove('hidden'); });
  $('statsClose').addEventListener('click', () => $('statsOverlay').classList.add('hidden'));
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    installPrompt = e as unknown as { prompt: () => Promise<void> };
    $('installBtn').classList.remove('hidden');
  });
  $('installBtn').addEventListener('click', () => {
    if (installPrompt) { void installPrompt.prompt(); installPrompt = null; $('installBtn').classList.add('hidden'); }
  });
  $('updateBanner').addEventListener('click', () => location.reload());
}

/* ================= Init ================= */
buildCards();
refreshSelectMeta();
wireSettings();
wireSavePanel();
wireTutorial();
wireShareAch();
wireQuickAndCredits();
$('loadEmblems').innerHTML = Object.values(ELEMENTS).map(d => d.icon).join('');
{
  const tips = [
    'نصيحة: الصدّ في اللحظة الأخيرة يفعّل «الباري» ويشلّ الخصم!',
    'نصيحة: قاتل في ساحة عنصرك لتشحن طاقتك أسرع.',
    'نصيحة: الماء يطفئ النار، والنار تحرق الهواء… استغل الأفضلية +25%.',
    'نصيحة: الاندفاع يجعلك لا تُقهر لحظة قصيرة — اعبر به المقذوفات!',
    'نصيحة: كسّر الصناديق والصخور لفتح خطوط النار في الساحة.',
  ];
  let ti = 0;
  const showTip = () => { $('loadTip').textContent = tips[ti++ % tips.length]; };
  showTip(); setInterval(showTip, 2600);
}
pillGroup('diffGroup', v => { userDifficulty = v as Difficulty; difficulty = userDifficulty; setupStore.save(); refreshMatchup(); });
pillGroup('modeGroup', v => { mode = v as typeof mode; ladderStage = 0; survivalWave = 1; if (mode !== 'online') setupStore.save(); refreshMatchup(); });
pillGroup('chapterGroup', v => { storyChapter = v === '4' && storyUnlocked4() ? 4 : v === '3' && storyUnlocked3() ? 3 : v === '2' && storyUnlocked2() ? 2 : 1; ladderStage = 0; refreshMatchup(); });
pillGroup('dummyGroup', v => {
  train.dummy = v as typeof train.dummy;
  if (enemy && train.dummy !== 'block') enemy.blocking = false;
  refreshTrainBar();
});
$('trainInfinite').addEventListener('click', () => { train.infinite = !train.infinite; $('trainInfinite').classList.toggle('on', train.infinite); refreshTrainBar(); });
$('trainDmgNum').addEventListener('click', () => { train.dmgNumbers = !train.dmgNumbers; $('trainDmgNum').classList.toggle('on', train.dmgNumbers); refreshTrainBar(); });
$('trainResetBtn').addEventListener('click', resetPositions);
$('trainResetBtn2').addEventListener('click', () => { resetPositions(); $('trainOverlay').classList.add('hidden'); });
$('trainSetBtn').addEventListener('click', () => { refreshTrainBar(); $('trainOverlay').classList.remove('hidden'); });
$('trainBtn').addEventListener('click', () => { $('pauseOverlay').classList.add('hidden'); refreshTrainBar(); $('trainOverlay').classList.remove('hidden'); });
$('trainClose').addEventListener('click', () => $('trainOverlay').classList.add('hidden'));
pillGroup('opponentGroup', v => { opponentChoice = v as ElementId | 'random'; setupStore.save(); refreshMatchup(); });
pillGroup('arenaGroup', v => {
  selectedMap = v as MapId | 'random';
  if (selectedMap !== 'random') setMap(selectedMap);
  setupStore.save(); refreshMatchup(); onlineLobbyUpdate();
});
pillGroup('skinGroup', v => {
  skinVariant = parseInt(v, 10);
  setupStore.save();
  if (previewFighter) void previewFighter.load(skinVariant, cosmetics[playerEl]);
});
/* Restore last versus setup (validated; locked skins/difficulty fall back safely) */
{
  const saved = setupStore.load();
  const els: ElementId[] = ALL_ELS;
  if (els.includes(saved.playerEl as ElementId) && (saved.playerEl !== 'spirit' || spiritUnlocked())) playerEl = saved.playerEl as ElementId;
  if (saved.opponentChoice === 'random' || els.includes(saved.opponentChoice as ElementId)) opponentChoice = saved.opponentChoice as ElementId | 'random';
  if (['easy', 'normal', 'hard', 'master'].includes(saved.userDifficulty)) {
    userDifficulty = saved.userDifficulty as Difficulty;
    if (userDifficulty === 'master' && progress.wins < 3) userDifficulty = 'normal';
    difficulty = userDifficulty;
  }
  if (['duel', 'versus', 'story', 'survival', 'training', 'daily', 'trials', 'tourney', 'bossrush', 'tower'].includes(saved.mode)) mode = saved.mode as typeof mode;
  if (['balance', 'water', 'earth', 'fire', 'air', 'night', 'spirit', 'library', 'falls', 'redwind', 'random'].includes(saved.selectedMap)) {
    selectedMap = saved.selectedMap as MapId | 'random';
    if (selectedMap !== 'random') setMap(selectedMap);
  }
  const skinReq: Record<number, number> = { 1: 1, 2: 5, 3: 8, 4: 12, 5: 16 };
  const sv = parseInt(saved.skinVariant || '0', 10);
  const bestMastery = Math.max(...ALL_ELS.map(e => masteryLevelOf(profile.mastery[e] || 0)));
  const myMastery = masteryLevelOf(profile.mastery[playerEl] || 0);
  if (sv === 0 || (skinReq[sv] !== undefined && progress.wins >= skinReq[sv]) || (sv === 6 && profileLevel() >= 5) || (sv === 7 && bestMastery >= 3) || (sv === 8 && myMastery >= 2) || (sv === 9 && myMastery >= 5) || (sv === 10 && winterReward())) skinVariant = sv;
  const mark = (groupId: string, v: string) => {
    $(groupId).querySelectorAll('button').forEach(b => b.classList.toggle('on', (b as HTMLElement).dataset.v === v));
  };
  mark('diffGroup', userDifficulty); mark('modeGroup', mode);
  mark('opponentGroup', opponentChoice); mark('arenaGroup', selectedMap);
  mark('skinGroup', String(skinVariant));
  buildCards(); refreshSelectMeta();
}
animate();
void showPreview(playerEl);
/* Offline-lite cache: models/fonts/assets cache-first (versioned), page network-first */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            $('updateBanner').classList.remove('hidden');
          }
        });
      });
    }).catch(() => undefined);
  });
}


/* ================= Round 21: profiles / frame lab / winter / online lobby / haptics =================
   1) Three local save profiles: each slot snapshots every el-* key (except
      the profiles meta itself); switching saves the live snapshot into the
      active slot, applies the target slot and reloads — total isolation of
      progress/rank/history/settings per profile, no engine changes.
   2) Training frame-data lab + dummy record/playback + hitbox view.
   3) Winter seasonal event (Dec–Jan) with missions and a kept reward.
   4) Online lobby quality: recent opponents, last-room reuse, ICE
      pre-check. Spectator link skipped honestly: the host-authoritative
      protocol carries exactly one peer connection; a read-only spectator
      needs a multi-connection host + snapshot fan-out redesign that risks
      the proven 1v1 path — noted in the lobby UI instead of faking it.
   5) Haptic patterns per event weight + intensity (in vibrate/haptic). */

/* ---- 1. Local profiles ---- */
interface ProfileSlot { name: string; el: ElementId; data: Record<string, string> }
interface ProfilesMeta { active: number; slots: ProfileSlot[] }
function snapshotSave(): Record<string, string> {
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('el-') && k !== 'el-profiles-v1') data[k] = localStorage.getItem(k) ?? '';
  }
  return data;
}
function loadProfilesMeta(): ProfilesMeta {
  try {
    const raw = JSON.parse(localStorage.getItem('el-profiles-v1') || 'null') as ProfilesMeta | null;
    if (raw && Array.isArray(raw.slots) && raw.slots.length === 3)
      return { active: clamp(raw.active | 0, 0, 2), slots: raw.slots.map((s, i) => ({ name: String(s?.name || `ملف ${i + 1}`).slice(0, 24), el: ALL_ELS.includes(s?.el) ? s.el : ALL_ELS[i], data: (s?.data && typeof s.data === 'object') ? s.data : {} })) };
  } catch { /* fresh meta below */ }
  return { active: 0, slots: [0, 1, 2].map(i => ({ name: `ملف ${i + 1}`, el: ALL_ELS[i], data: i === 0 ? snapshotSave() : {} })) };
}
const profilesMeta = loadProfilesMeta();
function saveProfilesMeta() { try { localStorage.setItem('el-profiles-v1', JSON.stringify(profilesMeta)); } catch { /* quota: keep playing */ } }
saveProfilesMeta();
function slotLevel(slot: ProfileSlot, idx: number): number {
  try {
    const raw = idx === profilesMeta.active ? profile : JSON.parse(slot.data['el-profile-v1'] || '{}');
    const xp = typeof raw.xp === 'number' ? raw.xp : 0;
    return clamp(Math.floor(Math.sqrt(Math.max(0, xp) / 120)) + 1, 1, 30);
  } catch { return 1; }
}
function switchProfile(idx: number) {
  if (idx === profilesMeta.active) { toast('هذا هو ملفك الحالي', 2200); return; }
  profilesMeta.slots[profilesMeta.active].data = snapshotSave();
  profilesMeta.slots[profilesMeta.active].el = playerEl;
  profilesMeta.active = idx;
  saveProfilesMeta();
  applySaveData(profilesMeta.slots[idx].data);
  saveProfilesMeta(); // applySaveData preserves the meta key; rewrite for safety
  toast(`التبديل إلى ${profilesMeta.slots[idx].name}…`, 2000);
  setTimeout(() => location.reload(), 450);
}
function exportProfileCode(idx: number): string {
  const data = idx === profilesMeta.active ? snapshotSave() : profilesMeta.slots[idx].data;
  const body = JSON.stringify({ v: 18, at: new Date().toISOString(), data });
  return 'EL18-' + saveChecksum(body) + '-' + btoa(unescape(encodeURIComponent(body)));
}
function renderProfiles() {
  const box = document.getElementById('heroProfiles');
  if (!box) return;
  box.innerHTML = '<div class="hpHead">الملفات المحلية</div>' + profilesMeta.slots.map((s, i) => `
    <div class="hpSlot${i === profilesMeta.active ? ' on' : ''}">
      <span class="hpEmblem">${ICONS[s.el]}</span>
      <span class="hpName">${s.name.replace(/[<>&"]/g, '')}</span>
      <span class="hpLvl">مستوى ${slotLevel(s, i)}${i === profilesMeta.active ? ' • الحالي' : ''}</span>
      <span class="hpBtns">
        ${i !== profilesMeta.active ? `<button data-hp="switch" data-i="${i}">بدّل</button>` : ''}
        <button data-hp="rename" data-i="${i}">الاسم</button>
        <button data-hp="export" data-i="${i}">صدّر</button>
        <button data-hp="import" data-i="${i}">استورد</button>
        <button data-hp="delete" data-i="${i}" class="hpDanger">احذف</button>
      </span>
    </div>`).join('');
  box.querySelectorAll('button[data-hp]').forEach(b => b.addEventListener('click', () => {
    const i = parseInt((b as HTMLElement).dataset.i || '0', 10);
    const act = (b as HTMLElement).dataset.hp;
    if (act === 'switch') switchProfile(i);
    else if (act === 'rename') {
      const name = prompt('اسم الملف:', profilesMeta.slots[i].name);
      if (name && name.trim()) { profilesMeta.slots[i].name = name.trim().slice(0, 24); saveProfilesMeta(); renderProfiles(); }
    } else if (act === 'export') {
      const code = exportProfileCode(i);
      void navigator.clipboard?.writeText(code).then(() => toast(`نُسخ كود ${profilesMeta.slots[i].name} — احتفظ به`, 3600)).catch(() => prompt('انسخ كود الملف:', code));
    } else if (act === 'import') {
      const code = prompt(`الصق كود حفظ لاستيراده في ${profilesMeta.slots[i].name} (سيستبدل محتواه):`);
      if (!code) return;
      const data = parseSaveCode(code);
      if (!data) { toast('كود غير صالح — تأكد أنك نسخته كاملاً', 4000); return; }
      if (!confirm(`استيراد في ${profilesMeta.slots[i].name} سيستبدل تقدمه الحالي. متابعة؟`)) return;
      profilesMeta.slots[i].data = data; saveProfilesMeta();
      if (i === profilesMeta.active) { applySaveData(data); saveProfilesMeta(); setTimeout(() => location.reload(), 450); }
      else { renderProfiles(); toast('تم الاستيراد في الملف', 3000); }
    } else if (act === 'delete') {
      if (!confirm(`حذف تقدم ${profilesMeta.slots[i].name} نهائياً؟`)) return;
      profilesMeta.slots[i].data = {}; saveProfilesMeta();
      if (i === profilesMeta.active) { applySaveData({}); saveProfilesMeta(); setTimeout(() => location.reload(), 450); }
      else { renderProfiles(); toast('حُذف الملف', 3000); }
    }
  }));
}

/* ---- 2. Training frame-data lab ---- */
interface FrameRow { move: string; startup: number; active: string; recovery: number; dmg: string; energy: string }
function frameData(el: ElementId): FrameRow[] {
  const lightDmg = { water: 7.5, earth: 10.5, fire: 9, air: 6.5, spirit: 8 }[el];
  const lightCd = el === 'air' ? 25 : el === 'earth' ? 43 : 33;
  const heavyDmg = { water: 13, earth: 17, fire: 16, air: '4.2×نبضات', spirit: 14 }[el];
  return [
    { move: `${ELEMENTS[el].lightName} (خفيف)`, startup: 9, active: 'قذيفة', recovery: lightCd, dmg: String(lightDmg), energy: '0' },
    { move: 'لكمة/ركلة قريبة + إمساك ثالث', startup: 9, active: 'قريب', recovery: 14, dmg: '7.2 / 11.5', energy: '0' },
    { move: `${ELEMENTS[el].heavyName} (قوي)`, startup: 30, active: 'واسع', recovery: 204, dmg: String(heavyDmg), energy: '18' },
    { move: 'مهارة خاصة', startup: 27, active: 'حسب العنصر', recovery: 390, dmg: 'حسب العنصر', energy: '30 (24 تجهيز B)' },
    { move: `${SUB[el].name} (خفيف+خفيف+خاص)`, startup: 33, active: 'حسب التسخير', recovery: 540, dmg: 'عالٍ + حالة', energy: '45 (38 تجهيز B)' },
    { move: 'حالة الأفاتار / اندماج', startup: 75, active: '6 ثوانٍ', recovery: 75, dmg: 'تعزيز شامل', energy: '100' },
    { move: 'صدّ / باري مثالي', startup: 1, active: 'مستمر', recovery: 0, dmg: '—', energy: '+18 عند الباري' },
    { move: 'اندفاع / قفز', startup: 1, active: 'حركة', recovery: 12, dmg: '—', energy: 'تحمّل' },
  ];
}
const lab = { recording: false, recAt: 0, seq: [] as { a: string; t: number }[], playing: false, hitboxes: false };
function labRecord(action: string) {
  if (!lab.recording || mode !== 'training') return;
  lab.seq.push({ a: action, t: Math.round((performance.now() - lab.recAt)) });
  renderLabStatus();
}
function labPlayback() {
  if (lab.playing || !lab.seq.length || !player || !enemy || phase !== 'fight') { if (!lab.seq.length) toast('سجّل سلسلة أولاً', 2600); return; }
  lab.playing = true; renderLabStatus();
  const t0 = performance.now();
  for (const step of lab.seq) {
    setTimeout(() => {
      if (!player || !enemy || phase !== 'fight') return;
      if (step.a === 'light') castLight(enemy, player);
      else if (step.a === 'heavy') castHeavy(enemy, player);
      else if (step.a === 'special') castSpecial(enemy, player);
      else if (step.a === 'jump') doJump(enemy);
      else if (step.a === 'dash') doDash(enemy, player.pos().clone().sub(enemy.pos()).setY(0).normalize());
      else if (step.a === 'block') { enemy.blocking = true; setTimeout(() => { if (enemy) enemy.blocking = false; }, 650); }
    }, Math.max(0, step.t - (performance.now() - t0)));
  }
  const total = lab.seq[lab.seq.length - 1].t + 900;
  setTimeout(() => { lab.playing = false; renderLabStatus(); }, total);
}
function renderLabStatus() {
  const el = document.getElementById('labStatus');
  if (el) el.textContent = lab.recording ? `يسجّل… ${lab.seq.length} حركة (العب حركاتك ثم أوقف)` : lab.playing ? 'الدمية تعيد سلسلتك…' : lab.seq.length ? `سلسلة مسجلة: ${lab.seq.length} حركة — شغّلها على الدمية` : 'لا سلسلة بعد — سجّل حركاتك والدمية تعيدها عليك';
  const rb = document.getElementById('labRecBtn');
  if (rb) rb.textContent = lab.recording ? 'أوقف التسجيل' : 'سجّل حركاتي';
}
/* Hitbox/hurtbox view (training only): hurtbox capsule + cast hitbox sphere */
const labBoxes: THREE.Mesh[] = [];
function ensureLabBoxes() {
  if (labBoxes.length) return;
  const hurt = new THREE.CylinderGeometry(0.55, 0.55, 1.8, 14, 1, true);
  const hit = new THREE.SphereGeometry(0.85, 14, 10);
  for (let i = 0; i < 2; i++) {
    const h = new THREE.Mesh(hurt, new THREE.MeshBasicMaterial({ color: i ? 0xff5252 : 0x69f0ae, transparent: true, opacity: 0.22, depthWrite: false, wireframe: true }));
    const s = new THREE.Mesh(hit, new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.35, depthWrite: false, wireframe: true }));
    h.visible = s.visible = false; scene.add(h); scene.add(s); labBoxes.push(h, s);
  }
}
setInterval(() => {
  if (!lab.hitboxes || mode !== 'training' || !player || !enemy) { labBoxes.forEach(b => { b.visible = false; }); return; }
  ensureLabBoxes();
  [player, enemy].forEach((f, i) => {
    const hurt = labBoxes[i * 2], hit = labBoxes[i * 2 + 1];
    hurt.visible = true;
    hurt.position.copy(f.pos()).y += 0.95;
    hit.visible = f.castLock > 0.02;
    hit.position.copy(f.handPos());
  });
}, 50);
function renderFrameLab() {
  const box = document.getElementById('frameLab');
  if (!box) return;
  const rows = frameData(playerEl).map(r => `<tr><td>${r.move}</td><td>${r.startup}</td><td>${r.active}</td><td>${r.recovery}</td><td>${r.dmg}</td><td>${r.energy}</td></tr>`).join('');
  box.innerHTML = `<div style="font-weight:800;margin:10px 0 6px">مختبر الإطارات — ${ELEMENTS[playerEl].title} (إطار = 1/60 ثانية، قيم من كود اللعبة)</div>
    <div style="overflow-x:auto"><table class="frameTable"><thead><tr><th>الحركة</th><th>بدء</th><th>نشاط</th><th>استرداد/تبريد</th><th>ضرر</th><th>طاقة</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div id="labStatus" style="margin:8px 0;font-size:13px;opacity:.9"></div>
    <div style="display:flex;flex-wrap:wrap;gap:8px">
      <button class="ghostBtn" id="labRecBtn">سجّل حركاتي</button>
      <button class="ghostBtn" id="labPlayBtn">الدمية تعيدها</button>
      <button class="ghostBtn" id="labClearBtn">امسح السلسلة</button>
      <button class="ghostBtn" id="labBoxBtn">${lab.hitboxes ? 'إخفاء صناديق الضرب' : 'إظهار صناديق الضرب'}</button>
    </div>`;
  renderLabStatus();
  $('labRecBtn').addEventListener('click', () => {
    lab.recording = !lab.recording;
    if (lab.recording) { lab.seq = []; lab.recAt = performance.now(); }
    renderLabStatus();
  });
  $('labPlayBtn').addEventListener('click', labPlayback);
  $('labClearBtn').addEventListener('click', () => { lab.seq = []; renderLabStatus(); });
  $('labBoxBtn').addEventListener('click', () => { lab.hitboxes = !lab.hitboxes; renderFrameLab(); });
}

/* ---- 3. Winter seasonal event ---- */
interface WinterStore { season: string; wins: number; subs: number; matches: number; rewarded: boolean; snow: boolean }
const winterSeasonId = (d = new Date()) => d.getMonth() === 11 ? `winter-${d.getFullYear()}` : d.getMonth() === 0 ? `winter-${d.getFullYear() - 1}` : '';
const winterActive = () => winterSeasonId() !== '';
const winterStore: WinterStore = (() => {
  let raw: Partial<WinterStore> = {};
  try { raw = JSON.parse(localStorage.getItem('el-winter-v1') || '{}'); } catch { /* fresh */ }
  const season = winterSeasonId();
  if (raw.season !== season) return { season, wins: 0, subs: 0, matches: 0, rewarded: !!raw.rewarded, snow: raw.snow !== false };
  return { season, wins: (raw.wins ?? 0) | 0, subs: (raw.subs ?? 0) | 0, matches: (raw.matches ?? 0) | 0, rewarded: !!raw.rewarded, snow: raw.snow !== false };
})();
function saveWinter() { try { localStorage.setItem('el-winter-v1', JSON.stringify(winterStore)); } catch { /* ignore */ } }
function winterReward(): boolean {
  try { return !!(JSON.parse(localStorage.getItem('el-winter-v1') || '{}') as Partial<WinterStore>).rewarded; } catch { return false; }
}
const WINTER_GOALS = { wins: 3, subs: 5, matches: 6 };
function winterCheckReward() {
  if (winterStore.rewarded || !winterActive()) return;
  if (winterStore.wins >= WINTER_GOALS.wins && winterStore.subs >= WINTER_GOALS.subs && winterStore.matches >= WINTER_GOALS.matches) {
    winterStore.rewarded = true; saveWinter();
    awardXP(250);
    setTimeout(() => toast('حدث الشتاء اكتمل! فتحت زي وهالة «الشتوية» في اختيار الزي +250 XP — تبقى لك بعد الموسم', 6000), 800);
  }
}
function winterProgress(kind: 'sub', amount = 1) {
  if (!winterActive() || demoMode) return;
  if (kind === 'sub') winterStore.subs += amount;
  saveWinter(); winterCheckReward(); renderWinterPanel();
}
function winterMatchEnd(won: boolean) {
  if (!winterActive() || demoMode || mode === 'versus' || mode === 'training' || mode === 'trials') return;
  winterStore.matches++;
  if (won) winterStore.wins++;
  saveWinter(); winterCheckReward(); renderWinterPanel();
}
let winterSnowTimer = 0;
function winterSnowTick(dt: number) {
  if (!winterActive() || !winterStore.snow) return;
  ensureAccumDiscs();
  weather.accum = Math.min(1, Math.max(weather.accum, 0.32) + dt * 0.12); // snow base coat from round start
  accumDiscs.forEach((d, i) => {
    const local = clamp(weather.accum * 1.5 - (i / accumDiscs.length) * 0.55, 0, 1);
    d.visible = local > 0.02;
    (d.material as THREE.MeshBasicMaterial).color.set(0xf4faff);
    (d.material as THREE.MeshBasicMaterial).opacity = local * 0.5;
  });
  winterSnowTimer -= dt;
  if (winterSnowTimer <= 0 && quality > 0) {
    winterSnowTimer = 0.55;
    const cx = player ? player.pos().x : 0, cz = player ? player.pos().z : 0;
    spawnParticles(new THREE.Vector3(cx + rand(-9, 9), rand(5, 8), cz + rand(-9, 9)), 0xffffff, 14, 1.1, 2.6, -0.4, -1.6, 2.2);
  }
}
function winterCountdown(): string {
  const now = new Date();
  if (!winterActive()) return '';
  const end = now.getMonth() === 11 ? new Date(now.getFullYear() + 1, 1, 1) : new Date(now.getFullYear(), 1, 1);
  const days = Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86400000));
  return `ينتهي بعد ${days} يوم`;
}
function renderWinterPanel() {
  const box = document.getElementById('winterPanel');
  if (!box) return;
  if (!winterActive()) {
    box.classList.toggle('hidden', !winterStore.rewarded);
    if (winterStore.rewarded) box.innerHTML = '<div class="r14Head">حدث الشتاء انتهى — زي وهالة «الشتوية» باقية لك في اختيار الزي</div>';
    return;
  }
  box.classList.remove('hidden');
  const bar = (label: string, cur: number, goal: number) => `<div class="r14Row"><span class="lab">${label}</span><span>${Math.min(cur, goal)}/${goal}</span><span class="winterBar"><i style="width:${clamp(cur / goal * 100, 0, 100)}%"></i></span></div>`;
  box.innerHTML = `<div class="r14Head">حدث الشتاء — ${winterCountdown()}${winterStore.rewarded ? ' • المكافأة مفتوحة' : ''}</div>
    ${bar('انتصارات', winterStore.wins, WINTER_GOALS.wins)}
    ${bar('تسخير فرعي', winterStore.subs, WINTER_GOALS.subs)}
    ${bar('مباريات', winterStore.matches, WINTER_GOALS.matches)}
    <div class="r14Row"><span class="lab">ثلج الساحات</span><button class="toggle${winterStore.snow ? ' on' : ''}" id="winterSnowTog" aria-label="ثلج الساحات"></button>
    <span style="font-size:12.5px;opacity:.85">${winterStore.rewarded ? 'زي «الشتوية» في قائمة الزي' : 'أكمل المهام لفتح زي وهالة «الشتوية» +250 XP'}</span></div>`;
  document.getElementById('winterSnowTog')?.addEventListener('click', () => { winterStore.snow = !winterStore.snow; saveWinter(); renderWinterPanel(); });
}

/* ---- 4. Online lobby quality ---- */
interface RecentOpp { code: string; el: string; at: number; result: string }
function loadRecentOpps(): RecentOpp[] {
  try { const r = JSON.parse(localStorage.getItem('el-recent-opp-v1') || '[]'); return Array.isArray(r) ? r.slice(0, 6) : []; } catch { return []; }
}
function recordRecentOpp(code: string, el: ElementId | null, result: string) {
  if (!code) return;
  const list = loadRecentOpps().filter(r => r.code !== code);
  list.unshift({ code, el: el || '', at: Date.now(), result });
  try { localStorage.setItem('el-recent-opp-v1', JSON.stringify(list.slice(0, 6))); } catch { /* ignore */ }
  renderOnlineLobbyExtra();
}
function renderOnlineLobbyExtra() {
  const box = document.getElementById('onlineLobbyExtra');
  if (!box) return;
  const recent = loadRecentOpps();
  const lastHost = (() => { try { return localStorage.getItem('el-last-room-v1') || ''; } catch { return ''; } })();
  box.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">
      <button class="onBtn" id="onlinePrecheck">فحص الاتصال قبل اللعب</button>
      ${lastHost ? `<button class="onBtn" id="onlineReuseRoom">أعد فتح غرفتي ${lastHost}</button>` : ''}
    </div>
    <div id="onlinePrecheckOut" style="font-size:13px;line-height:1.8;margin-top:6px"></div>
    ${recent.length ? `<div style="font-weight:800;margin-top:8px">خصوم أخيرون</div>` + recent.map(r => `
      <div class="r14Row"><span class="lab" style="direction:ltr">${r.code}</span><span>${r.el && ELEMENTS[r.el as ElementId] ? ELEMENTS[r.el as ElementId].title : 'خصم'}${r.result ? ' • ' + r.result : ''}</span>
      <button class="onBtn" data-rejoin="${r.code}">ادخل غرفته</button></div>`).join('') : ''}
    <div style="font-size:12px;opacity:.7;line-height:1.7;margin-top:8px">رابط المشاهدة: غير متاح بعد — بروتوكول الأونلاين الحالي اتصال واحد بين لاعبين، والمشاهد يحتاج إعادة تصميم المضيف دون كسر 1 ضد 1.</div>`;
  document.getElementById('onlinePrecheck')?.addEventListener('click', () => { void onlinePrecheck(); });
  document.getElementById('onlineReuseRoom')?.addEventListener('click', () => { void onlineCreateRoom(lastHost); });
  box.querySelectorAll('button[data-rejoin]').forEach(b => b.addEventListener('click', () => {
    const code = (b as HTMLElement).dataset.rejoin || '';
    const inp = document.getElementById('joinCode') as HTMLInputElement | null;
    if (inp) inp.value = code;
    void onlineJoinRoom(code);
  }));
}
async function onlinePrecheck(): Promise<{ srflx: number; relay: number; host: number }> {
  const out = document.getElementById('onlinePrecheckOut');
  const say = (t: string) => { if (out) out.textContent = t; };
  say('المرحلة 1: فحص خوادم STUN/TURN…');
  const counts = { srflx: 0, relay: 0, host: 0 };
  try {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    pc.createDataChannel('precheck');
    await new Promise<void>(resolve => {
      const done = () => { try { pc.close(); } catch { /* ignore */ } resolve(); };
      const timer = setTimeout(done, 7000);
      pc.onicecandidate = e => {
        if (!e.candidate) { clearTimeout(timer); done(); return; }
        const t = / typ (\w+)/.exec(e.candidate.candidate)?.[1];
        if (t === 'srflx') counts.srflx++;
        else if (t === 'relay') counts.relay++;
        else if (t === 'host') counts.host++;
        say(`المرحلة 2: جمع مسارات الاتصال… مباشر ${counts.srflx} • مرحّل TURN ${counts.relay}`);
      };
      void pc.createOffer().then(o => pc.setLocalDescription(o)).catch(() => { clearTimeout(timer); done(); });
    });
  } catch { /* reported below */ }
  say(counts.relay > 0
    ? `جاهز: مسارات مباشرة ${counts.srflx} ومسارات مرحّلة TURN ${counts.relay} — الأونلاين يجب أن يعمل حتى على شبكات الهاتف.`
    : counts.srflx > 0
      ? `مسارات مباشرة ${counts.srflx} لكن لا مرحّل TURN وصل — قد يفشل الاتصال على بعض شبكات الهاتف، جرّب واي فاي.`
      : 'لم يصل أي مسار — تأكد من الإنترنت، وجرّب واي فاي أو شبكة أخرى قبل إنشاء غرفة.');
  return counts;
}

/* ---- wire Round 21 UI ---- */
function wireRound21() {
  renderProfiles();
  renderWinterPanel();
  renderOnlineLobbyExtra();
  renderFrameLab();
  const trainBtn = document.getElementById('trainBtn');
  trainBtn?.addEventListener('click', renderFrameLab);
  document.getElementById('trainSetBtn')?.addEventListener('click', renderFrameLab);
  // remember my last hosted room code for one-tap reuse
  const origCreate = onlineCreateRoom;
  void origCreate;
  setInterval(() => {
    if (online.isHost && online.code) { try { localStorage.setItem('el-last-room-v1', online.code); } catch { /* ignore */ } }
  }, 4000);
}
wireRound21();
/* Round 22 wiring: shrine + language toggle (persisted per profile via settings) */
document.getElementById('shrineBtn')?.addEventListener('click', openShrine);
document.getElementById('shrineClose')?.addEventListener('click', () => { audio.play('uiBack'); $('shrineOverlay').classList.add('hidden'); });
document.getElementById('setLang')?.addEventListener('click', () => { setLang(settings.lang === 'en' ? 'ar' : 'en'); audio.ensure(); audio.play('uiClick'); });
renderRivalPanel();
applyLang();

/* Debug / screenshot hooks */
(window as unknown as Record<string, unknown>).__game = {
  startMatch, setMap, castLight, castHeavy, castUltimate, backToSelect,
  get player() { return player; }, get enemy() { return enemy; }, get ally() { return ally; },
  get phase() { return phase; },
  setPlayerEl(el: ElementId) { playerEl = el; },
  setSelectedMap(m: MapId | 'random') { selectedMap = m; if (m !== 'random') setMap(m); },
  setDifficulty(d: Difficulty) { difficulty = d; userDifficulty = d; },
  setOpponent(o: ElementId | 'random') { opponentChoice = o; refreshMatchup(); },
  get opponentChoice() { return opponentChoice; },
  get enemyEl() { return enemyEl; },
  get userDifficulty() { return userDifficulty; },
  loadModel,
  fillEnergy() { if (player) player.energy = 100; },
  padEdgeActions, padKind, padButtonNames,
  get settings() { return settings; },
  queueAction, castSpecial, castSubBending,
  get renderScale() { return renderScale; },
  effectiveDpr, qualityDpr: QUALITY_DPR, scaleFloor: SCALE_FLOOR, maxAniso: MAX_ANISO,
  drawingBuffer: () => { const v = new THREE.Vector2(); renderer.getDrawingBufferSize(v); return { w: v.x, h: v.y, pixelRatio: renderer.getPixelRatio() }; },
  setMode(m: typeof mode) { mode = m; refreshMatchup(); },
  forceKO() { if (player && enemy) onKO(enemy, player); },
  get quality() { return quality; },
  setQuality(q: number, scale = 1) { quality = q; renderScale = scale; applyQuality(); },
  get wins() { return { p: winsP, e: winsE }; },
  get map() { return currentMap; },
  setTimeScale(v: number) { debugTimeScale = v; },
  get ladderStage() { return ladderStage; },
  setLadderStage(n: number) { ladderStage = n; },
  get survivalWave() { return survivalWave; },
  setSurvivalWave(n: number) { survivalWave = n; },
  get storyChapter() { return storyChapter; },
  setStoryChapter(n: 1 | 2 | 3 | 4) { storyChapter = n; ladderStage = 0; refreshMatchup(); },
  get storyModifier() { return storyModifier; },
  get gravityScale() { return gravityScale; },
  storyStageInfo, refreshChapterUI, storyUnlocked2, storyUnlocked3, storyUnlocked4, seasonalToday, renderSeasonal,
  get seasonalActive() { return seasonalActive; }, setSeasonal(id: SeasonalId | null) { seasonalActive = id; seasonalTimer = 0.1; },
  get bossPhase3() { return bossPhase3; },
  get missions() { return { daily: dailyMissions(), weekly: weeklyMission(), store: missionStore }; },
  missionEvent, renderMissions,
  get boons() { return boons; },
  get boonOpen() { return boonOpen; },
  showBoonChoice, continueSurvivalWave,
  announce, toast, showComboPrompt, damageNumber, caption, announcer, applySettings,
  get deferredToasts() { return deferredToasts.length; },
  flushDeferredToasts,
  unlockAchievement, renderAchievements,
  enterSelect, skipVS, dealDamage, renderStats, awardXP,
  holdVS() { clearTimeout(vsTimeout); },
  get profile() { return profile; },
  get profileLevel() { return profileLevel(); },
  get personality() { return PERSONALITY[enemyEl]; },
  get habits() { return habits; },
  get heroMode() { return heroMode; },
  get mode() { return mode; },
  get bossPhase2() { return bossPhase2; },
  get bossCycleEl() { return bossCycleEl; },
  get train() { return train; },
  get trial() { return { active: trial.active?.id ?? null, step: trial.step, timer: trial.timer, done: profile.trials }; },
  trialDefs, renderTrials, trialEvent,
  get trainInfo() { return trainInfo; },
  setTrain(patch: Partial<typeof train>) { Object.assign(train, patch); refreshTrainBar(); },
  resetPositions, queueActionP2, tryDefensiveTech, awardMastery, masteryTitle,
  get mastery() { return profile.mastery; },
  get sfxLog() { return audio.sfxLog; },
  renderSfx(name: string) { return audio.renderOffline(name); },
  get achievements() { return achState; },
  get lifeStats() { return lifeStats; },
  shareGame,
  get online() { return { code: online.code, isHost: online.isHost, connected: !!online.conn?.open, stage: online.stage, diag: online.diag, pingMs: online.pingMs, oppEl: online.oppEl, myReady: online.myReady, oppReady: online.oppReady, started: online.started, snaps: online.snapCount, inputs: online.inputCount, iceServers: ICE_SERVERS }; },
  onlineCreate: () => onlineCreateRoom(), onlineJoin: (c: string) => onlineJoinRoom(c), onlineReady: () => onlineToggleReady(),
  connQuality, sendEmote, showEmote, get pingHist() { return online.pingHist; },
  showEnding, startReplay, exitReplay, setPhotoMode, capturePhoto,
  get replay() { return { active: replay.active, buf: replay.buf.length, bestCount: replay.bestCount, bestFrames: replay.bestFrames.length, frames: replay.frames.length, t: replay.t }; },
  get endings() { return profile.endings; },
  get photoMode() { return photoMode; },
  setSkin(v: number) { skinVariant = v; if (previewFighter) void previewFighter.load(v, cosmetics[playerEl]); },
  get skinVariant() { return skinVariant; },
  /* Round 14 hooks */
  get cosmetics() { return JSON.parse(JSON.stringify(cosmetics)); },
  /* Round 16 hooks */
  get rank() { return { ...profile.rank, div: RANK_DIVS[rankDivIndex()].name, label: rankLabel() }; },
  awardRank, checkRankSeason, renderRankPanel,
  get loadouts() { return JSON.parse(JSON.stringify(loadouts)); },
  setLoadout(el: ElementId, patch: Partial<Loadout>) { Object.assign(loadouts[el], patch); saveLoadouts(); renderLoadoutPanel(); return { ...loadouts[el] }; },
  get arenaCustom() { return { ...arenaCustom, presets: arenaPresets.map(p => p ? { ...p } : null), code: arenaPresetCode({ ...arenaCustom, enabled: true }) }; },
  setArenaCustom(patch: Partial<ArenaCustom>) { Object.assign(arenaCustom, patch); renderArenaEditor(); return { ...arenaCustom }; },
  parseArenaCode, arenaPresetCode, applyArenaCustom,
  startDemo, exitDemo, get demoMode() { return demoMode; },
  get inputFeel() { return { ...inputFeel }; },
  get fsState() { return { ...fsState, enabled: settings.fsLandscape, fullscreen: !!document.fullscreenElement }; },
  enterMatchFullscreen, exitMatchFullscreen,
  /* Round 15 hooks */
  spiritUnlocked, showModDraft, damageCrates,
  get runMod() { return { ...runMod }; },
  setRunMod(id: RunModId) { runMod.id = id; runMod.name = MOD_POOL.find(m => m.id === id)?.name ?? ''; },
  get rush() { return { stage: rushStage, carryHp: rushCarryHp, best: profile.rushBest, bestTime: profile.rushBestTime, clears: profile.rushClears, time: rushStartAt ? rushTimeTxt() : '' }; },
  setRushStage(n: number) { rushStage = n; },
  get pillars() { return pillars.map(pl => ({ hp: pl.hp, alive: pl.alive, fall: pl.fall })); },
  get pool() { return { visible: poolMesh.visible, playerIn: player ? inPool(player) : false }; },
  setCosmetic(el: ElementId, patch: Partial<Cosmetic>) { cosmetics[el] = validCosmetic({ ...cosmetics[el], ...patch }); saveCosmetics(); renderCosmetics(); previewFighter?.applyCosmetics(cosmetics[playerEl]); return cosmetics[el]; },
  get customAI() { return { ...customAI, preset: aiPresetName() }; },
  setCustomAI(patch: Partial<CustomAI>) { Object.assign(customAI, patch); saveCustomAI(); renderCustomAI(); return { ...customAI }; },
  get tourney() { return tourney ? JSON.parse(JSON.stringify(tourney)) : null; },
  createTourney(size: number, kind: 'ai' | 'hotseat', names: string[] = []) { mode = 'tourney'; syncModeGroup(); createTourney(size, kind, names); refreshMatchup(); return tourney; },
  nextTourney: () => nextTourneyMatch(),
  get weather() { return { ...weather, map: currentMap, accumVisible: accumDiscs.filter(d => d.visible).length }; },
  setWeather(level: number) { weather.level = weather.target = clamp(level, 0, 1); weather.timer = 999; weather.boltTimer = 0.05; return weather.level; },
  shareCard: () => drawShareCard().toDataURL('image/png').length,
  /* Round 19 hooks */
  get tower() { return { floor: towerFloor, carryHp: towerCarryHp, best: towerSave.best, checkpoint: towerSave.checkpoint, savedFloor: towerSave.floor, info: towerInfo(towerFloor) }; },
  towerInfo, startTower, renderTowerPanel,
  setTowerFloor(n: number) { towerFloor = n; },
  fusionName, fusionReady: () => (player ? fusionReady(player) : false), castFusion,
  applyPhotoPose, get photoCam() { return { ...photoCam }; },
  analytics, recordHistory, renderAnalytics,
  get history() { return matchHistory.map(e => ({ ...e })); },
  /* Round 18 hooks */
  exportSaveCode, parseSaveCode, applySaveData, bark, elCss,
  get redGust() { return { ...redGust }; },
  /* Round 17 hooks */
  get coop() { return { allyEl, allyHp: ally?.hp ?? -1, allyDead: ally?.dead ?? true, down: coop.downWho === player ? 'player' : coop.downWho === ally ? 'ally' : null, bleed: coop.bleed, channel: coop.channel, revives: coop.revives, bossHp: enemy?.hp ?? -1, bossMax: enemy?.maxHp ?? -1, phase2: bossPhase2, phase3: bossPhase3, wins: profile.coopWins }; },
  get weekly() { const w = weeklyEvent(); return { ...w, done: profile.weeklyDone === w.id, countdown: weeklyCountdown() }; },
  get replayLib() { return loadReplayLib().map(e => ({ id: e.id, mode: e.mode, won: e.won, combo: e.combo, frames: e.frames.length, playerEl: e.playerEl, enemyEl: e.enemyEl, map: e.map })); },
  saveReplayHighlight, renderReplayPanel,
  get guide() { return { active: guide.active, step: guide.step, moved: guide.moved }; },
  startGuide, endGuide, guideEvent,
  foeOf: (who: string) => { const f = who === 'ally' ? ally : who === 'enemy' ? enemy : player; if (!f) return null; const t = foeOf(f); return t === player ? 'player' : t === ally ? 'ally' : 'enemy'; },
  state: () => ({ phase, mode, winsP, winsE, round, map: currentMap, playerEl, enemyEl, allyEl }),
  /* Round 21 hooks */
  get profiles() { return { active: profilesMeta.active, slots: profilesMeta.slots.map((x,i)=>({name:x.name,el:x.el,level:slotLevel(x,i),keys:Object.keys(x.data).length})) }; },
  switchProfile, exportProfileCode, renderProfiles,
  frameData, renderFrameLab, labPlayback,
  get lab() { return { recording: lab.recording, seq: lab.seq.map(x=>({...x})), playing: lab.playing, hitboxes: lab.hitboxes }; },
  setLab(patch: Partial<typeof lab>) { Object.assign(lab, patch); if (patch.recording) lab.recAt = performance.now(); renderLabStatus(); },
  get winter() { return { active: winterActive(), season: winterStore.season, wins: winterStore.wins, subs: winterStore.subs, matches: winterStore.matches, rewarded: winterStore.rewarded, snow: winterStore.snow, countdown: winterCountdown() }; },
  winterProgress, winterMatchEnd, renderWinterPanel,
  setWinter(patch: Partial<WinterStore>) { Object.assign(winterStore, patch); saveWinter(); winterCheckReward(); renderWinterPanel(); return { ...winterStore }; },
  get recentOpps() { return loadRecentOpps(); },
  recordRecentOpp, onlinePrecheck, haptic,
  /* Round 22 hooks */
  get rival() { return { ...rival, habits: { ...rival.habits }, taunt: rivalTaunt(), weeklyReady: rivalWeeklyReady(), rivalMatch }; },
  renderRivalPanel, startRivalMatch, rivalLearn, openShrine, renderShrine,
  get style() { return { score: styleState.score, best: styleState.best, grade: styleState.grade, bestGrade: styleState.bestGrade, xpBonus: styleXpBonus() }; },
  styleHitTest() { if (player && enemy) { styleHit('water', false, enemy, true, false); styleHit('fire', true, enemy, false, true); styleHit('metal', false, enemy, true, false); } return { ...styleState, moves: [...styleState.moves] }; },
  setLang, applyLang, get lang() { return settings.lang; },
  version: GAME_VERSION, bootMs: Math.round(performance.now() - BOOT_AT), renderQuickRow, maybeShowWhatsNew,
  /* Round 12 performance audit hook: renderer.info after a rendered frame */
  perf() {
    renderFrame();
    const i = renderer.info;
    let meshes = 0, visibleMeshes = 0;
    scene.traverse(o => { if ((o as THREE.Mesh).isMesh) { meshes++; if (o.visible) visibleMeshes++; } });
    return { calls: i.render.calls, triangles: i.render.triangles, points: i.render.points, lines: i.render.lines,
      geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs?.length ?? 0, meshes, visibleMeshes,
      merge: { ...perfMergeStats } };
  },
};
