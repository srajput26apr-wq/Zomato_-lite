/**
 * Presentation-only helper: turns the ISO date string from the API into
 * something readable, for example "20 Aug 2026". It does not calculate any
 * rating information.
 */
export function formatReviewDate(isoDate: string) {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}
