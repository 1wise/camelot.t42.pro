/** Recognise a bare format instruction, not comparisons inside meaningful prose. */
export function isStandaloneNarrativeMarker(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const line = value
    .normalize('NFKC')
    .replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/gu, '')
    .replace(/&lt;|&#60;|&#x3c;/giu, '<')
    .replace(/&gt;|&#62;|&#x3e;/giu, '>')
    .trim()
    .replace(/^[\s"'«»“”`*]+|[\s"'«»“”`*.]+$/gu, '');
  return (
    /^(?:(?:nota narrativa de sala|aviso\s*\d+|texto|entre|hasta|m[aá]ximo|\d+\s+frases?)\s*[:,-]?\s*)?(?:<\s*=|>\s*=|≤|≥|[<>])\s*\d+\s*(?:chars?|caracteres|tokens?|palabras)?$/iu.test(
      line,
    ) ||
    /^(?:nota narrativa de sala|english aesthetic illustration prompt|aviso\s*[123]|texto de ejemplo|rellenar aquí|placeholder|rootParagraph[12]|extraFileContent)$/iu.test(
      line,
    ) ||
    /^\d+\s+frases?$/iu.test(line)
  );
}

/** Only a reading projection: never modify evidence, persisted state or sealed content. */
export function displayNarrativeText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .split(/\r?\n/u)
    .filter((line) => !isStandaloneNarrativeMarker(line))
    .join('\n')
    .trim();
}

export function displayNarrativeParagraphs(value: string[], fallback: string[]): string[] {
  const result = value.map(displayNarrativeText).filter(Boolean);
  return result.length ? result : fallback.map(displayNarrativeText).filter(Boolean);
}
