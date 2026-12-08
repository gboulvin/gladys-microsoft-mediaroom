// -----------------------------------------------------------------------------
// Device type: MEDIAROOM SET-TOP BOX (one device per configured address).
//
// Features: power, channel, playback status (read-only, from the multicast
// NOTIFY messages) and one button per remote-control key. Everything is local.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
} from '@gladysassistant/integration-sdk';
import {
  PLAYBACK,
  channelKeys,
  isPoweredOn,
  listenNotify,
  parseHosts,
  sendKeys,
} from '../mediaroom.js';

const DEVICE_TYPE = 'stb';
const logger = createLogger({ name: DEVICE_TYPE });

export const PLAYBACK_CHANGED_TRIGGER = 'playback_changed';

const FEATURE = { POWER: 'power', CHANNEL: 'channel', PLAYBACK: 'playback' };

const TV = DEVICE_FEATURE_TYPES.TELEVISION;

// Remote-control buttons: Gladys feature type -> Mediaroom key name.
export const KEY_FEATURES = {
  [TV.UP]: 'Up',
  [TV.DOWN]: 'Down',
  [TV.LEFT]: 'Left',
  [TV.RIGHT]: 'Right',
  [TV.ENTER]: 'OK',
  [TV.RETURN]: 'Back',
  [TV.EXIT]: 'Exit',
  [TV.MENU]: 'Menu',
  [TV.GUIDE]: 'Guide',
  [TV.INFO]: 'Info',
  [TV.CHANNEL_UP]: 'ProgUp',
  [TV.CHANNEL_DOWN]: 'ProgDown',
  [TV.VOLUME_UP]: 'VolUp',
  [TV.VOLUME_DOWN]: 'VolDown',
  [TV.VOLUME_MUTE]: 'Mute',
  [TV.PLAY]: 'PlayPause',
  [TV.PAUSE]: 'PlayPause',
  [TV.STOP]: 'Stop',
  [TV.REWIND]: 'Rewind',
  [TV.FORWARD]: 'Forward',
  [TV.RECORD]: 'Rec',
};

// Indirection so the tests replace the network without touching the module.
export const io = { sendKeys, listenNotify };

// Last known state of each box, by address.
const boxes = new Map();
const boxState = (host) => {
  if (!boxes.has(host)) {
    boxes.set(host, { playback: PLAYBACK.UNKNOWN, source: null, channel: null });
  }
  return boxes.get(host);
};

export function resetState() {
  boxes.clear();
}

export function getPlayback(host) {
  return boxState(host).playback;
}

export function stbExternalId(gladys, host) {
  return gladys.externalIds(DEVICE_TYPE, host).device;
}

/** The configured address owning a device external_id, if any. */
export function findHost(gladys, config, externalId) {
  return parseHosts(config.hosts).find((host) => stbExternalId(gladys, host) === externalId);
}

export function buildDevice(gladys, host) {
  const ids = gladys.externalIds(DEVICE_TYPE, host);
  return {
    name: `Mediaroom ${host}`,
    external_id: ids.device,
    // Event-driven (NOTIFY messages): nothing to poll.
    should_poll: false,
    features: [
      {
        name: 'Power',
        external_id: ids.feature(FEATURE.POWER),
        category: DEVICE_FEATURE_CATEGORIES.TELEVISION,
        type: TV.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Channel',
        external_id: ids.feature(FEATURE.CHANNEL),
        category: DEVICE_FEATURE_CATEGORIES.TELEVISION,
        type: TV.CHANNEL,
        min: 0,
        max: 999,
        read_only: false,
        has_feedback: false,
        keep_history: false,
      },
      {
        name: 'Playback status',
        external_id: ids.feature(FEATURE.PLAYBACK),
        category: DEVICE_FEATURE_CATEGORIES.TEXT,
        type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
        min: 0,
        max: 0,
        read_only: true,
        has_feedback: false,
        keep_history: false,
      },
      ...Object.keys(KEY_FEATURES).map((type) => ({
        name: `Key ${type}`,
        external_id: ids.feature(`key-${type}`),
        category: DEVICE_FEATURE_CATEGORIES.TELEVISION,
        type,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: false,
        keep_history: false,
      })),
    ],
  };
}

export function buildDevices(gladys, config) {
  return parseHosts(config.hosts).map((host) => buildDevice(gladys, host));
}

/** Press a key (name from KEYS) on a box. */
export async function pressKey(host, keyName) {
  await io.sendKeys(host, [keyName]);
}

/** Tune a channel number and publish it. */
export async function setChannel(gladys, host, channel) {
  await io.sendKeys(host, channelKeys(channel));
  boxState(host).channel = Number(channel);
  await gladys.publishState(
    gladys.externalIds(DEVICE_TYPE, host).feature(FEATURE.CHANNEL),
    Number(channel),
  );
}

/**
 * Switch a box on or off. The remote has a single Power key, so the key is
 * only sent when the known state differs from the wish (unknown: send it).
 */
export async function setPower(gladys, host, on) {
  const playback = getPlayback(host);
  const known = playback !== PLAYBACK.UNKNOWN;
  if (!known || isPoweredOn(playback) !== on) {
    await io.sendKeys(host, ['Power']);
    boxState(host).playback = on ? PLAYBACK.LIVE : PLAYBACK.STANDBY;
  }
  await gladys.publishState(
    gladys.externalIds(DEVICE_TYPE, host).feature(FEATURE.POWER),
    on ? 1 : 0,
  );
}

/** Run a command on a Gladys feature (onSetValue). */
export async function onSetValue(gladys, { device, feature, value, config }) {
  const host = findHost(gladys, config, device.external_id);
  if (!host) {
    throw new Error(`Unknown set-top box ${device.external_id}`);
  }
  const ids = gladys.externalIds(DEVICE_TYPE, host);
  if (feature.external_id === ids.feature(FEATURE.POWER)) {
    return setPower(gladys, host, Number(value) === 1);
  }
  if (feature.external_id === ids.feature(FEATURE.CHANNEL)) {
    return setChannel(gladys, host, value);
  }
  const type = Object.keys(KEY_FEATURES).find(
    (candidate) => feature.external_id === ids.feature(`key-${candidate}`),
  );
  if (!type) {
    throw new Error(`Feature ${feature.external_id} is read-only`);
  }
  return pressKey(host, KEY_FEATURES[type]);
}

/**
 * Apply a NOTIFY message: publish power and playback, and fire the scene
 * trigger on a TRANSITION only (the box repeats its NOTIFY often).
 */
export async function applyNotify(gladys, config, notify) {
  if (!parseHosts(config.hosts).includes(notify.host)) {
    return;
  }
  const state = boxState(notify.host);
  const previous = state.playback;
  state.playback = notify.playback;
  state.source = notify.source;
  const ids = gladys.externalIds(DEVICE_TYPE, notify.host);
  await gladys.publishChangedStates(
    [
      {
        device_feature_external_id: ids.feature(FEATURE.POWER),
        state: isPoweredOn(notify.playback) ? 1 : 0,
      },
      { device_feature_external_id: ids.feature(FEATURE.PLAYBACK), text: notify.playback },
    ],
    { heartbeat: 30 * 60 * 1000 },
  );
  if (previous !== notify.playback && previous !== PLAYBACK.UNKNOWN) {
    await gladys.publishSceneEvent(PLAYBACK_CHANGED_TRIGGER, {
      device: ids.device,
      state: notify.playback,
      previous,
    });
  }
}

/** Subscribe to the NOTIFY stream; resolves a cleanup function. */
export function startPush(gladys, getConfig) {
  return io.listenNotify(
    (notify) =>
      applyNotify(gladys, getConfig(), notify).catch((err) =>
        logger.error('NOTIFY handling failed', err),
      ),
    (err) => logger.warn(`Multicast status unavailable (${err.message}): control still works`),
  );
}
