import { test, assert, calls, reset, fx } from './harness.js';
import { judge, scanOnce, line } from '../index.js';

test('clean audit has no flags', () => { assert.deepEqual(judge(fx.audit), []); });
test('flags authorities, concentration and serial devs', () => { const f = judge({ mint_authority_disabled: false, freeze_authority_disabled: false, top10_pct: 60, creator_launches: 9, creator_graduations: 0 }); assert.equal(f.length, 4); });
test('scan audits each new launch once', async () => { reset(); const seen = new Set(); const a = await scanOnce(seen); assert.equal(a.length, fx.launches.launches.length); assert.ok(line(a[0]).includes(a[0].coin.mint)); reset(); const b = await scanOnce(seen); assert.equal(b.length, 0); assert.equal(calls.length, 1); });
