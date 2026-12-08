import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, findHost } from '../src/devices/index.js';
import {
  KEY_FEATURES,
  PLAYBACK_CHANGED_TRIGGER,
  applyNotify,
  io,
  onSetValue,
  resetState,
  startPush,
  stbExternalId,
} from '../src/devices/stb.js';
import { PLAYBACK } from '../src/mediaroom.js';
import { normalizeConfig } from '../src/config.js';

const HOST = '192.168.1.50';
const config = normalizeConfig({ hosts: `${HOST}, 192.168.1.51` });
let sent;

beforeEach(() => {
  resetState();
  sent = [];
  io.sendKeys = async (host, keys) => {
    sent.push([host, ...keys]);
  };
});

const feature = (gladys, name) => ({
  external_id: gladys.externalIds('stb', HOST).feature(name),
});

test('one device per configured address, none without config', () => {
  const gladys = createFakeGladys();
  assert.equal(buildDiscoveredDevices(gladys, config).length, 2);
  assert.equal(buildDiscoveredDevices(gladys, normalizeConfig()).length, 0);
  assert.equal(findHost(gladys, config, stbExternalId(gladys, HOST)), HOST);
  assert.equal(findHost(gladys, config, 'other'), undefined);
});

test('Gladys accepts the discovery payload', async () => {
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  assert.equal(gladys.fake.discoveredDevices.length, 2);
});

test('every feature carries the columns Gladys needs to create it', () => {
  const gladys = createFakeGladys();
  for (const device of buildDiscoveredDevices(gladys, config)) {
    for (const f of device.features) {
      const where = `${device.name} / ${f.name}`;
      assert.ok(typeof f.name === 'string' && f.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(f.min) && Number.isFinite(f.max), `${where}: min/max`);
      assert.ok(f.min <= f.max, `${where}: min <= max`);
      assert.equal(typeof f.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof f.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('power sends the key only when the state differs', async () => {
  const gladys = createFakeGladys();
  const device = { external_id: stbExternalId(gladys, HOST) };
  // Unknown state: the key is sent.
  await onSetValue(gladys, { device, feature: feature(gladys, 'power'), value: 1, config });
  assert.deepEqual(sent, [[HOST, 'Power']]);
  assert.equal(gladys.fake.lastState(feature(gladys, 'power').external_id), 1);
  // Already on: nothing to send.
  await onSetValue(gladys, { device, feature: feature(gladys, 'power'), value: 1, config });
  assert.equal(sent.length, 1);
  await onSetValue(gladys, { device, feature: feature(gladys, 'power'), value: 0, config });
  assert.equal(sent.length, 2);
  assert.equal(gladys.fake.lastState(feature(gladys, 'power').external_id), 0);
});

test('channel types the digits and publishes the channel', async () => {
  const gladys = createFakeGladys();
  const device = { external_id: stbExternalId(gladys, HOST) };
  await onSetValue(gladys, { device, feature: feature(gladys, 'channel'), value: 12, config });
  assert.deepEqual(sent, [[HOST, 'Number1', 'Number2', 'OK']]);
  assert.equal(gladys.fake.lastState(feature(gladys, 'channel').external_id), 12);
});

test('each remote button sends its key; the status is read-only', async () => {
  const gladys = createFakeGladys();
  const device = { external_id: stbExternalId(gladys, HOST) };
  for (const [type, key] of Object.entries(KEY_FEATURES)) {
    sent = [];
    await onSetValue(gladys, { device, feature: feature(gladys, `key-${type}`), value: 1, config });
    assert.deepEqual(sent, [[HOST, key]]);
  }
  await assert.rejects(
    onSetValue(gladys, { device, feature: feature(gladys, 'playback'), value: 1, config }),
    /read-only/,
  );
  await assert.rejects(
    onSetValue(gladys, {
      device: { external_id: 'x' },
      feature: feature(gladys, 'power'),
      value: 1,
      config,
    }),
    /Unknown set-top box/,
  );
});

test('NOTIFY updates power and playback, and fires the trigger on a transition only', async () => {
  const gladys = createFakeGladys();
  const ids = gladys.externalIds('stb', HOST);
  const live = { host: HOST, playback: PLAYBACK.LIVE, source: 'rtp://x' };

  await applyNotify(gladys, config, live);
  assert.equal(gladys.fake.lastState(ids.feature('power')), 1);
  assert.equal(gladys.fake.lastState(ids.feature('playback')), 'live');
  assert.equal(gladys.fake.sceneEvents.length, 0, 'first status is not a transition');

  await applyNotify(gladys, config, live);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'a repeated status fires nothing');

  await applyNotify(gladys, config, { host: HOST, playback: PLAYBACK.STANDBY, source: null });
  assert.equal(gladys.fake.lastState(ids.feature('power')), 0);
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.deepEqual(gladys.fake.sceneEvents[0], {
    key: PLAYBACK_CHANGED_TRIGGER,
    data: { device: ids.device, state: 'standby', previous: 'live' },
  });

  await applyNotify(gladys, config, { host: '10.9.9.9', playback: PLAYBACK.LIVE, source: null });
  assert.equal(gladys.fake.sceneEvents.length, 1, 'an unconfigured box is ignored');
});

test('startPush feeds the NOTIFY stream and returns its cleanup', async () => {
  const gladys = createFakeGladys();
  let deliver;
  let stopped = false;
  io.listenNotify = (onNotify) => {
    deliver = onNotify;
    return () => {
      stopped = true;
    };
  };
  const stop = startPush(gladys, () => config);
  deliver({ host: HOST, playback: PLAYBACK.LIVE, source: null });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(gladys.fake.lastState(gladys.externalIds('stb', HOST).feature('power')), 1);
  stop();
  assert.equal(stopped, true);
});
