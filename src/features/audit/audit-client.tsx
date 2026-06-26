"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ShieldCheck, Filter, ChevronLeft, ChevronRight,
  LogIn, LogOut, FolderPlus, FileText, CreditCard,
  Settings, Key, Users, AlertTriangle, Zap,
} from "lucide-react";
import { Button, Badge, Card, EmptyState, cn } from "@/components/ui";
import { auditApi, type AuditLog } from "@/lib/api";

// ─── Action metadata ──────────────────────────────────────
type ActionMeta = {
  label: string;
  category: "auth" | "project" | "billing" | "org" | "settings";
  icon: React.ElementType;
};

const ACTION_MAP: Record<string, ActionMeta> = {
  USER_LOGIN:            { label: "Signed in",              category: "auth",     icon: LogIn       },
  USER_LOGOUT:           { label: "Signed out",             category: "auth",     icon: LogOut      },
  USER_INVITED:          { label: "Invited member",         category: "org",      icon: Users       },
  USER_REMOVED:          { label: "Removed member",         category: "org",      icon: Users       },
  ORG_CREATED:           { label: "Created organization",   category: "org",      icon: Zap         },
  ORG_UPDATED:           { label: "Updated organization",   category: "org",      icon: Settings    },
  PROJECT_CREATED:       { label: "Created project",        category: "project",  icon: FolderPlus  },
  PROJECT_UPDATED:       { label: "Updated project",        category: "project",  icon: FolderPlus  },
  PROJECT_ARCHIVED:      { label: "Archived project",       category: "project",  icon: FolderPlus  },
  PROJECT_DELETED:       { label: "Deleted project",        category: "project",  icon: FolderPlus  },
  SUBSCRIPTION_CREATED:  { label: "Started subscription",   category: "billing",  icon: CreditCard  },
  SUBSCRIPTION_UPDATED:  { label: "Updated subscription",   category: "billing",  icon: CreditCard  },
  SUBSCRIPTION_CANCELED: { label: "Canceled subscription",  category: "billing",  icon: CreditCard  },
  INVOICE_CREATED:       { label: "Created invoice",        category: "billing",  icon: FileText    },
  INVOICE_PAID:          { label: "Invoice paid",           category: "billing",  icon: FileText    },
  INVOICE_VOIDED:        { label: "Voided invoice",         category: "billing",  icon: FileText    },
  SETTINGS_UPDATED:      { label: "Updated settings",       category: "settings", icon: Settings    },
  API_KEY_CREATED:       { label: "Created API key",        category: "settings", icon: Key         },
  API_KEY_REVOKED:       { label: "Revoked API key",        category: "settings", icon: Key         },
};

const CATEGORY_COLORS: Record<string, "indigo"|"emerald"|"blue"|"amber"|"gray"> = {
  auth: "indigo", project: "emerald", billing: "blue", org: "amber", settings: "gray",
};

const CATEGORIES = ["all", "auth", "project", "billing", "org", "settings"] as const;

// ─── Formatters ───────────────────────────────────────────
function fmtDatetime(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).format(new Date(iso));
}

function fmtDateSection(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(d);
}

// ─── Pro gate ─────────────────────────────────────────────
function ProGate() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-12 h-12 rounded-[var(--r-lg)] bg-amber-50 border border-amber-200 flex items-center justify-center mb-4">
        <ShieldCheck className="w-6 h-6 text-amber-500" />
      </div>
      <h3 className="font-semibold text-slate-900">Audit log is a Pro feature</h3>
      <p className="text-sm text-slate-500 mt-1.5 max-w-xs">
        Upgrade to Pro to access the full activity trail — who did what, and when.
      </p>
      <Button className="mt-5" onClick={() => window.location.href = "/billing"}>
        <Zap className="w-3.5 h-3.5" /> Upgrade to Pro
      </Button>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────
export function AuditClient() {
  const [category, setCategory] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const pageSize = 30;

  const params = {
    page,
    pageSize,
    ...(category !== "all" ? { action: category.toUpperCase() } : {}),
    ...(fromDate ? { from: fromDate } : {}),
    ...(toDate ? { to: toDate } : {}),
  };

  const { data, isLoading, error } = useQuery({
    queryKey: ["audit", params],
    queryFn: () => auditApi.list(params),
  });

  // Check if plan-gated
  const isPlanError = error && (error as { code?: string }).code === "PLAN_UPGRADE_REQUIRED";

  if (isPlanError) return <ProGate />;

  const logs = data?.data ?? [];
  const meta = data?.meta;

  // Group by day
  const groups: Record<string, AuditLog[]> = {};
  for (const log of logs) {
    const day = fmtDateSection(log.createdAt);
    if (!groups[day]) groups[day] = [];
    groups[day].push(log);
  }

  return (
    <div>
      {/* Toolbar */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-[var(--r-md)]">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => { setCategory(cat); setPage(1); }}
              className={cn(
                "px-3 py-1.5 text-xs font-medium rounded-[var(--r-sm)] capitalize transition-all",
                category === cat
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-[var(--r-md)] border transition-colors",
            showFilters
              ? "border-indigo-300 bg-indigo-50 text-indigo-700"
              : "border-slate-200 text-slate-500 hover:bg-slate-50"
          )}
        >
          <Filter className="w-3 h-3" /> Date filter
        </button>
      </div>

      {/* Date filters */}
      {showFilters && (
        <div className="flex items-center gap-3 mb-4 p-3 bg-slate-50 rounded-[var(--r-md)] border border-slate-200">
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-500 font-medium whitespace-nowrap">From</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => { setFromDate(e.target.value); setPage(1); }}
              className="h-8 rounded-[var(--r-sm)] border border-slate-200 px-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-500 font-medium whitespace-nowrap">To</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => { setToDate(e.target.value); setPage(1); }}
              className="h-8 rounded-[var(--r-sm)] border border-slate-200 px-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          {(fromDate || toDate) && (
            <button
              onClick={() => { setFromDate(""); setToDate(""); setPage(1); }}
              className="text-xs text-slate-400 hover:text-slate-700 underline"
            >
              Clear
            </button>
          )}
          {meta && (
            <span className="ml-auto text-xs text-slate-400">{meta.total} events</span>
          )}
        </div>
      )}

      {/* Log */}
      {isLoading ? (
        <AuditSkeleton />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No activity yet"
          description="Actions taken by your team will appear here."
        />
      ) : (
        <div className="space-y-5">
          {Object.entries(groups).map(([day, entries]) => (
            <div key={day}>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">{day}</p>
              <Card>
                <div className="divide-y divide-slate-100">
                  {entries.map((log, i) => (
                    <AuditRow key={log.id} log={log} isLast={i === entries.length - 1} />
                  ))}
                </div>
              </Card>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between mt-5">
          <span className="text-xs text-slate-400">
            Page {page} of {meta.totalPages} · {meta.total} total events
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
              <ChevronLeft className="w-3.5 h-3.5" /> Previous
            </Button>
            <Button variant="secondary" size="sm" disabled={page >= meta.totalPages} onClick={() => setPage(p => p + 1)}>
              Next <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Audit row ────────────────────────────────────────────
function AuditRow({ log }: { log: AuditLog; isLast: boolean }) {
  const meta = ACTION_MAP[log.action] ?? { label: log.action, category: "settings", icon: AlertTriangle };
  const Icon = meta.icon;
  const catColor = CATEGORY_COLORS[meta.category] ?? "gray";
  const actor = log.user?.name ?? log.user?.email ?? "System";

  return (
    <div className="flex items-start gap-3.5 px-5 py-3 hover:bg-slate-50">
      {/* Icon */}
      <div className={cn(
        "w-7 h-7 rounded-[var(--r-sm)] flex items-center justify-center shrink-0 mt-0.5",
        catColor === "indigo" ? "bg-indigo-50" :
        catColor === "emerald" ? "bg-emerald-50" :
        catColor === "blue" ? "bg-blue-50" :
        catColor === "amber" ? "bg-amber-50" : "bg-slate-100"
      )}>
        <Icon className={cn(
          "w-3.5 h-3.5",
          catColor === "indigo" ? "text-indigo-500" :
          catColor === "emerald" ? "text-emerald-500" :
          catColor === "blue" ? "text-blue-500" :
          catColor === "amber" ? "text-amber-500" : "text-slate-400"
        )} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-medium text-slate-900">{meta.label}</span>
          {log.resourceType && log.resourceId && (
            <span className="text-xs text-slate-400 font-mono truncate max-w-[120px]">
              {log.resourceType}:{log.resourceId.slice(0, 8)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs text-slate-500">{actor}</span>
          {log.ipAddress && (
            <span className="text-xs text-slate-300">·</span>
          )}
          {log.ipAddress && (
            <span className="text-xs text-slate-400 font-mono">{log.ipAddress}</span>
          )}
        </div>
      </div>

      {/* Time + category */}
      <div className="flex flex-col items-end gap-1.5 shrink-0">
        <span className="text-xs text-slate-400 tabular-nums">{fmtDatetime(log.createdAt)}</span>
        <Badge color={catColor} className="text-[10px] py-0">{meta.category}</Badge>
      </div>
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────
function AuditSkeleton() {
  return (
    <div className="space-y-5">
      {[...Array(2)].map((_, g) => (
        <div key={g}>
          <div className="h-3 w-16 bg-slate-100 rounded mb-2" />
          <Card>
            <div className="divide-y divide-slate-100">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center gap-3.5 px-5 py-3 animate-pulse">
                  <div className="w-7 h-7 rounded-[var(--r-sm)] bg-slate-100 shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 w-36 bg-slate-100 rounded" />
                    <div className="h-3 w-24 bg-slate-50 rounded" />
                  </div>
                  <div className="h-3 w-28 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
          </Card>
        </div>
      ))}
    </div>
  );
}
