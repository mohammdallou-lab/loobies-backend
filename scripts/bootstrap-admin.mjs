import { DataSource } from "typeorm";

const [emailArgument, flag, ...extra] = process.argv.slice(2);
const email = emailArgument?.trim().toLowerCase();
if (
  !email ||
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
  extra.length ||
  (flag && flag !== "--apply")
) {
  console.error(
    "Usage: npm run admin:bootstrap -- <registered-email> [--apply]",
  );
  process.exit(2);
}
const url = process.env.MIGRATION_DATABASE_URL;
if (!url) {
  console.error("Set MIGRATION_DATABASE_URL for the target service database.");
  process.exit(2);
}

const db = new DataSource({ type: "postgres", url });
try {
  await db.initialize();
  await db.transaction(async (manager) => {
    await manager.query(
      "SELECT pg_advisory_xact_lock(hashtextextended('administrator-membership',0))",
    );
    const [existing] = await manager.query(
      `SELECT id FROM users WHERE role='ADMIN' AND status='ACTIVE' AND "deletedAt" IS NULL LIMIT 1`,
    );
    if (existing) {
      console.error(
        "An active administrator already exists. Use the authenticated admin endpoint.",
      );
      process.exitCode = 1;
      return;
    }
    const [candidate] = await manager.query(
      `SELECT u.id FROM users u
       WHERE lower(u.email)=$1 AND u.email_verified_at IS NOT NULL
         AND u.status='ACTIVE' AND u."deletedAt" IS NULL
         AND EXISTS (
           SELECT 1 FROM sessions s
           WHERE s.user_id=u.id AND s.revoked_at IS NULL AND s.expires_at>now()
         )
       FOR UPDATE OF u`,
      [email],
    );
    if (!candidate) {
      console.error(
        "The requested account needs a verified email and an active session.",
      );
      process.exitCode = 1;
      return;
    }
    if (flag !== "--apply") {
      console.log(
        "Account eligible to become the first administrator. Review before running with --apply.",
      );
      return;
    }
    await manager.query(
      `UPDATE users SET role='ADMIN', "updatedAt"=now() WHERE id=$1`,
      [candidate.id],
    );
    await manager.query(
      `INSERT INTO admin_audit_events(actor_id,action,subject_id)
       VALUES($1,'ADMIN_BOOTSTRAPPED',$1)`,
      [candidate.id],
    );
    console.log("First administrator activated.");
  });
} catch {
  console.error(
    "Bootstrap could not complete. Check the database connection and applied migrations.",
  );
  process.exitCode = 1;
} finally {
  if (db.isInitialized) await db.destroy();
}
