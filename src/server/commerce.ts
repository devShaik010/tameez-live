import { createHash } from "node:crypto";
import { z } from "zod";
import type { PoolClient, QueryResultRow } from "pg";
import { db, transaction } from "./db";
import { ApiError } from "./http";

export type Actor = { id: string; role: string };
type Executor = Pick<PoolClient, "query">;
const integer = z.number().int().min(0).max(100_000_000);
const id = z.string().min(1).max(100);
const text = (max = 300) => z.string().trim().min(1).max(max);
export const addressSchema = z
  .object({
    name: text(120),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9 ()-]{7,20}$/),
    line1: text(250),
    line2: z.string().trim().max(250).default(""),
    city: text(100),
    state: text(100),
    postalCode: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9 -]{3,12}$/),
    country: z.literal("IN").default("IN"),
    isDefault: z.boolean().default(false),
  })
  .strict();
export const addressPatchSchema = z
  .object({
    ...addressSchema.shape,
    line2: z.string().trim().max(250),
    country: z.literal("IN"),
    isDefault: z.boolean(),
  })
  .partial()
  .strict()
  .refine((x) => Object.keys(x).length > 0, "Provide an address change");
const variantSchema = z
  .object({
    id: id.optional(),
    sku: text(100),
    size: text(40),
    color: text(80),
    colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    stock: integer.max(1_000_000),
    lowStockThreshold: integer.max(100000).default(5),
    active: z.boolean().default(true),
  })
  .strict();
const media = z
  .string()
  .max(2000)
  .refine(
    (v) => (v.startsWith("/") && !v.startsWith("//")) || /^https:\/\//.test(v),
    "Use a local path or HTTPS URL",
  );
export const productSchema = z
  .object({
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(150),
    name: text(180),
    description: text(10000),
    category: text(80),
    sport: text(80),
    pricePaise: integer,
    compareAtPaise: integer.nullable().optional(),
    image: media,
    images: z.array(media).min(1).max(20),
    features: z.array(text(500)).max(30),
    featured: z.boolean().default(false),
    active: z.boolean().default(true),
    variants: z.array(variantSchema).min(1).max(100),
  })
  .strict();
export const productPatchSchema = z
  .object({
    ...productSchema.shape,
    featured: z.boolean(),
    active: z.boolean(),
  })
  .partial()
  .strict()
  .refine((x) => Object.keys(x).length > 0, "Provide a product change");
const baseOrderSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            productId: id,
            size: text(40),
            color: text(80),
            quantity: z.number().int().min(1).max(20),
          })
          .strict(),
      )
      .min(1)
      .max(50),
    addressId: id.optional(),
    shippingAddress: addressSchema.omit({ isDefault: true }).optional(),
    note: z.string().trim().max(2000).default(""),
    idempotencyKey: z.string().min(8).max(120),
    expectedTotalPaise: integer.optional(),
  })
  .strict();
export const orderSchema = baseOrderSchema.refine(
  (x) => !!x.addressId !== !!x.shippingAddress,
  { message: "Provide exactly one shipping address or addressId" },
);
export const orderPatchSchema = z
  .object({
    status: z
      .enum([
        "pending",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
      ])
      .optional(),
    trackingNumber: z.string().trim().max(120).optional(),
    carrier: z.string().trim().max(120).optional(),
    note: z.string().trim().max(2000).optional(),
  })
  .strict()
  .refine((x) => Object.keys(x).length > 0, "Provide a change");
export const inventorySchema = z
  .object({
    variantId: id,
    delta: z
      .number()
      .int()
      .min(-1000000)
      .max(1000000)
      .refine((x) => x !== 0),
    reason: text(500),
    reference: z.string().trim().max(200).default(""),
  })
  .strict();
export const paymentSchema = z
  .object({ action: z.enum(["mark_paid", "refund"]), note: text(2000) })
  .strict();
export const ledgerSchema = z
  .object({
    type: z.enum(["credit", "debit"]),
    amountPaise: integer.min(1),
    category: text(100),
    note: text(2000),
  })
  .strict();
export const newsletterSchema = z
  .object({
    email: z
      .email()
      .max(254)
      .transform((x) => x.toLowerCase()),
  })
  .strict();
export const wishlistSchema = z.object({ productId: id }).strict();
export const customerPatchSchema = z.object({ isActive: z.boolean() }).strict();
export function pagination(url: URL) {
  const result = z
    .object({
      page: z.coerce.number().int().min(1).max(100000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(20),
    })
    .safeParse({
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
    });
  if (!result.success) throw new ApiError(400, "Invalid pagination");
  const s = result.data;
  return { ...s, offset: (s.page - 1) * s.pageSize };
}

const productJson = `jsonb_build_object('id',p.id,'slug',p.slug,'name',p.name,'description',p.description,'category',p.category,'sport',p.sport,'pricePaise',p.price_paise,'compareAtPaise',p.compare_at_paise,'image',p.image,'images',p.images,'features',p.features,'featured',p.is_featured,'active',p.is_active,'variants',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',v.id,'productId',v.product_id,'sku',v.sku,'size',v.size,'color',v.color,'colorHex',v.color_hex,'stock',v.stock,'lowStockThreshold',v.low_stock_threshold,'active',v.is_active) ORDER BY v.sku) FROM variants v WHERE v.product_id=p.id AND ($1::boolean OR v.is_active)), '[]'::jsonb))`;
const orderJson = `jsonb_build_object('id',o.id,'orderNumber',o.order_number,'userId',o.user_id,'status',o.status,'paymentStatus',o.payment_status,'subtotalPaise',o.subtotal_paise,'shippingPaise',o.shipping_paise,'totalPaise',o.total_paise,'shippingAddress',o.shipping_address,'customerNote',o.customer_note,'trackingNumber',o.tracking_number,'carrier',o.carrier,'createdAt',o.created_at,'updatedAt',o.updated_at,'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',i.id,'productId',i.product_id,'variantId',i.variant_id,'name',i.name,'sku',i.sku,'size',i.size,'color',i.color,'image',i.image,'quantity',i.quantity,'unitPricePaise',i.unit_price_paise,'totalPaise',i.total_paise) ORDER BY i.id) FROM order_items i WHERE i.order_id=o.id),'[]'::jsonb),'events',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',e.id,'status',e.status,'note',e.note,'createdAt',e.created_at) ORDER BY e.created_at,e.id) FROM order_events e WHERE e.order_id=o.id),'[]'::jsonb))`;
async function audit(
  c: Executor,
  actorId: string,
  action: string,
  entityType: string,
  entityId: string,
  metadata: unknown = {},
) {
  await c.query(
    "INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES($1,$2,$3,$4,$5::jsonb)",
    [actorId, action, entityType, entityId, JSON.stringify(metadata)],
  );
}
async function queueOrderMail(c: Executor, orderId: string, heading: string) {
  const r = await c.query(
    "SELECT o.order_number,o.status,o.payment_status,o.total_paise,o.tracking_number,o.carrier,u.email FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=$1",
    [orderId],
  );
  if (!r.rowCount) return;
  const o = r.rows[0];
  const amount = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(o.total_paise / 100);
  const base = process.env.APP_URL || "http://localhost:3000";
  const body = `${heading}\nOrder: ${o.order_number}\nStatus: ${o.status}\nTotal: ${amount}\nPayment status: ${o.payment_status}\n${o.tracking_number ? `Carrier: ${o.carrier}\nTracking: ${o.tracking_number}\n` : ""}View your order: ${base}/account/orders/${orderId}\nNo online payment is taken by this store yet. Payment and courier booking are managed separately.`;
  await c.query(
    "INSERT INTO mail_outbox(recipient,subject,body,expires_at) VALUES($1,$2,$3,now()+interval '7 days')",
    [o.email, `${heading} · ${o.order_number}`, body],
  );
}
function missing(message = "Not found"): never {
  throw new ApiError(404, message);
}
export async function listProducts(url: URL, admin = false) {
  const pg = pagination(url);
  const search = (url.searchParams.get("search") || "").slice(0, 200);
  const category = url.searchParams.get("category") || "";
  const ids = (url.searchParams.get("ids") || "").split(",").filter(Boolean);
  if (ids.length > 100 || ids.some((x) => x.length > 100))
    throw new ApiError(400, "Maximum 100 product IDs");
  const where = `($1::boolean OR p.is_active) AND ($2='' OR p.name ILIKE '%'||$2||'%' OR p.slug ILIKE '%'||$2||'%') AND ($3='' OR p.category=$3) AND (cardinality($4::text[])=0 OR p.id=ANY($4::text[]))`;
  const values = [admin, search, category, ids];
  const [rows, total] = await Promise.all([
    db.query(
      `SELECT ${productJson} AS data FROM products p WHERE ${where} ORDER BY p.is_featured DESC,p.created_at DESC,p.id LIMIT $5 OFFSET $6`,
      [...values, pg.pageSize, pg.offset],
    ),
    db.query(`SELECT count(*) FROM products p WHERE ${where}`, values),
  ]);
  return {
    items: rows.rows.map((r) => r.data),
    total: Number(total.rows[0].count),
    page: pg.page,
    pageSize: pg.pageSize,
  };
}

export async function getProduct(
  slug: string,
  admin = false,
  c: Executor = db,
) {
  const r = await c.query(
    `SELECT ${productJson} AS data FROM products p WHERE p.slug=$2 AND ($1::boolean OR p.is_active)`,
    [admin, slug],
  );
  return r.rows[0]?.data ?? missing("Product not found");
}
export async function saveProduct(
  input: z.infer<typeof productPatchSchema>,
  actor: Actor,
  productId?: string,
) {
  return transaction(async (c) => {
    let pid = productId;
    let slug = input.slug;
    if (pid) {
      const old = await c.query(
        "SELECT * FROM products WHERE id=$1 FOR UPDATE",
        [pid],
      );
      if (!old.rowCount) missing("Product not found");
      slug = slug || old.rows[0].slug;
      const map: Record<string, string> = {
        slug: "slug",
        name: "name",
        description: "description",
        category: "category",
        sport: "sport",
        pricePaise: "price_paise",
        compareAtPaise: "compare_at_paise",
        image: "image",
        images: "images",
        features: "features",
        featured: "is_featured",
        active: "is_active",
      };
      const changes = Object.entries(input).filter(([k]) => k in map);
      if (changes.length) {
        const vals = changes.map(([k, v]) =>
          k === "images" || k === "features" ? JSON.stringify(v) : v,
        );
        await c.query(
          `UPDATE products SET ${changes.map(([k], i) => `${map[k]}=$${i + 2}${k === "images" || k === "features" ? "::jsonb" : ""}`).join(",")},updated_at=now() WHERE id=$1`,
          [pid, ...vals],
        );
      }
    } else {
      const p = productSchema.parse(input);
      const r = await c.query(
        `INSERT INTO products(slug,name,description,category,sport,price_paise,compare_at_paise,image,images,features,is_featured,is_active) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11,$12) RETURNING id`,
        [
          p.slug,
          p.name,
          p.description,
          p.category,
          p.sport,
          p.pricePaise,
          p.compareAtPaise ?? null,
          p.image,
          JSON.stringify(p.images),
          JSON.stringify(p.features),
          p.featured,
          p.active,
        ],
      );
      pid = r.rows[0].id;
    }
    if (input.variants) {
      const keys = new Set<string>();
      for (const v of input.variants) {
        const key = `${v.size}\u0000${v.color}`;
        if (keys.has(key))
          throw new ApiError(400, "Duplicate variant size and colour");
        keys.add(key);
      }
      const existing = await c.query(
        "SELECT * FROM variants WHERE product_id=$1 ORDER BY id FOR UPDATE",
        [pid],
      );
      for (const v of input.variants) {
        const old = v.id
          ? existing.rows.find((x) => x.id === v.id)
          : existing.rows.find((x) => x.size === v.size && x.color === v.color);
        if (v.id && !old)
          throw new ApiError(400, "Variant does not belong to this product");
        if (old) {
          if (old.stock !== v.stock)
            throw new ApiError(
              409,
              "Use inventory adjustment to change existing stock",
            );
          await c.query(
            "UPDATE variants SET sku=$2,size=$3,color=$4,color_hex=$5,low_stock_threshold=$6,is_active=$7 WHERE id=$1",
            [
              old.id,
              v.sku,
              v.size,
              v.color,
              v.colorHex,
              v.lowStockThreshold,
              v.active,
            ],
          );
        } else {
          const r = await c.query(
            "INSERT INTO variants(product_id,sku,size,color,color_hex,stock,low_stock_threshold,is_active) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id",
            [
              pid,
              v.sku,
              v.size,
              v.color,
              v.colorHex,
              v.stock,
              v.lowStockThreshold,
              v.active,
            ],
          );
          if (v.stock)
            await c.query(
              "INSERT INTO stock_movements(variant_id,delta,reason,actor_id) VALUES($1,$2,$3,$4)",
              [r.rows[0].id, v.stock, "Initial inventory", actor.id],
            );
        }
      }
    }
    await audit(
      c,
      actor.id,
      productId ? "product.updated" : "product.created",
      "product",
      pid!,
      input,
    );
    return getProduct(slug!, true, c);
  });
}
export async function listAddresses(actor: Actor) {
  const r = await db.query(
    `SELECT id,name,phone,line1,line2,city,state,postal_code AS "postalCode",country,is_default AS "isDefault",created_at AS "createdAt" FROM addresses WHERE user_id=$1 ORDER BY is_default DESC,created_at DESC`,
    [actor.id],
  );
  return r.rows;
}
export async function saveAddress(
  actor: Actor,
  input: z.infer<typeof addressSchema>,
  addressId?: string,
) {
  return transaction(async (c) => {
    await c.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [actor.id]);
    if (addressId) {
      const old = await c.query(
        "SELECT id FROM addresses WHERE id=$1 AND user_id=$2",
        [addressId, actor.id],
      );
      if (!old.rowCount) missing("Address not found");
    }
    if (input.isDefault)
      await c.query("UPDATE addresses SET is_default=false WHERE user_id=$1", [
        actor.id,
      ]);
    const vals = [
      actor.id,
      input.name,
      input.phone,
      input.line1,
      input.line2,
      input.city,
      input.state,
      input.postalCode,
      input.country,
      input.isDefault,
    ];
    const r = addressId
      ? await c.query(
          "UPDATE addresses SET name=$2,phone=$3,line1=$4,line2=$5,city=$6,state=$7,postal_code=$8,country=$9,is_default=$10 WHERE user_id=$1 AND id=$11 RETURNING id",
          [...vals, addressId],
        )
      : await c.query(
          "INSERT INTO addresses(user_id,name,phone,line1,line2,city,state,postal_code,country,is_default) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id",
          vals,
        );
    return { ...input, id: r.rows[0].id };
  });
}
export async function deleteAddress(actor: Actor, addressId: string) {
  const r = await db.query(
    "DELETE FROM addresses WHERE id=$1 AND user_id=$2 RETURNING id",
    [addressId, actor.id],
  );
  if (!r.rowCount) missing("Address not found");
  return { deleted: true };
}
export async function getWishlist(actor: Actor) {
  const r = await db.query(
    `SELECT ${productJson} AS data FROM products p JOIN wishlist w ON w.product_id=p.id WHERE w.user_id=$2 AND p.is_active ORDER BY w.created_at DESC`,
    [false, actor.id],
  );
  return r.rows.map((x) => x.data);
}
export async function changeWishlist(
  actor: Actor,
  productId: string,
  remove = false,
) {
  if (remove)
    await db.query("DELETE FROM wishlist WHERE user_id=$1 AND product_id=$2", [
      actor.id,
      productId,
    ]);
  else {
    const r = await db.query(
      "INSERT INTO wishlist(user_id,product_id) SELECT $1,id FROM products WHERE id=$2 AND is_active ON CONFLICT DO NOTHING RETURNING product_id",
      [actor.id, productId],
    );
    if (!r.rowCount) {
      const p = await db.query(
        "SELECT id FROM products WHERE id=$1 AND is_active",
        [productId],
      );
      if (!p.rowCount) missing("Product not found");
    }
  }
  return getWishlist(actor);
}

export async function getOrder(
  orderId: string,
  actor: Actor,
  c: Executor = db,
) {
  const r = await c.query(
    `SELECT ${orderJson} AS data FROM orders o WHERE o.id=$1 AND ($2::boolean OR o.user_id=$3)`,
    [orderId, actor.role === "admin", actor.id],
  );
  return r.rows[0]?.data ?? missing("Order not found");
}
export async function listOrders(url: URL, actor: Actor, admin = false) {
  const pg = pagination(url);
  const status = url.searchParams.get("status") || "";
  const payment = url.searchParams.get("paymentStatus") || "";
  const search = (url.searchParams.get("search") || "").slice(0, 200);
  const values = [admin, actor.id, status, payment, search];
  const where = `($1::boolean OR o.user_id=$2) AND ($3='' OR o.status=$3) AND ($4='' OR o.payment_status=$4) AND ($5='' OR o.order_number ILIKE '%'||$5||'%' OR o.shipping_address->>'name' ILIKE '%'||$5||'%')`;
  const [rows, total] = await Promise.all([
    db.query(
      `SELECT ${orderJson} AS data FROM orders o WHERE ${where} ORDER BY o.created_at DESC,o.id LIMIT $6 OFFSET $7`,
      [...values, pg.pageSize, pg.offset],
    ),
    db.query(`SELECT count(*) FROM orders o WHERE ${where}`, values),
  ]);
  return {
    items: rows.rows.map((r) => r.data),
    total: Number(total.rows[0].count),
    page: pg.page,
    pageSize: pg.pageSize,
  };
}
type QuoteInput = Omit<z.infer<typeof orderSchema>, "idempotencyKey">;
export const quoteSchema = baseOrderSchema
  .omit({ idempotencyKey: true, expectedTotalPaise: true })
  .refine((x) => !!x.addressId !== !!x.shippingAddress, {
    message: "Provide exactly one shipping address or addressId",
  });
async function resolveOrder(
  c: PoolClient,
  input: QuoteInput,
  actor: Actor,
  lock: boolean,
) {
  let address: Record<string, unknown>;
  if (input.addressId) {
    const r = await c.query(
      'SELECT name,phone,line1,line2,city,state,postal_code AS "postalCode",country FROM addresses WHERE id=$1 AND user_id=$2' +
        (lock ? " FOR SHARE" : ""),
      [input.addressId, actor.id],
    );
    if (!r.rowCount) missing("Address not found");
    address = r.rows[0];
  } else {
    address = input.shippingAddress!;
  }
  const sortedProducts = [
    ...new Set(input.items.map((x) => x.productId)),
  ].sort();
  const ps = await c.query(
    "SELECT * FROM products WHERE id=ANY($1::text[]) ORDER BY id" +
      (lock ? " FOR SHARE" : ""),
    [sortedProducts],
  );
  const variants = await c.query(
    "SELECT * FROM variants WHERE product_id=ANY($1::text[]) ORDER BY id" +
      (lock ? " FOR UPDATE" : ""),
    [sortedProducts],
  );
  const normalized = new Map<
    string,
    { productId: string; size: string; color: string; quantity: number }
  >();
  for (const item of input.items) {
    const key = JSON.stringify([item.productId, item.size, item.color]);
    const prior = normalized.get(key);
    const quantity = (prior?.quantity || 0) + item.quantity;
    if (quantity > 20) throw new ApiError(400, "Maximum 20 units per variant");
    normalized.set(key, { ...item, quantity });
  }
  const items = [...normalized.values()].map((item) => {
    const p = ps.rows.find((p) => p.id === item.productId && p.is_active);
    if (!p) throw new ApiError(409, "A product is no longer available");
    const v = variants.rows.find(
      (v) =>
        v.product_id === item.productId &&
        v.size === item.size &&
        v.color === item.color &&
        v.is_active,
    );
    if (!v)
      throw new ApiError(
        409,
        `${p.name}: selected size or colour is unavailable`,
      );
    if (v.stock < item.quantity)
      throw new ApiError(
        409,
        `${p.name}: insufficient stock`,
        "INSUFFICIENT_STOCK",
      );
    return {
      productId: p.id,
      variantId: v.id,
      name: p.name,
      sku: v.sku,
      size: v.size,
      color: v.color,
      image: p.image,
      quantity: item.quantity,
      unitPricePaise: p.price_paise,
      totalPaise: p.price_paise * item.quantity,
    };
  });
  const subtotalPaise = items.reduce((n, i) => n + i.totalPaise, 0);
  const configuredShipping = Number(process.env.SHIPPING_PAISE || 0);
  const threshold = Number(process.env.FREE_SHIPPING_THRESHOLD_PAISE || 0);
  if (
    !Number.isSafeInteger(configuredShipping) ||
    configuredShipping < 0 ||
    !Number.isSafeInteger(threshold) ||
    threshold < 0
  )
    throw new ApiError(503, "Shipping configuration is unavailable");
  const shippingPaise =
    threshold > 0 && subtotalPaise >= threshold ? 0 : configuredShipping;
  const totalPaise = subtotalPaise + shippingPaise;
  if (!Number.isSafeInteger(totalPaise) || totalPaise > 2_000_000_000)
    throw new ApiError(400, "Order total exceeds allowed limit");
  return {
    shippingAddress: address,
    items,
    subtotalPaise,
    shippingPaise,
    totalPaise,
  };
}
export async function quoteOrder(input: QuoteInput, actor: Actor) {
  return transaction((c) => resolveOrder(c, input, actor, false));
}
export async function createOrder(
  input: z.infer<typeof orderSchema>,
  actor: Actor,
) {
  return transaction(async (c) => {
    const activeUser = await c.query(
      "SELECT id FROM users WHERE id=$1 AND is_active FOR SHARE",
      [actor.id],
    );
    if (!activeUser.rowCount) throw new ApiError(403, "Account is not active");
    await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
      `order:${actor.id}:${input.idempotencyKey}`,
    ]);
    const canonicalItems = new Map<string, number>();
    for (const item of input.items) {
      const key = JSON.stringify([item.productId, item.size, item.color]);
      canonicalItems.set(key, (canonicalItems.get(key) || 0) + item.quantity);
    }
    const requestHash = createHash("sha256")
      .update(
        JSON.stringify({
          items: [...canonicalItems].sort(([a], [b]) => a.localeCompare(b)),
          addressId: input.addressId ?? null,
          shippingAddress: input.shippingAddress ?? null,
          note: input.note,
        }),
      )
      .digest("hex");
    const existing = await c.query(
      "SELECT id FROM orders WHERE user_id=$1 AND idempotency_key=$2",
      [actor.id, input.idempotencyKey],
    );
    if (existing.rowCount) {
      const prior = await c.query(
        "SELECT metadata->>'requestHash' AS hash FROM audit_logs WHERE entity_type='order' AND entity_id=$1 AND action='order.created' ORDER BY created_at LIMIT 1",
        [existing.rows[0].id],
      );
      if (prior.rows[0]?.hash && prior.rows[0].hash !== requestHash)
        throw new ApiError(
          409,
          "This idempotency key was already used for a different order",
          "IDEMPOTENCY_CONFLICT",
        );
      return getOrder(existing.rows[0].id, actor, c);
    }
    const resolved = await resolveOrder(c, input, actor, true);
    if (
      input.expectedTotalPaise !== undefined &&
      input.expectedTotalPaise !== resolved.totalPaise
    )
      throw new ApiError(
        409,
        "Prices or delivery changed. Review the updated total.",
        "PRICE_CHANGED",
      );
    const number = `TMZ-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;
    const result = await c.query(
      `INSERT INTO orders(order_number,user_id,status,payment_status,subtotal_paise,shipping_paise,total_paise,shipping_address,customer_note,idempotency_key) VALUES($1,$2,'pending','unpaid',$3,$4,$5,$6::jsonb,$7,$8) RETURNING id`,
      [
        number,
        actor.id,
        resolved.subtotalPaise,
        resolved.shippingPaise,
        resolved.totalPaise,
        JSON.stringify(resolved.shippingAddress),
        input.note,
        input.idempotencyKey,
      ],
    );
    const oid = result.rows[0].id;
    for (const i of resolved.items) {
      const stock = await c.query(
        "UPDATE variants SET stock=stock-$2 WHERE id=$1 AND stock >= $2 RETURNING id",
        [i.variantId, i.quantity],
      );
      if (!stock.rowCount) throw new ApiError(409, "Insufficient stock");
      await c.query(
        `INSERT INTO order_items(order_id,product_id,variant_id,name,sku,size,color,image,quantity,unit_price_paise,total_paise) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          oid,
          i.productId,
          i.variantId,
          i.name,
          i.sku,
          i.size,
          i.color,
          i.image,
          i.quantity,
          i.unitPricePaise,
          i.totalPaise,
        ],
      );
      await c.query(
        "INSERT INTO stock_movements(variant_id,delta,reason,reference,actor_id) VALUES($1,$2,$3,$4,$5)",
        [i.variantId, -i.quantity, "Order reservation", number, actor.id],
      );
    }
    for (const i of [...resolved.items].sort((a, b) =>
      a.variantId.localeCompare(b.variantId),
    )) {
      await c.query(
        "DELETE FROM cart_items WHERE user_id=$1 AND variant_id=$2 AND quantity<=$3",
        [actor.id, i.variantId, i.quantity],
      );
      await c.query(
        "UPDATE cart_items SET quantity=quantity-$3,updated_at=now() WHERE user_id=$1 AND variant_id=$2 AND quantity>$3",
        [actor.id, i.variantId, i.quantity],
      );
    }
    await c.query(
      "INSERT INTO order_events(order_id,status,note,actor_id) VALUES($1,$2,$3,$4)",
      [oid, "pending", "Order placed", actor.id],
    );
    await audit(c, actor.id, "order.created", "order", oid, {
      orderNumber: number,
      totalPaise: resolved.totalPaise,
      requestHash,
    });
    await queueOrderMail(c, oid, "Order received");
    return getOrder(oid, actor, c);
  });
}
const forward: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};
async function restock(c: PoolClient, order: QueryResultRow, actor: Actor) {
  const rows = await c.query(
    "SELECT variant_id,quantity FROM order_items WHERE order_id=$1 AND variant_id IS NOT NULL ORDER BY variant_id",
    [order.id],
  );
  const ids = [...new Set(rows.rows.map((x) => x.variant_id))].sort();
  await c.query(
    "SELECT id FROM variants WHERE id=ANY($1::text[]) ORDER BY id FOR UPDATE",
    [ids],
  );
  for (const item of rows.rows) {
    await c.query("UPDATE variants SET stock=stock+$2 WHERE id=$1", [
      item.variant_id,
      item.quantity,
    ]);
    await c.query(
      "INSERT INTO stock_movements(variant_id,delta,reason,reference,actor_id) VALUES($1,$2,$3,$4,$5)",
      [
        item.variant_id,
        item.quantity,
        "Order cancellation",
        order.order_number,
        actor.id,
      ],
    );
  }
}
export async function updateOrder(
  orderId: string,
  input: z.infer<typeof orderPatchSchema>,
  actor: Actor,
  customerCancel = false,
) {
  return transaction(async (c) => {
    const r = await c.query(
      "SELECT * FROM orders WHERE id=$1 AND ($2::boolean OR user_id=$3) FOR UPDATE",
      [orderId, actor.role === "admin" && !customerCancel, actor.id],
    );
    if (!r.rowCount) missing("Order not found");
    const o = r.rows[0];
    if (
      customerCancel &&
      !["pending", "confirmed", "cancelled"].includes(o.status)
    )
      throw new ApiError(
        409,
        "Only pending or confirmed orders can be cancelled",
      );
    const status = input.status ?? o.status;
    if (status !== o.status && !forward[o.status]?.includes(status))
      throw new ApiError(409, `Cannot change ${o.status} order to ${status}`);
    if (
      status === "shipped" &&
      !(input.trackingNumber ?? o.tracking_number).trim()
    )
      throw new ApiError(400, "Tracking number is required before shipping");
    if (status === "shipped" && !(input.carrier ?? o.carrier).trim())
      throw new ApiError(400, "Carrier is required before shipping");
    if (status === "cancelled" && o.status !== "cancelled")
      await restock(c, o, actor);
    await c.query(
      "UPDATE orders SET status=$2,tracking_number=$3,carrier=$4,updated_at=now() WHERE id=$1",
      [
        orderId,
        status,
        input.trackingNumber ?? o.tracking_number,
        input.carrier ?? o.carrier,
      ],
    );
    if (
      status !== o.status ||
      input.note ||
      input.trackingNumber !== undefined ||
      input.carrier !== undefined
    )
      await c.query(
        "INSERT INTO order_events(order_id,status,note,actor_id) VALUES($1,$2,$3,$4)",
        [
          orderId,
          status,
          input.note ||
            (status !== o.status ? `Order ${status}` : "Tracking updated"),
          actor.id,
        ],
      );
    if (
      status !== o.status ||
      (input.trackingNumber !== undefined &&
        input.trackingNumber !== o.tracking_number)
    )
      await queueOrderMail(c, orderId, "Order update");
    await audit(c, actor.id, "order.updated", "order", orderId, {
      from: o.status,
      ...input,
    });
    return getOrder(orderId, actor, c);
  });
}
export async function recordPayment(
  orderId: string,
  input: z.infer<typeof paymentSchema>,
  actor: Actor,
) {
  return transaction(async (c) => {
    const r = await c.query("SELECT * FROM orders WHERE id=$1 FOR UPDATE", [
      orderId,
    ]);
    if (!r.rowCount) missing("Order not found");
    const o = r.rows[0];
    if (input.action === "mark_paid") {
      if (o.payment_status === "paid") return getOrder(orderId, actor, c);
      if (o.payment_status === "refunded" || o.status === "cancelled")
        throw new ApiError(409, "This order cannot be marked paid");
    } else {
      if (o.payment_status === "refunded") return getOrder(orderId, actor, c);
      if (
        o.payment_status !== "paid" ||
        !["cancelled", "delivered"].includes(o.status)
      )
        throw new ApiError(
          409,
          "Only paid cancelled or delivered orders can be refunded",
        );
    }
    if (o.total_paise <= 0)
      throw new ApiError(
        409,
        "Zero-value orders do not require a payment entry",
      );
    const paid = input.action === "mark_paid";
    await c.query(
      "UPDATE orders SET payment_status=$2,updated_at=now() WHERE id=$1",
      [orderId, paid ? "paid" : "refunded"],
    );
    await c.query(
      "INSERT INTO ledger_entries(order_id,type,amount_paise,category,note,actor_id) VALUES($1,$2,$3,$4,$5,$6)",
      [
        orderId,
        paid ? "credit" : "debit",
        o.total_paise,
        paid ? "order_payment" : "order_refund",
        input.note,
        actor.id,
      ],
    );
    await c.query(
      "INSERT INTO order_events(order_id,status,note,actor_id) VALUES($1,$2,$3,$4)",
      [
        orderId,
        o.status,
        `${paid ? "Payment manually confirmed" : "Full refund manually recorded"}: ${input.note}`,
        actor.id,
      ],
    );
    await audit(
      c,
      actor.id,
      paid ? "payment.marked_paid" : "payment.refunded",
      "order",
      orderId,
      { amountPaise: o.total_paise, note: input.note },
    );
    return getOrder(orderId, actor, c);
  });
}

const variantJson = `jsonb_build_object('id',v.id,'productId',v.product_id,'productName',p.name,'productImage',p.image,'sku',v.sku,'size',v.size,'color',v.color,'colorHex',v.color_hex,'stock',v.stock,'lowStockThreshold',v.low_stock_threshold,'active',v.is_active,'movements',COALESCE((SELECT jsonb_agg(x.data ORDER BY x.created_at DESC) FROM (SELECT jsonb_build_object('id',m.id,'delta',m.delta,'reason',m.reason,'reference',m.reference,'createdAt',m.created_at) data,m.created_at FROM stock_movements m WHERE m.variant_id=v.id ORDER BY m.created_at DESC LIMIT 20) x),'[]'::jsonb))`;
export async function listInventory(url: URL) {
  const pg = pagination(url);
  const search = (url.searchParams.get("search") || "").slice(0, 200);
  const low = url.searchParams.get("lowStock") === "true";
  const vals = [search, low];
  const where = `($1='' OR p.name ILIKE '%'||$1||'%' OR v.sku ILIKE '%'||$1||'%') AND (NOT $2::boolean OR v.stock<=v.low_stock_threshold)`;
  const [rows, total] = await Promise.all([
    db.query(
      `SELECT ${variantJson} data FROM variants v JOIN products p ON p.id=v.product_id WHERE ${where} ORDER BY v.stock,v.id LIMIT $3 OFFSET $4`,
      [...vals, pg.pageSize, pg.offset],
    ),
    db.query(
      `SELECT count(*) FROM variants v JOIN products p ON p.id=v.product_id WHERE ${where}`,
      vals,
    ),
  ]);
  return {
    items: rows.rows.map((x) => x.data),
    total: Number(total.rows[0].count),
    page: pg.page,
    pageSize: pg.pageSize,
  };
}
export async function adjustStock(
  input: z.infer<typeof inventorySchema>,
  actor: Actor,
) {
  return transaction(async (c) => {
    const r = await c.query("SELECT * FROM variants WHERE id=$1 FOR UPDATE", [
      input.variantId,
    ]);
    if (!r.rowCount) missing("Variant not found");
    if (r.rows[0].stock + input.delta < 0)
      throw new ApiError(409, "Stock cannot become negative");
    if (r.rows[0].stock + input.delta > 1_000_000)
      throw new ApiError(400, "Stock exceeds maximum");
    await c.query("UPDATE variants SET stock=stock+$2 WHERE id=$1", [
      input.variantId,
      input.delta,
    ]);
    await c.query(
      "INSERT INTO stock_movements(variant_id,delta,reason,reference,actor_id) VALUES($1,$2,$3,$4,$5)",
      [input.variantId, input.delta, input.reason, input.reference, actor.id],
    );
    await audit(
      c,
      actor.id,
      "inventory.adjusted",
      "variant",
      input.variantId,
      input,
    );
    const updated = await c.query(
      `SELECT ${variantJson} data FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=$1`,
      [input.variantId],
    );
    return updated.rows[0].data;
  });
}
export async function listCustomers(url: URL) {
  const pg = pagination(url);
  const search = (url.searchParams.get("search") || "").slice(0, 200);
  const where = `($1='' OR u.email ILIKE '%'||$1||'%' OR u.name ILIKE '%'||$1||'%')`;
  const [rows, total] = await Promise.all([
    db.query(
      `SELECT u.id,u.name,u.email,u.role,u.is_active AS "isActive",u.created_at AS "createdAt",(SELECT count(*)::int FROM orders o WHERE o.user_id=u.id) AS "orderCount" FROM users u WHERE ${where} ORDER BY u.created_at DESC,u.id LIMIT $2 OFFSET $3`,
      [search, pg.pageSize, pg.offset],
    ),
    db.query(`SELECT count(*) FROM users u WHERE ${where}`, [search]),
  ]);
  return {
    items: rows.rows,
    total: Number(total.rows[0].count),
    page: pg.page,
    pageSize: pg.pageSize,
  };
}
export async function updateCustomer(
  customerId: string,
  active: boolean,
  actor: Actor,
) {
  return transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
      "active-admin-protection",
    ]);
    const r = await c.query(
      "SELECT id,role,is_active FROM users WHERE id=$1 FOR UPDATE",
      [customerId],
    );
    if (!r.rowCount) missing("Customer not found");
    if (!active && customerId === actor.id)
      throw new ApiError(409, "You cannot deactivate your own account");
    if (!active && r.rows[0].role === "admin" && r.rows[0].is_active) {
      const admins = await c.query(
        "SELECT count(*) FROM users WHERE role='admin' AND is_active",
      );
      if (Number(admins.rows[0].count) <= 1)
        throw new ApiError(
          409,
          "The last active administrator cannot be deactivated",
        );
    }
    await c.query(
      "UPDATE users SET is_active=$2,updated_at=now() WHERE id=$1",
      [customerId, active],
    );
    if (!active)
      await c.query(
        "UPDATE sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL",
        [customerId],
      );
    await audit(c, actor.id, "customer.updated", "user", customerId, {
      isActive: active,
    });
    const updated = await c.query(
      'SELECT id,name,email,role,is_active AS "isActive",created_at AS "createdAt" FROM users WHERE id=$1',
      [customerId],
    );
    return updated.rows[0];
  });
}
export async function listLedger(url: URL) {
  const pg = pagination(url);
  const type = url.searchParams.get("type") || "";
  const r = await db.query(
    `SELECT id,order_id AS "orderId",type,amount_paise AS "amountPaise",category,note,actor_id AS "actorId",created_at AS "createdAt" FROM ledger_entries WHERE ($1='' OR type=$1) ORDER BY created_at DESC,id LIMIT $2 OFFSET $3`,
    [type, pg.pageSize, pg.offset],
  );
  const total = await db.query(
    "SELECT count(*) FROM ledger_entries WHERE ($1='' OR type=$1)",
    [type],
  );
  return {
    items: r.rows,
    total: Number(total.rows[0].count),
    page: pg.page,
    pageSize: pg.pageSize,
  };
}
export async function addLedger(
  input: z.infer<typeof ledgerSchema>,
  actor: Actor,
) {
  return transaction(async (c) => {
    const r = await c.query(
      'INSERT INTO ledger_entries(type,amount_paise,category,note,actor_id) VALUES($1,$2,$3,$4,$5) RETURNING id,order_id AS "orderId",type,amount_paise AS "amountPaise",category,note,created_at AS "createdAt"',
      [input.type, input.amountPaise, input.category, input.note, actor.id],
    );
    await audit(
      c,
      actor.id,
      "ledger.created",
      "ledger_entry",
      r.rows[0].id,
      input,
    );
    return r.rows[0];
  });
}
export async function listAudit(url: URL) {
  const pg = pagination(url);
  const r = await db.query(
    'SELECT a.id,a.actor_id AS "actorId",u.name AS "actorName",a.action,a.entity_type AS "entityType",a.entity_id AS "entityId",a.metadata,a.created_at AS "createdAt" FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.created_at DESC,a.id LIMIT $1 OFFSET $2',
    [pg.pageSize, pg.offset],
  );
  const total = await db.query("SELECT count(*) FROM audit_logs");
  return {
    items: r.rows,
    total: Number(total.rows[0].count),
    page: pg.page,
    pageSize: pg.pageSize,
  };
}
export async function overview(actor: Actor) {
  return transaction(async (c) => {
    await c.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const stats = await c.query(
      `SELECT (SELECT COALESCE(sum(total_paise),0) FROM orders WHERE payment_status='paid') AS "revenuePaise",(SELECT count(*) FROM orders) AS orders,(SELECT count(*) FROM users WHERE role='customer') AS customers,(SELECT count(*) FROM variants v JOIN products p ON p.id=v.product_id WHERE v.is_active AND p.is_active AND v.stock<=v.low_stock_threshold) AS "lowStock",(SELECT count(*) FROM orders WHERE status='pending') AS "pendingOrders",(SELECT COALESCE(sum(amount_paise),0) FROM ledger_entries WHERE type='credit') AS "creditsPaise",(SELECT COALESCE(sum(amount_paise),0) FROM ledger_entries WHERE type='debit') AS "debitsPaise"`,
    );
    const revenue = await c.query(
      `SELECT to_char(d.day,'YYYY-MM-DD') date,COALESCE(sum(l.amount_paise) FILTER(WHERE l.type='credit'),0) AS "creditPaise",COALESCE(sum(l.amount_paise) FILTER(WHERE l.type='debit'),0) AS "debitPaise" FROM generate_series(date_trunc('day',now())-interval '29 days',date_trunc('day',now()),interval '1 day') d(day) LEFT JOIN ledger_entries l ON l.created_at>=d.day AND l.created_at<d.day+interval '1 day' GROUP BY d.day ORDER BY d.day`,
    );
    const recent = await c.query(
      `SELECT ${orderJson} data FROM orders o ORDER BY o.created_at DESC,o.id LIMIT 8`,
    );
    const low = await c.query(
      `SELECT ${variantJson} data FROM variants v JOIN products p ON p.id=v.product_id WHERE v.is_active AND p.is_active AND v.stock<=v.low_stock_threshold ORDER BY v.stock,v.id LIMIT 10`,
    );
    const top = await c.query(
      `SELECT i.name,sum(i.quantity) AS quantity,sum(i.total_paise) AS "revenuePaise" FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.payment_status='paid' AND o.status!='cancelled' GROUP BY i.name ORDER BY sum(i.total_paise) DESC LIMIT 5`,
    );
    void actor;
    return {
      stats: Object.fromEntries(
        Object.entries(stats.rows[0]).map(([k, v]) => [k, Number(v)]),
      ),
      revenue: revenue.rows.map((r) => ({
        ...r,
        creditPaise: Number(r.creditPaise),
        debitPaise: Number(r.debitPaise),
      })),
      recentOrders: recent.rows.map((r) => r.data),
      lowStockVariants: low.rows.map((r) => r.data),
      topProducts: top.rows.map((r) => ({
        ...r,
        quantity: Number(r.quantity),
        revenuePaise: Number(r.revenuePaise),
      })),
    };
  });
}
export async function trackOrder(number: string, actor: Actor) {
  const r = await db.query(
    "SELECT id FROM orders WHERE order_number=$1 AND user_id=$2",
    [number, actor.id],
  );
  if (!r.rowCount) missing("Order not found");
  return getOrder(r.rows[0].id, actor);
}

export const cartSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            id,
            size: text(40),
            color: text(80),
            quantity: z.number().int().min(1).max(20),
          })
          .strict(),
      )
      .max(100),
  })
  .strict();
export const cartMergeSchema = cartSchema.extend({
  idempotencyKey: z.string().uuid().optional(),
});
export async function getCart(actor: Actor, c: Executor = db) {
  const result = await c.query(
    "SELECT ci.product_id AS id,v.size,v.color,ci.quantity FROM cart_items ci JOIN variants v ON v.id=ci.variant_id JOIN products p ON p.id=ci.product_id WHERE ci.user_id=$1 AND p.is_active AND v.is_active ORDER BY ci.updated_at,ci.variant_id",
    [actor.id],
  );
  return { items: result.rows };
}
export async function saveCart(
  input: z.infer<typeof cartSchema> & { idempotencyKey?: string },
  actor: Actor,
  merge = false,
) {
  return transaction(async (c) => {
    const user = await c.query(
      "SELECT id FROM users WHERE id=$1 AND is_active FOR UPDATE",
      [actor.id],
    );
    if (!user.rowCount) throw new ApiError(403, "Account is not active");
    if (merge && input.idempotencyKey) {
      const hash = createHash("sha256")
        .update(
          JSON.stringify(
            [...input.items].sort((a, b) =>
              JSON.stringify(a).localeCompare(JSON.stringify(b)),
            ),
          ),
        )
        .digest("hex");
      const prior = await c.query(
        "SELECT request_hash FROM cart_merge_keys WHERE user_id=$1 AND key=$2",
        [actor.id, input.idempotencyKey],
      );
      if (prior.rowCount) {
        if (prior.rows[0].request_hash !== hash)
          throw new ApiError(
            409,
            "This merge key was already used for different items",
          );
        return getCart(actor, c);
      }
      await c.query(
        "INSERT INTO cart_merge_keys(user_id,key,request_hash) VALUES($1,$2,$3)",
        [actor.id, input.idempotencyKey, hash],
      );
    }
    const productIds = [...new Set(input.items.map((i) => i.id))].sort();
    const products = await c.query(
      "SELECT id FROM products WHERE id=ANY($1::text[]) AND is_active ORDER BY id FOR SHARE",
      [productIds],
    );
    const variants = await c.query(
      "SELECT id,product_id,size,color FROM variants WHERE product_id=ANY($1::text[]) AND is_active ORDER BY id FOR SHARE",
      [productIds],
    );
    const normalized = new Map<
      string,
      { productId: string; quantity: number }
    >();
    for (const item of input.items) {
      const v = variants.rows.find(
        (v) =>
          v.product_id === item.id &&
          v.size === item.size &&
          v.color === item.color,
      );
      if (!products.rows.some((p) => p.id === item.id) || !v)
        throw new ApiError(
          409,
          "A selected product, size or colour is no longer available",
        );
      const previous = normalized.get(v.id);
      normalized.set(v.id, {
        productId: item.id,
        quantity: Math.min(20, (previous?.quantity || 0) + item.quantity),
      });
    }
    if (!merge)
      await c.query("DELETE FROM cart_items WHERE user_id=$1", [actor.id]);
    for (const [variantId, item] of normalized)
      await c.query(
        `INSERT INTO cart_items(user_id,product_id,variant_id,quantity) VALUES($1,$2,$3,$4) ON CONFLICT(user_id,variant_id) DO UPDATE SET quantity=${merge ? "LEAST(20,cart_items.quantity+EXCLUDED.quantity)" : "EXCLUDED.quantity"},updated_at=now()`,
        [actor.id, item.productId, variantId, item.quantity],
      );
    return getCart(actor, c);
  });
}
