import { useEffect, useMemo, useState } from 'react';
import { Upload, ShieldCheck, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import { Modal, Field, StatusChip } from './ui';
import { useUI } from './UIContext';
import { useStore } from '@/data/store';
import { useToast } from './Toast';
import { CATEGORIAS_DESPESA, ORIGENS } from '@/data/fiscalConfig';
import { repository } from '@/data/repository';
import { preferenciasService } from '@/services/api';
import {
  readFileText, parseOFX, parseCSVRaw, guessCSVMapping, applyCSVMapping, csvSignature,
} from '@/lib/parsers';
import { sampleOFX, sampleCSV } from '@/data/samples';
import { money } from '@/lib/format';
import { fmtDate } from '@/lib/dates';

/**
 * Importação de extrato bancário por arquivo (OFX ou CSV) — lido 100% no navegador (Ajuste 1 da v2.0 e seção 4.1).
 * 3 passos: (1) escolher arquivo, (2) conferir e categorizar, (3) resumo.
 */
export function ImportStatementModal() {
  const { importarExtratoAberto, setImportarExtratoAberto } = useUI();
  const { data, importarExtrato } = useStore();
  const { toast } = useToast();

  const [passo, setPasso] = useState(1);
  const [conta, setConta] = useState('cnpj');
  const [banco, setBanco] = useState('Extrato importado');
  const [csvRaw, setCsvRaw] = useState(null);
  const [csvMap, setCsvMap] = useState({ data: 0, descricao: 1, valor: 2 });
  const [linhas, setLinhas] = useState([]);
  const [resumo, setResumo] = useState(null);
  const [erro, setErro] = useState('');

  const idsJaImportados = useMemo(() => {
    const s = new Set();
    for (const r of data?.receitas || []) if (r.extratoId) s.add(r.extratoId);
    for (const d of data?.despesas || []) if (d.extratoId) s.add(d.extratoId);
    for (const imp of data?.importacoes || []) for (const id of imp.ids || []) s.add(id);
    return s;
  }, [data]);

  useEffect(() => {
    if (importarExtratoAberto) {
      setPasso(1);
      setConta('cnpj');
      setBanco('Extrato importado');
      setCsvRaw(null);
      setLinhas([]);
      setResumo(null);
      setErro('');
    }
  }, [importarExtratoAberto]);

  const prepararLinhas = (transacoes) => {
    setLinhas(
      transacoes.map((t) => {
        const duplicada = idsJaImportados.has(t.id);
        return {
          ...t,
          duplicada,
          selecionada: !duplicada,
          categoria: t.valor < 0 ? sugerirCategoria(t.descricao) : null,
        };
      }),
    );
  };

  const processarTexto = (text, nomeArquivo) => {
    setErro('');
    try {
      const isOFX = /<OFX|<STMTTRN>/i.test(text) || nomeArquivo.toLowerCase().endsWith('.ofx');
      if (isOFX) {
        const res = parseOFX(text);
        setBanco(res.banco);
        setCsvRaw(null);
        prepararLinhas(res.transacoes);
        setPasso(2);
      } else {
        const raw = parseCSVRaw(text);
        const sig = csvSignature(raw.header);
        const salvo = repository.getCsvMapas()[sig];
        const mapa = salvo || guessCSVMapping(raw.header);
        setCsvRaw(raw);
        setCsvMap(mapa);
        setBanco(nomeArquivo.replace(/\.[^.]+$/, '') || 'Extrato CSV');
        const transacoes = applyCSVMapping(raw, mapa);
        if (!transacoes.length) {
          setErro('Ajuste o mapeamento das colunas abaixo para ler as datas e os valores.');
        }
        prepararLinhas(transacoes);
        setPasso(2);
      }
    } catch (e) {
      setErro(e.message || 'Não foi possível ler este arquivo.');
    }
  };

  const handleFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const text = await readFileText(f);
    processarTexto(text, f.name);
  };

  const atualizarMapaCSV = (campo, colIdx) => {
    const novo = { ...csvMap, [campo]: Number(colIdx) };
    setCsvMap(novo);
    if (csvRaw) {
      const mapasAtualizados = repository.setCsvMapa(csvSignature(csvRaw.header), novo);
      preferenciasService.salvar({ mapasCsv: mapasAtualizados }).catch(() => {});
      prepararLinhas(applyCSVMapping(csvRaw, novo));
    }
  };

  const confirmarImportacao = async () => {
    const escolhidas = linhas.filter((l) => l.selecionada);
    if (!escolhidas.length) {
      setErro('Selecione pelo menos uma linha para importar.');
      return;
    }
    try {
      await importarExtrato({ itens: escolhidas, conta, banco });
      const entradas = escolhidas.filter((x) => x.valor > 0);
      const saidas = escolhidas.filter((x) => x.valor < 0);
      setResumo({
        total: escolhidas.length,
        entradasQtd: entradas.length,
        entradasValor: entradas.reduce((a, b) => a + b.valor, 0),
        saidasQtd: saidas.length,
        saidasValor: Math.abs(saidas.reduce((a, b) => a + b.valor, 0)),
      });
      setPasso(3);
      toast(`${escolhidas.length} movimentações importadas.`);
    } catch (err) {
      const msg = err?.message || 'Não foi possível importar o extrato.';
      setErro(msg);
      toast(msg, 'warn');
    }
  };

  return (
    <Modal
      open={importarExtratoAberto}
      onClose={() => setImportarExtratoAberto(false)}
      title="Importar extrato bancário"
      subtitle={`Passo ${passo} de 3 · Leitura local de arquivo OFX ou CSV`}
      maxWidth="max-w-3xl"
    >
      {passo === 1 && (
        <div className="space-y-4">
          <div className="rounded-card bg-accent-soft/80 border border-accent/20 p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-accent shrink-0 mt-0.5" />
            <p className="text-body text-ink2">
              <strong className="text-ink font-medium">
                O arquivo é lido só no seu navegador e não é enviado a lugar nenhum.
              </strong>{' '}
              Você confere linha por linha antes de registrar.
            </p>
          </div>

          <Field label="Este extrato é de qual conta?" htmlFor="imp-conta">
            <select id="imp-conta" value={conta} onChange={(e) => setConta(e.target.value)} className="input">
              {ORIGENS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>

          <label
            htmlFor="imp-file"
            className="card card-hover p-8 border-dashed flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
          >
            <div className="icon-tile w-10 h-10">
              <Upload className="w-5 h-5" />
            </div>
            <p className="text-body font-semibold text-ink">Escolher arquivo OFX ou CSV do computador</p>
            <p className="text-aux text-ink3">Aceita arquivos com acentuação em UTF-8 ou ISO-8859-1</p>
            <input id="imp-file" type="file" accept=".ofx,.csv,.txt" onChange={handleFile} className="sr-only" />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line">
            <span className="text-aux text-ink3">Quer apenas testar agora?</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => processarTexto(sampleOFX(), 'extrato-exemplo.ofx')}
                className="btn btn-secondary btn-sm"
              >
                <FileSpreadsheet className="w-4 h-4" /> Testar com OFX de exemplo
              </button>
              <button
                type="button"
                onClick={() => processarTexto(sampleCSV(), 'extrato-exemplo.csv')}
                className="btn btn-secondary btn-sm"
              >
                <FileSpreadsheet className="w-4 h-4" /> Testar com CSV de exemplo
              </button>
            </div>
          </div>

          {erro && <p role="alert" className="text-aux text-risk">{erro}</p>}
        </div>
      )}

      {passo === 2 && (
        <div className="space-y-4">
          {csvRaw && (
            <div className="rounded-card bg-sunken/70 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['data', 'descricao', 'valor']).map((campo) => (
                <Field
                  key={campo}
                  label={campo === 'data' ? 'Coluna da data' : campo === 'descricao' ? 'Coluna da descrição' : 'Coluna do valor'}
                  htmlFor={`map-${campo}`}
                >
                  <select
                    id={`map-${campo}`}
                    value={csvMap[campo]}
                    onChange={(e) => atualizarMapaCSV(campo, e.target.value)}
                    className="input"
                  >
                    {csvRaw.header.map((h, i) => (
                      <option key={i} value={i}>
                        {h || `Coluna ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </Field>
              ))}
            </div>
          )}

          <div className="max-h-80 overflow-y-auto border border-line rounded-card divide-y divide-line scroll-thin">
            {linhas.map((l, idx) => {
              const isEntrada = l.valor > 0;
              return (
                <div key={l.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={l.selecionada}
                      onChange={(e) =>
                        setLinhas((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, selecionada: e.target.checked } : x)),
                        )
                      }
                      className="mt-1 w-4 h-4 accent-accent"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-body font-medium text-ink truncate">{l.descricao}</span>
                        {l.duplicada && <StatusChip tone="neutral">já importada</StatusChip>}
                      </div>
                      <p className="text-aux text-ink3 num">
                        {fmtDate(l.data)} · {isEntrada ? 'Sugerido como receita' : 'Sugerido como despesa'}
                      </p>
                    </div>
                  </label>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    {!isEntrada && (
                      <select
                        aria-label={`Categoria para ${l.descricao}`}
                        value={l.categoria || 'Outros'}
                        onChange={(e) =>
                          setLinhas((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, categoria: e.target.value } : x)),
                          )
                        }
                        className="input py-1 min-h-[34px] text-aux w-44"
                      >
                        {CATEGORIAS_DESPESA.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    )}
                    <span className={`text-body font-semibold num ${isEntrada ? 'text-pos' : 'text-ink'}`}>
                      {isEntrada ? '+' : '-'} {money(Math.abs(l.valor))}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {erro && <p role="alert" className="text-aux text-risk">{erro}</p>}

          <div className="flex items-center justify-between gap-2 pt-2">
            <button type="button" onClick={() => setPasso(1)} className="btn btn-secondary">
              Escolher outro arquivo
            </button>
            <button type="button" onClick={confirmarImportacao} className="btn btn-primary">
              Importar selecionadas ({linhas.filter((l) => l.selecionada).length})
            </button>
          </div>
        </div>
      )}

      {passo === 3 && resumo && (
        <div className="space-y-4">
          <div className="rounded-card bg-pos-soft p-4 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-pos shrink-0 mt-0.5" />
            <div className="text-body text-ink">
              <p className="font-semibold">{resumo.total} movimentações registradas com sucesso</p>
              <p className="text-ink2 mt-1 num">
                {resumo.entradasQtd} entradas ({money(resumo.entradasValor)}) · {resumo.saidasQtd} saídas ({money(resumo.saidasValor)})
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={() => setImportarExtratoAberto(false)} className="btn btn-primary">
              Concluir
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function sugerirCategoria(desc = '') {
  const s = desc.toLowerCase();
  if (/uber|99|combust|estacion|transp|metro/.test(s)) return 'Transporte';
  if (/internet|vivo|claro|tim|telefon/.test(s)) return 'Internet e telefone';
  if (/software|adobe|figma|google|assinat/.test(s)) return 'Software e assinaturas';
  if (/papel|grafic|impress|material/.test(s)) return 'Material de trabalho';
  if (/das|imposto|tarifa|taxa/.test(s)) return 'Impostos e taxas';
  return 'Outros';
}

