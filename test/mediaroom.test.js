import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import {
  KEYS,
  PLAYBACK,
  channelKeys,
  isPoweredOn,
  parseHosts,
  parseNotify,
  sendKeys,
} from '../src/mediaroom.js';

const notify = (node) => `NOTIFY * HTTP/1.1\r\nx-type: broadcast\r\nx-device: STB1\r\n${node}\r\n`;

test('channelKeys types the digits, then OK under 3 digits', () => {
  assert.deepEqual(channelKeys(7), ['Number7', 'OK']);
  assert.deepEqual(channelKeys(42), ['Number4', 'Number2', 'OK']);
  assert.deepEqual(channelKeys('123'), ['Number1', 'Number2', 'Number3']);
  assert.throws(() => channelKeys(1000), /Invalid channel/);
  assert.throws(() => channelKeys('abc'), /Invalid channel/);
});

test('parseHosts accepts IPv4 addresses separated by commas, spaces or semicolons', () => {
  assert.deepEqual(parseHosts('10.0.0.1,10.0.0.2 ; 10.0.0.1'), ['10.0.0.1', '10.0.0.2']);
  assert.deepEqual(parseHosts('box.local 256.0.0.1'), []);
  assert.deepEqual(parseHosts(undefined), []);
});

test('parseNotify reads the playback state from the <tune> element', () => {
  assert.equal(parseNotify(notify('<node/>'), '1.1.1.1').playback, PLAYBACK.STANDBY);
  const live = parseNotify(
    notify('<node><activities><tune src="rtp://x"/></activities></node>'),
    '1.1.1.1',
  );
  assert.deepEqual(live, { host: '1.1.1.1', playback: PLAYBACK.LIVE, source: 'rtp://x' });
  assert.equal(
    parseNotify(notify('<tune src="timeshift://a"/>'), 'h').playback,
    PLAYBACK.TIMESHIFT,
  );
  assert.equal(parseNotify(notify('<tune src="mbr://a"/>'), 'h').playback, PLAYBACK.RECORDED);
  assert.equal(
    parseNotify(notify('<tune src="rtp://a" stopped="true"/>'), 'h').playback,
    PLAYBACK.STOPPED,
  );
  assert.equal(parseNotify(Buffer.from('garbage'), 'h'), null);
});

test('isPoweredOn is false only in standby or unknown', () => {
  assert.equal(isPoweredOn(PLAYBACK.LIVE), true);
  assert.equal(isPoweredOn(PLAYBACK.STOPPED), true);
  assert.equal(isPoweredOn(PLAYBACK.STANDBY), false);
  assert.equal(isPoweredOn(PLAYBACK.UNKNOWN), false);
});

// A fake box: banner on connect, 3 bytes of ack per key line.
function fakeBox() {
  const written = [];
  const socket = new EventEmitter();
  socket.setTimeout = () => {};
  socket.destroy = () => {
    socket.destroyed = true;
  };
  socket.write = (line) => {
    written.push(line);
    setImmediate(() => socket.emit('data', Buffer.from('OK\n')));
  };
  return { socket, written };
}

test('sendKeys sends key=<code> lines after the banner', async () => {
  const { socket, written } = fakeBox();
  const connect = (options) => {
    assert.deepEqual(options, { host: '10.0.0.5', port: 8082 });
    setImmediate(() => {
      socket.emit('connect');
      setImmediate(() => socket.emit('data', Buffer.from('hello\n')));
    });
    return socket;
  };
  await sendKeys('10.0.0.5', ['Number4', 'OK'], { connect, delay: 0 });
  assert.deepEqual(written, [`key=${KEYS.Number4}\n`, `key=${KEYS.OK}\n`]);
  assert.equal(socket.destroyed, true);
});

test('sendKeys rejects an unknown key and a connection error', async () => {
  await assert.rejects(
    sendKeys('10.0.0.5', ['Nope'], { connect: () => assert.fail() }),
    /Unknown key/,
  );
  const socket = new EventEmitter();
  socket.setTimeout = () => {};
  socket.destroy = () => {};
  const connect = () => {
    setImmediate(() => socket.emit('error', new Error('ECONNREFUSED')));
    return socket;
  };
  await assert.rejects(sendKeys('10.0.0.5', ['Power'], { connect, delay: 0 }), /ECONNREFUSED/);
});
