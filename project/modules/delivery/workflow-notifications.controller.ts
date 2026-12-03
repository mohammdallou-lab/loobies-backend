import {
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Req,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { DataSource } from "typeorm";
import { StrictQuery } from "../../common/decorators/strict-query.decorator.js";
import { ListQueryDto, paginated } from "../../common/dto/list-query.dto.js";
import { updateReturning } from "../../common/update-returning.js";
import type { AuthRequest } from "../auth/auth.guard.js";

@ApiTags("Notifications")
@Controller("notifications")
export class WorkflowNotificationsController {
  constructor(private readonly db: DataSource) {}

  @Get()
  async list(@StrictQuery() query: ListQueryDto, @Req() request: AuthRequest) {
    const args = [
      request.user.sub,
      query.q?.trim() ? `%${query.q.trim()}%` : null,
    ];
    const filter =
      "user_id=$1 AND notify AND ($2::text IS NULL OR status ILIKE $2 OR kind ILIKE $2 OR reference_id::text ILIKE $2)";
    const rows = await this.db.query(
      `SELECT id,kind,reference_id AS "referenceId",status,details,created_at AS "createdAt",read_at AS "readAt"
       FROM user_workflow_events WHERE ${filter} ORDER BY created_at DESC,id LIMIT $3 OFFSET $4`,
      [...args, query.size, (query.page - 1) * query.size],
    );
    const [{ total }] = await this.db.query(
      `SELECT count(*)::int AS total FROM user_workflow_events WHERE ${filter}`,
      args,
    );
    return paginated(rows, total, query.page, query.size);
  }

  @Get("unread-count")
  async unread(@Req() request: AuthRequest) {
    const [result] = await this.db.query(
      'SELECT count(*)::int AS "unreadCount" FROM user_workflow_events WHERE user_id=$1 AND notify AND read_at IS NULL',
      [request.user.sub],
    );
    return result;
  }

  @Patch("read-all")
  @HttpCode(204)
  async readAll(@Req() request: AuthRequest) {
    await this.db.query(
      "UPDATE user_workflow_events SET read_at=now() WHERE user_id=$1 AND notify AND read_at IS NULL",
      [request.user.sub],
    );
  }

  @Patch(":id/read")
  @HttpCode(204)
  async read(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() request: AuthRequest,
  ) {
    const [event] = await updateReturning(
      this.db.manager,
      "UPDATE user_workflow_events SET read_at=COALESCE(read_at,now()) WHERE id=$1 AND user_id=$2 AND notify RETURNING id",
      [id, request.user.sub],
    );
    if (!event) throw new NotFoundException("Notification not found");
  }
}
