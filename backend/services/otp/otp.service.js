'use strict';

const db = require('../../models');
const repository = require('./otp.repository');
const { generateOtp, hashOtp, setting } = require('./otp.generator');
const sms = require('./providers/sms.provider');
const whatsapp = require('./providers/whatsapp.provider');

class OtpError extends Error {
  constructor(statusCode, message) { super(message); this.statusCode = statusCode; }
}

const devOtpEnabled = () => process.env.NODE_ENV === 'development'
  && String(process.env.ENABLE_DUMMY_OTP || '').toLowerCase() === 'true';
const expirySeconds = () => setting('OTP_EXPIRY_SECONDS', 300);
const cooldownSeconds = () => setting('OTP_RESEND_COOLDOWN_SECONDS', 60);
const maxAttempts = () => setting('OTP_MAX_ATTEMPTS', 5);

async function deliver(destination, code) {
  if (devOtpEnabled()) return;
  const channel = String(process.env.OTP_DELIVERY_CHANNEL || 'SMS').toUpperCase();
  const provider = String(process.env.OTP_PROVIDER || 'MSG91').toUpperCase();
  const sendSms = provider === 'MSG91' ? sms.sendOtp : null;
  if (!sendSms && provider !== 'WHATSAPP' && provider !== 'WHATSAPP_FIRST') throw new Error('OTP_PROVIDER must be MSG91, WHATSAPP, or WHATSAPP_FIRST');
  if (channel === 'WHATSAPP' || provider === 'WHATSAPP') return whatsapp.sendOtp({ destination, code });
  if (channel === 'WHATSAPP_FIRST' || provider === 'WHATSAPP_FIRST') {
    try { return await whatsapp.sendOtp({ destination, code }); }
    catch (error) { console.warn('WhatsApp OTP delivery failed; trying SMS fallback:', error.message); return sms.sendOtp({ destination, code }); }
  }
  return sms.sendOtp({ destination, code });
}

async function issue({ destination, purpose, userId = null }) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const [recentCount, previous] = await Promise.all([
    db.OtpCode.count({ where: { destination, created_at: { [db.Sequelize.Op.gte]: new Date(now - windowMs) } } }),
    repository.latestIssued(destination, purpose)
  ]);
  if (recentCount >= setting('OTP_MAX_REQUESTS_PER_WINDOW', 5)) throw new OtpError(429, 'Too many OTP requests. Please try again later.');
  if (previous && now - new Date(previous.created_at).getTime() < cooldownSeconds() * 1000) {
    throw new OtpError(429, `Please wait ${Math.ceil((cooldownSeconds() * 1000 - (now - new Date(previous.created_at).getTime())) / 1000)} seconds before requesting another code.`);
  }
  if (devOtpEnabled() && setting('OTP_LENGTH', 6) !== 6) {
    throw new OtpError(503, 'Dummy OTP requires OTP_LENGTH=6');
  }
  const code = devOtpEnabled() ? '123456' : generateOtp();
  if (!new RegExp(`^\\d{${setting('OTP_LENGTH', 6)}}$`).test(code)) throw new Error('OTP_LENGTH must be 6 when dummy OTP is enabled');
  await db.sequelize.transaction(async transaction => {
    await repository.invalidate(destination, purpose, transaction);
    await db.OtpCode.create({ purpose, destination, user_id: userId, code_hash: hashOtp(code), attempts: 0,
      expires_at: new Date(Date.now() + expirySeconds() * 1000) }, { transaction });
  });
  try { await deliver(destination, code); }
  catch (error) {
    console.error('OTP delivery failed:', error.message);
    await repository.invalidate(destination, purpose);
    throw new OtpError(503, 'Unable to deliver a verification code right now. Please try again later.');
  }
  console.info(`OTP issued for ${purpose} via ${devOtpEnabled() ? 'development mode' : String(process.env.OTP_PROVIDER || 'MSG91').toUpperCase()}`);
  return { ...(devOtpEnabled() ? { developmentOtp: code, developmentMode: true } : {}), expiresIn: expirySeconds(), resendAfter: cooldownSeconds() };
}

async function consume({ destination, purpose, code }) {
  const result = await db.sequelize.transaction(async transaction => {
    const record = await repository.latest(destination, purpose, transaction);
    if (!record) return { error: new OtpError(400, 'The verification code is invalid or expired.') };
    if (new Date(record.expires_at).getTime() <= Date.now()) {
      await record.update({ used_at: new Date() }, { transaction });
      return { error: new OtpError(400, 'The verification code is invalid or expired.') };
    }
    if (record.attempts >= maxAttempts()) return { error: new OtpError(429, 'Too many incorrect attempts. Request a new code.') };
    const { otpMatches } = require('./otp.generator');
    if (!otpMatches(code, record.code_hash)) {
      await record.update({ attempts: record.attempts + 1 }, { transaction });
      return { error: new OtpError(400, 'The verification code is invalid or expired.') };
    }
    await record.update({ used_at: new Date() }, { transaction });
    return { record };
  });
  if (result.error) throw result.error;
  return result.record;
}

module.exports = { issue, consume, OtpError, devOtpEnabled };
