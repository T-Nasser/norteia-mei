import { useEffect, useState } from 'react';
import { Paperclip, Info, X } from 'lucide-react';
import { Drawer, Field } from './ui';
import { useUI } from './UIContext';
import { useStore } from '@/data/store';
import { useToast } from './Toast';
import { CATEGORIAS_DESPESA, FORMAS_PAGAMENTO_RECEITA, ORIGENS, fiscalConfig as cfg } from '@/data/publicConfig';
import { repository } from '@/data/repository';
import { maskMoneyInput, moneyInputFromNumber, parseBRNumber, uid } from '@/lib/format';
import { todayISO } from '@/lib/dates';
import { validateAllowedDocumentFile } from '@/lib/security';

/**
 * Painel lateral de lançamento rápido (receita ou despesa) — seção 8.6.
 * O campo de origem do dinheiro nunca é obrigatório e nunca bloqueia; alimenta as orientações do Saúde do MEI.
 * Anexo opcional de comprovante (somente envio de arquivo existente; sem câmera nesta versão).
 */
export function QuickRegisterDrawer() {
  const { registrarModal, fecharRegistrar } = useUI();
  const { data, salvarReceita, salvarDespesa, salvarCliente } = useStore();
  const { toast } = useToast();

  const open = !!registrarModal;
  const editItem = registrarModal?.item || null;

  const [tipo, setTipo] = useState('receita');
  const [valorStr, setValorStr] = useState('');
  const [dataLanc, setDataLanc] = useState(todayISO());
  const [descricao, setDescricao] = useState('');
  const [clienteId, setClienteId] = useState('');
  const [novoClienteNome, setNovoClienteNome] = useState('');
  const [categoria, setCategoria] = useState(CATEGORIAS_DESPESA[0]);
  const [situacao, setSituacao] = useState('recebida');
  const [formaPagamento, setFormaPagamento] = useState('PIX');
  const [origem, setOrigem] = useState('cnpj');
  const [arquivo, setArquivo] = useState(null);
  const [dicaDispensada, setDicaDispensada] = useState(false);
  const [erros, setErros] = useState({});

  useEffect(() => {
    if (!open) return;
    const t = registrarModal?.tipo || 'receita';
    setTipo(t);
    if (editItem) {
      setValorStr(moneyInputFromNumber(editItem.valor));
      setDataLanc(editItem.data || todayISO());
      setDescricao(editItem.descricao || '');
      setClienteId(editItem.clienteId || '');
      setCategoria(editItem.categoria || CATEGORIAS_DESPESA[0]);
      setSituacao(editItem.situacao || (t === 'receita' ? 'recebida' : 'paga'));
      setFormaPagamento(editItem.formaPagamento || 'PIX');
      setOrigem(editItem.origem || 'nao_sei');
    } else {
      setValorStr('');
      setDataLanc(todayISO());
      setDescricao('');
      setClienteId('');
      setNovoClienteNome('');
      setCategoria(CATEGORIAS_DESPESA[0]);
      setSituacao(t === 'receita' ? 'recebida' : 'paga');
      setFormaPagamento('PIX');
      setOrigem('cnpj');
    }
    setArquivo(null);
    setDicaDispensada(false);
    setErros({});
  }, [open, registrarModal, editItem]);

  const trocarTipo = (novo) => {
    setTipo(novo);
    setSituacao(novo === 'receita' ? 'recebida' : 'paga');
    setErros({});
  };

  const handleFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const valid = await validateAllowedDocumentFile(f, {
      allowedExtensions: ['.pdf'],
      maxMB: cfg.tamanhoMaxComprovanteMB,
    });
    if (!valid.ok) {
      e.target.value = '';
      setArquivo(null);
      setErros((prev) => ({ ...prev, arquivo: valid.error }));
      return;
    }
    setErros((prev) => ({ ...prev, arquivo: null }));
    setArquivo(f);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const valor = parseBRNumber(valorStr);
    const nextErr = {};
    if (!Number.isFinite(valor) || valor <= 0) nextErr.valor = 'Informe um valor maior que zero.';
    if (!descricao.trim()) nextErr.descricao = 'Escreva uma descrição curta para lembrar depois.';
    if (!dataLanc) nextErr.data = 'Informe a data.';
    if (Object.keys(nextErr).length) {
      setErros(nextErr);
      return;
    }

    let comprovanteId = editItem?.comprovanteId || null;
    if (arquivo) {
      comprovanteId = uid('arq');
      await repository.salvarArquivo(comprovanteId, arquivo);
    }

    try {
      if (tipo === 'receita') {
        let cId = clienteId || null;
        if (clienteId === '__novo__' && novoClienteNome.trim()) {
          const novo = await salvarCliente({ nome: novoClienteNome.trim(), tipo: 'pessoa' });
          cId = novo.id;
        }
        await salvarReceita({
          ...(editItem || {}),
          valor,
          data: dataLanc,
          descricao: descricao.trim(),
          clienteId: cId,
          situacao,
          formaPagamento,
          origem,
          comprovanteId,
        });
        toast(editItem ? 'Venda atualizada.' : 'Venda registrada.');
      } else {
        await salvarDespesa({
          ...(editItem || {}),
          valor,
          data: dataLanc,
          descricao: descricao.trim(),
          categoria,
          situacao,
          origem,
          comprovanteId,
        });
        toast(editItem ? 'Despesa atualizada.' : 'Despesa registrada.');
      }
      fecharRegistrar();
    } catch (err) {
      toast(err?.message || 'Não foi possível salvar o lançamento.', 'warn');
    }
  };

  return (
    <Drawer
      open={open}
      onClose={fecharRegistrar}
      title={editItem ? 'Editar lançamento' : tipo === 'receita' ? 'Registrar venda (Receita)' : 'Registrar despesa'}
      subtitle="O que entrou ou o que saiu, em poucos toques."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!editItem && (
          <div className="grid grid-cols-2 gap-2 p-1 rounded-ctl bg-sunken" role="tablist" aria-label="Tipo de lançamento">
            <button
              type="button"
              role="tab"
              aria-selected={tipo === 'receita'}
              onClick={() => trocarTipo('receita')}
              className={`py-2 px-3 rounded-ctl text-body font-medium transition-colors ${
                tipo === 'receita' ? 'bg-surface text-ink shadow-sm' : 'text-ink2 hover:text-ink'
              }`}
            >
              Venda / Receita (entrou)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tipo === 'despesa'}
              onClick={() => trocarTipo('despesa')}
              className={`py-2 px-3 rounded-ctl text-body font-medium transition-colors ${
                tipo === 'despesa' ? 'bg-surface text-ink shadow-sm' : 'text-ink2 hover:text-ink'
              }`}
            >
              Despesa (saiu)
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <Field label="Valor (R$)" htmlFor="reg-valor" error={erros.valor}>
            <input
              id="reg-valor"
              inputMode="numeric"
              value={valorStr}
              onChange={(e) => {
                setValorStr(maskMoneyInput(e.target.value));
                setErros((p) => ({ ...p, valor: null }));
              }}
              placeholder="0,00"
              className="input num font-semibold"
              aria-invalid={!!erros.valor}
            />
          </Field>

          <Field label="Data" htmlFor="reg-data" error={erros.data}>
            <input
              id="reg-data"
              type="date"
              value={dataLanc}
              onChange={(e) => setDataLanc(e.target.value)}
              className="input num"
              aria-invalid={!!erros.data}
            />
          </Field>
        </div>

        <Field label="Descrição" htmlFor="reg-desc" error={erros.descricao}>
          <input
            id="reg-desc"
            value={descricao}
            onChange={(e) => {
              setDescricao(e.target.value);
              setErros((p) => ({ ...p, descricao: null }));
            }}
            placeholder={tipo === 'receita' ? 'Ex.: Criação de cardápio digital' : 'Ex.: Conta de internet'}
            className="input"
            aria-invalid={!!erros.descricao}
          />
        </Field>

        {tipo === 'receita' ? (
          <>
            <Field label="Forma de pagamento da venda" htmlFor="reg-forma-pgto">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="radiogroup" aria-label="Forma de pagamento">
                {FORMAS_PAGAMENTO_RECEITA.map((fp) => {
                  const ativo = formaPagamento === fp.id;
                  return (
                    <button
                      key={fp.id}
                      type="button"
                      role="radio"
                      aria-checked={ativo}
                      onClick={() => setFormaPagamento(fp.id)}
                      className={`py-2.5 px-3 rounded-ctl text-body font-medium border transition-all flex items-center justify-center gap-1.5 ${
                        ativo
                          ? 'border-pos bg-pos-soft/70 text-ink font-semibold shadow-sm'
                          : 'border-line bg-sunken/50 text-ink2 hover:text-ink hover:bg-sunken'
                      }`}
                    >
                      <span>{fp.label}</span>
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field label="Cliente" htmlFor="reg-cliente" optional>
              <select
                id="reg-cliente"
                value={clienteId}
                onChange={(e) => setClienteId(e.target.value)}
                className="input"
              >
                <option value="">Sem cliente específico</option>
                {(data?.clientes || []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
                <option value="__novo__">+ Cadastrar novo cliente agora</option>
              </select>
            </Field>
            {clienteId === '__novo__' && (
              <Field label="Nome do novo cliente" htmlFor="reg-novo-cli">
                <input
                  id="reg-novo-cli"
                  value={novoClienteNome}
                  onChange={(e) => setNovoClienteNome(e.target.value)}
                  placeholder="Nome ou razão social"
                  className="input"
                />
              </Field>
            )}
          </>
        ) : (
          <Field label="Categoria" htmlFor="reg-cat">
            <select id="reg-cat" value={categoria} onChange={(e) => setCategoria(e.target.value)} className="input">
              {CATEGORIAS_DESPESA.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </Field>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <Field label="Situação" htmlFor="reg-sit">
            <select id="reg-sit" value={situacao} onChange={(e) => setSituacao(e.target.value)} className="input">
              {tipo === 'receita' ? (
                <>
                  <option value="recebida">Já recebi</option>
                  <option value="a_receber">A receber</option>
                </>
              ) : (
                <>
                  <option value="paga">Já paguei</option>
                  <option value="a_pagar">A pagar</option>
                </>
              )}
            </select>
          </Field>

          <Field label="Pelo CNPJ ou pela conta pessoal?" htmlFor="reg-origem" optional>
            <select id="reg-origem" value={origem} onChange={(e) => setOrigem(e.target.value)} className="input">
              {ORIGENS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {origem === 'pessoal' && !dicaDispensada && (
          <div className="rounded-ctl bg-accent-soft/80 border border-accent/20 p-3 flex items-start justify-between gap-2 text-aux text-ink2">
            <div className="flex items-start gap-2">
              <Info className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <span>
                {tipo === 'receita'
                  ? 'Dica: receber pela conta do CNPJ deixa o controle do seu limite mais claro.'
                  : 'Dica: pagar pelo CNPJ ajuda a separar o que é da empresa e a comprovar suas despesas.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setDicaDispensada(true)}
              aria-label="Dispensar dica"
              className="text-ink3 hover:text-ink p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <Field
          label="Comprovante"
          htmlFor="reg-arq"
          optional
          help="Envio de documento PDF já existente (imagens não são permitidas)."
          error={erros.arquivo}
        >
          <label
            htmlFor="reg-arq"
            className="btn btn-secondary w-full justify-start cursor-pointer text-ink2 font-normal"
          >
            <Paperclip className="w-4 h-4 text-ink3" />
            <span className="truncate">
              {arquivo ? arquivo.name : editItem?.comprovanteId ? 'Substituir comprovante anexado' : 'Escolher comprovante em PDF'}
            </span>
            <input id="reg-arq" type="file" accept=".pdf,application/pdf" onChange={handleFile} className="sr-only" />
          </label>
        </Field>

        <div className="flex items-center justify-end gap-2 pt-4 border-t border-line">
          <button type="button" onClick={fecharRegistrar} className="btn btn-secondary">
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary">
            {editItem ? 'Salvar alterações' : tipo === 'receita' ? 'Salvar venda' : 'Registrar despesa'}
          </button>
        </div>
      </form>
    </Drawer>
  );
}

