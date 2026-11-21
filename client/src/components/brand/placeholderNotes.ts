export function shouldShowPlaceholderNotes(isDev: boolean, flag?: string): boolean {
  return isDev || flag === 'true';
}
