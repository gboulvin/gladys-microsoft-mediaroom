// -----------------------------------------------------------------------------
// Device registry: the integration has a single device type, the Mediaroom
// set-top box (src/devices/stb.js), one device per address in the config.
// -----------------------------------------------------------------------------

import { buildDevices, findHost } from './stb.js';

export { buildDevices as buildDiscoveredDevices, findHost };
