import {
  Injectable,
  NotFoundException,
  Inject,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { S3Disk, StorageFileNotFoundError } from "@nestjs/storage";
import { storageConfig } from "../storage.config.js";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import { join, resolve, sep } from "node:path";
import { imageExtension } from "../image-content.js";

@Injectable()
export class StorageService {
  private readonly uploadRoot: string;
  private readonly remote?: S3Disk;
  constructor(
    @Inject(storageConfig.KEY) config: ConfigType<typeof storageConfig>,
  ) {
    this.uploadRoot = resolve(config.root);
    if (config.driver === "s3")
      this.remote = new S3Disk({
        endpoint: config.endpoint,
        bucket: config.bucket!,
        region: config.region,
        forcePathStyle: true,
        credentials: {
          accessKeyId: config.accessKeyId!,
          secretAccessKey: config.secretAccessKey!,
        },
        timeout: "15s",
        retry: 2,
      });
  }

  async upload(file: Express.Multer.File, folder: string): Promise<string> {
    this.validateFolder(folder);

    const uploadDir = resolve(this.uploadRoot, folder);

    const extension = imageExtension(file.buffer);
    const storageKey = `${randomUUID()}.${extension}`;
    if (this.remote) {
      try {
        await this.remote.put(`${folder}/${storageKey}`, file.buffer, {
          contentType:
            extension === "jpg" ? "image/jpeg" : `image/${extension}`,
          contentLength: file.buffer.length,
          cacheControl: "private, no-store",
          signal: AbortSignal.timeout(20000),
        });
        return `${folder}/${storageKey}`;
      } catch {
        throw new ServiceUnavailableException("File storage is unavailable");
      }
    }
    await fs.mkdir(uploadDir, { recursive: true });

    await fs.writeFile(join(uploadDir, storageKey), file.buffer, {
      flag: "wx",
    });

    return `${folder}/${storageKey}`;
  }

  async delete(storageKey: string): Promise<void> {
    const filePath = this.resolveStoragePath(storageKey);
    if (this.remote) {
      try {
        await this.remote.delete(storageKey, {
          signal: AbortSignal.timeout(20000),
        });
        return;
      } catch (error) {
        if (error instanceof StorageFileNotFoundError) return;
        throw new ServiceUnavailableException("File storage is unavailable");
      }
    }

    await fs.unlink(filePath).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") {
        throw error;
      }
    });
  }

  async read(storageKey: string) {
    this.resolveStoragePath(storageKey);
    if (this.remote) {
      try {
        const file = await this.remote.get(storageKey, {
          signal: AbortSignal.timeout(20000),
        });
        if (file.size > 5 * 1024 * 1024) {
          file.body.destroy();
          throw new Error("Stored image exceeds maximum size");
        }
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const part of file.body) {
          const bytes = Buffer.from(part);
          size += bytes.length;
          if (size > 5 * 1024 * 1024) {
            file.body.destroy();
            throw new Error("Stored image exceeds maximum size");
          }
          chunks.push(bytes);
        }
        return Buffer.concat(chunks);
      } catch (error) {
        if (error instanceof StorageFileNotFoundError)
          throw new NotFoundException("Image not found");
        throw new ServiceUnavailableException("File storage is unavailable");
      }
    }
    try {
      return await fs.readFile(this.resolveStoragePath(storageKey));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT")
        throw new NotFoundException("Image not found");
      throw error;
    }
  }

  private validateFolder(folder: string): void {
    if (
      !folder ||
      folder.includes("\\") ||
      folder.startsWith("/") ||
      folder
        .split("/")
        .some((segment) => !segment || segment === "." || segment === "..")
    ) {
      throw new Error("Invalid storage folder");
    }
  }

  private resolveStoragePath(storageKey: string): string {
    if (!storageKey || storageKey.includes("\\")) {
      throw new Error("Invalid storage key");
    }

    const filePath = resolve(this.uploadRoot, storageKey);
    const expectedPrefix = `${this.uploadRoot}${sep}`;

    if (!filePath.startsWith(expectedPrefix)) {
      throw new Error("Invalid storage key");
    }

    return filePath;
  }
}
