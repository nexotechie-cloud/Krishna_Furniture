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
