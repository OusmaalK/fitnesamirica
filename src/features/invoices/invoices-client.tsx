"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm, useFieldArray } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Plus, FileText, CheckCircle2, Clock, AlertCircle,
  Send, MoreHorizontal, Trash2, ChevronDown, X, Grip,
} from "lucide-react";
import {
  Button, Badge, Card, CardHeader, CardContent,
  EmptyState, PageHeader, Modal, Input, cn,
} from "@/components/ui";
import { invoicesApi, type Invoice, type InvoiceStats } from "@/lib/api";

// ─── Formatters ───────────────────────────────────────────
const fmt = (n: number, currency = "EUR") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(n);

const fmtDate = (iso?: string) =>
  iso ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(iso)) : "—";

// ─── Status config ────────────────────────────────────────
const STATUS_CONFIG: Record<string, { label: string; color: "gray" | "blue" | "emerald" | "rose" | "amber" }> = {
  DRAFT:   { label: "Draft",   color: "gray" },
  SENT:    { label: "Sent",    color: "blue" },
  PAID:    { label: "Paid",    color: "emerald" },
  OVERDUE: { label: "Overdue", color: "rose" },
  VOID:    { label: "Void",    color: "gray" },
};

const STATUS_TRANSITIONS: Record<string, Invoice["status"][]> = {
  DRAFT:   ["SENT"],
  SENT:    ["PAID", "VOID"],
  PAID:    [],
  OVERDUE: ["PAID", "VOID"],
  VOID:    [],
};

// ─── Create invoice schema ────────────────────────────────
const lineSchema = z.object({
  description: z.string().min(1, "Required"),
  quantity:    z.coerce.number().positive("Must be > 0"),
  unitPrice:   z.coerce.number().nonnegative("Must be ≥ 0"),
  projectId:   z.string().optional(),
});

const createSchema = z.object({
  clientName:    z.string().min(1, "Client name is required"),
  clientEmail:   z.string().email("Invalid email").optional().or(z.literal("")),
  clientAddress: z.string().optional(),
  currency:      z.string().length(3).default("EUR"),
  taxRate:       z.coerce.number().min(0).max(100).optional(),
  notes:         z.string().optional(),
  dueDate:       z.string().optional(),
  lines:         z.array(lineSchema).min(1, "Add at least one line"),
});

type CreateForm = z.infer<typeof createSchema>;

// ─── Main component ───────────────────────────────────────
export function InvoicesClient() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);

  const { data: statsData } = useQuery({
    queryKey: ["invoice-stats"],
    queryFn: invoicesApi.stats,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["invoices", statusFilter, page],
    queryFn: () => invoicesApi.list({ status: statusFilter, page, pageSize: 20 }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Invoice["status"] }) =>
      invoicesApi.updateStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["invoice-stats"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => invoicesApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["invoice-stats"] });
    },
  });

  const invoices = data?.data ?? [];
  const meta = data?.meta;
  const stats = statsData as InvoiceStats | undefined;

  return (
    <div>
      <PageHeader
        title="Invoices"
        description="Track payments and manage client billing."
        action={
          <Button onClick={() => setCreating(true)}>
            <Plus className="w-3.5 h-3.5" /> New invoice
          </Button>
        }
      />

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <StatCard icon={<FileText className="w-4 h-4 text-slate-400" />} label="Draft" value={fmt(stats?.draft ?? 0)} color="slate" />
        <StatCard icon={<Send className="w-4 h-4 text-blue-500" />} label="Awaiting payment" value={fmt(stats?.sent ?? 0)} color="blue" />
        <StatCard icon={<AlertCircle className="w-4 h-4 text-rose-500" />} label="Overdue" value={fmt(stats?.overdue ?? 0)} color="rose" />
        <StatCard icon={<CheckCircle2 className="w-4 h-4 text-emerald-500" />} label="Collected" value={fmt(stats?.total_revenue ?? 0)} color="emerald" />
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 mb-4 bg-slate-100 p-1 rounded-[var(--r-md)] w-fit">
        {[undefined, "DRAFT", "SENT", "PAID", "OVERDUE"].map((s) => (
          <button
            key={String(s)}
            onClick={() => { setStatusFilter(s); setPage(1); }}
            className={cn(
              "px-3 py-1.5 text-xs font-medium rounded-[var(--r-sm)] transition-all",
              statusFilter === s
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            )}
          >
            {s ? STATUS_CONFIG[s].label : "All"}
          </button>
        ))}
      </div>

      {/* Table */}
      <Card>
        {isLoading ? (
          <InvoicesSkeleton />
        ) : invoices.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No invoices yet"
            description="Create your first invoice to start getting paid."
            action={<Button size="sm" onClick={() => setCreating(true)}><Plus className="w-3.5 h-3.5" />New invoice</Button>}
          />
        ) : (
          <>
            {/* Header */}
            <div className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-4 px-5 py-2.5 border-b border-slate-100 text-xs font-medium text-slate-400 uppercase tracking-wide">
              <span>Client</span><span>Number</span><span>Due date</span><span>Amount</span><span />
            </div>
            <div className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <InvoiceRow
                  key={inv.id}
                  invoice={inv}
                  onStatusChange={(status) => statusMutation.mutate({ id: inv.id, status })}
                  onDelete={() => deleteMutation.mutate(inv.id)}
                  isPending={statusMutation.isPending || deleteMutation.isPending}
                />
              ))}
            </div>
            {/* Pagination */}
            {meta && meta.totalPages > 1 && (
              <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100">
                <span className="text-xs text-slate-400">{meta.total} invoices</span>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
                  <Button variant="secondary" size="sm" disabled={page >= meta.totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Create modal */}
      <CreateInvoiceModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={() => {
          qc.invalidateQueries({ queryKey: ["invoices"] });
          qc.invalidateQueries({ queryKey: ["invoice-stats"] });
          setCreating(false);
        }}
      />
    </div>
  );
}

// ─── Invoice row ──────────────────────────────────────────
function InvoiceRow({ invoice, onStatusChange, onDelete, isPending }: {
  invoice: Invoice;
  onStatusChange: (s: Invoice["status"]) => void;
  onDelete: () => void;
  isPending: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const cfg = STATUS_CONFIG[invoice.status];
  const transitions = STATUS_TRANSITIONS[invoice.status];

  return (
    <div className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-4 items-center px-5 py-3.5 hover:bg-slate-50 group">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-900 truncate">{invoice.clientName}</p>
        {invoice.clientEmail && <p className="text-xs text-slate-400 truncate">{invoice.clientEmail}</p>}
      </div>
      <span className="font-mono text-xs text-slate-600">{invoice.number}</span>
      <span className="text-sm text-slate-600">{fmtDate(invoice.dueDate)}</span>
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-slate-900">{fmt(invoice.total, invoice.currency)}</span>
        <Badge color={cfg.color}>{cfg.label}</Badge>
      </div>
      <div className="relative flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        {transitions.length > 0 && (
          <div className="relative">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              disabled={isPending}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 border border-slate-200 rounded-[var(--r-sm)] hover:bg-slate-50 disabled:opacity-50"
            >
              Mark as <ChevronDown className="w-3 h-3" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-full mt-1 w-32 bg-white rounded-[var(--r-md)] shadow-lg border border-slate-200 z-20 overflow-hidden">
                {transitions.map((s) => (
                  <button
                    key={s}
                    onClick={() => { onStatusChange(s); setMenuOpen(false); }}
                    className="flex items-center gap-2 w-full px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <span className={cn(
                      "w-1.5 h-1.5 rounded-full",
                      s === "PAID" ? "bg-emerald-500" : s === "VOID" ? "bg-slate-300" : "bg-blue-500"
                    )} />
                    {STATUS_CONFIG[s].label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {invoice.status === "DRAFT" && (
          <button
            onClick={onDelete}
            className="p-1.5 rounded-[var(--r-sm)] text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Create invoice modal ─────────────────────────────────
function CreateInvoiceModal({ open, onClose, onCreated }: {
  open: boolean; onClose: () => void; onCreated: () => void;
}) {
  const { register, control, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
    defaultValues: { currency: "EUR", lines: [{ description: "", quantity: 1, unitPrice: 0 }] },
  });

  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const watchLines = watch("lines");
  const watchTax = watch("taxRate");

  const subtotal = (watchLines ?? []).reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 0);
  const tax = watchTax ? subtotal * (Number(watchTax) / 100) : 0;
  const total = subtotal + tax;

  async function onSubmit(data: CreateForm) {
    // 1. On prépare l'objet avec des valeurs garanties
    const invoicePayload = {
      clientName: data.clientName || "Client sans nom", // Force une string
      clientEmail: data.clientEmail,
      clientAddress: data.clientAddress,
      currency: data.currency,
      taxRate: data.taxRate,
      notes: data.notes,
      dueDate: data.dueDate,
      // 2. On transforme les lignes comme vu précédemment
      lines: data.lines.map((l) => ({
        description: l.description ?? "",
        quantity: Number(l.quantity),
        unitPrice: Number(l.unitPrice),
        projectId: l.projectId || undefined,
      })),
    };
  
    // 3. On envoie cet objet "propre"
    await invoicesApi.create(invoicePayload);
    onCreated();
  }
  return (
    <Modal open={open} onClose={onClose} title="">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-base font-semibold text-slate-900">New invoice</h2>
        <button onClick={onClose} className="p-1 rounded-md hover:bg-slate-100 text-slate-400"><X className="w-4 h-4" /></button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
        {/* Client */}
        <div className="grid grid-cols-2 gap-3">
          <Input label="Client name" placeholder="Acme Corp" error={errors.clientName?.message} {...register("clientName")} />
          <Input label="Client email" type="email" placeholder="billing@acme.com" error={errors.clientEmail?.message} {...register("clientEmail")} />
        </div>
        <Input label="Client address" placeholder="123 Main St, City, Country" {...register("clientAddress")} />

        <div className="grid grid-cols-3 gap-3">
          <Input label="Currency" placeholder="EUR" maxLength={3} {...register("currency")} />
          <Input label="Tax rate %" type="number" placeholder="20" step="0.1" {...register("taxRate")} />
          <Input label="Due date" type="date" {...register("dueDate")} />
        </div>

        {/* Line items */}
        <div>
          <p className="text-xs font-medium text-slate-700 mb-2">Line items</p>
          <div className="space-y-2">
            {fields.map((field, i) => (
              <div key={field.id} className="grid grid-cols-[1fr_80px_80px_28px] gap-2 items-start">
                <Input
                  placeholder="Description"
                  error={errors.lines?.[i]?.description?.message}
                  {...register(`lines.${i}.description`)}
                />
                <Input
                  placeholder="Qty"
                  type="number"
                  step="0.01"
                  error={errors.lines?.[i]?.quantity?.message}
                  {...register(`lines.${i}.quantity`)}
                />
                <Input
                  placeholder="Price"
                  type="number"
                  step="0.01"
                  error={errors.lines?.[i]?.unitPrice?.message}
                  {...register(`lines.${i}.unitPrice`)}
                />
                <button
                  type="button"
                  onClick={() => remove(i)}
                  disabled={fields.length === 1}
                  className="h-9 w-7 flex items-center justify-center rounded-[var(--r-sm)] text-slate-300 hover:text-rose-500 hover:bg-rose-50 disabled:opacity-30 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
          {errors.lines?.root && <p className="text-xs text-rose-600 mt-1">{errors.lines.root.message}</p>}
          <button
            type="button"
            onClick={() => append({ description: "", quantity: 1, unitPrice: 0 })}
            className="mt-2 flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-700 font-medium"
          >
            <Plus className="w-3.5 h-3.5" /> Add line
          </button>
        </div>

        {/* Totals */}
        <div className="bg-slate-50 rounded-[var(--r-md)] p-3 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-500"><span>Subtotal</span><span className="font-medium text-slate-700">{fmt(subtotal)}</span></div>
          {tax > 0 && <div className="flex justify-between text-slate-500"><span>Tax ({watchTax}%)</span><span className="font-medium text-slate-700">{fmt(tax)}</span></div>}
          <div className="flex justify-between pt-1 border-t border-slate-200 font-semibold text-slate-900"><span>Total</span><span>{fmt(total)}</span></div>
        </div>

        <Input label="Notes" placeholder="Payment terms, bank details…" {...register("notes")} />

        <div className="flex gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
          <Button type="submit" loading={isSubmitting} className="flex-1">Create invoice</Button>
        </div>
      </form>
    </Modal>
  );
}

// ─── Stat card ────────────────────────────────────────────
function StatCard({ icon, label, value, color }: {
  icon: React.ReactNode; label: string; value: string;
  color: "slate" | "blue" | "rose" | "emerald";
}) {
  const bg: Record<string, string> = { slate: "bg-white", blue: "bg-blue-50", rose: "bg-rose-50", emerald: "bg-emerald-50" };
  return (
    <div className={cn("rounded-[var(--r-lg)] border border-slate-200 p-4", bg[color])}>
      <div className="flex items-center gap-2 mb-2">{icon}<span className="text-xs text-slate-500 font-medium">{label}</span></div>
      <p className="text-lg font-semibold text-slate-900">{value}</p>
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────
function InvoicesSkeleton() {
  return (
    <div className="divide-y divide-slate-100">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-4 px-5 py-3.5 animate-pulse">
          <div className="space-y-1.5"><div className="h-3.5 w-32 bg-slate-100 rounded" /><div className="h-3 w-24 bg-slate-50 rounded" /></div>
          <div className="h-3.5 w-20 bg-slate-100 rounded self-center" />
          <div className="h-3.5 w-16 bg-slate-100 rounded self-center" />
          <div className="flex gap-2 items-center"><div className="h-3.5 w-14 bg-slate-100 rounded" /><div className="h-5 w-12 bg-slate-100 rounded-full" /></div>
          <div />
        </div>
      ))}
    </div>
  );
}
