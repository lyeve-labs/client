# @lyeve-labs/client

Framework-agnostic HTTP client for the LyEve Core API. The foundation all other
SDK packages build on.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6.svg)](https://www.typescriptlang.org)

```bash
pnpm add @lyeve-labs/client
```

```ts
import { createClient } from "@lyeve-labs/client";

const api: typeof fetch = (path, init) =>
  fetch(new URL(String(path), "http://localhost:3002"), init);

const client = createClient(api, { Authorization: "Bearer <your-token>" });
const health = await client.get<{ status: string }>("/api/v1/health");
// { status: "ok" }
```

Zero dependencies. The client calls the `fetch` you pass in, and the
protocol packages, such as `@lyeve-labs/client-rest`, take this client as
their last argument.

---

## What's in the box

- **Typed HTTP client:** `get`, `post`, `put`, `patch`, `delete`. All generic, all typed end-to-end.
- **ApiError:** thrown on every response that is not OK, with its `status`, `message` and decoded `body`.
- **Automatic JSON:** `Content-Type: application/json` added by default. 15s timeout via `AbortSignal`. A `signal` the caller passes replaces it, so a caller who still wants a deadline passes `AbortSignal.any([signal, AbortSignal.timeout(ms)])`.
- **PaginationIterator:** async iterator over cursor-paginated endpoints. It fetches page after page and yields one record at a time.
- **QueryBuilder:** fluent `query(schema).whereEq().limit()` builder for content queries. Filters match exactly, and the engine returns the newest entries first.
- **createRetryFetch:** automatic retry with configurable exponential backoff. It waits at least as long as a 429 or 503 asks in `Retry-After`. It returns the response when that wait is longer than `maxDelay` or would outlast the 15s timeout. It retries a 429 for every method. After a 5xx or a network error it retries a POST or PATCH only when it carries an `Idempotency-Key` header.
- **RequestDeduplicator:** coalesce in-flight duplicate requests into a single network call.
- **Shared types:** `Schema`, `Content`, `User`, `APIKey`, `Webhook`, and 20+ more.

## Requirements

- **Node 24** or newer

## Install

```bash
pnpm add @lyeve-labs/client
# or npm install @lyeve-labs/client
# or yarn add @lyeve-labs/client
```

## Use

1. Create a client. The client sends each path as given, so in Node the
   `fetch` you pass adds the engine's address. The Content API answers on
   port 3002 by default. In a browser, a path resolves against the page's
   own address and plain `fetch` is enough.

   ```ts
   import { createClient } from "@lyeve-labs/client";

   const api: typeof fetch = (path, init) =>
     fetch(new URL(String(path), "http://localhost:3002"), init);

   const client = createClient(api, { Authorization: "Bearer <your-token>" });
   ```

   The token is the `token` that `POST /api/admin/auth/login` returns. To
   use an API key instead, pass `{ "X-API-Key": "<your-api-key>" }` as the
   headers. The key needs the scopes of the routes you call.

2. Read and write. A body goes on `post`, `put` and `patch`. A content
   entry's fields go under `data`. The engine ignores fields at the top
   level and creates an empty entry.

   ```ts
   import type { Content } from "@lyeve-labs/client";

   const created = await client.post<Content>("/api/v1/content/articles", {
     data: { title: "Hello" },
   });
   // { id: "b2123d47-...", data: { id: "b2123d47-...", title: "Hello" },
   //   created_at: "...", updated_at: "..." }
   ```

3. Catch a refusal. Every response that is not OK throws an `ApiError`
   with the status, the engine's message and the decoded body.

   ```ts
   import { ApiError } from "@lyeve-labs/client";

   try {
     await client.get("/api/v1/content/no_such_type");
   } catch (err) {
     if (err instanceof ApiError)
       console.log(err.status, err.message, err.body);
     // 404 failed to list content { code: "not_found", error: "failed to list content", request_id: "..." }
   }
   ```

4. Page through every entry. `fetchPage` returns `{ items, next_cursor }`,
   and the iterator yields one entry at a time until a page comes back
   with no cursor.

   ```ts
   import { PaginationIterator } from "@lyeve-labs/client";

   const articles = new PaginationIterator<Content>({
     fetchPage: async (cursor) => {
       const qs = new URLSearchParams({ limit: "50" });
       if (cursor) qs.set("cursor", cursor);
       const page = await client.get<{
         data?: Content[];
         next_cursor?: string;
       }>(`/api/v1/content/articles/cursor?${qs}`);
       return { items: page.data ?? [], next_cursor: page.next_cursor };
     },
   });
   for await (const article of articles) {
     console.log(article.id);
   }
   ```

5. Build a list query. `build()` returns `{ limit, offset, cursor, filters }`,
   and you turn it into the query string of `GET /api/v1/content/<type>`.
   `whereStatus` filters on the draft status, so use it only on a content
   type with drafts turned on.

   ```ts
   import { query } from "@lyeve-labs/client";

   const q = query("articles").whereEq("title", "Hello").limit(20).build();
   // q.limit is 20 and q.filters is { title: "Hello" }
   const qs = new URLSearchParams({ limit: String(q.limit) });
   for (const [field, value] of Object.entries(q.filters ?? {})) {
     qs.set(`filters[${field}]`, value);
   }
   const found = await client.get<Content[]>(`/api/v1/content/articles?${qs}`);
   ```

6. Retry transient failures. By default `createRetryFetch` retries a 429,
   500, 502, 503 and 504 and a network error up to 3 times, from a 1000 ms
   base delay up to 30000 ms. After a 5xx it retries a POST only when the
   request carries an `Idempotency-Key`, so it cannot create twice.

   ```ts
   import { createRetryFetch } from "@lyeve-labs/client";

   const retryClient = createClient(
     createRetryFetch(api, { maxRetries: 3, baseDelay: 200 }),
     { Authorization: "Bearer <your-token>" },
   );
   await retryClient.post(
     "/api/v1/content/articles",
     { data: { title: "Hello" } },
     { headers: { "Idempotency-Key": crypto.randomUUID() } },
   );
   ```

7. Share one request between callers. Two calls with the same key while
   the first is in flight make one network request and get the same result.

   ```ts
   import { RequestDeduplicator } from "@lyeve-labs/client";

   const dedup = new RequestDeduplicator();
   const [a, b] = await Promise.all([
     dedup.dedup("schemas", () => client.get("/api/v1/schemas")),
     dedup.dedup("schemas", () => client.get("/api/v1/schemas")),
   ]);
   // a === b
   ```

## API

### createClient(fetchFn, defaultHeaders?)

Returns `{ get, post, put, patch, delete }`. Each method is a typed generic:

```ts
client.get<T>(url: string, init?: RequestInit): Promise<T>
client.post<T>(url: string, body: unknown, init?: RequestInit): Promise<T>
client.put<T>(url: string, body: unknown, init?: RequestInit): Promise<T>
client.patch<T>(url: string, body: unknown, init?: RequestInit): Promise<T>
client.delete<T>(url: string, init?: RequestInit): Promise<T> // a 204 resolves to undefined
```

### ApiError

`new ApiError(status, message, body?)`. Thrown on every response that is not OK.
`status` is the HTTP status, `message` is the body's `error` key or the raw
text, and `body` is the decoded JSON body, or `undefined` when the body is not
JSON.

### Types

HttpClient, Schema, SchemaField, SchemaTransports, TransportName,
TransportMode, FieldType, Content, User, APIKey, CreateAPIKeyResponse, Webhook, WebhookDelivery, WebhookTestResult, RetryDeliveryResult, RetryConfig,
RetryConfigInput, DeadLetter, DLQStatus, PaginatedResponse\<T\>, ListResponse\<T\>,
WebhookHealthStats, GlobalHealthStats, IncomingWebhook, OAuthProvider,
Permission, Entitlements. The utilities below also export their types:
PaginationConfig, PageFetcher, CursorPage, ContentQuery, ContentStatus and
RetryFetchConfig.

### Utilities

| Export                            | Description                                   |
| --------------------------------- | --------------------------------------------- |
| `PaginationIterator<T>`           | Async iterator for cursor-paginated endpoints |
| `QueryBuilder` / `query(schema)`  | Fluent query builder for content queries      |
| `createRetryFetch(fetch, config)` | Auto-retry with exponential backoff           |
| `RequestDeduplicator`             | Deduplicate in-flight requests by key         |

## Local development

```bash
pnpm install            # install dependencies
pnpm test               # run unit tests
pnpm check              # type-check
pnpm format:check       # prettier, as CI runs it
pnpm build              # tsup and publint, into dist/
```

## Project layout

```
src/
  client.ts          # createClient
  index.ts           # public API
  types.ts           # shared TypeScript types
  pagination.ts      # PaginationIterator
  query-builder.ts   # query() / QueryBuilder
  retry.ts           # createRetryFetch
  dedupe.ts          # RequestDeduplicator
tests/               # vitest test suite
```

## Versioning

`@lyeve-labs/client` follows [SemVer](https://semver.org). While under `1.0`,
a breaking change bumps the **minor** version.
Every release is logged in [`CHANGELOG.md`](CHANGELOG.md).

## Contributing

Bug reports and feature requests are welcome. See
[`CONTRIBUTING.md`](CONTRIBUTING.md) for the development setup, the branches
and the conventions.

## License

MIT. See [`LICENSE`](LICENSE).
