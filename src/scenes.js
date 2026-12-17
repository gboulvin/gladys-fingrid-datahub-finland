// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene. Declared in the
// manifest `scene_actions`, handled here by the same `key`; index.js registers
// each with `gladys.onSceneAction`. Scene TRIGGERS are fired by the device
// (see src/devices/consumption.js).
//
// Never fire a scene event as a consequence of a received action: a scene bound
// to that event would loop. (The refresh below may fire `new_consumption_data`
// only because Fingrid published a new hour, not because the action ran.)
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { refreshConsumption } from './devices/consumption.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Throwing fails this action only (the scene continues), with the reason.
  async refresh_consumption(gladys, { config }) {
    logger.info('Scene action refresh_consumption');
    const { lastHour, last24hKwh } = await refreshConsumption(gladys, config);
    return { last_hour_kwh: lastHour.kwh, last_24h_kwh: last24hKwh };
  },
};
