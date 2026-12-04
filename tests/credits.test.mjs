import test from 'node:test';
import assert from 'node:assert/strict';
import '../dist/credit-model.js';

const {quote, Wallet, plan} = globalThis.DeullimCredits;

function storage(initialValue = null) {
  let value = initialValue;
  return {getItem: () => value, setItem: (_, next) => { value = next; }};
}

test('30-second buckets and the 60-credit pack match the pricing calculator', () => {
  assert.equal(quote('check', 30).credits, 1);
  assert.equal(quote('check', 30.01).credits, 2);
  assert.equal(quote('check', 60).credits, 2);
  assert.equal(quote('dialogue', 60).credits, 4);
  assert.equal(quote('sound', 60).credits, 8);
  assert.equal(plan.packCredits / quote('dialogue', 60).credits, 15);
  assert.equal(plan.packCredits / (quote('check', 60).credits + quote('dialogue', 60).credits), 10);
  assert.throws(() => quote('bad', 5));
  assert.throws(() => quote('check', 0));
});

test('the first eligible video gets free dialogue and leaves all monthly checks available', () => {
  const store = storage();
  const wallet = new Wallet(store);
  assert.equal(wallet.checkQuote(60.01, 'too-long').credits, 3);
  assert.equal(wallet.checkQuote(60, null).credits, 2);
  const first = wallet.checkQuote(60, 'first');
  assert.equal(first.credits, 0);
  assert.equal(wallet.hasFreeDialogue('first'), false);
  assert.equal(wallet.settle('check-1', first), true);
  assert.equal(wallet.settle('check-1', first), false);
  assert.equal(wallet.monthlyRemaining, 5);
  assert.equal(wallet.hasFreeDialogue('next'), false);
  assert.equal(new Wallet(store).hasFreeDialogue('first'), true);
  wallet.settle('fix-1', quote('dialogue', 60, wallet.hasFreeDialogue('first')));
  assert.equal(wallet.state.balance, 100);
});

test('monthly checks only cover eligible checks and never roll over', () => {
  let now = new Date(2026, 11, 31, 23, 40);
  const store = storage();
  const wallet = new Wallet(store, () => now);
  wallet.settle('first', wallet.checkQuote(30, 'first'));
  wallet.settle('dec-1', wallet.checkQuote(60, 'dec-1'));
  assert.equal(wallet.monthlyRemaining, 4);
  now = new Date(2027, 0, 1, 0, 5);
  const nextMonth = new Wallet(store, () => now);
  assert.equal(nextMonth.monthlyRemaining, 5);
  assert.equal(nextMonth.hasFreeDialogue('first'), true);
  for (let i = 0; i < 5; i++) {
    const check = nextMonth.checkQuote(60, 'jan-' + i);
    assert.equal(check.credits, 0);
    nextMonth.settle('jan-' + i, check);
  }
  assert.equal(nextMonth.monthlyRemaining, 0);
  assert.equal(nextMonth.checkQuote(60, 'sixth').credits, 2);
  assert.equal(nextMonth.hasFreeDialogue('sixth'), false);
  assert.equal(nextMonth.state.balance, 100);
});

test('old preview data keeps its balance and history and qualifies for the new full trial', () => {
  const entries = [{id: 'old-check', kind: 'check', seconds: 60, credits: 0}];
  const store = storage(JSON.stringify({balance: 20, freeCheckUsed: true, entries}));
  const wallet = new Wallet(store);
  assert.deepEqual(wallet.state.entries, entries);
  assert.equal(wallet.checkQuote(60, 'new-first').allowance, 'firstVideo');
  assert.throws(() => wallet.settle('unaffordable', quote('sound', 300)));
  assert.equal(wallet.state.balance, 20);
});
