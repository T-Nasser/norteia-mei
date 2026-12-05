import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, MessageCircle, ArrowRight } from 'lucide-react';
import { CONTADORES } from '@/data/publicConfig';

/**
 * Bloco fixo de orientação e contadores (seções 6.5 e 8.11).
 * Aparece no final das telas principais (Início, DAS, Notas, Receitas e despesas, Clientes, Declaração anual).
 * Nunca usar a palavra "recomendado"; mostrar sempre o selo "Patrocinado".
 */
export function FixedOrientationBlock({ className = '' }) {
  const patrocinados = useMemo(() => CONTADORES.filter((c) => c.patrocinado), []);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (patrocinados.length <= 1) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % patrocinados.length), 14000);
    return () => clearInterval(t);
  }, [patrocinados.length]);

  const pat = patrocinados[idx] || null;

  return (
    <aside
      aria-label="Aviso sobre contabilidade e contadores patrocinados"
      className={`card px-4 sm:px-6 py-4 mt-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4 min-h-[88px] min-w-0 w-full ${className}`}
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <div className="icon-tile shrink-0">
          <ShieldCheck className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 min-w-0">
          <p className="text-body text-ink font-medium leading-snug">
            Orientamos e organizamos, mas não substituímos contabilidade.
          </p>
          <Link
            to="/contadores"
            className="sm:hidden text-aux font-medium text-accent hover:underline inline-flex items-center gap-1.5 self-start min-h-[36px]"
          >
            <span>Falar com um contador</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
          <Link to="/contadores" className="hidden sm:inline-flex btn btn-secondary btn-sm self-start sm:self-auto shrink-0">
            <span>Falar com um contador</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="border-t lg:border-t-0 lg:border-l border-line pt-3.5 lg:pt-0 lg:pl-6 flex items-center justify-between sm:justify-end gap-3 sm:gap-4 min-w-0">
        {pat ? (
          <>
            <div className="text-left min-w-0 flex-1 sm:flex-initial">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-body font-semibold text-ink">{pat.nome}</span>
                <span className="rounded-full bg-sunken px-2 py-0.5 text-[11px] font-medium text-ink3">
                  Patrocinado
                </span>
              </div>
              <p className="text-aux text-ink3 truncate">
                {pat.crc}
                <span className="hidden sm:inline"> · {pat.cidade}</span>
                {pat.online ? ' · Atende online' : ''}
              </p>
            </div>
            <a
              href={`https://wa.me/${pat.whatsapp}?text=${encodeURIComponent('Olá, vi seu contato no Norteia MEI e gostaria de tirar uma dúvida contábil.')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm min-h-[40px] border-pos/45 text-pos hover:bg-pos-soft/45 shrink-0"
              aria-label={`Conversar no WhatsApp com ${pat.nome}`}
            >
              <MessageCircle className="hidden sm:inline w-4 h-4 text-pos" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
          </>
        ) : (
          <Link to="/contadores?anunciar=1" className="btn btn-link text-aux">
            É contador? Anuncie aqui
          </Link>
        )}
      </div>
    </aside>
  );
}

