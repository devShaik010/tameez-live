"use client";
import { localizedFormMessages } from "@/i18n/validation";

import { useI18n } from "@/i18n/LocaleProvider";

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
const when = (d?: string, locale: "ar" | "en" = "en") =>
  d
    ? new Date(d).toLocaleString(locale === "ar" ? "ar-IN" : "en-IN", {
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
  const { t } = useI18n();
  return (
    <div className="adm-error" role="alert">
      <AlertCircle size={18} />
      <span>{t(message)}</span>
      {retry && (
        <Button variant="secondary" onClick={retry}>
          {t("Try again ")}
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
  const { t } = useI18n();
  const id = useId();
  return (
    <div className="adm-field">
      <label htmlFor={id}>{t(label)}</label>
      {isValidElement(children)
        ? cloneElement(
            children as ReactElement<{
              id: string;
              "aria-describedby"?: string;
            }>,
            { id, "aria-describedby": hint ? `${id}-hint` : undefined },
          )
        : children}
      {hint && <small id={`${id}-hint`}>{t(hint)}</small>}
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
  const { t } = useI18n();
  return loading ? (
    <p className="adm-state" role="status">
      {t("Loading store data… ")}
    </p>
  ) : error ? (
    <ErrorBox message={error} retry={retry} />
  ) : empty ? (
    <p className="adm-state">{t("No records match this selection.")}</p>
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
  const { t } = useI18n();
  return (
    <Badge tone={statusTone(value)}>{t(value.replaceAll("_", " "))}</Badge>
  );
}
export default function AdminApp({ section }: { section: string }) {
  const { t, locale } = useI18n();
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
          <p className="adm-kicker">{t("STORE OPERATIONS")}</p>
          <h1>{t(title)}</h1>
          <p>
            {t(
              section === "products"
                ? "Manage the catalog, variants and product availability."
                : section === "inventory"
                  ? "Adjust stock with a reason. Every adjustment is recorded."
                  : section === "orders"
                    ? "Review orders, fulfilment and manual payment confirmations."
                    : section === "customers"
                      ? "Find customer accounts and manage store access."
                      : section === "finance"
                        ? "Credits and debits recorded in your store ledger."
                        : "A record of administrative changes.",
            )}
          </p>
        </div>
        <div className="adm-actions">
          <Button
            variant="secondary"
            onClick={result.reload}
            aria-label={t("Refresh data")}
          >
            <RefreshCw size={16} />
          </Button>
          {section === "products" && (
            <Button onClick={() => setEdit(null)}>
              <Plus size={16} />
              {t("Add product ")}
            </Button>
          )}
          {section === "finance" && (
            <Button onClick={() => setEntry(true)}>
              <Plus size={16} />
              {t("Add entry ")}
            </Button>
          )}
        </div>
      </div>
      {notice && (
        <div className="adm-notice" role="status">
          {t(notice)}
          <Button variant="ghost" onClick={() => setNotice("")}>
            {t("Dismiss ")}
          </Button>
        </div>
      )}
      <Card>
        <form
          {...localizedFormMessages(locale, t)}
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
                  aria-label={t(`Search ${title.toLowerCase()}`)}
                  placeholder={t(`Search ${title.toLowerCase()}`)}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Button variant="secondary" type="submit">
                {t("Search ")}
              </Button>
            </>
          )}
          {section === "finance" && (
            <Select
              aria-label={t("Entry type filter")}
              value={ledgerType}
              onChange={(e) => {
                setLedgerType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{t("All entry types")}</option>
              <option value="credit">{t("Credits")}</option>
              <option value="debit">{t("Debits")}</option>
            </Select>
          )}
          {section === "audit" && (
            <span className="adm-help">
              {t("Administrative changes, newest first. ")}
            </span>
          )}
          {section === "orders" && (
            <>
              <Select
                aria-label={t("Order status")}
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("All order statuses")}</option>
                {[
                  "pending",
                  "confirmed",
                  "processing",
                  "shipped",
                  "delivered",
                  "cancelled",
                ].map((s) => (
                  <option value={s} key={s}>
                    {t(s)}
                  </option>
                ))}
              </Select>
              <Select
                aria-label={t("Payment status")}
                value={payment}
                onChange={(e) => {
                  setPayment(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("All payments")}</option>
                {["unpaid", "paid", "refunded"].map((s) => (
                  <option value={s} key={s}>
                    {t(s)}
                  </option>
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
                    <th>{t("Product")}</th>
                    <th>{t("Category")}</th>
                    <th>{t("Price")}</th>
                    <th>{t("Variants / stock")}</th>
                    <th>{t("Status")}</th>
                    <th>{t("Actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(result.data.items as Product[]).map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div className="adm-product-name">
                          <img src={p.image} alt="" />
                          <div>
                            <strong>{t(p.name)}</strong>
                            <small>{t(p.slug)}</small>
                          </div>
                        </div>
                      </td>
                      <td>{t(p.category)}</td>
                      <td>{t(money(p.pricePaise))}</td>
                      <td>
                        {p.variants.length} /{t(" ")}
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
                            {t("Edit ")}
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
                            {t(p.active ? "Archive" : "Restore")}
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
                    <th>{t("Product / SKU")}</th>
                    <th>{t("Variant")}</th>
                    <th>{t("On hand")}</th>
                    <th>{t("Low stock at")}</th>
                    <th>{t("Status")}</th>
                    <th>{t("Actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(result.data.items as Variant[]).map((v) => (
                    <tr key={v.id}>
                      <td>
                        <strong>{t(v.productName)}</strong>
                        <small>
                          <bdi dir="ltr">{v.sku}</bdi>
                        </small>
                      </td>
                      <td>
                        {t(v.size)} / {t(v.color)}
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
                          {t("Adjust / history ")}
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
                    <th>{t("Customer")}</th>
                    <th>{t("Role")}</th>
                    <th>{t("Joined")}</th>
                    <th>{t("Status")}</th>
                    <th>{t("Actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(result.data.items as Customer[]).map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.name}</strong>
                        <small>
                          <bdi dir="ltr">{c.email}</bdi>
                        </small>
                      </td>
                      <td>{t(c.role)}</td>
                      <td>{t(when(c.createdAt, locale))}</td>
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
                          {t(c.isActive ? "Deactivate" : "Reactivate")}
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
                    <th>{t("Date")}</th>
                    <th>{t("Type")}</th>
                    <th>{t("Amount")}</th>
                    <th>{t("Category")}</th>
                    <th>{t("Note / order")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(result.data.items as Ledger[]).map((l) => (
                    <tr key={l.id}>
                      <td>{t(when(l.createdAt, locale))}</td>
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
                        {t(l.type === "debit" ? "−" : "+")}
                        {t(money(l.amountPaise))}
                      </td>
                      <td>{t(l.category)}</td>
                      <td>
                        {l.note}
                        <small>{t(l.orderId || "Manual entry")}</small>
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
                    <th>{t("Date")}</th>
                    <th>{t("Action")}</th>
                    <th>{t("Entity")}</th>
                    <th>{t("Actor")}</th>
                    <th>{t("Details")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(result.data.items as Audit[]).map((a) => (
                    <tr key={a.id}>
                      <td>{t(when(a.createdAt, locale))}</td>
                      <td>{t(a.action)}</td>
                      <td>
                        {t(a.entityType)}
                        <small>{t(a.entityId)}</small>
                      </td>
                      <td>{t(a.actorId || "System")}</td>
                      <td>
                        <details>
                          <summary>{t("View details")}</summary>
                          <pre>{t(JSON.stringify(a.metadata, null, 2))}</pre>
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
              {result.data.total}
              {t(" records · Page ")}
              {page}
              {t(" of")}
              {t(" ")}
              {Math.max(1, Math.ceil(result.data.total / 20))}
            </span>
            <div className="adm-actions">
              <Button
                variant="secondary"
                disabled={page === 1 || result.loading}
                onClick={() => setPage((n) => n - 1)}
                aria-label={t("Previous page")}
              >
                <ChevronLeft size={16} />
              </Button>
              <Button
                variant="secondary"
                disabled={page * 20 >= result.data.total || result.loading}
                onClick={() => setPage((n) => n + 1)}
                aria-label={t("Next page")}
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
        title={t(edit ? "Edit product" : "Add product")}
        description={t(
          "Prices are in rupees. Stock changes are recorded with inventory history.",
        )}
      >
        {edit !== undefined && <ProductEditor product={edit} saved={saved} />}
      </Dialog>
      <Dialog
        open={!!variant}
        onOpenChange={(v) => {
          if (!v) setVariant(null);
        }}
        title={t("Adjust inventory")}
        description={t(
          "Stock changes are recorded against your admin account.",
        )}
      >
        {variant && <InventoryEditor variant={variant} saved={saved} />}
      </Dialog>
      <Dialog
        open={!!order}
        onOpenChange={(v) => {
          if (!v) setOrder(null);
        }}
        title={t(order?.orderNumber || "Order details")}
        description={t(
          "Review snapshots, update fulfilment and record manual payment confirmations.",
        )}
      >
        {order && <OrderEditor id={order.id} changed={result.reload} />}
      </Dialog>
      <Dialog
        open={entry}
        onOpenChange={setEntry}
        title={t("Add ledger entry")}
        description={t(
          "This records an accounting entry. It does not move money.",
        )}
      >
        {entry && <LedgerEditor saved={saved} />}
      </Dialog>
      <Dialog
        open={!!confirm}
        onOpenChange={(v) => {
          if (!v && !busy) setConfirm(null);
        }}
        title={t(confirm?.title || "Confirm change")}
        description={t(confirm?.description)}
      >
        {mutationError && <ErrorBox message={mutationError} />}
        <div className="adm-dialog-actions">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => setConfirm(null)}
          >
            {t("Cancel ")}
          </Button>
          <Button variant="destructive" disabled={busy} onClick={confirmAction}>
            {t(busy ? "Saving…" : "Confirm change")}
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
  const { t, locale } = useI18n();
  return (
    <Table>
      <thead>
        <tr>
          <th>{t("Order")}</th>
          <th>{t("Customer")}</th>
          <th>{t("Placed")}</th>
          <th>{t("Total")}</th>
          <th>{t("Order status")}</th>
          <th>{t("Payment")}</th>
          <th>{t("Details")}</th>
        </tr>
      </thead>
      <tbody>
        {orders.map((o) => (
          <tr key={o.id}>
            <td>
              <strong>
                <bdi dir="ltr">{o.orderNumber}</bdi>
              </strong>
            </td>
            <td>{o.shippingAddress?.name || "—"}</td>
            <td>{t(when(o.createdAt, locale))}</td>
            <td>{t(money(o.totalPaise))}</td>
            <td>
              <Status value={o.status} />
            </td>
            <td>
              <Status value={o.paymentStatus} />
            </td>
            <td>
              {open ? (
                <Button variant="secondary" onClick={() => open(o)}>
                  {t("View order ")}
                </Button>
              ) : (
                <Link href="/admin/orders">{t("View orders")}</Link>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
function Dashboard() {
  const { t, locale } = useI18n();
  const { data, loading, error, reload } = useData<Overview>("/admin/overview");
  return (
    <>
      <div className="adm-page-heading">
        <div>
          <p className="adm-kicker">{t("STORE OPERATIONS")}</p>
          <h1>{t("Overview")}</h1>
          <p>{t("Sales, orders and stock from your store database.")}</p>
        </div>
        <Button variant="secondary" onClick={reload}>
          <RefreshCw size={16} />
          {t("Refresh ")}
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
                <span>{t(s.label)}</span>
                <strong className={s.tone}>{s.value}</strong>
              </Card>
            ))}
          </div>
          <Card>
            <div className="adm-card-heading">
              <h2>{t("Recorded cash flow")}</h2>
              <span>{t("Credits and debits · INR")}</span>
            </div>
            {data.revenue.length ? (
              <div className="adm-chart">
                <Line
                  aria-label={t("Recorded daily credits and debits in INR")}
                  role="img"
                  data={{
                    labels: data.revenue.map((r) =>
                      new Date(r.date).toLocaleDateString(
                        locale === "ar" ? "ar-IN" : "en-IN",
                        {
                          day: "numeric",
                          month: "short",
                        },
                      ),
                    ),
                    datasets: [
                      {
                        label: t("Credits ₹"),
                        data: data.revenue.map((r) => r.creditPaise / 100),
                        borderColor: "#15803d",
                        backgroundColor: "#15803d15",
                        fill: true,
                        tension: 0.2,
                      },
                      {
                        label: t("Debits ₹"),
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
                    locale: locale === "ar" ? "ar-IN" : "en-IN",
                    plugins: {
                      legend: {
                        position: "bottom",
                        rtl: locale === "ar",
                        labels:
                          locale === "ar"
                            ? { font: { family: "Noto Sans Arabic" } }
                            : {},
                      },
                    },
                    scales: {
                      x: {
                        ticks:
                          locale === "ar"
                            ? { font: { family: "Noto Sans Arabic" } }
                            : {},
                      },
                      y: {
                        beginAtZero: true,
                        ticks: {
                          callback: (value) => t(`₹${value}`),
                          ...(locale === "ar"
                            ? { font: { family: "Noto Sans Arabic" } }
                            : {}),
                        },
                      },
                    },
                  }}
                />
              </div>
            ) : (
              <p className="adm-state">
                {t(
                  "No cash flow entries yet. Recorded payments and manual entries will appear here. ",
                )}
              </p>
            )}
          </Card>
          <div className="adm-dashboard-grid">
            <Card>
              <div className="adm-card-heading">
                <h2>{t("Low stock")}</h2>
                <Link href="/admin/inventory">{t("Manage stock")}</Link>
              </div>
              {data.lowStockVariants.length ? (
                <Table>
                  <thead>
                    <tr>
                      <th>{t("Product / variant")}</th>
                      <th>{t("Stock")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.lowStockVariants.map((v) => (
                      <tr key={v.id}>
                        <td>
                          {t(v.productName) || v.sku}
                          <small>
                            {t(v.size)} / {t(v.color)}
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
                <p className="adm-state">{t("No low-stock variants.")}</p>
              )}
            </Card>
            <Card>
              <div className="adm-card-heading">
                <h2>{t("Top products")}</h2>
                <span>{t("By paid product revenue")}</span>
              </div>
              {data.topProducts.length ? (
                <Table>
                  <thead>
                    <tr>
                      <th>{t("Product")}</th>
                      <th>{t("Units")}</th>
                      <th>{t("Revenue")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topProducts.map((p, i) => (
                      <tr key={`${p.name}-${i}`}>
                        <td>{t(p.name)}</td>
                        <td>{p.quantity}</td>
                        <td>{t(money(p.revenuePaise))}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <p className="adm-state">{t("No product sales yet.")}</p>
              )}
            </Card>
          </div>
          <Card>
            <div className="adm-card-heading">
              <h2>{t("Recent orders")}</h2>
              <Link href="/admin/orders">{t("Manage orders")}</Link>
            </div>
            {data.recentOrders.length ? (
              <OrderTable orders={data.recentOrders} />
            ) : (
              <p className="adm-state">{t("No orders yet.")}</p>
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
  const { t, locale } = useI18n();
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
    <form
      {...localizedFormMessages(locale, t)}
      onSubmit={submit}
      className="adm-form"
    >
      {error && <ErrorBox message={error} />}
      <div className="adm-form-grid">
        <Field label={t("Product name")}>
          <Input
            required
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field
          label={t("URL slug")}
          hint="Lowercase letters, numbers and hyphens."
        >
          <Input
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
          />
        </Field>
        <Field label={t("Category")}>
          <Input
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </Field>
        <Field label={t("Sport")}>
          <Input
            required
            value={sport}
            onChange={(e) => setSport(e.target.value)}
          />
        </Field>
        <Field label={t("Price (₹)")}>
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
          label={t("Compare-at price (₹)")}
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
      <Field label={t("Description")}>
        <Textarea
          required
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <Field
        label={t("Primary image URL")}
        hint="Use a local path such as /intro/intro-01.png or an https URL."
      >
        <Input
          required
          value={image}
          onChange={(e) => setImage(e.target.value)}
        />
      </Field>
      <Field
        label={t("Upload image")}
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
        <Field label={t("Gallery image URLs")} hint="One image URL per line.">
          <Textarea
            rows={3}
            value={images}
            onChange={(e) => setImages(e.target.value)}
          />
        </Field>
        <Field label={t("Product features")} hint="One feature per line.">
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
          {t("Available in store ")}
        </label>
        <label>
          <input
            type="checkbox"
            checked={featured}
            onChange={(e) => setFeatured(e.target.checked)}
          />
          {t("Featured product ")}
        </label>
      </div>
      <div className="adm-card-heading">
        <h3>{t("Variants")}</h3>
        <Button
          type="button"
          variant="secondary"
          onClick={() => setVariants((v) => [...v, blankVariant()])}
        >
          <Plus size={16} />
          {t("Add variant ")}
        </Button>
      </div>
      <p className="adm-help">
        {t(
          "Existing variants are retained. Deactivate a variant to stop selling it. Use Inventory for stock adjustments with a reason. ",
        )}
      </p>
      {variants.map((v, i) => (
        <fieldset className="adm-variant-form" key={v.id || i}>
          <legend>
            {t("Variant ")}
            {i + 1}
            {v.id ? " · existing" : " · new"}
          </legend>
          <div className="adm-form-grid">
            <Field label={t("SKU")}>
              <Input
                required
                value={v.sku}
                onChange={(e) => updateVariant(i, "sku", e.target.value)}
              />
            </Field>
            <Field label={t("Size")}>
              <Input
                required
                value={v.size}
                onChange={(e) => updateVariant(i, "size", e.target.value)}
              />
            </Field>
            <Field label={t("Colour")}>
              <Input
                required
                value={v.color}
                onChange={(e) => updateVariant(i, "color", e.target.value)}
              />
            </Field>
            <Field label={t("Colour hex")}>
              <Input
                required
                pattern="#[0-9a-fA-F]{6}"
                value={v.colorHex}
                onChange={(e) => updateVariant(i, "colorHex", e.target.value)}
              />
            </Field>
            <Field
              label={t(
                v.id ? "Current stock (adjust in Inventory)" : "Opening stock",
              )}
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
            <Field label={t("Low stock threshold")}>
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
            {t("Variant active ")}
          </label>
          {!v.id && variants.length > 1 && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setVariants((vs) => vs.filter((_, n) => n !== i))}
            >
              {t("Remove new variant ")}
            </Button>
          )}
        </fieldset>
      ))}
      <div className="adm-dialog-actions">
        <Button disabled={busy} type="submit">
          {t(busy ? "Saving product…" : "Save product")}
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
  const { t, locale } = useI18n();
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
        <strong>{t(variant.productName) || variant.sku}</strong>
        <br />
        <bdi dir="ltr">{variant.sku}</bdi> · {t(variant.size)} /{" "}
        {t(variant.color)}
      </p>
      <p>
        {t("Current stock: ")}
        <strong>{variant.stock}</strong>
      </p>
      <form
        {...localizedFormMessages(locale, t)}
        className="adm-form"
        onSubmit={submit}
      >
        {error && <ErrorBox message={error} />}
        <Field
          label={t("Stock adjustment")}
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
            {t("Stock after adjustment:")}
            {t(" ")}
            <strong>{variant.stock + Number(delta)}</strong>
          </p>
        )}
        <Field label={t("Reason")}>
          <Textarea
            required
            minLength={3}
            maxLength={1000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("e.g. Supplier delivery received")}
          />
        </Field>
        <Field label={t("Reference (optional)")}>
          <Input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </Field>
        <Button disabled={busy}>
          {t(busy ? "Recording…" : "Record adjustment")}
        </Button>
      </form>
      <h3 className="adm-subheading">{t("Movement history")}</h3>
      {variant.movements?.length ? (
        <Table>
          <thead>
            <tr>
              <th>{t("Date")}</th>
              <th>{t("Change")}</th>
              <th>{t("Reason")}</th>
              <th>{t("Reference")}</th>
            </tr>
          </thead>
          <tbody>
            {variant.movements.map((m) => (
              <tr key={m.id}>
                <td>{t(when(m.createdAt, locale))}</td>
                <td
                  className={
                    m.delta > 0 ? "adm-money-credit" : "adm-money-debit"
                  }
                >
                  {t(m.delta > 0 ? "+" : "")}
                  {m.delta}
                </td>
                <td>{m.reason}</td>
                <td>{t(m.reference || "—")}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p className="adm-help">
          {t("No recorded movements available for this variant. ")}
        </p>
      )}
    </>
  );
}
function LedgerEditor({ saved }: { saved: () => void }) {
  const { t, locale } = useI18n();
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
    <form
      {...localizedFormMessages(locale, t)}
      onSubmit={submit}
      className="adm-form"
    >
      {error && <ErrorBox message={error} />}
      <Field label={t("Entry type")}>
        <Select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="credit">{t("Credit — money received")}</option>
          <option value="debit">{t("Debit — money spent / returned")}</option>
        </Select>
      </Field>
      <Field label={t("Amount (₹)")}>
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
      <Field label={t("Category")}>
        <Input
          required
          minLength={2}
          maxLength={100}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder={t("e.g. Packaging")}
        />
      </Field>
      <Field label={t("Accounting note")}>
        <Textarea
          required
          minLength={3}
          maxLength={2000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <p className={type === "credit" ? "adm-money-credit" : "adm-money-debit"}>
        {t(type === "credit" ? "+" : "−")}
        {t(money(Math.round(Number(amount) * 100)))}
      </p>
      <Button disabled={busy}>
        {t(busy ? "Recording entry…" : "Record entry")}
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
  const { t, locale } = useI18n();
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
          {t(notice)}
        </p>
      )}
      {order && !loading && !error && (
        <>
          <div className="adm-order-summary">
            <Status value={order.status} />
            <Status value={order.paymentStatus} />
            <strong>{t(money(order.totalPaise))}</strong>
            <span>{t(when(order.createdAt, locale))}</span>
          </div>
          <div className="adm-form-grid">
            <Card>
              <h3>{t("Ship to")}</h3>
              <p>
                <bdi dir="auto">{order.shippingAddress.name}</bdi>
                <br />
                <bdi dir="ltr">{order.shippingAddress.phone}</bdi>
                <br />
                {order.shippingAddress.line1}
                <br />
                {order.shippingAddress.line2}
                {order.shippingAddress.line2 && <br />}
                <bdi dir="auto">{order.shippingAddress.city}</bdi>,{" "}
                <bdi dir="auto">{order.shippingAddress.state}</bdi>
                {t(" ")}
                {t(order.shippingAddress.postalCode)}
                <br />
                {t(order.shippingAddress.country)}
              </p>
            </Card>
            <Card>
              <h3>{t("Tracking")}</h3>
              <p>
                {t(order.carrier || "No carrier recorded")}
                <br />
                {order.trackingNumber || t("No tracking number")}
              </p>
              <h3>{t("Customer note")}</h3>
              <p>{order.customerNote || t("No note provided.")}</p>
            </Card>
          </div>
          <Table>
            <thead>
              <tr>
                <th>{t("Item")}</th>
                <th>{t("Variant / SKU")}</th>
                <th>{t("Quantity")}</th>
                <th>{t("Total")}</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((i) => (
                <tr key={i.id}>
                  <td>{t(i.name)}</td>
                  <td>
                    {t(i.size)} / {t(i.color)}
                    <small>
                      <bdi dir="ltr">{i.sku}</bdi>
                    </small>
                  </td>
                  <td>{i.quantity}</td>
                  <td>{t(money(i.totalPaise))}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          {order.status !== "cancelled" && order.status !== "delivered" && (
            <form
              {...localizedFormMessages(locale, t)}
              className="adm-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (next === "cancelled") setCancel(true);
                else void update();
              }}
            >
              <h3>{t("Update fulfilment")}</h3>
              <Field label={t("Next status")}>
                <Select value={next} onChange={(e) => setNext(e.target.value)}>
                  <option value="">
                    {t("Keep ")}
                    {t(order.status)}
                  </option>
                  {(transitions[order.status] || []).map((s) => (
                    <option key={s} value={s}>
                      {t(s)}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="adm-form-grid">
                <Field label={t("Carrier")}>
                  <Input
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    placeholder={t(order.carrier || "Carrier name")}
                  />
                </Field>
                <Field label={t("Tracking number")}>
                  <Input
                    value={tracking}
                    onChange={(e) => setTracking(e.target.value)}
                    placeholder={t(order.trackingNumber || "Tracking number")}
                  />
                </Field>
              </div>
              <Field label={t("Update note")}>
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
                    {t(
                      "Cancel this order? Inventory will be restored once. Payment records are handled separately. ",
                    )}
                  </p>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={busy}
                    onClick={update}
                  >
                    {t("Confirm cancellation ")}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setCancel(false)}
                  >
                    {t("Keep order ")}
                  </Button>
                </div>
              ) : (
                <Button disabled={busy}>
                  {t(busy ? "Saving…" : "Save order update")}
                </Button>
              )}
            </form>
          )}
          <div className="adm-payment-actions">
            <h3>{t("Manual payment record")}</h3>
            <p>
              {t(
                "Confirm funds received outside this store or record a refund already made. These actions update accounting only; they do not charge a card or send a refund. ",
              )}
            </p>
            {order.paymentStatus === "unpaid" &&
              order.status !== "cancelled" && (
                <Button
                  variant="secondary"
                  onClick={() => setPayment("mark_paid")}
                >
                  {t("Record payment received ")}
                </Button>
              )}
            {order.paymentStatus === "paid" &&
              ["cancelled", "delivered"].includes(order.status) && (
                <Button
                  variant="destructive"
                  onClick={() => setPayment("refund")}
                >
                  {t("Record full refund ")}
                </Button>
              )}
            {order.paymentStatus === "paid" &&
              !["cancelled", "delivered"].includes(order.status) && (
                <p className="adm-help">
                  {t(
                    "Refund recording is available after cancellation or delivery. ",
                  )}
                </p>
              )}
            {payment && (
              <form
                {...localizedFormMessages(locale, t)}
                onSubmit={recordPayment}
                className="adm-confirm-inline"
              >
                <h3>
                  {t(
                    payment === "refund"
                      ? "Confirm refund record"
                      : "Confirm payment receipt",
                  )}
                </h3>
                <p>
                  {t(
                    payment === "refund"
                      ? "Confirm that the full refund was already issued externally."
                      : "Confirm that the full order amount was received externally.",
                  )}
                </p>
                <Field label={t("Payment evidence / note")}>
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
                    {t(busy ? "Recording…" : "Confirm accounting record")}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => setPayment(null)}
                  >
                    {t("Cancel ")}
                  </Button>
                </div>
              </form>
            )}
          </div>
          <h3 className="adm-subheading">{t("Order history")}</h3>
          {order.events.length ? (
            <ol className="adm-events">
              {order.events.map((e) => (
                <li key={e.id}>
                  <strong>{t(e.status)}</strong>
                  <span>{t(when(e.createdAt, locale))}</span>
                  <p>{e.note || "—"}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p>{t("No events recorded.")}</p>
          )}
        </>
      )}
    </>
  );
}
