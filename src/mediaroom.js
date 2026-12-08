// -----------------------------------------------------------------------------
// Mediaroom set-top box protocol (local network only, no cloud).
//
// Two channels, the same ones the Home Assistant integration (pymediaroom) uses:
//   - control: a TCP connection to the box on port 8082. The box sends a short
//     banner, then each remote-control key is sent as `key=<code>\n` and
//     acknowledged with a few bytes;
//   - status: the boxes multicast a NOTIFY message (UDP 239.255.255.250:8082)
//     describing what they are tuned to. It is the only source of the playback
//     state, there is no request to ask for it.
// -----------------------------------------------------------------------------

import net from 'node:net';
import dgram from 'node:dgram';

export const CONTROL_PORT = 8082;
export const MULTICAST_ADDRESS = '239.255.255.250';
export const NOTIFY_PORT = 8082;

const CONNECT_TIMEOUT_MS = 5000;
// The box needs a short pause between two keys or it drops some.
const KEY_DELAY_MS = 300;

// Key codes of the Mediaroom remote control.
export const KEYS = {
  Number0: 48,
  Number1: 49,
  Number2: 50,
  Number3: 51,
  Number4: 52,
  Number5: 53,
  Number6: 54,
  Number7: 55,
  Number8: 56,
  Number9: 57,
  Back: 8,
  OK: 13,
  Menu: 36,
  Left: 37,
  Right: 39,
  Up: 38,
  Down: 40,
  ProgUp: 33,
  ProgDown: 34,
  VolUp: 175,
  VolDown: 174,
  Mute: 173,
  Exit: 27,
  Guide: 112,
  Switch: 156,
  Rec: 225,
  PlayPause: 119,
  Forward: 121,
  Rewind: 118,
  Power: 233,
  Info: 159,
  Search: 106,
  Enter: 43,
  VoD: 114,
  Stop: 123,
  Red: 140,
  Green: 141,
  Yellow: 142,
  Blue: 143,
  Delete: 46,
  Options: 111,
  Rose: 237,
  Open: 115,
  AV: 0,
  Prev: 117,
  Next: 122,
  OptionsAlt: 157,
  Favourite: 113,
};

export const PLAYBACK = {
  STANDBY: 'standby',
  LIVE: 'live',
  RECORDED: 'recorded',
  TIMESHIFT: 'timeshift',
  STOPPED: 'stopped',
  UNKNOWN: 'unknown',
};

/** The box is on when it is tuned to something, whatever the playback. */
export function isPoweredOn(playback) {
  return playback !== PLAYBACK.STANDBY && playback !== PLAYBACK.UNKNOWN;
}

/** Key names (the digits then OK) that tune a channel number 0..999. */
export function channelKeys(channel) {
  const number = Number(channel);
  if (!Number.isInteger(number) || number < 0 || number > 999) {
    throw new Error(`Invalid channel: ${channel}`);
  }
  const keys = [...String(number)].map((digit) => `Number${digit}`);
  // A 3-digit number is tuned as soon as typed; shorter ones wait for OK.
  if (keys.length < 3) {
    keys.push('OK');
  }
  return keys;
}

/** Only dotted IPv4 addresses are accepted as boxes (the user types them). */
export function isValidHost(host) {
  return (
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host) && host.split('.').every((part) => Number(part) <= 255)
  );
}

/** Split the `hosts` config ("a, b;c") into a list of unique valid addresses. */
export function parseHosts(raw) {
  const hosts = String(raw ?? '')
    .split(/[\s,;]+/)
    .filter(isValidHost);
  return [...new Set(hosts)];
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Send one or several remote-control keys (names of KEYS) to a box.
 * `connect` and `delay` are injectable so the tests never touch the network.
 */
export async function sendKeys(
  host,
  keyNames,
  { connect = net.connect, delay = KEY_DELAY_MS } = {},
) {
  const codes = keyNames.map((name) => {
    if (!(name in KEYS)) {
      throw new Error(`Unknown key: ${name}`);
    }
    return KEYS[name];
  });
  const socket = connect({ host, port: CONTROL_PORT });
  socket.setTimeout(CONNECT_TIMEOUT_MS);
  let failure;
  const failed = new Promise((_, reject) => {
    socket.on('error', (err) => {
      failure = err;
      reject(err);
    });
    socket.on('timeout', () => reject(new Error(`Timeout connecting to ${host}`)));
  });
  // Wait for the next chunk from the box (banner, then one ack per key).
  const nextChunk = () =>
    Promise.race([failed, new Promise((resolve) => socket.once('data', resolve))]);
  try {
    await Promise.race([failed, new Promise((resolve) => socket.once('connect', resolve))]);
    await nextChunk();
    for (const code of codes) {
      socket.write(`key=${code}\n`);
      await nextChunk();
      await sleep(delay);
    }
  } catch (err) {
    throw failure ?? err;
  } finally {
    socket.destroy();
  }
}

/**
 * Parse a NOTIFY datagram into `{ host, playback }`, or null when it is not a
 * Mediaroom status message.
 */
export function parseNotify(data, host) {
  const text = Buffer.isBuffer(data) ? data.toString('utf8') : String(data);
  const start = text.indexOf('NOTIFY');
  if (start === -1) {
    return null;
  }
  const body = text.slice(start);
  const tune = body.match(/<tune\b([^>]*)>/);
  if (!tune) {
    // No <tune> element: the box is in standby.
    return { host, playback: PLAYBACK.STANDBY, source: null };
  }
  const attr = (name) => tune[1].match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
  const source = attr('src') ?? null;
  let playback = PLAYBACK.LIVE;
  if (attr('stopped') === 'true') {
    playback = PLAYBACK.STOPPED;
  } else if (source?.startsWith('timeshift')) {
    playback = PLAYBACK.TIMESHIFT;
  } else if (source?.startsWith('mbr')) {
    playback = PLAYBACK.RECORDED;
  }
  return { host, playback, source };
}

/**
 * Listen to the multicast NOTIFY messages. `onNotify({ host, playback })` is
 * called for each one. Resolves a stop function. Best effort: multicast does
 * not cross every Docker network, so a failure is reported to `onError` and
 * the control channel keeps working.
 */
export function listenNotify(onNotify, onError = () => {}) {
  const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  socket.on('error', (err) => {
    onError(err);
    try {
      socket.close();
    } catch {
      // already closed
    }
  });
  socket.on('message', (data, rinfo) => {
    const notify = parseNotify(data, rinfo.address);
    if (notify) {
      onNotify(notify);
    }
  });
  socket.bind(NOTIFY_PORT, () => {
    try {
      socket.addMembership(MULTICAST_ADDRESS);
    } catch (err) {
      onError(err);
    }
  });
  return () => {
    try {
      socket.close();
    } catch {
      // already closed
    }
  };
}
