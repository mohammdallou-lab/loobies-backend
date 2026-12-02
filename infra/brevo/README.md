> Latest verification: the API key is configured; after outbound IP authorization, real sending returned 403 because the SMTP/transactional account is not activated. [Exact evidence](../../docs/delivery/provider-status.md). Earlier phone-verification notes below are historical.

# Brevo email OTP setup

The NestJS email sender already calls Brevo's transactional email API. Use one project-owned Brevo account and a verified sender to enable real email delivery.

## Account and sender

1. Open [Brevo](https://app.brevo.com/) and create or sign in to the project's account. Confirm its email and complete onboarding with accurate information.
2. Use the Free plan for the prototype. Check that transactional email sending is enabled for the account.
3. In **Settings → Senders, domains & dedicated IPs → Senders**, add a sender named `Loobies` using an email address you control. Complete the verification email/code. See [Brevo's sender instructions](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email).
4. If the project owns a sending domain, authenticate it using the DNS records provided by Brevo. Free email domains cannot be authenticated. Brevo may replace an unauthenticated/free sender address with its own compliant sending address; verify actual delivery for the prototype. See [Brevo's sender-domain requirements](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders).

## API key and local configuration

In **Settings → SMTP & API → API Keys & MCP**, generate a key named `Loobies backend OTP`. Select **Restricted** access, with **Transactional email → All** and other resources left at **None**. Brevo's transactional-email scope offers None, Read and All; sending requires All. Use an **API key**, rather than an SMTP key: this backend calls HTTPS `/v3/smtp/email`. See [the API key guide](https://help.brevo.com/hc/en-us/articles/209467485-Create-and-manage-your-API-keys) and [permission levels](https://help.brevo.com/hc/en-us/articles/40158277171474-About-API-key-permissions).

Enter the values directly in the private `infra/brevo/.env` file:

```dotenv
OTP_EMAIL_DRIVER=brevo
BREVO_API_KEY=<your private Brevo API key>
OTP_EMAIL_FROM=<the verified sender email>
```

The file is ignored by Git. Keep credentials out of chat, screenshots, commits and command output. The `.env.example` contains empty placeholders only.

This service-specific file is a local setup aid. Normal NestJS startup reads the repository-root `.env` (or environment variables provided by the deployment). Set the same three variables there alongside the actual database/JWT settings when enabling email in the running backend. Do not overwrite the existing WhatsApp configuration.

## Verify delivery

Use a disposable migrated test database and a temporary account with an email address controlled by the tester. Run the real `/api/v1/auth/login/email` endpoint with the account's email and password, confirm the Loobies code arrives, and submit it to `/api/v1/auth/otp/verify`. Then check profile access, refresh rotation and logout revocation. Never substitute the development logger for this delivery check.

Status as of 2026-12-02: the user created the project account and the sender is shown as Verified in Brevo. No project-owned domain is available yet. API key creation is blocked by phone verification. Brevo support replied to ticket #5707337 and confirmed a temporary 24-hour verification limit caused by repeated SMS/voice requests. API credentials and live email delivery remain pending. Gmail SMTP is not implemented. The automated tests cover the Brevo HTTP payload/failure behavior and the full OTP/session flow with the external delivery service mocked.

### Follow-up on support ticket #5707337

- The latest support reply replaces the earlier retry estimate with **2026-12-03 around 09:00 UTC / 12:00 Asia/Damascus**. Later voice requests and a request for a second phone number restarted the waiting period. Avoid new verification requests before this updated window.
- Support accepted the initial verification requests but cannot observe individual SMS delivery inside the mobile operator's network. The original delivery failure remains unexplained; country/operator routing problems are their hypothesis, not a confirmed diagnosis for this account.
- After the limit ends, reopen API key creation, request **one SMS code**, and wait **at least five minutes** without resending or switching to a call. Repeated requests can restart the limit.
- Support confirmed that API-key verification uses a phone number and cannot be replaced with account-email verification. Do not make further code requests for alternate numbers during the waiting period.
- If delivery still fails, reply to the existing ticket with the phone number used and the exact request time/timezone; include a screenshot if an error appears.
- This is an account-verification limit, separate from the Loobies OTP rate limits. Do not change application OTP protections to address it. These steps document the support reply; no automatic retry or reminder is scheduled.

## Domain plan

For the contest, test the existing verified Gmail sender first. Brevo documents a temporary replacement of free/unauthenticated sender addresses with its compliant sending domain. This is a temporary delivery mechanism, not authentication of the project's Gmail domain and not a promise that messages will reach the inbox. Confirm delivery with the real application before relying on it.

For client deployment, register or use a domain owned by the client. Add the exact sending domain or subdomain to Brevo, for example `notify.example.com`, and copy Brevo's generated verification, DKIM and DMARC records into that domain's DNS. The example domain is illustrative. Use the actual records from the account; preserve existing DNS records and update an existing DMARC record instead of duplicating it. Brevo does not require SPF or MX records for its normal shared-IP domain authentication. See [the domain setup guide](https://help.brevo.com/hc/en-us/articles/12163873383186-Authenticate-your-domain-with-Brevo-Brevo-code-DKIM-DMARC).

Wait until Brevo shows the domain as authenticated, create the corresponding Loobies sender, then update `OTP_EMAIL_FROM` and test delivery again. If DNS verification is still pending, follow Brevo's troubleshooting guidance; propagation can take up to 48 hours.

## Operational checks before client deployment

- **Account activation:** sender verification and transactional sending activation are separate. If Brevo reports an inactive sending platform, request activation through its support flow. Do not change authentication code to work around an account restriction. [Activation troubleshooting](https://help.brevo.com/hc/en-us/articles/115000188150-Troubleshooting-Issues-with-Brevo-SMTP).
- **Credentials and network:** use an active transactional-email API key and complete any IP authorization requested by the account. The backend logs only a failure category and HTTP status, keeping the API key, email address and OTP out of failure logs.
- **Quota and queues:** monitor remaining credits, queued mail and delivery failures in the Brevo dashboard. Queued OTPs may arrive after their five-minute validity window; the backend rejects expired codes. Check the quota before a public contest demo.
- **Failure behavior:** the backend limits the provider call to ten seconds, requires a nonempty `messageId` in a successful response, and returns a generic 503 when sending fails. Failed delivery invalidates the challenge and creates no session. Message submission is not automatically retried, to avoid duplicate OTPs.
- **Acceptance check:** verify receipt of a real Loobies OTP, code verification, profile access, refresh rotation and logout. A provider message ID acknowledges acceptance, not delivery. Check the received sender and inbox/spam placement. Domain authentication and monitoring improve control; no external email provider can guarantee zero outages or inbox placement for every recipient.
