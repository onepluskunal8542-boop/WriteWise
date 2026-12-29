const { chromium } = require('playwright-core');

const BASE = 'https://writewise-rho-lovat.vercel.app';
const SHOTS = '/home/user/deploy-shots';
const EXE = '/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome';

const checks = [];
const apiFails = [];
function rec(name, ok, extra) {
  checks.push({ name, ok: !!ok, extra: extra || '' });
  console.log((ok ? 'PASS' : 'FAIL') + ' | ' + name + (extra ? ' | ' + extra : ''));
}
function short(u) { try { return new URL(u).pathname; } catch (e) { return u; } }
async function bodyText(page) {
  return await page.evaluate(() => document.body ? document.body.textContent || '' : '');
}
async function tryFill(page, strategies, value) {
  for (const s of strategies) {
    try {
      const loc = s();
      if (await loc.count() > 0) { await loc.first().fill(value); return true; }
    } catch (e) { /* try next */ }
  }
  return false;
}

(async () => {
  const stamp = Date.now();
  const email = 'browser2-' + stamp + '@writewise.example';
  const password = 'BrowserTest1!' + String(stamp).slice(-4);
  const fullName = 'Browser Test Two';

  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(30000);
    page.on('response', (r) => {
      try {
        const u = r.url();
        if (u.includes('/api/v1/') && r.status() >= 400) apiFails.push(r.status() + ' ' + short(u));
      } catch (e) {}
    });

    // 1) Landing
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2500);
    let txt = await bodyText(page);
    rec('landing loads with WriteWise', /WriteWise/i.test(txt), short(page.url()));
    await page.screenshot({ path: SHOTS + '/landing-fixed.png' });

    // 2) Register via UI
    await page.goto(BASE + '/register', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(1500);
    const okName = await tryFill(page, [
      () => page.getByLabel(/full name/i),
      () => page.locator('input[name="full_name"]'),
      () => page.locator('input[placeholder*="name" i]'),
    ], fullName);
    const okEmail = await tryFill(page, [
      () => page.getByLabel(/email/i),
      () => page.locator('input[name="email"]'),
      () => page.locator('input[type="email"]'),
    ], email);
    const okPw = await tryFill(page, [
      () => page.getByLabel(/^password/i),
      () => page.locator('input[name="password"]'),
      () => page.locator('input[type="password"]').first(),
    ], password);
    const okPw2 = await tryFill(page, [
      () => page.getByLabel(/confirm/i),
      () => page.locator('input[name="confirm_password"]'),
      () => page.locator('input[type="password"]').nth(1),
    ], password);
    rec('register form filled', okName && okEmail && okPw && okPw2,
      'name=' + okName + ' email=' + okEmail + ' pw=' + okPw + ' pw2=' + okPw2);

    let checked = false;
    try {
      const cb = page.getByLabel(/agree|terms/i).first();
      if (await cb.count() > 0) { await cb.check({ timeout: 5000 }); checked = true; }
    } catch (e) {}
    if (!checked) {
      try { await page.locator('input[type="checkbox"]').first().check({ force: true, timeout: 5000 }); checked = true; } catch (e) {}
    }
    rec('terms checkbox checked', checked);

    let submitted = false;
    try {
      const btn = page.locator('button[type="submit"]').first();
      if (await btn.count() > 0) { await btn.click({ timeout: 8000 }); submitted = true; }
    } catch (e) {}
    if (!submitted) {
      try { await page.getByRole('button', { name: /create|register|sign up/i }).first().click({ timeout: 8000 }); submitted = true; } catch (e) {}
    }
    rec('register submitted', submitted);

    let onApp = false;
    try {
      await page.waitForURL(/\/app\/?($|\?)/, { timeout: 90000 });
      onApp = true;
    } catch (e) { onApp = /\/app/.test(page.url()) && !/login/.test(page.url()); }
    rec('register lands on /app dashboard', onApp, short(page.url()));
    await page.waitForTimeout(2500);
    txt = await bodyText(page);
    rec('dashboard content visible', /document/i.test(txt), short(page.url()));
    await page.screenshot({ path: SHOTS + '/dashboard-fixed.png' });

    if (!onApp) {
      await page.screenshot({ path: SHOTS + '/register-fail.png' });
      console.log('EARLY EXIT: not on /app after register');
      const core = checks.slice(0, 6);
      console.log('SUMMARY ' + JSON.stringify({ passed: core.filter(c => c.ok).length, failed: core.filter(c => !c.ok).length, checks, apiFails: [...new Set(apiFails)] }));
      process.exit(1);
    }

    // 3) KEY TEST: session persists across reload
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3500);
    rec('session persists after reload (stays on /app)', /\/app/.test(page.url()) && !/login/.test(page.url()), short(page.url()));

    // 4) Direct protected routes while authenticated
    await page.goto(BASE + '/app/templates', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    rec('templates route stays authenticated', /templates/.test(page.url()) && !/login/.test(page.url()), short(page.url()));
    await page.screenshot({ path: SHOTS + '/templates-fixed.png' });

    await page.goto(BASE + '/app/analytics', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    rec('analytics route stays authenticated', /analytics/.test(page.url()) && !/login/.test(page.url()), short(page.url()));
    await page.screenshot({ path: SHOTS + '/analytics-fixed.png' });

    await page.goto(BASE + '/settings', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    rec('settings route stays authenticated', /settings/.test(page.url()) && !/login/.test(page.url()), short(page.url()));
    await page.screenshot({ path: SHOTS + '/settings-fixed.png' });

    // 5) Editor: create new document (best effort)
    await page.goto(BASE + '/app', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2500);
    let editorOpened = false, editorInfo = '';
    try {
      const btn = page.getByRole('button', { name: /new document|new doc|create document/i }).first();
      if (await btn.count() > 0) { await btn.click({ timeout: 8000 }); }
      else {
        const link = page.getByRole('link', { name: /new document|new doc|create document/i }).first();
        if (await link.count() > 0) await link.click({ timeout: 8000 });
      }
      await page.waitForTimeout(4000);
      editorInfo = short(page.url());
      txt = await bodyText(page);
      editorOpened = /documents\/|editor|edit/i.test(page.url()) || /untitled/i.test(txt);
    } catch (e) { editorInfo = 'error: ' + e.message.split('\n')[0]; }
    rec('editor opens for new document (best effort)', editorOpened, editorInfo);

    // 6) AI Studio (best effort)
    let aiInfo = '', aiOk = false;
    try {
      await page.goto(BASE + '/app', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(2000);
      const link = page.getByRole('link', { name: /AI Studio|AI tools/i }).first();
      if (await link.count() > 0) { await link.click({ timeout: 8000 }); }
      else { await page.goto(BASE + '/app/ai-studio', { waitUntil: 'domcontentloaded', timeout: 60000 }); }
      await page.waitForTimeout(3000);
      aiInfo = short(page.url());
      aiOk = /ai/i.test(page.url()) && !/login/.test(page.url());
    } catch (e) { aiInfo = 'error: ' + e.message.split('\n')[0]; }
    rec('AI Studio reachable (best effort)', aiOk, aiInfo);

    // 7) Logout then protected route must bounce to login (best effort)
    let logoutInfo = 'not attempted';
    try {
      await page.goto(BASE + '/app', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(2000);
      const menuBtn = page.getByRole('button', { name: /account|profile|menu/i }).first();
      if (await menuBtn.count() > 0) await menuBtn.click({ timeout: 6000 });
      await page.waitForTimeout(1200);
      const lo = page.getByRole('button', { name: /log out|logout|sign out/i }).first();
      if (await lo.count() > 0) { await lo.click({ timeout: 6000 }); logoutInfo = 'clicked logout'; }
      else {
        const lo2 = page.getByRole('link', { name: /log out|logout|sign out/i }).first();
        if (await lo2.count() > 0) { await lo2.click({ timeout: 6000 }); logoutInfo = 'clicked logout link'; }
      }
      await page.waitForTimeout(2500);
      logoutInfo += ' -> ' + short(page.url());
      await page.goto(BASE + '/app', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(3000);
      rec('after logout /app redirects to login (best effort)', /login/.test(page.url()), short(page.url()));
    } catch (e) { rec('after logout /app redirects to login (best effort)', false, 'error: ' + e.message.split('\n')[0]); }
    console.log('logout info: ' + logoutInfo);
    await ctx.close();

    // 8) Mobile landing
    const mctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mpage = await mctx.newPage();
    await mpage.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await mpage.waitForTimeout(2500);
    const noHScroll = await mpage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2);
    txt = await bodyText(mpage);
    rec('mobile landing renders without horizontal scroll', noHScroll && /WriteWise/i.test(txt));
    await mpage.screenshot({ path: SHOTS + '/mobile-landing-fixed.png' });
    await mctx.close();

    const coreNames = ['landing loads', 'register form', 'register lands', 'dashboard content', 'session persists', 'templates route', 'analytics route', 'settings route', 'mobile landing'];
    const core = checks.filter(c => coreNames.some(n => c.name.startsWith(n)));
    const passed = core.filter(c => c.ok).length;
    console.log('SUMMARY ' + JSON.stringify({ corePassed: passed + '/' + core.length, checks, apiFails: [...new Set(apiFails)] }));
    await browser.close();
    process.exit(passed === core.length ? 0 : 1);
  } catch (e) {
    console.log('FATAL ' + e.message.split('\n')[0]);
    console.log('SUMMARY ' + JSON.stringify({ fatal: true, checks, apiFails: [...new Set(apiFails)] }));
    try { await browser.close(); } catch (err) {}
    process.exit(2);
  }
})();
