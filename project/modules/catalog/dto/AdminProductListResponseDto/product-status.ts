import { ProductStatus } from "../../enum/productStatus.enum.js";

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
  // DRAFT -> ACTIVE
  approve: {
    from: [ProductStatus.DRAFT],
    to: ProductStatus.ACTIVE,
  },

  // ACTIVE -> INACTIVE
  hide: {
    from: [ProductStatus.ACTIVE],
    to: ProductStatus.INACTIVE,
  },

  // INACTIVE -> ACTIVE
  publish: {
    from: [ProductStatus.INACTIVE],
    to: ProductStatus.ACTIVE,
  },

  // DRAFT | ACTIVE | INACTIVE -> ARCHIVED
  archive: {
    from: [ProductStatus.DRAFT, ProductStatus.ACTIVE, ProductStatus.INACTIVE],
    to: ProductStatus.ARCHIVED,
  },

  // ARCHIVED -> DRAFT
  restore: {
    from: [ProductStatus.ARCHIVED],
    to: ProductStatus.DRAFT,
  },
};
