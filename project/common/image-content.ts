import { BadRequestException } from "@nestjs/common";
export function imageExtension(buffer: Buffer): "jpg" | "png" | "webp" | "gif" {
  if (
    !Buffer.isBuffer(buffer) ||
    buffer.length === 0 ||
    buffer.length > 5 * 1024 * 1024
  )
    throw new BadRequestException("Invalid image size");
  if (
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return "png";
  if (buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return "jpg";
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  )
    return "webp";
  if (["GIF87a", "GIF89a"].includes(buffer.toString("ascii", 0, 6)))
    return "gif";
  throw new BadRequestException("Unsupported image content");
}
