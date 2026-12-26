/** 1st, 2nd, 3rd, 4th, 11th, 21st. */
export function formatOrdinal(n: number) {
  const suffixes: Partial<Record<Intl.LDMLPluralRule, string>> = {
    one: "st",
    two: "nd",
    few: "rd",
  };
  return `${n}${suffixes[new Intl.PluralRules("en-CA", { type: "ordinal" }).select(n)] ?? "th"}`;
}
