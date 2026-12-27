// Opens the built app in its own browser context and collects anything that goes wrong.
import os from 'node:os';

const LOCAL = /^(http:\/\/127\.0\.0\.1|data:|blob:)/;
/** Pages open at once: half the processor, so whatever else is running on this machine keeps working. */
const AT_ONCE = Math.max(2, Math.min(4, Math.floor(os.cpus().length / 2)));

/** Run `work` for every item, a few at a time. */
export async function inTurns(items, work, atOnce = AT_ONCE) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(atOnce, queue.length) }, async () => {
    while (queue.length) await work(queue.shift());
  }));
}

/**
 * @param options width, height, dark, `at` ("2026-12-29T19:10", a local time to start from), `storage: false` (blocks localStorage), `touch`
 */
export async function openApp(browser, url, { width = 1440, height = 900, dark = false, at, storage = true, touch = width < 900 } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light', hasTouch: touch, locale: 'en-IN' });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const problems = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text().slice(0, 300)}`);
  });
  page.on('pageerror', (e) => problems.push(`exception: ${e.message.slice(0, 300)}`));
  page.on('request', (r) => !LOCAL.test(r.url()) && problems.push(`outside request: ${r.url()}`));
  page.on('dialog', (d) => {
    problems.push(`browser dialog: ${d.message()}`);
    void d.dismiss();
  });
  if (at) {
    await page.clock.install({ time: new Date(at) });
  }
  if (!storage) {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } });
    });
  }

  /** Follow a link inside the app. */
  page.goTo = async (route) => {
    await page.evaluate((r) => { location.hash = r; }, route);
    await page.waitForFunction((r) => location.hash === `#${r}`, route);
    await page.settle();
  };
  /** Wait until no page is loading. */
  page.settle = async () => {
    await page.waitForFunction(() => document.querySelector('#main') && !document.querySelector('#main [aria-busy="true"]'));
  };
  /** Use the switcher in the demo bar, as a person would. */
  page.as = async (id) => {
    await page.getByTestId('switcher').click();
    const row = page.locator(`[data-account="${id}"]`);
    if (!(await row.count())) await page.getByRole('button', { name: 'Show every account' }).click();
    await row.click();
    await page.settle();
  };
  page.enter = async (who, route) => {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.settle();
    if (who && who !== 'visitor') await page.as(who);
    if (route) await page.goTo(route);
  };
  /** What the page shows right now, for failure messages. */
  page.where = () => page.evaluate(() => `#${location.hash.slice(1)}, loading ${document.querySelectorAll('[aria-busy="true"]').length}, "${document.querySelector('#main')?.innerText.replace(/\s+/g, ' ').slice(0, 90) ?? 'no #main'}"`).catch((e) => e.message.split('\n')[0]);
  /** The saved database. */
  page.db = () => page.evaluate(() => new Promise((done) => setTimeout(() => done(JSON.parse(localStorage.getItem('dayform:state')).db), 350)));
  return { page, context, problems };
}
