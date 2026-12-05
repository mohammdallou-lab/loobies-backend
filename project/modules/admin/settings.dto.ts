export {
  SizeSettingsItemDto,
  SizesSettingsDto,
} from "../sizes/dto/size-settings.dto.js";
export {
  PickupSettingsItemDto,
  PickupSettingsDto,
} from "../pickup-locations/dto/pickup-settings.dto.js";
import { plainToInstance } from "class-transformer";
import {
  IsString,
  Length,
  IsOptional,
  IsEmail,
  IsIn,
  validateSync,
  ValidateIf,
} from "class-validator";
import { BadRequestException } from "@nestjs/common";
import { IsPoints } from "../../common/decimal.js";
export class GeneralSettingsDto {
  @IsString() @Length(1, 100) name!: string;
  @ValidateIf((_o, v) => v !== "") @IsEmail() email!: string;
  @IsString() @Length(0, 30) phone!: string;
  @IsIn(["ar", "en"]) language!: string;
}
export class MarketSettingsDto {
  @IsIn([true]) approval!: boolean;
}
export class PointsSettingsDto {
  @IsIn(["SYP"]) currency!: string;
  @IsIn(["1"]) valuePerPoint!: string;
  @IsPoints() minimumTopup!: string;
  @IsOptional() @IsString() @Length(1, 300) shamCashQrUrl?: string | null;
}
export function validated<T extends object>(
  type: new () => T,
  body: unknown,
): T {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new BadRequestException("Expected an object");
  const dto = plainToInstance(type, body);
  if (
    validateSync(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
    }).length
  )
    throw new BadRequestException("Invalid settings fields or values");
  return dto;
}
