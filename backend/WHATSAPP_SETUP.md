# WhatsApp quotation delivery

The Enquiries quotation action stores the quotation first, then sends the customer a WhatsApp text or image message using the Meta WhatsApp Cloud API. When images are attached, the backend uploads each image to Meta and sends the quotation text with the first image, followed by the remaining images.

1. Set up a WhatsApp Business sender in Meta and obtain a permanent access token and phone number ID.
2. Copy the variables from `.env.example` into `backend/.env` and fill in `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID`.
3. Set `WHATSAPP_API_VERSION` to a Graph API version enabled for the Meta app. `WHATSAPP_DEFAULT_COUNTRY_CODE` is used for customer phone numbers stored without `+` and a country code (defaults to India, `91`).
4. Ensure customer phone numbers are their WhatsApp numbers and include an international prefix when they are outside the configured country.
5. Restart the backend. Failed sends are recorded in `notifications`; the Enquiries page displays the delivery error and provides a retry action.

The current sender sends a normal Cloud API text or image message. WhatsApp may require an approved template message when a customer service window is closed; if Meta rejects a send for that reason, the failed notification and retry control expose the provider response. Template delivery can be added if the business has an approved quotation template.
