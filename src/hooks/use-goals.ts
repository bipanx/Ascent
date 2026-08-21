import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface Goal {
  id: string;
  title: string;
  category: string;
  status: string;
}

/** Minimal read hook for goal pickers (e.g. linking a Task to a Goal — spec §28). */
export function useGoals() {
  return useQuery({
    queryKey: ["goals"],
    queryFn: () => api.get<{ goals: Goal[] }>("/api/goals"),
  });
}
