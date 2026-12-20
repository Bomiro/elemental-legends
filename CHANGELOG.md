# Changelog — أسطورة العناصر / Elemental Legends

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
