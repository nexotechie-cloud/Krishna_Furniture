'use strict';

const { createHash, randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');

const scryptAsync = promisify(scrypt);
const COST = 16384;
const BLOCK_SIZE = 8;
const PARALLELISM = 1;
const KEY_LENGTH = 64;
const MAX_PASSWORD_LENGTH = 128;

function isStrongPassword(password) {
  return typeof password === 'string'
    && password.length >= 10
    && password.length <= MAX_PASSWORD_LENGTH
    && /[A-Za-z]/.test(password)
    && /\d/.test(password);
}

async function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 1 || password.length > MAX_PASSWORD_LENGTH) throw new Error('Password length is invalid');
  const salt = randomBytes(16);
  const derived = await scryptAsync(password, salt, KEY_LENGTH, {
    N: COST, r: BLOCK_SIZE, p: PARALLELISM, maxmem: 64 * 1024 * 1024
  });
  return `scrypt$1$${COST}$${BLOCK_SIZE}$${PARALLELISM}$${salt.toString('base64url')}$${Buffer.from(derived).toString('base64url')}`;
}

async function verifyPassword(password, encoded) {
  if (typeof password !== 'string' || typeof encoded !== 'string' || password.length > MAX_PASSWORD_LENGTH) return false;
  const parts = encoded.split('$');
  if (parts.length !== 7 || parts[0] !== 'scrypt' || parts[1] !== '1') return false;
  const cost = Number(parts[2]);
  const blockSize = Number(parts[3]);
  const parallelism = Number(parts[4]);
  if (cost !== COST || blockSize !== BLOCK_SIZE || parallelism !== PARALLELISM) return false;

  try {
    const salt = Buffer.from(parts[5], 'base64url');
    const expected = Buffer.from(parts[6], 'base64url');
    if (salt.length !== 16 || expected.length !== KEY_LENGTH) return false;
    const actual = Buffer.from(await scryptAsync(password, salt, KEY_LENGTH, {
      N: cost, r: blockSize, p: parallelism, maxmem: 64 * 1024 * 1024
    }));
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function isScryptHash(encoded) {
  return typeof encoded === 'string' && encoded.startsWith('scrypt$');
}

function verifyLegacyPlaintext(password, storedValue) {
  if (typeof password !== 'string' || typeof storedValue !== 'string' || storedValue.length > MAX_PASSWORD_LENGTH) return false;
  if (isScryptHash(storedValue) || /^\$(?:2[aby]|argon2|pbkdf2)/i.test(storedValue)) return false;
  const candidate = createHash('sha256').update(password).digest();
  const stored = createHash('sha256').update(storedValue).digest();
  return timingSafeEqual(candidate, stored);
}

module.exports = { hashPassword, verifyPassword, isStrongPassword, isScryptHash, verifyLegacyPlaintext };
