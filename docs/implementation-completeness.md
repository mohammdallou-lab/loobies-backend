# Implementation status

## Implemented and tested locally

Auth with password sign-in for verified identifiers, OTP for first verification and password recovery, device sessions and verified identity changes. The API supports customer profiles and children, catalog and private media, cart and checkout, exact points and manual top-ups, garment intake and publication, orders, bundles, monthly rentals and subscriptions. Verified test accounts can receive configured administrator or delivery worker roles. Workers handle assigned pickups, delivery and returns.

The integration suite checks ownership and account changes, seller status after receipt, worker assignments and rewards, stock and mixed checkout, product republishing, and image uploads for rental covers, bundles and the Sham Cash payment QR. It also verifies the contact email content and fixed inbox using a simulated Gmail transport. See [testing](testing.md) for the latest local results and reproduction commands.

## Still required for an end-to-end delivery

- Gmail SMTP was accepted and an OTP test message received locally. After deployment, verify OTP and send a sample message from the contact form to confirm delivery to the Loobies inbox. Both provider calls are simulated in integration tests. Brevo account activation was rejected.
- Connect the real frontend and perform joint acceptance: role routing, OTP, all forms, points, media access, checkout and error handling. The existing frontend prototype used local/mock data; no integration is claimed here.
- Configure the actual application database and JWT secrets and review backups. Production startup applies pending migrations before serving traffic. Verify the deployed commit and database readiness after publishing.
- WhatsApp cloud Evolution deployment, pairing and restart recovery require separate real verification.
- User account password recovery currently uses a generic response for both existing and non-existing accounts; verify UI does not reveal account existence.
- Checkout reprices at confirmation. Assigned-worker intake, home delivery for purchases and rentals, and coordinated returns are implemented. The frontend integration steps are in the [delivery worker handoff](delivery-worker-api.md).
- TypeORM 1.1.3 replaced the dependency chain behind the three earlier advisories. Migration and integration checks passed, and npm audit reported zero known vulnerabilities at verification time.

This status describes verified backend behaviour and explicitly does not assert complete production readiness or frontend acceptance.
