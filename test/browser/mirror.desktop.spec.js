import { test, expect } from '@playwright/test';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { boot, sb, shot } from './helpers.js';

// Two of the same saint must not be taken for one another; the flash of a hit reads on the second colour too.
for (const id of ROSTER_ORDER) {
  test(`${id} against his double`, async ({ page }) => {
    const { errors } = await boot(page, `autostart,cpu=off,seed=1,p1=${id},p2=${id}`);
    await page.waitForFunction(() => window.__sb.artReady && window.__sb.state.phaseTicks > 40);
    await shot(page, `mirror-${id}`);
    await sb(page, () => { // held in the first tick of the blow
      const { state } = window.__sb;
      Object.assign(state.fighters[1], { action: 'hitstun', actionTick: 0, stun: 16 });
      state.hitstop = 600;
    });
    await page.waitForTimeout(200);
    await shot(page, `mirror-${id}-hit`);
    expect(errors).toEqual([]);
  });
}
