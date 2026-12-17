import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { resetSnapshot } from '../src/devices/consumption.js';
import { CONSUMPTION_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';

const gladys = createFakeGladys();
const config = normalizeConfig({ api_key: 'k' });
const widget = WIDGETS[CONSUMPTION_STATUS_WIDGET];

const getContent = () =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config });

beforeEach(() => resetSnapshot());

const answer = (t, status = 200) =>
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: status === 200,
    status,
    json: async () => ({ data: [{ startTime: '2026-12-13T01:00:00Z', value: 2 }] }),
  }));

test('the content is rendered exactly as sent, before any data and after one', async (t) => {
  assert.deepEqual(validateWidgetContent(await getContent()), []);
  answer(t);
  await widget.action(gladys, { actionKey: 'refresh', params: {}, settings: {}, config });
  const content = await getContent();
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.ok(status.items.some((item) => item.color === 'success'));
});

test('the content shows an error status after a failed read', async (t) => {
  answer(t, 500);
  await assert.rejects(
    widget.action(gladys, { actionKey: 'refresh', params: {}, settings: {}, config }),
  );
  const content = await getContent();
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.ok(status.items.some((item) => item.color === 'danger'));
});

test('the live tiles reference features the integration publishes', async () => {
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, config).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = (await getContent()).components.filter((c) => c.device_feature);
  assert.equal(tiles.length, 2);
  for (const tile of tiles) {
    assert.ok(featureIds.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
  }
});

test('the refresh button reads Fingrid and answers a short four-language toast', async (t) => {
  const fetchMock = answer(t);
  const buttons = (await getContent()).components.filter((c) => c.type === 'button' && c.action);
  assert.equal(buttons.length, 1);
  const message = await widget.action(gladys, {
    actionKey: buttons[0].action.key,
    params: buttons[0].action.params ?? {},
    settings: {},
    config,
  });
  assert.equal(fetchMock.mock.callCount(), 1);
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.ok(message[lang] && message[lang].length <= 200);
  }
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(gladys, { actionKey: 'unknown', params: {}, settings: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
