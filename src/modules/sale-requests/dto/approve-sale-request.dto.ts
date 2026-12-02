import { IsPoints } from "../../../common/decimal.js";

export class ApproveSaleRequestDto {
  @IsPoints()
  minPoints!: string;

  @IsPoints()
  maxPoints!: string;
}
