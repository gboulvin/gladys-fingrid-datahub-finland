// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. This module provides the defaults and normalizes the
// received object, so the rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Fingrid dataset 358: hourly consumption by customer type.
  dataset_id: 358,
  // Seconds between two reads of Fingrid. Gladys polls at most once a minute:
  // slower intervals are applied by skipping polls (see createPoller).
  poll_frequency: 3600,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const datasetId = Number(raw.dataset_id);
  const pollFrequency = Number(raw.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    // Secret typed by the user: trim the copy-paste whitespace.
    api_key: typeof raw.api_key === 'string' ? raw.api_key.trim() : '',
    // Config may arrive as strings from a form.
    dataset_id:
      Number.isInteger(datasetId) && datasetId > 0 ? datasetId : DEFAULT_CONFIG.dataset_id,
    poll_frequency:
      Number.isFinite(pollFrequency) && pollFrequency > 0
        ? pollFrequency
        : DEFAULT_CONFIG.poll_frequency,
  };
}
