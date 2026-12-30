/** Hand off the unsubmitted draft to the actual shell. TAB never includes Enter. */
export function ptyCommandBarInput(draft: string, action: 'complete' | 'execute'): string {
  return draft + (action === 'complete' ? '\t' : '\r');
}
