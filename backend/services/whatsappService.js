'use strict';

const formatMoney = (value) => `₹${Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const normalizePhone = (phone) => {
  let digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (String(phone).trim().startsWith('+')) return digits;
  const countryCode = String(process.env.WHATSAPP_DEFAULT_COUNTRY_CODE || '91').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = digits.replace(/^0+/, '');
  return digits.startsWith(countryCode) ? digits : `${countryCode}${digits}`;
};

const graphConfig = () => ({
  token: process.env.WHATSAPP_ACCESS_TOKEN,
  phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
  version: String(process.env.WHATSAPP_API_VERSION || 'v22.0').replace(/^v?/, 'v')
});

const responseBody = async (response) => {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const reason = body.error?.message || `WhatsApp API returned HTTP ${response.status}`;
    throw new Error(reason.slice(0, 255));
  }
  return body;
};

const uploadMedia = async (image) => {
  const { token, phoneNumberId, version } = graphConfig();
  const data = new FormData();
  data.append('messaging_product', 'whatsapp');
  data.append('file', new Blob([image.buffer], { type: image.mime }), image.originalName || 'quotation-image');
  const response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/media`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: data
  });
  const body = await responseBody(response);
  if (!body.id) throw new Error('WhatsApp did not return a media ID');
  return body.id;
};

exports.buildQuotationText = ({ enquiry, customer, amount, message }) => [
  `Hello ${customer.full_name},`,
  '',
  `Here is your quotation in response to enquiry ${enquiry.enquiry_no}.`,
  `Quotation amount: ${formatMoney(amount)}`,
  message ? `Message: ${message}` : '',
  `Enquiry details: ${String(enquiry.requirement || '').trim()}`,
  '',
  'Please reply to this message if you have any questions.'
].filter(Boolean).join('\n');

exports.sendQuotation = async ({ enquiry, customer, amount, message, images = [] }) => {
  const { token, phoneNumberId, version } = graphConfig();
  if (!token || !phoneNumberId) throw new Error('WhatsApp is not configured. Set WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in backend/.env.');
  const to = normalizePhone(customer.phone);
  if (!to) throw new Error('The customer does not have a registered WhatsApp phone number.');
  const text = exports.buildQuotationText({ enquiry, customer, amount, message });
  const endpoint = `https://graph.facebook.com/${version}/${phoneNumberId}/messages`;
  const send = async (payload) => responseBody(await fetch(endpoint, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  }));
  const providerRefs = [];
  if (!images.length) {
    const response = await send({ messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { preview_url: false, body: text.slice(0, 4096) } });
    if (response.messages?.[0]?.id) providerRefs.push(response.messages[0].id);
  } else {
    for (const [index, image] of images.entries()) {
      try {
        const mediaId = await uploadMedia(image);
        const response = await send({ messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'image', image: { id: mediaId, ...(index === 0 ? { caption: text.slice(0, 1024) } : {}) } });
        if (response.messages?.[0]?.id) providerRefs.push(response.messages[0].id);
      } catch (error) {
        if (providerRefs.length) error.message = `WhatsApp sent ${providerRefs.length} of ${images.length} images before failing: ${error.message}`;
        throw error;
      }
    }
  }
  return { recipient: to, providerRef: providerRefs[0] || null, providerRefs, body: text };
};

exports.normalizePhone = normalizePhone;
