import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, MessageCircle, ArrowRight } from 'lucide-react';
import { CONTADORES } from '@/data/contadores';

/**
 * Bloco fixo de orientação e contadores (seções 6.5 e 8.11).
 * Aparece no final das telas principais (Início, DAS, Notas, Receitas e despesas, Clientes, Declaração anual).
 * Nunca usar a palavra "recomendado"; mostrar sempre o selo "Patrocinado".
 */
export function FixedOrientationBlock() {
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
      className="card px-4 sm:px-6 py-4 mt-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4 min-h-[88px] min-w-0 w-full"
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <div className="icon-tile shrink-0">
          <ShieldCheck className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 min-w-0">
          <p className="text-body text-ink font-medium">
            Orientamos e organizamos, mas não substituímos contabilidade.
          </p>
          <Link to="/contadores" className="btn btn-secondary btn-sm self-start sm:self-auto shrink-0">
            <span>Falar com um contador</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="border-t lg:border-t-0 lg:border-l border-line pt-3 lg:pt-0 lg:pl-6 flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-3 sm:gap-4 min-w-0">
        {pat ? (
          <>
            <div className="text-left">
              <div className="flex items-center gap-2">
                <span className="text-body font-semibold text-ink">{pat.nome}</span>
                <span className="rounded-full bg-sunken px-2 py-0.5 text-[11px] font-medium text-ink3">
                  Patrocinado
                </span>
              </div>
              <p className="text-aux text-ink3">
                {pat.crc} · {pat.cidade}
                {pat.online ? ' · Atende online' : ''}
              </p>
            </div>
            <a
              href={`https://wa.me/${pat.whatsapp}?text=${encodeURIComponent('Olá, vi seu contato no Norteia MEI e gostaria de tirar uma dúvida contábil.')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
              aria-label={`Conversar no WhatsApp com ${pat.nome}`}
            >
              <MessageCircle className="w-4 h-4 text-pos" aria-hidden="true" />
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

