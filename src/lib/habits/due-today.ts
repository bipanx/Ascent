interface FrequencyLike {
  frequencyType: string;
  frequencyConfig: unknown;
}

/**
 * Whether a habit is "due" on a given date, used to build the dashboard's
 * Today's Habits list. SPECIFIC_DAYS reads `frequencyConfig.days` (0=Sun..6=Sat).
 * WEEKLY/CUSTOM habits without day-level config are shown every day —
 * the user tracks toward `targetPerPeriod` rather than a fixed daily slot.
 */
export function isHabitDueToday(habit: FrequencyLike, date: Date): boolean {
  const day = date.getDay();

  switch (habit.frequencyType) {
    case "DAILY":
      return true;
    case "WEEKDAYS":
      return day >= 1 && day <= 5;
    case "SPECIFIC_DAYS": {
      const config = habit.frequencyConfig as { days?: number[] } | null;
      if (!config?.days || config.days.length === 0) return true;
      return config.days.includes(day);
    }
    case "WEEKLY":
    case "CUSTOM":
    default:
      return true;
  }
}
