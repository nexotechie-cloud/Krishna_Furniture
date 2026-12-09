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
The production `npm start` command runs pending Sequelize migrations before starting the API. Configure Render's root directory as `backend` (or use `cd backend` in its build/start commands) and provide the TiDB connection variables. The migration is also safe to run manually; confirm it completed before directing traffic to a deployment that uses the updated session model.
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

The API uses the existing `users`, `user_roles`, `roles`, `role_permissions`, `permissions`, `otp_codes`, and `user_sessions` tables. Customer registration and login use mobile OTP; the existing email/password `/api/auth/login` endpoint remains available for administrator accounts, while customer-only accounts cannot use password login. The legacy `/api/auth/register` password endpoint returns `410 Gone`; use the OTP registration endpoints. Customer accounts store their E.164 mobile number in `users.phone`; a generated internal email value remains for the existing non-null schema column. Email/password columns remain intact. Session IDs are random opaque values; only SHA-256 digests are stored in `user_sessions`. The browser receives the session in an `HttpOnly`, `SameSite=Strict` cookie, and state-changing requests require an allowed `Origin` and the `X-CSRF-Protection: 1` header.

### Customer OTP setup and API

Run `npm run db:migrate` to add the unique `users.phone` index. Before production, inspect current user phone values for duplicates; the migration intentionally fails rather than silently changing existing data. Existing phone values should be normalized to E.164 before enforcing uniqueness.

Configure `OTP_HASH_SECRET` with a long random secret. `OTP_PROVIDER=MSG91` uses `MSG91_AUTH_KEY` and `MSG91_TEMPLATE_ID`; the provider's OTP template must match the selected OTP length and expiry. WhatsApp can be selected with `OTP_DELIVERY_CHANNEL=WHATSAPP` and `OTP_PROVIDER=WHATSAPP`, using an approved Meta template in `WHATSAPP_OTP_TEMPLATE`. For WhatsApp-first delivery with SMS fallback, set both `OTP_DELIVERY_CHANNEL=WHATSAPP_FIRST` and `OTP_PROVIDER=WHATSAPP_FIRST`, and configure both sets of credentials. Provider requests are implemented, but successful delivery depends on valid provider credentials, template approval, and an accepted destination. Do not consider delivery configured until an actual test message arrives.

For local-only testing set `NODE_ENV=development` and `ENABLE_DUMMY_OTP=true`. The API returns the fixed local code `123456` only in development. Dummy OTP mode is disabled in every other environment; without it, OTPs use the configured provider and a missing provider configuration returns a delivery error. Set `ENABLE_DUMMY_OTP=false` when using a delivery provider.

Available customer endpoints (all POST requests require the existing CSRF header):

- `POST /api/auth/register/request-otp` — `{ fullName, countryCode, phone }`
- `POST /api/auth/register/verify-otp` — `{ fullName, countryCode, phone, otp }`; creates the account and session after verification.
- `POST /api/auth/login/request-otp` — `{ countryCode, phone }`
- `POST /api/auth/login/verify-otp` — `{ countryCode, phone, otp }`; creates a customer session.
- `POST /api/auth/resend-otp` — `{ purpose: "register" | "login", countryCode, phone }`

OTP defaults are 6 digits, 300-second expiry, 60-second resend cooldown, 5 verification attempts, and 5 requests per destination per 15-minute window. Override these with the `OTP_*` environment variables. Requests for unknown/existing accounts use generic responses. OTP values are HMAC-SHA256 hashed in the existing `otp_codes` table, previous codes are invalidated, and successfully used codes cannot be replayed. OTP delivery is not available until a provider is configured, except in the explicit local development mode.

Set `FRONTEND_ORIGIN` to the exact frontend origin (or `CORS_ORIGINS` to a comma-separated allowlist). Do not use `*` with credentials. Production cookies are `Secure`; set `NODE_ENV=production` only behind HTTPS. `AUTH_TEST_MODE` defaults to false. Test Mode is forcibly disabled in production even if the variable is set to true.

### Local Test Mode setup

1. Start the API with `AUTH_TEST_MODE=true` in its backend environment.
2. Register a dedicated test account through the customer registration page.
3. Set `AUTH_TEST_USER_EMAIL` to that account's email and restart the API.

The account must have only the default `Customer` role. Test sessions derive permissions from the database but strip all `pages.*` and `dashboard.*` permissions. The customer header displays the API's setting; its control explains how to change the backend environment and cannot enable Test Mode itself. Set `AUTH_TEST_MODE=false` and restart to disable it.

### Protected admin testing session

For an isolated, access-controlled test environment, set `ADMIN_TEST_MODE=true` and `ADMIN_TEST_USER_EMAIL` to a dedicated, active backend user that already has an active admin role and the required permissions through the existing role mappings. This setting works regardless of `NODE_ENV`. Set the frontend `VITE_BYPASS_ADMIN_LOGIN=true` as well. When the browser enters an admin route, the frontend calls `POST /api/auth/admin-test-session`; the request accepts no identity or role fields. The API issues a random, database-backed opaque session token for that configured user, valid for one hour, and returns the user's current database-derived roles and permissions. The frontend keeps the token in memory and sends it as a Bearer token only while on an `/admin` route. The API continues to validate the session, user status, role, and permission for each protected operation. No schema or role mappings are changed.

`ADMIN_TEST_MODE` defaults to false and is controlled independently of `NODE_ENV`. Keep it false on the public production deployment. Enable it only on an access-restricted test deployment, such as UAT, for the test team. To disable it, set `ADMIN_TEST_MODE=false` and restart the API; outstanding admin test tokens are rejected immediately. The existing `AUTH_TEST_MODE` remains a separate customer test flow.

### Initial administrator setup

Public registration cannot select roles. After creating an account and seeding the permission catalogue, the local database operator can run this one-time bootstrap command:

```bash
npm run permissions:seed
npm run admin:bootstrap -- registered-admin@example.com
```

The script assigns the existing account the system Administrator role and its catalogue permissions. It refuses to run after any user has already been assigned that role. Additional role assignments should then be made through the protected Admin pages. The script is not mounted as an API endpoint and is never run automatically.

### API endpoints

- `GET /api/auth/config` reports backend Test Mode availability.
- `POST /api/auth/admin-test-session` issues a short-lived test admin session only when backend `ADMIN_TEST_MODE=true` and the configured test user is an active admin.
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
