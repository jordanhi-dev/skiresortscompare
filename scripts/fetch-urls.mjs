#!/usr/bin/env node
/**
 * Fixed-command batch URL inspector for resort research.
 *
 * Reads targets from `scripts/.inspect-targets.json` (gitignored):
 *   [
 *     { "name": "label", "url": "https://...", "mode": "snippets" | "jikoku" | "download", "outFile": "optional/path" }
 *   ]
 *
 * Run via: npm run fetch:inspect
 * Because the command has zero dynamic arguments, approving it once ("Always Allow")
 * avoids repeated permission prompts during multi-resort research.
 */

import fs from 'node:fs';
import path from 'node:path';

const TARGETS_PATH = path.join(process.cwd(), 'scripts', '.inspect-targets.json');

if (!fs.existsSync(TARGETS_PATH)) {
  console.error(`Missing targets file: ${TARGETS_PATH}`);
  process.exit(1);
}

const targets = JSON.parse(fs.readFileSync(TARGETS_PATH, 'utf8'));
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';

for (const item of targets) {
  const { name, url, mode = 'snippets', outFile } = item;
  try {
    const res = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': UA } });

    if (mode === 'download' && outFile) {
      const buf = Buffer.from(await res.arrayBuffer());
      fs.mkdirSync(path.dirname(outFile), { recursive: true });
      fs.writeFileSync(outFile, buf);
      console.log(`\n=== ${name} | ${res.status} | DOWNLOADED ${buf.length} bytes -> ${outFile} ===`);
      continue;
    }

    const html = await res.text();
    const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]
      ?.replace(/\s+/g, ' ')
      .trim();

    console.log(`\n=== ${name} | ${res.status} | ${res.url} | ${title ?? '(no title)'} ===`);

    if (mode === 'jikoku') {
      const idx = html.indexOf('id="jikoku"');
      const slice = idx !== -1 ? html.slice(idx, idx + 4200) : html.slice(0, 4200);
      const text = slice
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ');
      console.log(text);
    } else if (mode === 'links') {
      const links = [
        ...html.matchAll(/href="([^"]*(?:pdf|time|jikoku|bus|price|lift|ticket|access)[^"]*)"/gi),
      ].map((m) => m[1]);
      console.log('LINKS:', [...new Set(links)].slice(0, 25));
    } else {
      const text = html
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ');
      const matches =
        text.match(/.{0,55}(円|¥|クーポン|割引|早割|OFF|時刻|発|着|予約|運休|送迎|リフト|1日券).{0,55}/g) ||
        [];
      console.log(matches.slice(0, 12).join('\n'));
    }
  } catch (err) {
    console.log(`\n=== ${name} | ERR | ${err.message} ===`);
  }
}
