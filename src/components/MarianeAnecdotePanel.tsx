import { useEffect, useRef, useState } from 'react';

type Profile = 'data' | 'systems' | 'monitor' | 'penetration' | 'sys' | 'risk_analysis';
type Result = {
  ok: boolean;
  status: string;
  anecdote?: string;
  interpretationA?: string;
  interpretationB?: string;
  uncertainty?: string;
  question?: string;
  sources?: {
    alawise: {
      title: string;
      author: string;
      edition: string;
      locator: string;
      language: string;
      chunkId: string;
      textSha256: string;
    };
    fox: {
      title: string;
      publisher: string;
      source: string;
      rights: string;
      recordSha256: string;
    };
  };
  corpora?: { alawise: string; fox: string };
};

function isSafeHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function MarianeAnecdotePanel({ profile }: { profile: Profile }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [notebook, setNotebook] = useState<Result[]>([]);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    setResult(null);
    setNotebook([]);
    setError('');
    setBusy(false);
    return () => request.current?.abort();
  }, [profile]);

  async function generate() {
    if (busy) return;
    const controller = new AbortController();
    request.current?.abort();
    request.current = controller;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const response = await fetch('/api/phase2/mariane-step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anecdoteOnly: true, branch: profile, variant: notebook.length % 9 }),
        signal: controller.signal,
      });
      if (!response.ok) throw Error('HTTP ' + response.status);
      const data = (await response.json()) as Result;
      if (controller.signal.aborted) return;
      if (!data.ok || data.status !== 'retrieved' || !data.sources) {
        setError('No ha sido posible cruzar los dos corpus. Mariane no inventará una anécdota ni una fuente.');
      } else {
        setResult(data);
        setNotebook((prev) => [...prev, data]);
      }
    } catch {
      if (!controller.signal.aborted) {
        setError('Mariane no está disponible para esta consulta. La aventura continúa.');
      }
    } finally {
      if (request.current === controller && !controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <details className="mt-3 rounded-lg border border-emerald-600/35 p-3 text-sm" aria-label="Anecdotario de Mariane">
      <summary className="cursor-pointer font-semibold">Anecdotario de Mariane · orientación HR</summary>
      <p className="mt-2 text-xs opacity-80">
        AlaWise + FOX. Una analogía de ficción, nunca una prueba ni una salida obligatoria.
      </p>
      <button
        type="button"
        onClick={() => void generate()}
        disabled={busy}
        className="mt-2 rounded border px-3 py-1 text-xs font-medium disabled:opacity-50"
      >
        {busy ? 'Mariane está cotejando ambas bibliotecas…' : notebook.length ? 'Otra anécdota' : 'Pedir una anécdota'}
      </button>
      {notebook.length > 0 && (
        <button
          type="button"
          className="ml-2 mt-2 rounded border px-3 py-1 text-xs"
          onClick={() => {
            const u = URL.createObjectURL(
              new Blob(
                [JSON.stringify({ schemaVersion: 1, classification: 'orientacion_no_probatoria', entries: notebook }, null, 2)],
                { type: 'application/json' },
              ),
            );
            const a = document.createElement('a');
            a.href = u;
            a.download = 'anecdotario-mariane.json';
            a.click();
            setTimeout(() => URL.revokeObjectURL(u), 1000);
          }}
        >
          Descargar anecdotario ({notebook.length})
        </button>
      )}
      {error && (
        <p role="status" className="mt-2">
          {error}
        </p>
      )}
      {result?.sources && (
        <div className="mt-3 space-y-2" aria-live="polite">
          <p className="leading-relaxed">{result.anecdote}</p>
          <p>
            <strong>Lectura A:</strong> {result.interpretationA}
          </p>
          <p>
            <strong>Lectura B:</strong> {result.interpretationB}
          </p>
          <p>
            <strong>Lo que aún no sabemos:</strong> {result.uncertainty}
          </p>
          <p className="font-medium">{result.question}</p>
          <div className="border-t pt-2 text-xs opacity-90">
            <strong>Procedencia (no probatoria)</strong>
            <p>
              AlaWise: {result.sources.alawise.author} · {result.sources.alawise.title} · {result.sources.alawise.edition} ·{' '}
              {result.sources.alawise.locator}
            </p>
            <p>
              FOX:{' '}
              {isSafeHttpsUrl(result.sources.fox.source) ? (
                <a className="underline" target="_blank" rel="noreferrer noopener" href={result.sources.fox.source}>
                  {result.sources.fox.title}
                </a>
              ) : (
                <span>{result.sources.fox.title}</span>
              )}{' '}
              · {result.sources.fox.publisher} · {result.sources.fox.rights}
            </p>
          </div>
        </div>
      )}
    </details>
  );
}
