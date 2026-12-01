import { useCallback, useEffect, useMemo, useState } from "react";
import { fiscalConfig } from "@/data/fiscalConfig";
import { repository } from "@/data/repository";
import { money, number, round2 } from "@/lib/format";

export const STORAGE_KEY_MANUAL_UNLOCK = "norteia_transicao_me_manual_unlock";
export const STORAGE_KEY_CHECKLIST = "norteia_transicao_me_checklist";
const SYNC_EVENT = "norteia:transicao-me-sync";

export const LIMITE_ANUAL_MEI = fiscalConfig.limiteAnual;
export const LIMIAR_DESBLOQUEIO_70 = round2(LIMITE_ANUAL_MEI * 0.7);
export const LIMITE_REGRA_20 = round2(LIMITE_ANUAL_MEI * 1.2);

export const MOTIVOS_MIGRACAO_ME = [
  {
    id: "faturamento",
    titulo: "Faturamento acima do teto",
    descricao: `Passar de R$ ${number(LIMITE_ANUAL_MEI)} em vendas no ano.`,
  },
  {
    id: "funcionarios",
    titulo: "Mais de 1 funcionário",
    descricao: "Contratar um 2º funcionário com carteira assinada.",
  },
  {
    id: "socio",
    titulo: "Entrada de sócio",
    descricao: "Incluir um sócio ou participar de outra empresa.",
  },
  {
    id: "atividade",
    titulo: "Atividade fora do MEI",
    descricao:
      "Exercer ocupação (CNAE, o código da atividade) que não é permitida no MEI.",
  },
];

export const CHECKLIST_PASSOS_ME = [
  {
    id: "conferir-faturamento",
    fase: "preparacao",
    titulo: "Conferir o faturamento acumulado no ano",
    descricao:
      "Some todas as vendas e notas emitidas para confirmar em qual faixa você está.",
  },
  {
    id: "contratar-contador",
    fase: "preparacao",
    titulo: "Contratar um contador de confiança",
    descricao:
      "Por lei, toda Microempresa (ME) precisa de acompanhamento contábil.",
  },
  {
    id: "solicitar-desenquadramento",
    fase: "formalizacao",
    titulo: "Pedir a saída do MEI no Simples Nacional",
    descricao:
      "Faça o pedido de desenquadramento no Portal do Simples Nacional com orientação do contador.",
  },
  {
    id: "atualizar-junta",
    fase: "formalizacao",
    titulo: "Atualizar os dados na Junta Comercial",
    descricao:
      "Registre a mudança do porte para ME no órgão estadual de registro de empresas.",
  },
  {
    id: "ajustar-notas",
    fase: "formalizacao",
    titulo: "Ajustar a emissão de notas fiscais",
    descricao:
      "Atualize o emissor de notas (NFS-e para serviços ou NF-e para produtos) no novo porte.",
  },
  {
    id: "organizar-rotina",
    fase: "formalizacao",
    titulo: "Alinhar a nova rotina de guias e impostos",
    descricao:
      "Defina com o contador as novas alíquotas do Simples e datas de pagamento.",
  },
];

export const CHECKLIST_FASES_ME = [
  { id: "preparacao", titulo: "1. Preparação" },
  { id: "formalizacao", titulo: "2. Formalização" },
].map((fase) => ({
  ...fase,
  itens: CHECKLIST_PASSOS_ME.map((passo, index) => ({
    ...passo,
    numero: index + 1,
  })).filter((passo) => passo.fase === fase.id),
}));

/**
 * Classifica um valor anual simulado nas 3 faixas oficiais de transição MEI -> ME.
 * @param {number} valorAnual
 * @param {number} [limiteAnualParam]
 */
export function diagnosticarLimiteME(
  valorAnual,
  limiteAnualParam = LIMITE_ANUAL_MEI,
) {
  const limiteBase =
    Number.isFinite(limiteAnualParam) && limiteAnualParam > 0
      ? round2(limiteAnualParam)
      : LIMITE_ANUAL_MEI;
  const limiteRegra20Base = round2(limiteBase * 1.2);
  const valor = Math.max(0, Number.isFinite(valorAnual) ? round2(valorAnual) : 0);
  const excedente = round2(Math.max(0, valor - limiteBase));
  const percentualTeto = limiteBase > 0 ? valor / limiteBase : 0;

  if (valor <= limiteBase) {
    return {
      faixa: "dentro",
      tone: "pos",
      badge: "Dentro do limite",
      titulo: "Situação regular como MEI pelo faturamento",
      resumo:
        "Pelo faturamento informado, você segue dentro do teto anual do MEI. Ainda assim, vale migrar se houver outro motivo, como entrada de sócio, 2º funcionário ou atividade fora do MEI.",
      valor,
      excedente: 0,
      percentualTeto,
      limiteBase,
      limiteRegra20: limiteRegra20Base,
    };
  }

  if (valor <= limiteRegra20Base) {
    return {
      faixa: "regra_20",
      tone: "warn",
      badge: "Regra dos 20%",
      titulo: "Ultrapassou até 20% do limite anual",
      resumo: `Você continua como MEI até 31 de dezembro deste ano, paga uma guia DAS complementar (imposto extra sobre o excedente de ${money(excedente)}) e passa a recolher como ME a partir de janeiro do próximo ano.`,
      valor,
      excedente,
      percentualTeto,
      limiteBase,
      limiteRegra20: limiteRegra20Base,
    };
  }

  return {
    faixa: "acima_20",
    tone: "risk",
    badge: "Acima de 20%",
    titulo: "Desenquadramento retroativo a janeiro",
    resumo: `Ao passar de ${money(limiteRegra20Base)}, o desenquadramento vale de forma retroativa desde janeiro deste ano, exigindo regularização imediata dos impostos como ME com apoio de um contador.`,
    valor,
    excedente,
    percentualTeto,
    limiteBase,
    limiteRegra20: limiteRegra20Base,
  };
}

function defaultChecklistEntries() {
  return CHECKLIST_PASSOS_ME.map((passo) => ({
    id: passo.id,
    completed: false,
    updatedAt: null,
  }));
}

// Estado em memória via repository: sempre inicia desmarcado quando a página é recarregada.
try {
  window.localStorage.removeItem(STORAGE_KEY_MANUAL_UNLOCK);
  window.localStorage.removeItem(STORAGE_KEY_CHECKLIST);
} catch {
  // Ambiente sem localStorage disponível
}

function readManualUnlock() {
  return Boolean(repository.getTransicaoME()?.manualUnlock);
}

function writeManualUnlock(value) {
  repository.salvarTransicaoME({ manualUnlock: Boolean(value) });
  try {
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch {
    // Ambiente sem window disponível
  }
}

function readChecklist() {
  const saved = repository.getTransicaoME()?.checklist;
  return Array.isArray(saved) && saved.length ? saved : defaultChecklistEntries();
}

function writeChecklist(entries) {
  repository.salvarTransicaoME({ checklist: entries });
  try {
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch {
    // Ambiente sem window disponível
  }
}

/**
 * Hook isolado para estado e persistência da orientação de transição MEI -> ME.
 * Preparado para futura migração do adaptador localStorage para API/banco.
 */
export function useTransicaoME(
  faturamentoAnual = 0,
  limiteAnualParam = LIMITE_ANUAL_MEI,
) {
  const [manualUnlock, setManualUnlockState] = useState(() =>
    readManualUnlock(),
  );
  const [checklist, setChecklistState] = useState(() => readChecklist());

  useEffect(() => {
    const syncFromStorage = () => {
      setManualUnlockState(readManualUnlock());
      setChecklistState(readChecklist());
    };
    const onStorage = (e) => {
      if (
        !e.key ||
        e.key === STORAGE_KEY_MANUAL_UNLOCK ||
        e.key === STORAGE_KEY_CHECKLIST
      ) {
        syncFromStorage();
      }
    };

    window.addEventListener(SYNC_EVENT, syncFromStorage);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SYNC_EVENT, syncFromStorage);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setManualUnlock = useCallback((nextValue) => {
    const resolved = Boolean(nextValue);
    setManualUnlockState(resolved);
    writeManualUnlock(resolved);
  }, []);

  const togglePasso = useCallback((id) => {
    const now = new Date().toISOString();
    const current = readChecklist();
    const updated = current.map((item) =>
      item.id === id
        ? { ...item, completed: !item.completed, updatedAt: now }
        : item,
    );
    setChecklistState(updated);
    writeChecklist(updated);
  }, []);

  const checklistById = useMemo(
    () => Object.fromEntries(checklist.map((item) => [item.id, item])),
    [checklist],
  );

  const concluidosCount = useMemo(
    () => checklist.filter((item) => item.completed).length,
    [checklist],
  );

  const limiteEfetivo =
    Number.isFinite(limiteAnualParam) && limiteAnualParam > 0
      ? round2(limiteAnualParam)
      : LIMITE_ANUAL_MEI;
  const limiar70Efetivo = round2(limiteEfetivo * 0.7);
  const limiteRegra20Efetivo = round2(limiteEfetivo * 1.2);

  const valorAnual = Number.isFinite(faturamentoAnual) ? faturamentoAnual : 0;
  const atingiu70 = valorAnual >= limiar70Efetivo;
  const desbloqueado = atingiu70 || manualUnlock;

  return {
    manualUnlock,
    setManualUnlock,
    checklist,
    checklistById,
    togglePasso,
    concluidosCount,
    totalPassos: CHECKLIST_PASSOS_ME.length,
    atingiu70,
    desbloqueado,
    limiar70: limiar70Efetivo,
    limiteAnual: limiteEfetivo,
    limiteRegra20: limiteRegra20Efetivo,
  };
}
