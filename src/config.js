// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema` (gladys.getConfig / gladys.onConfigUpdated).
// -----------------------------------------------------------------------------

import { parseHosts } from './mediaroom.js';

// Defaults: they MUST stay consistent with the manifest `default` values.
export const DEFAULT_CONFIG = {
  // IPv4 addresses of the set-top boxes, separated by commas or spaces.
  hosts: '',
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    hosts: parseHosts(raw.hosts ?? DEFAULT_CONFIG.hosts).join(', '),
  };
}
