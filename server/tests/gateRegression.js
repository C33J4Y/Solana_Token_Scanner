/**
 * Hard-gate regression tests (spec acceptance criteria).
 *
 * Locks in the CATWIF/TMB/BIF cases so the gate-vs-score separation stays fixed:
 * a token failing ANY concentration gate must be REJECTED with a coded reason,
 * never scored into a BUY, and never paper-traded — regardless of Signal/Flow.
 *
 * Run:  node server/tests/gateRegression.js   (also: npm test)
 */
const assert = require('assert');
const { runHardGate } = require('../services/filters/hardGate');
const { runPipeline } = require('../services/filters/pipeline');

let pass = 0, fail = 0;
const results = [];
async function t(name, fn) {
  try { await fn(); results.push(['✓', name]); pass++; }
  catch (e) { results.push(['✗', `${name}\n      ${e.message}`]); fail++; }
}

// A token that clears authorities + LP so the concentration gates are what decide.
function base(overrides) {
  return {
    mintAddress: 'TestMint1111111111111111111111111111111111',
    symbol: 'TEST', name: 'Test',
    isMintable: false, isFreezable: false, lpLocked: true, lpBurned: false,
    top10Pct: 18, insidersPct: 0, snipersPct: 1, bundlerPct: 2,
    // scores that WOULD produce a BUY if scoring were reached
    flowScore: 52, signalScore: 73,
    ...overrides,
  };
}

(async () => {
  // === CATWIF — the reported bug: clean everything except bundlers ===
  await t('CATWIF: rejected on bundlers (12.8% > 5%), no BUY', async () => {
    const token = base({ top10Pct: 23.99, insidersPct: 0.0, snipersPct: 0.25, bundlerPct: 12.8 });
    const g = runHardGate(token);
    assert.strictEqual(g.passed, false, 'gate should reject');
    assert.strictEqual(g.gate, 'bundlers');
    assert.ok(/bundlers 12\.8% > max 5%/.test(g.reason), `reason was: ${g.reason}`);

    // And the full pipeline must not emit a BUY (short-circuits before scoring).
    // Use a token WITHOUT pre-set scores, mirroring real enrichDeep output —
    // entryValidation is what assigns signalType/signalScore, and it is never
    // reached on a gate failure.
    const { flowScore, signalScore, ...preScore } = token;
    const r = await runPipeline(preScore, { mode: 'alpha' });
    assert.strictEqual(r.passed, false);
    assert.strictEqual(r.failedStage, 'hard_gate');
    assert.strictEqual(r.signalType, undefined, 'no signal type may be produced');
    assert.strictEqual(r.signalScore, undefined, 'no signal score may be produced');
    assert.notStrictEqual(r.signalType, 'buy');
  });

  // === Case B (TMB-type): clean top-10, dirty bundler ===
  await t('Case B/TMB: clean top-10 (4.35%) but bundlers 15.6% -> rejected (bundlers)', async () => {
    const g = runHardGate(base({ top10Pct: 4.35, insidersPct: 0, snipersPct: 0, bundlerPct: 15.6 }));
    assert.strictEqual(g.passed, false);
    assert.strictEqual(g.gate, 'bundlers');
  });

  // === Case C (BIF-type): clean bundler, dirty top-10 + insiders ===
  await t('Case C/BIF: bundlers 3.6% ok but top-10 67.59% -> rejected (top10)', async () => {
    const g = runHardGate(base({ bundlerPct: 3.6, top10Pct: 67.59, insidersPct: 60.0 }));
    assert.strictEqual(g.passed, false);
    // top-10 is evaluated before insiders; either is a valid independent reject
    assert.ok(g.gate === 'top10' || g.gate === 'insiders', `gate was ${g.gate}`);
  });

  // === Independence: each concentration gate must reject on its own ===
  await t('independent: top-10 alone (45%) rejects', async () => {
    assert.strictEqual(runHardGate(base({ top10Pct: 45 })).gate, 'top10');
  });
  await t('independent: insiders alone (13%) rejects', async () => {
    assert.strictEqual(runHardGate(base({ insidersPct: 13 })).gate, 'insiders');
  });
  await t('independent: bundlers alone (6%) rejects', async () => {
    assert.strictEqual(runHardGate(base({ bundlerPct: 6 })).gate, 'bundlers');
  });
  await t('independent: snipers alone (8%) rejects', async () => {
    assert.strictEqual(runHardGate(base({ snipersPct: 8 })).gate, 'snipers');
  });

  // === Authority / LP fail-closed ===
  await t('mint authority active -> rejected', async () => {
    assert.strictEqual(runHardGate(base({ isMintable: true })).gate, 'mint_authority');
  });
  await t('mint authority unknown (null) -> rejected fail-closed', async () => {
    const g = runHardGate(base({ isMintable: null }));
    assert.strictEqual(g.passed, false);
    assert.ok(/unknown/.test(g.reason));
  });
  await t('LP not locked/burned -> rejected', async () => {
    assert.strictEqual(runHardGate(base({ lpLocked: false, lpBurned: false })).gate, 'lp_status');
  });

  // === Fail-open on unknown concentration (split policy) ===
  await t('unknown bundler (null) -> passes with warning flag', async () => {
    const g = runHardGate(base({ bundlerPct: null }));
    assert.strictEqual(g.passed, true);
    assert.ok(g.warnings.includes('bundlers_pct_unknown'));
  });

  // === Case D: all gates pass -> proceed ===
  await t('Case D: all gates pass -> gate proceeds', async () => {
    const g = runHardGate(base({ top10Pct: 18, insidersPct: 0, snipersPct: 1, bundlerPct: 2 }));
    assert.strictEqual(g.passed, true);
  });

  for (const [mark, name] of results) console.log(`  ${mark} ${name}`);
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
