import {
  WalletBalanceDto,
  WalletTransactionsDto,
} from "./wallet-responses.dto.js";
import { Controller, Get, Req } from "@nestjs/common";
import { ApiTags, ApiOkResponse } from "@nestjs/swagger";
import type { AuthRequest } from "../auth/auth.guard.js";
import { StrictQuery } from "../../common/decorators/strict-query.decorator.js";
import { ListQueryDto } from "../../common/dto/list-query.dto.js";
import { WalletsService } from "./wallets.service.js";
@ApiTags("Wallet")
@Controller("wallet")
export class WalletsController {
  constructor(private readonly wallets: WalletsService) {}
  @Get() @ApiOkResponse({ type: WalletBalanceDto }) balance(
    @Req() r: AuthRequest,
  ) {
    return this.wallets.balance(r.authSession.user.id);
  }
  @Get("transactions") @ApiOkResponse({ type: WalletTransactionsDto }) entries(
    @Req() r: AuthRequest,
    @StrictQuery() q: ListQueryDto,
  ) {
    return this.wallets.transactions(r.authSession.user.id, q);
  }
}
