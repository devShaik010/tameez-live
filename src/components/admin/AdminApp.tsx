"use client";
/* eslint-disable @next/next/no-img-element */
import {
  useCallback,
  useEffect,
  useState,
  useId,
  cloneElement,
  isValidElement,
  type ReactElement,
  type FormEvent,
} from "react";
import Link from "next/link";
import { api as clientApi } from "@/lib/client-api";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Line } from "react-chartjs-2";
import {
  Plus,
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from "lucide-react";
import {
  Button,
  Input,
  Textarea,
  Select,
  Card,
  Badge,
  Table,
  Dialog,
} from "@/components/ui";
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
);
export type Variant = {
  id?: string;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  stock: number;
  lowStockThreshold: number;
  active: boolean;
  productName?: string;
  productImage?: string;
  movements?: Movement[];
};
type Movement = {
  id: string;
  delta: number;
  reason: string;
  reference?: string;
  createdAt: string;
};
type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  sport: string;
  pricePaise: number;
  compareAtPaise: number | null;
  image: string;
  images: string[];
  features: string[];
  featured: boolean;
  active: boolean;
  variants: Variant[];
};
type Order = {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalPaise: number;
  createdAt: string;
  carrier: string;
  trackingNumber: string;
  customerNote: string;
  shippingAddress: {
    name: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  items: {
    id: string;
    name: string;
    sku: string;
    size: string;
    color: string;
    quantity: number;
    totalPaise: number;
  }[];
  events: { id: string; status: string; note: string; createdAt: string }[];
};
type Customer = {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: string;
};
type Ledger = {
  id: string;
  type: "credit" | "debit";
  amountPaise: number;
  category: string;
  note: string;
  createdAt: string;
  orderId?: string;
};
type Audit = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorId?: string;
  metadata: unknown;
  createdAt: string;
};
type Row = Product | Variant | Order | Customer | Ledger | Audit;
type Page<T> = { items: T[]; total: number; page: number; pageSize: number };
type Overview = {
  stats: {
    revenuePaise: number;
    orders: number;
    customers: number;
    lowStock: number;
    pendingOrders: number;
    creditsPaise: number;
    debitsPaise: number;
  };
  revenue: { date: string; creditPaise: number; debitPaise: number }[];
  recentOrders: Order[];
  lowStockVariants: Variant[];
  topProducts: { name: string; quantity: number; revenuePaise: number }[];
};
const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format((n || 0) / 100);
const when = (d?: string) =>
  d
    ? new Date(d).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
async function api<T>(path: string, options?: RequestInit): Promise<T> {
  return clientApi<T>(`/api${path}`, options);
}
function useData<T>(path: string) {
  const [revision, setRevision] = useState(0);
  const key = `${path}:${revision}`;
  const [state, setState] = useState<{
    key: string;
    data: T | null;
    error: string;
  }>({ key: "", data: null, error: "" });
  const reload = useCallback(() => setRevision((n) => n + 1), []);
  useEffect(() => {
    if (!path) return;
    let alive = true;
    api<T>(path)
      .then((data) => {
        if (alive) setState({ key, data, error: "" });
      })
      .catch((e) => {
        if (alive) setState({ key, data: null, error: e.message });
      });
    return () => {
      alive = false;
    };
  }, [path, key]);
  return {
    data: state.key === key ? state.data : null,
    error: state.key === key ? state.error : "",
    loading: !!path && state.key !== key,
    reload,
  };
}
function ErrorBox({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="adm-error" role="alert">
      <AlertCircle size={18} />
      <span>{message}</span>
      {retry && (
        <Button variant="secondary" onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  );
}
function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="adm-field">
      <label htmlFor={id}>{label}</label>
      {isValidElement(children)
        ? cloneElement(
            children as ReactElement<{
              id: string;
              "aria-describedby"?: string;
            }>,
            { id, "aria-describedby": hint ? `${id}-hint` : undefined },
          )
        : children}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}
function State({
  loading,
  error,
  empty,
  retry,
}: {
  loading: boolean;
  error: string;
  empty?: boolean;
  retry: () => void;
}) {
  return loading ? (
    <p className="adm-state" role="status">
      Loading store data…
    </p>
  ) : error ? (
    <ErrorBox message={error} retry={retry} />
  ) : empty ? (
    <p className="adm-state">No records match this selection.</p>
  ) : null;
}
const statusTone = (value: string) =>
  ["paid", "delivered", "credit", "active"].includes(value)
    ? "green"
    : ["cancelled", "refunded", "debit", "inactive"].includes(value)
      ? "red"
      : ["pending", "unpaid", "processing"].includes(value)
        ? "amber"
        : "neutral";
function Status({ value }: { value: string }) {
  return <Badge tone={statusTone(value)}>{value.replaceAll("_", " ")}</Badge>;
}
export default function AdminApp({ section }: { section: string }) {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [payment, setPayment] = useState("");
  const [ledgerType, setLedgerType] = useState("");
  const [edit, setEdit] = useState<Product | null | undefined>(undefined);
  const [variant, setVariant] = useState<Variant | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [entry, setEntry] = useState(false);
  const [confirm, setConfirm] = useState<{
    title: string;
    description: string;
    path: string;
    body: unknown;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [mutationError, setMutationError] = useState("");
  const [notice, setNotice] = useState("");
  const resource = section === "finance" ? "ledger" : section;
  const params = new URLSearchParams({
    page: String(page),
    pageSize: "20",
    search: query,
    ...(status ? { status } : {}),
    ...(payment ? { paymentStatus: payment } : {}),
    ...(ledgerType ? { type: ledgerType } : {}),
  });
  const result = useData<Page<Row>>(
    section === "overview" ? "" : `/admin/${resource}?${params}`,
  );
  const title =
    section === "finance"
      ? "Finance"
      : section === "audit"
        ? "Audit log"
        : section.charAt(0).toUpperCase() + section.slice(1);
  const saved = () => {
    setEdit(undefined);
    setVariant(null);
    setEntry(false);
    result.reload();
    setNotice("Changes saved.");
  };
  async function confirmAction() {
    if (!confirm) return;
    setBusy(true);
    setMutationError("");
    try {
      await api(confirm.path, {
        method: "PATCH",
        body: JSON.stringify(confirm.body),
      });
      setConfirm(null);
      saved();
    } catch (e) {
      setMutationError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (section === "overview") return <Dashboard />;
  return (
    <>
      <div className="adm-page-heading">
        <div>
          <p className="adm-kicker">STORE OPERATIONS</p>
          <h1>{title}</h1>
          <p>
            {section === "products"
              ? "Manage the catalog, variants and product availability."
              : section === "inventory"
                ? "Adjust stock with a reason. Every adjustment is recorded."
                : section === "orders"
                  ? "Review orders, fulfilment and manual payment confirmations."
                  : section === "customers"
                    ? "Find customer accounts and manage store access."
                    : section === "finance"
                      ? "Credits and debits recorded in your store ledger."
                      : "A record of administrative changes."}
          </p>
        </div>
        <div className="adm-actions">
          <Button
            variant="secondary"
            onClick={result.reload}
            aria-label="Refresh data"
          >
            <RefreshCw size={16} />
          </Button>
          {section === "products" && (
            <Button onClick={() => setEdit(null)}>
              <Plus size={16} />
              Add product
            </Button>
          )}
          {section === "finance" && (
            <Button onClick={() => setEntry(true)}>
              <Plus size={16} />
              Add entry
            </Button>
          )}
        </div>
      </div>
      {notice && (
        <div className="adm-notice" role="status">
          {notice}
          <Button variant="ghost" onClick={() => setNotice("")}>
            Dismiss
          </Button>
        </div>
      )}
      <Card>
        <form
          className="adm-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(search);
            setPage(1);
          }}
        >
          {!["finance", "audit"].includes(section) && (
            <>
              <div className="adm-search">
                <Search size={18} />
                <Input
                  aria-label={`Search ${title.toLowerCase()}`}
                  placeholder={`Search ${title.toLowerCase()}`}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Button variant="secondary" type="submit">
                Search
              </Button>
            </>
          )}
          {section === "finance" && (
            <Select
              aria-label="Entry type filter"
              value={ledgerType}
              onChange={(e) => {
                setLedgerType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All entry types</option>
              <option value="credit">Credits</option>
              <option value="debit">Debits</option>
            </Select>
          )}
          {section === "audit" && (
            <span className="adm-help">
              Administrative changes, newest first.
            </span>
          )}
          {section === "orders" && (
            <>
              <Select
                aria-label="Order status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All order statuses</option>
                {[
                  "pending",
                  "confirmed",
                  "processing",
                  "shipped",
                  "delivered",
                  "cancelled",
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
              <Select
                aria-label="Payment status"
                value={payment}
                onChange={(e) => {
                  setPayment(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All payments</option>
                {["unpaid", "paid", "refunded"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </>
          )}
        </form>
        <State
          loading={result.loading}
          error={result.error}
          empty={!result.data?.items.length}
          retry={result.reload}
        />
        {!result.loading && !result.error && !!result.data?.items.length && (
          <>
            {section === "products" && (
              <Table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Variants / stock</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(result.data.items as Product[]).map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div className="adm-product-name">
                          <img src={p.image} alt="" />
                          <div>
                            <strong>{p.name}</strong>
                            <small>{p.slug}</small>
                          </div>
                        </div>
                      </td>
                      <td>{p.category}</td>
                      <td>{money(p.pricePaise)}</td>
                      <td>
                        {p.variants.length} /{" "}
                        {p.variants.reduce((n, v) => n + v.stock, 0)}
                      </td>
                      <td>
                        <Status value={p.active ? "active" : "inactive"} />
                      </td>
                      <td>
                        <div className="adm-actions">
                          <Button
                            variant="secondary"
                            onClick={() => setEdit(p)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant={p.active ? "destructive" : "secondary"}
                            onClick={() => {
                              setMutationError("");
                              setConfirm({
                                title: p.active
                                  ? "Archive product?"
                                  : "Restore product?",
                                description: `${p.name} ${p.active ? "will be hidden from the storefront. Existing orders and stock history are kept." : "will become available on the storefront."}`,
                                path: `/admin/products/${p.id}`,
                                body: { active: !p.active },
                              });
                            }}
                          >
                            {p.active ? "Archive" : "Restore"}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
            {section === "inventory" && (
              <Table>
                <thead>
                  <tr>
                    <th>Product / SKU</th>
                    <th>Variant</th>
                    <th>On hand</th>
                    <th>Low stock at</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(result.data.items as Variant[]).map((v) => (
                    <tr key={v.id}>
                      <td>
                        <strong>{v.productName}</strong>
                        <small>{v.sku}</small>
                      </td>
                      <td>
                        {v.size} / {v.color}
                      </td>
                      <td>
                        <Badge
                          tone={
                            v.stock <= v.lowStockThreshold ? "red" : "green"
                          }
                        >
                          {v.stock}
                        </Badge>
                      </td>
                      <td>{v.lowStockThreshold}</td>
                      <td>
                        <Status value={v.active ? "active" : "inactive"} />
                      </td>
                      <td>
                        <Button
                          variant="secondary"
                          onClick={() => setVariant(v)}
                        >
                          Adjust / history
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
            {section === "orders" && (
              <OrderTable
                orders={result.data.items as Order[]}
                open={setOrder}
              />
            )}
            {section === "customers" && (
              <Table>
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Role</th>
                    <th>Joined</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(result.data.items as Customer[]).map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.name}</strong>
                        <small>{c.email}</small>
                      </td>
                      <td>{c.role}</td>
                      <td>{when(c.createdAt)}</td>
                      <td>
                        <Status value={c.isActive ? "active" : "inactive"} />
                      </td>
                      <td>
                        <Button
                          variant={c.isActive ? "destructive" : "secondary"}
                          onClick={() => {
                            setMutationError("");
                            setConfirm({
                              title: c.isActive
                                ? "Deactivate account?"
                                : "Reactivate account?",
                              description: `${c.name} (${c.email}) ${c.isActive ? "will lose access to the store account. Their order history is retained." : "will regain access to the store account."}`,
                              path: `/admin/customers/${c.id}`,
                              body: { isActive: !c.isActive },
                            });
                          }}
                        >
                          {c.isActive ? "Deactivate" : "Reactivate"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
            {section === "finance" && (
              <Table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>Category</th>
                    <th>Note / order</th>
                  </tr>
                </thead>
                <tbody>
                  {(result.data.items as Ledger[]).map((l) => (
                    <tr key={l.id}>
                      <td>{when(l.createdAt)}</td>
                      <td>
                        <Status value={l.type} />
                      </td>
                      <td
                        className={
                          l.type === "credit"
                            ? "adm-money-credit"
                            : "adm-money-debit"
                        }
                      >
                        {l.type === "debit" ? "−" : "+"}
                        {money(l.amountPaise)}
                      </td>
                      <td>{l.category}</td>
                      <td>
                        {l.note}
                        <small>{l.orderId || "Manual entry"}</small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
            {section === "audit" && (
              <Table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Action</th>
                    <th>Entity</th>
                    <th>Actor</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {(result.data.items as Audit[]).map((a) => (
                    <tr key={a.id}>
                      <td>{when(a.createdAt)}</td>
                      <td>{a.action}</td>
                      <td>
                        {a.entityType}
                        <small>{a.entityId}</small>
                      </td>
                      <td>{a.actorId || "System"}</td>
                      <td>
                        <details>
                          <summary>View details</summary>
                          <pre>{JSON.stringify(a.metadata, null, 2)}</pre>
                        </details>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </>
        )}
        {result.data && (
          <div className="adm-pagination">
            <span>
              {result.data.total} records · Page {page} of{" "}
              {Math.max(1, Math.ceil(result.data.total / 20))}
            </span>
            <div className="adm-actions">
              <Button
                variant="secondary"
                disabled={page === 1 || result.loading}
                onClick={() => setPage((n) => n - 1)}
                aria-label="Previous page"
              >
                <ChevronLeft size={16} />
              </Button>
              <Button
                variant="secondary"
                disabled={page * 20 >= result.data.total || result.loading}
                onClick={() => setPage((n) => n + 1)}
                aria-label="Next page"
              >
                <ChevronRight size={16} />
              </Button>
            </div>
          </div>
        )}
      </Card>
      <Dialog
        open={edit !== undefined}
        onOpenChange={(v) => {
          if (!v) setEdit(undefined);
        }}
        title={edit ? "Edit product" : "Add product"}
        description="Prices are in rupees. Stock changes are recorded with inventory history."
      >
        {edit !== undefined && <ProductEditor product={edit} saved={saved} />}
      </Dialog>
      <Dialog
        open={!!variant}
        onOpenChange={(v) => {
          if (!v) setVariant(null);
        }}
        title="Adjust inventory"
        description="Stock changes are recorded against your admin account."
      >
        {variant && <InventoryEditor variant={variant} saved={saved} />}
      </Dialog>
      <Dialog
        open={!!order}
        onOpenChange={(v) => {
          if (!v) setOrder(null);
        }}
        title={order?.orderNumber || "Order details"}
        description="Review snapshots, update fulfilment and record manual payment confirmations."
      >
        {order && <OrderEditor id={order.id} changed={result.reload} />}
      </Dialog>
      <Dialog
        open={entry}
        onOpenChange={setEntry}
        title="Add ledger entry"
        description="This records an accounting entry. It does not move money."
      >
        {entry && <LedgerEditor saved={saved} />}
      </Dialog>
      <Dialog
        open={!!confirm}
        onOpenChange={(v) => {
          if (!v && !busy) setConfirm(null);
        }}
        title={confirm?.title || "Confirm change"}
        description={confirm?.description}
      >
        {mutationError && <ErrorBox message={mutationError} />}
        <div className="adm-dialog-actions">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => setConfirm(null)}
          >
            Cancel
          </Button>
          <Button variant="destructive" disabled={busy} onClick={confirmAction}>
            {busy ? "Saving…" : "Confirm change"}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
function OrderTable({
  orders,
  open,
}: {
  orders: Order[];
  open?: (order: Order) => void;
}) {
  return (
    <Table>
      <thead>
        <tr>
          <th>Order</th>
          <th>Customer</th>
          <th>Placed</th>
          <th>Total</th>
          <th>Order status</th>
          <th>Payment</th>
          <th>Details</th>
        </tr>
      </thead>
      <tbody>
        {orders.map((o) => (
          <tr key={o.id}>
            <td>
              <strong>{o.orderNumber}</strong>
            </td>
            <td>{o.shippingAddress?.name || "—"}</td>
            <td>{when(o.createdAt)}</td>
            <td>{money(o.totalPaise)}</td>
            <td>
              <Status value={o.status} />
            </td>
            <td>
              <Status value={o.paymentStatus} />
            </td>
            <td>
              {open ? (
                <Button variant="secondary" onClick={() => open(o)}>
                  View order
                </Button>
              ) : (
                <Link href="/admin/orders">View orders</Link>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
function Dashboard() {
  const { data, loading, error, reload } = useData<Overview>("/admin/overview");
  return (
    <>
      <div className="adm-page-heading">
        <div>
          <p className="adm-kicker">STORE OPERATIONS</p>
          <h1>Overview</h1>
          <p>Sales, orders and stock from your store database.</p>
        </div>
        <Button variant="secondary" onClick={reload}>
          <RefreshCw size={16} />
          Refresh
        </Button>
      </div>
      <State loading={loading} error={error} retry={reload} />
      {!loading && !error && data && (
        <>
          <div className="adm-stats">
            {[
              { label: "Revenue", value: money(data.stats.revenuePaise) },
              { label: "Orders", value: data.stats.orders },
              { label: "Customers", value: data.stats.customers },
              { label: "Low-stock variants", value: data.stats.lowStock },
              { label: "Pending orders", value: data.stats.pendingOrders },
              {
                label: "Ledger credits",
                value: money(data.stats.creditsPaise),
                tone: "adm-money-credit",
              },
              {
                label: "Ledger debits",
                value: `−${money(data.stats.debitsPaise)}`,
                tone: "adm-money-debit",
              },
            ].map((s) => (
              <Card key={s.label}>
                <span>{s.label}</span>
                <strong className={s.tone}>{s.value}</strong>
              </Card>
            ))}
          </div>
          <Card>
            <div className="adm-card-heading">
              <h2>Recorded cash flow</h2>
              <span>Credits and debits · INR</span>
            </div>
            {data.revenue.length ? (
              <div className="adm-chart">
                <Line
                  aria-label="Recorded daily credits and debits in INR"
                  role="img"
                  data={{
                    labels: data.revenue.map((r) =>
                      new Date(r.date).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      }),
                    ),
                    datasets: [
                      {
                        label: "Credits ₹",
                        data: data.revenue.map((r) => r.creditPaise / 100),
                        borderColor: "#15803d",
                        backgroundColor: "#15803d15",
                        fill: true,
                        tension: 0.2,
                      },
                      {
                        label: "Debits ₹",
                        data: data.revenue.map((r) => r.debitPaise / 100),
                        borderColor: "#dc2626",
                        backgroundColor: "#dc262610",
                        fill: true,
                        tension: 0.2,
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    animation: false,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: "bottom" } },
                    scales: {
                      y: {
                        beginAtZero: true,
                        ticks: { callback: (value) => `₹${value}` },
                      },
                    },
                  }}
                />
              </div>
            ) : (
              <p className="adm-state">
                No cash flow entries yet. Recorded payments and manual entries
                will appear here.
              </p>
            )}
          </Card>
          <div className="adm-dashboard-grid">
            <Card>
              <div className="adm-card-heading">
                <h2>Low stock</h2>
                <Link href="/admin/inventory">Manage stock</Link>
              </div>
              {data.lowStockVariants.length ? (
                <Table>
                  <thead>
                    <tr>
                      <th>Product / variant</th>
                      <th>Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.lowStockVariants.map((v) => (
                      <tr key={v.id}>
                        <td>
                          {v.productName || v.sku}
                          <small>
                            {v.size} / {v.color}
                          </small>
                        </td>
                        <td>
                          <Badge tone="red">{v.stock}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <p className="adm-state">No low-stock variants.</p>
              )}
            </Card>
            <Card>
              <div className="adm-card-heading">
                <h2>Top products</h2>
                <span>By paid product revenue</span>
              </div>
              {data.topProducts.length ? (
                <Table>
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Units</th>
                      <th>Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topProducts.map((p, i) => (
                      <tr key={`${p.name}-${i}`}>
                        <td>{p.name}</td>
                        <td>{p.quantity}</td>
                        <td>{money(p.revenuePaise)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <p className="adm-state">No product sales yet.</p>
              )}
            </Card>
          </div>
          <Card>
            <div className="adm-card-heading">
              <h2>Recent orders</h2>
              <Link href="/admin/orders">Manage orders</Link>
            </div>
            {data.recentOrders.length ? (
              <OrderTable orders={data.recentOrders} />
            ) : (
              <p className="adm-state">No orders yet.</p>
            )}
          </Card>
        </>
      )}
    </>
  );
}
const blankVariant = (): Variant => ({
  sku: "",
  size: "",
  color: "",
  colorHex: "#111111",
  stock: 0,
  lowStockThreshold: 5,
  active: true,
});
function ProductEditor({
  product,
  saved,
}: {
  product: Product | null;
  saved: () => void;
}) {
  const [name, setName] = useState(product?.name || "");
  const [slug, setSlug] = useState(product?.slug || "");
  const [category, setCategory] = useState(product?.category || "Gloves");
  const [sport, setSport] = useState(product?.sport || "Boxing");
  const [description, setDescription] = useState(product?.description || "");
  const [price, setPrice] = useState(
    product ? String(product.pricePaise / 100) : "",
  );
  const [compare, setCompare] = useState(
    product?.compareAtPaise ? String(product.compareAtPaise / 100) : "",
  );
  const [image, setImage] = useState(product?.image || "");
  const [images, setImages] = useState(product?.images.join("\n") || "");
  const [features, setFeatures] = useState(product?.features.join("\n") || "");
  const [active, setActive] = useState(product?.active ?? true);
  const [featured, setFeatured] = useState(product?.featured ?? false);
  const [variants, setVariants] = useState<Variant[]>(
    product?.variants.map((v) => ({ ...v })) || [blankVariant()],
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const updateVariant = (
    i: number,
    key: keyof Variant,
    value: string | number | boolean,
  ) =>
    setVariants((vs) =>
      vs.map((v, n) => (n === i ? { ...v, [key]: value } : v)),
    );
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!variants.length) {
      setError("Add at least one variant.");
      return;
    }
    if (new Set(variants.map((v) => v.sku)).size !== variants.length) {
      setError("Each variant needs a unique SKU.");
      return;
    }
    if (
      new Set(variants.map((v) => `${v.size}/${v.color}`)).size !==
      variants.length
    ) {
      setError("Each size and colour combination must be unique.");
      return;
    }
    setBusy(true);
    try {
      await api(product ? `/admin/products/${product.id}` : "/admin/products", {
        method: product ? "PATCH" : "POST",
        body: JSON.stringify({
          name,
          slug,
          category,
          sport,
          description,
          pricePaise: Math.round(Number(price) * 100),
          compareAtPaise: compare ? Math.round(Number(compare) * 100) : null,
          image,
          images: (images.trim() || image)
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          features: features
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          active,
          featured,
          variants: variants.map(
            ({
              id,
              sku,
              size,
              color,
              colorHex,
              stock,
              lowStockThreshold,
              active,
            }) => ({
              ...(id ? { id } : {}),
              sku,
              size,
              color,
              colorHex,
              stock,
              lowStockThreshold,
              active,
            }),
          ),
        }),
      });
      saved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="adm-form">
      {error && <ErrorBox message={error} />}
      <div className="adm-form-grid">
        <Field label="Product name">
          <Input
            required
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="URL slug" hint="Lowercase letters, numbers and hyphens.">
          <Input
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
          />
        </Field>
        <Field label="Category">
          <Input
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </Field>
        <Field label="Sport">
          <Input
            required
            value={sport}
            onChange={(e) => setSport(e.target.value)}
          />
        </Field>
        <Field label="Price (₹)">
          <Input
            type="number"
            min="0"
            max="10000000"
            step="0.01"
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </Field>
        <Field
          label="Compare-at price (₹)"
          hint="Leave blank when there is no comparison price."
        >
          <Input
            type="number"
            min="0"
            max="10000000"
            step="0.01"
            value={compare}
            onChange={(e) => setCompare(e.target.value)}
          />
        </Field>
      </div>
      <Field label="Description">
        <Textarea
          required
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <Field
        label="Primary image URL"
        hint="Use a local path such as /intro/intro-01.png or an https URL."
      >
        <Input
          required
          value={image}
          onChange={(e) => setImage(e.target.value)}
        />
      </Field>
      <Field
        label="Upload image"
        hint="JPEG, PNG, WebP or AVIF. Maximum 8 MB. Uploaded images are optimized automatically."
      >
        <Input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          disabled={busy}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            setBusy(true);
            setError("");
            try {
              const data = new FormData();
              data.append("file", file);
              const response = await fetch("/api/admin/media", {
                method: "POST",
                body: data,
                credentials: "same-origin",
              });
              const json = await response.json();
              if (!response.ok)
                throw new Error(json.error || "Image upload failed");
              setImage(json.data.url);
              if (!images.trim()) setImages(json.data.url);
            } catch (error) {
              setError(
                error instanceof Error ? error.message : "Image upload failed",
              );
            } finally {
              setBusy(false);
              event.target.value = "";
            }
          }}
        />
      </Field>
      <div className="adm-form-grid">
        <Field label="Gallery image URLs" hint="One image URL per line.">
          <Textarea
            rows={3}
            value={images}
            onChange={(e) => setImages(e.target.value)}
          />
        </Field>
        <Field label="Product features" hint="One feature per line.">
          <Textarea
            rows={3}
            value={features}
            onChange={(e) => setFeatures(e.target.value)}
          />
        </Field>
      </div>
      <div className="adm-checks">
        <label>
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
          />
          Available in store
        </label>
        <label>
          <input
            type="checkbox"
            checked={featured}
            onChange={(e) => setFeatured(e.target.checked)}
          />
          Featured product
        </label>
      </div>
      <div className="adm-card-heading">
        <h3>Variants</h3>
        <Button
          type="button"
          variant="secondary"
          onClick={() => setVariants((v) => [...v, blankVariant()])}
        >
          <Plus size={16} />
          Add variant
        </Button>
      </div>
      <p className="adm-help">
        Existing variants are retained. Deactivate a variant to stop selling it.
        Use Inventory for stock adjustments with a reason.
      </p>
      {variants.map((v, i) => (
        <fieldset className="adm-variant-form" key={v.id || i}>
          <legend>
            Variant {i + 1}
            {v.id ? " · existing" : " · new"}
          </legend>
          <div className="adm-form-grid">
            <Field label="SKU">
              <Input
                required
                value={v.sku}
                onChange={(e) => updateVariant(i, "sku", e.target.value)}
              />
            </Field>
            <Field label="Size">
              <Input
                required
                value={v.size}
                onChange={(e) => updateVariant(i, "size", e.target.value)}
              />
            </Field>
            <Field label="Colour">
              <Input
                required
                value={v.color}
                onChange={(e) => updateVariant(i, "color", e.target.value)}
              />
            </Field>
            <Field label="Colour hex">
              <Input
                required
                pattern="#[0-9a-fA-F]{6}"
                value={v.colorHex}
                onChange={(e) => updateVariant(i, "colorHex", e.target.value)}
              />
            </Field>
            <Field
              label={
                v.id ? "Current stock (adjust in Inventory)" : "Opening stock"
              }
            >
              <Input
                type="number"
                min="0"
                max="1000000"
                required
                disabled={!!v.id}
                value={v.stock}
                onChange={(e) =>
                  updateVariant(i, "stock", Number(e.target.value))
                }
              />
            </Field>
            <Field label="Low stock threshold">
              <Input
                type="number"
                min="0"
                max="1000000"
                required
                value={v.lowStockThreshold}
                onChange={(e) =>
                  updateVariant(i, "lowStockThreshold", Number(e.target.value))
                }
              />
            </Field>
          </div>
          <label className="adm-checkbox">
            <input
              type="checkbox"
              checked={v.active}
              onChange={(e) => updateVariant(i, "active", e.target.checked)}
            />
            Variant active
          </label>
          {!v.id && variants.length > 1 && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setVariants((vs) => vs.filter((_, n) => n !== i))}
            >
              Remove new variant
            </Button>
          )}
        </fieldset>
      ))}
      <div className="adm-dialog-actions">
        <Button disabled={busy} type="submit">
          {busy ? "Saving product…" : "Save product"}
        </Button>
      </div>
    </form>
  );
}
function InventoryEditor({
  variant,
  saved,
}: {
  variant: Variant;
  saved: () => void;
}) {
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!Number.isInteger(Number(delta)) || Number(delta) === 0) {
      setError("Enter a nonzero whole-number adjustment.");
      return;
    }
    if (variant.stock + Number(delta) < 0) {
      setError("This adjustment would make stock negative.");
      return;
    }
    setBusy(true);
    try {
      await api("/admin/inventory", {
        method: "POST",
        body: JSON.stringify({
          variantId: variant.id,
          delta: Number(delta),
          reason,
          reference,
        }),
      });
      saved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p>
        <strong>{variant.productName || variant.sku}</strong>
        <br />
        {variant.sku} · {variant.size} / {variant.color}
      </p>
      <p>
        Current stock: <strong>{variant.stock}</strong>
      </p>
      <form className="adm-form" onSubmit={submit}>
        {error && <ErrorBox message={error} />}
        <Field
          label="Stock adjustment"
          hint="Positive adds units; negative removes units."
        >
          <Input
            type="number"
            required
            step="1"
            min={-variant.stock}
            max="1000000"
            value={delta}
            onChange={(e) => setDelta(e.target.value)}
          />
        </Field>
        {delta && (
          <p>
            Stock after adjustment:{" "}
            <strong>{variant.stock + Number(delta)}</strong>
          </p>
        )}
        <Field label="Reason">
          <Textarea
            required
            minLength={3}
            maxLength={1000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Supplier delivery received"
          />
        </Field>
        <Field label="Reference (optional)">
          <Input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </Field>
        <Button disabled={busy}>
          {busy ? "Recording…" : "Record adjustment"}
        </Button>
      </form>
      <h3 className="adm-subheading">Movement history</h3>
      {variant.movements?.length ? (
        <Table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Change</th>
              <th>Reason</th>
              <th>Reference</th>
            </tr>
          </thead>
          <tbody>
            {variant.movements.map((m) => (
              <tr key={m.id}>
                <td>{when(m.createdAt)}</td>
                <td
                  className={
                    m.delta > 0 ? "adm-money-credit" : "adm-money-debit"
                  }
                >
                  {m.delta > 0 ? "+" : ""}
                  {m.delta}
                </td>
                <td>{m.reason}</td>
                <td>{m.reference || "—"}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p className="adm-help">
          No recorded movements available for this variant.
        </p>
      )}
    </>
  );
}
function LedgerEditor({ saved }: { saved: () => void }) {
  const [type, setType] = useState("credit");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/admin/ledger", {
        method: "POST",
        body: JSON.stringify({
          type,
          amountPaise: Math.round(Number(amount) * 100),
          category,
          note,
        }),
      });
      saved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="adm-form">
      {error && <ErrorBox message={error} />}
      <Field label="Entry type">
        <Select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="credit">Credit — money received</option>
          <option value="debit">Debit — money spent / returned</option>
        </Select>
      </Field>
      <Field label="Amount (₹)">
        <Input
          required
          type="number"
          min="0.01"
          max="10000000"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </Field>
      <Field label="Category">
        <Input
          required
          minLength={2}
          maxLength={100}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="e.g. Packaging"
        />
      </Field>
      <Field label="Accounting note">
        <Textarea
          required
          minLength={3}
          maxLength={2000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <p className={type === "credit" ? "adm-money-credit" : "adm-money-debit"}>
        {type === "credit" ? "+" : "−"}
        {money(Math.round(Number(amount) * 100))}
      </p>
      <Button disabled={busy}>
        {busy ? "Recording entry…" : "Record entry"}
      </Button>
    </form>
  );
}
const transitions: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};
function OrderEditor({ id, changed }: { id: string; changed: () => void }) {
  const {
    data: order,
    loading,
    error,
    reload,
  } = useData<Order>(`/orders/${id}`);
  const [next, setNext] = useState("");
  const [carrier, setCarrier] = useState("");
  const [tracking, setTracking] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [mutationError, setMutationError] = useState("");
  const [notice, setNotice] = useState("");
  const [payment, setPayment] = useState<"mark_paid" | "refund" | null>(null);
  const [paymentNote, setPaymentNote] = useState("");
  const [cancel, setCancel] = useState(false);
  async function update() {
    setBusy(true);
    setMutationError("");
    try {
      await api(`/admin/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          ...(next ? { status: next } : {}),
          ...(carrier ? { carrier } : {}),
          ...(tracking ? { trackingNumber: tracking } : {}),
          note,
        }),
      });
      setCancel(false);
      setNext("");
      setNotice("Order updated.");
      reload();
      changed();
    } catch (e) {
      setMutationError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function recordPayment(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMutationError("");
    try {
      await api(`/admin/orders/${id}/payment`, {
        method: "POST",
        body: JSON.stringify({ action: payment, note: paymentNote }),
      });
      setPayment(null);
      setPaymentNote("");
      setNotice("Payment record updated. No money was moved by this action.");
      reload();
      changed();
    } catch (e) {
      setMutationError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <State loading={loading} error={error} retry={reload} />
      {mutationError && <ErrorBox message={mutationError} />}
      {notice && (
        <p role="status" className="adm-notice">
          {notice}
        </p>
      )}
      {order && !loading && !error && (
        <>
          <div className="adm-order-summary">
            <Status value={order.status} />
            <Status value={order.paymentStatus} />
            <strong>{money(order.totalPaise)}</strong>
            <span>{when(order.createdAt)}</span>
          </div>
          <div className="adm-form-grid">
            <Card>
              <h3>Ship to</h3>
              <p>
                {order.shippingAddress.name}
                <br />
                {order.shippingAddress.phone}
                <br />
                {order.shippingAddress.line1}
                <br />
                {order.shippingAddress.line2}
                {order.shippingAddress.line2 && <br />}
                {order.shippingAddress.city}, {order.shippingAddress.state}{" "}
                {order.shippingAddress.postalCode}
                <br />
                {order.shippingAddress.country}
              </p>
            </Card>
            <Card>
              <h3>Tracking</h3>
              <p>
                {order.carrier || "No carrier recorded"}
                <br />
                {order.trackingNumber || "No tracking number"}
              </p>
              <h3>Customer note</h3>
              <p>{order.customerNote || "No note provided."}</p>
            </Card>
          </div>
          <Table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Variant / SKU</th>
                <th>Quantity</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((i) => (
                <tr key={i.id}>
                  <td>{i.name}</td>
                  <td>
                    {i.size} / {i.color}
                    <small>{i.sku}</small>
                  </td>
                  <td>{i.quantity}</td>
                  <td>{money(i.totalPaise)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          {order.status !== "cancelled" && order.status !== "delivered" && (
            <form
              className="adm-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (next === "cancelled") setCancel(true);
                else void update();
              }}
            >
              <h3>Update fulfilment</h3>
              <Field label="Next status">
                <Select value={next} onChange={(e) => setNext(e.target.value)}>
                  <option value="">Keep {order.status}</option>
                  {(transitions[order.status] || []).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="adm-form-grid">
                <Field label="Carrier">
                  <Input
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    placeholder={order.carrier || "Carrier name"}
                  />
                </Field>
                <Field label="Tracking number">
                  <Input
                    value={tracking}
                    onChange={(e) => setTracking(e.target.value)}
                    placeholder={order.trackingNumber || "Tracking number"}
                  />
                </Field>
              </div>
              <Field label="Update note">
                <Textarea
                  required
                  minLength={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </Field>
              {cancel ? (
                <div className="adm-confirm-inline">
                  <p>
                    Cancel this order? Inventory will be restored once. Payment
                    records are handled separately.
                  </p>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={busy}
                    onClick={update}
                  >
                    Confirm cancellation
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setCancel(false)}
                  >
                    Keep order
                  </Button>
                </div>
              ) : (
                <Button disabled={busy}>
                  {busy ? "Saving…" : "Save order update"}
                </Button>
              )}
            </form>
          )}
          <div className="adm-payment-actions">
            <h3>Manual payment record</h3>
            <p>
              Confirm funds received outside this store or record a refund
              already made. These actions update accounting only; they do not
              charge a card or send a refund.
            </p>
            {order.paymentStatus === "unpaid" &&
              order.status !== "cancelled" && (
                <Button
                  variant="secondary"
                  onClick={() => setPayment("mark_paid")}
                >
                  Record payment received
                </Button>
              )}
            {order.paymentStatus === "paid" &&
              ["cancelled", "delivered"].includes(order.status) && (
                <Button
                  variant="destructive"
                  onClick={() => setPayment("refund")}
                >
                  Record full refund
                </Button>
              )}
            {order.paymentStatus === "paid" &&
              !["cancelled", "delivered"].includes(order.status) && (
                <p className="adm-help">
                  Refund recording is available after cancellation or delivery.
                </p>
              )}
            {payment && (
              <form onSubmit={recordPayment} className="adm-confirm-inline">
                <h3>
                  {payment === "refund"
                    ? "Confirm refund record"
                    : "Confirm payment receipt"}
                </h3>
                <p>
                  {payment === "refund"
                    ? "Confirm that the full refund was already issued externally."
                    : "Confirm that the full order amount was received externally."}
                </p>
                <Field label="Payment evidence / note">
                  <Textarea
                    required
                    minLength={3}
                    maxLength={2000}
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                  />
                </Field>
                <div className="adm-actions">
                  <Button
                    disabled={busy}
                    variant={payment === "refund" ? "destructive" : "default"}
                  >
                    {busy ? "Recording…" : "Confirm accounting record"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => setPayment(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </div>
          <h3 className="adm-subheading">Order history</h3>
          {order.events.length ? (
            <ol className="adm-events">
              {order.events.map((e) => (
                <li key={e.id}>
                  <strong>{e.status}</strong>
                  <span>{when(e.createdAt)}</span>
                  <p>{e.note || "—"}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p>No events recorded.</p>
          )}
        </>
      )}
    </>
  );
}
