import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { io, resetState, applyNotify } from '../src/devices/stb.js';
import { STB_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { PLAYBACK } from '../src/mediaroom.js';

const HOST = '192.168.1.50';
const config = normalizeConfig({ hosts: HOST });
const widget = WIDGETS[STB_STATUS_WIDGET];
let sent;

beforeEach(() => {
  resetState();
  sent = [];
  io.sendKeys = async (host, keys) => {
    sent.push([host, ...keys]);
  };
});

test('the content is valid, with and without boxes', async () => {
  const gladys = createFakeGladys();
  const content = await widget.get(gladys, { config });
  assert.deepEqual(validateWidgetContent(content), []);
  const empty = await widget.get(gladys, { config: normalizeConfig() });
  assert.deepEqual(validateWidgetContent(empty), []);
});

test('the status follows the NOTIFY messages', async () => {
  const gladys = createFakeGladys();
  await applyNotify(gladys, config, { host: HOST, playback: PLAYBACK.LIVE, source: null });
  const content = await widget.get(gladys, { config });
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items[0].color, 'success');
  assert.equal(status.items[0].value.en, 'Live TV');
});

test('the power button toggles the box, and refuses what it did not declare', async () => {
  const gladys = createFakeGladys();
  await widget.action(gladys, { actionKey: 'toggle_power', params: { host: HOST }, config });
  assert.deepEqual(sent, [[HOST, 'Power']]);
  await assert.rejects(
    widget.action(gladys, { actionKey: 'toggle_power', params: { host: '10.9.9.9' }, config }),
    /Unknown widget action/,
  );
  await assert.rejects(widget.action(gladys, { actionKey: 'nope', params: {}, config }));
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
});
