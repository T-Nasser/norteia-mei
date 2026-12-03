import { useEffect, useState } from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { Modal, Field } from './ui';
import { useUI } from './UIContext';
import { useStore } from '@/data/store';
import { useToast } from './Toast';

/**
 * Formulário de consentimento explícito para falar com um contador (Ajuste 3 da v2.0 e seção 8.11).
 * Nenhum dado é enviado ao contador sem a marcação explícita da caixa (desmarcada por padrão).
 */
export function AccountantConsentModal() {
  const { leadContadorModal, fecharLeadContador } = useUI();
  const { data, registrarLead } = useStore();
  const { toast } = useToast();

  const open = !!leadContadorModal;
  const contador = leadContadorModal?.contador || null;

  const [nome, setNome] = useState('');
  const [cidade, setCidade] = useState('');
  const [contato, setContato] = useState('');
  const [motivo, setMotivo] = useState('limite');
  const [autorizo, setAutorizo] = useState(false);
  const [erro, setErro] = useState('');
  const [enviado, setEnviado] = useState(false);

  useEffect(() => {
    if (open) {
      setNome(data?.company?.nome || '');
      setCidade('São Paulo');
      setContato(data?.company?.email || '');
      setMotivo(leadContadorModal?.motivo || 'limite');
      setAutorizo(false);
      setErro('');
      setEnviado(false);
    }
  }, [open, data?.company?.nome, data?.company?.email, leadContadorModal?.motivo]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nome.trim() || !contato.trim()) {
      setErro('Informe seu nome e o contato preferido para continuar.');
      return;
    }
    if (!autorizo) {
      setErro('Marque a autorização para compartilhar estes dados com um contador.');
      return;
    }
    try {
      await registrarLead({
        nome: nome.trim(),
        cidade: cidade.trim(),
        contato: contato.trim(),
        motivo,
        contadorId: contador?.id || null,
        contadorNome: contador?.nome || 'Rede de contadores parceiros',
      });
      setEnviado(true);
      toast('Solicitação registrada com sucesso.');
    } catch (err) {
      const msg = err?.message || 'Não foi possível enviar a solicitação agora.';
      setErro(msg);
      toast(msg, 'warn');
    }
  };

  return (
    <Modal
      open={open}
      onClose={fecharLeadContador}
      title={contador ? `Falar com ${contador.nome}` : 'Falar com um contador'}
      subtitle="Nada é enviado sem a sua autorização."
    >
      {enviado ? (
        <div className="space-y-4">
          <div className="rounded-card bg-pos-soft p-4 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-pos shrink-0 mt-0.5" />
            <div className="text-body text-ink">
              <p className="font-semibold">Solicitação registrada com sucesso</p>
              <p className="text-ink2 mt-0.5">
                Nesta etapa de demonstração nenhum dado sai do seu navegador. Quando a ponte com contadores estiver ativa, um profissional entrará em contato pelo canal informado.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={fecharLeadContador} className="btn btn-primary">
              Concluir
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Como quer ser chamado" htmlFor="lead-nome">
            <input
              id="lead-nome"
              className="input"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Lucas"
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Sua cidade" htmlFor="lead-cidade">
              <input
                id="lead-cidade"
                className="input"
                value={cidade}
                onChange={(e) => setCidade(e.target.value)}
                placeholder="Ex.: São Paulo"
              />
            </Field>
            <Field label="Assunto principal" htmlFor="lead-motivo">
              <select id="lead-motivo" className="input" value={motivo} onChange={(e) => setMotivo(e.target.value)}>
                <option value="limite">Perto ou acima do limite anual (migração para ME)</option>
                <option value="regularizacao">Guias em atraso ou regularização</option>
                <option value="funcionario">Contratação de funcionário</option>
                <option value="duvida">Outra dúvida contábil</option>
              </select>
            </Field>
          </div>
          <Field
            label="Contato preferido (WhatsApp ou e-mail)"
            htmlFor="lead-contato"
            help="Usado apenas para o retorno sobre esta solicitação."
          >
            <input
              id="lead-contato"
              className="input"
              value={contato}
              onChange={(e) => setContato(e.target.value)}
              placeholder="(11) 99999-0000 ou seu@email.com"
            />
          </Field>

          <label className="flex items-start gap-3 p-3 rounded-ctl bg-sunken/70 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autorizo}
              onChange={(e) => { setAutorizo(e.target.checked); setErro(''); }}
              className="mt-1 w-4 h-4 accent-accent"
            />
            <span className="text-aux text-ink2">
              <strong className="text-ink font-medium">Autorizo compartilhar estes dados com um contador.</strong>{' '}
              Nenhum lançamento, comprovante ou CNPJ completo é enviado sem você informar na conversa.
            </span>
          </label>

          {erro && (
            <p role="alert" className="text-aux text-risk flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{erro}</span>
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={fecharLeadContador} className="btn btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              Enviar solicitação
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

