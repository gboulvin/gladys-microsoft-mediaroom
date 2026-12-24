# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-08

### Added

- First version of the Microsoft Mediaroom integration: one device per set-top box (IPv4 addresses in the configuration) with power, channel, remote-control buttons and a read-only playback status fed by the multicast NOTIFY messages, all over the local network.
- Configuration button to search for set-top boxes announcing themselves.
- Scene trigger `playback_changed`, scene actions `send_key`, `set_channel` and `set_power`, and the `stb_status` dashboard widget.
- Manifest texts and documentation in English, French, German and Spanish; new cover image.

### Changed

- Checked that `@gladysassistant/integration-sdk` is at its latest version (0.16.1).

### Removed

- The template demo devices, weather driver and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-microsoft-mediaroom/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-microsoft-mediaroom/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-microsoft-mediaroom/releases/tag/v1.1.0
