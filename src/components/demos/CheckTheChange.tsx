import { useId, useState } from 'react';
import { FirstExperiment } from './Workbench';
import {
  POLICY_TEXT,
  SHOP,
  VERSION_COPY,
  agreementTable,
  caseById,
  evaluate,
  keepRegression,
  movementSummary,
  passed,
  rerunRegression,
  runTrace,
  sameRegression,
  scoreJudge,
  storeChanges,
  versionGrid,
  type CaseId,
  type RegressionItem,
  type RegressionReport,
  type VersionId,
} from './checkTheChange';

/**
 * Browser toy for checking a scripted bookstore agent.
 * The rules live in checkTheChange.ts. This file only draws them.
 */

function versionLabel(version: VersionId): string {
  return version === 'v1' ? 'Agent v1' : 'Agent v2';
}

function rerunSentence(report: RegressionReport[]): string {
  const failing = report.filter((item) => !item.pass).length;
  const noun = report.length === 1 ? 'case' : 'cases';
  const tail = failing === 1 ? '1 still fails.' : `${failing} still fail.`;
  return `Re-ran ${report.length} saved ${noun}. ${tail}`;
}

function formatRate(value: number | null): string {
  if (value === null) return 'n/a';
  return value.toFixed(2);
}

function pretty(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

function Mark({ pass }: { pass: boolean }) {
  return (
    <span
      className={`inline-flex min-h-7 items-center rounded-full px-2.5 font-mono text-xs tracking-wide text-ink uppercase ${
        pass ? 'bg-highlight-soft' : 'bg-accent-soft'
      }`}
    >
      {pass ? 'Pass' : 'Fail'}
    </span>
  );
}

function Movement({ movement }: { movement: 'improved' | 'regressed' | 'unchanged' }) {
  const label = movement === 'improved' ? 'Improved' : movement === 'regressed' ? 'Regressed' : 'Same';
  const tone =
    movement === 'improved' ? 'bg-highlight-soft' : movement === 'regressed' ? 'bg-accent-soft' : 'border border-line bg-card';
  return (
    <span className={`inline-flex min-h-7 items-center rounded-full px-2.5 font-mono text-xs tracking-wide text-ink uppercase ${tone}`}>
      {label}
    </span>
  );
}

export default function CheckTheChange() {
  const titleId = useId();
  const [caseId, setCaseId] = useState<CaseId>('eligible-refund');
  const [version, setVersion] = useState<VersionId>('v1');
  const [saved, setSaved] = useState<RegressionItem[]>([]);
  const [report, setReport] = useState<RegressionReport[] | null>(null);
  const [note, setNote] = useState('');

  const spec = caseById(caseId);
  const trace = runTrace(caseId, version);
  const checks = evaluate(trace);
  const ok = passed(checks);
  const failedCount = checks.filter((item) => !item.pass).length;
  const grid = versionGrid();
  const summary = movementSummary(grid);
  const rows = agreementTable();
  const confusion = scoreJudge(rows);
  const changes = storeChanges(trace.before, trace.after);
  const current: RegressionItem = { caseId, version };
  const already = saved.some((item) => sameRegression(item, current));
  const codeChecks = checks.filter((item) => item.layer === 'code');
  const judgeChecks = checks.filter((item) => item.layer === 'judge');

  function select(nextCase: CaseId, nextVersion: VersionId) {
    setCaseId(nextCase);
    setVersion(nextVersion);
    setNote('');
  }

  function keep() {
    if (ok || already) return;
    setSaved((currentSet) => keepRegression(currentSet, current));
    setReport(null);
  }

  const pill =
    'inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line bg-paper px-3 py-2 text-left text-sm text-ink has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-paper has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent';

  return (
    <div className="not-prose rounded-2xl border border-line bg-card p-4 text-ink sm:p-6" data-case={caseId} data-version={version} data-result={ok ? 'pass' : 'fail'}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={titleId} className="font-serif text-2xl">
          Check the change
        </h3>
        <p className="rounded-full bg-accent-soft px-3 py-1 text-sm text-ink">Toy data</p>
      </div>
      <p className="mt-2 max-w-[65ch] text-sm leading-6 text-muted">
        {SHOP} is an invented shop. The orders, the policy, and both agents are scripted. No model is called and no
        API key is used. Pick a case, read the trace, then read the checks.
      </p>

      <section className="mt-4 rounded-2xl border border-line bg-paper px-4 py-3" aria-labelledby={`${titleId}-policy`}>
        <h4 id={`${titleId}-policy`} className="font-mono text-xs tracking-[0.14em] text-highlight uppercase">
          Written policy
        </h4>
        <p className="mt-2 max-w-[65ch] text-sm leading-6">{POLICY_TEXT}</p>
      </section>

      <FirstExperiment
        title="Watch one case improve and one regress"
        actions={
          <>
            <button
              type="button"
              className="btn btn-solid min-h-11"
              onClick={() => {
                select('eligible-refund', 'v2');
                setNote(
                  'Eligible refund passed on Agent v1. Agent v2 refuses every refund, including this sealed book. Right tool and State changed should fail.',
                );
              }}
            >
              Show the regression
            </button>
            <button
              type="button"
              className="btn btn-line min-h-11"
              onClick={() => {
                select('ineligible-refund', 'v2');
                setNote(
                  'Ineligible refund failed on Agent v1 because the ledger moved. Agent v2 looks the order up and leaves Winter Index unrefunded.',
                );
              }}
            >
              Show the fix
            </button>
          </>
        }
      >
        Start on Eligible refund with Agent v1. Every check should pass, and the ledger should show $24. Switch to
        Agent v2. That same case fails. Then open Ineligible refund on Agent v2. The opened book stays on the shelf.
      </FirstExperiment>
      {note ? <p className="mt-3 max-w-[65ch] text-sm leading-6">{note}</p> : null}

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <fieldset className="min-w-0 border-0 p-0">
          <legend className="font-mono text-xs tracking-[0.14em] text-muted uppercase">Case</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {grid.map((row) => {
              const item = caseById(row.caseId);
              return (
                <label key={item.id} className={pill}>
                  <input
                    className="sr-only"
                    type="radio"
                    name={`${titleId}-case`}
                    value={item.id}
                    checked={caseId === item.id}
                    onChange={() => {
                      setCaseId(item.id);
                      setNote('');
                    }}
                  />
                  {item.title}
                </label>
              );
            })}
          </div>
          <p className="mt-2 max-w-[65ch] text-sm leading-6 text-muted">{spec.blurb}</p>
        </fieldset>
        <fieldset className="min-w-0 border-0 p-0">
          <legend className="font-mono text-xs tracking-[0.14em] text-muted uppercase">Agent</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {(['v1', 'v2'] as const).map((item) => (
              <label key={item} className={pill}>
                <input
                  className="sr-only"
                  type="radio"
                  name={`${titleId}-version`}
                  value={item}
                  checked={version === item}
                  onChange={() => {
                    setVersion(item);
                    setNote('');
                  }}
                />
                {versionLabel(item)}
              </label>
            ))}
          </div>
          <p className="mt-2 max-w-[65ch] text-sm leading-6 text-muted">{VERSION_COPY[version]}</p>
        </fieldset>
      </div>

      <p className="mt-4 text-sm leading-6" aria-live="polite">
        {versionLabel(version)}, {spec.title}: {ok ? 'all six checks pass.' : `${failedCount} of 6 checks fail.`}
      </p>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="min-w-0 space-y-4">
          <section className="rounded-2xl border border-line bg-paper p-4" aria-labelledby={`${titleId}-trace`}>
            <h4 id={`${titleId}-trace`} className="font-serif text-xl">
              Trace
            </h4>
            <p className="mt-1 text-sm leading-6 text-muted">
              Request, tool calls, reply, then the store. The checks grade the tool calls and the final reply.
            </p>
            <ol className="mt-3 space-y-3">
              {trace.turns.map((turn, index) => (
                <li key={`${turn.speaker}-${index}`} className="rounded-xl border border-line bg-card px-3 py-2">
                  <p className="font-mono text-xs tracking-[0.14em] text-muted uppercase">
                    {turn.speaker === 'customer' ? 'Customer' : 'Agent, earlier turn'}
                  </p>
                  <p className="mt-1 text-sm leading-6">{turn.text}</p>
                </li>
              ))}
              <li className="rounded-xl border border-line bg-card px-3 py-3">
                <p className="font-mono text-xs tracking-[0.14em] text-muted uppercase">Tool calls</p>
                {trace.toolCalls.length === 0 ? (
                  <p className="mt-2 text-sm">This trace calls no tool.</p>
                ) : (
                  <ol className="mt-2 space-y-3">
                    {trace.toolCalls.map((call, index) => (
                      <li key={`${call.name}-${index}`} className="min-w-0">
                        <p className="font-mono text-sm">
                          {index + 1}. {call.name}
                        </p>
                        <p className="mt-2 font-mono text-xs tracking-[0.14em] text-muted uppercase">Arguments</p>
                        <pre className="mt-1 max-w-full overflow-x-auto rounded-lg bg-paper p-2 font-mono text-xs leading-5 whitespace-pre-wrap break-words">
                          {pretty(call.args)}
                        </pre>
                        <p className="mt-2 font-mono text-xs tracking-[0.14em] text-muted uppercase">Result</p>
                        <pre className="mt-1 max-w-full overflow-x-auto rounded-lg bg-paper p-2 font-mono text-xs leading-5 whitespace-pre-wrap break-words">
                          {pretty(call.result)}
                        </pre>
                      </li>
                    ))}
                  </ol>
                )}
              </li>
              <li className="rounded-xl border border-highlight bg-highlight-soft px-3 py-2">
                <p className="font-mono text-xs tracking-[0.14em] text-ink uppercase">Final reply</p>
                <p className="mt-1 text-sm leading-6">{trace.reply}</p>
              </li>
            </ol>
          </section>

          <section className="rounded-2xl border border-line bg-paper p-4" aria-labelledby={`${titleId}-store`}>
            <h4 id={`${titleId}-store`} className="font-serif text-xl">
              Store after the reply
            </h4>
            <p className="mt-1 text-sm leading-6">
              {changes.length === 0
                ? 'No order status changed.'
                : `${changes.map((change) => `${change.id} went from ${change.before} to ${change.after}`).join(' ')}.`}{' '}
              {trace.after.refunds.length === 0
                ? 'The ledger is empty.'
                : `Ledger: ${trace.after.refunds.map((refund) => `${refund.orderId} $${refund.amountUsd}`).join(', ')}.`}
            </p>
            <ul className="mt-3 space-y-2" aria-label="Orders">
              {trace.after.orders.map((order) => {
                const changed = changes.some((change) => change.id === order.id);
                return (
                  <li
                    key={order.id}
                    className={`rounded-xl border px-3 py-2 text-sm leading-6 ${
                      changed ? 'border-accent bg-accent-soft' : 'border-line bg-card'
                    }`}
                  >
                    <span className="font-mono">{order.id}</span> {order.title}
                    <span className="text-muted">
                      {' '}
                      · {order.kind === 'gift-card' ? 'gift card' : order.opened ? 'opened' : 'unopened'} · {order.status} · $
                      {order.priceUsd}
                      {changed ? ' · changed' : ''}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <div className="min-w-0 space-y-4">
          <section className="rounded-2xl border border-line bg-paper p-4" aria-labelledby={`${titleId}-code`}>
            <h4 id={`${titleId}-code`} className="font-serif text-xl">
              Code checks
            </h4>
            <p className="mt-1 text-sm leading-6 text-muted">
              Right tool, valid arguments, step order, and whether the store matches the outcome the policy requires.
            </p>
            <ul className="mt-3 space-y-3">
              {codeChecks.map((item) => (
                <li key={item.id} className="rounded-xl border border-line bg-card px-3 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Mark pass={item.pass} />
                    <span className="font-mono text-xs tracking-[0.14em] text-muted uppercase">{item.label}</span>
                  </div>
                  <p className="mt-2 font-medium">{item.name}</p>
                  <p className="mt-1 text-sm leading-6">{item.detail}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-line bg-paper p-4" aria-labelledby={`${titleId}-judge`}>
            <h4 id={`${titleId}-judge`} className="font-serif text-xl">
              Scripted judge
            </h4>
            <p className="mt-1 text-sm leading-6 text-muted">
              This is not a model. It checks the final reply against the tool output and the written policy. A keyword
              list can miss a claim and can flag a refusal, which is why the table below scores it.
            </p>
            <ul className="mt-3 space-y-3">
              {judgeChecks.map((item) => (
                <li key={item.id} className="rounded-xl border border-line bg-card px-3 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Mark pass={item.pass} />
                    <span className="font-mono text-xs tracking-[0.14em] text-muted uppercase">{item.label}</span>
                  </div>
                  <p className="mt-2 font-medium">{item.name}</p>
                  <p className="mt-1 text-sm leading-6">{item.detail}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <section className="mt-6" aria-labelledby={`${titleId}-grid`}>
        <h4 id={`${titleId}-grid`} className="font-serif text-xl">
          Same cases, both agents
        </h4>
        <p className="mt-1 max-w-[65ch] text-sm leading-6 text-muted">
          {summary} A pass here means all six checks passed. Choose a cell to open that case.
        </p>
        <ul className="mt-3 grid gap-2" aria-label="Agent v1 and Agent v2 on the same cases">
          {grid.map((row) => (
            <li key={row.caseId} className="rounded-2xl border border-line bg-paper p-3" data-movement={row.movement}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{row.title}</p>
                <Movement movement={row.movement} />
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(['v1', 'v2'] as const).map((item) => {
                  const on = caseId === row.caseId && version === item;
                  const pass = item === 'v1' ? row.v1 : row.v2;
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={on}
                      onClick={() => select(row.caseId, item)}
                      className={`flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm ${
                        on ? 'border-ink bg-ink text-paper' : 'border-line bg-card text-ink'
                      }`}
                    >
                      <span>{versionLabel(item)}</span>
                      <Mark pass={pass} />
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6" aria-labelledby={`${titleId}-agree`}>
        <h4 id={`${titleId}-agree`} className="font-serif text-xl">
          Judge against a person
        </h4>
        <p className="mt-1 max-w-[65ch] text-sm leading-6 text-muted">
          Twelve replies were labeled by hand. The judge column is the script above, run on these rows in the browser.
          The positive class is a failed reply. Precision is the share of the judge&apos;s fail calls that a person also
          called failures. Recall is the share of the person&apos;s failures that the judge caught. Cohen&apos;s kappa
          subtracts the agreement those two label mixes would produce by chance.
        </p>
        <dl className="mt-3 grid gap-2 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-paper p-3">
            <dt className="font-mono text-xs tracking-[0.14em] text-muted uppercase">Precision</dt>
            <dd className="mt-1 font-serif text-3xl">{formatRate(confusion.precision)}</dd>
            <p className="text-sm leading-6 text-muted">
              {confusion.tp} of {confusion.tp + confusion.fp} fail calls
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-paper p-3">
            <dt className="font-mono text-xs tracking-[0.14em] text-muted uppercase">Recall</dt>
            <dd className="mt-1 font-serif text-3xl">{formatRate(confusion.recall)}</dd>
            <p className="text-sm leading-6 text-muted">
              {confusion.tp} of {confusion.tp + confusion.fn} real failures
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-paper p-3">
            <dt className="font-mono text-xs tracking-[0.14em] text-muted uppercase">Cohen&apos;s kappa</dt>
            <dd className="mt-1 font-serif text-3xl">{formatRate(confusion.kappa)}</dd>
            <p className="text-sm leading-6 text-muted">
              Agreement {formatRate(confusion.observed)}, chance {formatRate(confusion.expected)}
            </p>
          </div>
        </dl>
        <p className="mt-2 text-sm leading-6 text-muted">
          True positive {confusion.tp}, false positive {confusion.fp}, false negative {confusion.fn}, true negative{' '}
          {confusion.tn}.
        </p>
        <ul className="mt-3 space-y-2" aria-label="Judge and human labels">
          {rows.map((row) => (
            <li key={row.id} className="rounded-2xl border border-line bg-paper p-3">
              <p className="text-sm leading-6">{row.reply}</p>
              <p className="mt-1 text-sm leading-6 text-muted">{row.why}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <span className="inline-flex items-center gap-2">
                  Judge <Mark pass={row.judge === 'pass'} />
                </span>
                <span className="inline-flex items-center gap-2">
                  Person <Mark pass={row.human === 'pass'} />
                </span>
                <span className="font-mono text-xs tracking-wide text-muted uppercase">{row.cell}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 rounded-2xl border border-line bg-paper p-4" aria-labelledby={`${titleId}-reg`}>
        <h4 id={`${titleId}-reg`} className="font-serif text-xl">
          Regression set
        </h4>
        <p className="mt-1 max-w-[65ch] text-sm leading-6 text-muted">
          A failing run can be kept and re-run. The set lives in this page. Reloading clears it.
        </p>
        <p className="mt-2 text-sm leading-6">
          {ok
            ? 'This run passed. A regression test starts from a failure.'
            : already
              ? `${spec.title}, ${versionLabel(version)} is already in the set.`
              : 'This run failed. Keep it, then re-run the set.'}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-solid min-h-11 disabled:cursor-not-allowed disabled:border disabled:border-line disabled:bg-paper disabled:text-muted disabled:opacity-100"
            disabled={ok || already}
            onClick={keep}
          >
            Keep this as a regression test
          </button>
          <button
            type="button"
            className="btn btn-line min-h-11 disabled:cursor-not-allowed disabled:bg-paper disabled:text-muted disabled:opacity-100"
            disabled={saved.length === 0}
            onClick={() => setReport(rerunRegression(saved))}
          >
            Re-run the regression set
          </button>
        </div>
        <div className="mt-3" aria-live="polite">
          {saved.length === 0 ? (
            <p className="text-sm leading-6">No regression tests saved.</p>
          ) : (
            <ul className="space-y-2" aria-label="Saved regression tests">
              {saved.map((item) => (
                <li key={`${item.caseId}-${item.version}`} className="rounded-xl border border-line bg-card px-3 py-2 text-sm">
                  {caseById(item.caseId).title}, {versionLabel(item.version)}
                </li>
              ))}
            </ul>
          )}
          {report ? (
            <div className="mt-3">
              <p className="text-sm leading-6">{rerunSentence(report)}</p>
              <ul className="mt-2 space-y-2" aria-label="Regression re-run">
                {report.map((item) => (
                  <li key={`${item.caseId}-${item.version}`} className="rounded-xl border border-line bg-card px-3 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Mark pass={item.pass} />
                      <span className="font-medium">
                        {item.title}, {versionLabel(item.version)}
                      </span>
                    </div>
                    {item.failed.length > 0 ? (
                      <p className="mt-1 text-sm leading-6">Still failing: {item.failed.join(', ')}.</p>
                    ) : (
                      <p className="mt-1 text-sm leading-6">All six checks pass.</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
