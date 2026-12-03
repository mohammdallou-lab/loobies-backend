import { PageResponseDto } from "../../../common/dto/page-response.dto.js";
export class AdminUserViewDto {
  id!: string;
  name!: string;
  email!: string | null;
  phoneNumber!: string | null;
  city!: string | null;
  status!: string;
  role!: "user" | "admin" | "delivery_worker";
  createdAt!: Date;
  isSeller!: boolean;
}
export class UserSummaryDto {
  accounts!: number;
  admins!: number;
  sellers!: number;
}
export class AdminUserListDto extends PageResponseDto {
  rows!: AdminUserViewDto[];
  userSummary!: UserSummaryDto;
}
