export function shouldShowPlaceholderNotes(isDev: boolean, showOverride?: string, isProd = false): boolean {
  return isDev || (!isProd && showOverride === 'true');
}
