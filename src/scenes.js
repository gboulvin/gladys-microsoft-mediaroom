// -----------------------------------------------------------------------------
// Scene actions, declared in the manifest `scene_actions` and registered by
// index.js with `gladys.onSceneAction`. Fields arrive resolved; the returned
// object holds the declared outputs. The trigger side (`playback_changed`) is
// fired by src/devices/stb.js.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { KEYS } from './mediaroom.js';
import { findHost, setChannel, pressKey, setPower } from './devices/stb.js';

const logger = createLogger({ name: 'scenes' });

function hostOf(gladys, config, fields) {
  const host = findHost(gladys, config, fields.device);
  if (!host) {
    throw new Error(`Unknown set-top box: ${fields.device}`);
  }
  return host;
}

export const SCENE_ACTIONS = {
  async send_key(gladys, { fields, config }) {
    const host = hostOf(gladys, config, fields);
    logger.info(`Scene action send_key <- ${host} ${fields.key}`);
    if (!(fields.key in KEYS)) {
      throw new Error(`Unknown key: ${fields.key}`);
    }
    await pressKey(host, fields.key);
    return { sent: true };
  },

  async set_channel(gladys, { fields, config }) {
    const host = hostOf(gladys, config, fields);
    logger.info(`Scene action set_channel <- ${host} ${fields.channel}`);
    await setChannel(gladys, host, fields.channel);
    return { channel: Number(fields.channel) };
  },

  async set_power(gladys, { fields, config }) {
    const host = hostOf(gladys, config, fields);
    logger.info(`Scene action set_power <- ${host} ${fields.power}`);
    await setPower(gladys, host, fields.power === 'on');
    return { power: fields.power };
  },
};
