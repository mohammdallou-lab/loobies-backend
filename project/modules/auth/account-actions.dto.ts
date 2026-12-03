import {
  IsEmail,
  IsOptional,
  IsString,
  IsStrongPassword,
  IsUUID,
  Matches,
  MaxLength,
  Length,
} from "class-validator";
import { SYRIAN_PHONE_REGEX } from "../../common/Const/PhoneRegex.js";
export class ResetRequestDto {
  @IsOptional() @IsEmail() @MaxLength(255) email?: string;
  @IsOptional() @IsString() @Matches(SYRIAN_PHONE_REGEX) phoneNumber?: string;
}
export class ActionCodeDto {
  @IsUUID() challengeId!: string;
  @IsString() @Matches(/^\d{6}$/) code!: string;
}
export class ResetCompleteDto extends ActionCodeDto {
  @IsStrongPassword({
    minLength: 8,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 1,
  })
  @MaxLength(128)
  newPassword!: string;
}
export class ChangePasswordDto {
  @IsString() @Length(1, 128) currentPassword!: string;
  @IsStrongPassword({
    minLength: 8,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 1,
  })
  @MaxLength(128)
  newPassword!: string;
}
export class ChangeEmailRequestDto {
  @IsString() @Length(1, 128) currentPassword!: string;
  @IsEmail() @MaxLength(255) email!: string;
}
export class ChangePhoneRequestDto {
  @IsString() @Length(1, 128) currentPassword!: string;
  @IsString() @Matches(SYRIAN_PHONE_REGEX) phoneNumber!: string;
}
