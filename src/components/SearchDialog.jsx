import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, FileText, Users, ArrowUpRight, ArrowDownLeft, HelpCircle, Receipt } from 'lucide-react';
import { Modal } from './ui';
import { useUI } from './UIContext';
import { useStore } from '@/data/store';
import { PERGUNTAS } from '@/data/publicConfig';
import { normalize, money } from '@/lib/format';
import { fmtDate } from '@/lib/dates';

/** Busca global (Ctrl+K ou ⌘K): recibos, notas, clientes, lançamentos e dúvidas do assistente. */
export function SearchDialog() {
  const { buscaAberta, setBuscaAberta, abrirAssistente } = useUI();
  const { data, derived } = useStore();
  const [q, setQ] = useState('');
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setBuscaAberta((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setBuscaAberta]);

  useEffect(() => {
    if (buscaAberta) {
      setQ('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [buscaAberta]);

  const resultados = useMemo(() => {
    if (!data) return { recibos: [], notas: [], clientes: [], lancamentos: [], duvidas: [] };
    const term = normalize(q);
    const clienteNome = (id) => derived?.clienteById?.[id]?.nome || '';

    const recibos = (data.recibos || [])
      .filter((r) => !term || normalize(`${r.numero} ${r.clienteNome || ''} ${r.descricao || ''}`).includes(term))
      .slice(0, 4);

    const notas = data.notas
      .filter((n) => !term || normalize(`${n.numero} ${n.descricao} ${clienteNome(n.clienteId)}`).includes(term))
      .slice(0, 4);

    const clientes = data.clientes
      .filter((c) => !term || normalize(`${c.nome} ${c.cidade} ${c.doc}`).includes(term))
      .slice(0, 4);

    const lancamentos = [
      ...data.receitas.map((r) => ({ ...r, tipo: 'receita' })),
      ...data.despesas.map((d) => ({ ...d, tipo: 'despesa' })),
    ]
      .filter((l) => !term || normalize(`${l.descricao} ${l.categoria || ''} ${clienteNome(l.clienteId)}`).includes(term))
      .sort((a, b) => (a.data < b.data ? 1 : -1))
      .slice(0, 5);

    const duvidas = PERGUNTAS.filter(
      (p) => !term || normalize(`${p.pergunta} ${p.palavras} ${p.resposta}`).includes(term),
    ).slice(0, 3);

    return { recibos, notas, clientes, lancamentos, duvidas };
  }, [data, derived, q]);

  const go = (to) => {
    setBuscaAberta(false);
    navigate(to);
  };

  const total =
    resultados.recibos.length +
    resultados.notas.length +
    resultados.clientes.length +
    resultados.lancamentos.length +
    resultados.duvidas.length;

  return (
    <Modal
      open={buscaAberta}
      onClose={() => setBuscaAberta(false)}
      title="Buscar na plataforma"
      subtitle="Recibos, notas fiscais, clientes, lançamentos e dúvidas frequentes"
      maxWidth="max-w-xl"
    >
      <div className="space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar recibos, notas, clientes e lançamentos..."
            className="input pl-10"
            aria-label="Buscar recibos, notas, clientes e lançamentos"
          />
        </div>

        <div className="max-h-96 overflow-y-auto space-y-4 pr-1 scroll-thin">
          {total === 0 && (
            <p className="text-body text-ink2 py-6 text-center">
              Nenhum resultado para <strong className="text-ink">&ldquo;{q}&rdquo;</strong>.
            </p>
          )}

          {resultados.recibos.length > 0 && (
            <div>
              <p className="label-caps mb-1.5">Recibos de venda</p>
              <div className="space-y-1">
                {resultados.recibos.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => go('/notas')}
                    className="w-full text-left px-3 py-2 rounded-ctl hover:bg-sunken/70 flex items-center justify-between gap-3"
                  >
                    <span className="inline-flex items-center gap-2.5 text-body text-ink">
                      <Receipt className="w-4 h-4 text-pos" />
                      <span>
                        <strong className="font-medium">Recibo #{r.numero}</strong> · {r.clienteNome}
                      </span>
                    </span>
                    <span className="text-aux text-ink2 num font-semibold">{money(r.valor)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {resultados.clientes.length > 0 && (
            <div>
              <p className="label-caps mb-1.5">Clientes</p>
              <div className="space-y-1">
                {resultados.clientes.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => go(`/clientes?cliente=${c.id}`)}
                    className="w-full text-left px-3 py-2 rounded-ctl hover:bg-sunken/70 flex items-center justify-between gap-3"
                  >
                    <span className="inline-flex items-center gap-2.5 text-body text-ink font-medium">
                      <Users className="w-4 h-4 text-accent" />
                      {c.nome}
                    </span>
                    <span className="text-aux text-ink3">{c.cidade || 'Ver cliente'}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {resultados.notas.length > 0 && (
            <div>
              <p className="label-caps mb-1.5">Notas fiscais</p>
              <div className="space-y-1">
                {resultados.notas.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => go('/notas')}
                    className="w-full text-left px-3 py-2 rounded-ctl hover:bg-sunken/70 flex items-center justify-between gap-3"
                  >
                    <span className="inline-flex items-center gap-2.5 text-body text-ink">
                      <FileText className="w-4 h-4 text-accent" />
                      <span>
                        <strong className="font-medium">Nota #{n.numero}</strong> · {n.descricao}
                      </span>
                    </span>
                    <span className="text-aux text-ink2 num">{money(n.valor)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {resultados.lancamentos.length > 0 && (
            <div>
              <p className="label-caps mb-1.5">Receitas e despesas</p>
              <div className="space-y-1">
                {resultados.lancamentos.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => go(`/financeiro?aba=${l.tipo === 'receita' ? 'receitas' : 'despesas'}`)}
                    className="w-full text-left px-3 py-2 rounded-ctl hover:bg-sunken/70 flex items-center justify-between gap-3"
                  >
                    <span className="inline-flex items-center gap-2.5 text-body text-ink truncate">
                      {l.tipo === 'receita' ? (
                        <ArrowUpRight className="w-4 h-4 text-pos shrink-0" />
                      ) : (
                        <ArrowDownLeft className="w-4 h-4 text-warn shrink-0" />
                      )}
                      <span className="truncate">{l.descricao}</span>
                    </span>
                    <span className="text-aux text-ink3 num shrink-0">
                      {fmtDate(l.data)} · <strong className="text-ink">{money(l.valor)}</strong>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {resultados.duvidas.length > 0 && (
            <div>
              <p className="label-caps mb-1.5">Dúvidas frequentes</p>
              <div className="space-y-1">
                {resultados.duvidas.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setBuscaAberta(false);
                      abrirAssistente(d.id);
                    }}
                    className="w-full text-left px-3 py-2 rounded-ctl hover:bg-sunken/70 flex items-center justify-between gap-3"
                  >
                    <span className="inline-flex items-center gap-2.5 text-body text-ink">
                      <HelpCircle className="w-4 h-4 text-accent" />
                      {d.pergunta}
                    </span>
                    <span className="text-aux text-accent">Abrir no assistente</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

