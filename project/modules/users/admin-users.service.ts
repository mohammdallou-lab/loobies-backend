import { AdminAuditService } from "../admin/admin-audit.service.js";
import { updateReturning } from "../../common/update-returning.js";
import { lockFulfilment } from "../../common/fulfilment-lock.js";
import {
  ConflictException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import {
  AdminUsersQueryDto,
  AdminUserUpdateDto,
  ProvisionAdminDto,
} from "./dto/admin-user.dto.js";
import { paginated } from "../../common/dto/list-query.dto.js";

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly db: DataSource,
    private readonly audit: AdminAuditService,
  ) {}
  private readonly selection = `u.id,u.name,u.email,u.phone_number AS "phoneNumber",u.city,u.status,lower(u.role::text) AS role,u."createdAt" AS "createdAt",
    EXISTS(SELECT 1 FROM sale_requests s WHERE s.seller_id=u.id AND s.status='PUBLISHED') AS "isSeller"`;
  async list(dto: AdminUsersQueryDto) {
    const condition = `u."deletedAt" IS NULL AND ($1::text IS NULL OR u.name ILIKE $1 OR u.email ILIKE $1 OR u.phone_number ILIKE $1 OR u.id::text ILIKE $1)
      AND ($2::text IS NULL OR lower(u.role::text)=$2) AND ($3::boolean IS NULL OR EXISTS(SELECT 1 FROM sale_requests s WHERE s.seller_id=u.id AND s.status='PUBLISHED')=$3)`;
    const args = [
      dto.q ? `%${dto.q}%` : null,
      dto.role ?? null,
      dto.seller ?? null,
    ];
    const rows = await this.db.query(
      `SELECT ${this.selection} FROM users u WHERE ${condition} ORDER BY u."createdAt" DESC,u.id LIMIT $4 OFFSET $5`,
      [...args, dto.size, (dto.page - 1) * dto.size],
    );
    const [{ total }] = await this.db.query(
      `SELECT count(*)::int AS total FROM users u WHERE ${condition}`,
      args,
    );
    const [userSummary] = await this.db.query(
      `SELECT count(*)::int AS accounts,count(*) FILTER(WHERE role='ADMIN')::int AS admins,count(*) FILTER(WHERE EXISTS(SELECT 1 FROM sale_requests s WHERE s.seller_id=u.id AND s.status='PUBLISHED'))::int AS sellers FROM users u WHERE "deletedAt" IS NULL`,
    );
    return { ...paginated(rows, total, dto.page, dto.size), userSummary };
  }
  async detail(id: string) {
    const [user] = await this.db.query(
      `SELECT ${this.selection} FROM users u WHERE u.id=$1 AND u."deletedAt" IS NULL`,
      [id],
    );
    if (!user) throw new NotFoundException("User not found");
    return user;
  }
  async update(id: string, dto: AdminUserUpdateDto, actor: string) {
    await this.db.transaction(async (m) => {
      const rows = await updateReturning(
        m,
        `UPDATE users SET name=COALESCE($2,name),city=COALESCE($3,city),"updatedAt"=now() WHERE id=$1 AND "deletedAt" IS NULL RETURNING id`,
        [id, dto.name?.trim(), dto.city?.trim()],
      );
      if (!rows.length) throw new NotFoundException("User not found");
      await this.audit.record(m, actor, "USER_UPDATE", id);
    });
    return this.detail(id);
  }
  async provision(dto: ProvisionAdminDto, actor: string) {
    const id = await this.db.transaction(async (m) => {
      await m.query(
        `SELECT pg_advisory_xact_lock(hashtextextended('administrator-membership',0))`,
      );
      // The person registers and verifies their own credentials first. No shared or emailed passwords.
      const [activeActor] = await m.query(
        `SELECT id FROM users WHERE id=$1 AND role='ADMIN' AND status='ACTIVE' AND "deletedAt" IS NULL FOR SHARE`,
        [actor],
      );
      if (!activeActor)
        throw new ForbiddenException("Administrator access has been revoked");
      const [user] = await m.query(
        `SELECT id,role,email_verified_at FROM users WHERE lower(email)=$1 AND status='ACTIVE' AND "deletedAt" IS NULL FOR UPDATE`,
        [dto.email.trim().toLowerCase()],
      );
      if (!user)
        throw new NotFoundException(
          "Register the administrator account first, then grant access using its email",
        );
      if (!user.email_verified_at)
        throw new ConflictException(
          "The account must verify its email before receiving administrator access",
        );
      if (user.role === "DELIVERY_WORKER")
        throw new ConflictException(
          "Use a separate verified account for administrator access",
        );
      await m.query(
        `UPDATE users SET role='ADMIN',name=COALESCE($2,name),"updatedAt"=now() WHERE id=$1`,
        [user.id, dto.name?.trim()],
      );
      await this.audit.record(m, actor, "ADMIN_GRANTED", user.id);
      return user.id as string;
    });
    return this.detail(id);
  }
  async deactivate(id: string, actor: string) {
    if (id === actor)
      throw new ConflictException("Cannot deactivate your own account");
    await this.db.transaction(async (m) => {
      await lockFulfilment(m);
      await m.query(
        `SELECT pg_advisory_xact_lock(hashtextextended('administrator-membership',0))`,
      );
      const [activeActor] = await m.query(
        `SELECT id FROM users WHERE id=$1 AND role='ADMIN' AND status='ACTIVE' AND "deletedAt" IS NULL FOR SHARE`,
        [actor],
      );
      if (!activeActor)
        throw new ForbiddenException("Administrator access has been revoked");
      const [user] = await m.query(
        `SELECT id,role,status FROM users WHERE id=$1 AND "deletedAt" IS NULL FOR UPDATE`,
        [id],
      );
      if (!user) throw new NotFoundException("User not found");
      if (user.role === "DELIVERY_WORKER") {
        const [task] = await m.query(
          "SELECT id FROM delivery_tasks WHERE worker_id=$1 AND status='in_progress' LIMIT 1",
          [id],
        );
        if (task)
          throw new ConflictException(
            "Complete the worker's active tasks before deactivation",
          );
      }
      if (user.role === "ADMIN" && user.status === "ACTIVE") {
        const [{ count }] = await m.query(
          `SELECT count(*)::int AS count FROM users WHERE role='ADMIN' AND status='ACTIVE' AND "deletedAt" IS NULL`,
        );
        if (count <= 1)
          throw new ConflictException(
            "Cannot deactivate the last administrator",
          );
      }
      await m.query(
        `UPDATE users SET status='SUSPENDED',"updatedAt"=now() WHERE id=$1`,
        [id],
      );
      await m.query(
        `UPDATE sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE user_id=$1`,
        [id],
      );
      await this.audit.record(m, actor, "USER_DEACTIVATED", id);
    });
  }
}
