import { useState } from 'react';

export const T42_CONTACT_EMAIL = 'info@t42.pro';
export function t42ContactUrl(hostname: string = typeof window === 'undefined' ? '' : window.location.hostname): string {
  // Only the public project identifiers; never include session data, URL queries or fragments.
  const source = hostname === 'camelot.t42.pro' ? 'camelot' : 'labyrinth';
  return `https://t42.pro/contacto/?origen=${source}&pagina=/`;
}

export function T42ContactFrame({ open, url }: { open: boolean; url: string }) {
  return (
    <div id="contacto-t42-frame" hidden={!open}>
      {open && <iframe title="Formulario institucional de contacto T42" src={url} referrerPolicy="origin" sandbox="allow-forms allow-same-origin allow-popups allow-popups-to-escape-sandbox" className="block min-h-[810px] w-full rounded-lg border border-[#37424D]" />}
    </div>
  );
}

export function T42Contact() {
  const [open, setOpen] = useState(false);
  const url = t42ContactUrl();
  return (
    <section id="contacto-t42" className="rounded-xl border border-[#262E35] bg-[#111519] p-4 sm:p-6 space-y-3" aria-labelledby="contacto-t42-title">
      <h3 id="contacto-t42-title" className="font-editorial text-xl font-semibold text-[#E8E6E1]">Correspondencia T42</h3>
      <p className="text-sm text-[#C8CFD6]">Canal institucional para consultas de adultos y organizaciones. El formulario se abre sólo si lo solicitas. No incluye datos de tu partida.</p>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} aria-controls="contacto-t42-frame" className="rounded-lg bg-[#E5A93C] px-3.5 py-2 font-semibold text-[#0E1113]">{open ? 'Cerrar formulario' : 'Abrir formulario de contacto'}</button>
        <a className="text-[#E5A93C] underline" href={url} target="_blank" rel="noopener" referrerPolicy="origin">Formulario directo</a>
        <a className="text-[#E5A93C] underline" href={`mailto:${T42_CONTACT_EMAIL}`}>{T42_CONTACT_EMAIL}</a>
      </div>
      <T42ContactFrame open={open} url={url} />
      <p className="text-xs text-[#939DA7]">Al abrirlo, T42 recibe el origen de la web. El envío de la consulta y su aviso de privacidad se gestionan en t42.pro. No adjuntes la copia privada de tu partida.</p>
    </section>
  );
}
