import { PageResponseDto } from "../../common/dto/page-response.dto.js";
export class WalletBalanceDto {
  id!: string;
  balancePoints!: string;
}
export class WalletTransactionDto {
  id!: string;
  kind!: string;
  deltaPoints!: string;
  createdAt!: Date;
  referenceId!: string;
}
export class WalletTransactionsDto extends PageResponseDto {
  rows!: WalletTransactionDto[];
}
