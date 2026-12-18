const DEFAULT_RETRY_DELAY_MS = 1_000

export function retryDelayMs(retryAfterMs) {
  return retryAfterMs || DEFAULT_RETRY_DELAY_MS
}
