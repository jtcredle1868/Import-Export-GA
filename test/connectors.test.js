// Connectors that need a key or were throttled during development, run against stubbed replies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sources } from '../lib/sources.js';
import { buildModel } from '../lib/analysis.js';
import { stub, reply } from './stub.js';

process.env.CENSUS_API_KEY = 'k'; process.env.EIA_API_KEY = 'k';

test('census, eia, echo and sec replies parse and reach the model', async t => {
  t.mock.method(globalThis, 'fetch', async u => stub(u));
  const live = {};
  await Promise.all(['census', 'eia', 'echo', 'sec'].map(async id => { live[id] = { data: await sources[id].pull() }; }));
  const m = buildModel(live), c = live.census.data;
  assert.equal(c.asOf, '2026-10');
  assert.deepEqual(c.exports.products.map(p => p.code), ['290110', '390210']);
  assert.equal(c.imports.partners[0].name, 'China');
  assert.ok(!c.exports.partners.some(p => p.hs === '87'));
  assert.equal(m.naics.exports.ytd.toFixed(2), '0.30');
  assert.equal(m.companies.find(x => x.id === 'snf').plants[0].penalties, 1200);
  assert.equal(m.echo.facilities[1].penalties, null);
  assert.equal(m.peers.rows[0].margin.toFixed(1), '10.0');
  assert.equal(m.series.gas.outlook.length, 1);
});

test('a Census reply without a valid key gives a readable error', async t => {
  t.mock.method(globalThis, 'fetch', async () => reply('<html><title>Missing Key</title>A valid key must be included</html>'));
  await assert.rejects(sources.census.pull(), /did not return JSON.*valid key/);
});
