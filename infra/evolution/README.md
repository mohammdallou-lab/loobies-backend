> Cloud-only target: the owner requires no local runtime in the final deployment. Use [the cloud runbook](../../docs/deployment.md) and `infra/evolution/render.yaml`; local commands below remain development/history only. Cloud pairing and recovery have not yet been verified.

# Evolution API for Loobies

Loobies uses Evolution API to send WhatsApp login codes. The selected integration is `WHATSAPP-BAILEYS`, connected to the company's WhatsApp account. This notice is intended for administrators; see the [Evolution API license](https://github.com/evolution-foundation/evolution-api/blob/2.3.8/LICENSE).

## Local service

Run these PowerShell commands from the backend repository root with Docker Desktop's Linux engine running. The compose file builds `loobies/evolution-api:2.3.8-baileys7.0.0` from upstream `evoapicloud/evolution-api:v2.3.8`, pinned by digest in the Dockerfile. Our Dockerfile updates the bundled Baileys client from rc.9 to the fixed stable 7.0.0 release; Evolution's REST API stays on 2.3.8. This addresses [the upstream Baileys advisory](https://github.com/WhiskeySockets/Baileys/security/advisories/GHSA-qvv5-jq5g-4cgg). On 2026-12-02 the updated image built successfully, loaded Baileys 7.0.0, returned HTTP 200/version 2.3.8, and linked the test account with connection state `open`. Real OTP delivery and the backend login flow were verified that day.

Create the service environment only if it does not exist:

```powershell
if (!(Test-Path infra/evolution/.env)) {
  $evolutionKey = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
  $evolutionPassword = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
  @(
    'EVOLUTION_PORT=8081'
    "EVOLUTION_API_KEY=$evolutionKey"
    "EVOLUTION_DB_PASSWORD=$evolutionPassword"
  ) | Set-Content infra/evolution/.env -Encoding ascii
}
docker compose --env-file infra/evolution/.env -f infra/evolution/compose.yaml config --quiet
docker compose --env-file infra/evolution/.env -f infra/evolution/compose.yaml up -d --build
docker compose --env-file infra/evolution/.env -f infra/evolution/compose.yaml ps
```

PostgreSQL and Redis belong to this messaging service and use separate volumes. The HTTP port is bound to loopback. Message, contact, chat, label and history database storage are disabled for this OTP integration; device credentials remain persisted. Connection logging is enabled without trace logging. Back up the volumes to preserve the linked device and database. `docker compose down` stops the service; adding `-v` deletes its persisted data and requires a new pairing.

## Pair the company's number

Load the private service key into memory without printing it:

```powershell
$evolutionSettings = Get-Content infra/evolution/.env -Raw | ConvertFrom-StringData
$evolutionHeaders = @{ apikey = $evolutionSettings.EVOLUTION_API_KEY }
$evolutionUrl = 'http://127.0.0.1:8081'
Invoke-RestMethod -Method Post -Uri "$evolutionUrl/instance/create" -Headers $evolutionHeaders -ContentType 'application/json' -Body '{"instanceName":"loobies","integration":"WHATSAPP-BAILEYS","qrcode":true}' | Out-Null
$evolutionConnection = Invoke-RestMethod -Uri "$evolutionUrl/instance/connect/loobies" -Headers $evolutionHeaders
if ($evolutionConnection.base64) {
  New-Item -ItemType Directory -Force .temp | Out-Null
  $evolutionQr = $evolutionConnection.base64 -replace '^data:image/[^;]+;base64,', ''
  [IO.File]::WriteAllBytes((Join-Path (Get-Location) '.temp/evolution-qr.png'), [Convert]::FromBase64String($evolutionQr))
}
```

Run `instance/create` once. For an existing instance, use `instance/connect/loobies` to request the current QR. A static image can expire within seconds if it was retrieved near the end of its rotation window. Alternatively, open `http://127.0.0.1:8081/manager/`, enter the local server URL and the API key from the private service `.env`, select `loobies` and connect from the live QR view. Keep the upstream console branding intact.

Open `.temp/evolution-qr.png` and scan it from the company's WhatsApp **Linked devices** screen. Customers receive login codes normally; they do not scan this QR. Treat the QR and service key as private credentials. Delete the QR image after pairing.

Check the connection without sending a message:

```powershell
(Invoke-RestMethod -Uri "$evolutionUrl/instance/connectionState/loobies" -Headers $evolutionHeaders).instance.state
```

The expected state is `open`. A disconnected instance requires reconnection before phone logins can deliver OTPs.

## Configure NestJS

Set these values in the backend's private `.env`, alongside its existing database and JWT configuration:

```dotenv
OTP_WHATSAPP_DRIVER=evolution
EVOLUTION_BASE_URL=http://127.0.0.1:8081
EVOLUTION_INSTANCE=loobies
EVOLUTION_API_KEY=<same value as infra/evolution/.env>
```

Restart NestJS after changing its environment. If NestJS runs inside another container, `127.0.0.1` refers to that container: configure an address reachable from it. Do not expose the messaging port publicly to solve this.

Email delivery has separate settings (`OTP_EMAIL_DRIVER=brevo`, `BREVO_API_KEY`, `OTP_EMAIL_FROM`) and requires a verified Brevo sender.

## Check the login flow

1. Register a test user with a WhatsApp number you control.
2. `POST /api/v1/auth/login/phone` with `phoneNumber` and `password`. It returns `challengeId` after the service accepts the message.
3. Confirm the code actually arrives, then call `POST /api/v1/auth/otp/verify` with `challengeId` and `code` to obtain access and refresh tokens.
4. Disconnecting the messaging instance must make delivery fail with HTTP 503 and must create no login session.

The backend uses a ten-second HTTP timeout and does not automatically retry message submission, to avoid duplicate codes. A message ID acknowledges acceptance by Evolution; it is not a WhatsApp delivery receipt. On 2026-12-02 the user received a real Loobies OTP in the linked account's self chat and supplied it to an isolated backend test. OTP verification, profile access, refresh rotation, old refresh rejection and logout revocation all passed. The temporary test account and its related records were removed afterwards. Real email delivery still requires a Brevo account and verified sender.

Official references: [create instance](https://docs.evolutionfoundation.com.br/evolution-api/create-instance), [connect instance](https://docs.evolutionfoundation.com.br/evolution-api/connect-instance), [2.3.8 message DTO](https://github.com/evolution-foundation/evolution-api/blob/2.3.8/src/api/dto/sendMessage.dto.ts).
