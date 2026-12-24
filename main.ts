// Rainy Jiangnan Courier — hand-in program for make.fun's
// "Make the best open world game" bounty (best-open-world-game-20261224-0000).
// Node 22+, standard library only.
//
// It copies game/ and screenshots/ from beside this file into the output
// directory ($MAKEFUN_OUTPUT_DIR, default /output) and writes dossier.json
// there with buildDossier from the vendored make.fun kit library
// (vendor/makefun-game.ts, copied unchanged from the bounty kit) — the same
// library the scorer re-runs to verify the dossier byte for byte.
//
// Local check:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Running it twice produces byte-identical output.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The bounty's dossier caps (from the kit): dossier text at most 160 KiB,
// at most 4 screenshots of 256 KiB each, game tree within the grader's
// 1000-entry /output budget.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`Rainy Jiangnan Courier: ${message}`);
  process.exit(1);
}

function handIn(): void {
  // Strict pre-checks, so a broken entry fails here with a clear message
  // instead of failing in the grader.
  if (!existsSync(join(here, 'game', 'index.html'))) {
    fail('game/index.html is missing — nothing to hand in.');
  }
  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => /\.(png|jpe?g)$/i.test(name)).sort()
    : [];
  if (shots.length < 3 || shots.length > 4) {
    fail(`screenshots/ must hold 3 or 4 PNG/JPEG renders; found ${shots.length}.`);
  }
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > caps.screenshots.max_bytes) {
      fail(`screenshots/${name} is ${bytes} bytes, over the 256 KiB cap.`);
    }
  }

  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

  // The dossier is built from the staged copy, so it describes exactly the
  // files handed in beside it.
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);

  let gameFiles = 0;
  let gameBytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else { gameFiles += 1; gameBytes += statSync(path).size; }
    }
  };
  walk(join(out, 'game'));
  console.log(
    `Rainy Jiangnan Courier handed in to ${out}: game/ (${gameFiles} files, ${gameBytes} bytes), ` +
    `screenshots/ (${shots.join(', ')}), dossier.json (${Buffer.byteLength(dossier)} bytes).`,
  );
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    fail(`dossier refused — ${err.message}`);
  }
  throw err;
}
