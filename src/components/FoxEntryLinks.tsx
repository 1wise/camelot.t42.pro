import { ArrowRight, BookOpen, Compass, ExternalLink } from 'lucide-react';
import { FOX_URLS } from '../data/foxCoordination';

/** Tomo I is the normal entry route, independent of saved games or screen width. */
export function FoxEntryLinks({ verified }: { verified: boolean }) {
  return (
    <section id="fox-tomo-i" aria-labelledby="fox-tomo-i-title" className="rounded-2xl border border-[#e1be7a]/55 bg-[#211f15] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-5">
        <div className="max-w-2xl space-y-2">
          <p className="font-terminal text-xs font-semibold text-[#e1be7a]">Tomo I · FOX → Tomo II · Laberinto</p>
          <h2 id="fox-tomo-i-title" className="font-editorial text-2xl font-semibold text-[#f3eddc]">La caza del zorro</h2>
          <p className="text-sm leading-relaxed text-[#c6c8b6]">
            {verified
              ? 'Tu ingreso ya está acreditado. Puedes retomar el Laberinto o volver a visitar la aventura de FOX.'
              : 'Empieza la saga en fox.t42.pro. Completa la aventura, conserva tu clave y tu libro y regresa al Laberinto por la pasarela o mediante la importación.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={FOX_URLS.libro} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#e1be7a] px-4 py-3 text-sm font-semibold text-[#141914] hover:bg-[#ecd097] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e1be7a]">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            {verified ? 'Volver al Tomo I' : 'Jugar al Tomo I · FOX'}
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
          <a href={FOX_URLS.caza} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#e1be7a]/65 px-4 py-3 text-sm font-semibold text-[#f3eddc] hover:bg-[#343020]">
            <Compass className="h-4 w-4" aria-hidden="true" /> Jugar en el tablero
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
          <a href="#fox-gate" className="inline-flex min-h-[44px] items-center gap-2 px-3 py-2 text-sm font-medium text-[#e1be7a] underline underline-offset-4">
            {verified ? 'Acceder al Laberinto' : 'Ya tengo mi clave y libro'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>
      <p className="mt-3 text-xs text-[#c6c8b6]">FOX se abre en una nueva pestaña; tu progreso en el Laberinto permanece aquí.</p>
    </section>
  );
}

