# NokorTech Teacher Class Node.js

Express + MySQL backend for the NokorTech Teacher Class / LMS application. It provides authentication, user and role management, classes, courses, subjects, enrollment, attendance, scores, notifications, Telegram links, uploads, and PDF/Excel helpers.

This repository is open-source for CV/portfolio purposes, demonstrating backend and relational-database skills for IT-related roles, especially programming positions.

## Live demo

- URL: https://nokortechclass.app.riththydragon.site/
- Username: `rithy`
- Password: `riththydemo`

## Tech stack

- Node.js with ES modules (`"type": "module"`)
- Express 4
- MySQL via `mysql2/promise`
- JWT auth with `jsonwebtoken`
- Password hashing with `bcryptjs`
- Helmet, CORS, cookie parsing, Morgan
- Nodemailer, PDFMake, XLSX, Sharp, Multer

## Documentation

- [Setup guide](docs/SETUP.md)
- [Environment variables](docs/ENVIRONMENT.md)
- [API guide](docs/API.md)
- [Database guide](docs/DATABASE.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Contributing](CONTRIBUTING.md)

## Quick start

Prerequisites: Node.js 20+ and MySQL 8+.

```bash
npm install
```

Create a `.env` file from the template in [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md). Never commit `.env` or `.env.local`.

Load the schema and seed data:

```bash
mysql -u <user> -p < db.sql
```

`db.sql` creates `NOKORTECH_LMS_DB`, drops/recreates its tables, and inserts 10 rows into each master/reference table. Back up existing data before running it. See [DATABASE.md](docs/DATABASE.md).

Start the API:

```bash
npm run start
```

Default URL: `http://localhost:10000`. The port is controlled by `PORT`.

## Public auth endpoints

```http
POST /api/rtsauth/oauth
POST /api/rtsauth/register
```

Login example:

```bash
curl -X POST http://localhost:10000/api/rtsauth/oauth \
  -H "Content-Type: application/json" \
  -d '{"Username":"admin","Password":"Seed@2026","RememberMe":false}'
```

Refresh example:

```bash
curl -X POST http://localhost:10000/api/rtsauth/oauth \
  -H "Content-Type: application/json" \
  -d '{"RefreshToken":"<refresh_token>"}'
```

Most other endpoints require `Authorization: Bearer <access_token>`. Details are in [API.md](docs/API.md).

## Project structure

```text
config/       Database, JWT, and DB helper configuration
controllers/  Request handlers and business orchestration
middlewares/  Auth, permissions, uploads, compression, logging
models/       MySQL query layer
routes/       Express routers and endpoint wiring
services/     Supporting services
utils/        JWT, email, response, date, PDF, and Excel helpers
public/       Static frontend files
uploads/      Static uploaded files served at /uploads
assets/       Static app data
auth/         Legacy/alternate auth controller (not mounted)
db.sql        Full MySQL schema and seed data
server.js     Application entry point
```

## Seed users

Development seed accounts only; change credentials before production use. Passwords are stored bcrypt-hashed in the database.

| Username | Password |
| --- | --- |
| admin | Seed@2026 |
| sokha | Seed@2026 |
| dara | Seed@2026 |
| rithy | riththydemo |
| chanda | Seed@2026 |
| sopheak | Seed@2026 |
| monica | Seed@2026 |
| vannak | Seed@2026 |
| bunheng | Seed@2026 |
| leakena | Seed@2026 |

## Quality checks

There are currently no `lint`, `test`, or `typecheck` scripts in `package.json`. For changed JavaScript files, run:

```bash
node --check path/to/file.js
```

Then smoke-test the affected API routes locally. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

`package.json` declares ISC. Add a `LICENSE` file before publishing the repository as an open-source project.



npx wrangler dev
npx wrangler deploy