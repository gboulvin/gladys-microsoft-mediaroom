// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration (Microsoft Mediaroom).
//
// SDK wiring only: the protocol lives in src/mediaroom.js, the device in
// src/devices/stb.js. Handlers are registered BEFORE connect().
// The Gladys supervisor provides GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN
// and GLADYS_INTEGRATION_SELECTOR; the SDK reads them itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { buildDiscoveredDevices, findHost } from './src/devices/index.js';
import { onSetValue, startPush } from './src/devices/stb.js';
import { discoverBoxes } from './src/discover.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// Cleanup of the multicast NOTIFY subscription.
let stopPush = null;

gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
});

gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  if (!findHost(gladys, config, device.external_id)) {
    // Throw: the SDK sends a success:false acknowledgement to Gladys.
    throw new Error(`No command handler for ${device.external_id}`);
  }
  await onSetValue(gladys, { device, feature, value, config });
});

// Configuration button: listen to the boxes announcing themselves.
gladys.onAction('discover', () => discoverBoxes());

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config }),
  );
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  refreshWidgets(gladys);
});

gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
    refreshWidgets(gladys);
    stopPushSubscription();
    // The config is read at each NOTIFY, so a change needs no restart.
    stopPush = startPush(gladys, () => config);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, siehe Protokolle der Integration.',
        es: 'La inicialización ha fallado, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.on('disconnected', () => stopPushSubscription());

function stopPushSubscription() {
  try {
    stopPush?.();
  } catch (err) {
    logger.error('Push subscription cleanup failed', err);
  }
  stopPush = null;
}

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  stopPushSubscription();
});

logger.info('Starting the Microsoft Mediaroom integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
