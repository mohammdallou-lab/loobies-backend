import type { Express } from "express";

export interface SaleRequestStorage {
  upload(file: Express.Multer.File): Promise<string>;

  delete(storageKey: string): Promise<void>;
}

export const SALE_REQUEST_STORAGE = Symbol("SALE_REQUEST_STORAGE");
