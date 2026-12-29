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
    const p = await c.saveProduct(
      c.productSchema.parse({
        slug: `fixture-${suffix}`,
        name: "Invariant gloves",
        description: "Isolated transaction test fixture",
        category: "Gloves",
        sport: "Boxing",
        pricePaise: 12345,
        compareAtPaise: null,
        image: "/intro/intro-01.png",
        images: ["/intro/intro-01.png"],
        features: ["Fixture"],
        active: true,
        featured: false,
        variants: [
          {
            sku: `FIXTURE-${suffix}-A`,
            size: "12 oz",
            color: "Black",
            colorHex: "#000000",
            stock: 1,
          },
          {
            sku: `FIXTURE-${suffix}-B`,
            size: "16 oz",
            color: "Black",
            colorHex: "#000000",
            stock: 3,
          },
        ],
      }),
      admin,
    );
    productIds.push(p.id);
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
    ) as PromiseFulfilledResult<typeof p>;
    const order = result.value;
    const owner = order.userId === a.id ? a : b;
    const outsider = owner.id === a.id ? b : a;
    const stock = await db.query("SELECT stock FROM variants WHERE id=$1", [
      p.variants.find((v: { size: string }) => v.size === "12 oz").id,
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
      () => c.updateOrder(order.id, { status: "cancelled" }, outsider, true),
      (e) => (e as { status: number }).status === 404,
    );
    await assert.rejects(
      () => c.updateOrder(order.id, { status: "cancelled" }, admin, true),
      (e) => (e as { status: number }).status === 404,
    );
    check(
      "customer order reads/cancellation enforce ownership, including admin customer endpoint",
    );
    await assert.rejects(
      () => c.updateOrder(order.id, { status: "delivered" }, admin),
      (e) => (e as { status: number }).status === 409,
    );
    check("order state machine rejects skipped transitions");
    await Promise.all([
      c.recordPayment(
        order.id,
        { action: "mark_paid", note: "Manual fixture receipt" },
        admin,
      ),
      c.recordPayment(
        order.id,
        { action: "mark_paid", note: "Duplicate manual fixture receipt" },
        admin,
      ),
    ]);
    let ledger = await db.query(
      "SELECT type,count(*)::int count,sum(amount_paise)::bigint amount FROM ledger_entries WHERE order_id=$1 GROUP BY type",
      [order.id],
    );
    assert.equal(ledger.rows.length, 1);
    assert.equal(ledger.rows[0].count, 1);
    assert.equal(Number(ledger.rows[0].amount), order.totalPaise);
    check("concurrent mark-paid creates exactly one credit");
    await assert.rejects(
      () =>
        c.recordPayment(
          order.id,
          { action: "refund", note: "Too early" },
          admin,
        ),
      (e) => (e as { status: number }).status === 409,
    );
    check("refund blocked outside paid cancelled/delivered states");
    await Promise.all([
      c.updateOrder(order.id, { status: "cancelled" }, owner, true),
      c.updateOrder(order.id, { status: "cancelled" }, owner, true),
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
    await Promise.all([
      c.recordPayment(
        order.id,
        { action: "refund", note: "Fixture refund" },
        admin,
      ),
      c.recordPayment(
        order.id,
        { action: "refund", note: "Duplicate fixture refund" },
        admin,
      ),
    ]);
    ledger = await db.query(
      "SELECT type,count(*)::int count,sum(amount_paise)::bigint amount FROM ledger_entries WHERE order_id=$1 GROUP BY type",
      [order.id],
    );
    assert.equal(ledger.rows.length, 2);
    assert(
      ledger.rows.every(
        (x) => x.count === 1 && Number(x.amount) === order.totalPaise,
      ),
    );
    check(
      "concurrent refunds create one full debit and preserve the original credit",
    );
    await assert.rejects(
      () =>
        c.recordPayment(
          order.id,
          { action: "mark_paid", note: "Invalid repayment" },
          admin,
        ),
      (e) => (e as { status: number }).status === 409,
    );
    check("refunded payment cannot be marked paid again");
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
    await c.saveProduct(
      c.productPatchSchema.parse({ pricePaise: 99999 }),
      admin,
      p.id,
    );
    const snapshot = await c.getOrder(duplicates[0].id, a);
    assert.equal(snapshot.items[0].unitPricePaise, 12345);
    assert.equal(snapshot.subtotalPaise, 12345);
    check("product price edits never rewrite historical snapshots");
    await assert.rejects(
      () =>
        c.adjustStock(
          {
            variantId: duplicates[0].items[0].variantId,
            delta: -3,
            reason: "Invalid test decrement",
            reference: "",
          },
          admin,
        ),
      (e) => (e as { status: number }).status === 409,
    );
    const intact = await db.query("SELECT stock FROM variants WHERE id=$1", [
      duplicates[0].items[0].variantId,
    ]);
    assert.equal(intact.rows[0].stock, 2);
    check("negative inventory adjustment rolls back");
    const filtered = await c.listProducts(
      new URL(`http://local/api/products?ids=${p.id}&pageSize=100`),
    );
    assert.equal(filtered.total, 1);
    assert.equal(filtered.items[0].id, p.id);
    check("cart hydration ID filter returns only requested products");
    assert.deepEqual(c.productPatchSchema.parse({ name: "Only name" }), {
      name: "Only name",
    });
    assert.deepEqual(c.addressPatchSchema.parse({ city: "Pune" }), {
      city: "Pune",
    });
    check("partial updates do not inject defaults into unrelated fields");
    const stats = await c.overview(admin);
    assert.equal(stats.revenue.length, 30);
    assert.equal(typeof stats.stats.orders, "number");
    check("overview returns real numeric chart/stat data");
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
