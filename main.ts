// main.ts — packaging step for "Rainy Jiangnan Courier", our entry in
// make.fun's open-world game bounty (best-open-world-game-20261224-0000).
//
// What this program does, start to finish:
//   1. sanity-checks the entry sitting next to it (a playable
//      game/index.html plus three or four screenshot renders),
//   2. copies game/ and screenshots/ into the output folder, which is
//      $MAKEFUN_OUTPUT_DIR when set and /output otherwise,
//   3. asks the vendored kit library (vendor/makefun-game.ts, kept
//      byte-identical to the kit) to build dossier.json from that staged
//      copy, and drops the result beside the copied folders,
//   4. prints a one-line receipt so a human can see what was handed in.
//
// Runs on plain Node 22 with nothing but the standard library:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// Re-running it over the same entry produces identical bytes every time,
// which matters because the grader rebuilds the dossier and compares.

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// ------------------------------------------------------------------ paths

/** Folder this file lives in; the entry's pieces are its neighbours. */
const entryRoot = fileURLToPath(new URL('.', import.meta.url));

/** Where the staged entry goes. The grader sets the variable; /output is
 *  the fallback the bounty rules name. */
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const gameSource = join(entryRoot, 'game');
const shotsSource = join(entryRoot, 'screenshots');

// ------------------------------------------------------------------- caps

// Limits handed to buildDossier, taken from the bounty kit: the dossier
// text may reach 160 KiB, screenshots are capped at four files of
// 256 KiB apiece, and the game tree must stay inside the grader's
// entry-count, total-size and path-length budgets.
const dossierCaps: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

const SHOT_NAME = /\.(?:png|jpe?g)$/i;
const MIN_SHOTS = 3;
const MAX_SHOTS = dossierCaps.screenshots!.max;
const MAX_SHOT_BYTES = dossierCaps.screenshots!.max_bytes;

// ---------------------------------------------------------------- helpers

/** Stop the packaging with a readable reason instead of a stack trace. */
function abort(reason: string): never {
  console.error(`Rainy Jiangnan Courier: ${reason}`);
  process.exit(1);
}

/** Screenshot file names in the order the dossier will list them. */
function collectShots(): string[] {
  if (!existsSync(shotsSource)) return [];
  return readdirSync(shotsSource)
    .filter((name) => SHOT_NAME.test(name))
    .sort();
}

/**
 * Refuse early, with a message that names the problem, when the entry is
 * obviously incomplete. Anything subtler is buildDossier's job to catch.
 */
function checkEntryShape(shots: string[]): void {
  if (!existsSync(join(gameSource, 'index.html'))) {
    abort('game/index.html is missing — there is no game to package.');
  }
  if (shots.length < MIN_SHOTS || shots.length > MAX_SHOTS) {
    abort(
      `screenshots/ should hold ${MIN_SHOTS} or ${MAX_SHOTS} ` +
        `PNG/JPEG renders; found ${shots.length}.`,
    );
  }
  for (const name of shots) {
    const size = statSync(join(shotsSource, name)).size;
    if (size > MAX_SHOT_BYTES) {
      abort(`screenshots/${name} weighs ${size} bytes, past the 256 KiB cap.`);
    }
  }
}

/** Copy the two payload folders into the output root, wholesale. */
function stagePayload(): void {
  mkdirSync(outputRoot, { recursive: true });
  cpSync(gameSource, join(outputRoot, 'game'), { recursive: true });
  cpSync(shotsSource, join(outputRoot, 'screenshots'), { recursive: true });
}

/** Count files and bytes under a folder, for the receipt line. */
function measureTree(root: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  const pending = [root];
  while (pending.length > 0) {
    const dir = pending.pop()!;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const child = join(dir, entry.name);
      if (entry.isDirectory()) {
        pending.push(child);
      } else {
        files += 1;
        bytes += statSync(child).size;
      }
    }
  }
  return { files, bytes };
}

// -------------------------------------------------------------------- run

function packageEntry(): void {
  const shots = collectShots();
  checkEntryShape(shots);
  stagePayload();

  // Build the dossier from the staged copy rather than the source tree,
  // so the description can never drift from the files actually handed in.
  const dossier = buildDossier(outputRoot, dossierCaps);
  writeFileSync(join(outputRoot, 'dossier.json'), dossier);

  const game = measureTree(join(outputRoot, 'game'));
  console.log(
    `Rainy Jiangnan Courier handed in to ${outputRoot}: ` +
      `game/ (${game.files} files, ${game.bytes} bytes), ` +
      `screenshots/ (${shots.join(', ')}), ` +
      `dossier.json (${dossier.byteLength} bytes).`,
  );
}

try {
  packageEntry();
} catch (err) {
  // A refused dossier is an entry problem, not a crash: say why, exit 1.
  if (err instanceof DossierError) {
    abort(`dossier refused — ${err.message}`);
  }
  throw err;
}
