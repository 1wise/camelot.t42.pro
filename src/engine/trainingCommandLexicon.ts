/** One pedagogical vocabulary, shared by the simulated shell and the Alpine login profile.
 * These are fixed aliases for existing non-privileged commands; never translate arguments,
 * paths, filenames, flags, pipelines or evidence. No eval and no model-generated commands. */
export const TRAINING_COMMAND_ROWS = [
  { command: 'ls', en: 'list-directory', es: 'listar-directorio', ca: 'llistar-directori', fr: 'lister-repertoire' },
  { command: 'cd', en: 'change-directory', es: 'cambiar-directorio', ca: 'canviar-directori', fr: 'changer-repertoire' },
  { command: 'pwd', en: 'print-working-directory', es: 'mostrar-directorio-actual', ca: 'mostrar-directori-actual', fr: 'afficher-repertoire-courant' },
  { command: 'cat', en: 'read-file', es: 'leer-archivo', ca: 'llegir-fitxer', fr: 'lire-fichier' },
] as const;
export const TRAINING_COMMAND_ALIASES = Object.freeze(Object.fromEntries(TRAINING_COMMAND_ROWS.flatMap(row =>
  [row.en,row.es,row.ca,row.fr].map(a => [a,row.command])))) as Readonly<Record<string,string>>;
export function normalizeTrainingCommand(raw: string): string {
  // A leading backslash continues to suppress alias expansion, as in ash.
  return raw.replace(/^(\s*)([a-z][a-z-]*)(?=\s|$)/, (whole, space, token) =>
    Object.hasOwn(TRAINING_COMMAND_ALIASES,token) ? space+TRAINING_COMMAND_ALIASES[token] : whole);
}
export function formatTrainingVocabulary(): string {
  return ['Alias formativos (EN · ES · CA · FR; comandos Unix intactos):', ...TRAINING_COMMAND_ROWS.map(row =>
    `  ${row.command}: ${row.en} · ${row.es} · ${row.ca} · ${row.fr}`)].join('\n');
}
export function buildTrainingAliasProfile(): string {
  return ['# T42 — alias formativos V1 (en/es/ca/fr), generados del vocabulario común.',
    '# Solo sesión de jugador. No modifica permisos, PATH, directorio ni filtros de la partida.',
    'if [ "$(id -un)" = angelito ] && [ -n "${SSH_CONNECTION:-}" ]; then',
    ...Object.entries(TRAINING_COMMAND_ALIASES).map(([a,c]) => `  alias ${a}='${c}'`), 'fi', ''].join('\n');
}

export function completeTrainingPrefix(input: string, commands: readonly string[], paths: readonly string[] = []) {
  const text = input.trimStart();
  const match = /^(\S+)\s+(.*)$/.exec(text);
  const prefix = match ? match[2] : text;
  const head = match ? `${match[1]} ` : '';
  const choices = [...new Set(match ? paths : [...commands,...Object.keys(TRAINING_COMMAND_ALIASES)])].filter(x => x.startsWith(prefix)).sort();
  if (choices.length === 1) return { completed: head+choices[0]+(match?'':' '), candidates: choices };
  let common = choices[0] ?? prefix;
  for (const choice of choices.slice(1)) while (common && !choice.startsWith(common)) common=common.slice(0,-1);
  return { completed: common.length > prefix.length ? head+common : input, candidates: choices };
}
