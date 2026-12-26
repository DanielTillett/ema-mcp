const assert = require('node:assert/strict');
const { test } = require('node:test');
const { setImmediate } = require('node:timers/promises');
const axios = require('axios');

function setup(t, retryAfter, failures = 1) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  const calls = [];
  t.mock.method(axios, 'get', async url => {
    calls.push([url, Date.now()]);
    if (calls.length <= failures) {
      const headers = { 'retry-after': retryAfter };
      throw Object.assign(new Error('busy'), { response: { status: 429, headers } });
    }
    return { data: { data: [{ medicine_name: 'Example' }] } };
  });
  delete require.cache[require.resolve('../build/ema-api.js')];
  return { calls, ...require('../build/ema-api.js') };
}

for (const [header, delay] of [['3', 3000], [new Date(5000).toUTCString(), 5000], [undefined, 2000]]) {
  test(`EPAR retries the same report after ${delay} ms`, async t => {
    const { calls, searchEparDocuments } = setup(t, header);
    const result = searchEparDocuments({ medicine_name: 'Example', limit: 1 });
    result.catch(() => {});
    await setImmediate();
    t.mock.timers.tick(delay - 1);
    await setImmediate();
    assert.equal(calls.length, 1);
    t.mock.timers.tick(1);
    assert.equal((await result).returned_count, 1);
    assert.deepEqual(calls[1], [calls[0][0], delay]);
  });
}

test('a long Retry-After stops requests across reports until it expires', async t => {
  const { calls, searchEparDocuments, searchMedicines } = setup(t, '90');
  await assert.rejects(searchEparDocuments(), /429/);
  await assert.rejects(searchMedicines(), /429/);
  assert.equal(calls.length, 1);
  t.mock.timers.tick(90000);
  await searchMedicines();
  assert.equal(calls.length, 2);
});

test('a second 429 stops the retry', async t => {
  const { calls, searchEparDocuments } = setup(t, '1', 2);
  const result = assert.rejects(searchEparDocuments(), /429/);
  await setImmediate();
  t.mock.timers.tick(1000);
  await result;
  assert.equal(calls.length, 2);
});
