import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchConsumption, parseConsumption } from '../src/fingrid.js';

const config = { api_key: 'secret-key', dataset_id: 358 };

const mockFetch = (t, impl) => t.mock.method(globalThis, 'fetch', impl);
const okBody = (data) => async () => ({ ok: true, status: 200, json: async () => ({ data }) });

test('parseConsumption sums the rows of one hour and sorts by hour', () => {
  const points = parseConsumption({
    data: [
      { startTime: '2026-12-13T02:00:00Z', value: 3 },
      { startTime: '2026-12-13T01:00:00Z', value: 1.5 },
      { startTime: '2026-12-13T01:00:00Z', value: 2 },
      { startTime: 'nonsense', value: 9 },
      { startTime: '2026-12-13T03:00:00Z', value: null },
    ],
  });
  assert.deepEqual(points, [
    { start: '2026-12-13T01:00:00.000Z', kwh: 3.5 },
    { start: '2026-12-13T02:00:00.000Z', kwh: 3 },
  ]);
});

test('parseConsumption tolerates an empty or unexpected body', () => {
  assert.deepEqual(parseConsumption({}), []);
  assert.deepEqual(parseConsumption(null), []);
});

test('fetchConsumption sends the key in a header, never in the URL', async (t) => {
  const fetchMock = mockFetch(t, okBody([{ startTime: '2026-12-13T01:00:00Z', value: 2 }]));
  const points = await fetchConsumption(config, new Date('2026-12-17T00:00:00Z'));
  assert.equal(points.length, 1);
  const [url, options] = fetchMock.mock.calls[0].arguments;
  assert.match(url, /^https:\/\/data\.fingrid\.fi\/api\/datasets\/358\/data\?/);
  assert.ok(!url.includes('secret-key'));
  assert.equal(options.headers['x-api-key'], 'secret-key');
});

test('fetchConsumption explains a refused key, a quota and other failures', async (t) => {
  const fetchMock = mockFetch(t, async () => ({ ok: false, status: 401 }));
  await assert.rejects(fetchConsumption(config), /refused the API key/);
  fetchMock.mock.mockImplementation(async () => ({ ok: false, status: 429 }));
  await assert.rejects(fetchConsumption(config), /rate limit/);
  fetchMock.mock.mockImplementation(async () => ({ ok: false, status: 500 }));
  await assert.rejects(fetchConsumption(config), /HTTP 500/);
});

test('fetchConsumption refuses to call the API without a key', async (t) => {
  const fetchMock = mockFetch(t, okBody([]));
  await assert.rejects(fetchConsumption({ api_key: '', dataset_id: 358 }), /No Fingrid API key/);
  assert.equal(fetchMock.mock.callCount(), 0);
});
