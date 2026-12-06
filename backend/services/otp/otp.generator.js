'use strict';

const { randomInt, createHmac, timingSafeEqual } = require('node:crypto');

const setting = (name, fallback) => {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
};

function generateOtp() {
  const length = Math.min(8, Math.max(4, setting('OTP_LENGTH', 6)));
  const min = 10 ** (length - 1);
  return String(randomInt(min, 10 ** length));
}

function hashOtp(code) {
  const secret = process.env.OTP_HASH_SECRET || process.env.SESSION_SECRET;
  if (!secret) throw new Error('OTP_HASH_SECRET (or SESSION_SECRET) must be configured');
  return createHmac('sha256', secret).update(String(code)).digest('hex');
}

function otpMatches(code, digest) {
  const candidate = Buffer.from(hashOtp(code), 'hex');
  const expected = Buffer.from(String(digest), 'hex');
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

module.exports = { generateOtp, hashOtp, otpMatches, setting };
