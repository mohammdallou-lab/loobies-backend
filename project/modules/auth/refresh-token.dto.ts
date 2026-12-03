import { IsString, Matches } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class RefreshTokenDto {
  @ApiProperty({ description: "Refresh token returned by login or refresh" })
  @IsString()
  @Matches(/^r1\.[A-Za-z0-9_-]{43}$/)
  refreshToken!: string;
}
