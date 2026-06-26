"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  UserPlus, MoreHorizontal, Shield, UserMinus,
  Mail, X, Clock, ChevronDown,
} from "lucide-react";
import {
  Button, Badge, Card, CardHeader, CardContent,
  EmptyState, Modal, Input, cn,
} from "@/components/ui";
import { membersApi, type Member, type Invitation } from "@/lib/api";

// ─── Role config ──────────────────────────────────────────
const ROLES = ["OWNER", "ADMIN", "MEMBER", "VIEWER"] as const;
type Role = typeof ROLES[number];

const ROLE_CONFIG: Record<Role, { label: string; description: string; color: "indigo"|"blue"|"gray"|"gray" }> = {
  OWNER:  { label: "Owner",  description: "Full access, billing control",   color: "indigo" },
  ADMIN:  { label: "Admin",  description: "Manage projects and invoices",    color: "blue"   },
  MEMBER: { label: "Member", description: "View and edit assigned projects", color: "gray"   },
  VIEWER: { label: "Viewer", description: "Read-only access",                color: "gray"   },
};

const inviteSchema = z.object({
  email: z.string().email("Enter a valid email"),
  role:  z.enum(["ADMIN", "MEMBER", "VIEWER"]).default("MEMBER"),
});
type InviteForm = z.infer<typeof inviteSchema>;

// ─── Main component ───────────────────────────────────────
export function MembersClient() {
  const qc = useQueryClient();
  const [inviting, setInviting] = useState(false);

  const { data: members = [], isLoading: loadingMembers } = useQuery({
    queryKey: ["members"],
    queryFn: membersApi.list,
  });

  const { data: invitations = [], isLoading: loadingInvites } = useQuery({
    queryKey: ["invitations"],
    queryFn: membersApi.listInvitations,
  });

  const removeM = useMutation({
    mutationFn: (userId: string) => membersApi.remove(userId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["members"] }),
  });

  const changeRoleM = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: string }) =>
      membersApi.changeRole(userId, role),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["members"] }),
  });

  const revokeM = useMutation({
    mutationFn: (id: string) => membersApi.revokeInvitation(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["invitations"] }),
  });

  const totalSeats = members.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Team members</h2>
          <p className="text-xs text-slate-400 mt-0.5">{totalSeats} member{totalSeats !== 1 ? "s" : ""}</p>
        </div>
        <Button size="sm" onClick={() => setInviting(true)}>
          <UserPlus className="w-3.5 h-3.5" /> Invite member
        </Button>
      </div>

      {/* Members table */}
      <Card>
        {loadingMembers ? (
          <MembersSkeleton />
        ) : (
          <div className="divide-y divide-slate-100">
            {members.map((member) => (
              <MemberRow
                key={member.id}
                member={member}
                onChangeRole={(role) => changeRoleM.mutate({ userId: member.user.id, role })}
                onRemove={() => removeM.mutate(member.user.id)}
              />
            ))}
          </div>
        )}
      </Card>

      {/* Pending invitations */}
      {(loadingInvites || invitations.length > 0) && (
        <div>
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Pending invitations
            {invitations.length > 0 && (
              <span className="ml-2 text-xs font-normal text-slate-400">{invitations.length}</span>
            )}
          </h2>
          <Card>
            {loadingInvites ? (
              <InvitesSkeleton />
            ) : (
              <div className="divide-y divide-slate-100">
                {invitations.map((inv) => (
                  <InvitationRow
                    key={inv.id}
                    invitation={inv}
                    onRevoke={() => revokeM.mutate(inv.id)}
                  />
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Invite modal */}
      <InviteModal
        open={inviting}
        onClose={() => setInviting(false)}
        onInvited={() => {
          qc.invalidateQueries({ queryKey: ["invitations"] });
          setInviting(false);
        }}
      />
    </div>
  );
}

// ─── Member row ───────────────────────────────────────────
function MemberRow({ member, onChangeRole, onRemove }: {
  member: Member;
  onChangeRole: (role: string) => void;
  onRemove: () => void;
}) {
  const [roleOpen, setRoleOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const cfg = ROLE_CONFIG[member.role as Role] ?? ROLE_CONFIG.MEMBER;
  const isOwner = member.role === "OWNER";

  return (
    <div className="flex items-center gap-4 px-5 py-3.5 group hover:bg-slate-50">
      {/* Avatar */}
      <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-semibold text-xs shrink-0">
        {(member.user.name ?? member.user.email)[0].toUpperCase()}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-900 truncate">{member.user.name ?? "—"}</p>
        <p className="text-xs text-slate-400 truncate">{member.user.email}</p>
      </div>

      {/* Role picker */}
      <div className="relative">
        <button
          onClick={() => !isOwner && setRoleOpen(!roleOpen)}
          disabled={isOwner}
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--r-sm)] text-xs font-medium border transition-colors",
            isOwner
              ? "border-indigo-200 bg-indigo-50 text-indigo-700 cursor-default"
              : "border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
          )}
        >
          {cfg.label}
          {!isOwner && <ChevronDown className="w-3 h-3 opacity-50" />}
        </button>
        {roleOpen && (
          <div className="absolute right-0 top-full mt-1 w-52 bg-white rounded-[var(--r-lg)] shadow-xl border border-slate-200 z-20 overflow-hidden p-1">
            {(["ADMIN", "MEMBER", "VIEWER"] as const).map((r) => {
              const c = ROLE_CONFIG[r];
              return (
                <button
                  key={r}
                  onClick={() => { onChangeRole(r); setRoleOpen(false); }}
                  className={cn(
                    "flex flex-col items-start w-full px-3 py-2.5 rounded-[var(--r-sm)] text-left hover:bg-slate-50 transition-colors",
                    member.role === r && "bg-indigo-50"
                  )}
                >
                  <span className={cn("text-xs font-semibold", member.role === r ? "text-indigo-700" : "text-slate-800")}>{c.label}</span>
                  <span className="text-xs text-slate-400 mt-0.5">{c.description}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Menu */}
      {!isOwner && (
        <div className="relative opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="p-1.5 rounded-[var(--r-sm)] text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-full mt-1 w-36 bg-white rounded-[var(--r-md)] shadow-lg border border-slate-200 z-20 overflow-hidden">
              <button
                onClick={() => { onRemove(); setMenuOpen(false); }}
                className="flex items-center gap-2 w-full px-3 py-2 text-xs text-rose-600 hover:bg-rose-50"
              >
                <UserMinus className="w-3.5 h-3.5" /> Remove member
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Invitation row ───────────────────────────────────────
function InvitationRow({ invitation, onRevoke }: { invitation: Invitation; onRevoke: () => void }) {
  const daysLeft = Math.ceil((new Date(invitation.expiresAt).getTime() - Date.now()) / 86400000);

  return (
    <div className="flex items-center gap-4 px-5 py-3.5 group hover:bg-slate-50">
      <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
        <Mail className="w-3.5 h-3.5 text-slate-400" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-slate-900 truncate">{invitation.email}</p>
        <p className="text-xs text-slate-400">
          Invited by {invitation.invitedBy.name ?? invitation.invitedBy.email} · {daysLeft}d left
        </p>
      </div>
      <Badge color="gray">{invitation.role}</Badge>
      <button
        onClick={onRevoke}
        className="opacity-0 group-hover:opacity-100 p-1.5 rounded-[var(--r-sm)] text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

// ─── Invite modal ─────────────────────────────────────────
function InviteModal({ open, onClose, onInvited }: { open: boolean; onClose: () => void; onInvited: () => void }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<InviteForm>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { role: "MEMBER" },
  });

  async function onSubmit(data: InviteForm) {
    setServerError(null);
    try {
      await membersApi.invite(data.email, data.role);
      reset();
      onInvited();
    } catch (err: unknown) {
      const code = (err as { code?: string }).code;
      setServerError(code === "ALREADY_MEMBER" ? "This person is already a member." : "Failed to send invitation. Try again.");
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Invite a member</h2>
          <p className="text-xs text-slate-400 mt-0.5">They'll receive an email with a 7-day invite link.</p>
        </div>
        <button onClick={onClose} className="p-1 rounded-md hover:bg-slate-100 text-slate-400"><X className="w-4 h-4" /></button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Email address"
          type="email"
          placeholder="colleague@company.com"
          error={errors.email?.message}
          {...register("email")}
        />

        {/* Role selector */}
        <div>
          <p className="text-xs font-medium text-slate-700 mb-2">Role</p>
          <div className="grid grid-cols-3 gap-2">
            {(["ADMIN", "MEMBER", "VIEWER"] as const).map((r) => {
              const c = ROLE_CONFIG[r];
              return (
                <label key={r} className="cursor-pointer">
                  <input type="radio" value={r} className="sr-only peer" {...register("role")} />
                  <div className="border border-slate-200 rounded-[var(--r-md)] p-3 text-center peer-checked:border-indigo-400 peer-checked:bg-indigo-50 hover:bg-slate-50 transition-colors">
                    <p className="text-xs font-semibold text-slate-800 peer-checked:text-indigo-700">{c.label}</p>
                    <p className="text-xs text-slate-400 mt-0.5 leading-tight">{c.description}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {serverError && (
          <div className="rounded-[var(--r-md)] bg-rose-50 border border-rose-200 px-3 py-2.5 text-xs text-rose-700">{serverError}</div>
        )}

        <div className="flex gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
          <Button type="submit" loading={isSubmitting} className="flex-1">Send invite</Button>
        </div>
      </form>
    </Modal>
  );
}

// ─── Skeletons ────────────────────────────────────────────
function MembersSkeleton() {
  return (
    <div className="divide-y divide-slate-100">
      {[...Array(3)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-3.5 animate-pulse">
          <div className="w-8 h-8 rounded-full bg-slate-100" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3.5 w-32 bg-slate-100 rounded" />
            <div className="h-3 w-44 bg-slate-50 rounded" />
          </div>
          <div className="h-6 w-16 bg-slate-100 rounded" />
        </div>
      ))}
    </div>
  );
}

function InvitesSkeleton() {
  return (
    <div className="divide-y divide-slate-100">
      {[...Array(2)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-3.5 animate-pulse">
          <div className="w-8 h-8 rounded-full bg-slate-100" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3.5 w-40 bg-slate-100 rounded" />
            <div className="h-3 w-32 bg-slate-50 rounded" />
          </div>
          <div className="h-5 w-14 bg-slate-100 rounded-full" />
        </div>
      ))}
    </div>
  );
}
