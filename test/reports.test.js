const assert = require('node:assert/strict');
const { test } = require('node:test');
const { Workbook } = require('exceljs');
const axios = require('axios');
const { getHerbalMedicines, getArticle58Medicines } = require('../build/ema-api.js');

async function report(t, name, rows) {
  const workbook = new Workbook();
  const sheet = workbook.addWorksheet('Report');
  sheet.addRows([['Report generated'], [], ...rows]);
  const data = await workbook.xlsx.writeBuffer();
  t.mock.method(axios, 'get', async (url, options) => {
    assert.ok(url.endsWith(`medicines-output-${name}-report_en.xlsx`));
    assert.equal(options.responseType, 'arraybuffer');
    return { data };
  });
}

test('filters herbal names and counts before limiting', async t => {
  await report(t, 'herbal_medicines', [
    ['Latin name', 'English common name', 'Therapeutic area', 'Botanical name'],
    ['First', 'Example', 'A', 'One'], ['Second', 'Two', 'B', 'Example'],
  ]);
  const result = await getHerbalMedicines({ substance: 'example', limit: 1 });
  assert.ok(Number.isFinite(Date.parse(result.retrieved_at)));
  assert.equal(Object.hasOwn(result, 'last_updated'), false);
  assert.equal(result.total_count, 2);
  assert.equal(result.returned_count, 1);
  assert.equal(result.results[0].herbal_substance, 'First');
  assert.equal((await getHerbalMedicines({ therapeutic_area: 'B' })).results[0].latin_name, 'Second');
});

test('Article 58 recognises reordered columns and filters by both fields', async t => {
  await report(t, 'opinions_outside_eu', [
    ['Active substance', 'Name of medicine'], ['Example', 'First'], ['Other', 'Second'],
  ]);
  const result = await getArticle58Medicines({ medicine_name: 'first', active_substance: 'example' });
  assert.equal(result.results[0].medicine_name, 'First');
  assert.equal((await getArticle58Medicines({ medicine_name: 'missing' })).total_count, 0);
});

test('schema drift cannot look like an empty search', async t => {
  await report(t, 'herbal_medicines', [['Different header'], ['Value']]);
  await assert.rejects(getHerbalMedicines(), /Invalid or empty/);
});
