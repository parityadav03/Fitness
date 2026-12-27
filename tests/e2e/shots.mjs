// Screenshots for a visual review.
//   node tests/e2e/shots.mjs <folder> [--dark] [--width=390] [--full] [--at=2026-12-29T19:10] account:route[,route ...] [account:route ...]
// Example: node tests/e2e/shots.mjs out --width=1440 visitor:home,pricing anvita:today
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { serve } from '../serve.mjs';
import { inTurns, openApp } from './app.mjs';

const args = process.argv.slice(2);
const flag = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const [folder, ...targets] = args.filter((a) => !a.startsWith('--'));
const dark = args.includes('--dark');
const full = args.includes('--full');
const width = Number(flag('width', 1440));
mkdirSync(folder, { recursive: true });

// The app starts once per account and then moves between pages, as a person would.
const byAccount = new Map();
for (const target of targets) {
  const [who, routes] = target.split(':');
  byAccount.set(who, [...(byAccount.get(who) ?? []), ...routes.split(',')]);
}

const site = await serve();
const browser = await chromium.launch({ channel: 'chrome' });
await inTurns(byAccount, async ([who, routes]) => {
  const { page, context, problems } = await openApp(browser, site.url, { width, height: width < 600 ? 844 : 900, dark, at: flag('at') });
  let first = true;
  for (const route of routes) {
    const before = problems.length;
    try {
      await (first ? page.enter(who, route) : page.goTo(route));
      first = false;
      await page.waitForTimeout(700);
      const name = `${route}-${who}-${width}${dark ? '-dark' : ''}.png`;
      await page.screenshot({ path: join(folder, name), fullPage: full });
      console.log(`${name}${problems.length > before ? `  PROBLEMS: ${problems.slice(before).join(' | ')}` : ''}`);
    } catch (e) {
      console.log(`FAILED ${who}:${route}: ${e.message.split('\n')[0]} ${problems.slice(before).join(' | ')} (showing ${await page.where()})`);
    }
  }
  await context.close();
});
await browser.close();
site.close();
