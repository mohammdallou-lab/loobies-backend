import { Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import { join, resolve, sep } from "node:path";
import { imageExtension } from "../image-content.js";

@Injectable()
export class StorageService {
  private readonly uploadRoot = resolve(process.cwd(), "uploads");

  async upload(file: Express.Multer.File, folder: string): Promise<string> {
    this.validateFolder(folder);

    const uploadDir = resolve(this.uploadRoot, folder);

    await fs.mkdir(uploadDir, { recursive: true });

    const extension = imageExtension(file.buffer);
    const storageKey = `${randomUUID()}.${extension}`;

    await fs.writeFile(join(uploadDir, storageKey), file.buffer, {
      flag: "wx",
    });

    return `${folder}/${storageKey}`;
  }

  async delete(storageKey: string): Promise<void> {
    const filePath = this.resolveStoragePath(storageKey);

    await fs.unlink(filePath).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") {
        throw error;
      }
    });
  }

  async read(storageKey: string) {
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
