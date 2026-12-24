# Build transcript notes — Rainy Jiangnan Courier

Honest summary of the AI-agent sessions that produced this entry. The game was
built by an AI coding agent (Muse, working for the account owner) across two
sessions on 2026-12-23/24 (Asia/Shanghai). No human wrote game code; the owner
directed, reviewed, created the GitHub/make.fun accounts, and will create the
final public repository after the bounty opens and submit the entry.

## Session 1 — the game (2026-12-23 evening)

- Brief from the owner: enter make.fun's free "best open world game" bounty;
  build something original, offline, playable in a desktop browser.
- The agent designed and wrote a single-file Three.js game: a rainy Jiangnan
  water town (grey-tile roofs, white walls, red lanterns with real point
  lights, stone arch bridge, canal with three black-awning boats, willows,
  distant mountains, moon, 1,600-particle rain, fog), a lantern-carrying
  courier with red scarf and letter satchel, 9 patrolling NPC townsfolk,
  AABB collision, canal crossable only via the bridge, 5 timed letter
  deliveries to glowing beacons, 12 collectible golden seals, scoring with
  speed/time bonuses and Gold/Silver/Bronze ranks, live minimap, quest HUD,
  orbiting menu camera, third-person follow camera, WebAudio-synthesized
  sound effects, WASD/Shift plus mobile joystick controls.
- Three.js r188 (MIT) was first loaded from a CDN, then inlined into the
  single HTML file (~2.2 MB) so the game runs fully offline with zero network
  requests and zero external image/audio assets — everything procedural.
- Verification then: JS syntax checked with `node --check`; seal positions
  checked against collision boxes (two moved); no headless-browser render
  test was available in that session, so visuals were not yet screenshot-
  verified. The owner published that build to GitHub Pages from a repository
  created before the bounty opened (that repository is not this entry).

## Session 2 — bounty packaging (2026-12-24 early morning)

- The owner supplied the confirmed bounty rules from the competition page
  (best-open-world-game-20261224-0000; opens 2026-12-24 00:00 UTC; public
  repo created after opening; OSI license; root `main.ts` Node 22;
  `vendor/makefun-game.ts` copied unchanged from the kit; `game/` static
  files playable offline in desktop Chrome; 3–4 real-render screenshots
  ≤1280×800; AI-agent transcripts; AI judge compares screenshots plus a
  source outline).
- The agent researched prior public make.fun entries to confirm the kit
  layout and interface: kit at `https://make.fun/c/<bounty-id>/kit` containing
  `starter/vendor/makefun-game.ts`; `main.ts` copies `game/` + `screenshots/`
  to `$MAKEFUN_OUTPUT_DIR` (default `/output`) and writes `dossier.json` via
  the kit's `buildDossier`; caps include dossier text ≤160 KiB, ≤4
  screenshots ≤256 KiB each, and `game/index.html` ≤1 MiB.
- Key fix found by reading the kit library: the 2.2 MB single-file build
  would be refused (`game/index.html` over 1 MiB, and the inlined library
  would swamp the dossier's 160 KiB source text). The agent split it without
  changing gameplay: `game/index.html` (page/HUD, ~5 KB),
  `game/vendor/three.js` (vendored library, listed but not quoted in the
  dossier), `game/src/main.js` (the original ~24 KB game code), loaded as
  classic scripts so it also plays from `file://`.
- `vendor/makefun-game.ts` in this package is byte-identical to the kit file
  (sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129,
  the hash prior entries cite for the kit's starter file). Before submitting,
  re-download this bounty's kit and confirm the hash still matches; replace
  the file with the kit's copy if it differs.
- `main.ts`, `LICENSE` (MIT), and `README.md` were written for the entry.
- Screenshots: the agent installed headless Chromium (chrome-headless-shell)
  plus puppeteer-core in its workspace, loaded `game/index.html` at 1280×800,
  and captured four real renders (menu orbit as-is; bridge / first-delivery /
  north-street scenes posed with sprint input held and live quest rules —
  software rendering was too slow to drive the whole route by keyboard in
  reasonable time; the delivery genuinely registered, HUD 1/5, score 399),
  saved as JPEGs
  under the 256 KiB cap. These are genuine renders of the game's own code,
  not mock-ups.
- Verification: `node --check` on the split game code and vendored library;
  `MAKEFUN_OUTPUT_DIR=out node main.ts` run twice with byte-identical output
  and a valid `dossier.json` (schema `makefun/dossier/v1`).

## What the owner still does

- Create the public GitHub repository after the bounty opens (2026-12-24
  08:00 Asia/Shanghai), push this package, and submit on make.fun before the
  first judging round (2026-12-25 02:00 Asia/Shanghai). Prize payout is USDC
  to a Solana wallet, claimed by the owner if placed.

## Post-opening improvement session (2026-12-24, after 08:00 CST)

After the bounty opened, the game source was substantively reworked in a
new agent session: the single `main.js` was split into single-purpose
modules (config / audio / world / people / tasks / weather / main) and
three systems were added — a cycling weather system with thunder and
lightning, named recipients and townsfolk dialogue in a speech panel,
and a named 12-seal collection codex. The roof builder was rewritten
from triangular prisms to true gabled tile roofs, and the follow camera
was raised so the north street stays readable. Screenshots were
re-captured from real headless-Chromium renders after the rework
(menu orbit, bridge sprint with a codex pickup toast, first delivery
with the recipient's speech line, north street), with delivery and
pickups triggered by the live game rules.
