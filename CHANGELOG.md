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

## [1.1.0] - 2026-12-17

### Added

- First version of the Fingrid / Datahub Finland integration, created from the Gladys JavaScript template.
- Hourly electricity consumption read from the Fingrid Open Data API (API key, dataset 358 by default): a "Fingrid consumption" device with the last published hour and the last 24 hours, in kWh, dated by their own hour.
- Scene triggers `new_consumption_data` and `fetch_failed`, scene action `refresh_consumption`, dashboard widget `consumption_status`, and a "Test the Fingrid connection" button.
- Cloud transport and Finland (`FI`) declared in the manifest; every text in English, French, German and Spanish; new cover image.

### Removed

- The demonstration devices of the template (weather station, plug, light, switch, motion sensor, camera) and the Open-Meteo example, with their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-fingrid-datahub-finland/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-fingrid-datahub-finland/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-fingrid-datahub-finland/releases/tag/v1.1.0
