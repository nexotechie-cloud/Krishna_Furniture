'use strict';

const db = require('../../models');

async function invalidate(destination, purpose, transaction) {
  await db.OtpCode.update({ used_at: new Date() }, { where: { destination, purpose, used_at: null }, transaction });
}

async function latest(destination, purpose, transaction) {
  return db.OtpCode.findOne({ where: { destination, purpose, used_at: null }, order: [['created_at', 'DESC']], transaction, ...(transaction ? { lock: transaction.LOCK.UPDATE } : {}) });
}

async function latestIssued(destination, purpose) {
  return db.OtpCode.findOne({ where: { destination, purpose }, order: [['created_at', 'DESC']] });
}

module.exports = { invalidate, latest, latestIssued };
