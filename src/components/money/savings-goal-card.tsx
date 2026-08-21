"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DynamicIcon } from "@/components/dynamic-icon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatMoney } from "@/lib/money";
import { useDeleteSavingsGoal, type SavingsGoal } from "@/hooks/use-money";

const CATEGORY_ICON: Record<string, string> = {
  EMERGENCY_FUND: "ShieldCheck",
  LAPTOP: "Laptop",
  TRAVEL: "Plane",
  EDUCATION: "GraduationCap",
  HOUSE: "House",
  CAR: "Car",
  CUSTOM: "PiggyBank",
};

const PRIORITY_TONE: Record<string, string> = { HIGH: "text-destructive", MEDIUM: "text-streak", LOW: "text-muted-foreground" };

export function SavingsGoalCard({
  goal,
  onEdit,
  onContribute,
}: {
  goal: SavingsGoal;
  onEdit: () => void;
  onContribute: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const del = useDeleteSavingsGoal();
  const completed = goal.status === "COMPLETED";

  async function handleDelete() {
    try {
      await del.mutateAsync(goal.id);
      toast.success("Savings goal deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setConfirmDelete(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
            <DynamicIcon name={CATEGORY_ICON[goal.category] ?? "PiggyBank"} className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-medium">{goal.name}</p>
              {completed && <Badge variant="secondary" className="text-[10px]">Completed</Badge>}
            </div>
            <p className="text-xs text-muted-foreground">
              <span className={PRIORITY_TONE[goal.priority]}>{goal.priority.charAt(0) + goal.priority.slice(1).toLowerCase()} priority</span>
              {goal.targetDate && ` · By ${new Date(goal.targetDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`}
            </p>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
              <DynamicIcon name="EllipsisVertical" className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}>
                <DynamicIcon name="Pencil" className="h-4 w-4" /> Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(true)}>
                <DynamicIcon name="Trash2" className="h-4 w-4" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div>
          <Progress value={goal.percentComplete} className="h-2" />
          <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {formatMoney(goal.currentAmount, "NPR")} / {formatMoney(goal.targetAmount, "NPR")}
            </span>
            <span>{goal.percentComplete}%</span>
          </div>
        </div>

        {!completed && (
          <Button size="sm" variant="outline" onClick={onContribute} className="w-full">
            <DynamicIcon name="Plus" className="h-3.5 w-3.5" /> Add money
          </Button>
        )}
      </CardContent>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &ldquo;{goal.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>This permanently removes the goal and its contribution history. This can&apos;t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
