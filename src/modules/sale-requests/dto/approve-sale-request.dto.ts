import { Type } from "class-transformer";
import { IsInt, Min } from "class-validator";

export class ApproveSaleRequestDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  minPoints!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxPoints!: number;
}
