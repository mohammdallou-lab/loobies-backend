import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve } from "node:path";

import type {
  ProductImageStoragePort,
  UploadedProductImage,
} from "./product-image-storage.port.js";

const MAX_IMAGES = 5;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

type ImageExtension = "jpg" | "png" | "webp" | "gif";

@Injectable()
export class LocalProductImageStorageService implements ProductImageStoragePort {
  private readonly logger = new Logger(LocalProductImageStorageService.name);

  private readonly rootDirectory: string;

  constructor(private readonly configService: ConfigService) {
    const configuredDirectory =
      this.configService.get<string>(
        "PRODUCT_IMAGE_STORAGE_DIR",
        "./storage",
      ) ?? "./storage";

    this.rootDirectory = resolve(process.cwd(), configuredDirectory);
  }

  async storeProductImages(
    files: readonly UploadedProductImage[],
  ): Promise<string[]> {
    this.validateFileCount(files);

    const storedKeys: string[] = [];

    try {
      for (const file of files) {
        const extension = this.detectImageExtension(file.buffer);

        if (!extension) {
          throw new Error("Unsupported or invalid image content.");
        }

        if (
          !Buffer.isBuffer(file.buffer) ||
          file.buffer.length === 0 ||
          file.buffer.length > MAX_IMAGE_SIZE
        ) {
          throw new Error("Invalid image size.");
        }

        const storageKey = `products/${randomUUID()}.${extension}`;

        const absolutePath = this.resolveStoragePath(storageKey);

        await mkdir(dirname(absolutePath), {
          recursive: true,
        });

        await writeFile(absolutePath, file.buffer, {
          flag: "wx",
          mode: 0o640,
        });

        storedKeys.push(storageKey);
      }

      return storedKeys;
    } catch (error) {
      try {
        await this.deleteProductImages(storedKeys);
      } catch (cleanupError) {
        this.logger.error(
          "Failed to clean up partially stored product images.",
          cleanupError,
        );
      }

      throw error;
    }
  }

  async deleteProductImages(keys: readonly string[]): Promise<void> {
    const results = await Promise.allSettled(
      keys.map((key) => rm(this.resolveStoragePath(key), { force: true })),
    );

    const errors = results
      .filter(
        (result): result is PromiseRejectedResult =>
          result.status === "rejected",
      )
      .map((result) => result.reason);

    if (errors.length > 0) {
      throw new AggregateError(
        errors,
        "One or more product images could not be deleted.",
      );
    }
  }

  private validateFileCount(files: readonly UploadedProductImage[]): void {
    if (
      !Array.isArray(files) ||
      files.length < 1 ||
      files.length > MAX_IMAGES
    ) {
      throw new Error("Product must have between 1 and 5 images.");
    }
  }

  private detectImageExtension(buffer: Buffer): ImageExtension | null {
    if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
      return null;
    }

    // JPEG
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return "jpg";
    }

    // PNG
    if (
      buffer
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    ) {
      return "png";
    }

    // GIF87a / GIF89a
    const gifSignature = buffer.toString("ascii", 0, 6);

    if (gifSignature === "GIF87a" || gifSignature === "GIF89a") {
      return "gif";
    }

    // WebP
    if (
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP"
    ) {
      return "webp";
    }

    return null;
  }

  private resolveStoragePath(storageKey: string): string {
    const absolutePath = resolve(this.rootDirectory, storageKey);

    const relativePath = relative(this.rootDirectory, absolutePath);

    if (relativePath.startsWith("..") || isAbsolute(relativePath)) {
      throw new Error("Invalid product image storage key.");
    }

    return absolutePath;
  }
}
