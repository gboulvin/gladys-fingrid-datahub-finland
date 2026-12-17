import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_FEATURE_UNITS, DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  createPoller,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import {
  FETCH_FAILED_TRIGGER,
  NEW_DATA_TRIGGER,
  consumption,
  getSnapshot,
  refreshConsumption,
  resetSnapshot,
} from '../src/devices/consumption.js';
import { normalizeConfig } from '../src/config.js';

const config = normalizeConfig({ api_key: 'k' });

beforeEach(() => resetSnapshot());

// Fingrid answers: hours 0..n-1 of 2026-12-13, 1 kWh then +1 each hour.
function answer(t, hours) {
  const data = Array.from({ length: hours }, (_, h) => ({
    startTime: new Date(Date.UTC(2026, 11, 13, h)).toISOString(),
    value: h + 1,
  }));
  const respond = async () => ({ ok: true, json: async () => ({ data }) });
  if (globalThis.fetch.mock) {
    globalThis.fetch.mock.mockImplementation(respond);
  } else {
    t.mock.method(globalThis, 'fetch', respond);
  }
}

test('Gladys accepts the discovery payload and every feature is complete', async () => {
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  for (const feature of buildDiscoveredDevices(gladys, config)[0].features) {
    assert.ok(feature.name);
    assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max));
    assert.ok(feature.min <= feature.max);
    assert.equal(feature.read_only, true);
    assert.equal(typeof feature.has_feedback, 'boolean');
    assert.equal(feature.unit, DEVICE_FEATURE_UNITS.KILOWATT_HOUR);
  }
});

test('the device is polled every minute and routed back to its blueprint', () => {
  const gladys = createFakeGladys();
  const device = consumption.buildDevice(gladys, config);
  assert.equal(device.should_poll, true);
  assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(findBlueprintByDevice(gladys, device), consumption);
  assert.equal(findBlueprintByDevice(gladys, { external_id: 'nope' }), undefined);
  assert.equal(DEVICE_BLUEPRINTS.length, 1);
});

test('a refresh publishes the last hour and the 24 hours ending there, dated by the hour', async (t) => {
  const gladys = createFakeGladys();
  answer(t, 30);
  const { lastHour, last24hKwh } = await refreshConsumption(gladys, config);
  assert.equal(lastHour.kwh, 30);
  // Hours 7..30 (values 7..30): the 24 hours ending at the last one.
  assert.equal(last24hKwh, (7 + 30) * 12);
  const ids = gladys.externalIds('fingrid-consumption', 'hourly-consumption');
  assert.equal(gladys.fake.lastState(ids.feature('last-hour')), 30);
  assert.equal(gladys.fake.lastState(ids.feature('last-24h')), (7 + 30) * 12);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first read is not "new" data');
});

test('a more recent hour fires new_consumption_data once, an unchanged one nothing', async (t) => {
  const gladys = createFakeGladys();
  answer(t, 5);
  await refreshConsumption(gladys, config);
  await refreshConsumption(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 0);
  answer(t, 6);
  await refreshConsumption(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, NEW_DATA_TRIGGER);
  assert.equal(event.data.value_kwh, 6);
  assert.equal(event.data.hour, '2026-12-13T05:00:00.000Z');
  assert.equal(event.data.device, consumption.deviceExternalId(gladys));
});

test('a failure fires fetch_failed once per outage and flags the connection', async (t) => {
  const gladys = createFakeGladys();
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 401 }));
  await assert.rejects(refreshConsumption(gladys, config), /refused the API key/);
  await assert.rejects(refreshConsumption(gladys, config), /refused the API key/);
  assert.equal(gladys.fake.sceneEvents.length, 1, 'once per outage');
  assert.equal(gladys.fake.sceneEvents[0].key, FETCH_FAILED_TRIGGER);
  assert.match(gladys.fake.sceneEvents[0].data.message, /refused/);
  assert.equal(getSnapshot().failing, true);

  answer(t, 3);
  await refreshConsumption(gladys, config);
  assert.equal(getSnapshot().failing, false);
  globalThis.fetch.mock.mockImplementation(async () => ({ ok: false, status: 500 }));
  await assert.rejects(refreshConsumption(gladys, config), /HTTP 500/);
  assert.equal(gladys.fake.sceneEvents.length, 2, 'a new outage fires again');
});

test('an empty dataset is an error, not a silent zero', async (t) => {
  const gladys = createFakeGladys();
  answer(t, 0);
  await assert.rejects(refreshConsumption(gladys, config), /no data/);
});

test('concurrent refreshes share one request', async (t) => {
  const gladys = createFakeGladys();
  answer(t, 3);
  await Promise.all([refreshConsumption(gladys, config), refreshConsumption(gladys, config)]);
  assert.equal(globalThis.fetch.mock.callCount(), 1);
});

test('the test_connection action answers in four languages', async (t) => {
  const gladys = createFakeGladys();
  answer(t, 3);
  const message = await consumption.actions.test_connection(gladys, { fields: {}, config });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.match(message[lang], /3 kWh/);
  }
});

test('the poller reads at the refresh interval of the config and retries a failure', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const gladys = createFakeGladys();
  const pollDevice = createPoller();
  const device = { external_id: consumption.deviceExternalId(gladys) };
  const hourly = normalizeConfig({ api_key: 'k', poll_frequency: 3600 });

  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('network down');
  });
  await assert.rejects(pollDevice(gladys, device, hourly), /network down/);

  answer(t, 3);
  assert.equal(await pollDevice(gladys, device, hourly), true, 'retried at the next poll');
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(await pollDevice(gladys, device, hourly), false, 'skipped until due');
  t.mock.timers.tick(3600 * 1000 - DEVICE_POLL_FREQUENCIES.EVERY_MINUTES - 50);
  assert.equal(await pollDevice(gladys, device, hourly), true, 'due, within the tolerance');
  assert.equal(await pollDevice(gladys, { external_id: 'nope' }, hourly), false);
});

test('device external_ids are stable', () => {
  const gladys = createFakeGladys();
  assert.equal(
    consumption.deviceExternalId(gladys),
    gladys.externalIds('fingrid-consumption', 'hourly-consumption').device,
  );
});
