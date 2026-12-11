'use strict';

async function tableExists(queryInterface, tableName) {
  const tables = await queryInterface.showAllTables();
  return tables.some(table => String(typeof table === 'string' ? table : table.tableName || table.name).toLowerCase() === tableName.toLowerCase());
}

async function requireTable(queryInterface, tableName) {
  if (!await tableExists(queryInterface, tableName)) {
    throw new Error(`Cannot apply migration: required table "${tableName}" does not exist.`);
  }
}

async function columnExists(queryInterface, tableName, columnName) {
  await requireTable(queryInterface, tableName);
  const columns = await queryInterface.describeTable(tableName);
  return Object.prototype.hasOwnProperty.call(columns, columnName);
}

async function addColumnIfMissing(queryInterface, tableName, columnName, definition) {
  if (!await columnExists(queryInterface, tableName, columnName)) {
    await queryInterface.addColumn(tableName, columnName, definition);
    return true;
  }
  return false;
}

async function changeColumnIfDefinitionDiffers(queryInterface, tableName, columnName, definition, predicate) {
  await requireTable(queryInterface, tableName);
  const columns = await queryInterface.describeTable(tableName);
  const current = columns[columnName];
  if (!current) throw new Error(`Cannot apply migration: required column "${tableName}.${columnName}" does not exist.`);
  if (predicate(current)) {
    await queryInterface.changeColumn(tableName, columnName, definition);
    return true;
  }
  return false;
}

async function createTableIfMissing(queryInterface, tableName, definition, options) {
  if (!await tableExists(queryInterface, tableName)) {
    await queryInterface.createTable(tableName, definition, options);
    return true;
  }
  return false;
}

async function addIndexIfMissing(queryInterface, tableName, fields, options) {
  await requireTable(queryInterface, tableName);
  const indexes = await queryInterface.showIndex(tableName);
  const sameIndex = indexes.some(index => {
    const existingFields = (index.fields || []).map(field => field.attribute || field.name);
    const requestedFields = fields.map(field => typeof field === 'string' ? field : field.name);
    return (index.name === options.name)
      || (Boolean(index.unique) === Boolean(options.unique)
        && existingFields.length === requestedFields.length
        && existingFields.every((field, position) => field === requestedFields[position]));
  });
  if (!sameIndex) {
    await queryInterface.addIndex(tableName, fields, options);
    return true;
  }
  return false;
}

async function constraintExists(queryInterface, tableName, constraintName) {
  const [rows] = await queryInterface.sequelize.query(
    `SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?`,
    { replacements: [tableName, constraintName] }
  );
  return rows.length > 0;
}

async function addConstraintIfMissing(queryInterface, tableName, options) {
  await requireTable(queryInterface, tableName);
  const namedExists = await constraintExists(queryInterface, tableName, options.name);
  let equivalentUniqueExists = false;
  if (options.type === 'unique') {
    const indexes = await queryInterface.showIndex(tableName);
    const fields = options.fields || [];
    equivalentUniqueExists = indexes.some(index => {
      const existingFields = (index.fields || []).map(field => field.attribute || field.name);
      return index.unique && existingFields.length === fields.length
        && existingFields.every((field, position) => field === fields[position]);
    });
  }
  if (!namedExists && !equivalentUniqueExists) {
    await queryInterface.addConstraint(tableName, options);
    return true;
  }
  return false;
}

async function addForeignKeyIfMissing(queryInterface, tableName, constraintName, sql) {
  await requireTable(queryInterface, tableName);
  const namedExists = await constraintExists(queryInterface, tableName, constraintName);
  const match = /FOREIGN KEY\s*\(`([^`]+)`\)\s*REFERENCES\s*`([^`]+)`\s*\(`([^`]+)`\)/i.exec(sql);
  let equivalentExists = false;
  if (match) {
    const [, columnName, referencedTable, referencedColumn] = match;
    const [rows] = await queryInterface.sequelize.query(
      `SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
       WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
       AND REFERENCED_TABLE_NAME = ? AND REFERENCED_COLUMN_NAME = ?`,
      { replacements: [tableName, columnName, referencedTable, referencedColumn] }
    );
    equivalentExists = rows.length > 0;
  }
  if (!namedExists && !equivalentExists) {
    await queryInterface.sequelize.query(sql);
    return true;
  }
  return false;
}

module.exports = {
  tableExists, requireTable, columnExists, addColumnIfMissing,
  changeColumnIfDefinitionDiffers,
  createTableIfMissing, addIndexIfMissing, constraintExists,
  addConstraintIfMissing, addForeignKeyIfMissing
};
