# Krishna Furnitures database kit

This kit was generated from the uploaded **Krishna Furnitures Database Schema** document. It includes Sequelize v6 model files and a migration for the 59 schema tables, with MySQL/InnoDB, `utf8mb4`, columns, primary keys, unique constraints, indexes, foreign keys, and the documented checks where applicable.

## 1. Requirements
- Node.js 18+
- MySQL 8.0+
- A MySQL account allowed to create/alter tables in the target database

## 2. Install and configure
```bash
npm install
```
Create the database once in MySQL:
```sql
CREATE DATABASE krishna_furnitures CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```
Copy `.env.example` to `.env` and set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`.

## 3. Run migration
```bash
npm run db:migrate
```
Undo the most recent migration:
```bash
npm run db:migrate:undo
```

## 4. Use the models
```js
const db = require('./models');

async function example() {
  await db.sequelize.authenticate();
  const activeSofas = await db.SofaModel.findAll({
    where: { status: 'ACTIVE' }
  });
  return activeSofas;
}
```
Model exports use singular PascalCase names, for example `db.User`, `db.SofaModel`, `db.Order`, `db.OrderItem`, and `db.ReviewImage`.

## Important implementation notes
- The migration creates all tables before adding foreign keys, which accommodates circular references in the supplied schema.
- This migration creates the schema only; it does not insert demo/business records or automatically seed the suggested default roles and permission matrix.
- Column definitions and relationships follow the source document. Application-level requirements described in prose (such as exactly one product target, required reason fields, or permission enforcement) may also need API validation; the migration only implements explicit database constraints where practical.
- Review the migration against a disposable MySQL database before applying it to production. Always back up any existing database first.

## Permission catalogue

Stable permission keys are maintained in `config/permissionCatalogue.js` and inserted idempotently into the existing `permissions` table with:

```bash
npm run permissions:seed
```

This command does not delete permissions or role assignments. Add new keys to the catalogue when implementing a protected screen or API. The current list includes admin page view/action keys and `dashboard.reports.export` as an example. `services/permissionService.js` resolves unique role-derived keys through `user_roles` and `role_permissions`; `middleware/authorizePermission.js` enforces one key and expects a trusted `req.user.id` set by authentication middleware. `GET /api/auth/me` returns the current user's roles and effective role permissions when such middleware is mounted.

## Authentication, sessions, and authorization

The API uses the existing `users`, `user_roles`, `roles`, `role_permissions`, `permissions`, and `user_sessions` tables. No schema migration is required. Passwords are stored as salted Node.js `scrypt` hashes. Session IDs are random opaque values; only SHA-256 digests are stored in `user_sessions`. The browser receives the session in an `HttpOnly`, `SameSite=Strict` cookie, and requests that change state require an allowed `Origin` and the `X-CSRF-Protection: 1` header.

Set `FRONTEND_ORIGIN` to the exact frontend origin (or `CORS_ORIGINS` to a comma-separated allowlist). Do not use `*` with credentials. Production cookies are `Secure`; set `NODE_ENV=production` only behind HTTPS. `AUTH_TEST_MODE` defaults to false. Test Mode is forcibly disabled in production even if the variable is set to true.

### Local Test Mode setup

1. Start the API with `AUTH_TEST_MODE=true` in its backend environment.
2. Register a dedicated test account through the customer registration page.
3. Set `AUTH_TEST_USER_EMAIL` to that account's email and restart the API.

The account must have only the default `Customer` role. Test sessions derive permissions from the database but strip all `pages.*` and `dashboard.*` permissions. The customer header displays the API's setting; its control explains how to change the backend environment and cannot enable Test Mode itself. Set `AUTH_TEST_MODE=false` and restart to disable it.

### Initial administrator setup

Public registration cannot select roles. After creating an account and seeding the permission catalogue, the local database operator can run this one-time bootstrap command:

```bash
npm run permissions:seed
npm run admin:bootstrap -- registered-admin@example.com
```

The script assigns the existing account the system Administrator role and its catalogue permissions. It refuses to run after any user has already been assigned that role. Additional role assignments should then be made through the protected Admin pages. The script is not mounted as an API endpoint and is never run automatically.

### API endpoints

- `GET /api/auth/config` reports backend Test Mode availability.
- `POST /api/auth/register` validates and creates a Customer account, hashes its password, and starts a session.
- `POST /api/auth/login` validates credentials, or accepts `{ "testMode": true }` only when backend Test Mode is enabled.
- `GET /api/auth/me` returns the authenticated user's safe profile, roles, and effective role permissions.
- `POST /api/auth/logout` revokes the current database session.
- `/api/users/*` and `/api/roles/*` require a valid session and the matching permission for each operation.

The frontend route guard is only a navigation aid. The API checks the session and role-derived permissions independently and returns 401 for missing/invalid sessions and 403 for insufficient permission. Admin user creation and password changes also hash passwords; changing a password, deactivating, or deleting a user revokes their sessions. Legacy plaintext passwords created by earlier versions are upgraded to scrypt after a successful login.

### Local validation

Run these only against the configured local development database. Each script creates uniquely named temporary accounts, sessions, roles, and permissions and removes those rows afterward.

```bash
npm run security:test
npm run roles:test
```

`user_permissions` direct overrides remain intentionally excluded; effective permissions currently come only from active assigned roles.
