# Roadmap — أسطورة العناصر / Elemental Legends

Standing order (Amine, 2026-12-20): keep developing without waiting until it
reaches the level of big games; it is still missing a lot. This file is the
honest gap audit vs big fighting games and the prioritized round queue that
drives continuous rounds. Deploy only after build + screenshot verification,
report every round immediately.

**Honest frame:** this is a browser game that must run well on a Poco M8.
We push toward big-game *feel* (presentation, depth, polish) inside a strict
perf budget — pooled effects, quality tiers, dynamic resolution. We do not
claim AAA parity: no motion-capture animation library, no recorded voice
acting, no server infrastructure yet.

## Gap audit (v1.7.0 baseline)

### Graphics
- Have: ACES tone mapping, half-res bloom (high tier), sky/lava/water
  shaders, soft particles, pooled realistic effects, 7 arenas, weather,
  decals, contact shadows, cloth textures, hero header.
- Gaps: no per-arena color grade/exposure identity; fog is flat; ground is
  bare (no instanced detail); characters lack rim separation from background;
  distant decor is stylized low-poly; no depth of field / motion blur (perf);
  faces/hair are MakeHuman-level, not AAA.
- → R8: per-arena grade + fog depth, light shafts + dust motes, instanced
  ground detail, rim light, FOV kicks. Later: arena-specific hero props,
  better sky/clouds, selective SSR-ish water reflections (cheap fake first).

### Animation
- Have: 20 clips/fighter, blends, strafe/backpedal, scarf tails, accessories.
- Gaps: no anticipation/recovery variety per move, no hit-direction reactions,
  no throw/grapple cinematics, victory/defeat poses are generic cheer/death,
  no facial animation, foot sliding at some speeds.
- → R8: victory pose moment, KO slow-mo push-in. R9: hit-direction reactions,
  move-specific anticipation scaling, idle variants per personality.

### Combat depth
- Have: light chains + finisher, grab/throw, heavy, special, sub-bending
  combos, ultimate, parry, block/stamina, dash i-frames, elemental advantage,
  arena synergy, destructibles, lava hazard.
- Gaps: no elemental status reactions (wet/burn/freeze interactions), juggle
  is basic, no wall bounce, no counter-hit system, parry reward is small,
  no air-to-air, no wake-up game, combo scaling absent.
- → R8: reactions (wet+lightning, shatter, burn DoT, soaked vs fire, mud,
  fan flames), juggle scaling, wall/edge bounce once per combo, counter-hit,
  perfect-parry reward. R9: wake-up options, air tech, throw break.

### AI
- Have: difficulty tiers, specials/sub-bending on hard+, eruption dodging,
  anti-turtle pressure, preferred range per element.
- Gaps: all masters feel the same; no adaptation to player habits; no
  personality (aggressive/defensive/zoner/trickster); boss is stat-scaled.
- → R8: per-master personality profiles + habit adaptation on hard/master.
  R9: boss phase 2 (element switching), AI combo routes.

### Modes
- Have: duel, story ladder + boss, survival waves, training dummy, daily
  challenge, best-of-3, achievements.
- Gaps: **no online 1v1** (biggest missing piece vs big games), no 2v2,
  no local versus (2P same device / two gamepads), no tournament/arcade
  ladder with endings per element, no replay system, training lacks frame
  data / dummy settings.
- → R9: local 2P versus (P2 gamepad/keyboard) + training dummy settings.
  R10: online 1v1 prototype (WebRTC room code, like the shooter game —
  needs real two-phone test; rollback is out of scope, use delay-based sync
  with state snapshots and be honest about limits). 2v2 stays gated on
  Amine's controls verdict.

### Progression
- Have: wins → aura/outfit/master unlocks, achievements, daily streak.
- Gaps: no player level/XP, no stats screen, no titles/badges, unlocks only
  from wins.
- → R8: profile level/XP + XP bar (hero/select), level-tied unlock,
  persisted stats screen. R9: titles, per-element mastery tracks.

### Audio
- Have: procedural per-action SFX (material-realistic synth), pentatonic
  music with intensity, arena soundscapes, stereo pan, limiter.
- Gaps: no voice lines/grunts, music is one loop family, no dynamic
  mixing ducking, no announcer.
- → R9: announcer stingers (synth voice-ish), per-arena music motifs,
  grunt/breath layer. Recorded samples only if license-clean.

### UI / presentation
- Have: hero header, cinematic select, HUD with ghost bars, move list,
  tutorial, settings incl. layout editor, PWA/share/OG.
- Gaps: no VS screen, round intro is text-only, select title clips at 720p
  height, no stats/profile screen, end screen is plain.
- → R8: VS screen, intro camera sweep, select clipping fix, turntable
  showcase, stats screen. R9: replay-save/share card, richer end screen.

## Round queue

- **R8 (v1.8.0) — cinematic + depth + identity:** VS screen, KO slow-mo
  push-in + victory pose, intro sweep, select fix + turntable; elemental
  reactions, juggle scaling, wall bounce, counter-hit, perfect-parry reward;
  AI personalities + adaptation; per-arena grade/fog, light shafts/dust,
  instanced ground detail, rim light, FOV kick; profile XP/level + stats.
- **R9 (v1.9.0) — versus + mastery: DONE 2026-12-20.** Local 2P
  (keyboard split + two gamepads, fair side camera), training dummy
  settings (stand/block/AI/counter/jump, infinite toggle, damage numbers,
  reset, last-hit/combo-damage info), wake-up/air-tech/throw-break/guard
  crush, boss phase 2 (element cycling + telegraphed barrage), per-element
  mastery + titles + mastery aura unlock, announcer formant stingers +
  grunts, hit-direction flinch lean.
- **R10 (v2.0.0) — online: DONE 2026-12-20, experimental.** WebRTC 1v1
  room-code + invite link, TURN relay on 80/443 UDP/TCP/TLS from day one
  (shooter CGNAT lesson), staged status + diagnostics, auto-retry,
  host-authoritative 20 Hz snapshots + guest input/prediction-lite,
  ready states, mutual rematch, ping pill, disconnect handling.
  Delay-based sync, no rollback, host advantage, no ranked/anti-cheat.
  Awaiting Amine's real two-phone test — that verdict decides fixes
  (input delay tuning, snapshot rate, reconnect mid-match).
- **R11 (v2.1.0) — endings + replay + arenas: DONE 2026-12-20.** Arcade
  endings per element (3 cards, titles, endings x/4 in stats), replay ghost
  (state-lite ring buffer, end-screen KO replay + training best-combo clip,
  slow-mo toggle), 2 new arenas (مكتبة الرمال earth/air, شلالات القمر
  water — 9 total), per-element outfit colorways by mastery (2/5),
  character polish (skin/hair/eye, accessories, idle breathing, scarf
  wave), photo mode upgrade (free orbit/zoom, element filters, PNG capture).
- **R12 (v2.2.0) — chapters/missions/boons/a11y/text/audio/perf: DONE
  2026-12-20.** Story chapter 2 (rematch masters, new dialogue, low-gravity/
  burning/storm/surge modifiers, chapter select, persisted progress, ending
  variant), daily missions + weekly challenge + streak, survival boss wave
  every 5 + 3-boon choice + records, animation blending polish (crossfades,
  run-to-stop, turn lean, landing squash, hit variety, block shake),
  accessibility pass 2 (element shapes+names, announcer captions,
  hold/toggle block, shake/flash sliders, touch targets), decisive minimal
  fight text default (مصغّرة/كاملة/مخفية, toasts deferred, portrait framing),
  audio pass 2 (warmth/limiter/ducking, HF tamed, variation, voice caps,
  distance attenuation), performance audit (static-decor merging, texture
  cuts, before/after numbers; v1.9 quality floors kept).
- **R13 (v2.3.0) — seasonal/sky/ch.3/trials/online polish: DONE
  2026-12-20.** Seasonal daily modifiers (6, date-seeded, gameplay rule +
  visuals + bonus XP), sky shader layers + instanced silhouette depth +
  hero landmark gate per arena, story chapter 3 finale with true-boss
  phase 3 combined-element barrage, combo trials mode (24 trials, slim
  sequence bar, one-time rewards), online quality history + rematch
  re-pick + drawn-icon emote wheel (protocol-compatible).
- **R14+ queue:** online fixes from Amine's two-phone test (input delay,
  snapshot rate, reconnect), more trials/seasonal events, arena hero-prop
  variety per map. **2v2 stays gated on Amine's controls verdict.
  Leaderboard still needs a backend decision.**

## Non-negotiables every round
Lock-on default, FF thumb buttons + drag layout, gamepad mapping, v1.6 perf
fixes (balanced touch start, dynamic resolution, pooling, shader warm-up,
quality + 30fps cap), v1.7 hero/SFX/text-off-opponent, drawn icons only,
Arabic RTL Cairo UI, no copyrighted Avatar IP, Amine's phone test is the
final verdict for feel/perf/controls.

## Round 14 — shipped v2.4.0 (2026-12-20)
Customization lite, local tournament (4/8, AI + hotseat, resumable),
custom AI sliders + presets, dynamic weather evolution with storm
lightning + accumulation decals, PNG share card. Still gated: 2v2
(controls verdict), leaderboard (backend decision), real two-phone
online test.

## Round 15 — shipped v2.5.0 (2026-12-20)
Fifth playable element «الروح» (unlock: story ch.1 or level 5; Oracle
model spirit-material variant, purify reaction, projection sub-bending,
الحارس الصامت AI, trials 30, endings 5, online version-gated), boss rush
(6 stages, carried HP + partial heal, timer/records/rewards), gauntlet
modifier draft before boss rush/survival, arena interaction (collapsing
pillars, slowing splash pool, fair lava-crack telegraphs). Still gated:
2v2 (controls verdict), leaderboard (backend decision), real two-phone
online test, Amine's verdicts on lag/quality/text/sound.

## Round 16 — shipped v2.6.0 (2026-12-20)
Fullscreen landscape on match start (Amine's order; all modes, settings toggle default on, graceful fallback hint, exit on menu). Local ranked ladder (divisions, promotion series, monthly season reset +
rewards; local only, no fake online leaderboard), move loadout variants
A/B per element (mastery unlocks, AI hard+ use, online payload fallback),
arena editor lite (toggles, 3 presets, EL16- share code, versus/training),
spectator demo/attract mode from hero (cinematic camera, minimal text,
tap to exit, no progression), input latency/feel pass (cast-tail cancel,
buffer/coyote tuning, instant touch press visual+haptic, latency in FPS
counter). Still gated: 2v2 (controls verdict), real online leaderboard
(backend decision), real two-phone online test, Amine's verdicts on
lag/quality/text/sound.

## Round 17 — shipped v2.7.0 (2026-12-20)
Local co-op boss (2P same device vs 3-phase boss, shared HP, revive
channel + bleed-out, rewards both), replay library (last 10 highlights,
play/delete, best-combo star), weekly event rotation (banned/boosted
element, arena + modifier, countdown, weekly reward), graphics pass
(cloth/skin/hair material richness, per-arena floor gloss, contact
shadow; no new draw calls), guided first fight onboarding (move/light/
block/special, skippable, once). Still gated: 2v2 (controls verdict),
real online leaderboard (backend decision), real two-phone online test,
Amine's verdicts on lag/quality/text/sound/fullscreen.

## Round 18 — shipped v2.8.0 (2026-12-20)
Story chapter 4 epilogue «ما بعد التوازن» (spirit guardian + rematch
masters + echo-modifier boss rematch, title «حارس ما بعد التوازن» +
first-clear reward), 10th arena «وادي الرياح الحمراء» (sunset canyon,
wind-arch landmark, air/fire synergy, telegraphed gusts), save
export/import/reset (checksummed EL18- code + JSON file, local only),
colorblind palettes + high-contrast HUD + larger damage numbers +
reduce-motion, per-element fighter barks (exertion/hurt/victory, own
volume + captions toggle, cooldowns). Still gated: 2v2 (controls
verdict), real online leaderboard (backend decision), real two-phone
online test, Amine's verdicts on lag/quality/text/sound/fullscreen.

## Round 19 — shipped v2.9.0 (2026-12-20)
Endless tower «برج العناصر» (escalating floors/modifiers/arenas, boss +
boon draft + checkpoint every 5, persisted resume, floor records),
fusion ultimates (ult+sub ready = pair-named finisher costing both,
telegraphed, AI hard+ rare, online host-resolved compatible), photo
poses (victory/stance/meditation/face-off, restore on exit) + fake-DoF
vignette + share-sheet capture, battery/thermal saver preset (30fps,
no bloom, fewer particles, suggest-never-force on sustained drops),
match history analytics (last 50, per-element/arena/mode win rates,
nemesis, combo trend). Still gated: 2v2 (controls verdict), real online
leaderboard (backend decision), real two-phone online test, Amine's
verdicts on lag/quality/text/sound/fullscreen.

## Round 20 — shipped v3.0.0 milestone (2026-12-20)
Full mode-matrix audit (all modes reach fight, 0 console errors;
stale "9 arenas" hero/OG fixed, resume-card duel case fixed), grouped
mode menu (قتال/قصة/تحديات/أونلاين/تدريب) + quick play + last-mode
resume card, credits/about screen (CC0 models, version, controls) +
one-time what's-new card, performance audit 2 (131 calls select,
PeerJS lazy, quality floors kept), balance pass (easy gentler, master
less wall-like, fusion trimmed, tower/boss-rush scaling softened).
**Honest gap audit at v3.0:** content breadth now rivals big fighting
games (5 elements, 4-chapter story, 10 arenas, tower/boss-rush/
tournament/co-op/online/trials/replays/photo); remaining gaps are
depth of feel, not modes — MakeHuman-level faces/animation (no
mocap/facial), procedural audio (no recorded voices/music), distant
decor stylized, online delay-based with host advantage and no
ranked/anti-cheat/reconnect-mid-match, no 2v2 (gated on controls
verdict), no real leaderboard (backend decision), bundle ~293 KB gzip
+ per-fighter model downloads. Next queue: Amine's phone verdicts
(controls/lag/quality/text/sound/fullscreen/online two-phone) decide
fixes; then animation variety, arena hero-prop variety, online
reconnect. 2v2 and leaderboard stay gated as above.

## Round 21 — shipped v3.1.0 (2026-12-20)
Three local profiles (snapshot-isolated slots, rename/export/import/
delete, hero switch), training frame-data lab (Arabic startup/active/
recovery/damage/energy, dummy record/playback of your inputs, hitbox/
hurtbox view), winter seasonal event Dec–Jan (snow arenas toggle,
missions, countdown, kept «الشتوية» outfit+aura reward), online lobby
quality (recent opponents + rejoin, last-room reuse, staged ICE
pre-check; spectator link honestly skipped — one-connection protocol),
haptic patterns per hit weight/block/parry/KO/ultimate + intensity
slider. Still gated: 2v2 (controls verdict), real online leaderboard
(backend decision), real two-phone online test, Amine's verdicts on
lag/quality/text/sound/fullscreen.

## Round 22 — shipped v3.2.0 (2026-12-20)
Named rival who remembers habits across matches (taunts, adaptation,
level growth, weekly rival match + rewards), elemental shrine hub
(5 statues, lore/mastery/trials shortcuts), combo style rank D→SSS
(variety/reaction/air/wall, end grade + XP), arena hazards editor
(type + intensity slider, presets/share codes, fair telegraphs),
English toggle (Arabic default, RTL/LTR, per profile; story/lore
prose stays Arabic). Still gated: 2v2 (controls verdict), real online
leaderboard (backend decision), spectator (protocol redesign), real
two-phone online test, Amine's verdicts on lag/quality/text/sound/
fullscreen.
