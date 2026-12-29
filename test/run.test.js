import { test, assert, calls, reset, fx } from './harness.js';
import { judge, scanOnce, line, filterRows, run } from '../index.js';

test('clean audit has no flags', () => { assert.deepEqual(judge(fx.audit), []); });
test('flags authorities, concentration and serial devs', () => { const f = judge({ mint_authority_disabled: false, freeze_authority_disabled: false, top10_pct: 60, creator_launches: 9, creator_graduations: 0 }); assert.equal(f.length, 4); });
test('scan audits each new launch once', async () => { reset(); const seen = new Set(); const a = await scanOnce(seen); assert.equal(a.length, fx.launches.launches.length); assert.ok(line(a[0]).includes(a[0].coin.mint)); reset(); const b = await scanOnce(seen); assert.equal(b.length, 0); assert.equal(calls.length, 1); });
const rows = [{ coin: { mint: 'a' }, flags: [] }, { coin: { mint: 'b' }, flags: ['x'] }];
test('--only-clean keeps only rows without flags', () => { assert.deepEqual(filterRows(rows, { 'only-clean': true }).map((r) => r.coin.mint), ['a']); });
test('--only-risky keeps only rows with flags', () => { assert.deepEqual(filterRows(rows, { 'only-risky': true }).map((r) => r.coin.mint), ['b']); });
test('no filter keeps every row', () => { assert.equal(filterRows(rows, {}).length, 2); });
test('both filters together throw', async () => {
  assert.throws(() => filterRows(rows, { 'only-clean': true, 'only-risky': true }), /cannot be used together/);
  await assert.rejects(run({ once: true, 'only-clean': true, 'only-risky': true }), /cannot be used together/);
});
test('run --once --only-risky prints only risky launches', async () => {
  reset();
  const out = []; const orig = console.log; console.log = (s) => out.push(s);
  try { await run({ once: true, 'only-risky': true }); } finally { console.log = orig; }
  assert.ok(out.every((l) => l.startsWith('RISKY')));
});

test('judge deduplicates overlapping red flags', () => { const f = judge({ suspicious: true, red_flags: ['marked suspicious', 'Marked Suspicious', 'other flag', 'other flag'] }); assert.deepEqual(f, ['marked suspicious', 'other flag']); });

test('run respects --max-top10 0 and validates numeric flags before scanning (#1)', async () => {
  for (const args of [{ 'max-top10': '-5' }, { 'max-top10': '101' }, { 'max-top10': 'abc' }, { 'max-top10': '' }, { 'max-top10': true }, { interval: '0' }, { interval: '-1' }, { interval: 'abc' }, { interval: true }]) {
    reset();
    await assert.rejects(run({ once: true, ...args }), /Invalid --(max-top10|interval) value/);
    assert.equal(calls.length, 0);
  }
  reset();
  const out = []; const orig = console.log; console.log = (s) => out.push(s);
  try { await run({ once: true, 'max-top10': '0' }); } finally { console.log = orig; }
  assert.ok(out.length > 0);
  assert.ok(out.some((l) => l.startsWith('RISKY')));
  assert.ok(judge({ top10_pct: 1 }, { maxTop10: 0 }).includes('top 10 hold 1%'));
  reset();
  await assert.rejects(run({ once: true, interval: '2147484' }), /Invalid --interval value/);
  assert.equal(calls.length, 0);
});

test('defaults are maxTop10 30 and interval 15 (#1)', async () => {
  assert.deepEqual(judge({ top10_pct: 30 }), []);
  assert.ok(judge({ top10_pct: 31 }).includes('top 10 hold 31%'));
  reset();
  const out = []; const orig = console.log; console.log = (s) => out.push(s);
  const originalSetTimeout = globalThis.setTimeout;
  const stop = new Error('stop after the first scan');
  let delay;
  globalThis.setTimeout = (_callback, ms) => { delay = ms; throw stop; };
  try {
    await assert.rejects(run({}), (error) => error === stop);
  } finally {
    globalThis.setTimeout = originalSetTimeout;
    console.log = orig;
  }
  assert.equal(delay, 15000);
  assert.equal(out.length, fx.launches.launches.length);
  assert.ok(out.every((l) => l.startsWith('ok')));
});
