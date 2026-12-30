import { loadEnvConfig } from "@next/env";
import assert from "node:assert/strict";
loadEnvConfig(process.cwd());

async function main() {
  const { db } = await import("../src/server/db");
  const c = await import("../src/server/commerce");
  const suffix = crypto.randomUUID().slice(0, 12);
  const users: string[] = [];
  const productIds: string[] = [];
  const makeUser = async (role = "customer") => {
    const r = await db.query(
      "INSERT INTO users(email,name,password_hash,role) VALUES($1,$2,$3,$4) RETURNING id",
      [
        `invariant-${role}-${suffix}-${users.length}@example.test`,
        "Invariant fixture",
        "not-a-valid-password-hash",
        role,
      ],
    );
    users.push(r.rows[0].id);
    return { id: r.rows[0].id as string, role };
  };
  const shippingAddress = {
    name: "Invariant Customer",
    phone: "9999999999",
    line1: "Fixture street",
    line2: "",
    city: "Mumbai",
    state: "Maharashtra",
    postalCode: "400001",
    country: "IN" as const,
  };
  let passed = 0;
  const check = (label: string) => {
    passed++;
    console.log(`PASS ${label}`);
  };
  try {
    const admin = await makeUser("admin"),
      a = await makeUser(),
      b = await makeUser();
    const product = await db.query(
      `INSERT INTO products(slug,name,description,category,sport,price_paise,image,images,features)
       VALUES($1,'Invariant gloves','Transaction fixture','Gloves','Boxing',12345,
       '/images/catalog/intro-01.webp','["/images/catalog/intro-01.webp"]','["Fixture"]') RETURNING id`,
      [`fixture-${suffix}`],
    );
    const p = { id: product.rows[0].id as string, variants: [] as { id: string; size: string }[] };
    productIds.push(p.id);
    for (const [size, stock] of [["12 oz", 1], ["16 oz", 3]] as const) {
      const variant = await db.query(
        `INSERT INTO variants(product_id,sku,size,color,color_hex,stock)
         VALUES($1,$2,$3,'Black','#000000',$4) RETURNING id`,
        [p.id, `FIXTURE-${suffix}-${size}`, size, stock],
      );
      p.variants.push({ id: variant.rows[0].id, size });
    }
    await c.saveCart(
      { items: [{ id: p.id, size: "16 oz", color: "Black", quantity: 3 }] },
      a,
    );
    await c.saveCart(
      { items: [{ id: p.id, size: "12 oz", color: "Black", quantity: 2 }] },
      b,
    );
    assert.equal((await c.getCart(a)).items[0].size, "16 oz");
    assert.equal((await c.getCart(b)).items[0].size, "12 oz");
    check("server carts remain scoped to their authenticated owner");
    await c.saveCart(
      { items: [{ id: p.id, size: "16 oz", color: "Black", quantity: 20 }] },
      a,
      true,
    );
    assert.equal((await c.getCart(a)).items[0].quantity, 20);
    check("guest cart merge adds quantities capped at 20");
    await c.saveCart(
      { items: [{ id: p.id, size: "16 oz", color: "Black", quantity: 5 }] },
      a,
    );
    assert.equal((await c.getCart(a)).items[0].quantity, 5);
    check(
      "authoritative cart replacement persists quantity independently of low stock",
    );
    await assert.rejects(
      () =>
        c.saveCart(
          {
            items: [{ id: p.id, size: "Unknown", color: "Black", quantity: 1 }],
          },
          a,
        ),
      (e) => (e as { status: number }).status === 409,
    );
    assert.equal((await c.getCart(a)).items[0].quantity, 5);
    check(
      "invalid cart variants reject atomically without erasing the previous cart",
    );

    const mergeKey = crypto.randomUUID();
    await Promise.all([
      c.saveCart(
        {
          items: [{ id: p.id, size: "12 oz", color: "Black", quantity: 1 }],
          idempotencyKey: mergeKey,
        },
        b,
        true,
      ),
      c.saveCart(
        {
          items: [{ id: p.id, size: "12 oz", color: "Black", quantity: 1 }],
          idempotencyKey: mergeKey,
        },
        b,
        true,
      ),
    ]);
    assert.equal((await c.getCart(b)).items[0].quantity, 3);
    check("same-key guest merge retry adds guest items exactly once");
    const body = (key: string, size = "12 oz") =>
      c.orderSchema.parse({
        items: [{ productId: p.id, size, color: "Black", quantity: 1 }],
        shippingAddress,
        note: "Invariant test",
        idempotencyKey: key,
      });
    const quote = await c.quoteOrder(body(`${suffix}-quote`), a);
    assert.equal(quote.subtotalPaise, 12345);
    assert.equal(quote.items[0].unitPricePaise, 12345);
    check("quote calculates authoritative integer-paise prices");
    await assert.rejects(
      () =>
        c.createOrder(
          {
            ...body(`${suffix}-price-consent`),
            expectedTotalPaise: quote.totalPaise + 1,
          },
          a,
        ),
      (e) => (e as { status: number }).status === 409,
    );
    check("checkout rejects a changed quoted total before stock is reserved");
    const outcomes = await Promise.allSettled([
      c.createOrder(body(`${suffix}-compete-a`), a),
      c.createOrder(body(`${suffix}-compete-b`), b),
    ]);
    assert.equal(outcomes.filter((o) => o.status === "fulfilled").length, 1);
    assert.equal(outcomes.filter((o) => o.status === "rejected").length, 1);
    const result = outcomes.find(
      (o) => o.status === "fulfilled",
    ) as PromiseFulfilledResult<Awaited<ReturnType<typeof c.createOrder>>>;
    const order = result.value;
    const owner = order.userId === a.id ? a : b;
    const outsider = owner.id === a.id ? b : a;
    const stock = await db.query("SELECT stock FROM variants WHERE id=$1", [
      p.variants.find((v) => v.size === "12 oz")!.id,
    ]);
    assert.equal(stock.rows[0].stock, 0);
    check("two concurrent orders compete for one unit without overselling");
    const retry = await c.createOrder(
      body(`${suffix}-compete-${owner.id === a.id ? "a" : "b"}`),
      owner,
    );
    assert.equal(retry.id, order.id);
    const sameStock = await db.query("SELECT stock FROM variants WHERE id=$1", [
      order.items[0].variantId,
    ]);
    assert.equal(sameStock.rows[0].stock, 0);
    check("retry returns same order without reserving stock twice");
    await assert.rejects(
      () => c.getOrder(order.id, outsider),
      (e) => (e as { status: number }).status === 404,
    );
    await assert.rejects(
      () => c.cancelOrder(order.id, outsider),
      (e) => (e as { status: number }).status === 404,
    );
    await assert.rejects(
      () => c.cancelOrder(order.id, admin),
      (e) => (e as { status: number }).status === 404,
    );
    check(
      "customer order reads/cancellation enforce ownership, including legacy administrator accounts",
    );
    await assert.rejects(
      () => c.getOrder(order.id, admin),
      (e) => (e as { status: number }).status === 404,
    );
    assert.equal((await c.listOrders(new URL("http://local/api/orders"), admin)).total, 0);
    check("legacy administrator accounts cannot read other customers' orders");
    await Promise.all([
      c.cancelOrder(order.id, owner),
      c.cancelOrder(order.id, owner),
    ]);
    const restored = await db.query("SELECT stock FROM variants WHERE id=$1", [
      order.items[0].variantId,
    ]);
    assert.equal(restored.rows[0].stock, 1);
    const restores = await db.query(
      "SELECT count(*)::int count FROM stock_movements WHERE variant_id=$1 AND reason='Order cancellation'",
      [order.items[0].variantId],
    );
    assert.equal(restores.rows[0].count, 1);
    check("concurrent cancellation restores stock exactly once");
    await db.query("UPDATE orders SET status='processing' WHERE id=$1", [order.id]);
    await assert.rejects(
      () => c.cancelOrder(order.id, owner),
      (e) => (e as { status: number }).status === 409,
    );
    assert.equal((await db.query("SELECT stock FROM variants WHERE id=$1", [order.items[0].variantId])).rows[0].stock, 1);
    check("processing orders cannot be cancelled or restocked by customers");
    const key = `${suffix}-parallel-idempotency`;
    const duplicates = await Promise.all([
      c.createOrder(body(key, "16 oz"), a),
      c.createOrder(body(key, "16 oz"), a),
    ]);
    assert.equal(duplicates[0].id, duplicates[1].id);
    const deduped = await db.query("SELECT stock FROM variants WHERE id=$1", [
      duplicates[0].items[0].variantId,
    ]);
    assert.equal(deduped.rows[0].stock, 2);
    check("simultaneous same-key order requests reserve inventory once");
    assert.equal(
      (await c.getCart(a)).items.find((x) => x.size === "16 oz")?.quantity,
      4,
    );
    check(
      "successful order deducts purchased cart quantity exactly once, retaining the remainder",
    );
    await assert.rejects(
      () => c.createOrder({ ...body(key, "16 oz"), note: "Changed order" }, a),
      (e) => (e as { status: number }).status === 409,
    );
    check("idempotency key reuse with a different payload is rejected");
    await db.query("UPDATE products SET price_paise=99999 WHERE id=$1", [p.id]);
    const snapshot = await c.getOrder(duplicates[0].id, a);
    assert.equal(snapshot.items[0].unitPricePaise, 12345);
    assert.equal(snapshot.subtotalPaise, 12345);
    check("product price edits never rewrite historical snapshots");
    const filtered = await c.listProducts(
      new URL(`http://local/api/products?ids=${p.id}&pageSize=100`),
    );
    assert.equal(filtered.total, 1);
    assert.equal(filtered.items[0].id, p.id);
    check("cart hydration ID filter returns only requested products");
    assert.deepEqual(c.addressPatchSchema.parse({ city: "Pune" }), {
      city: "Pune",
    });
    check("partial updates do not inject defaults into unrelated fields");
    await db.query("UPDATE products SET is_active=false WHERE id=$1", [p.id]);
    assert.equal((await c.listProducts(new URL(`http://local/api/products?ids=${p.id}`))).total, 0);
    await assert.rejects(() => c.getProduct(`fixture-${suffix}`), (e) => (e as { status: number }).status === 404);
    check("customer catalog excludes inactive products");
    console.log(`Commerce invariants: ${passed} groups passed.`);
  } finally {
    // Delete only isolated fixture records, preserving seed and user data.
    if (users.length) {
      await db.query(
        "DELETE FROM cart_merge_keys WHERE user_id=ANY($1::text[])",
        [users],
      );
      await db.query("DELETE FROM cart_items WHERE user_id=ANY($1::text[])", [
        users,
      ]);
      await db.query(
        "DELETE FROM ledger_entries WHERE actor_id=ANY($1::text[])",
        [users],
      );
      await db.query("DELETE FROM audit_logs WHERE actor_id=ANY($1::text[])", [
        users,
      ]);
      await db.query(
        "DELETE FROM stock_movements WHERE actor_id=ANY($1::text[])",
        [users],
      );
      await db.query(
        "DELETE FROM order_events WHERE order_id IN(SELECT id FROM orders WHERE user_id=ANY($1::text[]))",
        [users],
      );
      await db.query(
        "DELETE FROM order_items WHERE order_id IN(SELECT id FROM orders WHERE user_id=ANY($1::text[]))",
        [users],
      );
      await db.query("DELETE FROM orders WHERE user_id=ANY($1::text[])", [
        users,
      ]);
    }
    if (productIds.length) {
      await db.query("DELETE FROM variants WHERE product_id=ANY($1::text[])", [
        productIds,
      ]);
      await db.query("DELETE FROM products WHERE id=ANY($1::text[])", [
        productIds,
      ]);
    }
    if (users.length)
      await db.query(
        "DELETE FROM mail_outbox WHERE recipient IN(SELECT email FROM users WHERE id=ANY($1::text[]))",
        [users],
      );
    await db.query("DELETE FROM users WHERE id=ANY($1::text[])", [users]);
    await db.end();
  }
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
