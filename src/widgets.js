// -----------------------------------------------------------------------------
// Dashboard widget: one status row per configured set-top box, with a power
// button. Contents are declarative (see the SDK README); the manifest
// `widgets` entry declares its identity.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { parseHosts, PLAYBACK, isPoweredOn } from './mediaroom.js';
import { getPlayback, setPower } from './devices/stb.js';

const logger = createLogger({ name: 'widgets' });

export const STB_STATUS_WIDGET = 'stb_status';

const POWER_ACTION = 'toggle_power';

const PLAYBACK_LABELS = {
  [PLAYBACK.STANDBY]: { en: 'Standby', fr: 'Veille', de: 'Standby', es: 'En espera' },
  [PLAYBACK.LIVE]: { en: 'Live TV', fr: 'TV en direct', de: 'Live-TV', es: 'TV en directo' },
  [PLAYBACK.RECORDED]: { en: 'Recording', fr: 'Enregistrement', de: 'Aufnahme', es: 'Grabación' },
  [PLAYBACK.TIMESHIFT]: { en: 'Timeshift', fr: 'Différé', de: 'Timeshift', es: 'Pausa en directo' },
  [PLAYBACK.STOPPED]: { en: 'Stopped', fr: 'Arrêté', de: 'Gestoppt', es: 'Detenido' },
  [PLAYBACK.UNKNOWN]: { en: 'Unknown', fr: 'Inconnu', de: 'Unbekannt', es: 'Desconocido' },
};

export const WIDGETS = {
  [STB_STATUS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${STB_STATUS_WIDGET}`);
      const hosts = parseHosts(config.hosts);
      if (hosts.length === 0) {
        return {
          ttl_seconds: 300,
          components: [
            {
              type: 'text',
              text: {
                en: 'No set-top box configured.',
                fr: 'Aucun décodeur configuré.',
                de: 'Keine Set-Top-Box konfiguriert.',
                es: 'Ningún decodificador configurado.',
              },
            },
          ],
        };
      }
      return {
        ttl_seconds: 30,
        components: [
          {
            type: 'status',
            items: hosts.map((host) => {
              const playback = getPlayback(host);
              let color = WIDGET_COLORS.NEUTRAL;
              if (isPoweredOn(playback)) {
                color = WIDGET_COLORS.SUCCESS;
              }
              return { label: host, icon: 'tv', value: PLAYBACK_LABELS[playback], color };
            }),
          },
          ...hosts.map((host) => ({
            type: 'button',
            label: {
              en: `On/off ${host}`,
              fr: `On/off ${host}`,
              de: `Ein/Aus ${host}`,
              es: `On/off ${host}`,
            },
            icon: 'power',
            style: 'secondary',
            action: { key: POWER_ACTION, params: { host } },
          })),
        ],
      };
    },

    async action(gladys, { actionKey, params, config }) {
      logger.info(`onWidgetAction <- ${STB_STATUS_WIDGET}.${actionKey}`);
      if (actionKey !== POWER_ACTION || !parseHosts(config.hosts).includes(params.host)) {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      await setPower(gladys, params.host, !isPoweredOn(getPlayback(params.host)));
    },
  },
};

/** Ask the core to re-pull the widgets now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
