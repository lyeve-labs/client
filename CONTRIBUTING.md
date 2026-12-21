# Contributing to `@lyeve-labs/client`

## Quick start

```bash
git clone https://github.com/lyeve-labs/client.git
cd client
pnpm install
pnpm test         # verify everything works
```

You'll need:

- **Node 26.15.1**, the version `mise.toml` pins and CI runs
- **pnpm 11.25.0** (the `packageManager` field pins it)

pnpm is the only package manager for working on this repository. The published
package still supports Node 24 or newer, installed with any package manager.

## Repository layout

```
src/
  index.ts           # the public API, the only entry point
  client.ts          # createClient and ApiError
  types.ts           # shared types
  pagination.ts      # PaginationIterator
  query-builder.ts   # query() and QueryBuilder
  retry.ts           # createRetryFetch
  dedupe.ts          # RequestDeduplicator
scripts/             # the version and dist checks pnpm build runs
tests/               # vitest test suite
```

## Coding conventions

- TypeScript everywhere. No plain `.js` files.
- One export entry point via `src/index.ts`. Don't deep-import internals.
- Tests live in `tests/`, named `*.test.ts`.
- Run `pnpm format` before committing. CI checks formatting.

## Verifying changes

Before pushing:

```bash
pnpm check          # type-check
pnpm test           # vitest
pnpm format:check   # prettier
pnpm build          # ensure tsup + publint pass
```

CI runs the same set on every PR.

## Branches

Two permanent branches. Both take merge commits only, never a squash or a
rebase merge:

- **`dev`** is integration and always deployable to staging. Every change starts
  here: branch off `dev`, open a PR back into `dev`.
- **`main`** is production and carries the release tags.

Branch names are `<type>/<slug>`, where type is one of `feat` `fix` `hotfix`
`chore` `docs` `refactor` `perf` `test` `ci`. Rebase onto `dev` rather than
merging `dev` into your branch. Only a hotfix branches off `main`, and it must
be merged back into `dev` afterward.

One logical change per branch.

## Commits

We use Conventional Commits:

- `feat: add X method`
- `fix: handle null response in Y`
- `chore: bump dependencies`
- `docs: update README example`

One logical change per commit. Tidy a noisy branch before review, because the
merge keeps every commit.

## Releases

A release reaches `main` from `dev` through a pull request. Its merge commit
moves the changelog section out of `[Unreleased]`, bumps the version in
`package.json` and carries an annotated `v<version>` tag. A maintainer then
publishes that tag to npm. CI does not publish.

## Questions

Open an issue with the bug report or feature request form on the Issues page.
Send a security issue to security@lyeve.com, as [`SECURITY.md`](SECURITY.md)
describes, never to a public issue.
