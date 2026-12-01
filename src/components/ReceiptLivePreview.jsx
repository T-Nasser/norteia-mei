import { Scissors } from 'lucide-react';
import { maskDoc, maskCNPJ } from '@/lib/cnpj';
import { money } from '@/lib/format';
import { dataPorExtenso } from '@/lib/extenso';
import { fmtDate } from '@/lib/dates';

export function ReceiptLivePreview({
  numero = '0001',
  data = '',
  clienteNome = '',
  clienteDoc = '',
  descricao = '',
  valor = 0,
  valorExtenso = '',
  formaPagamento = '',
  tipoPagamento = 'total',
  saldoRestante = 0,
  assinaturaTipo = 'nome',
  assinaturaCanvas = '',
  pronomeRecebimento = 'recebi',
  cancelado = false,
  canceladoEm = '',
  motivoCancelamento = '',
  company = null,
}) {
  const nomeFantasia = company?.nomeFantasia || company?.nome || 'Minha Empresa';
  const razaoSocial = company?.razaoSocial || company?.nome || '';
  const cnpj = company?.cnpj ? maskCNPJ(company.cnpj) : '';
  const cidade = company?.cidade || 'São Paulo';
  const uf = company?.uf || 'SP';

  return (
    <div className="relative w-full rounded-card bg-white text-slate-800 p-6 sm:p-7 shadow-md border border-slate-200 select-none overflow-hidden font-sans">
      {/* Marca d'água / carimbo de cancelamento */}
      {cancelado && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10 rotate-[-18deg]">
          <div className="border-4 border-red-500/40 text-red-500/60 font-black text-3xl sm:text-4xl tracking-widest uppercase px-6 py-2 rounded-lg text-center backdrop-blur-[1px]">
            CANCELADO
            {canceladoEm && (
              <span className="block text-xs font-semibold tracking-normal mt-1 text-red-500/70">
                em {fmtDate(canceladoEm)}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
            {nomeFantasia}
          </h2>
          {razaoSocial && razaoSocial !== nomeFantasia && (
            <p className="text-xs text-slate-500 truncate">{razaoSocial}</p>
          )}
          <p className="text-xs text-slate-500">
            {cnpj && `CNPJ: ${cnpj} • `}
            {cidade} - {uf}
          </p>
        </div>

        <div className="sm:text-right shrink-0">
          <div className="inline-block bg-slate-100 border border-slate-300 rounded px-3 py-1">
            <span className="text-xs uppercase font-semibold text-slate-500 block">Recibo nº</span>
            <span className="text-base font-extrabold text-slate-900 num tracking-wide">
              {String(numero).padStart(4, '0')}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">Data: {fmtDate(data || new Date().toISOString().slice(0, 10))}</p>
        </div>
      </div>

      {/* Corpo principal */}
      <div className="py-5 space-y-4 text-xs sm:text-sm leading-relaxed text-slate-700">
        <div className="space-y-1">
          <p>
            <span className="font-bold text-slate-900 tracking-wide">
              {pronomeRecebimento === 'recebemos' ? 'RECEBEMOS DE:' : 'RECEBI DE:'}
            </span>{' '}
            {clienteNome ? (
              <>
                <strong className="text-slate-900 font-semibold">{clienteNome}</strong>
                {clienteDoc && (
                  <span className="text-slate-600">, inscrito(a) sob o CPF/CNPJ nº {maskDoc(clienteDoc)}</span>
                )}
                .
              </>
            ) : (
              <span className="text-slate-400 italic">
                (informe o nome de quem pagou)
              </span>
            )}
          </p>
        </div>

        <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase text-slate-500">A quantia de:</span>
            <span className="text-base sm:text-lg font-extrabold text-slate-900 num">{money(valor || 0)}</span>
          </div>
          <p className="text-xs italic text-slate-600 mt-1 capitalize-first">
            ({valorExtenso || 'zero reais'})
          </p>
        </div>

        <p>
          <span className="font-semibold text-slate-900">REFERENTE A:</span>{' '}
          <span className="text-slate-800">{descricao || 'Serviços / produtos prestados conforme acordado.'}</span>
        </p>

        {/* Informações adicionais */}
        {(formaPagamento || tipoPagamento === 'parcial') && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50/70 p-2.5 rounded border border-slate-100">
            {formaPagamento && (
              <p>
                <span className="text-slate-500 font-medium">Forma de pagamento:</span>{' '}
                <span className="text-slate-800 font-semibold">{formaPagamento}</span>
              </p>
            )}
            {tipoPagamento === 'parcial' && (
              <p>
                <span className="text-slate-500 font-medium">Tipo:</span> Pagamento parcial{' '}
                {saldoRestante > 0 && (
                  <span className="font-semibold text-slate-900">(Saldo restante: {money(saldoRestante)})</span>
                )}
              </p>
            )}
          </div>
        )}

        {/* Declaração de quitação */}
        <p className="text-xs text-slate-500 pt-1">
          {pronomeRecebimento === 'recebemos'
            ? 'Para maior clareza firmamos o presente recibo para que produza os seus devidos efeitos legais.'
            : 'Para maior clareza firmo o presente recibo para que produza os seus devidos efeitos legais.'}
        </p>
      </div>

      {/* Rodapé e assinatura */}
      <div className="pt-4 border-t border-slate-200 space-y-5">
        <p className="text-xs text-slate-600 sm:text-right">
          {dataPorExtenso(data, cidade, uf)}
        </p>

        <div className="flex flex-col items-center justify-center pt-2">
          {assinaturaTipo === 'desenhada' && assinaturaCanvas ? (
            assinaturaCanvas.trim().toUpperCase().startsWith('M') ? (
              <div className="h-12 sm:h-14 w-44 sm:w-52 mb-1 flex items-center justify-center">
                <svg
                  viewBox="0 0 320 96"
                  className="w-full h-full overflow-visible"
                  aria-label="Assinatura desenhada"
                >
                  <path
                    d={assinaturaCanvas}
                    fill="none"
                    stroke="#0f172a"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            ) : (
              <div className="h-12 sm:h-14 mb-1">
                <img
                  src={assinaturaCanvas}
                  alt="Assinatura"
                  className="h-full object-contain filter contrast-125"
                />
              </div>
            )
          ) : (
            <div className="h-6" />
          )}
          <div className="w-56 sm:w-72 border-b border-slate-400 mb-1" />
          <p className="text-xs font-bold text-slate-900">{nomeFantasia}</p>
          {cnpj && <p className="text-[11px] text-slate-500">CNPJ: {cnpj}</p>}
        </div>
      </div>

      {/* Linha de corte com tesoura */}
      <div className="mt-8 pt-4 border-t border-dashed border-slate-300 relative text-center">
        <div className="absolute left-1/2 -top-2.5 -translate-x-1/2 bg-white px-3 flex items-center gap-1.5 text-[11px] text-slate-400">
          <Scissors className="w-3.5 h-3.5 rotate-[-90deg]" />
          <span>corte aqui</span>
        </div>
      </div>
    </div>
  );
}

