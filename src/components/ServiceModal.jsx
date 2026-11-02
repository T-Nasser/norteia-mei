import { useEffect, useState } from 'react';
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
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editItem) {
      setTitulo(editItem.titulo || '');
      setClienteId(editItem.clienteId || '');
      setValorStr(moneyInputFromNumber(editItem.valor));
      setPrazo(editItem.prazo || todayISO());
      setSituacao(editItem.situacao || 'andamento');
    } else if (prefillItem) {
      setTitulo(prefillItem.titulo || '');
      setClienteId(prefillItem.clienteId || data?.clientes?.[0]?.id || '');
      setNovoCliente('');
      setValorStr(prefillItem.valor ? moneyInputFromNumber(prefillItem.valor) : '');
      setPrazo(prefillItem.prazo || addDays(todayISO(), 5));
      setSituacao(prefillItem.situacao || 'orcamento');
    } else {
      setTitulo('');
      setClienteId(data?.clientes?.[0]?.id || '');
      setNovoCliente('');
      setValorStr('');
      setPrazo(addDays(todayISO(), 5));
      setSituacao('orcamento');
    }
    setErro('');
  }, [open, editItem, prefillItem, data?.clientes]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const valor = parseBRNumber(valorStr);
    if (!titulo.trim()) {
      setErro('Informe o nome do serviço ou orçamento.');
      return;
    }
    if (!Number.isFinite(valor) || valor <= 0) {
      setErro('Informe o valor combinado.');
      return;
    }
    let cId = clienteId || null;
    if (clienteId === '__novo__' && novoCliente.trim()) {
      const c = salvarCliente({ nome: novoCliente.trim(), tipo: 'pessoa' });
      cId = c.id;
    }
    salvarServico({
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
  };

  return (
    <Modal
      open={open}
      onClose={() => setServicoModal(null)}
      title={editItem ? 'Editar serviço ou orçamento' : 'Adicionar pedido ou orçamento'}
      subtitle="Acompanhe entregas, orçamentos enviados e notas pendentes."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Serviço ou entrega" htmlFor="srv-titulo">
          <input
            id="srv-titulo"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Ex.: Identidade visual completa"
            className="input"
          />
        </Field>

        <Field label="Cliente" htmlFor="srv-cli">
          <select id="srv-cli" value={clienteId} onChange={(e) => setClienteId(e.target.value)} className="input">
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
          <Field label="Nome do novo cliente" htmlFor="srv-novo-cli">
            <input
              id="srv-novo-cli"
              value={novoCliente}
              onChange={(e) => setNovoCliente(e.target.value)}
              placeholder="Nome ou empresa"
              className="input"
            />
          </Field>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Valor (R$)" htmlFor="srv-val">
            <input
              id="srv-val"
              inputMode="numeric"
              value={valorStr}
              onChange={(e) => setValorStr(maskMoneyInput(e.target.value))}
              placeholder="0,00"
              className="input num font-semibold"
            />
          </Field>
          <Field label="Prazo ou entrega" htmlFor="srv-prazo">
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

        {erro && <p role="alert" className="text-aux text-risk">{erro}</p>}

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-line">
          {editItem ? (
            <button
              type="button"
              onClick={() => {
                remove('servicos', editItem.id);
                toast('Serviço removido.');
                setServicoModal(null);
              }}
              className="btn btn-ghost text-risk"
            >
              Remover
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setServicoModal(null)} className="btn btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              Salvar
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

