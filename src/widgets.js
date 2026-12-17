// -----------------------------------------------------------------------------
// Dashboard widgets: declarative contents rendered by the Gladys core. Each
// entry of WIDGETS is keyed by the manifest widget `key` and exposes
// `get(gladys, { settings, language, units, config })` and, for a tapped
// `button`, `action(gladys, { actionKey, params, settings, config })`.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { consumption, getSnapshot, refreshConsumption } from './devices/consumption.js';

const logger = createLogger({ name: 'widgets' });

export const CONSUMPTION_STATUS_WIDGET = 'consumption_status';

const ACTIONS = { REFRESH: 'refresh' };

const TEXT = {
  lastHour: {
    en: 'Last hour',
    fr: 'Dernière heure',
    de: 'Letzte Stunde',
    es: 'Última hora',
  },
  last24h: {
    en: 'Last 24 hours',
    fr: '24 dernières heures',
    de: 'Letzte 24 Stunden',
    es: 'Últimas 24 horas',
  },
  data: { en: 'Latest data', fr: 'Dernière donnée', de: 'Neueste Daten', es: 'Último dato' },
  status: { en: 'Fingrid', fr: 'Fingrid', de: 'Fingrid', es: 'Fingrid' },
  waiting: {
    en: 'Waiting for data',
    fr: 'En attente de données',
    de: 'Warten auf Daten',
    es: 'Esperando datos',
  },
  ok: { en: 'Connected', fr: 'Connecté', de: 'Verbunden', es: 'Conectado' },
  failing: { en: 'Error', fr: 'Erreur', de: 'Fehler', es: 'Error' },
  refresh: {
    en: 'Refresh now',
    fr: 'Rafraîchir maintenant',
    de: 'Jetzt aktualisieren',
    es: 'Actualizar ahora',
  },
  refreshed: {
    en: 'Consumption refreshed.',
    fr: 'Consommation rafraîchie.',
    de: 'Verbrauch aktualisiert.',
    es: 'Consumo actualizado.',
  },
};

function connectionStatus({ failing, error, lastHour }) {
  if (failing) {
    // Error text comes from the API client, in English, and is bounded.
    return { value: String(error).slice(0, 80), color: WIDGET_COLORS.DANGER };
  }
  if (!lastHour) {
    return { value: TEXT.waiting, color: WIDGET_COLORS.NEUTRAL };
  }
  return { value: TEXT.ok, color: WIDGET_COLORS.SUCCESS };
}

export const WIDGETS = {
  [CONSUMPTION_STATUS_WIDGET]: {
    async get(gladys) {
      logger.debug(`onWidgetGet <- ${CONSUMPTION_STATUS_WIDGET}`);
      const snapshot = getSnapshot();
      const items = [{ label: TEXT.status, icon: 'wifi', ...connectionStatus(snapshot) }];
      if (snapshot.lastHour) {
        items.push({
          label: TEXT.data,
          icon: 'clock',
          value: snapshot.lastHour.start.replace('T', ' ').slice(0, 16) + ' UTC',
          color: WIDGET_COLORS.NEUTRAL,
        });
      }
      return {
        // The computed rows change when a refresh ends (nudged by index.js);
        // the TTL is a safety net.
        ttl_seconds: 600,
        components: [
          // Device-bound tiles are LIVE: they follow the published states.
          {
            type: 'value',
            label: TEXT.lastHour,
            icon: 'zap',
            device_feature: consumption.featureExternalId(gladys, 'last-hour'),
          },
          {
            type: 'value',
            label: TEXT.last24h,
            icon: 'activity',
            device_feature: consumption.featureExternalId(gladys, 'last-24h'),
          },
          { type: 'status', items },
          // `params` are declared here and sent back as-is: no user input.
          {
            type: 'button',
            label: TEXT.refresh,
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH },
          },
        ],
      };
    },

    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${CONSUMPTION_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await refreshConsumption(gladys, config);
        return TEXT.refreshed;
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget now instead of waiting
 * for the content TTL (fire-and-forget, rate-limited core-side).
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
