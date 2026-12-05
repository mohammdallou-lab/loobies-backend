import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { sendGmail } from "../../common/gmail-mail.js";
import type { ContactMessageDto } from "./contact-message.dto.js";

@Injectable()
export class ContactMessageService {
  private readonly logger = new Logger(ContactMessageService.name);

  constructor(private readonly config: ConfigService) {}

  async send(message: ContactMessageDto) {
    const sender = this.config.get<string>("GMAIL_USER");
    const password = this.config.get<string>("GMAIL_APP_PASSWORD");
    const inbox = this.config.getOrThrow<string>("CONTACT_INBOX_EMAIL");
    if (!sender || !password) {
      throw new ServiceUnavailableException(
        "Contact email is temporarily unavailable",
      );
    }
    try {
      await sendGmail(sender, password, {
        to: inbox,
        replyTo: { address: message.email, name: "" },
        subject: "رسالة جديدة من صفحة تواصل معنا في لوبي",
        text: `الاسم: ${message.name}\nالبريد: ${message.email}\nالموضوع: ${message.topic}\n\n${message.message}`,
      });
    } catch {
      this.logger.warn("Contact email delivery failed");
      throw new ServiceUnavailableException(
        "Contact email is temporarily unavailable",
      );
    }
    return { sent: true };
  }
}
