/**
 * Alias formativos fijos en cuatro idiomas (EN / ES / CA / FR) para las cuatro órdenes Unix
 * nativas de navegación (`ls`, `cd`, `pwd`, `cat`).
 *
 * Contrato `integracion/Maria/continuidad-v3-2026-12-28.md` §6:
 *   - Sólo se normaliza el verbo inicial; jamás se traducen rutas, argumentos, archivos ni evidencias.
 *   - TAB solicita autocompletado real sin ejecutar; Enter ejecuta; Shift+TAB permite abandonar el campo.
 */
export type NativeNavigationVerb = 'ls' | 'cd' | 'pwd' | 'cat';

export const CONSOLE_VERB_ALIASES: Readonly<Record<string, NativeNavigationVerb>> = {
  // ls
  'list-directory': 'ls',
  'listar-directorio': 'ls',
  'llistar-directori': 'ls',
  'lister-repertoire': 'ls',
  // cd
  'change-directory': 'cd',
  'cambiar-directorio': 'cd',
  'canviar-directori': 'cd',
  'changer-repertoire': 'cd',
  // pwd
  'print-working-directory': 'pwd',
  'mostrar-directorio-actual': 'pwd',
  'mostrar-directori-actual': 'pwd',
  'afficher-repertoire-courant': 'pwd',
  // cat
  'read-file': 'cat',
  'leer-archivo': 'cat',
  'llegir-fitxer': 'cat',
  'lire-fichier': 'cat',
};

export const NATIVE_AND_ALIASED_COMMANDS: readonly string[] = [
  'ls',
  '\\ls',
  'cd',
  'cat',
  'alias',
  'unalias',
  'pwd',
  ...Object.keys(CONSOLE_VERB_ALIASES),
  'volver_campamento',
  'salir_de_subroot',
  'autoinclusion',
  'alpine_check_net',
  'alpine_lock_ro',
  'audiencia',
  'clear',
  'help',
];

/**
 * Normaliza únicamente el verbo inicial si coincide exactamente con un alias formativo de
 * navegación en EN/ES/CA/FR, preservando rutas, argumentos, nombres de archivo y evidencias
 * byte a byte sin traducirlos.
 */
export function normalizeConsoleCommandVerb(rawCommand: string): {
  verb: string;
  normalizedVerb: string;
  wasAliased: boolean;
  rest: string;
  normalizedCommand: string;
} {
  const trimmed = rawCommand.trim();
  if (!trimmed) {
    return { verb: '', normalizedVerb: '', wasAliased: false, rest: '', normalizedCommand: '' };
  }
  const match = /^(\S+)([\s\S]*)$/.exec(trimmed);
  const verb = match ? match[1] : trimmed;
  const restWithSpace = match ? match[2] : '';
  const mapped = CONSOLE_VERB_ALIASES[verb.toLowerCase()];
  if (!mapped) {
    return {
      verb,
      normalizedVerb: verb,
      wasAliased: false,
      rest: restWithSpace.trim(),
      normalizedCommand: trimmed,
    };
  }
  return {
    verb,
    normalizedVerb: mapped,
    wasAliased: true,
    rest: restWithSpace.trim(),
    normalizedCommand: `${mapped}${restWithSpace}`,
  };
}

/**
 * Autocompletado puro por TAB para verbos (Unix nativos + alias formativos en 4 idiomas) y rutas
 * visibles dentro de `/subroot`, sin ejecutar nunca el comando.
 */
export function completeConsoleInputPure(
  input: string,
  visibleNames: readonly string[],
  knownCommands: readonly string[] = NATIVE_AND_ALIASED_COMMANDS,
): { completed: string; candidates: string[] } {
  const trimmedStart = input.trimStart();

  if (!trimmedStart.includes(' ')) {
    const lowerPrefix = trimmedStart.toLowerCase();
    const matches = knownCommands.filter((c) => c.toLowerCase().startsWith(lowerPrefix));
    if (matches.length === 1) return { completed: `${matches[0]} `, candidates: matches };
    if (matches.length > 1) {
      let common = matches[0];
      for (const m of matches.slice(1)) {
        let i = 0;
        while (i < common.length && i < m.length && common[i].toLowerCase() === m[i].toLowerCase()) i++;
        common = common.slice(0, i);
      }
      return {
        completed: common.length > trimmedStart.length ? common : input,
        candidates: matches,
      };
    }
    return { completed: input, candidates: matches };
  }

  const parts = trimmedStart.split(/\s+/);
  const cmd = parts[0];
  const rawArg = parts.slice(1).join(' ');
  const prefix = rawArg.toLowerCase();

  if (cmd === 'unalias') {
    const aliasOpts = ['ls', 'cat', 'ps'].filter((a) => a.startsWith(prefix));
    if (aliasOpts.length === 1) return { completed: `unalias ${aliasOpts[0]}`, candidates: aliasOpts };
    return { completed: input, candidates: aliasOpts };
  }

  const matches = visibleNames.filter((name) => name.toLowerCase().startsWith(prefix));
  if (matches.length === 1) {
    return { completed: `${cmd} ${matches[0]}`, candidates: matches };
  }
  if (matches.length > 1) {
    let common = matches[0];
    for (const m of matches.slice(1)) {
      let i = 0;
      while (i < common.length && i < m.length && common[i] === m[i]) i++;
      common = common.slice(0, i);
    }
    return {
      completed: common.length > rawArg.length ? `${cmd} ${common}` : input,
      candidates: matches,
    };
  }
  return { completed: input, candidates: [] };
}
