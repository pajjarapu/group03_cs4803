export type StepTimerSpec = {
  seconds: number;
  label: string;
};

type DurationToken = {
  seconds: number;
  unitSeconds: number;
  start: number;
  end: number;
};

const UNIT_SECONDS: Record<string, number> = {
  second: 1,
  seconds: 1,
  sec: 1,
  secs: 1,
  minute: 60,
  minutes: 60,
  min: 60,
  mins: 60,
  hour: 3600,
  hours: 3600,
  hr: 3600,
  hrs: 3600,
};

const DURATION_PATTERN =
  /(\d+(?:\.\d+)?)(?:\s*(?:-|to|–|—)\s*(\d+(?:\.\d+)?))?(?:\s+(?:more|about|approximately|around|roughly|another))*\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?)\b/gi;

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  'twenty-five': 25,
  thirty: 30,
  forty: 40,
  'forty-five': 45,
  sixty: 60,
};

const NUMBER_WORD_PATTERN = new RegExp(
  `\\b(${Object.keys(NUMBER_WORDS).sort((a, b) => b.length - a.length).join('|')})\\b`,
  'gi',
);

/** Recipes often spell durations out ("five minutes"), so normalize just for matching. */
function normalizeNumberWords(step: string): string {
  return step
    .replace(/\bhalf an hour\b/gi, '30 minutes')
    .replace(/\ban hour and a half\b/gi, '90 minutes')
    .replace(/\ban hour\b/gi, '1 hour')
    .replace(/\ba minute\b/gi, '1 minute')
    .replace(/\ba second\b/gi, '1 second')
    .replace(NUMBER_WORD_PATTERN, (word) => String(NUMBER_WORDS[word.toLowerCase()]));
}

/**
 * Find the timers in a recipe step. Supports ranges ("5-10 minutes") and
 * compound durations ("1 hour 30 minutes") so a step can expose more than one
 * independent countdown when it genuinely has two stages.
 */
export function extractStepTimers(step: string): StepTimerSpec[] {
  const normalized = normalizeNumberWords(step);
  const tokens: DurationToken[] = [];

  for (const match of normalized.matchAll(DURATION_PATTERN)) {
    const first = Number.parseFloat(match[1]);
    const second = match[2] ? Number.parseFloat(match[2]) : 0;
    const unit = match[3].toLowerCase();
    const unitSeconds = UNIT_SECONDS[unit] ?? 60;
    const seconds = Math.round(Math.max(first, second) * unitSeconds);
    const start = match.index ?? 0;

    if (!Number.isFinite(seconds) || seconds < 5) continue;
    tokens.push({ seconds, unitSeconds, start, end: start + match[0].length });
  }

  const merged: DurationToken[] = [];
  for (const token of tokens) {
    const previous = merged[merged.length - 1];
    const gap = previous ? normalized.slice(previous.end, token.start).trim().toLowerCase() : '';
    const continuesDuration = previous &&
      previous.unitSeconds > token.unitSeconds &&
      (gap === '' || gap === 'and');

    if (continuesDuration) {
      previous.seconds += token.seconds;
      previous.unitSeconds = token.unitSeconds;
      previous.end = token.end;
      continue;
    }
    merged.push({ ...token });
  }

  const seen = new Set<number>();
  const timers: StepTimerSpec[] = [];
  for (const token of merged) {
    if (seen.has(token.seconds)) continue;
    seen.add(token.seconds);
    timers.push({ seconds: token.seconds, label: formatDuration(token.seconds) });
  }
  return timers;
}

export function formatDuration(seconds: number): string {
  if (seconds >= 3600) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return minutes ? `${hours} hr ${minutes} min` : `${hours} hr`;
  }
  if (seconds >= 60) {
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    return remainder ? `${minutes} min ${remainder} sec` : `${minutes} min`;
  }
  return `${seconds} sec`;
}

export function formatClock(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  const paddedSeconds = String(remainder).padStart(2, '0');

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${paddedSeconds}`;
  }
  return `${minutes}:${paddedSeconds}`;
}
