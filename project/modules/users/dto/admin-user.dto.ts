import { Transform } from "class-transformer";
import {
  IsOptional,
  IsIn,
  IsBoolean,
  IsString,
  Length,
  IsEmail,
} from "class-validator";
import {
  ListQueryDto,
  queryBoolean,
} from "../../../common/dto/list-query.dto.js";
export class AdminUsersQueryDto extends ListQueryDto {
  @IsOptional()
  @IsIn(["user", "admin", "delivery_worker"])
  role?: "user" | "admin" | "delivery_worker";
  @IsOptional() @Transform(queryBoolean) @IsBoolean() seller?: boolean;
}
export class AdminUserUpdateDto {
  @IsOptional() @IsString() @Length(2, 100) name?: string;
  @IsOptional() @IsString() @Length(1, 120) city?: string;
}
export class ProvisionAdminDto {
  @IsEmail() email!: string;
  @IsOptional() @IsString() @Length(2, 100) name?: string;
}
