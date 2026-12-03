import { createContext, useCallback, useContext, useState } from 'react';
import { useStore } from '@/data/store';
import { useToast } from './Toast';
import { buildICS } from '@/lib/ics';
import { downloadBlob } from '@/lib/download';
import { vencimentoDAS, composicaoDAS, declaracaoEmFoco } from '@/data/calc';
import { fiscalConfig as cfg } from '@/data/publicConfig';
import { MESES, cap, todayISO, yearOf } from '@/lib/dates';
import { money } from '@/lib/format';

const UIContext = createContext(null);

export function UIProvider({ children }) {
  const [buscaAberta, setBuscaAberta] = useState(false);
  const [registrarModal, setRegistrarModal] = useState(null); // null | { tipo: 'receita'|'despesa', item?: obj }
  const [assistenteAberto, setAssistenteAberto] = useState(null); // null | true | perguntaId
  const [importarExtratoAberto, setImportarExtratoAberto] = useState(false);
  const [leadContadorModal, setLeadContadorModal] = useState(null); // null | { contador?, origem? }
  const [servicoModal, setServicoModal] = useState(null); // null | servico | 'novo'
  const { data, salvarPreferencias } = useStore();
  const { toast } = useToast();

  const baixarCalendario = useCallback(() => {
    const hoje = todayISO();
    const ano = yearOf(hoje);
    const valorDas = money(composicaoDAS(data?.company?.atividade).total);
    const events = [];
    for (let m = 0; m < 12; m++) {
      const venc = vencimentoDAS(ano, m);
      events.push({
        uid: `das-${ano}-${m + 1}`,
        date: venc,
        title: `Vencimento do DAS (${cap(MESES[m])}) — ${valorDas}`,
        description: `Gerar e pagar a guia do DAS de ${MESES[m]}/${ano} no PGMEI e marcar como paga no Norteia MEI.`,
        alarms: cfg.avisosDiasAntes,
      });
    }
    const dec = declaracaoEmFoco(hoje);
    events.push({
      uid: `dasn-${dec.ano}`,
      date: dec.prazo,
      title: `Prazo final da Declaração Anual do MEI (DASN-SIMEI ${dec.ano})`,
      description: 'Enviar a declaração anual do MEI no site oficial e guardar o recibo.',
      alarms: [15, 5, 1],
    });
    const ics = buildICS(events);
    downloadBlob(ics, `lembretes-norteia-mei-${ano}.ics`, 'text/calendar;charset=utf-8');
    salvarPreferencias({ calendarioBaixadoEm: hoje });
    toast('Arquivo de calendário baixado. Abra para adicionar aos seus lembretes.');
  }, [data?.company?.atividade, salvarPreferencias, toast]);

  return (
    <UIContext.Provider
      value={{
        buscaAberta,
        setBuscaAberta,
        registrarModal,
        abrirRegistrar: (tipo = 'receita', item = null) => setRegistrarModal({ tipo, item }),
        fecharRegistrar: () => setRegistrarModal(null),
        assistenteAberto,
        abrirAssistente: (perguntaId = true) => setAssistenteAberto(perguntaId),
        fecharAssistente: () => setAssistenteAberto(null),
        importarExtratoAberto,
        setImportarExtratoAberto,
        leadContadorModal,
        abrirLeadContador: (info = {}) => setLeadContadorModal(info),
        fecharLeadContador: () => setLeadContadorModal(null),
        servicoModal,
        setServicoModal,
        baixarCalendario,
      }}
    >
      {children}
    </UIContext.Provider>
  );
}

export const useUI = () => useContext(UIContext);

