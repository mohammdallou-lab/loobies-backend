import { ProductStatus } from "./enum/productStatus.enum.js";

export const PRODUCT_ACTIONS = [
  "approve",
  "hide",
  "publish",
  "archive",
  "restore",
] as const;

export type ProductAction = (typeof PRODUCT_ACTIONS)[number];

export interface ProductTransition {
  from: ProductStatus[];
  to: ProductStatus;
}

export const PRODUCT_TRANSITIONS: Record<ProductAction, ProductTransition> = {
  approve: {
    from: [ProductStatus.DRAFT],
    to: ProductStatus.ACTIVE,
  },

  hide: {
    from: [ProductStatus.ACTIVE],
    to: ProductStatus.INACTIVE,
  },

  publish: {
    from: [ProductStatus.DRAFT, ProductStatus.INACTIVE],
    to: ProductStatus.ACTIVE,
  },

  archive: {
    from: [ProductStatus.DRAFT, ProductStatus.ACTIVE, ProductStatus.INACTIVE],
    to: ProductStatus.ARCHIVED,
  },

  restore: {
    from: [ProductStatus.ARCHIVED],
    to: ProductStatus.DRAFT,
  },
};
