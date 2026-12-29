# Backend implementation contract

Next.js App Router route handlers, PostgreSQL via `pg`, parameterized SQL, integer paise for money. Browser API base `/api`. JSON success `{data: ...}` and failures `{error: string, code?:string, details?:unknown}`. No secrets in client code. Pagination `{items:[], total:number,page:number,pageSize:number}`; default20 max100.

## Shared server modules (auth/infrastructure owner)

`src/server/db.ts`: exports `db` (pg Pool), `query<T extends QueryResultRow>(text,values?)` and `transaction<T>((client:PoolClient)=>Promise<T>)`.
`src/server/http.ts`: exports `ApiError(status,message,code?)`, `ok(data,status=200)`, `handle(fn)` route wrapper returning JSON errors, `readJson(request,schema)` Zod validation, `assertSameOrigin(request)` for mutations, `requireUser(request)` returning `{id,email,name,role:'customer'|'admin'}` from validated httpOnly JWT and live DB session, `requireAdmin(request)`. Re-export requireUser/Admin from auth as needed to avoid circulars. requireUser throws401,requireAdmin403. `auth.ts` owns session issuing/rotation/revocation. `query` pooled; transactions one client.

## Tables (auth owner creates migrations/seed)

All entity IDs text (UUID default unless existing catalog product IDs), timestamps timestamptz defaults. Column contract:
- users: id,email unique lowercase,name,password_hash,role(customer/admin),is_active bool,created_at,updated_at
- sessions: id,user_id FK,refresh_token_hash,expires_at,revoked_at,created_at
- addresses: id,user_id FK,name,phone,line1,line2 default'',city,state,postal_code,country default'IN',is_default bool,created_at
- products: id,slug unique,name,description,category,sport,price_paise int>=0,compare_at_paise int nullable,image,images jsonb array,features jsonb array,is_active bool,is_featured bool,created_at,updated_at
- variants: id,product_id FK,sku unique,size,color,color_hex,stock int>=0,low_stock_threshold int default5,is_active bool, UNIQUE(product_id,size,color)
- orders: id,order_number unique,user_id FK,status(pending,confirmed,processing,shipped,delivered,cancelled),payment_status(unpaid,paid,refunded),subtotal_paise,shipping_paise,total_paise,shipping_address jsonb,customer_note text default'',tracking_number text default'',carrier text default'',idempotency_key text,created_at,updated_at, UNIQUE(user_id,idempotency_key)
- order_items: id,order_id FK,product_id FK nullable,variant_id FK nullable,name,sku,size,color,image,quantity int>0,unit_price_paise int>=0,total_paise int>=0
- order_events: id,order_id FK,status,note,actor_id FK nullable,created_at
- stock_movements: id,variant_id FK,delta int,reason text,reference text default'',actor_id FK nullable,created_at
- ledger_entries: id,order_id FK nullable,type(credit,debit),amount_paise int>0,category text,note text,actor_id FK nullable,created_at
- audit_logs: id,actor_id FK nullable,action,entity_type,entity_id,metadata jsonb default{},created_at
- wishlist: user_id FK,product_id FK,created_at,PRIMARY KEY(user_id,product_id)
- newsletter: email primary key,created_at
- password_reset_tokens: auth owner decides exact columns
- rate_limits: auth owner decides exact columns; database backed

Deletion soft-deactivate products/users. Foreign keys/indexes and constraints enforced in DB. Stock/order/ledger changes transactional + audit logging. NO historical rewrites of order snapshot prices. Payment paid/refund transitions idempotent under row locks. No public registration may set role.

## Public/customer commerce endpoints (commerce owner)

GET /api/products?search=&category=&page=&pageSize= returns paginated products each `{id,slug,name,description,category,sport,pricePaise,compareAtPaise,image,images,features,featured,active,variants:[{id,sku,size,color,colorHex,stock,lowStockThreshold,active}]}`; GET /api/products/[slug] returns one.
GET/POST /api/addresses; PATCH/DELETE /api/addresses/[id]. Address fields camelcase postalCode,isDefault; others as table.
GET/POST/DELETE /api/wishlist; POST/DELETE body `{productId}`.
POST /api/newsletter `{email}` (origin/rate checked).
GET /api/orders (owned paginated), GET /api/orders/[id] (own/admin), POST /api/orders body `{items:[{productId,size,color,quantity}],addressId?:string,shippingAddress?:{name,phone,line1,line2?,city,state,postalCode,country},note?:string,idempotencyKey:string}`. Lock active variants sorted, calculate prices from DB, decrement stock atomically, snapshot addresses/items; idempotent client retry.
POST /api/orders/[id]/cancel customer own pending/confirmed only, restock ONCE.
GET /api/track?number= authenticated own order number only.
Order DTO `{id,orderNumber,userId,status,paymentStatus,subtotalPaise,shippingPaise,totalPaise,shippingAddress,customerNote,trackingNumber,carrier,createdAt,updatedAt,items:[{id,productId,variantId,name,sku,size,color,image,quantity,unitPricePaise,totalPaise}],events:[{id,status,note,createdAt}]}`.

## Admin endpoints (commerce owner)

GET /api/admin/overview returns `{stats:{revenuePaise,orders,customers,lowStock,pendingOrders,creditsPaise,debitsPaise},revenue:[{date,creditPaise,debitPaise}],recentOrders:Order[],lowStockVariants:Variant[],topProducts:[{name,quantity,revenuePaise}]}`.
GET/POST /api/admin/products; PATCH /api/admin/products/[id] body product camelcase DTO (pricePaise etc) + variants optional; never silently remove stock/history. Listing includes inactive and variants. POST variant fields sku,size,color,colorHex,stock,lowStockThreshold. PATCH variants update/reconcile guarded.
GET /api/admin/inventory paginated variants with productName/productImage + movement history optional. POST /api/admin/inventory `{variantId,delta,reason,reference?}` locks and prevents negative stock.
GET /api/admin/orders paginated/filter search,status,paymentStatus; PATCH /api/admin/orders/[id] `{status?,trackingNumber?,carrier?,note?}` allowed forward state machine; cancellation restocks once.
POST /api/admin/orders/[id]/payment `{action:'mark_paid'|'refund',note:string}` records manual confirmation or full refund, ledger credit/debit once; refund only paid cancelled/delivered; no actual payment execution.
GET /api/admin/customers paginated search, PATCH /api/admin/customers/[id] `{isActive:boolean}`; cannot deactivate self or last active admin.
GET/POST /api/admin/ledger paginated; POST `{type,amountPaise,category,note}` manual accounting entry.
GET /api/admin/audit paginated.

## Auth endpoints (auth owner)
POST /api/auth/signup `{name,email,password}`; login `{email,password}`; logout; refresh. GET /api/auth/me returns User or401. PATCH /api/auth/me `{name}`. POST /api/auth/change-password `{currentPassword,newPassword}` revokes other sessions. POST forgot-password `{email}` generic; POST reset-password `{token,password}`. Local mail outbox or dev reset URL must NEVER be returned by production API. Admin bootstrap CLI env, no public promotion endpoint. GET /api/health DB health response no secrets.

## Ownership

Auth/infrastructure: SQL migrations, seed, db/auth/http, auth routes, Docker files, env example, scripts/db*. No commerce/admin handlers, no UI.
Commerce: all listed public/customer+admin commerce route handlers and service modules, server-side tests for transactions if possible. No auth/schema modifications without contract coordination.
Admin UI: src/app/admin/** and src/components/admin/** + src/components/ui/**, Chart.js dashboard and shared admin CSS. Communicate data format gaps. Auth server gate via requireAdmin; client APIs enforce all authorization. No auth or customer UI.
Lead: auth/customer/checkout/storefront integration, security integration tests, package scripts, documentation, final build/run.
