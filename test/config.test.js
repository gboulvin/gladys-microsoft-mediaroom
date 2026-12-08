import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps the valid addresses only, without duplicates', () => {
  const config = normalizeConfig({
    hosts: '192.168.1.50, nope 192.168.1.51;192.168.1.50 300.1.1.1',
  });
  assert.equal(config.hosts, '192.168.1.50, 192.168.1.51');
});
