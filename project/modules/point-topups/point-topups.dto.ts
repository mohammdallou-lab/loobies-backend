import { IsOptional, IsString, Length, IsIn } from "class-validator";
import { IsPoints } from "../../common/decimal.js";
import { ListQueryDto } from "../../common/dto/list-query.dto.js";
export class CreateTopupDto {
  @IsPoints() amountSyp!: string;
  @IsOptional() @IsString() @Length(1, 150) reference?: string;
}
export class ReviewTopupDto {
  @IsOptional() @IsString() @Length(1, 150) reference?: string;
  @IsOptional() @IsPoints() amountSyp?: string;
}
export class RejectTopupDto {
  @IsString() @Length(1, 500) reason!: string;
}
export class TopupQueryDto extends ListQueryDto {
  @IsOptional() @IsIn(["PENDING", "APPROVED", "REJECTED"]) status?: string;
}
