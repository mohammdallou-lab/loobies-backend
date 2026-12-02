import { registerAs } from "@nestjs/config";
export const storageConfig = registerAs("storage", () => ({
  driver: process.env.STORAGE_DRIVER ?? "local",
  root: process.env.STORAGE_ROOT ?? "uploads",
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION ?? "eu-central-1",
  bucket: process.env.S3_BUCKET,
  accessKeyId: process.env.S3_ACCESS_KEY_ID,
  secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
}));
