import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults and an empty key when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), { ...DEFAULT_CONFIG, api_key: '' });
});

test('normalizeConfig trims the API key and coerces numeric strings', () => {
  const config = normalizeConfig({
    api_key: '  abc123\n',
    dataset_id: '359',
    poll_frequency: '7200',
  });
  assert.equal(config.api_key, 'abc123');
  assert.equal(config.dataset_id, 359);
  assert.equal(config.poll_frequency, 7200);
});

test('normalizeConfig falls back to the defaults for invalid numbers', () => {
  const config = normalizeConfig({ dataset_id: 'abc', poll_frequency: -5 });
  assert.equal(config.dataset_id, DEFAULT_CONFIG.dataset_id);
  assert.equal(config.poll_frequency, DEFAULT_CONFIG.poll_frequency);
});
