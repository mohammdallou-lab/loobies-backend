import { PageResponseDto } from "../../../common/dto/page-response.dto.js";
export class CustomerOrderSummaryDto {
  id!: string;
  status!: string;
  totalPoints!: string;
  createdAt!: Date;
}
export class CustomerOrdersDto extends PageResponseDto {
  rows!: CustomerOrderSummaryDto[];
}
