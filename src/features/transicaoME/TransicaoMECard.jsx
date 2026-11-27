import { ArrowRight, Compass, Lock } from "lucide-react";
import { StatusChip } from "@/components/ui";
import { number } from "@/lib/format";
import { useTransicaoME } from "./useTransicaoME";

/**
 * Card gatilho modular da transição MEI -> ME.
 * Fica travado abaixo de 70% do teto anual até o desbloqueio automático ou manual.
 */
export function TransicaoMECard({
  faturamentoAnual = 0,
  limiteAnual,
  onOpenModal,
}) {
  const {
    manualUnlock,
    setManualUnlock,
    concluidosCount,
    totalPassos,
    atingiu70,
    desbloqueado,
    limiar70,
  } = useTransicaoME(faturamentoAnual, limiteAnual);

  if (!desbloqueado) {
    return (
      <section
        aria-label="Orientação para transição de MEI para ME (bloqueada)"
        className="card auth-neu-card p-4 md:p-5 flex flex-col justify-between gap-3 border-line/80 bg-surface/75"
      >
        {/* Área principal discreta e não clicável (sem opacidade reduzida para preservar contraste WCAG) */}
        <div className="cursor-default select-none space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-7 h-7 rounded-ctl bg-sunken text-ink3 inline-flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Lock className="w-3.5 h-3.5" />
              </span>
              <h2 className="text-body font-semibold text-ink2 truncate">
                Transição para ME
              </h2>
            </div>
            <StatusChip tone="neutral" icon={Lock}>
              Bloqueado
            </StatusChip>
          </div>

          <p className="text-aux text-ink3 leading-relaxed">
            Disponível automaticamente ao atingir 70% do limite anual (R${" "}
            <span className="num">{number(limiar70)}</span>). Por enquanto, seu
            MEI segue tranquilo.
          </p>
        </div>

        {/* Desbloqueio manual discreto */}
        <label className="pt-2.5 border-t border-line/60 flex items-start gap-2.5 cursor-pointer min-h-[40px] group">
          <input
            type="checkbox"
            checked={manualUnlock}
            onChange={(e) => setManualUnlock(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-line text-accent focus:ring-accent/40 shrink-0 cursor-pointer"
          />
          <span className="text-[12px] text-ink2 group-hover:text-ink transition-colors leading-snug">
            Preciso virar ME por outro motivo (ex: sócio, 2º funcionário ou
            atividade)
          </span>
        </label>
      </section>
    );
  }

  return (
    <section
      aria-label="Orientação para transição de MEI para ME"
      className="card auth-neu-card p-4 md:p-5 flex flex-col justify-between gap-3 border-warn/45 bg-warn-soft/35 dark:bg-warn-soft/20"
    >
      <button
        type="button"
        onClick={onOpenModal}
        className="w-full text-left space-y-2 rounded-ctl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 group"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-7 h-7 rounded-ctl bg-warn-soft text-amber-800 dark:text-warn inline-flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Compass className="w-4 h-4" />
            </span>
            <h2 className="text-body font-semibold text-ink truncate">
              Transição para ME
            </h2>
          </div>
          <StatusChip
            tone="warn"
            className="!text-amber-800 dark:!text-warn"
          >
            {atingiu70 ? "Atenção ao limite" : "Desbloqueado"}
          </StatusChip>
        </div>

        <p className="text-aux text-ink2 leading-relaxed">
          {atingiu70
            ? "Você já atingiu 70% do limite anual. Simule cenários de faturamento e veja o passo a passo sem pressa."
            : "Simule cenários de faturamento, entenda os prazos e acompanhe o checklist para migrar com segurança."}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <span className="text-[12px] text-ink3 num">
            {concluidosCount > 0
              ? `Checklist: ${concluidosCount} de ${totalPassos} concluídos`
              : "Simulador + checklist de transição"}
          </span>
          <span className="text-aux font-semibold text-amber-800 dark:text-warn inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
            <span>Abrir orientação</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </div>
      </button>

      {/* Permite reverter o desbloqueio manual caso o faturamento ainda esteja abaixo de 70% */}
      {!atingiu70 && (
        <label className="pt-2.5 border-t border-warn/25 flex items-start gap-2.5 cursor-pointer min-h-[40px] group">
          <input
            type="checkbox"
            checked={manualUnlock}
            onChange={(e) => setManualUnlock(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-line text-accent focus:ring-accent/40 shrink-0 cursor-pointer"
          />
          <span className="text-[12px] text-ink2 group-hover:text-ink transition-colors leading-snug">
            Preciso virar ME por outro motivo (desmarcar volta ao modo travado)
          </span>
        </label>
      )}
    </section>
  );
}
