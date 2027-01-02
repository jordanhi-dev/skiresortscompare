#!/usr/bin/env node
/**
 * Automated QA Checker for Japan Car-Free Ski Resort Index
 *
 * Usage:
 *   npm run qa            # Static data, schema, copy, and link-precision checks
 *   npm run qa:links      # Includes live HTTP status verification for all URLs
 */

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const ROOT = process.cwd();
const RESORTS_DIR = path.join(ROOT, 'src', 'data', 'resorts');
const RESORTS_LIB = path.join(ROOT, 'src', 'lib', 'resorts.ts');
const CHECK_LIVE_LINKS = process.argv.includes('--check-links');

// Dedicated booking / registration portals whose root path is itself the target action page
const ALLOWED_ROOT_PORTALS = new Set([
  'fanclub.inawashiro-ski.com',
]);

// Internal/colloquial/demo wording banned from public-facing visible copy
const BANNED_PUBLIC_TERMS = ['鬼細節', '神規則', 'MVP 佔位', '純前端結構', '結構佔位', '交通自理', '自理交通'];

const errors = [];
const warnings = [];
const allUrls = new Map(); // url -> Set<location>

function addError(scope, msg) {
  errors.push(`[ERROR] ${scope}: ${msg}`);
}

function addWarning(scope, msg) {
  warnings.push(`[WARN]  ${scope}: ${msg}`);
}

function trackUrl(url, location) {
  if (!url || !url.trim()) return;
  if (!allUrls.has(url)) allUrls.set(url, new Set());
  allUrls.get(url).add(location);
}

function parseKnownDepartureHubs() {
  const src = fs.readFileSync(RESORTS_LIB, 'utf8');
  const match = src.match(/DEPARTURE_HUB_LABELS[\s\S]*?=\s*\{([\s\S]*?)\};/);
  if (!match) return new Set();
  const keys = new Set();
  for (const line of match[1].split('\n')) {
    const m = line.match(/^\s*([a-z0-9_]+)\s*:/);
    if (m) keys.add(m[1]);
  }
  return keys;
}

function isBareHomepage(rawUrl) {
  try {
    const u = new URL(rawUrl);
    return (u.pathname === '/' || u.pathname === '') && !u.search && !u.hash;
  } catch {
    return false;
  }
}

function checkDeepUrl(rawUrl, scope, { allowPdf = true, isBookingField = false } = {}) {
  if (!rawUrl || !rawUrl.trim()) return;
  let u;
  try {
    u = new URL(rawUrl);
  } catch {
    addError(scope, `Invalid URL format: "${rawUrl}"`);
    return;
  }

  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    addError(scope, `URL must be http/https: "${rawUrl}"`);
    return;
  }

  if (isBookingField && u.pathname.toLowerCase().endsWith('.pdf')) {
    addError(
      scope,
      `Booking "url" points to a PDF ("${rawUrl}"). Move timetable PDFs to "timetable_url" instead.`
    );
  }

  if (!allowPdf && u.pathname.toLowerCase().endsWith('.pdf')) {
    addWarning(scope, `Points to a PDF: "${rawUrl}"`);
  }

  if (isBareHomepage(rawUrl) && !ALLOWED_ROOT_PORTALS.has(u.hostname)) {
    addError(
      scope,
      `Lazy bare homepage URL ("${rawUrl}"). Must link to the specific booking/ticket/evidence subpage, or leave "" if unavailable.`
    );
  }
}

function checkBannedTerms(text, scope) {
  for (const term of BANNED_PUBLIC_TERMS) {
    if (text.includes(term)) {
      addError(scope, `Contains banned internal/colloquial term "${term}"`);
    }
  }
}

function checkFormattingRules(text, scope) {
  if (!text || !text.trim()) return;
  if (/<br\s*\/?>/i.test(text)) {
    addError(scope, 'Contains HTML <br> tag — use "；" or "\\n" instead');
  }
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '（' || ch === '(') {
      depth++;
    } else if (ch === '）' || ch === ')') {
      depth = Math.max(0, depth - 1);
    } else if (depth > 0 && (ch === '；' || ch === ';')) {
      addError(scope, 'Contains semicolon "；" inside parentheses — split into a separate bullet or use "、" inside parens');
      break;
    }
  }
}

// 1. Validate all resort JSON files
const knownHubs = parseKnownDepartureHubs();
const jsonFiles = fs
  .readdirSync(RESORTS_DIR)
  .filter((f) => f.endsWith('.json') && f !== 'schema.json')
  .sort();

if (jsonFiles.length === 0) {
  addError('resorts', 'No resort JSON files found.');
}

for (const file of jsonFiles) {
  const fullPath = path.join(RESORTS_DIR, file);
  const raw = fs.readFileSync(fullPath, 'utf8');
  checkBannedTerms(raw, file);

  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    addError(file, `Invalid JSON: ${err.message}`);
    continue;
  }

  const expectedSlug = file.replace(/\.json$/, '');
  if (data.slug !== expectedSlug) {
    addError(file, `slug "${data.slug}" does not match filename "${expectedSlug}"`);
  }

  // Status & last_verified consistency
  if (!['verified', 'ai_draft', 'placeholder'].includes(data.status)) {
    addError(file, `Invalid status "${data.status}"`);
  }
  if (data.status === 'verified') {
    if (!data.last_verified || !/^\d{4}-\d{2}-\d{2}$/.test(data.last_verified)) {
      addError(file, `status is "verified" but last_verified is "${data.last_verified}" (expected YYYY-MM-DD)`);
    }
  } else if (data.last_verified !== null) {
    addError(file, `status is "${data.status}" so last_verified must be null (got "${data.last_verified}")`);
  }

  // Region format check (must contain "・" for homepage region grouping)
  const regionZh = data.region?.['zh-TW'] ?? '';
  if (!regionZh.includes('・')) {
    addError(file, `region["zh-TW"] "${regionZh}" must follow "縣名・市町名" format with "・"`);
  }

  // Departure hub sync check
  for (const hub of data.departure_hubs ?? []) {
    if (!knownHubs.has(hub)) {
      addError(file, `Unknown departure_hub "${hub}" — add it to src/lib/resorts.ts and .pages.yml`);
    }
  }

  // Official URL
  if (data.official_url) {
    trackUrl(data.official_url, `${file} official_url`);
  }

  // Bus packages
  (data.bus_packages ?? []).forEach((pkg, idx) => {
    const scope = `${file} bus_packages[${idx}] (${pkg.provider})`;
    if (/[⇔～－「」（）()]/.test(pkg.provider ?? '')) {
      addError(
        `${scope}.provider`,
        'Provider title must not contain route symbols or brackets (⇔, ～, －, 「」, （）) — move official route names to provider_sub'
      );
    }
    if ((pkg.provider_sub ?? '').trim().length > 26) {
      addWarning(
        `${scope}.provider_sub`,
        `provider_sub is ${(pkg.provider_sub ?? '').trim().length} chars (keep <= 24 chars, official Japanese name / ticket name only)`
      );
    }
    if (
      pkg.includes_rental !== true &&
      pkg.includes_rental !== false &&
      pkg.includes_rental !== null &&
      pkg.includes_rental !== 'optional' &&
      pkg.includes_rental !== 'discount'
    ) {
      addError(
        `${scope}.includes_rental`,
        `Invalid includes_rental value "${pkg.includes_rental}" (expected true, false, null, "optional", or "discount")`
      );
    }
    checkFormattingRules(pkg.availability_note, `${scope}.availability_note`);
    checkFormattingRules(pkg.schedule_note, `${scope}.schedule_note`);
    checkDeepUrl(pkg.url, `${scope}.url`, { isBookingField: true });
    checkDeepUrl(pkg.info_url, `${scope}.info_url`);
    checkDeepUrl(pkg.timetable_url, `${scope}.timetable_url`);
    trackUrl(pkg.url, `${scope}.url`);
    trackUrl(pkg.info_url, `${scope}.info_url`);
    trackUrl(pkg.timetable_url, `${scope}.timetable_url`);

    if (pkg.url && pkg.info_url && pkg.url === pkg.info_url) {
      addWarning(
        `${scope}.info_url`,
        'url and info_url are identical — omit info_url if booking and explanation are on the same page'
      );
    }

    const timetables = Array.isArray(pkg.timetables) ? pkg.timetables : [];
    timetables.forEach((tt, tIdx) => {
      const ttScope = `${scope}.timetables[${tIdx}] (${tt.label})`;
      checkDeepUrl(tt.url, ttScope);
      trackUrl(tt.url, ttScope);
      if (pkg.url && tt.url && pkg.url === tt.url) {
        addWarning(
          ttScope,
          'url and timetable link are identical — check if there is a dedicated timetable page or anchor'
        );
      }
    });

    const hasAnyTimetable = Boolean(pkg.timetable_url) || timetables.some((tt) => Boolean(tt.url));
    if (!pkg.url && !hasAnyTimetable) {
      addWarning(scope, 'Both url and timetable links are empty');
    }
    if (pkg.url && pkg.timetable_url && pkg.url === pkg.timetable_url) {
      addWarning(
        scope,
        'url and timetable_url are identical — check if there is a dedicated booking system URL or a #timetable anchor'
      );
    }

    if (pkg.review_tags !== undefined) {
      if (!Array.isArray(pkg.review_tags)) {
        addError(`${scope}.review_tags`, 'bus_packages[].review_tags must be an array of strings');
      } else {
        pkg.review_tags.forEach((tag, rIdx) => {
          if (typeof tag !== 'string' || !tag.trim()) {
            addError(`${scope}.review_tags[${rIdx}]`, 'Each review_tags entry must be a non-empty string');
          }
        });
      }
    }
  });

  // Optional field-tested pitfalls
  if (data.pitfalls !== undefined) {
    if (!Array.isArray(data.pitfalls)) {
      addError(file, 'pitfalls must be an array');
    } else {
      data.pitfalls.forEach((p, idx) => {
        const scope = `${file} pitfalls[${idx}]`;
        if (p.level !== undefined && p.level !== 'critical' && p.level !== 'warning') {
          addError(`${scope}.level`, `Invalid level "${p.level}" (expected "critical" or "warning")`);
        }
        if (!p.tag || typeof p.tag !== 'string' || !p.tag.trim()) {
          addError(`${scope}.tag`, 'Pitfall tag must be a non-empty string');
        }
        if (!p.text || typeof p.text !== 'string' || !p.text.trim()) {
          addError(`${scope}.text`, 'Pitfall text must be a non-empty string');
        } else {
          checkFormattingRules(p.text, `${scope}.text`);
        }
        if (p.date && !/^\d{4}-\d{2}$/.test(p.date)) {
          addError(`${scope}.date`, `Invalid pitfall date "${p.date}" (expected YYYY-MM)`);
        }
      });
    }
  }

  // Optional objective review tags
  if (data.review_tags !== undefined) {
    if (!Array.isArray(data.review_tags)) {
      addError(file, 'review_tags must be an array of strings');
    } else {
      data.review_tags.forEach((tag, idx) => {
        if (typeof tag !== 'string' || !tag.trim()) {
          addError(`${file} review_tags[${idx}]`, 'Each review_tags entry must be a non-empty string');
        }
      });
    }
  }

  // Gotchas
  (data.gotchas ?? []).forEach((g, idx) => {
    const scope = `${file} gotchas[${idx}] (${g.tag})`;
    checkFormattingRules(g.detail, `${scope}.detail`);
    checkDeepUrl(g.source_url, `${scope}.source_url`);
    trackUrl(g.source_url, `${scope}.source_url`);
  });

  // Ticket deals
  const todayJst = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  (data.ticket_deals ?? []).forEach((deal, idx) => {
    const scope = `${file} ticket_deals[${idx}] (${deal.title})`;
    checkFormattingRules(deal.condition, `${scope}.condition`);
    checkDeepUrl(deal.url, `${scope}.url`, { isBookingField: true });
    trackUrl(deal.url, `${scope}.url`);
    if (deal.expires_at) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(deal.expires_at)) {
        addError(`${scope}.expires_at`, `Invalid date "${deal.expires_at}" (expected YYYY-MM-DD)`);
      } else if (todayJst > deal.expires_at) {
        addWarning(`${scope}.expires_at`, `Expired on ${deal.expires_at} (today JST: ${todayJst}) — consider removing or updating`);
      }
    }
  });

  // Patrol URLs
  (data.patrol_urls ?? []).forEach((p, idx) => {
    const scope = `${file} patrol_urls[${idx}] (${p.label})`;
    trackUrl(p.url, `${scope}.url`);
  });
}

// 2. Scan public Astro pages & components for banned internal copy
function scanDir(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      scanDir(p);
    } else if (/\.(astro|ts)$/.test(entry.name)) {
      const content = fs.readFileSync(p, 'utf8');
      checkBannedTerms(content, path.relative(ROOT, p));
    }
  }
}
scanDir(path.join(ROOT, 'src', 'pages'));
scanDir(path.join(ROOT, 'src', 'components'));
scanDir(path.join(ROOT, 'src', 'layouts'));

// 3. Optional live HTTP check for every unique URL
async function checkLiveLinks() {
  console.log(`\nChecking ${allUrls.size} unique URLs live...\n`);
  const entries = Array.from(allUrls.entries());
  await Promise.all(
    entries.map(async ([url, locations]) => {
      const locStr = Array.from(locations).join(', ');
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        let res;
        try {
          res = await fetch(url, {
            method: 'HEAD',
            redirect: 'follow',
            signal: controller.signal,
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SkiResortQA/1.0)' },
          });
        } catch {
          // Some Japanese booking servers (e.g. j-bus.co.jp) close/reset HEAD requests; fall back to GET
          res = null;
        }
        // Retry with GET if HEAD was dropped or rejected with 403/405
        if (!res || res.status === 403 || res.status === 405) {
          res = await fetch(url, {
            method: 'GET',
            redirect: 'follow',
            signal: controller.signal,
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SkiResortQA/1.0)' },
          });
        }
        clearTimeout(timer);
        if (res.status >= 400) {
          addError(`HTTP ${res.status}`, `${url} (${locStr})`);
        } else {
          console.log(`  [OK ${res.status}] ${url}`);
        }
      } catch (err) {
        // Some Japanese official sites omit an intermediate cert that browsers/OS Schannel resolve via AIA
        if (err?.cause?.code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE') {
          try {
            const { stdout } = await execFileAsync(
              process.platform === 'win32' ? 'curl.exe' : 'curl',
              ['-s', '-o', process.platform === 'win32' ? 'NUL' : '/dev/null', '-w', '%{http_code}', '-L', '--max-time', '12', url]
            );
            const code = Number(stdout.trim());
            if (code >= 200 && code < 400) {
              console.log(`  [OK ${code} via OS TLS] ${url}`);
              return;
            }
            addError(`HTTP ${code || 'FAIL'}`, `${url} (${locStr})`);
            return;
          } catch {
            // Fall through to report original error
          }
        }
        addError('HTTP FAIL', `${url} (${locStr}) -> ${err.message}`);
      }
    })
  );
}

if (CHECK_LIVE_LINKS) {
  await checkLiveLinks();
}

console.log('\n=== QA SUMMARY ===');
console.log(`Resorts checked: ${jsonFiles.length}`);
console.log(`Unique URLs tracked: ${allUrls.size}`);
console.log(`Warnings: ${warnings.length}`);
console.log(`Errors: ${errors.length}`);

if (warnings.length > 0) {
  console.log('\n--- Warnings ---');
  for (const w of warnings) console.log(w);
}

if (errors.length > 0) {
  console.log('\n--- Errors ---');
  for (const e of errors) console.error(e);
  process.exit(1);
}

console.log('\nQA PASSED!');
