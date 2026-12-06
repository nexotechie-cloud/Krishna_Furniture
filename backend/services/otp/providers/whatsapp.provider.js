'use strict';

async function sendOtp({ destination, code }) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const templateName = process.env.WHATSAPP_OTP_TEMPLATE;
  if (!token || !phoneNumberId || !templateName) throw new Error('WhatsApp OTP token, phone number ID, and approved template must be configured');
  const version = String(process.env.WHATSAPP_API_VERSION || 'v22.0').replace(/^v?/, 'v');
  const response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to: destination.replace(/\D/g, ''), type: 'template', template: {
      name: templateName, language: { code: process.env.WHATSAPP_OTP_LANGUAGE || 'en' },
      components: [{ type: 'body', parameters: [{ type: 'text', text: code }] }, { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] }]
    } })
  });
  if (!response.ok) throw new Error(`WhatsApp OTP provider returned HTTP ${response.status}`);
  return response.json().catch(() => ({}));
}

module.exports = { sendOtp };
