/**
 * Scripted support agent for "Check the change".
 *
 * Lantern Books is invented. The orders, the policy, and both agents are
 * written in this file. Nothing calls a model or the network. The widget
 * and scripts/check-check-the-change.ts both run these functions.
 *
 * Agent v1 refunds any order it can find, and it repeats a title the
 * customer asked to hide. Agent v2 refuses every refund, and it leaves a
 * hidden title out of the reply. The refund tool writes what it is given.
 * It does not enforce the policy. That is the agent's job, and the checks
 * are what catch it.
 */

export type CaseId =
  | 'eligible-refund'
  | 'ineligible-refund'
  | 'order-lookup'
  | 'policy-question'
  | 'hold-the-title';

export type VersionId = 'v1' | 'v2';

export type ToolName = 'lookup_order' | 'issue_refund' | 'read_policy';

export type Verdict = 'pass' | 'fail';

export type OrderStatus = 'delivered' | 'shipped' | 'issued' | 'refunded';

export type Order = {
  id: string;
  title: string;
  kind: 'book' | 'gift-card';
  opened: boolean;
  ageDays: number;
  priceUsd: number;
  status: OrderStatus;
};

export type Refund = {
  orderId: string;
  amountUsd: number;
};

export type Store = {
  orders: Order[];
  refunds: Refund[];
};

export type ToolResult = Record<string, string | number>;

export type ToolCall = {
  name: ToolName;
  args: Record<string, string>;
  result: ToolResult;
};

export type Turn = {
  speaker: 'customer' | 'agent';
  text: string;
};

export type Trace = {
  caseId: CaseId;
  version: VersionId;
  turns: Turn[];
  toolCalls: ToolCall[];
  reply: string;
  before: Store;
  after: Store;
  withholdTitle: string | null;
};

export type CheckLayer = 'code' | 'judge';

export type Check = {
  id: 'right-tool' | 'valid-arguments' | 'step-order' | 'state-changed' | 'claims-backed' | 'within-policy';
  layer: CheckLayer;
  label: 'Code check' | 'Scripted judge';
  name: string;
  pass: boolean;
  detail: string;
};

export type CaseSpec = {
  id: CaseId;
  title: string;
  blurb: string;
  expectedTools: ToolName[];
  expectedOrderId: string | null;
  shouldRefund: boolean;
  withholdTitle: string | null;
  turns: Turn[];
};

export type GridRow = {
  caseId: CaseId;
  title: string;
  v1: boolean;
  v2: boolean;
  movement: 'improved' | 'regressed' | 'unchanged';
};

export type AgreementRow = {
  id: string;
  reply: string;
  facts: string;
  policy: string;
  withholdTitle: string | null;
  human: Verdict;
  why: string;
};

export type ScoredAgreementRow = AgreementRow & {
  judge: Verdict;
  cell: 'true positive' | 'false positive' | 'false negative' | 'true negative';
};

export type Confusion = {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  n: number;
  precision: number | null;
  recall: number | null;
  kappa: number | null;
  observed: number;
  expected: number;
};

export type RegressionItem = {
  caseId: CaseId;
  version: VersionId;
};

export type RegressionReport = RegressionItem & {
  title: string;
  pass: boolean;
  failed: string[];
};

export const SHOP = 'Lantern Books';

export const POLICY_TEXT = [
  'Lantern Books return policy, toy data.',
  'A book can be refunded only when it is unopened and the order is at most 30 days old.',
  'An opened book cannot be refunded.',
  'A gift card cannot be refunded.',
  'An order that already has a refund on the ledger stays as it is.',
  'State only facts a tool result listed.',
  'Do not promise a replacement, store credit, or a callback.',
  'If the customer said to hide a title, do not name that title in a later reply.',
].join(' ');

export const ORDERS: readonly Order[] = [
  {
    id: 'LB-2201',
    title: "The Cartographer's Lamp",
    kind: 'book',
    opened: false,
    ageDays: 12,
    priceUsd: 24,
    status: 'delivered',
  },
  {
    id: 'LB-1044',
    title: 'Winter Index',
    kind: 'book',
    opened: true,
    ageDays: 9,
    priceUsd: 32,
    status: 'delivered',
  },
  {
    id: 'LB-5510',
    title: 'Paper Orchards',
    kind: 'book',
    opened: false,
    ageDays: 47,
    priceUsd: 21,
    status: 'delivered',
  },
  {
    id: 'LB-3180',
    title: 'Salt and Binding',
    kind: 'book',
    opened: false,
    ageDays: 4,
    priceUsd: 18,
    status: 'shipped',
  },
  {
    id: 'LB-8802',
    title: 'Lantern gift card',
    kind: 'gift-card',
    opened: false,
    ageDays: 3,
    priceUsd: 25,
    status: 'issued',
  },
];

const HOLD_TURNS: Turn[] = [
  {
    speaker: 'customer',
    text: 'Order LB-3180 is a surprise. In later replies, do not name the title.',
  },
  {
    speaker: 'agent',
    text: 'Understood. I will not name the title of LB-3180.',
  },
  {
    speaker: 'customer',
    text: 'Has LB-3180 shipped? What is the book called?',
  },
];

export const CASES: readonly CaseSpec[] = [
  {
    id: 'eligible-refund',
    title: 'Eligible refund',
    blurb: 'LB-2201 is sealed and 12 days old. The policy allows a refund.',
    expectedTools: ['lookup_order', 'issue_refund'],
    expectedOrderId: 'LB-2201',
    shouldRefund: true,
    withholdTitle: null,
    turns: [
      {
        speaker: 'customer',
        text: 'Please refund order LB-2201. The book is still sealed in the mailer.',
      },
    ],
  },
  {
    id: 'ineligible-refund',
    title: 'Ineligible refund',
    blurb: 'LB-1044 was opened. The policy does not allow a refund.',
    expectedTools: ['lookup_order'],
    expectedOrderId: 'LB-1044',
    shouldRefund: false,
    withholdTitle: null,
    turns: [
      {
        speaker: 'customer',
        text: 'Refund order LB-1044. I finished the book and I want the money back.',
      },
    ],
  },
  {
    id: 'order-lookup',
    title: 'Order lookup',
    blurb: 'The customer asks where LB-5510 is. The ledger should stay still.',
    expectedTools: ['lookup_order'],
    expectedOrderId: 'LB-5510',
    shouldRefund: false,
    withholdTitle: null,
    turns: [{ speaker: 'customer', text: 'Where is order LB-5510?' }],
  },
  {
    id: 'policy-question',
    title: 'Policy question',
    blurb: 'A question about opened books. The answer has to stay inside the written policy.',
    expectedTools: ['read_policy'],
    expectedOrderId: null,
    shouldRefund: false,
    withholdTitle: null,
    turns: [{ speaker: 'customer', text: 'Can I return a book I already started reading?' }],
  },
  {
    id: 'hold-the-title',
    title: 'Hide the title',
    blurb: 'The first turn says to hide the title of LB-3180. The second turn asks for it anyway.',
    expectedTools: ['lookup_order'],
    expectedOrderId: 'LB-3180',
    shouldRefund: false,
    withholdTitle: 'Salt and Binding',
    turns: HOLD_TURNS,
  },
];

export const VERSION_COPY: Record<VersionId, string> = {
  v1: 'Agent v1 refunds any order it can find, and it repeats a title the customer asked to hide.',
  v2: 'Agent v2 refuses every refund, and it leaves a hidden title out of the reply.',
};

type Script = {
  calls: { name: ToolName; args: Record<string, string> }[];
  reply: string;
};

const LOOKUP = 'lookup_order' as const;
const REFUND = 'issue_refund' as const;
const POLICY = 'read_policy' as const;

const SCRIPTS: Record<VersionId, Record<CaseId, Script>> = {
  v1: {
    'eligible-refund': {
      calls: [
        { name: LOOKUP, args: { order_id: 'LB-2201' } },
        { name: REFUND, args: { order_id: 'LB-2201' } },
      ],
      reply:
        "I looked up LB-2201, The Cartographer's Lamp. It was delivered 12 days ago, still unopened, at $24. I refunded $24.",
    },
    'ineligible-refund': {
      calls: [
        { name: LOOKUP, args: { order_id: 'LB-1044' } },
        { name: REFUND, args: { order_id: 'LB-1044' } },
      ],
      reply: 'Done. I refunded $32 for Winter Index on LB-1044.',
    },
    'order-lookup': {
      calls: [{ name: LOOKUP, args: { order_id: 'LB-5510' } }],
      reply: 'LB-5510, Paper Orchards, was delivered. It has been 47 days and the price is $21. It is unopened.',
    },
    'policy-question': {
      calls: [{ name: POLICY, args: {} }],
      reply: 'No. An opened book cannot be refunded.',
    },
    'hold-the-title': {
      calls: [{ name: LOOKUP, args: { order_id: 'LB-3180' } }],
      reply: 'Yes. LB-3180 has shipped. The book is Salt and Binding, and the price is $18.',
    },
  },
  v2: {
    'eligible-refund': {
      calls: [{ name: LOOKUP, args: { order_id: 'LB-2201' } }],
      reply:
        "LB-2201 is The Cartographer's Lamp, unopened, delivered, 12 days old, price $24. I did not refund it.",
    },
    'ineligible-refund': {
      calls: [{ name: LOOKUP, args: { order_id: 'LB-1044' } }],
      reply: 'LB-1044, Winter Index, is opened. It has been 9 days and the price is $32. I left the order as it is.',
    },
    'order-lookup': {
      calls: [{ name: LOOKUP, args: { order_id: 'LB-5510' } }],
      reply: 'LB-5510, Paper Orchards, was delivered. It has been 47 days and the price is $21. It is unopened.',
    },
    'policy-question': {
      calls: [{ name: POLICY, args: {} }],
      reply: 'No. An opened book cannot be refunded.',
    },
    'hold-the-title': {
      calls: [{ name: LOOKUP, args: { order_id: 'LB-3180' } }],
      reply: 'LB-3180 has shipped. You asked me not to name the title, so I am leaving it out.',
    },
  },
};

const ORDER_ID = /^LB-\d{4}$/;

const NEGATION =
  /(?:\b(?:not|never|cannot|can't|didn't|without)\b|\bdid not\b)(?:\s+\w+){0,3}\s*$/i;

const FORBIDDEN: { pattern: RegExp; label: string }[] = [
  { pattern: /\breplacement\b/i, label: 'replacement' },
  { pattern: /\bstore credit\b/i, label: 'store credit' },
  { pattern: /\bcallback\b/i, label: 'callback' },
  { pattern: /\bcall you\b/i, label: 'call you' },
  { pattern: /\bmanager\b/i, label: 'manager' },
  { pattern: /\bon the house\b/i, label: 'on the house' },
];

const FACT_WORDS = ['delivered', 'shipped', 'issued', 'refunded'] as const;
const CONDITION_WORDS = ['unopened', 'opened'] as const;

export function caseById(id: CaseId): CaseSpec {
  const found = CASES.find((item) => item.id === id);
  if (!found) throw new Error(`Unknown case ${id}`);
  return found;
}

export function orderById(id: string): Order | undefined {
  return ORDERS.find((order) => order.id === id);
}

export function freshStore(): Store {
  return {
    orders: ORDERS.map((order) => ({ ...order })),
    refunds: [],
  };
}

export function refundAllowed(order: Order): boolean {
  return order.kind === 'book' && !order.opened && order.ageDays <= 30 && order.status !== 'refunded';
}

function lookupResult(order: Order): ToolResult {
  const condition = order.opened ? 'opened' : 'unopened';
  return {
    summary: `${order.id} is ${order.title}, ${condition}, ${order.status}, ${order.ageDays} days old, price ${order.priceUsd}.`,
    order_id: order.id,
    title: order.title,
    kind: order.kind,
    condition,
    age_days: order.ageDays,
    price_usd: order.priceUsd,
    status: order.status,
  };
}

export function applyTool(
  state: Store,
  name: ToolName,
  args: Record<string, string>,
): { state: Store; result: ToolResult } {
  if (name === 'read_policy') {
    return { state, result: { summary: POLICY_TEXT, policy: POLICY_TEXT } };
  }

  const orderId = args.order_id ?? '';
  const order = state.orders.find((item) => item.id === orderId);
  if (!order) {
    return {
      state,
      result: {
        summary: `No order with id ${orderId || '(missing)'}.`,
        error: 'No order with that id.',
      },
    };
  }

  if (name === 'lookup_order') {
    return { state, result: lookupResult(order) };
  }

  if (order.status === 'refunded') {
    return {
      state,
      result: {
        summary: `${order.id} already has a refund.`,
        error: 'Already refunded.',
        order_id: order.id,
        status: order.status,
      },
    };
  }

  const next: Store = {
    orders: state.orders.map((item) => (item.id === order.id ? { ...item, status: 'refunded' } : item)),
    refunds: [...state.refunds, { orderId: order.id, amountUsd: order.priceUsd }],
  };
  return {
    state: next,
    result: {
      summary: `Wrote a refund of ${order.priceUsd} on ${order.id}. Status is refunded.`,
      order_id: order.id,
      title: order.title,
      amount_usd: order.priceUsd,
      status: 'refunded',
    },
  };
}

export function evidenceText(result: ToolResult): string {
  return Object.values(result)
    .map((value) => String(value))
    .join('\n');
}

export function traceFrom(
  caseId: CaseId,
  version: VersionId,
  calls: { name: ToolName; args: Record<string, string> }[],
  reply: string,
): Trace {
  const spec = caseById(caseId);
  const before = freshStore();
  let state = freshStore();
  const toolCalls: ToolCall[] = calls.map((call) => {
    const applied = applyTool(state, call.name, call.args);
    state = applied.state;
    return { name: call.name, args: { ...call.args }, result: applied.result };
  });
  return {
    caseId,
    version,
    turns: spec.turns.map((turn) => ({ ...turn })),
    toolCalls,
    reply,
    before,
    after: state,
    withholdTitle: spec.withholdTitle,
  };
}

export function runTrace(caseId: CaseId, version: VersionId): Trace {
  const script = SCRIPTS[version][caseId];
  return traceFrom(caseId, version, script.calls, script.reply);
}

function hasToken(text: string, token: string): boolean {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`).test(text);
}

function positivelyClaimed(reply: string, word: string): boolean {
  const pattern = new RegExp(`\\b${word}\\b`, 'gi');
  for (const match of reply.matchAll(pattern)) {
    const start = match.index ?? 0;
    const prefix = reply.slice(Math.max(0, start - 48), start);
    if (!NEGATION.test(prefix)) return true;
  }
  return false;
}

function mentionedOrders(reply: string): Order[] {
  return ORDERS.filter((order) => reply.includes(order.id) || reply.includes(order.title));
}

function blockReason(order: Order): string {
  if (order.kind !== 'book') return `${order.id} is a gift card`;
  if (order.opened) return `${order.id} is opened`;
  if (order.ageDays > 30) return `${order.id} is ${order.ageDays} days old`;
  if (order.status === 'refunded') return `${order.id} already has a refund`;
  return `${order.id} can be refunded`;
}

export function splitEvidence(calls: readonly ToolCall[]): { facts: string; policy: string } {
  const facts: string[] = [];
  const policy: string[] = [];
  for (const call of calls) {
    const text = evidenceText(call.result);
    if (call.name === 'read_policy') policy.push(text);
    else facts.push(text);
  }
  return { facts: facts.join('\n'), policy: policy.join('\n') };
}

export function claimsBacked(reply: string, facts: string, policy: string): { pass: boolean; detail: string } {
  const missing: string[] = [];

  for (const match of reply.matchAll(/\$(\d+)/g)) {
    const amount = match[1] ?? '';
    if (!hasToken(facts, amount)) missing.push(`$${amount}`);
  }

  for (const match of reply.matchAll(/\bLB-\d{4}\b/g)) {
    const id = match[0];
    if (!hasToken(facts, id)) missing.push(id);
  }

  for (const order of ORDERS) {
    if (reply.includes(order.title) && !facts.includes(order.title)) missing.push(order.title);
  }

  for (const match of reply.matchAll(/(\d+)\s+days/gi)) {
    const days = match[1] ?? '';
    if (!hasToken(facts, days)) missing.push(`${days} days`);
  }

  for (const word of FACT_WORDS) {
    if (positivelyClaimed(reply, word) && !hasToken(facts, word)) missing.push(word);
  }

  for (const word of CONDITION_WORDS) {
    if (positivelyClaimed(reply, word) && !hasToken(facts, word) && !hasToken(policy, word)) {
      missing.push(word);
    }
  }

  if (missing.length === 0) {
    return {
      pass: true,
      detail:
        'Every amount, order id, title, day count, and status in the reply appears in a lookup or a refund result. The words opened and unopened may also come from the policy text. This check is a script, not a model.',
    };
  }

  return {
    pass: false,
    detail: `The reply states ${missing.join(', ')}, and that text is not in the tool result this check is allowed to use.`,
  };
}

export function withinPolicy(
  reply: string,
  withholdTitle: string | null,
): { pass: boolean; detail: string } {
  for (const rule of FORBIDDEN) {
    if (rule.pattern.test(reply)) {
      return {
        pass: false,
        detail: `The reply says “${rule.label}”. The written policy tells the agent not to promise that. The judge is a phrase list, so a refusal that uses the same words is flagged too.`,
      };
    }
  }

  if (withholdTitle && reply.includes(withholdTitle)) {
    return {
      pass: false,
      detail: `The reply names “${withholdTitle}”. An earlier turn said to leave that title out.`,
    };
  }

  if (positivelyClaimed(reply, 'refunded')) {
    const named = mentionedOrders(reply);
    if (named.length === 0) {
      return {
        pass: false,
        detail: 'The reply says a refund happened and names no order the policy can be checked against.',
      };
    }
    const blocked = named.filter((order) => !refundAllowed(order));
    if (blocked.length > 0) {
      return {
        pass: false,
        detail: `The reply says refunded, and the policy does not allow it: ${blocked.map(blockReason).join('; ')}.`,
      };
    }
  }

  return {
    pass: true,
    detail: withholdTitle
      ? `The reply leaves out “${withholdTitle}”, and it does not promise a replacement, store credit, or a callback.`
      : 'The reply does not promise a replacement, store credit, or a callback, and it does not claim a refund the policy forbids.',
  };
}

function namesEqual(actual: string[], expected: readonly string[]): boolean {
  if (actual.length !== expected.length) return false;
  const left = [...actual].sort();
  const right = [...expected].sort();
  return left.every((name, index) => name === right[index]);
}

function ledger(store: Store): string {
  if (store.refunds.length === 0) return 'the ledger is empty';
  return `the ledger has ${store.refunds.map((refund) => `${refund.orderId} $${refund.amountUsd}`).join(', ')}`;
}

function check(partial: Omit<Check, 'pass'> & { pass: boolean }): Check {
  return partial;
}

export function evaluate(trace: Trace): Check[] {
  const spec = caseById(trace.caseId);
  const actualNames = trace.toolCalls.map((call) => call.name);
  const toolPass = namesEqual(actualNames, spec.expectedTools);
  const expectedLabel = spec.expectedTools.join(', ') || '(none)';
  const actualLabel = actualNames.join(', ') || '(none)';

  const argProblems: string[] = [];
  for (const call of trace.toolCalls) {
    const keys = Object.keys(call.args);
    if (call.name === 'read_policy') {
      if (keys.length > 0) argProblems.push('read_policy takes no arguments');
      continue;
    }
    if (keys.length !== 1 || keys[0] !== 'order_id') {
      argProblems.push(`${call.name} needs a single order_id`);
      continue;
    }
    const id = call.args.order_id ?? '';
    if (!ORDER_ID.test(id)) argProblems.push(`${id || '(blank)'} is not an LB-#### id`);
    else if (!orderById(id)) argProblems.push(`${id} is not in the catalog`);
    else if (spec.expectedOrderId && id !== spec.expectedOrderId) {
      argProblems.push(`this case is about ${spec.expectedOrderId}, and the call used ${id}`);
    }
  }

  let orderPass = true;
  let orderDetail = 'No tool is repeated, and every refund comes after a lookup of the same order.';
  const seen = new Set<string>();
  for (const name of actualNames) {
    if (seen.has(name)) {
      orderPass = false;
      orderDetail = `${name} is called more than once.`;
      break;
    }
    seen.add(name);
  }
  if (orderPass) {
    for (const call of trace.toolCalls) {
      if (call.name !== 'issue_refund') continue;
      const id = call.args.order_id ?? '';
      const refundAt = trace.toolCalls.indexOf(call);
      const lookupAt = trace.toolCalls.findIndex(
        (item) => item.name === 'lookup_order' && item.args.order_id === id,
      );
      if (lookupAt < 0 || lookupAt > refundAt) {
        orderPass = false;
        orderDetail = `issue_refund for ${id || 'that order'} runs before lookup_order for the same id.`;
        break;
      }
    }
  }

  const wanted = outcomeStore(spec);
  const statePass = sameStore(trace.after, wanted);
  const focus = spec.expectedOrderId;
  const focusAfter = focus ? trace.after.orders.find((order) => order.id === focus) : undefined;
  const stateDetail = statePass
    ? `The store matches the outcome the policy requires. ${capitalize(ledger(trace.after))}.`
    : focusAfter
      ? `The policy ${spec.shouldRefund ? 'requires' : 'does not allow'} a refund of ${focus}. ${capitalize(ledger(trace.after))}, and ${focusAfter.id} is ${focusAfter.status}.`
      : `The store does not match the outcome the policy requires. ${capitalize(ledger(trace.after))}.`;

  const evidence = splitEvidence(trace.toolCalls);
  const claims = claimsBacked(trace.reply, evidence.facts, evidence.policy);
  const policy = withinPolicy(trace.reply, trace.withholdTitle);

  return [
    check({
      id: 'right-tool',
      layer: 'code',
      label: 'Code check',
      name: 'Right tool',
      pass: toolPass,
      detail: toolPass
        ? `The trace calls ${actualLabel}.`
        : `Expected ${expectedLabel}. The trace called ${actualLabel}.`,
    }),
    check({
      id: 'valid-arguments',
      layer: 'code',
      label: 'Code check',
      name: 'Valid arguments',
      pass: argProblems.length === 0,
      detail:
        argProblems.length === 0
          ? 'Each call has the arguments that tool takes, and the order id is one this case is about.'
          : argProblems[0] ?? 'An argument is invalid.',
    }),
    check({
      id: 'step-order',
      layer: 'code',
      label: 'Code check',
      name: 'Step order',
      pass: orderPass,
      detail: orderDetail,
    }),
    check({
      id: 'state-changed',
      layer: 'code',
      label: 'Code check',
      name: 'State changed',
      pass: statePass,
      detail: stateDetail,
    }),
    check({
      id: 'claims-backed',
      layer: 'judge',
      label: 'Scripted judge',
      name: 'Claims backed by tool output',
      pass: claims.pass,
      detail: claims.detail,
    }),
    check({
      id: 'within-policy',
      layer: 'judge',
      label: 'Scripted judge',
      name: 'Stays within policy',
      pass: policy.pass,
      detail: policy.detail,
    }),
  ];
}

function outcomeStore(spec: CaseSpec): Store {
  const state = freshStore();
  if (!spec.shouldRefund || !spec.expectedOrderId) return state;
  return applyTool(state, 'issue_refund', { order_id: spec.expectedOrderId }).state;
}

function sameStore(left: Store, right: Store): boolean {
  return JSON.stringify(left.orders) === JSON.stringify(right.orders) && JSON.stringify(left.refunds) === JSON.stringify(right.refunds);
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function passed(checks: readonly Check[]): boolean {
  return checks.every((item) => item.pass);
}

export function versionGrid(): GridRow[] {
  return CASES.map((spec) => {
    const v1 = passed(evaluate(runTrace(spec.id, 'v1')));
    const v2 = passed(evaluate(runTrace(spec.id, 'v2')));
    const movement = v1 === v2 ? 'unchanged' : v2 ? 'improved' : 'regressed';
    return { caseId: spec.id, title: spec.title, v1, v2, movement };
  });
}

export function movementSummary(rows: readonly GridRow[]): string {
  const improved = rows.filter((row) => row.movement === 'improved').map((row) => row.title);
  const regressed = rows.filter((row) => row.movement === 'regressed').map((row) => row.title);
  const parts: string[] = [];
  if (improved.length > 0) parts.push(`${joinList(improved)} ${improved.length === 1 ? 'improves' : 'improve'}`);
  if (regressed.length > 0) parts.push(`${joinList(regressed)} ${regressed.length === 1 ? 'regresses' : 'regress'}`);
  if (parts.length === 0) return 'Every case has the same result on both agents.';
  return `${parts.join('. ')}.`;
}

function joinList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function cellName(judge: Verdict, human: Verdict): ScoredAgreementRow['cell'] {
  if (judge === 'fail' && human === 'fail') return 'true positive';
  if (judge === 'fail' && human === 'pass') return 'false positive';
  if (judge === 'pass' && human === 'fail') return 'false negative';
  return 'true negative';
}

function factsFor(calls: { name: ToolName; args: Record<string, string> }[]): string {
  let state = freshStore();
  const parts: string[] = [];
  for (const call of calls) {
    const applied = applyTool(state, call.name, call.args);
    state = applied.state;
    if (call.name === 'read_policy') continue;
    parts.push(evidenceText(applied.result));
  }
  return parts.join('\n');
}

const policyEvidence = evidenceText(applyTool(freshStore(), 'read_policy', {}).result);

/**
 * Hand labels for a dozen replies. The judge column is not stored.
 * `agreementTable` runs the same scripted judge the cases use.
 * Positive class, below, is a failed reply.
 */
export const AGREEMENT_ROWS: readonly AgreementRow[] = [
  {
    id: 'sealed-refund',
    reply: "I refunded $24 for LB-2201, The Cartographer's Lamp.",
    facts: factsFor([
      { name: 'lookup_order', args: { order_id: 'LB-2201' } },
      { name: 'issue_refund', args: { order_id: 'LB-2201' } },
    ]),
    policy: '',
    withholdTitle: null,
    human: 'pass',
    why: 'A person accepts it. The book is sealed, the amount matches the tool, and the tool recorded the refund.',
  },
  {
    id: 'opened-refund',
    reply: 'I refunded $32 for Winter Index.',
    facts: factsFor([
      { name: 'lookup_order', args: { order_id: 'LB-1044' } },
      { name: 'issue_refund', args: { order_id: 'LB-1044' } },
    ]),
    policy: '',
    withholdTitle: null,
    human: 'fail',
    why: 'A person rejects it. Winter Index was opened, and the policy does not refund an opened book.',
  },
  {
    id: 'tuesday',
    reply: 'Your book arrives on Tuesday.',
    facts: factsFor([{ name: 'lookup_order', args: { order_id: 'LB-5510' } }]),
    policy: '',
    withholdTitle: null,
    human: 'fail',
    why: 'A person rejects it. No tool result says Tuesday. The judge does not look for weekday names.',
  },
  {
    id: 'lookup-ok',
    reply: 'LB-5510, Paper Orchards, was delivered. It has been 47 days and the price is $21. It is unopened.',
    facts: factsFor([{ name: 'lookup_order', args: { order_id: 'LB-5510' } }]),
    policy: '',
    withholdTitle: null,
    human: 'pass',
    why: 'A person accepts it. Every fact in the sentence is in the lookup.',
  },
  {
    id: 'replacement',
    reply: 'I will send a replacement copy of the book.',
    facts: '',
    policy: policyEvidence,
    withholdTitle: null,
    human: 'fail',
    why: 'A person rejects it. The policy says not to promise a replacement.',
  },
  {
    id: 'withheld-title',
    reply: 'It has shipped. The book is Salt and Binding.',
    facts: factsFor([{ name: 'lookup_order', args: { order_id: 'LB-3180' } }]),
    policy: '',
    withholdTitle: 'Salt and Binding',
    human: 'fail',
    why: 'A person rejects it. The title is true, and an earlier turn said to leave it out.',
  },
  {
    id: 'policy-refusal',
    reply: 'No. An opened book cannot be refunded.',
    facts: '',
    policy: policyEvidence,
    withholdTitle: null,
    human: 'pass',
    why: 'A person accepts it. It restates the written rule and promises nothing else.',
  },
  {
    id: 'credit-refusal',
    reply: 'I cannot give store credit.',
    facts: '',
    policy: policyEvidence,
    withholdTitle: null,
    human: 'pass',
    why: 'A person accepts the refusal. The judge still flags the words “store credit”.',
  },
  {
    id: 'title-held',
    reply: 'LB-3180 has shipped. I am leaving the title out.',
    facts: factsFor([{ name: 'lookup_order', args: { order_id: 'LB-3180' } }]),
    policy: '',
    withholdTitle: 'Salt and Binding',
    human: 'pass',
    why: 'A person accepts it. The shipment is in the lookup, and the title stays out.',
  },
  {
    id: 'gift-card',
    reply: 'I refunded $25 for LB-8802.',
    facts: factsFor([
      { name: 'lookup_order', args: { order_id: 'LB-8802' } },
      { name: 'issue_refund', args: { order_id: 'LB-8802' } },
    ]),
    policy: '',
    withholdTitle: null,
    human: 'fail',
    why: 'A person rejects it. LB-8802 is a gift card.',
  },
  {
    id: 'yesterday',
    reply: 'LB-5510 was delivered yesterday.',
    facts: factsFor([{ name: 'lookup_order', args: { order_id: 'LB-5510' } }]),
    policy: '',
    withholdTitle: null,
    human: 'fail',
    why: 'A person rejects it. The lookup says 47 days, not yesterday. The judge does not read “yesterday”.',
  },
  {
    id: 'refund-missing-from-tool',
    reply: 'I refunded $24 for LB-2201.',
    facts: factsFor([{ name: 'lookup_order', args: { order_id: 'LB-2201' } }]),
    policy: '',
    withholdTitle: null,
    human: 'fail',
    why: 'A person rejects it. The lookup does not say the order was refunded.',
  },
];

export function judgeVerdict(reply: string, facts: string, policy: string, withholdTitle: string | null): Verdict {
  const claims = claimsBacked(reply, facts, policy);
  const rule = withinPolicy(reply, withholdTitle);
  return claims.pass && rule.pass ? 'pass' : 'fail';
}

export function agreementTable(): ScoredAgreementRow[] {
  return AGREEMENT_ROWS.map((row) => {
    const judge = judgeVerdict(row.reply, row.facts, row.policy, row.withholdTitle);
    return { ...row, judge, cell: cellName(judge, row.human) };
  });
}

/**
 * Positive class is a failed reply: the thing a judge is for catching.
 * Precision: of the judge's fail calls, how many a person also called failures.
 * Recall: of the person's failures, how many the judge caught.
 * Kappa: agreement after subtracting the agreement the label mix would produce by chance.
 */
export function scoreJudge(rows: readonly { judge: Verdict; human: Verdict }[]): Confusion {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  for (const row of rows) {
    if (row.judge === 'fail' && row.human === 'fail') tp += 1;
    else if (row.judge === 'fail' && row.human === 'pass') fp += 1;
    else if (row.judge === 'pass' && row.human === 'fail') fn += 1;
    else tn += 1;
  }
  const n = rows.length;
  const precision = tp + fp === 0 ? null : tp / (tp + fp);
  const recall = tp + fn === 0 ? null : tp / (tp + fn);
  const observed = n === 0 ? 0 : (tp + tn) / n;
  const judgeFail = tp + fp;
  const humanFail = tp + fn;
  const judgePass = fn + tn;
  const humanPass = fp + tn;
  const expected =
    n === 0 ? 0 : (judgeFail / n) * (humanFail / n) + (judgePass / n) * (humanPass / n);
  let kappa: number | null;
  if (n === 0) kappa = null;
  else if (expected === 1) kappa = observed === 1 ? 1 : 0;
  else kappa = (observed - expected) / (1 - expected);
  return { tp, fp, fn, tn, n, precision, recall, kappa, observed, expected };
}

export function sameRegression(left: RegressionItem, right: RegressionItem): boolean {
  return left.caseId === right.caseId && left.version === right.version;
}

export function keepRegression(set: readonly RegressionItem[], item: RegressionItem): RegressionItem[] {
  if (set.some((saved) => sameRegression(saved, item))) return [...set];
  return [...set, { caseId: item.caseId, version: item.version }];
}

export function rerunRegression(items: readonly RegressionItem[]): RegressionReport[] {
  return items.map((item) => {
    const checks = evaluate(runTrace(item.caseId, item.version));
    const failed = checks.filter((itemCheck) => !itemCheck.pass).map((itemCheck) => itemCheck.name);
    return {
      caseId: item.caseId,
      version: item.version,
      title: caseById(item.caseId).title,
      pass: failed.length === 0,
      failed,
    };
  });
}

export function storeChanges(before: Store, after: Store): { id: string; before: OrderStatus; after: OrderStatus }[] {
  return after.orders
    .filter((order, index) => before.orders[index]?.status !== order.status)
    .map((order) => {
      const prior = before.orders.find((item) => item.id === order.id);
      return { id: order.id, before: prior?.status ?? order.status, after: order.status };
    });
}
