import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { consumption, resetSnapshot } from '../src/devices/consumption.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ api_key: 'k' });
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

beforeEach(() => resetSnapshot());

const answer = (t, data) =>
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => ({ data }) }));

test('refresh_consumption reads Fingrid and returns the declared outputs', async (t) => {
  answer(t, [
    { startTime: '2026-12-13T00:00:00Z', value: 1 },
    { startTime: '2026-12-13T01:00:00Z', value: 2.5 },
  ]);
  const gladys = createFakeGladys();
  const outputs = await SCENE_ACTIONS.refresh_consumption(gladys, { fields: {}, config });
  assert.deepEqual(outputs, { last_hour_kwh: 2.5, last_24h_kwh: 3.5 });
  const declared = keysOf(
    manifest.scene_actions.find((a) => a.key === 'refresh_consumption').outputs,
  );
  for (const key of Object.keys(outputs)) {
    assert.ok(declared.includes(key), `output "${key}" is not declared`);
  }
});

test('refresh_consumption fails the action when Fingrid cannot be read', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 500 }));
  await assert.rejects(
    SCENE_ACTIONS.refresh_consumption(createFakeGladys(), { fields: {}, config }),
    /HTTP 500/,
  );
});

test('trigger events only carry the keys their trigger declares', async (t) => {
  const gladys = createFakeGladys();
  answer(t, [{ startTime: '2026-12-13T00:00:00Z', value: 1 }]);
  await consumption.onPoll(gladys, config);
  answer(t, [{ startTime: '2026-12-13T01:00:00Z', value: 2 }]);
  await consumption.onPoll(gladys, config);
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 500 }));
  await assert.rejects(consumption.onPoll(gladys, config));

  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    ['new_consumption_data', 'fetch_failed'],
  );
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((entry) => entry.key === key);
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const [name, value] of Object.entries(data)) {
      assert.ok(declared.includes(name), `${key}: data.${name} is not declared`);
      assert.ok(value === null || typeof value !== 'object');
    }
    assert.equal(data.device, consumption.deviceExternalId(gladys));
  }
});
