/**
 * Minimal levelled logger. Deliberately not a dependency — this service has
 * one job and a handful of log lines; anything more is weight without payoff.
 */
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const threshold = LEVELS[process.env.LOG_LEVEL] ?? LEVELS.info;

function emit(level, consoleMethod, args) {
  if (LEVELS[level] < threshold) return;
  const stamp = new Date().toISOString();
  consoleMethod(`${stamp} ${level.toUpperCase().padEnd(5)}`, ...args);
}

export const logger = {
  debug: (...args) => emit("debug", console.debug, args),
  info: (...args) => emit("info", console.info, args),
  warn: (...args) => emit("warn", console.warn, args),
  error: (...args) => emit("error", console.error, args),
};
