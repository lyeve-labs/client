# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.9.0] - 2026-12-21

### Added

- `FieldType` accepts `slug`, a field whose value is lowercase letters and digits joined by single hyphens.
- `SchemaField` carries the optional `options`, the values a text field may hold, `source`, the text field a slug is built from, `read_only`, which fixes a value once the entry exists, `fields`, what a json field holds, and `repeatable`, which makes that a list of objects.
- `Schema` carries the optional `indexes`, each a `SchemaIndex` over two or more fields that may be unique, and `format_version`, the version of the definition format.

### Changed

- **Breaking:** `createRetryFetch` no longer retries a POST or PATCH after a 5xx or a network error unless it carries an `Idempotency-Key` header, because a failed write may still have reached the server. A 429 is still retried for every method, since the server refused it before doing the work.
- `createRetryFetch` waits at least as long as a 429 or 503 asks in `Retry-After`, in seconds or as an HTTP date. A wait longer than `maxDelay`, or one that would carry the request past the 15 second default timeout, is not waited out, and the response is returned instead.

### Fixed

- `createRetryFetch` removes its abort listener from the caller's signal after each wait, so a long-lived signal no longer gathers one listener per retry.

## [0.8.0] - 2026-11-09

### Added

- `Content` carries the optional `resolved_locale`, the locale an entry was served in when the read named one, by the `locale` parameter or Accept-Language, and the localization plugin answered.
- `SchemaField` carries the optional `help_text`, which tells a person what to put in the field and guides an assistant that fills it, and the optional `no_ai`, which keeps the field away from every AI provider.

### Removed

- `Content` no longer has `schema_name`. The engine stops sending it on a content entry, because every content route names the content type in its path.

## [0.7.0] - 2026-11-06

### Added

- `FieldType` accepts `integer` and `decimal`, and `SchemaField` carries the optional `precision` and `scale` a decimal field uses. An integer value is a JSON number, so one past 2^53 loses precision when parsed. A decimal value is a string with exactly `scale` digits after the point, such as "19.90".

## [0.6.1] - 2026-10-22

### Changed

- The package is developed, tested and built on Node 26.12.1 with pnpm 11.25.0 only. It still supports Node 24 or later and any package manager for the people who install it, and its built output is unchanged.

### Security

- The development tools moved past every advisory pnpm audit reported, vitest and Vite among them. None of them ships in the package.

## [0.6.0] - 2026-10-20

### Fixed

- The query builder sends filters the content list endpoint reads. `whereEq` sent every value with an `eq:` prefix, so an equality filter never matched, and it now sends the bare value. `whereStatus` writes the `_status` filter the endpoint reads, where it used to send a `status` field the endpoint ignores.

### Removed

- `sort`, `whereGt`, `whereGte`, `whereLt`, `whereLte`, `whereIn` and `whereSearch` on the query builder, and the `status` and `sort` fields of `ContentQuery`. The content list endpoint compares each filter for exact equality and takes no sort, so these were ignored or refused. Code that called them no longer compiles. Filter with `whereEq` and `whereStatus`, and sort the returned items in the app.

## [0.5.0] - 2026-10-01

### Added

- `Entitlements` declares the rest of what `GET /api/admin/entitlements`
  returns: `withheld`, the features an operator took away from the caller's
  tenant, `caps`, every capacity ceiling by name with 0 meaning unlimited,
  `license_module`, whether the build links a license module, and
  `plan_label` and `grace_ends_at` from the license module. All are optional,
  because an engine older than these fields omits them. An engine that sends
  `withheld` or `caps` never sends null.

## [0.4.0] - 2026-09-27

### Added

- `SchemaField.localized` marks a field whose value is translated per locale.
  It generates no column: a translation is stored once per entry and locale, so
  marking a field changes nothing about the content table. Only free text
  carries it (`text`, `rich_text`, `url`), and the engine refuses the mark on
  any other type and on a unique field rather than ignoring it.

### Fixed

- The README examples compile against the exported API.
  `PaginationIterator` takes `{ fetchPage }` and yields records, not pages;
  `createRetryFetch` takes `maxRetries`, not `maxAttempts`; the query builder
  sorts with `sort()`, not `orderBy()`; `post`, `put` and `patch` take a
  required body; and `delete` resolves to `Promise<T>`. The examples call
  routes the engine serves, and the Node floor reads 24.
- `Entitlements` declares the license fields the engine returns:
  `license_source` (`token`, `key` or `stored_key`), `expires_at` and
  `license_error`, all optional.

## [0.3.7] - 2026-09-23

### Added

- `Schema` carries an optional `transports` field, and `SchemaTransports`,
  `TransportName` and `TransportMode` are exported alongside it. A schema says
  which transports serve it and in which direction; absent means read-write
  everywhere, so an existing definition keeps its meaning and nothing about
  the runtime changes.

  A consumer that edits a schema needs the declaration before it can offer the
  choice: without it the key type-errors, and spreading it through untyped is
  how a field gets dropped on a save.

## [0.3.6] - 2026-09-12

### Fixed

- The package manifest carries `repository`, `homepage` and `bugs`, so the npm
  page links back to the source and the issue tracker. It published with none
  of the three, which left a reader on npm with no way back to the code.

### Changed

- The declared Node floor is 24. Continuous integration has run on Node 24 for
  some time and the manifest still said 20, which described a runtime nothing
  was tested against. Node 22 consumers are no longer within the declared
  range.
- `prepublishOnly` runs the build, so a publish cannot skip the package lint,
  the dist check or the version check. All three ran only from the build
  script before, and a bare publish uploaded whatever `dist` happened to hold.
  The version check refuses when `package.json` and the CHANGELOG head name
  different versions.

## [0.3.5] - 2026-09-09

### Changed

- Documentation and shipped strings no longer carry em dashes, unicode
  ellipses or unicode bullets. Where a string is an error or a log line the
  wording changed and nothing else: status codes, machine-readable error codes
  and behavior are untouched, so a client matching on a code is unaffected.
- An elision inside a code span now uses three ASCII periods, so a reader who
  copies one gets something their tool accepts.

## [0.3.4] - 2026-09-02

### Changed

- CONTRIBUTING documents the branch model. It covered commits and releases but never said which branch a change starts from: work branches off `dev` and the PR goes back into `dev`, while `main` takes merges and carries the release tags.

## [0.3.3] - 2026-08-27

### Fixed

- Publishes what 0.3.2 described. That release was tagged with `package.json` left on 0.3.1, so the version never reached the registry and every consumer kept resolving 0.3.1, which still declared `expires_at` and `days_remaining` on `Entitlements`. The tag cannot move, so the same content ships as 0.3.3.

## [0.3.2] - 2026-08-20

### Changed

- `Entitlements` no longer carries `expires_at` or `days_remaining`. The engine never exposes the license expiry over HTTP, so the SDK type stops declaring it.

## [0.3.1] - 2026-08-12

Published with no user-facing changes; repository tooling only.

## [0.3.0] - 2026-08-11

### Added

- **types:** `tenant_quota` on `Entitlements`, the maximum tenants a plan allows, where 0 means unlimited.

### Changed

- Move to node 24 and pnpm 10.33.4.

Carries the 0.2.3 changes as well. 0.2.3 was tagged but never published, so this
is the first release to reach the registry since 0.2.2.

## [0.2.3] - 2026-08-06

### Changed

- The abort test pins its backoff draw instead of sampling, which made it fail about one run in ten.

## [0.2.2] - 2026-08-04

### Fixed

- Split the `types` export condition so TypeScript resolves `.d.ts` under `import` and `.d.cts` under `require`.

## [0.2.1] - 2026-07-28

Published with no user-facing changes; repository tooling only.

## [0.2.0] - 2026-07-27

### Added

- Entitlements type now includes `expires_at` (ISO 8601 string or null) and `days_remaining` (integer) fields for license expiry display in the admin UI.

### Removed

- Entitlements `limits` field removed - numeric feature caps are enforced server-side per the offline license model.

## [0.1.1] - 2026-07-24

### Fixed

- Headers spread now correctly handles `Headers` instances and array-format header tuples, which previously produced empty objects because Headers entries are not own enumerable properties.
- Content type now includes optional `slug`, `status`, and `tenant_id` fields returned by the API.

## [0.1.0] - 2026-07-23

### Added

- Initial release.
- Framework-agnostic `HttpClient` factory and typed `ApiError` for unified error handling across all protocol-specific packages.
- Domain type definitions covering schemas, content, users, API keys, webhooks, OAuth providers, permissions, and entitlements.
- `PaginationIterator` for cursor-based and offset-based pagination over any list endpoint.
- `QueryBuilder` for constructing content queries with filters, sorting, and status selection.
- `createRetryFetch` with exponential backoff and configurable retry behavior for transient failures.
- `RequestDeduplicator` to coalesce concurrent requests for the same resource across call sites.
