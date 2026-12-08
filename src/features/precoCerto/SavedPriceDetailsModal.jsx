import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  FileDown,
  FilePlus2,
  Info,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { Modal, StatusChip } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { money } from '@/lib/format';
import { fmtDate } from '@/lib/dates';
import { copyText } from '@/lib/download';
import {
  baixarPdfPrecoCerto,
  gerarTextoPrecoCerto,
  resolverDetalhamentoPreco,
} from '@/lib/pdfPrecoCerto';

/**
 * Modal de Detalhes de um preço salvo em "Meus Preços", com visualização completa da simulação
 * e compartilhamento em modo "Para o Cliente (Orçamento)" ou "Uso Interno (Ficha completa)".
 */
export function SavedPriceDetailsModal({
  item,
  open,
  onClose,
  empresa,
  onEditar,
  onOrcamento,
}) {
  const { toast } = useToast();
  const [modoCompartilhamento, setModoCompartilhamento] = useState('cliente'); // 'cliente' | 'interno'
  const [copiado, setCopiado] = useState(false);
  const [compDestaque, setCompDestaque] = useState(null);
  const copiadoTimerRef = useRef(null);

  useEffect(() => {
    setModoCompartilhamento('cliente');
    setCopiado(false);
    setCompDestaque(null);
  }, [item?.id, open]);

  useEffect(() => {
    return () => {
      if (copiadoTimerRef.current) clearTimeout(copiadoTimerRef.current);
    };
  }, []);

  const det = useMemo(() => (item ? resolverDetalhamentoPreco(item) : null), [item]);

  if (!item || !det) return null;

  const textoCompartilhar = gerarTextoPrecoCerto(item, empresa, modoCompartilhamento);

  const handleSalvarPdf = () => {
    baixarPdfPrecoCerto(item, empresa, modoCompartilhamento);
    toast(
      modoCompartilhamento === 'cliente'
        ? 'PDF do orçamento gerado para o cliente.'
        : 'PDF da ficha completa gerado.',
    );
  };

  const handleEnviarWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(textoCompartilhar)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCopiarTexto = async () => {
    await copyText(textoCompartilhar);
    setCopiado(true);
    toast(
      modoCompartilhamento === 'cliente'
        ? 'Texto do orçamento copiado!'
        : 'Ficha completa copiada!',
    );
    if (copiadoTimerRef.current) clearTimeout(copiadoTimerRef.current);
    copiadoTimerRef.current = setTimeout(() => setCopiado(false), 1800);
  };

  const handleEditarClick = () => {
    onClose?.();
    onEditar?.(item);
  };

  const handleOrcamentoClick = () => {
    onClose?.();
    onOrcamento?.(item);
  };

  const segmentosComposicao = [
    {
      id: 'mat',
      dot: 'bg-ink3/70',
      label: 'Material',
      val: det.materialPorUnidade,
      pct: det.composicao.materialPct,
    },
    {
      id: 'mdo',
      dot: 'bg-accent',
      label: 'Mão de obra',
      val: det.maoDeObraPorUnidade,
      pct: det.composicao.maoDeObraPct,
    },
    {
      id: 'tax',
      dot: 'bg-warn',
      label: 'Taxas',
      val: det.taxasReaisSugerido,
      pct: det.composicao.taxasPct,
    },
    {
      id: 'luc',
      dot: 'bg-pos',
      label: 'Lucro',
      val: det.lucroPorUnidade,
      pct: det.composicao.lucroPct,
    },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={det.nome}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-5">
        {/* Sub-cabeçalho com badge de tipo, data da simulação e atalhos discretos à direita */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 -mt-2 pb-3 border-b border-line">
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip tone={det.tipo === 'servico' ? 'info' : 'pos'}>
              {det.tipoLabel}
            </StatusChip>
            <span className="text-aux text-ink3 num">
              Simulado em {fmtDate(det.dataIso)}
            </span>
            {det.tempoTexto && (
              <span className="text-aux text-ink3 num">
                · Tempo: {det.tempoTexto}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
            <button
              type="button"
              onClick={handleOrcamentoClick}
              className="btn btn-link text-aux min-h-[34px] px-2.5 inline-flex items-center gap-1.5"
            >
              <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Usar no meu orçamento</span>
            </button>
            <button
              type="button"
              onClick={handleEditarClick}
              className="btn btn-link text-aux min-h-[34px] px-2.5 inline-flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Editar na calculadora</span>
            </button>
          </div>
        </div>

        {/* 3 Cards de destaque */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* 1. Preço para cobrar */}
          <div className="rounded-card bg-pos-soft/75 border border-pos/30 p-4 flex flex-col justify-between gap-2">
            <span className="label-caps text-pos">Preço para cobrar</span>
            <p className="text-[26px] leading-[32px] font-semibold text-ink num">
              {money(det.precoVitrine)}
            </p>
            <div className="space-y-1 text-aux text-ink2 num">
              <span>
                {det.precoVitrine !== det.precoSugerido
                  ? `Arredondado de ${money(det.precoSugerido)} para facilitar o troco`
                  : det.temDetalhamento
                    ? `Cobre custos, sua hora e ${det.lucroPctInput}% de reserva`
                    : 'Valor salvo para cobrança'}
              </span>
              {det.rendimento > 1 && (
                <p className="text-[11px] text-ink3">
                  Lote ({det.rendimento} un.):{' '}
                  <strong className="text-ink2 font-semibold">
                    {money(det.lote.faturamentoVitrine)}
                  </strong>
                </p>
              )}
            </div>
          </div>

          {/* 2. Preço mínimo (piso) */}
          <div className="rounded-card p-4 flex flex-col justify-between gap-2 border bg-sunken/55 border-line">
            <span className="label-caps text-ink2">Preço mínimo (piso)</span>
            <p className="text-[24px] leading-[30px] font-semibold text-ink num">
              {det.precoMinimo > 0 ? money(det.precoMinimo) : '—'}
            </p>
            <div className="space-y-1">
              <span className="text-aux text-amber-800 dark:text-warn font-medium block">
                {det.precoMinimo > 0
                  ? 'Abaixo disso você tem prejuízo'
                  : 'Sem custos detalhados'}
              </span>
              {det.temDetalhamento && (
                <p className="text-[11px] text-ink3 num">
                  Material {money(det.materialPorUnidade)} + Mão de obra{' '}
                  {money(det.maoDeObraPorUnidade)}
                  {det.taxasReaisVitrine > 0
                    ? ` + Taxas ${money(det.taxasReaisVitrine)}`
                    : ''}
                </p>
              )}
            </div>
          </div>

          {/* 3. Quanto fica com você */}
          <div className="rounded-card bg-accent-soft/55 border border-accent/25 p-4 flex flex-col justify-between gap-2">
            <span className="label-caps text-accent">Quanto fica com você</span>
            <p className="text-[24px] leading-[30px] font-semibold text-ink num">
              {det.temDetalhamento ? money(det.quantoFicaComVoce) : money(det.precoVitrine)}
            </p>
            <div className="space-y-0.5 text-aux text-ink2 num">
              {det.temDetalhamento ? (
                <>
                  <p className="text-[11px] text-ink2">
                    Sua mão de obra:{' '}
                    <strong className="text-ink font-semibold">
                      {money(det.maoDeObraPorUnidade)}
                    </strong>
                  </p>
                  <p className="text-[11px] text-ink2">
                    Reserva / lucro:{' '}
                    <strong className="text-ink font-semibold">
                      {money(det.lucroVitrine)}
                    </strong>{' '}
                    ({det.margemRealVitrine.toFixed(1).replace('.', ',')}%)
                  </p>
                  <p className="text-[11px] text-ink3">
                    Valor real da hora:{' '}
                    <strong className="text-ink font-semibold">
                      {money(det.ganhoPorHoraVitrine)}/h
                    </strong>
                  </p>
                </>
              ) : (
                <p className="text-[11px] text-ink3">
                  Edite na calculadora para detalhar mão de obra e margem.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Aviso limpo para itens legados sem memória de cálculo */}
        {!det.temDetalhamento && (
          <div className="rounded-ctl bg-sunken/60 border border-line p-3 flex items-start gap-2.5 text-aux text-ink2">
            <Info className="w-4 h-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Este preço foi salvo apenas com o resumo final. Clique em{' '}
              <button
                type="button"
                onClick={handleEditarClick}
                className="underline font-medium text-ink hover:text-accent"
              >
                Editar na calculadora
              </button>{' '}
              se quiser preencher material, tempo e taxas para gerar o detalhamento completo.
            </span>
          </div>
        )}

        {/* Barra de composição ("De onde vem o preço") */}
        {det.temDetalhamento && (
          <div className="space-y-2.5 pt-3 border-t border-line">
            <div className="flex items-center justify-between gap-2">
              <p className="text-body font-semibold text-ink">De onde vem o preço</p>
              <span className="text-aux text-ink3 num">
                Base: {money(det.precoSugerido)}
              </span>
            </div>

            <div
              role="img"
              aria-label={`Composição do preço: Material ${Math.round(det.composicao.materialPct)}%, Mão de obra ${Math.round(det.composicao.maoDeObraPct)}%, Taxas ${Math.round(det.composicao.taxasPct)}%, Lucro ${Math.round(det.composicao.lucroPct)}%`}
              className="h-4 w-full rounded-full bg-sunken overflow-hidden flex"
            >
              {det.composicao.materialPct > 0 && (
                <div
                  onMouseEnter={() => setCompDestaque('mat')}
                  onMouseLeave={() => setCompDestaque(null)}
                  style={{ width: `${det.composicao.materialPct}%` }}
                  className={`h-full bg-ink3/70 transition-all duration-200 ${
                    compDestaque && compDestaque !== 'mat' ? 'opacity-45' : 'opacity-100'
                  }`}
                  title={`Material: ${det.composicao.materialPct.toFixed(0)}%`}
                />
              )}
              {det.composicao.maoDeObraPct > 0 && (
                <div
                  onMouseEnter={() => setCompDestaque('mdo')}
                  onMouseLeave={() => setCompDestaque(null)}
                  style={{ width: `${det.composicao.maoDeObraPct}%` }}
                  className={`h-full bg-accent transition-all duration-200 ${
                    compDestaque && compDestaque !== 'mdo' ? 'opacity-45' : 'opacity-100'
                  }`}
                  title={`Mão de obra: ${det.composicao.maoDeObraPct.toFixed(0)}%`}
                />
              )}
              {det.composicao.taxasPct > 0 && (
                <div
                  onMouseEnter={() => setCompDestaque('tax')}
                  onMouseLeave={() => setCompDestaque(null)}
                  style={{ width: `${det.composicao.taxasPct}%` }}
                  className={`h-full bg-warn transition-all duration-200 ${
                    compDestaque && compDestaque !== 'tax' ? 'opacity-45' : 'opacity-100'
                  }`}
                  title={`Taxas: ${det.composicao.taxasPct.toFixed(0)}%`}
                />
              )}
              {det.composicao.lucroPct > 0 && (
                <div
                  onMouseEnter={() => setCompDestaque('luc')}
                  onMouseLeave={() => setCompDestaque(null)}
                  style={{ width: `${det.composicao.lucroPct}%` }}
                  className={`h-full bg-pos transition-all duration-200 ${
                    compDestaque && compDestaque !== 'luc' ? 'opacity-45' : 'opacity-100'
                  }`}
                  title={`Lucro: ${det.composicao.lucroPct.toFixed(0)}%`}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-aux text-ink2 pt-0.5 num">
              {segmentosComposicao.map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  aria-pressed={compDestaque === seg.id}
                  onClick={() =>
                    setCompDestaque((prev) => (prev === seg.id ? null : seg.id))
                  }
                  onMouseEnter={() => setCompDestaque(seg.id)}
                  onMouseLeave={() => setCompDestaque(null)}
                  className={`inline-flex items-center gap-1.5 rounded-ctl px-2 py-1 min-h-[32px] text-left whitespace-nowrap transition-colors ${
                    compDestaque === seg.id ? 'bg-sunken text-ink' : ''
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${seg.dot} shrink-0`} />
                  <span>
                    {seg.label}:{' '}
                    <strong className="text-ink font-semibold">{money(seg.val)}</strong> (
                    {Math.round(seg.pct)}%)
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Formas de pagamento */}
        {det.cenariosPagamento.length > 0 && (
          <div className="space-y-2 pt-3 border-t border-line">
            <p className="text-aux font-medium text-ink2">
              Quanto cobrar conforme a forma de pagamento (mantendo seu lucro):
            </p>
            <div
              className={`grid grid-cols-1 ${
                det.cenariosPagamento.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
              } gap-2.5 num`}
            >
              {det.cenariosPagamento.map((cen) => (
                <div
                  key={cen.id}
                  className={`rounded-ctl p-3 border flex items-center justify-between gap-2 ${
                    cen.id === 'atual'
                      ? 'bg-accent-soft/45 border-accent/35'
                      : 'bg-sunken/45 border-line/70'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-aux font-medium text-ink truncate">{cen.label}</p>
                    <p className="text-[11px] text-ink3">
                      Exato: {money(cen.precoSugerido)}
                    </p>
                  </div>
                  <span className="text-body font-semibold text-ink shrink-0">
                    {money(cen.precoVitrine)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Rodapé de Compartilhamento com seletor de modo */}
        <div className="pt-4 border-t border-line space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="space-y-0.5">
              <p className="text-aux font-semibold text-ink">
                Modo de exportação e compartilhamento
              </p>
              <p className="text-[11.5px] text-ink3 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-pos shrink-0" aria-hidden="true" />
                <span>
                  {modoCompartilhamento === 'cliente'
                    ? 'Mostra só serviço/produto, valores de pagamento e validade — sem custos ou lucro.'
                    : 'Inclui custos, preço mínimo (piso), valor da hora e margem de lucro.'}
                </span>
              </p>
            </div>

            <div
              role="group"
              aria-label="Modo de compartilhamento do preço"
              className="inline-flex p-1 rounded-ctl bg-sunken auth-neu-inset gap-1 self-start sm:self-auto shrink-0"
            >
              {[
                { id: 'cliente', label: 'Para o Cliente (Orçamento)' },
                { id: 'interno', label: 'Uso Interno (Ficha completa)' },
              ].map((op) => {
                const ativo = modoCompartilhamento === op.id;
                return (
                  <button
                    key={op.id}
                    type="button"
                    aria-pressed={ativo}
                    onClick={() => {
                      setModoCompartilhamento(op.id);
                      setCopiado(false);
                    }}
                    className={`px-2.5 py-1.5 rounded-ctl text-aux font-medium transition-colors whitespace-nowrap ${
                      ativo
                        ? 'bg-surface text-ink font-semibold shadow-sm'
                        : 'text-ink2 hover:text-ink'
                    }`}
                  >
                    {op.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full pt-1">
            <button
              type="button"
              onClick={handleSalvarPdf}
              className="btn btn-primary auth-neu-btn btn-sm w-full justify-center min-h-[40px]"
            >
              <FileDown className="w-4 h-4" aria-hidden="true" />
              <span>Salvar em PDF</span>
            </button>

            <button
              type="button"
              onClick={handleEnviarWhatsApp}
              className="btn btn-secondary auth-neu-btn btn-sm w-full justify-center min-h-[40px] border-pos/35 text-pos hover:bg-pos-soft/60"
            >
              <MessageCircle className="w-4 h-4 text-pos" aria-hidden="true" />
              <span>Enviar por WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={handleCopiarTexto}
              className="btn btn-secondary auth-neu-btn btn-sm w-full justify-center min-h-[40px]"
            >
              {copiado ? (
                <Check className="w-4 h-4 text-pos" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{copiado ? 'Texto copiado!' : 'Copiar texto'}</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
