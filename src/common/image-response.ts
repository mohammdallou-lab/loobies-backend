import { StreamableFile } from "@nestjs/common";
import { imageExtension } from "./image-content.js";
export function imageResponse(bytes: Buffer) {
  const ext = imageExtension(bytes);
  return new StreamableFile(bytes, {
    type: ext === "jpg" ? "image/jpeg" : `image/${ext}`,
    disposition: "inline",
    length: bytes.length,
  });
}
