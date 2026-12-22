import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  and,
  asc,
  collections,
  count,
  desc,
  eq,
  getDb,
  gte,
  ilike,
  inArray,
  lte,
  ne,
  or,
  productCollections,
  productReviews,
  products,
  productVariants,
  sql,
  type CollectionRow,
  type ProductRow,
  type ProductVariantRow,
  type VitrinaDb,
} from "@vitrina/db";
import {
  createCollectionSchema,
  createProductSchema,
  paginationQuerySchema,
  productStatusSchema,
  slugifyRu,
  updateCollectionSchema,
  updateProductSchema,
  uuidSchema,
} from "@vitrina/shared";
import {
  enforcePlanQuota,
  getClientIp,
  recordAuditLog,
  requireStoreAccess,
} from "../../lib/auth.js";
import {
  badRequest,
  conflict,
  notFound,
  parseBody,
} from "../../lib/errors.js";
import { dispatchStoreWebhooks } from "../../lib/webhooks.js";

type DbExecutor = Pick<VitrinaDb, "select" | "insert" | "update" | "delete">;

const boolQuerySchema = z.preprocess((val) => {
  if (val === undefined || val === null || val === "") return undefined;
  if (val === true || val === "true" || val === "1") return true;
  if (val === false || val === "false" || val === "0") return false;
  return val;
}, z.boolean().optional());

const catalogProductsQuerySchema = paginationQuerySchema.extend({
  status: productStatusSchema.optional(),
  collectionId: uuidSchema.optional(),
  collectionHandle: z.string().trim().max(120).optional(),
  minPriceKopecks: z.coerce.number().int().min(0).optional(),
  maxPriceKopecks: z.coerce.number().int().min(0).optional(),
  inStockOnly: boolQuerySchema,
  stock: z.enum(["all", "in_stock", "low_stock", "out_of_stock"]).optional(),
  sort: z
    .enum(["newest", "price_asc", "price_desc", "rating_desc", "title_asc"])
    .default("newest"),
});

const bulkProductsSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set_status"),
    productIds: z.array(uuidSchema).min(1, "Выберите минимум один товар").max(200),
    status: productStatusSchema,
  }),
  z.object({
    action: z.literal("adjust_price_percent"),
    productIds: z.array(uuidSchema).min(1, "Выберите минимум один товар").max(200),
    percent: z
      .number()
      .min(-90, "Снижение цены не может превышать 90%")
      .max(500, "Повышение цены не может превышать 500%"),
  }),
  z.object({
    action: z.literal("delete"),
    productIds: z.array(uuidSchema).min(1, "Выберите минимум один товар").max(200),
  }),
]);

const adjustInventorySchema = z
  .object({
    delta: z.number().int().min(-100_000).max(100_000).optional(),
    quantity: z.number().int().min(0).max(1_000_000).optional(),
    trackInventory: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.delta !== undefined ||
      data.quantity !== undefined ||
      data.trackInventory !== undefined,
    {
      message: "Укажите изменение остатка (delta), точное количество (quantity) или trackInventory",
    },
  );

const reviewsQuerySchema = paginationQuerySchema.extend({
  productId: uuidSchema.optional(),
  isPublished: boolQuerySchema,
  rating: z.coerce.number().int().min(1).max(5).optional(),
});

const updateReviewSchema = z
  .object({
    isPublished: z.boolean().optional(),
    merchantReply: z.string().trim().max(3000).nullable().optional(),
  })
  .refine(
    (data) => data.isPublished !== undefined || data.merchantReply !== undefined,
    { message: "Укажите статус публикации или ответ продавца" },
  );

async function resolveUniqueProductHandle(
  db: DbExecutor,
  storeId: string,
  title: string,
  requestedHandle?: string,
  excludeProductId?: string,
): Promise<string> {
  if (requestedHandle) {
    const clean = requestedHandle.trim().toLowerCase();
    const conditions = [
      eq(products.storeId, storeId),
      eq(products.handle, clean),
    ];
    if (excludeProductId) {
      conditions.push(ne(products.id, excludeProductId));
    }
    const [existing] = await db
      .select({ id: products.id })
      .from(products)
      .where(and(...conditions))
      .limit(1);
    if (existing) {
      throw conflict(`URL-адрес товара «${clean}» уже занят в этом магазине.`);
    }
    return clean;
  }

  let base = slugifyRu(title, 120);
  if (base.length < 2) {
    base = "tovar";
  }

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const [existing] = await db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.storeId, storeId), eq(products.handle, candidate)))
      .limit(1);
    if (!existing) {
      return candidate;
    }
  }

  return `${base.slice(0, 100)}-${Date.now().toString(36)}`;
}

async function resolveUniqueCollectionHandle(
  db: DbExecutor,
  storeId: string,
  title: string,
  requestedHandle?: string,
  excludeCollectionId?: string,
): Promise<string> {
  if (requestedHandle) {
    const clean = requestedHandle.trim().toLowerCase();
    const conditions = [
      eq(collections.storeId, storeId),
      eq(collections.handle, clean),
    ];
    if (excludeCollectionId) {
      conditions.push(ne(collections.id, excludeCollectionId));
    }
    const [existing] = await db
      .select({ id: collections.id })
      .from(collections)
      .where(and(...conditions))
      .limit(1);
    if (existing) {
      throw conflict(`Адрес коллекции «${clean}» уже используется.`);
    }
    return clean;
  }

  let base = slugifyRu(title, 100);
  if (base.length < 2) {
    base = "kollektsiya";
  }

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const [existing] = await db
      .select({ id: collections.id })
      .from(collections)
      .where(
        and(eq(collections.storeId, storeId), eq(collections.handle, candidate)),
      )
      .limit(1);
    if (!existing) {
      return candidate;
    }
  }

  return `${base.slice(0, 80)}-${Date.now().toString(36)}`;
}

async function hydrateProducts(
  db: DbExecutor,
  storeId: string,
  productRows: ProductRow[],
) {
  if (productRows.length === 0) {
    return [];
  }

  const productIds = productRows.map((p) => p.id);

  const [variantRows, collectionLinks] = await Promise.all([
    db
      .select()
      .from(productVariants)
      .where(
        and(
          eq(productVariants.storeId, storeId),
          inArray(productVariants.productId, productIds),
        ),
      )
      .orderBy(asc(productVariants.position), asc(productVariants.createdAt)),
    db
      .select({
        productId: productCollections.productId,
        collection: {
          id: collections.id,
          title: collections.title,
          handle: collections.handle,
        },
      })
      .from(productCollections)
      .innerJoin(
        collections,
        eq(productCollections.collectionId, collections.id),
      )
      .where(
        and(
          eq(productCollections.storeId, storeId),
          inArray(productCollections.productId, productIds),
        ),
      ),
  ]);

  const variantsByProduct = new Map<string, ProductVariantRow[]>();
  for (const variant of variantRows) {
    const list = variantsByProduct.get(variant.productId) ?? [];
    list.push(variant);
    variantsByProduct.set(variant.productId, list);
  }

  const collectionsByProduct = new Map<
    string,
    { id: string; title: string; handle: string }[]
  >();
  for (const link of collectionLinks) {
    const list = collectionsByProduct.get(link.productId) ?? [];
    list.push(link.collection);
    collectionsByProduct.set(link.productId, list);
  }

  return productRows.map((product) => {
    const variants = variantsByProduct.get(product.id) ?? [];
    const prodCollections = collectionsByProduct.get(product.id) ?? [];
    const totalInventory = variants.reduce(
      (sum, variant) => sum + Math.max(0, variant.inventoryQty),
      0,
    );

    return {
      ...product,
      variants,
      collections: prodCollections,
      collectionIds: prodCollections.map((c) => c.id),
      totalInventory,
    };
  });
}

async function recalculateProductRating(
  db: DbExecutor,
  storeId: string,
  productId: string,
): Promise<void> {
  const [agg] = await db
    .select({
      reviewsCount: count(),
      ratingAvg: sql<string | null>`AVG(${productReviews.rating})`,
    })
    .from(productReviews)
    .where(
      and(
        eq(productReviews.storeId, storeId),
        eq(productReviews.productId, productId),
        eq(productReviews.isPublished, true),
      ),
    );

  const reviewsCount = Number(agg?.reviewsCount ?? 0);
  const rawAvg = agg?.ratingAvg !== null && agg?.ratingAvg !== undefined
    ? Number(agg.ratingAvg)
    : 0;
  const ratingAvg = Math.round(rawAvg * 100) / 100;

  await db
    .update(products)
    .set({
      reviewsCount,
      ratingAvg,
      updatedAt: new Date(),
    })
    .where(and(eq(products.id, productId), eq(products.storeId, storeId)));
}

export async function registerCatalogRoutes(
  app: FastifyInstance,
): Promise<void> {
  // --------------------------------------------------------------------------
  // Products List
  // --------------------------------------------------------------------------
  app.get("/api/stores/:storeId/products", async (request) => {
    const { storeId } = request.params as { storeId: string };
    await requireStoreAccess(request, storeId);
    const query = parseBody(catalogProductsQuerySchema, request.query);
    const db = await getDb();

    const conditions = [eq(products.storeId, storeId)];

    if (query.status) {
      conditions.push(eq(products.status, query.status));
    }

    if (query.minPriceKopecks !== undefined) {
      conditions.push(gte(products.priceKopecks, query.minPriceKopecks));
    }

    if (query.maxPriceKopecks !== undefined) {
      conditions.push(lte(products.priceKopecks, query.maxPriceKopecks));
    }

    if (query.search && query.search.trim().length > 0) {
      const pattern = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(products.title, pattern),
          ilike(products.handle, pattern),
          ilike(products.vendor, pattern),
          ilike(products.productType, pattern),
          ilike(products.ozonProductId, pattern),
          ilike(products.ozonOfferId, pattern),
          ilike(products.wbNmId, pattern),
          ilike(products.wbVendorCode, pattern),
          sql`EXISTS (
            SELECT 1 FROM product_variants pv
            WHERE pv.product_id = ${products.id}
              AND pv.store_id = ${storeId}::uuid
              AND (pv.sku ILIKE ${pattern} OR pv.barcode ILIKE ${pattern})
          )`,
        )!,
      );
    }

    if (query.collectionId) {
      conditions.push(
        sql`EXISTS (
          SELECT 1 FROM product_collections pc
          WHERE pc.product_id = ${products.id}
            AND pc.store_id = ${storeId}::uuid
            AND pc.collection_id = ${query.collectionId}::uuid
        )`,
      );
    } else if (query.collectionHandle) {
      conditions.push(
        sql`EXISTS (
          SELECT 1 FROM product_collections pc
          INNER JOIN collections c ON c.id = pc.collection_id
          WHERE pc.product_id = ${products.id}
            AND pc.store_id = ${storeId}::uuid
            AND c.handle = ${query.collectionHandle}
        )`,
      );
    }

    const effectiveStock =
      query.stock ?? (query.inStockOnly ? "in_stock" : undefined);

    if (effectiveStock === "in_stock") {
      conditions.push(
        sql`EXISTS (
          SELECT 1 FROM product_variants pv
          WHERE pv.product_id = ${products.id}
            AND pv.store_id = ${storeId}::uuid
            AND (pv.track_inventory = false OR pv.inventory_qty > 0)
        )`,
      );
    } else if (effectiveStock === "low_stock") {
      conditions.push(
        sql`EXISTS (
          SELECT 1 FROM product_variants pv
          WHERE pv.product_id = ${products.id}
            AND pv.store_id = ${storeId}::uuid
            AND pv.track_inventory = true
            AND pv.inventory_qty > 0
            AND pv.inventory_qty <= 5
        )`,
      );
    } else if (effectiveStock === "out_of_stock") {
      conditions.push(
        sql`NOT EXISTS (
          SELECT 1 FROM product_variants pv
          WHERE pv.product_id = ${products.id}
            AND pv.store_id = ${storeId}::uuid
            AND (pv.track_inventory = false OR pv.inventory_qty > 0)
        )`,
      );
    }

    const whereClause = and(...conditions);

    let orderByClause;
    switch (query.sort) {
      case "price_asc":
        orderByClause = asc(products.priceKopecks);
        break;
      case "price_desc":
        orderByClause = desc(products.priceKopecks);
        break;
      case "rating_desc":
        orderByClause = desc(products.ratingAvg);
        break;
      case "title_asc":
        orderByClause = asc(products.title);
        break;
      case "newest":
      default:
        orderByClause = desc(products.createdAt);
        break;
    }

    const offset = (query.page - 1) * query.limit;

    const [rows, [totalRow]] = await Promise.all([
      db
        .select()
        .from(products)
        .where(whereClause)
        .orderBy(orderByClause)
        .limit(query.limit)
        .offset(offset),
      db.select({ total: count() }).from(products).where(whereClause),
    ]);

    const items = await hydrateProducts(db, storeId, rows);
    const total = Number(totalRow?.total ?? 0);

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  });

  // --------------------------------------------------------------------------
  // Create Product
  // --------------------------------------------------------------------------
  app.post("/api/stores/:storeId/products", async (request, reply) => {
    const { storeId } = request.params as { storeId: string };
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);
    const input = parseBody(createProductSchema, request.body);

    await enforcePlanQuota(storeId, "products", 1);

    // Check duplicate SKUs inside payload
    const skuSet = new Set<string>();
    for (const variant of input.variants) {
      const normalizedSku = variant.sku.trim();
      if (skuSet.has(normalizedSku)) {
        throw badRequest(
          `Дублирующийся артикул (SKU) «${normalizedSku}» в вариантах товара.`,
        );
      }
      skuSet.add(normalizedSku);
    }

    const db = await getDb();

    // Check SKU conflicts in store
    const skuList = Array.from(skuSet);
    const existingSkus = await db
      .select({ sku: productVariants.sku })
      .from(productVariants)
      .where(
        and(
          eq(productVariants.storeId, storeId),
          inArray(productVariants.sku, skuList),
        ),
      );
    if (existingSkus[0]) {
      throw conflict(
        `Артикул (SKU) «${existingSkus[0].sku}» уже используется в каталоге магазина.`,
      );
    }

    // Verify all collectionIds belong to this store
    const uniqueCollectionIds = Array.from(new Set(input.collectionIds));
    if (uniqueCollectionIds.length > 0) {
      const validCols = await db
        .select({ id: collections.id })
        .from(collections)
        .where(
          and(
            eq(collections.storeId, storeId),
            inArray(collections.id, uniqueCollectionIds),
          ),
        );
      if (validCols.length !== uniqueCollectionIds.length) {
        throw badRequest(
          "Одна или несколько указанных коллекций не найдены в этом магазине.",
        );
      }
    }

    const createdProduct = await db.transaction(async (tx) => {
      const handle = await resolveUniqueProductHandle(
        tx,
        storeId,
        input.title,
        input.handle,
      );

      const [product] = await tx
        .insert(products)
        .values({
          storeId,
          handle,
          title: input.title,
          subtitle: input.subtitle ?? null,
          description: input.description,
          status: input.status,
          productType: input.productType ?? null,
          vendor: input.vendor ?? null,
          tags: input.tags,
          images: input.images,
          options: input.options,
          attributes: input.attributes,
          priceKopecks: input.priceKopecks,
          compareAtPriceKopecks: input.compareAtPriceKopecks ?? null,
          vatCode: input.vatCode,
          ozonProductId: input.ozonProductId ?? null,
          ozonOfferId: input.ozonOfferId ?? null,
          wbNmId: input.wbNmId ?? null,
          wbVendorCode: input.wbVendorCode ?? null,
          yandexMarketOfferId: input.yandexMarketOfferId ?? null,
          seoTitle: input.seoTitle ?? null,
          seoDescription: input.seoDescription ?? null,
        })
        .returning();

      if (!product) {
        throw new Error("Не удалось создать товар.");
      }

      const hasExplicitDefault = input.variants.some((v) => v.isDefault);
      let defaultAssigned = false;

      await tx.insert(productVariants).values(
        input.variants.map((variant, idx) => {
          let isDefault = false;
          if (hasExplicitDefault) {
            if (variant.isDefault && !defaultAssigned) {
              isDefault = true;
              defaultAssigned = true;
            }
          } else if (idx === 0) {
            isDefault = true;
          }

          return {
            storeId,
            productId: product.id,
            title: variant.title,
            sku: variant.sku.trim(),
            barcode: variant.barcode ?? null,
            optionValues: variant.optionValues,
            priceKopecks: variant.priceKopecks,
            compareAtPriceKopecks: variant.compareAtPriceKopecks ?? null,
            costKopecks: variant.costKopecks ?? null,
            inventoryQty: variant.inventoryQty,
            trackInventory: variant.trackInventory,
            weightGrams: variant.weightGrams,
            lengthMm: variant.lengthMm,
            widthMm: variant.widthMm,
            heightMm: variant.heightMm,
            imageUrl: variant.imageUrl ?? null,
            ozonSku: variant.ozonSku ?? null,
            wbChrtId: variant.wbChrtId ?? null,
            position: variant.position ?? idx,
            isDefault,
          };
        }),
      );

      if (uniqueCollectionIds.length > 0) {
        await tx.insert(productCollections).values(
          uniqueCollectionIds.map((collectionId, idx) => ({
            storeId,
            productId: product.id,
            collectionId,
            position: idx,
          })),
        );
      }

      return product;
    });

    const [hydrated] = await hydrateProducts(db, storeId, [createdProduct]);

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "product.created",
      entityType: "product",
      entityId: createdProduct.id,
      metadata: {
        title: createdProduct.title,
        handle: createdProduct.handle,
        variantsCount: input.variants.length,
      },
      ipAddress: getClientIp(request),
    });

    void dispatchStoreWebhooks(storeId, "product.updated", {
      action: "created",
      productId: createdProduct.id,
      title: createdProduct.title,
      handle: createdProduct.handle,
    });

    return reply.status(201).send({ product: hydrated });
  });

  // --------------------------------------------------------------------------
  // Bulk Product Operations
  // --------------------------------------------------------------------------
  app.post("/api/stores/:storeId/products/bulk", async (request) => {
    const { storeId } = request.params as { storeId: string };
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);
    const input = parseBody(bulkProductsSchema, request.body);
    const db = await getDb();

    const uniqueIds = Array.from(new Set(input.productIds));
    let affectedCount = 0;

    if (input.action === "set_status") {
      const updated = await db
        .update(products)
        .set({ status: input.status, updatedAt: new Date() })
        .where(
          and(eq(products.storeId, storeId), inArray(products.id, uniqueIds)),
        )
        .returning({ id: products.id });
      affectedCount = updated.length;
    } else if (input.action === "adjust_price_percent") {
      const multiplier = 1 + input.percent / 100;
      const now = new Date();

      affectedCount = await db.transaction(async (tx) => {
        const targetProducts = await tx
          .select({ id: products.id, priceKopecks: products.priceKopecks })
          .from(products)
          .where(
            and(eq(products.storeId, storeId), inArray(products.id, uniqueIds)),
          );

        for (const prod of targetProducts) {
          const nextPrice = Math.max(100, Math.round(prod.priceKopecks * multiplier));
          await tx
            .update(products)
            .set({ priceKopecks: nextPrice, updatedAt: now })
            .where(and(eq(products.id, prod.id), eq(products.storeId, storeId)));
        }

        const targetVariants = await tx
          .select({
            id: productVariants.id,
            priceKopecks: productVariants.priceKopecks,
          })
          .from(productVariants)
          .where(
            and(
              eq(productVariants.storeId, storeId),
              inArray(productVariants.productId, uniqueIds),
            ),
          );

        for (const variant of targetVariants) {
          const nextPrice = Math.max(
            100,
            Math.round(variant.priceKopecks * multiplier),
          );
          await tx
            .update(productVariants)
            .set({ priceKopecks: nextPrice, updatedAt: now })
            .where(
              and(
                eq(productVariants.id, variant.id),
                eq(productVariants.storeId, storeId),
              ),
            );
        }

        return targetProducts.length;
      });
    } else if (input.action === "delete") {
      const deleted = await db
        .delete(products)
        .where(
          and(eq(products.storeId, storeId), inArray(products.id, uniqueIds)),
        )
        .returning({ id: products.id });
      affectedCount = deleted.length;
    }

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: `products.bulk_${input.action}`,
      entityType: "product",
      metadata: {
        action: input.action,
        requestedCount: uniqueIds.length,
        affectedCount,
        ...(input.action === "set_status" ? { status: input.status } : {}),
        ...(input.action === "adjust_price_percent"
          ? { percent: input.percent }
          : {}),
      },
      ipAddress: getClientIp(request),
    });

    return {
      ok: true,
      action: input.action,
      affectedCount,
    };
  });

  // --------------------------------------------------------------------------
  // Single Product Get / Update / Delete
  // --------------------------------------------------------------------------
  app.get("/api/stores/:storeId/products/:productId", async (request) => {
    const { storeId, productId } = request.params as {
      storeId: string;
      productId: string;
    };
    await requireStoreAccess(request, storeId);
    if (!uuidSchema.safeParse(productId).success) {
      throw badRequest("Некорректный идентификатор товара.");
    }

    const db = await getDb();
    const [product] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, productId), eq(products.storeId, storeId)))
      .limit(1);

    if (!product) {
      throw notFound("Товар не найден.");
    }

    const [hydrated] = await hydrateProducts(db, storeId, [product]);
    return { product: hydrated };
  });

  app.patch("/api/stores/:storeId/products/:productId", async (request) => {
    const { storeId, productId } = request.params as {
      storeId: string;
      productId: string;
    };
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);
    if (!uuidSchema.safeParse(productId).success) {
      throw badRequest("Некорректный идентификатор товара.");
    }

    const input = parseBody(updateProductSchema, request.body);
    const db = await getDb();

    const [existing] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, productId), eq(products.storeId, storeId)))
      .limit(1);

    if (!existing) {
      throw notFound("Товар не найден.");
    }

    // Validate incoming variants SKUs if provided
    if (input.variants !== undefined) {
      if (input.variants.length === 0) {
        throw badRequest("У товара должен быть минимум один вариант.");
      }
      const skuSet = new Set<string>();
      for (const variant of input.variants) {
        const cleanSku = variant.sku.trim();
        if (skuSet.has(cleanSku)) {
          throw badRequest(
            `Дублирующийся артикул (SKU) «${cleanSku}» в списке вариантов.`,
          );
        }
        skuSet.add(cleanSku);
      }

      const conflicting = await db
        .select({ sku: productVariants.sku })
        .from(productVariants)
        .where(
          and(
            eq(productVariants.storeId, storeId),
            ne(productVariants.productId, productId),
            inArray(productVariants.sku, Array.from(skuSet)),
          ),
        );
      if (conflicting[0]) {
        throw conflict(
          `Артикул (SKU) «${conflicting[0].sku}» уже занят другим товаром.`,
        );
      }
    }

    // Validate collectionIds belong to store if provided
    if (input.collectionIds !== undefined && input.collectionIds.length > 0) {
      const uniqueColIds = Array.from(new Set(input.collectionIds));
      const validCols = await db
        .select({ id: collections.id })
        .from(collections)
        .where(
          and(
            eq(collections.storeId, storeId),
            inArray(collections.id, uniqueColIds),
          ),
        );
      if (validCols.length !== uniqueColIds.length) {
        throw badRequest(
          "Одна или несколько указанных коллекций не найдены в этом магазине.",
        );
      }
    }

    const updatedProduct = await db.transaction(async (tx) => {
      const now = new Date();
      let nextHandle = existing.handle;
      if (input.handle !== undefined && input.handle !== existing.handle) {
        nextHandle = await resolveUniqueProductHandle(
          tx,
          storeId,
          input.title ?? existing.title,
          input.handle,
          productId,
        );
      }

      const [updated] = await tx
        .update(products)
        .set({
          handle: nextHandle,
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.subtitle !== undefined ? { subtitle: input.subtitle } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.productType !== undefined
            ? { productType: input.productType }
            : {}),
          ...(input.vendor !== undefined ? { vendor: input.vendor } : {}),
          ...(input.tags !== undefined ? { tags: input.tags } : {}),
          ...(input.images !== undefined ? { images: input.images } : {}),
          ...(input.options !== undefined ? { options: input.options } : {}),
          ...(input.attributes !== undefined
            ? { attributes: input.attributes }
            : {}),
          ...(input.priceKopecks !== undefined
            ? { priceKopecks: input.priceKopecks }
            : {}),
          ...(input.compareAtPriceKopecks !== undefined
            ? { compareAtPriceKopecks: input.compareAtPriceKopecks }
            : {}),
          ...(input.vatCode !== undefined ? { vatCode: input.vatCode } : {}),
          ...(input.ozonProductId !== undefined
            ? { ozonProductId: input.ozonProductId }
            : {}),
          ...(input.ozonOfferId !== undefined
            ? { ozonOfferId: input.ozonOfferId }
            : {}),
          ...(input.wbNmId !== undefined ? { wbNmId: input.wbNmId } : {}),
          ...(input.wbVendorCode !== undefined
            ? { wbVendorCode: input.wbVendorCode }
            : {}),
          ...(input.yandexMarketOfferId !== undefined
            ? { yandexMarketOfferId: input.yandexMarketOfferId }
            : {}),
          ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
          ...(input.seoDescription !== undefined
            ? { seoDescription: input.seoDescription }
            : {}),
          updatedAt: now,
        })
        .where(and(eq(products.id, productId), eq(products.storeId, storeId)))
        .returning();

      if (!updated) {
        throw notFound("Товар не найден.");
      }

      if (input.variants !== undefined) {
        const existingVariants = await tx
          .select()
          .from(productVariants)
          .where(
            and(
              eq(productVariants.storeId, storeId),
              eq(productVariants.productId, productId),
            ),
          );
        const existingIds = new Set(existingVariants.map((v) => v.id));

        const incomingWithExistingId = input.variants.filter(
          (v) => v.id && existingIds.has(v.id),
        );
        const keepIds = new Set(
          incomingWithExistingId.map((v) => v.id as string),
        );
        const removeIds = existingVariants
          .map((v) => v.id)
          .filter((id) => !keepIds.has(id));

        // Delete removed variants first to free their SKUs
        if (removeIds.length > 0) {
          await tx
            .delete(productVariants)
            .where(
              and(
                eq(productVariants.storeId, storeId),
                inArray(productVariants.id, removeIds),
              ),
            );
        }

        // Temporarily free SKUs on kept variants to safely allow SKU swaps within same product
        for (const keptId of keepIds) {
          await tx
            .update(productVariants)
            .set({ sku: `__tmp_${keptId.slice(0, 8)}_${Date.now()}` })
            .where(
              and(
                eq(productVariants.id, keptId),
                eq(productVariants.storeId, storeId),
              ),
            );
        }

        const hasExplicitDefault = input.variants.some((v) => v.isDefault);
        let defaultAssigned = false;

        for (let idx = 0; idx < input.variants.length; idx += 1) {
          const variant = input.variants[idx]!;
          let isDefault = false;
          if (hasExplicitDefault) {
            if (variant.isDefault && !defaultAssigned) {
              isDefault = true;
              defaultAssigned = true;
            }
          } else if (idx === 0) {
            isDefault = true;
          }

          if (variant.id && existingIds.has(variant.id)) {
            await tx
              .update(productVariants)
              .set({
                title: variant.title,
                sku: variant.sku.trim(),
                barcode: variant.barcode ?? null,
                optionValues: variant.optionValues,
                priceKopecks: variant.priceKopecks,
                compareAtPriceKopecks: variant.compareAtPriceKopecks ?? null,
                costKopecks: variant.costKopecks ?? null,
                inventoryQty: variant.inventoryQty,
                trackInventory: variant.trackInventory,
                weightGrams: variant.weightGrams,
                lengthMm: variant.lengthMm,
                widthMm: variant.widthMm,
                heightMm: variant.heightMm,
                imageUrl: variant.imageUrl ?? null,
                ozonSku: variant.ozonSku ?? null,
                wbChrtId: variant.wbChrtId ?? null,
                position: variant.position ?? idx,
                isDefault,
                updatedAt: now,
              })
              .where(
                and(
                  eq(productVariants.id, variant.id),
                  eq(productVariants.storeId, storeId),
                ),
              );
          } else {
            await tx.insert(productVariants).values({
              storeId,
              productId,
              title: variant.title,
              sku: variant.sku.trim(),
              barcode: variant.barcode ?? null,
              optionValues: variant.optionValues,
              priceKopecks: variant.priceKopecks,
              compareAtPriceKopecks: variant.compareAtPriceKopecks ?? null,
              costKopecks: variant.costKopecks ?? null,
              inventoryQty: variant.inventoryQty,
              trackInventory: variant.trackInventory,
              weightGrams: variant.weightGrams,
              lengthMm: variant.lengthMm,
              widthMm: variant.widthMm,
              heightMm: variant.heightMm,
              imageUrl: variant.imageUrl ?? null,
              ozonSku: variant.ozonSku ?? null,
              wbChrtId: variant.wbChrtId ?? null,
              position: variant.position ?? idx,
              isDefault,
            });
          }
        }
      }

      if (input.collectionIds !== undefined) {
        await tx
          .delete(productCollections)
          .where(
            and(
              eq(productCollections.storeId, storeId),
              eq(productCollections.productId, productId),
            ),
          );

        const uniqueColIds = Array.from(new Set(input.collectionIds));
        if (uniqueColIds.length > 0) {
          await tx.insert(productCollections).values(
            uniqueColIds.map((collectionId, idx) => ({
              storeId,
              productId,
              collectionId,
              position: idx,
            })),
          );
        }
      }

      return updated;
    });

    const [hydrated] = await hydrateProducts(db, storeId, [updatedProduct]);

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "product.updated",
      entityType: "product",
      entityId: productId,
      metadata: { updatedFields: Object.keys(input) },
      ipAddress: getClientIp(request),
    });

    void dispatchStoreWebhooks(storeId, "product.updated", {
      action: "updated",
      productId,
      title: updatedProduct.title,
    });

    return { product: hydrated };
  });

  app.delete("/api/stores/:storeId/products/:productId", async (request) => {
    const { storeId, productId } = request.params as {
      storeId: string;
      productId: string;
    };
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);
    if (!uuidSchema.safeParse(productId).success) {
      throw badRequest("Некорректный идентификатор товара.");
    }

    const db = await getDb();
    const [deleted] = await db
      .delete(products)
      .where(and(eq(products.id, productId), eq(products.storeId, storeId)))
      .returning({ id: products.id, title: products.title });

    if (!deleted) {
      throw notFound("Товар не найден.");
    }

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "product.deleted",
      entityType: "product",
      entityId: productId,
      metadata: { title: deleted.title },
      ipAddress: getClientIp(request),
    });

    return { ok: true, id: deleted.id };
  });

  // --------------------------------------------------------------------------
  // Variant Inventory Adjustment
  // --------------------------------------------------------------------------
  app.patch(
    "/api/stores/:storeId/variants/:variantId/inventory",
    async (request) => {
      const { storeId, variantId } = request.params as {
        storeId: string;
        variantId: string;
      };
      const { auth } = await requireStoreAccess(request, storeId, [
        "owner",
        "admin",
        "manager",
        "fulfillment",
      ]);
      if (!uuidSchema.safeParse(variantId).success) {
        throw badRequest("Некорректный идентификатор варианта товара.");
      }

      const input = parseBody(adjustInventorySchema, request.body);
      const db = await getDb();

      const [variant] = await db
        .select()
        .from(productVariants)
        .where(
          and(
            eq(productVariants.id, variantId),
            eq(productVariants.storeId, storeId),
          ),
        )
        .limit(1);

      if (!variant) {
        throw notFound("Вариант товара не найден.");
      }

      const nextQty =
        input.quantity !== undefined
          ? input.quantity
          : input.delta !== undefined
            ? Math.max(0, variant.inventoryQty + input.delta)
            : variant.inventoryQty;

      const nextTrack = input.trackInventory ?? variant.trackInventory;

      const [updated] = await db
        .update(productVariants)
        .set({
          inventoryQty: nextQty,
          trackInventory: nextTrack,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(productVariants.id, variantId),
            eq(productVariants.storeId, storeId),
          ),
        )
        .returning();

      await recordAuditLog({
        storeId,
        actorUserId: auth.userId,
        actorEmail: auth.email,
        action: "variant.inventory_updated",
        entityType: "product_variant",
        entityId: variantId,
        metadata: {
          sku: variant.sku,
          previousQty: variant.inventoryQty,
          nextQty,
        },
        ipAddress: getClientIp(request),
      });

      if (nextTrack && nextQty <= 5) {
        void dispatchStoreWebhooks(storeId, "inventory.low", {
          variantId,
          productId: variant.productId,
          sku: variant.sku,
          inventoryQty: nextQty,
        });
      }

      return { variant: updated };
    },
  );

  // --------------------------------------------------------------------------
  // Collections
  // --------------------------------------------------------------------------
  app.get("/api/stores/:storeId/collections", async (request) => {
    const { storeId } = request.params as { storeId: string };
    await requireStoreAccess(request, storeId);
    const db = await getDb();

    const rows: CollectionRow[] = await db
      .select()
      .from(collections)
      .where(eq(collections.storeId, storeId))
      .orderBy(asc(collections.sortOrder), asc(collections.createdAt));

    const counts = await db
      .select({
        collectionId: productCollections.collectionId,
        total: count(),
      })
      .from(productCollections)
      .where(eq(productCollections.storeId, storeId))
      .groupBy(productCollections.collectionId);

    const countMap = new Map(
      counts.map((row) => [row.collectionId, Number(row.total)]),
    );

    return {
      items: rows.map((col) => ({
        ...col,
        productsCount: countMap.get(col.id) ?? 0,
      })),
    };
  });

  app.post("/api/stores/:storeId/collections", async (request, reply) => {
    const { storeId } = request.params as { storeId: string };
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);
    const input = parseBody(createCollectionSchema, request.body);
    const db = await getDb();

    const handle = await resolveUniqueCollectionHandle(
      db,
      storeId,
      input.title,
      input.handle,
    );

    const [created] = await db
      .insert(collections)
      .values({
        storeId,
        handle,
        title: input.title,
        description: input.description ?? null,
        imageUrl: input.imageUrl ?? null,
        sortOrder: input.sortOrder,
        isPublished: input.isPublished,
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
      })
      .returning();

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "collection.created",
      entityType: "collection",
      entityId: created?.id ?? null,
      metadata: { title: input.title, handle },
      ipAddress: getClientIp(request),
    });

    return reply.status(201).send({
      collection: created ? { ...created, productsCount: 0 } : null,
    });
  });

  app.patch(
    "/api/stores/:storeId/collections/:collectionId",
    async (request) => {
      const { storeId, collectionId } = request.params as {
        storeId: string;
        collectionId: string;
      };
      const { auth } = await requireStoreAccess(request, storeId, [
        "owner",
        "admin",
        "manager",
      ]);
      if (!uuidSchema.safeParse(collectionId).success) {
        throw badRequest("Некорректный идентификатор коллекции.");
      }

      const input = parseBody(updateCollectionSchema, request.body);
      const db = await getDb();

      const [existing] = await db
        .select()
        .from(collections)
        .where(
          and(
            eq(collections.id, collectionId),
            eq(collections.storeId, storeId),
          ),
        )
        .limit(1);

      if (!existing) {
        throw notFound("Коллекция не найдена.");
      }

      let nextHandle = existing.handle;
      if (input.handle !== undefined && input.handle !== existing.handle) {
        nextHandle = await resolveUniqueCollectionHandle(
          db,
          storeId,
          input.title ?? existing.title,
          input.handle,
          collectionId,
        );
      }

      const [updated] = await db
        .update(collections)
        .set({
          handle: nextHandle,
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
          ...(input.sortOrder !== undefined
            ? { sortOrder: input.sortOrder }
            : {}),
          ...(input.isPublished !== undefined
            ? { isPublished: input.isPublished }
            : {}),
          ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
          ...(input.seoDescription !== undefined
            ? { seoDescription: input.seoDescription }
            : {}),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(collections.id, collectionId),
            eq(collections.storeId, storeId),
          ),
        )
        .returning();

      await recordAuditLog({
        storeId,
        actorUserId: auth.userId,
        actorEmail: auth.email,
        action: "collection.updated",
        entityType: "collection",
        entityId: collectionId,
        metadata: { handle: nextHandle },
        ipAddress: getClientIp(request),
      });

      return { collection: updated };
    },
  );

  app.delete(
    "/api/stores/:storeId/collections/:collectionId",
    async (request) => {
      const { storeId, collectionId } = request.params as {
        storeId: string;
        collectionId: string;
      };
      const { auth } = await requireStoreAccess(request, storeId, [
        "owner",
        "admin",
        "manager",
      ]);
      if (!uuidSchema.safeParse(collectionId).success) {
        throw badRequest("Некорректный идентификатор коллекции.");
      }

      const db = await getDb();
      const [deleted] = await db
        .delete(collections)
        .where(
          and(
            eq(collections.id, collectionId),
            eq(collections.storeId, storeId),
          ),
        )
        .returning({ id: collections.id, title: collections.title });

      if (!deleted) {
        throw notFound("Коллекция не найдена.");
      }

      await recordAuditLog({
        storeId,
        actorUserId: auth.userId,
        actorEmail: auth.email,
        action: "collection.deleted",
        entityType: "collection",
        entityId: collectionId,
        metadata: { title: deleted.title },
        ipAddress: getClientIp(request),
      });

      return { ok: true, id: deleted.id };
    },
  );

  // --------------------------------------------------------------------------
  // Product Reviews Moderation
  // --------------------------------------------------------------------------
  app.get("/api/stores/:storeId/reviews", async (request) => {
    const { storeId } = request.params as { storeId: string };
    await requireStoreAccess(request, storeId);
    const query = parseBody(reviewsQuerySchema, request.query);
    const db = await getDb();

    const conditions = [eq(productReviews.storeId, storeId)];
    if (query.productId) {
      conditions.push(eq(productReviews.productId, query.productId));
    }
    if (query.isPublished !== undefined) {
      conditions.push(eq(productReviews.isPublished, query.isPublished));
    }
    if (query.rating !== undefined) {
      conditions.push(eq(productReviews.rating, query.rating));
    }
    if (query.search && query.search.trim().length > 0) {
      const pattern = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(productReviews.authorName, pattern),
          ilike(productReviews.body, pattern),
          ilike(productReviews.title, pattern),
        )!,
      );
    }

    const whereClause = and(...conditions);
    const offset = (query.page - 1) * query.limit;

    const [rows, [totalRow]] = await Promise.all([
      db
        .select({
          review: productReviews,
          productTitle: products.title,
          productHandle: products.handle,
        })
        .from(productReviews)
        .innerJoin(products, eq(productReviews.productId, products.id))
        .where(whereClause)
        .orderBy(desc(productReviews.createdAt))
        .limit(query.limit)
        .offset(offset),
      db.select({ total: count() }).from(productReviews).where(whereClause),
    ]);

    const total = Number(totalRow?.total ?? 0);

    return {
      items: rows.map((row) => ({
        ...row.review,
        productTitle: row.productTitle,
        productHandle: row.productHandle,
      })),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  });

  app.patch("/api/stores/:storeId/reviews/:reviewId", async (request) => {
    const { storeId, reviewId } = request.params as {
      storeId: string;
      reviewId: string;
    };
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);
    if (!uuidSchema.safeParse(reviewId).success) {
      throw badRequest("Некорректный идентификатор отзыва.");
    }

    const input = parseBody(updateReviewSchema, request.body);
    const db = await getDb();

    const [existing] = await db
      .select()
      .from(productReviews)
      .where(
        and(eq(productReviews.id, reviewId), eq(productReviews.storeId, storeId)),
      )
      .limit(1);

    if (!existing) {
      throw notFound("Отзыв не найден.");
    }

    const now = new Date();
    const replyUpdate =
      input.merchantReply !== undefined
        ? {
            merchantReply:
              input.merchantReply && input.merchantReply.trim().length > 0
                ? input.merchantReply.trim()
                : null,
            repliedAt:
              input.merchantReply && input.merchantReply.trim().length > 0
                ? now
                : null,
          }
        : {};

    const [updated] = await db
      .update(productReviews)
      .set({
        ...(input.isPublished !== undefined
          ? { isPublished: input.isPublished }
          : {}),
        ...replyUpdate,
        updatedAt: now,
      })
      .where(
        and(eq(productReviews.id, reviewId), eq(productReviews.storeId, storeId)),
      )
      .returning();

    await recalculateProductRating(db, storeId, existing.productId);

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "review.moderated",
      entityType: "product_review",
      entityId: reviewId,
      metadata: {
        isPublished: updated?.isPublished,
        hasReply: Boolean(updated?.merchantReply),
      },
      ipAddress: getClientIp(request),
    });

    return { review: updated };
  });

  app.delete("/api/stores/:storeId/reviews/:reviewId", async (request) => {
    const { storeId, reviewId } = request.params as {
      storeId: string;
      reviewId: string;
    };
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);
    if (!uuidSchema.safeParse(reviewId).success) {
      throw badRequest("Некорректный идентификатор отзыва.");
    }

    const db = await getDb();
    const [deleted] = await db
      .delete(productReviews)
      .where(
        and(eq(productReviews.id, reviewId), eq(productReviews.storeId, storeId)),
      )
      .returning({
        id: productReviews.id,
        productId: productReviews.productId,
      });

    if (!deleted) {
      throw notFound("Отзыв не найден.");
    }

    await recalculateProductRating(db, storeId, deleted.productId);

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "review.deleted",
      entityType: "product_review",
      entityId: reviewId,
      metadata: { productId: deleted.productId },
      ipAddress: getClientIp(request),
    });

    return { ok: true, id: deleted.id };
  });
}
