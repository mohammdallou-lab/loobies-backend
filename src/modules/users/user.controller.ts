import { Controller, Patch, Req } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { AuthRequest } from "../auth/auth.guard.js";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { ProfileUpdateDto } from "./dto/profile.dto.js";
import { UserService } from "./Repo/user.service.js";

@ApiTags("Profile")
@Controller("api/v1/me")
export class UserController {
  constructor(private readonly users: UserService) {}
  @Patch() update(@Req() r: AuthRequest, @StrictBody() d: ProfileUpdateDto) {
    return this.users.updateProfile(r.authSession.user.id, d);
  }
}
