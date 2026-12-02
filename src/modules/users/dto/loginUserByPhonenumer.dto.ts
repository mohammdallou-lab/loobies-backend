import {
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  Matches,
} from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
import { SYRIAN_PHONE_REGEX } from "../../../common/Const/PhoneRegex.js";

export class LoginByPhonenumberDto {
  @ApiProperty({ example: "+963912345678" })
  @IsNotEmpty()
  @IsString()
  @Matches(SYRIAN_PHONE_REGEX, {
    message: "Invalid Syrian phone number",
  })
  phoneNumber: string;

  @ApiProperty({ minLength: 8, maxLength: 128, format: "password" })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(128)
  password: string;
}
