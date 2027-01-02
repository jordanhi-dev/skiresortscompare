#!/usr/bin/env node
/**
 * Automated Browser Layout QA Checker (Zero Extra npm Dependencies)
 *
 * Serves `dist/` over an ephemeral localhost port, drives the locally installed
 * Chrome/Edge in headless mode via Chrome DevTools Protocol (CDP), and audits
 * every page across desktop (1280px), narrow desktop (1024px), and mobile (375px):
 *   1. Full-page horizontal overflow (scrollWidth > innerWidth)
 *   2. Card/container right-edge protrusion (child right > container right)
 *   3. Same-row sibling column overlap / collision (e.g. button covering price)
 *   4. Atomic element unexpected wrapping (prices, buttons, origin chips)
 *   5. Budget row truncation/clipping & interactive tab/filter/expand states
 *   6. Desktop 1280px single-line quality warnings (titles, schedule routes)
 *
 * Usage:
 *   npm run build && npm run qa:layout
 */

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');

if (!fs.existsSync(DIST_DIR)) {
  console.error('[ERROR] dist/ directory not found. Run `npm run build` first.');
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function findBrowserExecutable() {
  const candidates =
    process.platform === 'win32'
      ? [
          path.join(process.env.PROGRAMFILES || '', 'Google/Chrome/Application/chrome.exe'),
          path.join(process.env['PROGRAMFILES(X86)'] || '', 'Google/Chrome/Application/chrome.exe'),
          path.join(process.env.LOCALAPPDATA || '', 'Google/Chrome/Application/chrome.exe'),
          path.join(process.env['PROGRAMFILES(X86)'] || '', 'Microsoft/Edge/Application/msedge.exe'),
          path.join(process.env.PROGRAMFILES || '', 'Microsoft/Edge/Application/msedge.exe'),
        ]
      : process.platform === 'darwin'
        ? [
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
          ]
        : [
            '/usr/bin/google-chrome',
            '/usr/bin/chromium',
            '/usr/bin/chromium-browser',
            '/usr/bin/microsoft-edge',
          ];

  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let relPath = decodeURIComponent(reqUrl.pathname);
      if (relPath.endsWith('/')) relPath += 'index.html';
      let filePath = path.join(DIST_DIR, relPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        const idxPath = path.join(filePath, 'index.html');
        if (fs.existsSync(idxPath)) filePath = idxPath;
      }
      if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

function launchHeadlessBrowser(exePath) {
  return new Promise((resolve, reject) => {
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ski-qa-chrome-'));
    const proc = spawn(
      exePath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-networking',
        '--remote-debugging-port=0',
        `--user-data-dir=${userDataDir}`,
        'about:blank',
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    let stderrBuf = '';
    const timeout = setTimeout(() => {
      proc.kill();
      reject(new Error(`Timed out waiting for headless browser DevTools URL.\n${stderrBuf}`));
    }, 15000);

    proc.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString();
      const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timeout);
        resolve({ proc, wsUrl: m[1], userDataDir });
      }
    });

    proc.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });

    proc.on('exit', (code) => {
      if (!stderrBuf.includes('DevTools listening on')) {
        clearTimeout(timeout);
        reject(new Error(`Browser exited early (code ${code}):\n${stderrBuf}`));
      }
    });
  });
}

class CDPClient {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.eventListeners = new Map();

    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method && this.eventListeners.has(msg.method)) {
        for (const fn of this.eventListeners.get(msg.method)) fn(msg.params);
      }
    });
  }

  static connect(wsUrl) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      ws.addEventListener('open', () => resolve(new CDPClient(ws)));
      ws.addEventListener('error', (e) => reject(new Error(`WebSocket error: ${e.message || e}`)));
    });
  }

  send(method, params = {}, sessionId = undefined) {
    const id = this.nextId++;
    const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }

  on(method, fn) {
    if (!this.eventListeners.has(method)) this.eventListeners.set(method, []);
    this.eventListeners.get(method).push(fn);
  }

  waitForEvent(method, timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${method}`)), timeoutMs);
      const handler = (params) => {
        clearTimeout(timer);
        const list = this.eventListeners.get(method) || [];
        this.eventListeners.set(
          method,
          list.filter((f) => f !== handler)
        );
        resolve(params);
      };
      this.on(method, handler);
    });
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

/** Browser-side layout audit function serialized into Runtime.evaluate */
const AUDIT_EXPRESSION = `(function(viewportWidth) {
  const errors = [];
  const warnings = [];

  const isVisible = (el) => {
    if (!el || el.hidden) return false;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0.5 && r.height > 0.5;
  };

  const shortText = (el) => (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 36);

  // 1. Page-level horizontal overflow
  const docOverflow = document.documentElement.scrollWidth - window.innerWidth;
  if (docOverflow > 1) {
    errors.push('Page horizontal overflow: +' + Math.round(docOverflow) + 'px (scrollWidth=' + document.documentElement.scrollWidth + ', innerWidth=' + window.innerWidth + ')');
  }

  // 2. Container right-edge protrusion (elements poking out of cards/tables)
  const containerSelectors = ['.side-card', '.budget-item', '.plan-table', '.deals-table', '.sched-card', '.city-card', '.resort-card', '.pitfall-callout'];
  for (const sel of containerSelectors) {
    for (const box of document.querySelectorAll(sel)) {
      if (!isVisible(box)) continue;
      const boxRect = box.getBoundingClientRect();
      // Check direct or meaningful text/control descendants
      const descendants = box.querySelectorAll('h1,h2,h3,strong,span,a,button,p,.budget-item__top,.budget-row,.plan-summary,.deal-row__main,.sched-row');
      for (const child of descendants) {
        if (!isVisible(child)) continue;
        // Skip hidden honeypot or sr-only elements
        if (child.classList.contains('sr-only') || child.closest('.hp-field')) continue;
        // Skip inline spans intentionally clipped inside an ellipsis single-line container (e.g. collapsed alert strip title)
        let clippedInside = false;
        let p = child.parentElement;
        while (p && p !== box) {
          const ps = getComputedStyle(p);
          if (ps.overflowX === 'hidden' && ps.textOverflow === 'ellipsis') {
            clippedInside = true;
            break;
          }
          p = p.parentElement;
        }
        if (clippedInside) continue;
        const r = child.getBoundingClientRect();
        if (r.right > boxRect.right + 2) {
          errors.push('Protrusion outside ' + sel + ' (+' + Math.round(r.right - boxRect.right) + 'px): "' + shortText(child) + '"');
          break;
        }
      }
    }
  }

  // 3. Same-row sibling column overlap (catches button covering price / badge covering button)
  const rowPairs = [
    ['.plan-summary', ['.plan-col-origin', '.plan-col-main', '.plan-col-price', '.plan-col-actions']],
    ['.deal-row__main', ['.deal-col-site', '.deal-col-price', '.deal-col-tag', '.deal-col-actions']],
    ['.budget-item__top', ['.budget-item__label', '.budget-item__total']],
    ['.budget-row', ['.budget-row__item', '.budget-row__price']],
  ];

  for (const [rowSel, colSels] of rowPairs) {
    for (const row of document.querySelectorAll(rowSel)) {
      if (!isVisible(row)) continue;
      const cols = colSels
        .map((s) => row.querySelector(s))
        .filter((el) => el && isVisible(el))
        .map((el) => ({ el, rect: el.getBoundingClientRect(), cls: el.className }));

      for (let i = 0; i < cols.length; i++) {
        for (let j = i + 1; j < cols.length; j++) {
          const a = cols[i];
          const b = cols[j];
          // Only compare columns that share the same vertical band (same visual row)
          const vOverlap = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
          if (vOverlap <= 4) continue;

          const left = a.rect.left <= b.rect.left ? a : b;
          const right = a.rect.left <= b.rect.left ? b : a;
          // Also check actual leaf children inside right/left in case flex overflowed box
          const leftMaxRight = Math.max(
            left.rect.right,
            ...Array.from(left.el.querySelectorAll('*')).filter(isVisible).map((c) => c.getBoundingClientRect().right)
          );
          const rightMinLeft = Math.min(
            right.rect.left,
            ...Array.from(right.el.querySelectorAll('*')).filter(isVisible).map((c) => c.getBoundingClientRect().left)
          );

          if (leftMaxRight > rightMinLeft + 1) {
            errors.push(
              'Column overlap in ' + rowSel + ' (' + Math.round(leftMaxRight - rightMinLeft) + 'px): "' +
              shortText(left.el) + '" overlaps "' + shortText(right.el) + '"'
            );
          } else if (
            left.cls.includes('plan-col-origin') &&
            right.cls.includes('plan-col-main') &&
            rightMinLeft - leftMaxRight < 5
          ) {
            errors.push(
              'Cramped origin column gap in ' + rowSel + ' (' + Math.round(rightMinLeft - leftMaxRight) + 'px): "' +
              shortText(left.el) + '" too close to "' + shortText(right.el) + '"'
            );
          }
        }
      }
    }
  }

  // 4. Atomic elements must stay single-line (prices, action buttons, origin/timing chips)
  const singleLineSelectors = [
    '.price-main',
    '.deal-price',
    '.budget-item__total',
    '.plan-go-btn',
    '.plan-detail-btn',
    '.deal-go-btn',
    '.deal-detail-btn',
    '.origin-chip',
    '.timing-chip',
    '.pitfall-tag',
    '.pitfall-pill',
    '.review-tag',
  ];
  for (const sel of singleLineSelectors) {
    for (const el of document.querySelectorAll(sel)) {
      if (!isVisible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.height > 40) {
        errors.push('Unexpected multi-line wrap on ' + sel + ' (height=' + Math.round(r.height) + 'px): "' + shortText(el) + '"');
      }
    }
  }

  // 5. Budget rows must not silently clip/ellipsis text
  for (const el of document.querySelectorAll('.budget-row__item')) {
    if (!isVisible(el)) continue;
    if (el.scrollWidth > el.clientWidth + 2) {
      errors.push('Clipped budget item: "' + shortText(el) + '"');
    }
  }

  // 6. Desktop 1280px readability checks (warnings for awkward wrapping)
  if (viewportWidth >= 1200) {
    for (const el of document.querySelectorAll('.plan-summary__title')) {
      if (!isVisible(el)) continue;
      const lh = parseFloat(getComputedStyle(el).lineHeight) || 22;
      const r = el.getBoundingClientRect();
      if (r.height > lh * 1.6) {
        warnings.push('Bus title wrapped to 2+ lines at 1280px: "' + shortText(el) + '"');
      }
    }
    for (const el of document.querySelectorAll('.sched-col-route')) {
      if (!isVisible(el)) continue;
      const lh = parseFloat(getComputedStyle(el).lineHeight) || 18;
      const r = el.getBoundingClientRect();
      if (r.height > lh * 1.6) {
        warnings.push('Schedule route wrapped to 2+ lines at 1280px: "' + shortText(el) + '"');
      }
    }
  }

  return { errors, warnings };
})`;

function collectRoutes() {
  const routes = ['/', '/cities/'];
  const resortsDir = path.join(DIST_DIR, 'resorts');
  if (fs.existsSync(resortsDir)) {
    const slugs = fs
      .readdirSync(resortsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    for (const slug of slugs) {
      routes.push(`/resorts/${slug}/`);
    }
  }
  return routes;
}

const VIEWPORTS = [
  { name: 'desktop-1280', width: 1280, height: 900 },
  { name: 'desktop-1024', width: 1024, height: 800 },
  { name: 'mobile-375', width: 375, height: 812 },
];

async function run() {
  const browserExe = findBrowserExecutable();
  if (!browserExe) {
    console.error('[ERROR] Could not locate Chrome or Edge executable for layout QA.');
    process.exit(1);
  }

  const { server, port } = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${port}`;
  const { proc, wsUrl, userDataDir } = await launchHeadlessBrowser(browserExe);

  const allErrors = [];
  const allWarnings = [];
  let checksRun = 0;

  try {
    const client = await CDPClient.connect(wsUrl);
    const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await client.send('Target.attachToTarget', {
      targetId,
      flatten: true,
    });

    await client.send('Page.enable', {}, sessionId);
    await client.send('Runtime.enable', {}, sessionId);

    const routes = collectRoutes();
    console.log(
      `Running layout QA across ${routes.length} routes x ${VIEWPORTS.length} viewports (using ${path.basename(browserExe)})...\n`
    );

    const evaluate = async (expr) => {
      const res = await client.send(
        'Runtime.evaluate',
        { expression: expr, returnByValue: true, awaitPromise: true },
        sessionId
      );
      if (res.exceptionDetails) {
        throw new Error(res.exceptionDetails.text || 'Runtime evaluation error');
      }
      return res.result?.value;
    };

    const runAudit = async (label, viewportWidth) => {
      checksRun++;
      const res = await evaluate(`${AUDIT_EXPRESSION}(${viewportWidth})`);
      for (const e of res.errors || []) allErrors.push(`[ERROR] ${label}: ${e}`);
      for (const w of res.warnings || []) allWarnings.push(`[WARN]  ${label}: ${w}`);
    };

    for (const vp of VIEWPORTS) {
      await client.send(
        'Emulation.setDeviceMetricsOverride',
        {
          width: vp.width,
          height: vp.height,
          deviceScaleFactor: 1,
          mobile: vp.width <= 480,
        },
        sessionId
      );

      for (const route of routes) {
        const loadPromise = client.waitForEvent('Page.loadEventFired', 10000);
        await client.send('Page.navigate', { url: `${baseUrl}${route}` }, sessionId);
        await loadPromise;
        // Let fonts & layout settle briefly
        await evaluate('document.fonts ? document.fonts.ready.then(() => true) : true');

        await runAudit(`${route} [${vp.name}]`, vp.width);

        // On desktop-1280 resort pages, also exercise interactive tabs, origin pills, and detail drawers!
        if (vp.width === 1280 && route.startsWith('/resorts/')) {
          const tabCount = await evaluate(
            `document.querySelectorAll('[data-mode-tab]').length`
          );
          for (let t = 0; t < tabCount; t++) {
            await evaluate(`document.querySelectorAll('[data-mode-tab]')[${t}]?.click()`);
            await runAudit(`${route} [${vp.name} tab=${t}]`, vp.width);

            // Expand first collapsed row in visible panel & check ScheduleCard + dynamic sidebar budget
            const expanded = await evaluate(`(function() {
              const panel = Array.from(document.querySelectorAll('[data-mode-panel]')).find(p => !p.hidden);
              if (!panel) return null;
              const btn = panel.querySelector('[data-plan-row]:not([hidden]) [data-plan-toggle][aria-expanded="false"]');
              if (!btn) return null;
              btn.click();
              const ctx = document.querySelector('[data-budget-context]')?.textContent?.trim() || '';
              return { ctx };
            })()`);
            if (expanded) {
              await runAudit(`${route} [${vp.name} tab=${t} expanded]`, vp.width);
              if (expanded.ctx !== '目前查看方案') {
                allErrors.push(
                  `[ERROR] ${route} [${vp.name} tab=${t}]: Expanding plan did not update sidebar context to "目前查看方案" (got "${expanded.ctx}")`
                );
              }
            }
          }
        }
      }
    }

    // Deep-link regression check: ?mode=public_transit&city=hiroshima&from=hiroshima must stay on public_transit & switch breadcrumb
    await client.send(
      'Emulation.setDeviceMetricsOverride',
      { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false },
      sessionId
    );
    const dlPromise = client.waitForEvent('Page.loadEventFired', 10000);
    await client.send(
      'Page.navigate',
      { url: `${baseUrl}/resorts/osorakan/?mode=public_transit&city=hiroshima&from=hiroshima` },
      sessionId
    );
    await dlPromise;
    await evaluate('document.fonts ? document.fonts.ready.then(() => true) : true');
    const dlState = await evaluate(`({
      activeTab: document.querySelector('[data-mode-tab].mode-tab--active')?.dataset.modeTab || '',
      crumbRoot: document.querySelector('[data-crumb-root]')?.textContent?.trim() || '',
      crumbGroup: document.querySelector('[data-crumb-group]')?.textContent?.trim() || '',
      activeNav: document.querySelector('[data-nav-tab].nav-tab--active')?.dataset.navTab || '',
    })`);
    checksRun++;
    if (dlState.activeTab !== 'public_transit') {
      allErrors.push(`[ERROR] Deep-link /resorts/osorakan/?mode=public_transit&city=hiroshima&from=hiroshima landed on "${dlState.activeTab}" instead of "public_transit"`);
    }
    if (dlState.crumbRoot !== '城市出發' || dlState.crumbGroup !== '廣島出發') {
      allErrors.push(`[ERROR] Context breadcrumb expected "城市出發 / 廣島出發", got "${dlState.crumbRoot} / ${dlState.crumbGroup}"`);
    }
    if (dlState.activeNav !== 'cities') {
      allErrors.push(`[ERROR] Header nav expected "cities" active when ?city= is present, got "${dlState.activeNav}"`);
    }

    client.close();
  } finally {
    proc.kill();
    server.close();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup errors on Windows
    }
  }

  console.log('=== LAYOUT QA SUMMARY ===');
  console.log(`Audit passes executed: ${checksRun}`);
  console.log(`Warnings: ${allWarnings.length}`);
  console.log(`Errors: ${allErrors.length}`);

  if (allWarnings.length > 0) {
    console.log('\n--- Warnings ---');
    for (const w of allWarnings) console.log(w);
  }
  if (allErrors.length > 0) {
    console.log('\n--- Errors ---');
    for (const e of allErrors) console.error(e);
    process.exit(1);
  }

  console.log('\nLAYOUT QA PASSED!');
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
