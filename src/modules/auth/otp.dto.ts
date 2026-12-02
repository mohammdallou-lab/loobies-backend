import { ApiProperty } from "@nestjs/swagger";
import { IsString, IsUUID, Matches } from "class-validator";

export class ResendOtpDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID()
  challengeId!: string;
}

export class VerifyOtpDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID()
  challengeId!: string;

  @ApiProperty({ description: "Six-digit code received for this challenge" })
  @IsString()
  @Matches(/^\d{6}$/)
  code!: string;
}
