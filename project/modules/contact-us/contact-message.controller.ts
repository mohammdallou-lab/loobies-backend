import { Controller, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from "@nestjs/swagger";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { Public } from "../auth/public.decorator.js";
import { ContactMessageDto } from "./contact-message.dto.js";
import { ContactMessageService } from "./contact-message.service.js";

@ApiTags("Contact")
@Controller("contact")
export class ContactMessageController {
  constructor(private readonly messages: ContactMessageService) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: "Send a message to the Loobies inbox" })
  @ApiBody({ type: ContactMessageDto })
  @ApiOkResponse({
    schema: {
      type: "object",
      required: ["sent"],
      properties: { sent: { type: "boolean", enum: [true] } },
    },
  })
  @ApiBadRequestResponse({ description: "Invalid contact form fields." })
  @ApiTooManyRequestsResponse({
    description:
      "Contact form rate limit exceeded. Retry after the window resets.",
  })
  @ApiServiceUnavailableResponse({
    description: "The email provider could not accept the message.",
  })
  send(@StrictBody() body: ContactMessageDto) {
    return this.messages.send(body);
  }
}
