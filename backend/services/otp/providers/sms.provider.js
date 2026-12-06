'use strict';

async function sendOtp({ destination, code }) {
  const authKey = process.env.MSG91_AUTH_KEY;
  const templateId = process.env.MSG91_TEMPLATE_ID;
  if (!authKey || !templateId) throw new Error('MSG91_AUTH_KEY and MSG91_TEMPLATE_ID must be configured');
  const endpoint = process.env.MSG91_OTP_ENDPOINT || 'https://control.msg91.com/api/v5/otp';
  const url = new URL(endpoint);
  url.searchParams.set('template_id', templateId);
  url.searchParams.set('mobile', destination.replace(/\D/g, ''));
  url.searchParams.set('otp', code);
  url.searchParams.set('otp_length', String(process.env.OTP_LENGTH || 6));
  url.searchParams.set('otp_expiry', String(Math.ceil(Number(process.env.OTP_EXPIRY_SECONDS || 300) / 60)));
  const response = await fetch(url, { method: 'POST', headers: { authkey: authKey, 'Content-Type': 'application/json' } });
  if (!response.ok) throw new Error(`OTP provider returned HTTP ${response.status}`);
  return response.json().catch(() => ({}));
}

module.exports = { sendOtp };
