import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fiscalConfig,
  MOTIVOS_MIGRACAO_ME,
  CHECKLIST_PASSOS_ME,
  CHECKLIST_FASES_ME,
} from "@/data/publicConfig";
import { repository } from "@/data/repository";
import { missoesService, preferenciasService } from "@/services/api";
import { money, round2 } from "@/lib/format";

export { MOTIVOS_MIGRACAO_ME, CHECKLIST_PASSOS_ME, CHECKLIST_FASES_ME };

const SYNC_EVENT = "norteia:transicao-me-sync";

/**
 * Classifica um valor anual simulado nas 3 faixas oficiais de transição MEI -> ME.
 */
export function diagnosticarLimiteME(
  valorAnual,
  limiteAnualParam = fiscalConfig.limiteAnual,
) {
  const limiteBase =
    Number.isFinite(limiteAnualParam) && limiteAnualParam > 0
      ? round2(limiteAnualParam)
      : fiscalConfig.limiteAnual;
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

function readManualUnlock() {
  return Boolean(repository.getTransicaoME()?.manualUnlock);
}

function writeManualUnlock(value) {
  const boolVal = Boolean(value);
  repository.salvarTransicaoME({ manualUnlock: boolVal });
  preferenciasService.salvar({ transicaoMeDesbloqueioManual: boolVal }).catch(() => {});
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
 * Hook de transição MEI -> ME sincronizado com `/preferencias/index.php` (sem localStorage).
 */
export function useTransicaoME(
  faturamentoAnual = 0,
  limiteAnualParam = fiscalConfig.limiteAnual,
) {
  const [manualUnlock, setManualUnlockState] = useState(() => readManualUnlock());
  const [checklist, setChecklistState] = useState(() => readChecklist());

  useEffect(() => {
    const syncState = () => {
      setManualUnlockState(readManualUnlock());
      setChecklistState(readChecklist());
    };

    window.addEventListener(SYNC_EVENT, syncState);
    return () => {
      window.removeEventListener(SYNC_EVENT, syncState);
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
    const alvo = current.find((item) => item.id === id);
    const nextCompleted = !(alvo?.completed);
    const updated = current.map((item) =>
      item.id === id
        ? { ...item, completed: nextCompleted, updatedAt: now }
        : item,
    );
    setChecklistState(updated);
    writeChecklist(updated);
    missoesService.salvar({ tipo: "passo_me", codigo: id, concluido: nextCompleted }).catch(() => {});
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
      : fiscalConfig.limiteAnual;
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
