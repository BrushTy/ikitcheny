/** Shared routine constants, importable from both client and server code
 * (actions.ts is "use server" and can only export async functions). */

export const ROUTINE_MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type RoutineMeal = (typeof ROUTINE_MEALS)[number];

export const ROUTINE_DAYS = [0, 1, 2, 3, 4, 5, 6];

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** Icon per meal slot (matches the icon set in components/icons.tsx). */
export const MEAL_ICON = {
  breakfast: "SUN",
  lunch: "COOK",
  dinner: "MOON",
  snack: "APPLE",
} as const;
export type MealIconName = (typeof MEAL_ICON)[RoutineMeal];
export const MEAL_LABELS: Record<string, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};
