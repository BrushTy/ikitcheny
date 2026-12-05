import type { IconName } from "@/components/ui/icons";

/** Shared ingredient-name → icon keyword map (used by the My kitchen cards,
 * the home reminder list and anywhere else items show an icon tile). Pure
 * name matching, no DB change. Falls back by storage spot. */
export function ingredientIcon(name: string, location: string): IconName {
  const n = name.toLowerCase();
  if (/milk|susu/.test(n)) return "MILK";
  if (/egg|telur/.test(n)) return "EGG";
  if (/fish|ikan|salmon|tuna/.test(n)) return "FISH";
  if (/chicken|ayam|beef|daging|meat|prawn|udang/.test(n)) return "CHICKEN";
  if (/rice|beras|bread|roti|pasta|mee|noodle|flour|tepung/.test(n)) return "WHEAT";
  if (/cheese|keju/.test(n)) return "CHEESE";
  if (/carrot|sayur|vegetable|spinach|bayam|tomato|cucumber|onion|pepper|cili|bawang/.test(n))
    return "CARROT";
  if (/fruit|apple|epal|pisang|banana|orange|tembikai|melon|mango/.test(n)) return "APPLE";
  if (location === "freezer") return "SNOW";
  if (location === "pantry") return "PANTRY";
  return "FRIDGE";
}
