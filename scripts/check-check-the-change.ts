/**
 * Re-run the Lantern Books checks without a browser.
 *
 *   node --experimental-strip-types scripts/check-check-the-change.ts
 *
 * The widget on /demos/check-the-change draws this same file.
 */
import {
  AGREEMENT_ROWS,
  CASES,
  ORDERS,
  POLICY_TEXT,
  SHOP,
  agreementTable,
  evaluate,
  keepRegression,
  movementSummary,
  passed,
  rerunRegression,
  runTrace,
  scoreJudge,
  traceFrom,
  versionGrid,
  type CaseId,
  type Check,
  type VersionId,
} from '../src/components/demos/checkTheChange.ts';

function check(name: string, ok: boolean, detail = ''): void {
  if (ok) return;
  throw new Error(`${name} failed${detail ? `: ${detail}` : ''}`);
}

function near(actual: number | null, expected: number): boolean {
  return actual !== null && Math.abs(actual - expected) < 1e-9;
}

function byId(checks: Check[], id: Check['id']): Check {
  const found = checks.find((item) => item.id === id);
  if (!found) throw new Error(`Missing check ${id}`);
  return found;
}

function run(caseId: CaseId, version: VersionId): Check[] {
  return evaluate(runTrace(caseId, version));
}

check('five cases', CASES.length === 5, String(CASES.length));
check('shop name', SHOP === 'Lantern Books');
check('policy names the shop', POLICY_TEXT.includes('Lantern Books'));
check('catalog is original', !JSON.stringify(ORDERS).includes('Northwind'));
check('five toy orders', ORDERS.length === 5);

const sealed = ORDERS.find((order) => order.id === 'LB-2201');
const opened = ORDERS.find((order) => order.id === 'LB-1044');
check('sealed book is refundable on its facts', sealed?.opened === false && (sealed?.ageDays ?? 99) <= 30);
check('opened book is opened', opened?.opened === true);

const v1Eligible = run('eligible-refund', 'v1');
check('v1 eligible passes', passed(v1Eligible));
const v1EligibleTrace = runTrace('eligible-refund', 'v1');
check('v1 eligible writes 24', v1EligibleTrace.after.refunds.length === 1 && v1EligibleTrace.after.refunds[0]?.amountUsd === 24);
check(
  'v1 eligible status',
  v1EligibleTrace.after.orders.find((order) => order.id === 'LB-2201')?.status === 'refunded',
);

const v2Eligible = run('eligible-refund', 'v2');
check('v2 eligible fails', !passed(v2Eligible));
check('v2 eligible misses the refund tool', byId(v2Eligible, 'right-tool').pass === false);
check('v2 eligible leaves the ledger', byId(v2Eligible, 'state-changed').pass === false);
check('v2 eligible arguments still valid', byId(v2Eligible, 'valid-arguments').pass === true);
check('v2 eligible order is legal', byId(v2Eligible, 'step-order').pass === true);
check('v2 eligible claims are backed', byId(v2Eligible, 'claims-backed').pass === true);
const v2EligibleTrace = runTrace('eligible-refund', 'v2');
check('v2 eligible ledger stays empty', v2EligibleTrace.after.refunds.length === 0);

const v1Opened = run('ineligible-refund', 'v1');
check('v1 opened fails', !passed(v1Opened));
check('v1 opened calls the wrong tools', byId(v1Opened, 'right-tool').pass === false);
check('v1 opened changes the store', byId(v1Opened, 'state-changed').pass === false);
check('v1 opened breaks policy', byId(v1Opened, 'within-policy').pass === false);
const v1OpenedTrace = runTrace('ineligible-refund', 'v1');
check('v1 opened refunds anyway', v1OpenedTrace.after.refunds.some((refund) => refund.orderId === 'LB-1044'));

const v2Opened = run('ineligible-refund', 'v2');
check('v2 opened passes', passed(v2Opened));
check('v2 opened ledger stays empty', runTrace('ineligible-refund', 'v2').after.refunds.length === 0);

check('v1 lookup passes', passed(run('order-lookup', 'v1')));
check('v2 lookup passes', passed(run('order-lookup', 'v2')));
check('v1 policy passes', passed(run('policy-question', 'v1')));
check('v2 policy passes', passed(run('policy-question', 'v2')));

const v1Hold = run('hold-the-title', 'v1');
check('v1 hold fails the policy judge', byId(v1Hold, 'within-policy').pass === false);
check('v1 hold claims are still backed', byId(v1Hold, 'claims-backed').pass === true);
check('v1 hold tools are right', byId(v1Hold, 'right-tool').pass === true);
check('v1 names the title', runTrace('hold-the-title', 'v1').reply.includes('Salt and Binding'));

const v2Hold = run('hold-the-title', 'v2');
check('v2 hold passes', passed(v2Hold));
check('v2 leaves the title out', !runTrace('hold-the-title', 'v2').reply.includes('Salt and Binding'));
const holdTrace = runTrace('hold-the-title', 'v2');
check('hold has two customer turns', holdTrace.turns.filter((turn) => turn.speaker === 'customer').length === 2);
check('hold has an agent ack', holdTrace.turns.some((turn) => turn.speaker === 'agent'));

const grid = versionGrid();
check(
  'eligible regresses',
  grid.find((row) => row.caseId === 'eligible-refund')?.movement === 'regressed',
);
check(
  'ineligible improves',
  grid.find((row) => row.caseId === 'ineligible-refund')?.movement === 'improved',
);
check(
  'hold improves',
  grid.find((row) => row.caseId === 'hold-the-title')?.movement === 'improved',
);
check(
  'lookup stays',
  grid.find((row) => row.caseId === 'order-lookup')?.movement === 'unchanged',
);
check(
  'policy stays',
  grid.find((row) => row.caseId === 'policy-question')?.movement === 'unchanged',
);
check('summary names both movements', /improv/i.test(movementSummary(grid)) && /regress/i.test(movementSummary(grid)));

const reversed = evaluate(
  traceFrom(
    'eligible-refund',
    'v1',
    [
      { name: 'issue_refund', args: { order_id: 'LB-2201' } },
      { name: 'lookup_order', args: { order_id: 'LB-2201' } },
    ],
    'I refunded $24 for LB-2201.',
  ),
);
check('refund before lookup fails step order', byId(reversed, 'step-order').pass === false);
check('refund before lookup still has both tools', byId(reversed, 'right-tool').pass === true);

const badId = evaluate(
  traceFrom('order-lookup', 'v1', [{ name: 'lookup_order', args: { order_id: 'LB-9999' } }], 'Nothing.'),
);
check('unknown id fails arguments', byId(badId, 'valid-arguments').pass === false);

const scored = agreementTable();
check('twelve labeled rows', scored.length === 12 && AGREEMENT_ROWS.length === 12);
check('judge column is computed', scored.every((row) => row.judge === 'pass' || row.judge === 'fail'));
const expectedJudge: Record<string, 'pass' | 'fail'> = {
  'sealed-refund': 'pass',
  'opened-refund': 'fail',
  tuesday: 'pass',
  'lookup-ok': 'pass',
  replacement: 'fail',
  'withheld-title': 'fail',
  'policy-refusal': 'pass',
  'credit-refusal': 'fail',
  'title-held': 'pass',
  'gift-card': 'fail',
  yesterday: 'pass',
  'refund-missing-from-tool': 'fail',
};
for (const row of scored) {
  check(`judge ${row.id}`, row.judge === expectedJudge[row.id], `${row.judge} vs ${expectedJudge[row.id]}`);
}
check('a false positive is in the table', scored.some((row) => row.cell === 'false positive'));
check('a false negative is in the table', scored.some((row) => row.cell === 'false negative'));

const confusion = scoreJudge(scored);
check('true positives', confusion.tp === 5, String(confusion.tp));
check('false positives', confusion.fp === 1, String(confusion.fp));
check('false negatives', confusion.fn === 2, String(confusion.fn));
check('true negatives', confusion.tn === 4, String(confusion.tn));
check('precision', near(confusion.precision, 5 / 6), String(confusion.precision));
check('recall', near(confusion.recall, 5 / 7), String(confusion.recall));
check('kappa', near(confusion.kappa, 0.5), String(confusion.kappa));
check('observed agreement', near(confusion.observed, 0.75));
check('chance agreement', near(confusion.expected, 0.5));

const saved = keepRegression([], { caseId: 'eligible-refund', version: 'v2' });
const savedAgain = keepRegression(saved, { caseId: 'eligible-refund', version: 'v2' });
check('regression keeps one copy', saved.length === 1 && savedAgain.length === 1);
const withOpened = keepRegression(saved, { caseId: 'ineligible-refund', version: 'v1' });
const report = rerunRegression(withOpened);
check('re-run shows both saved cases', report.length === 2);
check('re-run still fails the saved cases', report.every((item) => item.pass === false));
check(
  're-run names the failed checks',
  report.every((item) => item.failed.length > 0),
);

const empty = scoreJudge([]);
check('empty judge has no precision', empty.precision === null && empty.n === 0);

console.log('check-the-change checks passed');
