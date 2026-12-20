# Changelog — أسطورة العناصر / Elemental Legends

## v3.2.0 — Round 22 (2026-12-20): rival, shrine, style rank, hazards, English
- **Rival system «منافسك اللدود»:** a named AI rival who counters your
  favourite element (ليان موجة الظل / كاين قلب الجبل / زارا لهب الغضب /
  رين عاصفة الصمت / نورا حارسة الصدى), remembers your habits across
  matches (light/projectile/block/dash/heavy/special/sub, decaying),
  taunts you about your most-used habit, and adapts in the rival match
  (blocks light spam, dashes through projectiles, pressures turtles).
  Rival level rises after every defeat (difficulty scales normal→hard→
  master), weekly rival match with XP/mastery reward, rematches always
  open, record + taunt shown in select. Local only (`el-rival-v1`,
  profile-isolated).
- **Elemental shrine hub «معبد العناصر»:** light interactive menu scene
  from select — five element statues with halos/pedestals/ambient dust,
  tap for lore, your mastery level/title and combo-trial progress,
  shortcuts to that element's trials or a duel with it (spirit lock
  respected).
- **Combo creativity style rank:** D→C→B→A→S→SS→SSS graded live inside
  combos (move variety, elemental reactions, air juggles, wall/edge
  pressure, counter-hits), shown slim in the top-corner combo box only
  (minimal fight text untouched, hidden in hidden mode), end-screen
  style grade + XP bonus up to +60 for SSS.
- **Arena hazards editor:** hazard type (auto / none / lava / ember /
  gusts / storm) + intensity slider 30–200% in the arena editor,
  saved in presets and EL16 share codes (old codes still parse),
  applies in duel/versus/training with fair telegraphs for both
  fighters; "none" also silences built-in lava/gust hazards.
- **English toggle:** settings language Arabic (default) / English,
  persisted per profile, clean RTL↔LTR switch. UI surfaces translate
  via a strings dictionary (hero, select, modes, arenas, settings,
  editor, shrine/rival chrome); long story dialogue, lore prose and
  some dynamic composite lines stay Arabic — disclosed, not hidden.
- Fullscreen-landscape on match start, minimal fight text, audio
  balance, quality floors and online protocol untouched. 2v2 still
  gated on Amine's controls verdict; leaderboard still needs a backend
  decision; spectator still needs protocol redesign; real two-phone
  online still unproven.

## v3.1.0 — Round 21 (2026-12-20): profiles, frame lab, winter event, lobby quality, haptics
- **Multiple local profiles**: 3 save slots on the hero screen with drawn
  element emblems, names (rename), level per slot; each slot snapshots all
  `el-*` keys (progress/rank/history/settings fully isolated), switch
  saves current + applies target + reloads; per-profile export/import
  (EL18 code) and delete with confirm. Profiles meta excluded from save
  export so codes never nest.
- **Training frame-data lab**: Arabic table per element (startup/active/
  recovery-cooldown/damage/energy from the game's own cast values),
  record your input sequence in training and the dummy plays it back on
  you with original timing, hitbox (hand sphere while casting) / hurtbox
  (capsule) wireframe toggle — training only.
- **Winter seasonal event (Dec–Jan, date-aware)**: snow arena variant
  toggle (snow accumulation discs + falling snow, all arenas), event
  missions (3 wins / 5 sub-bends / 6 matches), countdown to Feb 1,
  exclusive «الشتوية» outfit+aura skin (variant 10) + 250 XP, auto-off
  after season with the reward kept forever.
- **Online lobby quality**: recent opponents list (code/element/result,
  one-tap rejoin), last hosted room code reuse, staged Arabic ICE
  pre-check (STUN srflx + TURN relay reachability before creating a
  room). Spectator link honestly skipped: host-authoritative protocol is
  exactly one peer connection; spectator needs a multi-connection host
  redesign that risks the proven 1v1 path — noted in the lobby UI.
- **Haptics depth**: distinct vibration patterns for light/heavy hit,
  block, parry, KO and ultimate; intensity slider (0 = off) in settings
  with test buzz; gamepad rumble follows the same patterns.

## v3.0.0 — Round 20 milestone (2026-12-20): full audit, grouped menu, credits, balance
- **Full mode-matrix audit (headless):** duel, local 2P, story chapters
  1–4, daily, weekly, survival, boss rush, tower, training, co-op boss,
  combo trials, tournament, plus rank panel, arena editor, replay
  library, photo mode and demo/attract — every mode reached `fight`
  (or its surface) with **0 console errors**. Fixes from the audit:
  hero chips + OG description still said "9 arenas" (now 10, five
  elements, 4-chapter story, tower/fusion chips); the resume card was
  hidden when the last mode was duel (now always shows the last mode).
  No dead-ends or overlaps found; portrait 390×844 and landscape
  844×390 clip checks pass (no element crosses the viewport edge).
- **Menu coherence:** the 13 modes are grouped — قتال (duel/2P/co-op/
  tournament), قصة, تحديات (daily/weekly/survival/boss rush/tower),
  أونلاين, تدريب (training/trials) — same pill behaviour, grouped
  capsules with gold labels. **Quick play** button (your element +
  difficulty, random foe/arena, fullscreen landscape as usual) and a
  **last-mode resume card** (shows tower floor / unfinished tournament
  when present, tap selects that mode).
- **Credits/about + what's-new:** «عن اللعبة» screen — version 3.0.0,
  Ara 3D Gen / MakeHuman CC0 model credit (spirit = material variant
  disclosed), Cairo OFL, Three.js/Vite, controls summary. A one-time
  «ما الجديد في 3.0؟» card on first entering select after the update
  (persisted `el-seen-v30`, never repeats).
- **Performance audit 2:** select screen 131 draw calls / ~52k triangles
  headless (merged static decor: 554→201 meshes); main bundle ~1.02 MB
  (293 KB gzip) + PeerJS chunk (~117 KB) already lazy-loaded only for
  online; models 1.5–2.0 MB each, only the fighters in the match load,
  SW cache-first after first visit. Hidden mode panels already skip
  rendering; quality floors and dynamic resolution untouched. Headless
  startup ~12.4 s under SwiftShader is not a phone number.
- **Balance pass (small, data-driven):** easy AI gentler (dmg 0.72→0.68,
  aggression 0.42→0.38, react 0.85→0.90) for onboarding; normal block
  0.26→0.24 / dmg 0.92→0.90; master slightly less of a wall (block
  0.58→0.55, dmg 1.22→1.18, react 0.20→0.22) — hard/master stay the
  challenge, they just stop feeling unfair. Fusion finisher trimmed
  (eruptions 13→11.5, volley 5.6→5.0, sub cooldown cost 9→10s) since
  it was deleting most of a health bar for one button. Tower scaling
  softened (dmg +3.8%/floor, HP +6%/floor capped +105%) and boss-rush
  scaling softened (dmg +7.5%/stage, HP +11%/stage) so late floors/
  stages are hard, not stat walls.
- Fullscreen-landscape on match start, minimal fight text, audio
  balance, quality floors and online protocol untouched. 2v2 still
  gated on Amine's controls verdict; leaderboard still needs a backend
  decision; real two-phone online still unproven.

## v2.9.0 — Round 19 (2026-12-20): endless tower, fusion ultimates, photo poses, battery saver, match analytics
- **Endless tower «برج العناصر»:** floors escalate foe element, arena,
  difficulty (normal→hard→master) and a rotating floor modifier (energy
  surge / tower wind / telegraphed fire circles); every 5th floor is a
  boss with phase 2. Clearing a boss drafts a boon and sets a checkpoint;
  carried HP heals +30% between floors. The climb (floor, carried HP,
  boons, run modifier) persists in `el-tower-v1` and resumes from the
  select panel or the start button; falling returns you to the checkpoint.
  Floor records in select/stats.
- **Fusion ultimates:** when energy is full AND sub-bending is off
  cooldown, the ultimate button (pulsing gold, slim top-strip prompt)
  unleashes a fusion finisher named for the element pair (انفجار البخار
  الأعظم، طوفان الطين الملكي، إعصار اللهب الجهنمي، لهب الروح الأبدي…)
  costing both — all energy plus the sub-bending cooldown. Five
  telegraphed alternating-element eruption circles + a 9-shot alternating
  volley. AI fuses rarely on hard/master. Online-compatible: guests still
  send the plain `ult` action, the host resolves fusion — no new message
  type, old clients safe.
- **Photo mode poses:** victory / bending stance / meditation / duel
  face-off presets stage both fighters (original spots restored on exit),
  a fake depth-of-field vignette toggle burned into the capture, and
  capture now opens the system share sheet with the PNG when available
  (download fallback). Clean capture, no stickers/HUD.
- **Battery/thermal saver:** one-tap settings preset — 30fps cap, bloom
  off, particles at 45% — persisted, shown in the FPS counter; sustained
  thermal-style frame drops on touch devices suggest it once per session
  via toast, never force it. Quality floors untouched when off.
- **Match history analytics:** last 50 results persisted (`el-history-v1`);
  stats screen gains win-rate bars per element/arena/mode, a nemesis
  element callout, a best-combo trend chart (canvas) and the last 8
  results, all Arabic.
- Fullscreen-landscape on match start, minimal fight text, audio balance,
  quality floors and online protocol untouched. 2v2 still gated on
  Amine's controls verdict; leaderboard still needs a backend decision.


## v2.8.0 — Round 18 (2026-12-20): story epilogue, red-wind canyon, save export/import, readability pass, fighter barks
- **Story chapter 4 epilogue «ما بعد التوازن»:** unlocks after chapter 3;
  spirit guardian + two rematch masters + boss rematch with the new
  «صدى التوازن» echo modifier (telegraphed spirit circles) in the new
  canyon, boss phase 3 kept, harder scaling (dmg 1.58 boss / HP 1.38),
  new dialogue, persisted ch4Best/ch4Done, first-clear reward +200 XP /
  +80 mastery and the completion title «حارس ما بعد التوازن» shown in
  chapter info, end screen and stats.
- **10th arena «وادي الرياح الحمراء»:** sunset strata canyon walls, natural
  wind-arch landmark with ember orb, prayer flags, dead trees, red sand;
  air+fire synergy, wind soundscape, fair telegraphed gusts (warning line
  with direction, then a push on both fighters), shared destructible
  crates/pillars, explorer achievement now 10 arenas. In select/random/
  daily pools and the arena editor.
- **Save export/import (local only):** settings panel exports all progress
  (profile/story/mastery/settings/cosmetics/loadouts/presets/…) as a
  checksummed EL18- code (copy) or JSON file download; import from code or
  file validates prefix/version/keys/size/checksum and confirms before
  overwriting, then reloads; reset progress needs a double confirm.
- **Colorblind + readability pass:** element color palettes for
  deuteranopia/protanopia/tritanopia (Okabe-Ito based; shapes+names still
  carry identity) applied to cards/HUD/VS/matchup, high-contrast HUD
  option, larger damage numbers option (minimal fight text stays the
  default), reduce-motion option (no intro sweep/turntable spin, damped
  shake, CSS motion cut). All persisted.
- **Fighter voice/barks:** per-element procedural formant barks — exertion
  on heavy/special/ultimate, hurt on heavy hits (replaces generic grunt),
  victory on KO — each element its own pitch/formant, separate volume
  slider, bark captions toggle reusing the slim caption line, per-fighter
  + global cooldowns so they never spam; audio balance untouched.
- Fullscreen-landscape on match start, minimal fight text, quality floors
  and online protocol untouched. 2v2 still gated on Amine's controls
  verdict; leaderboard still needs a backend decision.

## v2.7.0 — Round 17 (2026-12-20): co-op boss, replay library, weekly event, graphics pass, guided first fight
- **Local co-op boss «تعاون ضد زعيم»:** 2 players on one device (P1 touch/
  WASD/pad 1, P2 arrows+digits/pad 2) together vs سيد العناصر الأربعة at
  the night temple — shared boss HP bar (2.7x), boss phases 2 (50%) and 3
  (25%) with combined-element barrage, boss commits to a target then
  re-picks, ally HUD bar, side camera framing all three. Downed teammate
  is reviveable: stand close to channel ~1.9s within a 20s bleed-out,
  revives at 40% HP; both down = defeat. Rewards both players (XP +
  mastery for both elements), coop wins persisted.
- **Replay library:** last 10 match highlights auto-saved (state-lite,
  compact) with result/arena/date/best-combo star, play/delete from the
  select screen; playback loads the right fighters/arena and returns to
  the library.
- **Weekly event «حدث الأسبوع»:** ISO-week seeded ruleset — one element
  banned (auto-switch with notice), one boosted (+20% player damage),
  fixed arena + gauntlet modifier + hard master, event panel with
  countdown to Monday, one-time weekly completion reward (+150 XP,
  +60 mastery).
- **Graphics pass:** woven cloth bump/roughness variation + soft sheen,
  warmer fake-subsurface skin, stronger hair sheen, per-arena floor gloss
  (wet/ice/spirit floors reflect, dry stone matte), tighter contact
  shadow core. No new draw calls (205 calls headless, same budget);
  v1.9 quality floors untouched.
- **Guided first fight:** first run replaces the text tutorial with a
  60-second in-fight guide (move → light → block → special), slim top
  strip, skippable, foe waits while you learn, never KOs you, +30 XP.
  Fullscreen-landscape on match start, minimal fight text, audio balance
  and online protocol untouched.

## v2.6.0 — Round 16 (2026-12-20): fullscreen landscape on match start, local ranked ladder, loadout variants, arena editor, demo mode, input feel
- **Fullscreen landscape on match start (Amine's order):** the start/ready
  tap requests fullscreen then locks landscape orientation for every mode
  (duel/versus/story/daily/survival/boss rush/tournament/trials/training/
  2P/online; online auto-start retries on the next tap if the gesture
  chain is lost). Failure never blocks the match; one slim «دوّر التيليفون
  للأفقي» hint per session if rejected in portrait. Returning to the menu
  exits fullscreen + unlocks; rematch/stage transitions keep landscape.
  Settings toggle «ملء الشاشة الأفقي عند بدء المباراة» (default on,
  persisted). Resize/orientation/fullscreen changes re-fit renderer, HUD
  and buttons to the landscape size.
- **Local ranked ladder «سلم التصنيف»:** divisions برونزي→فضي→ذهبي→بلاتيني→
  ماسي→سيد→أسطوري vs the AI (local only — no fake online leaderboard).
  Points scale with difficulty, master personality strength and custom-AI
  sliders; crossing into a division requires a promotion series (win 2
  before losing 2); monthly season soft-resets to 40% with an XP reward.
  Rank shown on hero/select profile bar, rank panel with division ladder,
  VS screen and stats; persisted in profile.
- **Move loadout variants A/B:** per element choose special variant and
  sub-bending variant. A = classic; B = faster/cheaper (special 24 energy,
  sub 38) but weaker (0.78x/0.8x damage, longer special cooldown) —
  balanced tradeoffs, unlocked by mastery (special lvl 3, sub lvl 5),
  select UI + move-list names, AI uses B on hard/master, online payload
  carries loadout with A fallback for old clients (protocol compatible).
- **Arena editor lite:** base arena + toggles for pillars/pool/crates,
  weather (auto/calm/storm) and time-of-day (auto/day/sunset/night),
  3 saved presets, shareable EL16- preset code (copy/import), applies in
  versus + training.
- **Spectator demo mode:** AI vs AI attract mode from the hero (button +
  30s idle auto-start), cinematic orbiting camera, minimal text (HUD
  hidden, one exit pill), tap/Esc to exit, endless rotating matchups,
  never touches progression/rank.
- **Input latency/feel pass:** buffered actions cancel the cast tail
  earlier (0.12s), buffer window 0.38s, coyote time 0.16s, touch buttons
  show instant pressed visual + haptic on pointerdown, input-to-action
  latency measured and shown in the FPS counter. Minimal fight text,
  audio balance and quality floors untouched.


## v2.5.0 — Round 15 (2026-12-20): fifth element «الروح», boss rush, gauntlet modifiers, arena interaction
- **Playable spirit element «الروح» (unlockable):** finish story chapter 1
  or reach profile level 5; locked select card shows the unlock hint and
  cannot be picked. Reuses the Oracle realistic model with a spirit
  material variant (violet emissive, pale skin tint, halo ring + orbiting
  orbs) — no new download, disclosed. Own light (شرارة الروح), heavy
  purifying wave (موجة التطهير), special astral chains (سلاسل الأرواح),
  sub-bending spirit projection (إسقاط الروح: ghost teleport behind the
  foe + strike), ultimate «تجلي الروح». Neutral in the advantage cycle;
  unique purify reaction strips wet/burn/slow and drains energy. AI
  personality «الحارس الصامت», mastery/trials (30 total)/outfits/
  cosmetics/ending (5 total)/stats integrated. Online: spirit travels in
  the existing element payloads plus a version field; spirit vs an old
  client is blocked with an Arabic update hint instead of crashing it.
- **Boss rush «سباق الزعماء»:** 6 sequential stages (four masters, the
  Silent Guardian spirit boss with phase 2, then سيد العناصر الأربعة),
  single round each, HP carried with +30% partial heal between stages,
  run timer, records (best stage, clears, fastest clear), XP/mastery per
  stage + completion bonus.
- **Gauntlet modifier draft:** before boss rush and survival, pick 1 of 3
  run modifiers (glass cannon +40% dmg/−25% HP, vampire hits, energy
  flood ×2.2 regen, swift +22% speed, iron −20% damage taken), kept for
  the whole run and shown in VS/toasts.
- **Arena interaction depth:** 4 breakable pillars per arena collapse with
  debris + dust (pooled particles, respawn each round, collision until
  fallen); in-arena water pool on balance/water/falls slows movement to
  70% with splash steps/rings/sound; volcano lava cracks telegraph fair
  eruptions threatening both fighters equally (story burning modifier
  unchanged). Minimal fight text, audio balance and quality floors kept.

## v2.4.0 — Round 14 (2026-12-20): customization, tournament, custom AI, living weather, share card
- **Fighter customization lite:** per-element hair tint (9 swatches), cloth
  accent colour (9 swatches), accessory variant (original / hidden / gold /
  glowing) and aura intensity slider — selectable in select, previewed live
  on the showcase, persisted per element, applied in every mode. Online
  sends the choices in the lobby/hello/start/repick payloads; old clients
  ignore the extra fields (protocol compatible), received values validated.
- **Local tournament bracket:** 4 or 8 entrants, single elimination with a
  visual bracket screen (quarterfinals/semifinals/final). AI kind: Amine +
  AI masters, AI-vs-AI matches simulate instantly; hotseat kind: named
  humans on one device with local-2P controls. Champion card + XP bonus
  (140/220), persisted mid-tournament for resume after reload.
- **Custom AI sliders (duel + training):** aggression, defense, skill use,
  reaction speed (30–180%) with presets هادئ/متوازن/شرس + custom, persisted.
  Balanced = exactly the previous behaviour (all ×1).
- **Dynamic weather evolution:** arena weather intensifies round by round,
  peaks into storms with lightning flashes (flash slider + reduce-flash
  respected, thunder rumble), then clears; rain/snow leave cheap pooled
  puddle/snow accumulation discs that grow and fade. Particle counts scale
  with weather level and quality tier; v1.9 quality floors untouched.
- **Replay/end share card:** PNG result card (fighters, score, best combo,
  damage, accuracy, arena, date) generated on canvas — Web Share with the
  file when available, download otherwise; preview shown on the end screen.

## v2.3.0 — Round 13 (2026-12-20): seasonal modifiers, sky/landmark polish, story ch.3, combo trials, online polish
- **Seasonal daily modifiers:** date-seeded by month pool (storm wind pushes,
  ember rain telegraphed eruptions, moon tide energy regen, sand wind
  projectile drag + gusts, frost slippery ground, spring petals centre
  heal), shown in select + daily matchup/VS, weather particles + slim
  announce, +30 XP bonus on top of the daily reward.
- **Sky & hero-prop polish:** second cloud layer + horizon glow + moon disc
  in the sky shader, instanced distant mountain + temple-spire silhouette
  depth layers (2 draw calls, quality-scaled counts, tinted per arena), one
  hero landmark gate with glowing orb/ring behind every arena, tinted to
  the arena accent. v1.9 quality floors untouched.
- **Story chapter 3 «الخاتمة»:** unlocks after chapter 2; 3 master stages
  (library/falls/spirit, storm/surge/burning modifiers, master difficulty,
  harder scaling) + true boss at the night temple with **phase 3 at 25% HP**:
  five telegraphed combined-element barrage circles (water/earth/fire/air),
  faster reactions, higher damage, new dialogue, persisted ch3Best/ch3Done,
  ending variant.
- **Combo trials mode «تجارب كومبو»:** 6 trials per element (24 total)
  teaching chains, sub-bending, dash punish, elemental reactions, 6-hit
  combos, jump finishers; input sequence shown in a slim top bar (never
  over the opponent, hidden with fight-text «مخفية»), standing dummy with
  HP refill, 45s timer, one-time XP + mastery rewards persisted, stats row.
- **Online polish (protocol-compatible):** connection-quality history
  (label + average + sparkline bars in lobby line and ping pill), rematch
  element/arena re-pick from the end screen (guest arena request applied by
  host; old clients ignore the new message type), quick emote wheel with 6
  drawn icons shown in the safe top strip, rate-limited both ways.
  Real two-phone WebRTC still unproven — experimental until Amine tests.

## v2.2.0 — Round 12 (2026-12-20): story ch.2, missions, boons, a11y, minimal fight text, audio pass 2, perf audit
- **Fight text decisively minimal (Amine repeat complaint):** default
  «نصوص القتال: مصغّرة» — one slim 11.5px transparent line at the very top
  edge, announce/prompt never stack, combo inline at the top corner, damage
  numbers 11/14px above the head and gone in 0.52s, toasts deferred until
  round end/select (never mid-fight), compact names/timer, portrait camera
  framing raised so fighters sit middle-lower and the HUD zone stays sky.
  Settings: مصغّرة (default) / كاملة (old look) / مخفية (health bars only),
  persisted. Measured overlay boxes portrait + landscape in verification.
- **Audio pass 2 (Amine: sounds need fixing):** warmth lowpass + sane
  limiter on the whole SFX bus, music routed through the limiter and
  ducked under big SFX/KO, lower default music/ambient (existing saves
  migrated once), high-frequency hiss tamed (noise/crack caps), per-element
  realism (liquid water body, glassy ice, deep earth, controlled metal,
  balanced fire, lightning rumble tail, soft air), announcer triangle
  formants + warm body (less robotic), pitch/velocity variation, same-kind
  caps + voice-stealing priority, distance attenuation + pan. Offline
  peak/RMS audit before/after, no clipping. Still synth, not recordings —
  Amine's ears are the verdict.
- **Story chapter 2 «العودة»:** unlocks after chapter 1 (or any ending);
  rematch masters in altered order with new dialogue, per-stage modifiers
  (low-gravity air temple, burning arena eruptions, storm wind pushes,
  energy surge), harder scaling, chapter select with progress + modifier
  info, persisted ch2Best/ch2Done, ending variant line.
- **Daily missions + weekly challenge:** 3 date-seeded missions + 1 weekly
  (win with element X, sub-bending, perfect parries, combo, reactions,
  daily/survival/story), XP + mastery rewards auto-claimed, streak counter,
  missions panel in select + hero line, stats rows.
- **Survival depth:** boss wave every 5 (scaled HP/damage, phase 2),
  between-wave choice of 3 boons from 6 (heal/damage/speed/energy/max-HP/
  stamina), carried HP (boon + 35% heal, no silent full reset), survival
  best persisted + stats.
- **Animation blending polish:** crossfades by action class (loco 0.24s,
  run-to-stop 0.30–0.38s, hits 0.06s), locomotion speed-matched playback
  with run/walk hysteresis (no popping), turn-in-place lean, landing
  squash/recovery by fall speed, hit-dip + direction/height flinch variety,
  block shake. No new clips — blending/procedural only.
- **Accessibility pass 2:** colorblind-safe element shapes + names
  (● ماء ▲ أرض ◆ نار ■ هواء) on cards/HUD/advantage/missions, announcer
  captions, hold-vs-toggle block, screen-shake slider, flash-intensity
  slider, larger touch targets (pills ≥40px, share ≥44px, system ≥40px).
- **Performance audit:** static decor merged by root/material/shadow/
  quadrant bucket (animated bits, crates, crystals, ponds, ground, instanced
  detail excluded), three 1024 overlay noise textures → 512. Draw calls,
  triangles, meshes and bundle measured before/after in the round report;
  v1.9 quality floors untouched.
- Service worker v13. Lock-on, FF buttons + drag layout, gamepad, v1.9
  quality, hero, VS/reactions/personalities/XP, 2P/training/tech/boss/
  mastery, online, endings/replay/arenas/outfits/photo untouched.
  2v2 still gated on Amine's controls verdict; leaderboard still needs a
  backend decision.

## v2.1.0 — Round 11 (2026-12-20): endings, replay ghost, 2 arenas, outfits, photo upgrade
- **Arcade endings:** finishing the story ladder with each element now plays
  an original Arabic ending sequence (3 illustrated cards per element —
  emblem, gradient composition, earned title, match stats, progress dots),
  skippable, then the victory screen. Endings seen (x/4) persist in the
  profile and show in the stats screen.
- **Replay ghost:** state-lite ring buffer (15 Hz positions/facing/HP/anim
  names, ~50 s cap, no video files) records every round. «إعادة لحظة الحسم»
  on the end screen replays the final seconds/KO with a cinematic orbit +
  push-in camera, slow-motion toggle and restart; training keeps the
  best-combo clip («إعادة أفضل كومبو» in the training bar) and restores
  positions on exit.
- **Two new arenas (9 total):** «مكتبة الرمال» desert library ruins —
  sand overlay, dunes, broken columns, bookshelves with instanced book
  spines (1 draw call), giant open-book monument, floating pages, sand
  weather, earth+air synergy; «شلالات القمر» moonlit waterfall — twin
  falls + mist, moon glint pool, wet rocks, glowing plants, firefly orbs,
  light rain, water synergy. Both: full collision (shared crates/platforms),
  destructibles, per-arena grade/fog/rim, soundscapes, select cards, in the
  random + daily pools; explorer achievement now 9 arenas.
- **Outfit colorways:** per-element alternate outfits unlockable by mastery
  (dawn colorway at mastery 2, legend colorway at mastery 5 — e.g. water
  «فجر الشلال»/«أسطورة المدّ»), selectable in select next to auras,
  persisted with validation, distinct denser gold-thread cloth trim texture.
- **Character polish:** warmer skin subsurface-ish glow, hair sheen with
  faint element tint, wet eye shine, per-element accessories (water droplet
  circlet, earth stone shoulder guards, fire ember crest, air side fins;
  gold when wearing a colorway), idle breathing + weight-shift micro-motion,
  scarf cloth physics-lite (travelling segment wave, speed-reactive).
- **Photo mode upgrade:** free camera orbit (drag), pinch/wheel zoom,
  gentle auto-orbit until touched, 6 element grade filters (طبيعي/ماء/أرض/
  نار/هواء/ليل) applied live and baked into the capture, «التقط PNG»
  downloads a full-resolution PNG, clean UI (only the photo bar), exit
  returns to pause. (Before: fixed slow orbit, tap anywhere exited.)
- Service worker v12. Lock-on, FF buttons + drag layout, gamepad, v1.9
  quality, hero/SFX/text-off-opponent, VS/reactions/personalities/XP,
  2P/training/tech/boss/mastery, online lobby/TURN/sync untouched.
  2v2 still gated on Amine's controls verdict. Honest limits: replay is
  state-lite (no projectiles/effects re-simulation, anim names only);
  endings are illustrated cards, not cutscene video.

## v2.0.0 — Round 10 (2026-12-20): online 1v1 room-code (experimental)
- **«أونلاين» mode:** create a room → 6-char code + invite link
  (`?room=CODE`, copy/share buttons); join by code or pasted link (invite
  link pre-fills and opens the lobby). Host picks the arena, each player
  picks their own element (mirror allowed), ready states on both sides,
  VS screen, best-of-3, rematch only by mutual consent, leave/disconnect
  handling with Arabic messages, ping pill in the fight HUD.
- **TURN from day one (shooter lesson):** direct phone-to-phone WebRTC
  failed on Moroccan mobile CGNAT, so ICE includes OpenRelay TURN on
  80/443 over UDP, TCP and TLS (looks like web traffic) + PeerJS TURN +
  4 STUN. Staged Arabic connection status (signalling → room found →
  connecting direct/relay → connected), small diagnostics line
  (ICE state + candidate types), auto-retry with a fresh connection,
  12s signalling / 15-20s ICE deadlines, room code stays alive and is
  recreated with the same code if the host tab returns from background,
  wake-lock + "keep this page open" warning.
- **Sync model:** host-authoritative — guest sends inputs (move vector,
  block, actions incl. defensive tech) at 20 Hz, host simulates both
  fighters (remote input drives the enemy exactly like local P2) and
  streams 20 Hz snapshots (positions/facing/HP/energy/stamina/anim/
  status flags/combo/projectiles/phase/round/timer/wins). Guest
  interpolates both fighters, prediction-lites its own, renders
  visual-only projectiles, HP-drop hit feedback, KO/end screens from
  authoritative phase. Touch, keyboard and gamepad all work online;
  quality/perf settings stay local per device. Pause disabled online.
- **Honest limits:** experimental until Amine's real two-phone test;
  delay-based sync (no rollback), host advantage exists, no ranked or
  anti-cheat claims. Headless two-page test (BroadcastChannel transport
  shim, VM blocks PeerJS cloud/UDP): room created, guest joined,
  both ready, fight started both sides, snapshots/inputs flowing,
  ping measured, guest position mirrored on host, 0 console errors.
- Service worker v11. Lock-on, FF buttons + drag layout, gamepad,
  quality/perf, hero/SFX/text-off-opponent, VS/reactions/2P/training/
  boss/mastery untouched.


## v1.9.0 — Round 9 (2026-12-20): local 2P, training depth, defensive tech, boss phase 2, mastery, announcer
- **Local 2P versus (same device):** new «لاعبان» mode — P2 element select
  (mirror/random allowed), split control hints on select/VS/HUD, fair side
  camera perpendicular to the fighters' axis with midpoint framing (neither
  side advantaged, no flips), best-of-3, P1/P2 names + winner screen.
  P1: WASD + J/K/I/L/Shift/Space/U or gamepad 1. P2: arrows + 1 light,
  2 heavy, 3 special, 4 Avatar State, 0 block, Enter jump, Right Shift
  dash — or a second gamepad (auto-assigned P2, toast on connect).
  Touch single-player unchanged. Versus damage is symmetric (no AI scaling).
- **Training depth:** dummy settings panel (stand / always-block / AI /
  counter-attack / jump), infinite energy+stamina toggle, damage-numbers
  toggle, reset-positions button (HUD bar + panel), live frame-ish info
  strip: last hit damage, combo damage total, last move name. Combo
  counter now shows combo damage in every mode. Training never KOs the
  player; counter dummy deals reduced damage.
- **Defensive tech:** wake-up quick rise (jump/light) and roll (dash) with
  i-frames after knockdowns; air-tech recovery (jump/dash while juggled,
  15 stamina); throw-break window with safe-strip prompt (light/block);
  guard crush — blocking under pressure until stamina breaks stuns you
  open (block dummy exempt). AI uses all of it; tutorial/move-list entries.
- **Boss phase 2:** «سيد العناصر الأربعة» at 50% HP transforms — dialogue
  line, rainbow-cycling aura + orbiters + glowing eyes, faster reactions,
  +damage, light attacks cycle elements, and a telegraphed elemental
  barrage (3 warning circles, element rotates water→earth→fire→air).
  Resets each round.
- **Per-element mastery + titles:** mastery XP per element from playing/
  winning (match, story stage, versus), 10 levels with titles
  (طالب → مسخّر → خبير → سيد → أسطورة + element) on select cards with
  progress bars, VS role line, and stats screen; mastery level 3 unlocks
  the prismatic «إتقان» aura.
- **Announcer stingers + hit reactions:** procedural formant-voice synth
  (no recorded voice) for round / fight / KO / combo milestones (5/10/15/20)
  / boss phase, plus hurt grunts on heavy hits. Fighters now flinch-lean
  away from the blow direction (side/height read).
- **Graphics quality rebalance (Amine: «quality ty7a bzf»):** the v1.6 lag
  fix had over-corrected — auto started balanced, DPR cap 1.3, dynamic
  resolution could crater to 58% (~0.75× CSS pixels, very soft). Now auto
  aims HIGH and steps down gently (−8%, 2-window hysteresis, floors
  85/80/70%) only on sustained low FPS, and steps back up. DPR caps
  1.15/1.75/2.25 (أداء/متوازنة/عالية, visibly distinct, Arabic description
  each in settings), shadows 2048 high / 1024 balanced with tighter
  frustum + PCF-soft, MSAA render target so the bloom path keeps
  antialiasing, bloom at ¾ res, max anisotropy on ground + character
  textures, stronger env/rim contrast. FPS counter now shows effective
  DPR so Amine can report exact numbers.
- Service worker v10. Lock-on, FF buttons + drag layout, gamepad, v1.6 perf,
  v1.7 hero/SFX/text-off-opponent, v1.8 VS/reactions/personalities/XP
  untouched. Honest limits: 2P is same-screen only (online = R10
  experimental WebRTC); announcer is synth imitation, not a real voice.

## v1.8.0 — Round 8 (2026-12-20): AAA-push — cinematic, reactions, personalities, profile
Amine's order: keep developing without waiting until it reaches big-game
level; still missing a lot. New `ROADMAP.md` holds the honest gap audit vs
big fighting games + prioritized round queue (R9 local 2P/mastery, R10
online 1v1 prototype, R11+ 2v2/arcade/replay). Browser/Poco perf budget
still rules: pooled, quality-scaled, no AAA-parity claims.
- **Cinematic presentation:** VS screen before every match (split element
  panels, emblems, fighter names, enemy personality, arena + mode, VS badge,
  live face-off behind, slow camera sweep, skippable by tap/click/key/gamepad,
  HUD/touch hidden during it); round-intro camera sweep; KO slow-mo with
  camera push-in on the winner + victory-pose moment with ring/particles;
  select-screen title clipping at 720p height fixed (safe centering + compact
  short-height layout); showcase turntable (rotating element ring + orbiting
  element orbs around the preview fighter).
- **Combat depth — elemental reactions:** water/ice soaks (wet 4s, dripping
  tell); wet + lightning conducts (+45% dmg, longer stun, wet consumed);
  frozen + heavy = shatter (+60%); fire burns (DoT 3s, flame tell, can KO);
  fire on soaked = steam quench (55% dmg, extinguishes); air fans flames
  (+burn time); earth on wet = mud slow. Caps/diminishing returns throughout;
  move-list/tutorial entries added. Juggle air continuation with diminishing
  lift + combo damage scaling after 6 hits; wall/edge bounce once per combo
  (fast knockback rebounds for a juggle); counter-hit (+30%, gold flash) for
  catching a cast; perfect parry now rewards energy + stamina + brief
  slow-mo. Verified headless by state logs: wet-lightning 30.3 dmg/stun 1.05,
  shatter 17.6, steam 6.0, burn applied, reactions counted.
- **AI personalities + adaptation:** water = patient defender/zoner, earth =
  immovable mountain, fire = relentless aggressor, air = trickster (range,
  aggression, block, dash, jump, skill, strafe per master; shown on VS
  screen). Hard/master adapts to recent player habits: light spam → blocks
  more, projectile spam → dashes through, turtling → heavy/grab pressure,
  dash-in spam → holds block. AI plays reactions (lightning on wet, shatter
  frozen, fan burning) on hard/master.
- **Visual grade:** per-arena ACES exposure + fog near/far identity, rim/back
  light colored per arena, additive light shafts + drifting dust motes in
  temple arenas, instanced ground detail (280 pebbles, 170 grass/snow tufts
  recolored per arena, quality-scaled counts, 1 draw call each), skin/hair/
  eye/metal material sheen polish, FOV kick on dash + ultimate (reduced
  under reduce-flash).
- **Progression:** player profile level/XP (matches, wins, combo, daily,
  story stages award XP; level curve + titles), XP bar on hero + select,
  level-5 unlock «الهالة النجمية» starlight aura/outfit (in addition to
  win unlocks), persisted stats screen (matches/wins/losses/win-rate/best
  combo/reactions/favorite element/perfect parries) from select.
- Service worker v9. Lock-on, FF buttons + drag layout, gamepad, v1.6 perf
  fixes, v1.7 hero/SFX/text-off-opponent untouched.

## v1.7.0 — Round 7 (2026-12-20): hero header, realistic per-action SFX, fight text out of the way
- **Complete website header (Amine's order):** cinematic entry hero over the
  LIVE arena — your fighter and the opposing master face off in stance with a
  slow camera drift, NO HUD and NO control buttons in the background; drawn
  four-elements emblem (slow-rotating ring, respects reduce-flash/reduced
  motion), big «أسطورة العناصر / ELEMENTAL LEGENDS» title, Arabic description
  of the elemental world, feature chips, one big «العب» tap into the existing
  select flow (Enter/Space/gamepad too; settings gear stays reachable; foe
  model loads in the background so the header appears fast; returning to
  select after a match skips the hero). Desktop + portrait verified.
- **Head/meta to match:** Arabic world description in meta/OG/Twitter,
  og:locale/site_name/image size+alt; OG image regenerated from a clean hero
  gameplay shot (1200×630, no buttons/HUD, emblem+title+description);
  favicon/PWA icons regenerated from the same emblem; manifest description
  updated. Service worker v8.
- **Realistic per-action SFX (procedural WebAudio, no samples):** every
  effect now sounds like its material — water ball = liquid whoosh +
  droplets, splash impact, wave surge; rock throw rumble + gravel, stone
  slam + crumble, eruption, armor plates clacking; fireball whoosh +
  crackle, explosion boom, meteor scream; wind blade gust, vortex, vacuum
  suction; ice crystal cast/freeze/shatter; metal blade zing, clang, cable
  whip snap; lightning charge crackle → thunder crack + rumble; per-element
  dash/block tints, parry ring, flesh hit, grab/throw, jump/land,
  Avatar-State surge, KO boom, UI click/select/confirm, round-start drums +
  horn, win/lose stingers. Layered filtered pinkish noise (cached buffer,
  v1.6 no-realloc kept), resonant sweeps, crackle/droplet/partial generators,
  stereo pan by fighter side, voice cap, compressor limiter, existing
  SFX/music/ambient sliders + mute respected, unlock on first gesture.
  Verified headless: recipe trigger log in a real fight + OfflineAudioContext
  renders of 30 recipes (all non-silent, peaks 0.03–0.38, no clipping);
  gains rebalanced from those peaks. Cannot be heard headless — Amine's ears
  are the verdict; synth imitates, it is not recorded samples.
- **Fight text never covers the opponent (Amine's note):** in-fight
  announcements (move names, parry, warnings) moved from huge center-screen
  to a small semi-transparent pill in the top strip under the health bars;
  sub-bending prompt «خاص الآن = …» same safe strip; combo counter smaller
  top-right pill; achievement toast to the left margin under the sys buttons;
  damage numbers smaller/faster; update banner to top-right. Center-screen
  big text only pre-fight/round-end (round label, قاتل!, KO, map name).
  Portrait + landscape screenshot proof with all overlays active.
- Lock-on, FF buttons + drag layout, gamepad, v1.6 perf fixes untouched.

## v1.6.0 — Round 6 (2026-12-20): lag fixes, sub-bending combos, realistic effects
- **Lag/stutter (Amine's phone verdict: big lag sometimes) — diagnosis + fixes:**
  quality always started at max on phones (DPR up to 1.75, full-res bloom,
  1536px soft shadows) and auto-quality reacted only every 3.2s, dropping one
  tier; every explosion added a NEW point light (light-count change = shader
  recompile hitch) and every projectile/ring/spike allocated fresh
  geometry+material (GC spikes); the audio noise buffer was reallocated per
  sound; HUD did DOM writes + querySelectorAll ~12x/sec; effects compiled
  shaders on first use mid-fight.
  Fixes: touch devices start at balanced quality; dynamic resolution reacting
  every ~1.1s (resolution first, then tier, recovers with headroom); half-res
  bloom; shadow map 1024/512, PCF, updates throttled (every 2nd frame at
  balanced, off at perf); DPR caps 1.6/1.3/1.0; ALL projectiles/rings/spikes/
  tornadoes/explosions/debris/smoke/lightning pooled with shared
  geometry/materials; one persistent pooled flash light (constant light
  count); cached audio noise buffer; HUD writes only on changed values;
  particle/debris counts scaled by quality; effect shaders pre-compiled
  during loading; settings: جودة الرسوميات (تلقائي/عالية/متوازنة/أداء) +
  optional تثبيت 30 إطاراً. Headless SwiftShader runs ~1fps regardless, so
  frame stats there cannot prove phone performance — Amine's retest decides.
- **Sub-bending combos** (خفيف ← خفيف ← خاص, forgiving 2s window, 45 energy,
  9s cooldown, on-screen prompt «خاص الآن = …!», move-list entries, new
  achievement; AI uses them on hard/master; blockable/dodgeable, diminishing
  returns on freeze/stun): Earth = تسخير الحديد metal blade volley + cable
  pull; Water = تسخير الجليد ice prison freeze 1.45s (breaks on damage,
  block resists); Fire = تسخير البرق charged lightning arc + 0.75s stun
  (dash/invuln dodges); Air = تسخير الفراغ vacuum sphere pull + drain.
- **More realistic effects (pooled, quality-scaled):** noise-shader layered
  flames + smoke wisps + embers; translucent water droplets with foam/splash;
  refractive-look ice crystals + frost; metallic PBR blades with sparks
  (environment lighting added); branching lightning arcs + scorch decal;
  rock debris chunks with gravity/bounce + dust clouds; vacuum distortion
  rings + spiralling leaves; unified impact flash/ring/debris per element.
- Service worker v7. Lock-on, buttons, gamepad untouched.

## v1.5.0 — Round 5 (2026-12-20): versus setup, robust loading, persistence
- **Explicit versus setup**: opponent selector (random / water / earth / fire / air,
  mirror matches allowed) for duel/training/survival; live matchup line under the
  options («سيد النار ضد سيدة الماء • أفضلية الخصم +25% • معبد التوازن • صعب»);
  opponent/difficulty/arena groups dim in story/daily where the mode decides.
- **Setup persistence**: element, opponent, difficulty, mode, arena and skin are
  saved (el-setup-v1) and restored on reload, validated (locked master/skins fall
  back safely). Story/daily no longer overwrite the player's chosen difficulty —
  effective difficulty is per-match, the pill keeps the player's pick.
- **Rematch = same matchup**: «مباراة أخرى» keeps the same opponent instead of
  silently re-rolling a random one (story «الخصم التالي» unchanged).
- **Robust model loading**: 3 attempts with backoff + Arabic retry status, real
  combined progress bar, 60s timeout, failed loads are evicted from cache (before:
  a rejected promise was cached forever and every retry instantly failed), and a
  failure screen with «حاول مجدداً» / «رجوع للاختيار» (before: first-load failure
  left the loading screen stuck forever; match-load failure auto-hid after 2.2s).
- **Service worker v6 bugfix**: immutable-asset fetch failures now return a clean
  504 instead of a rejected respondWith that left the model loader hanging with
  no error and no retry (found + verified headless with aborted model requests).
- **Robustness**: concurrent startMatch guard (double-tap/gamepad), pause blocked
  during story dialogue (it orphaned the dialogue promise), auto-pause when the
  tab is hidden mid-fight, settings values clamped on load, localStorage writes
  guarded (private mode), arena-synergy HUD label now uses the actual arena in
  story/daily, select-screen flex-shrink fix (start button was squeezed to 20px
  in portrait).
- **Verification**: build clean; headless smoke — chosen opponent honoured
  (fire vs water), matchup line correct, setup restored after reload, story does
  not clobber user difficulty, model-failure screen + retry recovery, portrait +
  desktop select screenshots, zero console errors. Lock-on/buttons/gamepad
  untouched (Amine's phone retest still pending; no 2v2).

## v1.4.0 — Round 4 (2026-12-20): cloth, story presentation, achievements, PWA/share
- **Cloth/fabric**: procedural woven textures with per-element trim motifs (water drop,
  earth diamond, fire flame, air swirl) + bump detail on outfits; skin/hair material polish;
  select screen shows next-unlock progress bar (wins toward next aura/outfit).
- **Story presentation**: Arabic intro dialogue cards before every master (original writing,
  next/skip), boss intro with slow cinematic camera orbit around «سيد العناصر الأربعة»,
  ending screen keeps stats + unlocks.
- **Achievements** (localStorage, toast + panel from select/settings, drawn SVG icons):
  first win, 10-combo, 10 perfect parries, Avatar-State KO, 3-day daily streak
  (streak tracking added), fight in all 7 arenas, finish story, survive to wave 5.
  Panel shows lifetime counters (parries, arenas visited, daily streak).
- **Arena polish**: balance banners get woven emblem texture + cloth wave animation;
  guardian statue eyes glow in the arena element's color (pulsing); water pools get
  animated sun-glow reflection discs; per-arena procedural soundscapes (waterfall noise,
  lava rumble, sky wind, spirit chimes, night hush) with «أجواء الساحة» volume slider.
- **Accessibility/settings**: reduce-flashes toggle, larger HUD text option, FPS counter
  toggle; element markers remain shape+color (colorblind-safe icons verified in HUD/cards).
- **Shareability/PWA**: «شارك اللعبة» button (Web Share API + copy-link fallback) on select
  and end screens; OG/Twitter meta with screenshot image; installable PWA manifest +
  drawn 192/512 icons + install prompt button; service worker v5 precaches the app shell
  (offline play verified headless) and shows «يوجد تحديث جديد» banner on new versions.
- **Robustness**: automated smoke passed — full story (4 dialogues + boss), daily win
  (streak 3 achievement), survival wave advance, achievements panel, portrait select/fight,
  offline reload via SW, zero console errors. Lock-on/buttons/gamepad/bloom/music untouched
  (Amine's phone retest of v1.1–v1.3 still pending).

## v1.3.0 — Round 3 (2026-12-20): half the download, spirit arena, daily challenge, weather
- **First-load size cut ~56%**: fighter GLBs Meshopt-compressed (gltf-transform, medium)
  15.7MB -> 6.9MB total (water 3.48->1.51, earth 3.36->1.59, fire 4.41->2.03,
  air 4.91->1.79MB); MeshoptDecoder wired in the loader, model URLs versioned (?v=4).
  Default first load (page+JS gzip+font+preview fighter) ~5.2MB -> ~2.8MB raw.
- **Caching**: vercel.json immutable cache headers for /models /fonts /assets +
  service-worker-lite (cache-first immutable assets, network-first page with offline
  fallback) so repeat visits and rematches cost ~0 data.
- **7th arena «عالم الأرواح»** (spirit world): teal/violet, floating islands, glowing
  portal ring, spirit orbs, rune ring; selectable + in the random pool.
- **Daily challenge mode**: deterministic date seed picks opponent/arena/modifier
  (harsher enemy / bonus starting energy / faster enemy), hard difficulty, first win
  of the day recorded.
- **Characters**: contact-shadow blob grounding (scales/fades with jump height),
  animated scarf tails, face/hair/eye material tuning, smoother animation blends
  (0.2s locomotion / 0.1s attacks), victory particle burst, two new outfit variants —
  «ليلية» night (12 wins) and «أرواح» spirit (16 wins).
- **Graphics**: guardian statues + hanging lanterns in every arena, ground impact
  decals (scorch/frost/cracks/swirl, pooled, fade out), projectile trail cones,
  per-arena weather (rain in water, ash in fire, petals in air, spirit motes,
  fireflies at night; quality-guarded), photo mode (pause menu, hides HUD, slow orbit).
- **Robustness**: portrait select screen scrolls (start button no longer clipped),
  smoke tests passed headless: story stages 1-3 auto-won, survival wave advance,
  daily seed deterministic, gamepad mapping mock (SHANWAN=PS), settings persistence,
  quality switching, zero console errors. 2v2 skipped this round: the engine/HUD/
  lock-on are built around one opponent and Amine has not retested v1.1/v1.2 yet —
  adding a second AI pair risks regressing the controls he just asked to fix.

## v1.2.0 — Round 2 (2026-12-20): gameplay depth, modes, music, night arena
- **New special skill per element** (I / خاص button / RB, 30 energy): water ice spikes
  (damage + slow), earth rock armor (55% damage reduction, 4s), fire meteor (telegraphed
  falling meteor, big AoE), air vortex lift (launch + pull + tornado).
- **Combo chains & melee**: light attacks chain — 3rd is a finisher projectile; at close
  range light becomes punch/kick and the 3rd hit grabs & throws the enemy.
- **Story ladder**: fight the 3 other masters then the Avatar boss «سيد العناصر الأربعة»
  (1.5x HP, all-elements ultimate barrage) in the night temple, escalating difficulty.
- **Survival mode**: endless waves, enemy scales each wave, player heals 35% between waves.
- **Night arena** «معبد الليل»: moon, stars, glowing crystals, brighter torches (6th arena,
  included in random).
- **Smarter AI**: uses special skills, dashes out of telegraphed eruptions, anti-turtle
  pressure when the player camps block.
- **Procedural music**: pentatonic flute-ish melody + drums + shaker + bass drone, intensity
  rises when health is low or Avatar State is active; round-start drum sting; music/SFX
  volume sliders actually wired.
- **Onboarding**: first-fight tutorial overlay, per-element move list (pause menu) with
  keyboard/touch/gamepad labels (PS/Xbox naming).
- **Match stats** on end screen: damage dealt, max combo, accuracy, fight time.
- **Unlock**: royal outfit variant at 8 wins. Showcase character enlarged on select screen;
  shield/armor bubble toned down; tornado rings subtler.

## v1.1.0 — Round 1 (2026-12-20): design, lock-on controls, gamepad, rendering
- **Graphic design**: self-hosted Cairo Arabic font; cinematic select screen (glass element
  cards with emblem rings, animated stat bars, ornament title, options panel, shining start
  button); showcase pedestal + element rim/key lights; HUD portraits, ghost (delayed) health
  bars, low-health pulse, damage vignette, pop announcements/combo; loading screen with
  element emblems + rotating tips; settings panel design system.
- **Lock-on controls (Amine's phone feedback)**: camera defaults to behind-player facing the
  enemy, both fighters framed, distance auto-adjusts with separation, lateral offset so the
  player doesn't block the enemy, damped tracking, manual drag = temporary offset that eases
  back after ~1.7s, camera collision pull-in at arena edge, gold lock marker over the enemy,
  player auto-faces enemy with strafe/backpedal animations, joystick up = toward enemy,
  double-tap joystick toward enemy = dash-in. Toggle «قفل على العدو» in settings.
- **Touch controls**: FF-style bigger thumb cluster (light 98px at thumb rest, heavy/block/
  jump/ult around it), bigger visible joystick, size/opacity sliders, drag-to-position layout
  editor saved in localStorage, camera sensitivity slider.
- **Gamepad (full)**: standard mapping polling, connect/disconnect Arabic toasts, left stick
  move / right stick camera, A jump, B/LT block, X light, Y heavy, LB dash, RB special,
  RT Avatar State, Start pause, Select mute, L3 lock-on toggle, R3 camera reset, D-pad menu
  navigation with visible focus + menu activation, settings section with pad name, live input
  test, deadzone slider, vibration toggle + dual-rumble on hits, PS/Xbox button naming,
  non-standard mapping handled gracefully.
- **Rendering**: bloom post-processing (perf-guarded, auto-off when quality drops), sky shader
  with sun glow + drifting cloud bands, flowing lava shader, animated water shader with foam,
  round soft particles (were squares), smoother trees/mountains, grounded crystals, trees
  hidden in fire/water arenas, explosion glow sprite + flash light.
- **Characters**: element headband + gem, chest sash, gold belt attached to bones; skin/hair/
  cloth roughness tuning.
- **Feel**: input buffering (0.3s) for skill taps, coyote-time jump.

## v1.0.0 — Launch (2026-12-20)
- 4 realistic MakeHuman CC0 fighters (20 animations each), 5 arenas with collision and
  destructibles, Avatar-State ultimate, combos, elemental advantage, parry, stamina,
  difficulty incl. Master, training, best-of-3, aura unlocks, procedural audio, haptics,
  auto-quality, mobile joystick + drawn SVG buttons. Live at elemental-legends.vercel.app.
