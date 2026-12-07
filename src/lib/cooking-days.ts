const dayMs = 86_400_000;

export function shiftCookingDay(key: string, offset: number): string {
  return new Date(Date.parse(key) + offset * dayMs).toISOString().slice(0, 10);
}

export function cookingDayDistance(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / dayMs;
}

export function cookingStreaks(sortedDays: string[], today: string) {
  let best = 0;
  let ending = 0;
  let previous: string | undefined;
  for (const day of sortedDays) {
    ending = previous && cookingDayDistance(previous, day) === 1 ? ending + 1 : 1;
    if (ending > best) best = ending;
    previous = day;
  }
  const current = previous && (previous === today || previous === shiftCookingDay(today, -1)) ? ending : 0;
  return { best, current };
}
