"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DynamicIcon } from "@/components/dynamic-icon";
import { TASK_PRIORITIES, TASK_CATEGORIES } from "@/lib/validations/tasks";
import { FREQUENCY_TYPES, HABIT_CATEGORIES } from "@/lib/validations/habits";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, SAVINGS_GOAL_CATEGORIES, INVESTMENT_TYPES } from "@/lib/validations/finance";
import { MANIFESTATION_CATEGORIES } from "@/lib/validations/manifestations";
import { TASK_PRIORITY_LABELS, FREQUENCY_LABELS, DIFFICULTY_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { formatMoney, toMinor } from "@/lib/money";
import { useConfirmAction, useCancelAction, useUpdateAction, type PendingAction } from "@/hooks/use-ai";
import type { ProposedAction } from "@/lib/validations/ai-actions";

const ACTION_META: Record<string, { icon: string; label: string }> = {
  CREATE_TASK: { icon: "SquareCheck", label: "New task" },
  CREATE_HABIT: { icon: "Sparkles", label: "New habit" },
  CREATE_GOAL: { icon: "Target", label: "New goal" },
  CREATE_EXPENSE: { icon: "BanknoteArrowDown", label: "New expense" },
  CREATE_INCOME: { icon: "BanknoteArrowUp", label: "New income" },
  CREATE_SAVINGS_GOAL: { icon: "PiggyBank", label: "New savings goal" },
  CREATE_INVESTMENT: { icon: "TrendingUp", label: "New investment" },
  CREATE_MANIFESTATION: { icon: "Sparkles", label: "New manifestation" },
  DELETE_EXPENSE: { icon: "Trash2", label: "Delete expense" },
  DELETE_INCOME: { icon: "Trash2", label: "Delete income" },
  DELETE_SAVINGS_GOAL: { icon: "Trash2", label: "Delete savings goal" },
  DELETE_INVESTMENT: { icon: "Trash2", label: "Delete investment" },
  ADJUST_HABIT: { icon: "SlidersHorizontal", label: "Adjust habit" },
};

const DELETE_ACTION_TYPES = new Set(["DELETE_EXPENSE", "DELETE_INCOME", "DELETE_SAVINGS_GOAL", "DELETE_INVESTMENT"]);

/** Fields the proposal editor treats as a major-unit money amount, not plain text. */
const AMOUNT_FIELDS = new Set(["amount", "targetAmount", "amountInvested"]);

/**
 * Renders one proposed AI action (spec §13) with Create/Change/Cancel.
 * "Change" edits the proposal's own fields inline (backed by
 * PATCH /api/ai/actions/:id) rather than opening a separate dialog — the
 * proposal *is* the draft, so editing it in place avoids a second,
 * parallel form implementation for something this small.
 */
export function ActionProposalCard({ action, onResolved }: { action: PendingAction; onResolved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Record<string, string>>(payloadToFormValues(action.payload));
  const confirm = useConfirmAction();
  const cancel = useCancelAction();
  const update = useUpdateAction();
  const meta = ACTION_META[action.actionType] ?? { icon: "Sparkles", label: "Proposed action" };
  const isDelete = DELETE_ACTION_TYPES.has(action.actionType);
  // ADJUST_HABIT isn't a create-new-record proposal (spec §47's example is
  // just "Change to 20 min" / "Keep current" — two buttons, no inline
  // editor), so it skips the generic "Change" flow below rather than
  // needing a nested-object editor for `changes`.
  const isAdjust = action.actionType === "ADJUST_HABIT";
  const busy = confirm.isPending || cancel.isPending || update.isPending;

  async function handleCreate() {
    try {
      await confirm.mutateAsync(action.id);
      toast.success(isDelete ? "Deleted." : isAdjust ? "Habit updated." : `${meta.label} created.`);
      onResolved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Couldn't ${isDelete ? "delete" : "update"} this.`);
    }
  }

  async function handleCancel() {
    try {
      await cancel.mutateAsync(action.id);
      onResolved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleSaveAndCreate() {
    try {
      await update.mutateAsync({ id: action.id, payload: formValuesToPayload(form) });
      await confirm.mutateAsync(action.id);
      toast.success(`${meta.label} created.`);
      onResolved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save your changes.");
    }
  }

  return (
    <div className={cn("max-w-[85%] rounded-2xl border p-3.5", isDelete ? "border-destructive/20 bg-destructive/5" : "border-ai/20 bg-ai/5")}>
      <div className={cn("mb-2 flex items-center gap-2 text-xs font-medium", isDelete ? "text-destructive" : "text-ai")}>
        <DynamicIcon name={meta.icon} className="h-3.5 w-3.5" /> {meta.label}
      </div>

      {!editing ? (
        <ProposalSummary action={action} />
      ) : (
        <ProposalEditor actionType={action.actionType} form={form} onChange={setForm} />
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {!editing ? (
          <>
            <Button size="sm" variant={isDelete ? "destructive" : "default"} onClick={handleCreate} disabled={busy}>
              <DynamicIcon name={isDelete ? "Trash2" : "Check"} className="h-3.5 w-3.5" /> {isDelete ? "Delete" : isAdjust ? "Adjust habit" : "Create"}
            </Button>
            {!isDelete && !isAdjust && (
              <Button size="sm" variant="outline" onClick={() => setEditing(true)} disabled={busy}>
                Change
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={handleCancel} disabled={busy}>
              {isAdjust ? "Keep it" : "Cancel"}
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" onClick={handleSaveAndCreate} disabled={busy}>
              Save & create
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={busy}>
              Discard changes
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function ProposalSummary({ action }: { action: PendingAction }) {
  const p = action.payload;
  if (p.actionType === "CREATE_TASK") {
    return (
      <div className="space-y-1 text-sm">
        <p className="font-medium">{p.title}</p>
        <p className="text-xs text-muted-foreground">
          {p.priority ? TASK_PRIORITY_LABELS[p.priority] : "Should do"}
          {p.category ? ` · ${p.category}` : ""}
          {p.dueDate ? ` · Due ${new Date(p.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : ""}
        </p>
      </div>
    );
  }
  if (p.actionType === "CREATE_HABIT") {
    return (
      <div className="space-y-1 text-sm">
        <p className="font-medium">{p.name}</p>
        <p className="text-xs text-muted-foreground">
          {p.frequencyType ? FREQUENCY_LABELS[p.frequencyType] : "Daily"}
          {p.category ? ` · ${p.category}` : ""}
          {p.reminderTime ? ` · Reminder ${p.reminderTime}` : ""}
        </p>
      </div>
    );
  }
  if (p.actionType === "CREATE_EXPENSE" || p.actionType === "CREATE_INCOME") {
    return (
      <div className="space-y-1 text-sm">
        <p className="font-medium">
          {p.actionType === "CREATE_EXPENSE" ? "−" : "+"}
          {formatMoney(toMinor(p.amount), "NPR")}
        </p>
        <p className="text-xs text-muted-foreground">
          {p.category ?? "Other"}
          {p.description ? ` · ${p.description}` : ""}
        </p>
      </div>
    );
  }
  if (p.actionType === "CREATE_SAVINGS_GOAL") {
    return (
      <div className="space-y-1 text-sm">
        <p className="font-medium">{p.name}</p>
        <p className="text-xs text-muted-foreground">
          Target {formatMoney(toMinor(p.targetAmount), "NPR")}
          {p.category ? ` · ${p.category}` : ""}
          {p.targetDate ? ` · By ${new Date(p.targetDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : ""}
        </p>
      </div>
    );
  }
  if (p.actionType === "CREATE_INVESTMENT") {
    return (
      <div className="space-y-1 text-sm">
        <p className="font-medium">{p.name}</p>
        <p className="text-xs text-muted-foreground">
          {formatMoney(toMinor(p.amountInvested), "NPR")}
          {p.type ? ` · ${p.type.replace(/_/g, " ")}` : ""}
        </p>
      </div>
    );
  }
  if (p.actionType === "CREATE_MANIFESTATION") {
    return (
      <div className="space-y-1 text-sm">
        <p className="font-medium">&ldquo;{p.content}&rdquo;</p>
        <p className="text-xs text-muted-foreground">{p.category ?? "Personal"}</p>
      </div>
    );
  }
  if (p.actionType === "ADJUST_HABIT") {
    const changeParts: string[] = [];
    if (p.changes.difficulty) changeParts.push(`Difficulty → ${DIFFICULTY_LABELS[p.changes.difficulty] ?? p.changes.difficulty}`);
    if (p.changes.targetPerPeriod) changeParts.push(`Target → ${p.changes.targetPerPeriod}x per period`);
    if (p.changes.frequencyType) changeParts.push(`Frequency → ${FREQUENCY_LABELS[p.changes.frequencyType] ?? p.changes.frequencyType}`);
    return (
      <div className="space-y-1 text-sm">
        <p className="font-medium">{p.label}</p>
        <p className="text-xs text-muted-foreground">{changeParts.join(" · ")}</p>
        <p className="text-xs text-muted-foreground">{p.reason}</p>
      </div>
    );
  }
  if (
    p.actionType === "DELETE_EXPENSE" ||
    p.actionType === "DELETE_INCOME" ||
    p.actionType === "DELETE_SAVINGS_GOAL" ||
    p.actionType === "DELETE_INVESTMENT"
  ) {
    return (
      <div className="space-y-1 text-sm">
        <p className="font-medium">{p.label}</p>
        <p className="text-xs text-muted-foreground">This can&apos;t be undone.</p>
      </div>
    );
  }
  return (
    <div className="space-y-1 text-sm">
      <p className="font-medium">{p.title}</p>
      <p className="text-xs text-muted-foreground">
        {p.category ? p.category : "Personal Growth"}
        {p.targetDate ? ` · Target ${new Date(p.targetDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : ""}
      </p>
    </div>
  );
}

function ProposalEditor({
  actionType,
  form,
  onChange,
}: {
  actionType: string;
  form: Record<string, string>;
  onChange: (form: Record<string, string>) => void;
}) {
  const set = (key: string) => (value: string) => onChange({ ...form, [key]: value });

  if (actionType === "CREATE_TASK") {
    return (
      <div className="space-y-2.5">
        <div className="space-y-1">
          <Label htmlFor="proposal-title">Title</Label>
          <Input id="proposal-title" value={form.title ?? ""} onChange={(e) => set("title")(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label>Priority</Label>
            <Select value={form.priority ?? "SHOULD_DO"} onValueChange={(v) => v && set("priority")(v)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TASK_PRIORITIES.map((p) => <SelectItem key={p} value={p}>{TASK_PRIORITY_LABELS[p]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Category</Label>
            <Select value={form.category ?? "Other"} onValueChange={(v) => v && set("category")(v)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TASK_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="proposal-due">Due date</Label>
          <Input id="proposal-due" type="date" value={form.dueDate ?? ""} onChange={(e) => set("dueDate")(e.target.value)} />
        </div>
      </div>
    );
  }

  if (actionType === "CREATE_HABIT") {
    return (
      <div className="space-y-2.5">
        <div className="space-y-1">
          <Label htmlFor="proposal-name">Name</Label>
          <Input id="proposal-name" value={form.name ?? ""} onChange={(e) => set("name")(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label>Frequency</Label>
            <Select value={form.frequencyType ?? "DAILY"} onValueChange={(v) => v && set("frequencyType")(v)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {FREQUENCY_TYPES.map((f) => <SelectItem key={f} value={f}>{FREQUENCY_LABELS[f]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Category</Label>
            <Select value={form.category ?? "Personal Growth"} onValueChange={(v) => v && set("category")(v)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {HABIT_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="proposal-reminder">Reminder time</Label>
          <Input id="proposal-reminder" type="time" value={form.reminderTime ?? ""} onChange={(e) => set("reminderTime")(e.target.value)} />
        </div>
      </div>
    );
  }

  if (actionType === "CREATE_EXPENSE" || actionType === "CREATE_INCOME") {
    const categories = actionType === "CREATE_EXPENSE" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    return (
      <div className="space-y-2.5">
        <div className="space-y-1">
          <Label htmlFor="proposal-amount">Amount (NPR)</Label>
          <Input id="proposal-amount" type="number" min="0" step="0.01" value={form.amount ?? ""} onChange={(e) => set("amount")(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label>Category</Label>
          <Select value={form.category ?? "Other"} onValueChange={(v) => v && set("category")(v)}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="proposal-description">Description</Label>
          <Input id="proposal-description" value={form.description ?? ""} onChange={(e) => set("description")(e.target.value)} />
        </div>
      </div>
    );
  }

  if (actionType === "CREATE_SAVINGS_GOAL") {
    return (
      <div className="space-y-2.5">
        <div className="space-y-1">
          <Label htmlFor="proposal-savings-name">Name</Label>
          <Input id="proposal-savings-name" value={form.name ?? ""} onChange={(e) => set("name")(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="proposal-savings-target">Target amount (NPR)</Label>
          <Input id="proposal-savings-target" type="number" min="0" step="0.01" value={form.targetAmount ?? ""} onChange={(e) => set("targetAmount")(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label>Category</Label>
          <Select value={form.category ?? "CUSTOM"} onValueChange={(v) => v && set("category")(v)}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {SAVINGS_GOAL_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="proposal-savings-target-date">Target date</Label>
          <Input id="proposal-savings-target-date" type="date" value={form.targetDate ?? ""} onChange={(e) => set("targetDate")(e.target.value)} />
        </div>
      </div>
    );
  }

  if (actionType === "CREATE_INVESTMENT") {
    return (
      <div className="space-y-2.5">
        <div className="space-y-1">
          <Label htmlFor="proposal-investment-name">Name</Label>
          <Input id="proposal-investment-name" value={form.name ?? ""} onChange={(e) => set("name")(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="proposal-investment-amount">Amount invested (NPR)</Label>
          <Input
            id="proposal-investment-amount"
            type="number"
            min="0"
            step="0.01"
            value={form.amountInvested ?? ""}
            onChange={(e) => set("amountInvested")(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label>Type</Label>
          <Select value={form.type ?? "OTHER"} onValueChange={(v) => v && set("type")(v)}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {INVESTMENT_TYPES.map((t) => <SelectItem key={t} value={t}>{t.replace(/_/g, " ")}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
    );
  }

  if (actionType === "CREATE_MANIFESTATION") {
    return (
      <div className="space-y-2.5">
        <div className="space-y-1">
          <Label htmlFor="proposal-manifestation-content">Manifestation</Label>
          <Textarea
            id="proposal-manifestation-content"
            rows={3}
            maxLength={300}
            value={form.content ?? ""}
            onChange={(e) => set("content")(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label>Category</Label>
          <Select value={form.category ?? "Personal"} onValueChange={(v) => v && set("category")(v)}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MANIFESTATION_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="space-y-1">
        <Label htmlFor="proposal-goal-title">Title</Label>
        <Input id="proposal-goal-title" value={form.title ?? ""} onChange={(e) => set("title")(e.target.value)} />
      </div>
      <div className="space-y-1">
        <Label>Category</Label>
        <Select value={form.category ?? "Personal Growth"} onValueChange={(v) => v && set("category")(v)}>
          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            {HABIT_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="proposal-target">Target date</Label>
        <Input id="proposal-target" type="date" value={form.targetDate ?? ""} onChange={(e) => set("targetDate")(e.target.value)} />
      </div>
    </div>
  );
}

function payloadToFormValues(payload: ProposedAction): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (typeof value === "string") values[key] = key.toLowerCase().includes("date") ? value.slice(0, 10) : value;
    else if (typeof value === "number" && AMOUNT_FIELDS.has(key)) values[key] = String(value);
  }
  return values;
}

function formValuesToPayload(form: Record<string, string>): Partial<ProposedAction> {
  const entries = Object.entries(form)
    .filter(([, v]) => v !== "")
    .map(([k, v]) => [k, AMOUNT_FIELDS.has(k) ? Number(v) : v] as const);
  return Object.fromEntries(entries) as Partial<ProposedAction>;
}
