# Provider verification — 2026-12-02

## Gmail

Selected for email OTP. A local SMTP test through the application delivery service was accepted by Gmail and the account owner confirmed receipt. This does not verify deployed delivery or the complete login flow. SMTP port 465 must be reachable; Render free web services block outbound SMTP ports. Keep the Google app password in the deployment secret store.

## Brevo

Historical record: Brevo support subsequently declined account activation based on its account restrictions. Gmail is the selected email provider.

Private configuration was found in `infra/brevo/.env`; no repository-root `.env` was present during this verification. The key was never printed or committed.

1. Real sending through OtpDeliveryService returned 401. Brevo identified an unauthorized outbound IP; the owner authorized the observed addresses.
2. The subsequent sending request returned **403**, code **permission_denied**, with this provider reason: **Unable to send email. Your SMTP account is not yet activated. Please contact us at contact@brevo.com to request activation**.
3. No message ID was returned and no test message was accepted. This is an external account activation blocker, not evidence that the sender or API payload is working end to end.

A reproducible one-message test is `npm run test:brevo -- YOUR_CONTROLLED_EMAIL`. It reads the private setup env and prints only acknowledgement/error metadata, never the key or OTP. Recipient confirmation is required even after a messageId. The account owner can ask Brevo to enable transactional SMTP/API sending; no support message was sent automatically.

Suggested support text:

> Our Loobies account has a verified sender and an API key with transactional-email permission. After authorizing our outbound IP, POST /v3/smtp/email returns 403 permission_denied: SMTP account is not yet activated. Please review and activate transactional email/API sending. Our use case is low-volume login verification codes for a contest prototype, not marketing campaigns.

## Evolution

The existing local deployment was observed running, using about 199 MiB at one measurement. It was not re-paired or sent live WhatsApp messages in this continuation. The owner requires the final deployment to run entirely in the cloud.

Version 2.3.8 source uses PostgreSQL for primary credentials and Redis for other auth keys when enabled; with Redis disabled, some keys fall back to local files. Therefore the proposed Render deployment retains external durable Redis and an isolated Evolution PostgreSQL database. The private key/session data must not be stored in a public bucket or served by product-media routes.

Cloud operation remains unverified until deployed: pair the company number, send a code, restart/redeploy, confirm connection restores without QR, and send again. Sources: [auth provider](https://github.com/evolution-foundation/evolution-api/blob/2.3.8/src/utils/use-multi-file-auth-state-prisma.ts), [channel selection](https://github.com/evolution-foundation/evolution-api/blob/2.3.8/src/api/integrations/channel/whatsapp/whatsapp.baileys.service.ts).
