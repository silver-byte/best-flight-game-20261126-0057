import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const entryFolder = fileURLToPath(new URL('.', import.meta.url));
const reviewFolders = ['game', 'screenshots'];

const evidenceLimits = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyReviewFiles(output: string) {
  mkdirSync(output, { recursive: true });
  for (const folder of reviewFolders) {
    cpSync(resolve(entryFolder, folder), resolve(output, folder), { recursive: true });
  }
}

const output = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
copyReviewFiles(output);
// Read the screenshots from the review tree so the dossier has the same evidence,
// from the takeoff cover through the flight record shown after a completed recovery.
writeFileSync(resolve(output, 'dossier.json'), buildDossier(output, evidenceLimits));
