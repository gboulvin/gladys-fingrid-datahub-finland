// -----------------------------------------------------------------------------
// Client of the Fingrid Open Data API (https://data.fingrid.fi).
//
// The key travels in the `x-api-key` header, never in the URL (so it cannot
// leak in a log). The API allows one request every two seconds per key: the
// integration makes one request per refresh.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'fingrid' });

const API_URL = 'https://data.fingrid.fi/api';
const HOUR_MS = 3_600_000;
// Datasets lag by a few days (the consumption ones by about four): a week
// back always holds the latest hours.
const WINDOW_DAYS = 7;

/**
 * Fetch the hourly consumption of a dataset over the last days, one point per
 * hour. A dataset split by category (customer type...) returns several rows
 * per hour: they are summed.
 * @param {{ api_key: string, dataset_id: number }} config
 * @param {Date} [now]
 * @returns {Promise<{ start: string, kwh: number }[]>} sorted by hour, oldest first
 */
export async function fetchConsumption(
  { api_key: apiKey, dataset_id: datasetId },
  now = new Date(),
) {
  if (!apiKey) {
    throw new Error('No Fingrid API key configured');
  }
  const startTime = new Date(now.getTime() - WINDOW_DAYS * 24 * HOUR_MS).toISOString();
  const params = new URLSearchParams({
    startTime,
    endTime: now.toISOString(),
    format: 'json',
    pageSize: '10000',
    sortOrder: 'asc',
  });
  const url = `${API_URL}/datasets/${datasetId}/data?${params}`;
  logger.debug(`Fingrid request -> dataset ${datasetId}`);

  const response = await fetch(url, {
    headers: { 'x-api-key': apiKey, Accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
  });
  if (response.status === 401 || response.status === 403) {
    throw new Error('Fingrid refused the API key (HTTP ' + response.status + ')');
  }
  if (response.status === 429) {
    throw new Error('Fingrid rate limit reached (HTTP 429), retry later');
  }
  if (!response.ok) {
    throw new Error(`Fingrid HTTP ${response.status}`);
  }
  return parseConsumption(await response.json());
}

/**
 * Turn the API body into hourly points. Exported for the tests.
 * @param {{ data?: { startTime: string, value: number }[] }} body
 */
export function parseConsumption(body) {
  const rows = Array.isArray(body) ? body : (body?.data ?? []);
  const byHour = new Map();
  for (const row of rows) {
    const time = Date.parse(row?.startTime);
    const kwh = row?.value === null || row?.value === '' ? NaN : Number(row?.value);
    if (!Number.isFinite(time) || !Number.isFinite(kwh)) {
      continue;
    }
    byHour.set(time, (byHour.get(time) ?? 0) + kwh);
  }
  return [...byHour.entries()]
    .sort(([a], [b]) => a - b)
    .map(([time, kwh]) => ({ start: new Date(time).toISOString(), kwh }));
}
