# Contributing

Thanks for helping improve the NokorTech Teacher Class backend.

## Ground rules

- Be respectful and keep discussions focused on the project.
- Do not commit secrets, tokens, passwords, `.env`, or `.env.local`.
- Do not run `db.sql` against a database that contains data you need; it drops and recreates every table.
- Keep changes focused. Open separate pull requests for unrelated work.

## Development workflow

```bash
git switch -c feature/short-description
npm install
npm run start
```

Use branch prefixes such as `feature/`, `fix/`, `docs/`, `refactor/`, and `chore/`.

## Code conventions

- The project uses ES modules. Use `import` / `export`, not CommonJS `require`.
- `routes/` declares endpoints and middleware.
- `controllers/` validates input and orchestrates responses.
- `models/` owns SQL queries.
- `utils/` holds reusable helpers.
- Use fully uppercase SQL table names, for example `USERS`, `CLASS`, `TEACHINGS`.
- Do not add secrets or environment-specific values to source files.
- Follow the surrounding style in the file you edit.

## Database changes

- Update `db.sql` when schema changes are needed.
- Keep table names uppercase.
- Keep seed inserts in FK-safe order.
- Add or update seed rows when adding a master/reference table.
- Validate the full file against a scratch database before opening a pull request.
- Never change only the live database without updating `db.sql`.

## Before opening a pull request

- [ ] `npm install` succeeds from a clean checkout.
- [ ] Every changed `.js` file passes `node --check <file>`.
- [ ] Affected endpoints were smoke-tested locally.
- [ ] `db.sql` was validated on a scratch database if schema or seed data changed.
- [ ] Documentation was updated when behavior changed.
- [ ] No secrets, `.env`, `.env.local`, build output, or temporary files are included.

```bash
node --check server.js
node --check controllers/auth.controller.js
```

## Commit messages

Use short imperative messages with a scope prefix:

```text
feat: add attendance summary export
fix: normalize refresh token rotation
docs: add open-source setup guide
chore: update seed data
```

## Reporting bugs

Include the endpoint, request body, expected result, actual result, Node/MySQL versions, and relevant logs with secrets removed. For API bugs, include the HTTP status and response body where safe.
