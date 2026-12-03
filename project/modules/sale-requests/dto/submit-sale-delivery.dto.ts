import { Transform } from "class-transformer";
import { IsIn, IsString, MaxLength, MinLength } from "class-validator";

export class SubmitSaleDeliveryDto {
  @IsIn(["pickup", "dropoff"])
  method!: "pickup" | "dropoff";

  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  information!: string;
}
