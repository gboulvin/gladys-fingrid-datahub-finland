// -----------------------------------------------------------------------------
// Device type: FINGRID CONSUMPTION
// One read-only energy device fed by polling the Fingrid Open Data API: the
// consumption of the latest published hour, and of the 24 hours ending there.
//
// The data lags by days, so the states are dated with the END of their hour
// (`created_at`): history charts show the consumption when it happened.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { fetchConsumption } from '../fingrid.js';

const DEVICE_TYPE = 'fingrid-consumption';

const logger = createLogger({ name: DEVICE_TYPE });

// Stable id of THE device (one per integration). It is part of every external
// id: never change it, Gladys would create a new device and orphan the history.
// The dataset is a config choice, not part of the identity.
const PLATFORM_DEVICE_ID = 'hourly-consumption';

const FEATURE = { LAST_HOUR: 'last-hour', LAST_24H: 'last-24h' };

export const NEW_DATA_TRIGGER = 'new_consumption_data';
export const FETCH_FAILED_TRIGGER = 'fetch_failed';

const HOUR_MS = 3_600_000;

// What the last refresh learned. Kept in memory for the widget, the scene
// action and the trigger edge detection.
const snapshot = {
  lastHour: null, // { start: ISO string, kwh }
  last24hKwh: null,
  refreshedAt: null, // ISO string of the last successful read
  failing: false, // true between a failed read and the next successful one
  error: null,
};

export function getSnapshot() {
  return { ...snapshot };
}

/** Test helper: forget what the previous refreshes learned. */
export function resetSnapshot() {
  Object.assign(snapshot, {
    lastHour: null,
    last24hKwh: null,
    refreshedAt: null,
    failing: false,
    error: null,
  });
  inFlight = null;
}

function energyFeature(name, externalId) {
  return {
    name,
    external_id: externalId,
    category: DEVICE_FEATURE_CATEGORIES.ENERGY_SENSOR,
    type: DEVICE_FEATURE_TYPES.ENERGY_SENSOR.ENERGY,
    unit: DEVICE_FEATURE_UNITS.KILOWATT_HOUR,
    min: 0,
    max: 100_000_000,
    read_only: true,
    has_feedback: false,
    keep_history: true,
  };
}

let inFlight = null;

/**
 * Read Fingrid, publish the states and fire the scene triggers. Concurrent
 * calls (poll + widget button + scene) share one request: the API allows one
 * request every two seconds.
 * @returns {Promise<{ lastHour: { start: string, kwh: number }, last24hKwh: number }>}
 */
export function refreshConsumption(gladys, config) {
  inFlight ??= doRefresh(gladys, config).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function doRefresh(gladys, config) {
  const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
  let points;
  try {
    points = await fetchConsumption(config);
    if (points.length === 0) {
      throw new Error(`Fingrid returned no data for dataset ${config.dataset_id}`);
    }
  } catch (err) {
    await reportFailure(gladys, ids, err);
    throw err;
  }

  const lastHour = points.at(-1);
  const since = Date.parse(lastHour.start) - 23 * HOUR_MS;
  const last24hKwh = points
    .filter((point) => Date.parse(point.start) >= since)
    .reduce((sum, point) => sum + point.kwh, 0);

  const previous = snapshot.lastHour;
  const recovered = snapshot.failing;
  Object.assign(snapshot, {
    lastHour,
    last24hKwh,
    refreshedAt: new Date().toISOString(),
    failing: false,
    error: null,
  });
  logger.info(`Read: ${lastHour.kwh} kWh at ${lastHour.start}, ${last24hKwh} kWh over 24 h`);

  // The device may not be created yet (404): the next refresh publishes again.
  const createdAt = new Date(Date.parse(lastHour.start) + HOUR_MS).toISOString();
  try {
    await gladys.publishStates([
      {
        device_feature_external_id: ids.feature(FEATURE.LAST_HOUR),
        state: lastHour.kwh,
        created_at: createdAt,
      },
      {
        device_feature_external_id: ids.feature(FEATURE.LAST_24H),
        state: last24hKwh,
        created_at: createdAt,
      },
    ]);
  } catch (err) {
    logger.warn(`Publishing the states failed: ${err.message}`);
  }
  await gladys.setConnectionStatus(true).catch(() => {});

  // One event per NEW hour only: not at startup (nothing is "new" yet), not
  // on a refresh that reads the same hour again.
  if (previous && lastHour.start > previous.start) {
    await fire(gladys, NEW_DATA_TRIGGER, {
      device: ids.device,
      value_kwh: lastHour.kwh,
      hour: lastHour.start,
    });
  }
  if (recovered) {
    logger.info('Fingrid is reachable again');
  }
  return { lastHour, last24hKwh };
}

async function reportFailure(gladys, ids, err) {
  logger.error(`Refresh failed: ${err.message}`);
  const wasFailing = snapshot.failing;
  snapshot.failing = true;
  snapshot.error = err.message;
  await gladys.setConnectionStatus(false, { en: err.message }).catch(() => {});
  // Once per outage: a poll that fails every hour is not a new event.
  if (!wasFailing) {
    await fire(gladys, FETCH_FAILED_TRIGGER, { device: ids.device, message: err.message });
  }
}

// A trigger the core refuses must not break the read itself.
async function fire(gladys, key, data) {
  try {
    await gladys.publishSceneEvent(key, data);
  } catch (err) {
    logger.warn(`Scene event ${key} refused: ${err.message}`);
  }
}

export const consumption = {
  key: DEVICE_TYPE,

  // Scene triggers this device fires (checked against the manifest by the tests).
  sceneTriggers: [NEW_DATA_TRIGGER, FETCH_FAILED_TRIGGER],

  deviceExternalId(gladys) {
    return gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID).device;
  },

  /** Feature external id of the live widget tiles. */
  featureExternalId(gladys, key) {
    return gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID).feature(key);
  },

  buildDevice(gladys) {
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    return {
      name: 'Fingrid consumption',
      external_id: ids.device,
      // Read once at creation: the user's own interval is applied by the poll
      // dispatcher (createPoller in ./index.js).
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        energyFeature('Consumption of the last hour', ids.feature(FEATURE.LAST_HOUR)),
        energyFeature('Consumption of the last 24 hours', ids.feature(FEATURE.LAST_24H)),
      ],
    };
  },

  // Manifest actions owned by this device type: the message (multi-language
  // object) is displayed under the button, a thrown error too.
  actions: {
    async test_connection(gladys, { config }) {
      logger.info('Action test_connection -> live request to Fingrid');
      const { lastHour } = await refreshConsumption(gladys, config);
      const day = lastHour.start.slice(0, 10);
      return {
        en: `Fingrid OK: ${lastHour.kwh} kWh for the hour starting ${lastHour.start} (${day}).`,
        fr: `Fingrid OK : ${lastHour.kwh} kWh pour l'heure débutant le ${lastHour.start} (${day}).`,
        de: `Fingrid OK: ${lastHour.kwh} kWh für die Stunde ab ${lastHour.start} (${day}).`,
        es: `Fingrid OK: ${lastHour.kwh} kWh para la hora que empieza el ${lastHour.start} (${day}).`,
      };
    },
  },

  async onPoll(gladys, config) {
    await refreshConsumption(gladys, config);
  },
};
