export interface UploadedProductImage {
  buffer: Buffer;
}

export interface ProductImageStoragePort {
  storeProductImages(files: readonly UploadedProductImage[]): Promise<string[]>;

  deleteProductImages(keys: readonly string[]): Promise<void>;
}

export const PRODUCT_IMAGE_STORAGE = Symbol("PRODUCT_IMAGE_STORAGE");
