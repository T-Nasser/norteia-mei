import { useEffect, useRef, useState } from 'react';
import { Modal, Field } from './ui';
import { useUI } from './UIContext';
import { useStore } from '@/data/store';
import { useToast } from './Toast';
import { STATUS_SERVICO } from '@/data/fiscalConfig';
import { maskMoneyInput, moneyInputFromNumber, parseBRNumber } from '@/lib/format';
import { todayISO, addDays } from '@/lib/dates';

/** Modal para adicionar ou editar pedido, orçamento ou serviço em andamento. */
export function ServiceModal() {
  const { servicoModal, setServicoModal } = useUI();
  const { data, salvarServico, salvarCliente, remove } = useStore();
  const { toast } = useToast();

  const open = !!servicoModal;
  const editItem = servicoModal && servicoModal !== 'novo' && servicoModal.id ? servicoModal : null;
  const prefillItem = servicoModal && servicoModal !== 'novo' && !servicoModal.id ? servicoModal : null;

  const [titulo, setTitulo] = useState('');
  const [clienteId, setClienteId] = useState('');
  const [novoCliente, setNovoCliente] = useState('');
  const [valorStr, setValorStr] = useState('');
  const [prazo, setPrazo] = useState(addDays(todayISO(), 5));
  const [situacao, setSituacao] = useState('orcamento');
  const [erros, setErros] = useState({});
  const [confirmarRemover, setConfirmarRemover] = useState(false);

  const clientesRef = useRef(data?.clientes);
  clientesRef.current = data?.clientes;

  useEffect(() => {
    if (!open) return;
    const clientes = clientesRef.current || [];
    if (editItem) {
      setTitulo(editItem.titulo || '');
      setClienteId(editItem.clienteId || '');
      setNovoCliente('');
      setValorStr(moneyInputFromNumber(editItem.valor));
      setPrazo(editItem.prazo || todayISO());
      setSituacao(editItem.situacao || 'andamento');
    } else if (prefillItem) {
      setTitulo(prefillItem.titulo || '');
      setClienteId(prefillItem.clienteId || clientes[0]?.id || '');
      setNovoCliente('');
      setValorStr(prefillItem.valor ? moneyInputFromNumber(prefillItem.valor) : '');
      setPrazo(prefillItem.prazo || addDays(todayISO(), 5));
      setSituacao(prefillItem.situacao || 'orcamento');
    } else {
      setTitulo('');
      setClienteId(clientes[0]?.id || '');
      setNovoCliente('');
      setValorStr('');
      setPrazo(addDays(todayISO(), 5));
      setSituacao('orcamento');
    }
    setErros({});
    setConfirmarRemover(false);
  }, [open, editItem, prefillItem]);

  const limparErro = (campo) => {
    setErros((prev) => {
      if (!prev[campo]) return prev;
      const next = { ...prev };
      delete next[campo];
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const valor = parseBRNumber(valorStr);
    const novosErros = {};

    if (!titulo.trim()) {
      novosErros.titulo = 'Informe o nome do serviço ou orçamento.';
    }
    if (clienteId === '__novo__' && !novoCliente.trim()) {
      novosErros.novoCliente = 'Informe o nome do novo cliente ou escolha outro na lista.';
    }
    if (!Number.isFinite(valor) || valor <= 0) {
      novosErros.valor = 'Informe um valor maior que zero.';
    }

    if (Object.keys(novosErros).length > 0) {
      setErros(novosErros);
      return;
    }

    try {
      let cId = clienteId || null;
      if (clienteId === '__novo__') {
        const c = await salvarCliente({ nome: novoCliente.trim(), tipo: 'pessoa' });
        cId = c.id;
      }

      await salvarServico({
        ...(editItem || {}),
        titulo: titulo.trim(),
        clienteId: cId,
        valor,
        prazo,
        situacao,
        dataConclusao: situacao === 'concluido' ? todayISO() : editItem?.dataConclusao || null,
      });
      toast(editItem ? 'Serviço atualizado.' : 'Serviço ou orçamento adicionado.');
      setServicoModal(null);
    } catch (err) {
      toast(err?.message || 'Não foi possível salvar o serviço.', 'warn');
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => setServicoModal(null)}
      title={editItem ? 'Editar serviço ou orçamento' : 'Adicionar pedido ou orçamento'}
      subtitle="Acompanhe entregas, orçamentos enviados e notas pendentes."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Serviço ou entrega" htmlFor="srv-titulo" error={erros.titulo}>
          <input
            id="srv-titulo"
            value={titulo}
            onChange={(e) => {
              setTitulo(e.target.value);
              limparErro('titulo');
            }}
            aria-invalid={Boolean(erros.titulo)}
            aria-describedby={erros.titulo ? 'srv-titulo-feedback' : undefined}
            placeholder="Ex.: Identidade visual completa"
            className="input"
          />
        </Field>

        <Field label="Cliente" htmlFor="srv-cli">
          <select
            id="srv-cli"
            value={clienteId}
            onChange={(e) => {
              setClienteId(e.target.value);
              limparErro('novoCliente');
            }}
            className="input"
          >
            <option value="">Sem cliente específico</option>
            {(data?.clientes || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
            <option value="__novo__">+ Cadastrar novo cliente</option>
          </select>
        </Field>

        {clienteId === '__novo__' && (
          <Field label="Nome do novo cliente" htmlFor="srv-novo-cli" error={erros.novoCliente}>
            <input
              id="srv-novo-cli"
              value={novoCliente}
              onChange={(e) => {
                setNovoCliente(e.target.value);
                limparErro('novoCliente');
              }}
              aria-invalid={Boolean(erros.novoCliente)}
              aria-describedby={erros.novoCliente ? 'srv-novo-cli-feedback' : undefined}
              placeholder="Nome ou empresa"
              className="input"
            />
          </Field>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Valor (R$)" htmlFor="srv-val" error={erros.valor}>
            <input
              id="srv-val"
              inputMode="numeric"
              value={valorStr}
              onChange={(e) => {
                setValorStr(maskMoneyInput(e.target.value));
                limparErro('valor');
              }}
              aria-invalid={Boolean(erros.valor)}
              aria-describedby={erros.valor ? 'srv-val-feedback' : undefined}
              placeholder="0,00"
              className="input num font-semibold"
            />
          </Field>
          <Field label="Prazo ou entrega" htmlFor="srv-prazo" optional>
            <input
              id="srv-prazo"
              type="date"
              value={prazo}
              onChange={(e) => setPrazo(e.target.value)}
              className="input num"
            />
          </Field>
        </div>

        <Field label="Situação" htmlFor="srv-sit">
          <select id="srv-sit" value={situacao} onChange={(e) => setSituacao(e.target.value)} className="input">
            {Object.entries(STATUS_SERVICO).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </Field>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-3 border-t border-line">
          {editItem ? (
            confirmarRemover ? (
              <div className="flex flex-wrap items-center gap-2 rounded-ctl bg-risk-soft border border-risk/30 px-3 py-1.5">
                <span className="text-aux font-medium text-risk">Remover este item?</span>
                <button
                  type="button"
                  onClick={() => setConfirmarRemover(false)}
                  className="btn btn-secondary btn-sm min-h-[36px]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await remove('servicos', editItem.id);
                      toast('Serviço removido.');
                      setServicoModal(null);
                    } catch (err) {
                      toast(err?.message || 'Não foi possível remover o serviço.', 'warn');
                    }
                  }}
                  className="btn btn-danger btn-sm min-h-[36px]"
                >
                  Confirmar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmarRemover(true)}
                className="btn btn-ghost text-risk min-h-[44px] justify-start sm:justify-center"
              >
                Remover
              </button>
            )
          ) : (
            <span className="hidden sm:inline" />
          )}
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={() => setServicoModal(null)} className="btn btn-secondary min-h-[44px]">
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary min-h-[44px]">
              Salvar
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
