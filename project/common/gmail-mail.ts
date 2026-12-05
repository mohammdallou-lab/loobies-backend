import dns from "node:dns/promises";
import nodemailer from "nodemailer";
import type { SendMailOptions } from "nodemailer";

export async function sendGmail(
  user: string,
  appPassword: string,
  message: Pick<SendMailOptions, "to" | "subject" | "text" | "replyTo">,
): Promise<void> {
  const { address } = await dns.lookup("smtp.gmail.com", { family: 4 });
  const transport = nodemailer.createTransport({
    host: address,
    port: 465,
    secure: true,
    tls: { servername: "smtp.gmail.com" },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: { user, pass: appPassword },
  });
  const result = await transport.sendMail({
    from: { name: "Loobies", address: user },
    ...message,
  });
  if (!result.accepted.length) throw new Error("Recipient not accepted");
}
