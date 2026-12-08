import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  io,
  resetState,
  stbExternalId,
  PLAYBACK_CHANGED_TRIGGER,
  applyNotify,
} from '../src/devices/stb.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';
import { PLAYBACK } from '../src/mediaroom.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const HOST = '192.168.1.50';
const config = normalizeConfig({ hosts: HOST });
const keysOf = (list) => (list ?? []).map((entry) => entry.key);
const declarationOf = (list, key) => manifest[list].find((entry) => entry.key === key);
let sent;

beforeEach(() => {
  resetState();
  sent = [];
  io.sendKeys = async (host, keys) => {
    sent.push([host, ...keys]);
  };
});

function assertOutputsDeclared(key, outputs) {
  const declared = keysOf(declarationOf('scene_actions', key).outputs);
  for (const output of Object.keys(outputs)) {
    assert.ok(declared.includes(output), `output "${output}" is not declared`);
  }
}

test('send_key presses the key and returns the declared outputs', async () => {
  const gladys = createFakeGladys();
  const device = stbExternalId(gladys, HOST);
  const outputs = await SCENE_ACTIONS.send_key(gladys, { fields: { device, key: 'Menu' }, config });
  assert.deepEqual(outputs, { sent: true });
  assert.deepEqual(sent, [[HOST, 'Menu']]);
  assertOutputsDeclared('send_key', outputs);
  await assert.rejects(SCENE_ACTIONS.send_key(gladys, { fields: { device, key: 'Nope' }, config }));
  await assert.rejects(
    SCENE_ACTIONS.send_key(gladys, { fields: { device: 'other', key: 'Menu' }, config }),
    /Unknown set-top box/,
  );
});

test('every key option of send_key exists on the remote', () => {
  const options = declarationOf('scene_actions', 'send_key').fields.find(
    (f) => f.key === 'key',
  ).options;
  return import('../src/mediaroom.js').then(({ KEYS }) => {
    for (const { value } of options) {
      assert.ok(value in KEYS, `${value} is not a Mediaroom key`);
    }
  });
});

test('set_channel tunes the channel', async () => {
  const gladys = createFakeGladys();
  const device = stbExternalId(gladys, HOST);
  const outputs = await SCENE_ACTIONS.set_channel(gladys, {
    fields: { device, channel: 5 },
    config,
  });
  assert.deepEqual(outputs, { channel: 5 });
  assert.deepEqual(sent, [[HOST, 'Number5', 'OK']]);
  assertOutputsDeclared('set_channel', outputs);
});

test('set_power switches the box', async () => {
  const gladys = createFakeGladys();
  const device = stbExternalId(gladys, HOST);
  const outputs = await SCENE_ACTIONS.set_power(gladys, {
    fields: { device, power: 'on' },
    config,
  });
  assert.deepEqual(outputs, { power: 'on' });
  assert.deepEqual(sent, [[HOST, 'Power']]);
  assertOutputsDeclared('set_power', outputs);
});

test('playback_changed data only carries keys the trigger declares', async () => {
  const gladys = createFakeGladys();
  await applyNotify(gladys, config, { host: HOST, playback: PLAYBACK.LIVE, source: null });
  await applyNotify(gladys, config, { host: HOST, playback: PLAYBACK.STOPPED, source: null });
  const [{ data }] = gladys.fake.sceneEvents;
  const trigger = declarationOf('scene_triggers', PLAYBACK_CHANGED_TRIGGER);
  const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
  for (const key of Object.keys(data)) {
    assert.ok(declared.includes(key), `data.${key} is not declared, the core would drop it`);
  }
  assert.equal(data.device, stbExternalId(gladys, HOST));
  const states = trigger.fields.find((f) => f.key === 'state').options.map((o) => o.value);
  assert.ok(states.includes(data.state));
});
