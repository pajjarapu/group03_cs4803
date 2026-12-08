export const DEFAULT_RECIPE_SERVINGS = 4;
export const MIN_RECIPE_SERVINGS = 1;
export const MAX_RECIPE_SERVINGS = 12;

const UNICODE_FRACTIONS: Record<string, string> = {
  '½': '1/2',
  '⅓': '1/3',
  '⅔': '2/3',
  '¼': '1/4',
  '¾': '3/4',
  '⅕': '1/5',
  '⅖': '2/5',
  '⅗': '3/5',
  '⅘': '4/5',
  '⅙': '1/6',
  '⅚': '5/6',
  '⅛': '1/8',
  '⅜': '3/8',
  '⅝': '5/8',
  '⅞': '7/8',
};

const FRACTIONS: [number, string][] = [
  [1 / 8, '1/8'],
  [1 / 5, '1/5'],
  [1 / 6, '1/6'],
  [1 / 4, '1/4'],
  [1 / 3, '1/3'],
  [3 / 8, '3/8'],
  [2 / 5, '2/5'],
  [1 / 2, '1/2'],
  [3 / 5, '3/5'],
  [5 / 8, '5/8'],
  [2 / 3, '2/3'],
  [3 / 4, '3/4'],
  [4 / 5, '4/5'],
  [5 / 6, '5/6'],
  [7 / 8, '7/8'],
];

function normalizeFractions(value: string): string {
  return value.replace(
    /[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g,
    (fraction, offset: number, source: string) =>
      `${/\d/.test(source[offset - 1] ?? '') ? ' ' : ''}${UNICODE_FRACTIONS[fraction]}`,
  );
}

function formatQuantity(value: number): string {
  if (!Number.isFinite(value)) return '';
  const rounded = Math.round(value * 1000) / 1000;
  const whole = Math.floor(rounded);
  const remainder = rounded - whole;

  if (remainder < 0.02) return String(whole);
  if (remainder > 0.98) return String(whole + 1);

  const match = FRACTIONS.find(([fraction]) => Math.abs(remainder - fraction) < 0.015);
  if (!match) return String(Math.round(rounded * 100) / 100);
  return whole > 0 ? `${whole} ${match[1]}` : match[1];
}

/** Scale every quantity in an ingredient amount string. */
export function scaleIngredientAmount(amount: string, factor: number): string {
  if (!amount || !Number.isFinite(factor) || factor <= 0 || factor === 1) return amount;

  return normalizeFractions(amount).replace(
    /(\d+)\s+(\d+)\s*\/\s*(\d+)|(\d+)\s*\/\s*(\d+)|(\d+(?:\.\d+)?)/g,
    (
      match,
      whole: string | undefined,
      numerator: string | undefined,
      denominator: string | undefined,
      fractionNumerator: string | undefined,
      fractionDenominator: string | undefined,
      decimal: string | undefined,
    ) => {
      let value: number;
      if (whole !== undefined) {
        value = Number(whole) + Number(numerator) / Number(denominator);
      } else if (fractionNumerator !== undefined) {
        value = Number(fractionNumerator) / Number(fractionDenominator);
      } else {
        value = Number(decimal);
      }

      if (!Number.isFinite(value)) return match;
      return formatQuantity(value * factor);
    },
  );
}
