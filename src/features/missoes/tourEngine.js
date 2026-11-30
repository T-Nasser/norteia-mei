let driverPromise = null;

async function loadDriver() {
  if (!driverPromise) {
    driverPromise = Promise.all([
      import('driver.js'),
      import('driver.js/dist/driver.css'),
      import('./driverTheme.css'),
    ]).then(([mod]) => mod.driver);
  }
  return driverPromise;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function isElementVisible(el) {
  if (!el || !el.isConnected) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

/**
 * Aguarda o chunk lazy da página, a renderização do seletor [data-tour] e o término
 * das animações de entrada (PageFrame / AnimatePresence) antes de posicionar o spotlight.
 */
export async function waitForTourTarget(
  selector,
  { fallbackSelector = null, timeoutMs = 4200, settleMs = 260, signal } = {},
) {
  const findPrimary = () => {
    if (!selector) return null;
    const primary = document.querySelector(selector);
    return isElementVisible(primary) ? primary : null;
  };

  const findFallback = () => {
    if (!fallbackSelector) return null;
    const fb = document.querySelector(fallbackSelector);
    return isElementVisible(fb) ? fb : null;
  };

  let el = findPrimary() || (!selector ? findFallback() : null);
  if (!el && (selector || fallbackSelector)) {
    el = await new Promise((resolve) => {
      let settled = false;
      let observer = null;
      let timer = null;
      let rafId = 0;

      const finish = (found) => {
        if (settled) return;
        settled = true;
        if (rafId) cancelAnimationFrame(rafId);
        observer?.disconnect();
        clearTimeout(timer);
        resolve(found);
      };

      if (signal?.aborted) {
        finish(null);
        return;
      }

      const check = () => {
        rafId = 0;
        if (signal?.aborted) {
          finish(null);
          return;
        }
        const hit = findPrimary();
        if (hit) finish(hit);
      };

      // Agrupa mutações no mesmo frame para evitar múltiplos querySelector + getBoundingClientRect
      const scheduleCheck = () => {
        if (settled || rafId) return;
        rafId = requestAnimationFrame(check);
      };

      observer = new MutationObserver(scheduleCheck);
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-tour'],
      });

      timer = setTimeout(() => finish(findPrimary() || findFallback()), timeoutMs);
      signal?.addEventListener('abort', () => finish(null), { once: true });
    });
  }

  if (signal?.aborted) return null;
  await nextFrame();
  await nextFrame();
  if (settleMs > 0) await sleep(settleMs);
  return (el && el.isConnected ? el : null) || findPrimary() || findFallback();
}

function isElementInViewport(el) {
  if (!el || !el.isConnected) return false;
  const rect = el.getBoundingClientRect();
  return rect.top >= 76 && rect.bottom <= window.innerHeight - 24;
}

/**
 * Executa uma missão passo a passo com controle assíncrono de troca de rotas/abas.
 * Retorna função `stop()` para cancelamento limpo.
 */
export async function runMissionTour({
  steps = [],
  startIndex = 0,
  navigate,
  getCurrentRoute,
  prefersReducedMotion = false,
  onStepChange,
  onComplete,
  onCancel,
  onCleanup,
}) {
  if (!Array.isArray(steps) || steps.length === 0) {
    onCancel?.('empty');
    return () => {};
  }

  const abortController = new AbortController();
  const { signal } = abortController;
  const returnFocusEl =
    typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  let closed = false;
  let completed = false;
  let cleanedUp = false;
  let driverObj = null;
  let activeStepToken = 0;
  let isTransitioning = false;
  let currentTargetEl = null;

  const setTransitioningClass = (active) => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('norteia-tour-transitioning', Boolean(active));
  };

  const cleanupListeners = () => {
    setTransitioningClass(false);
    window.removeEventListener('keydown', onKeyDownCapture, true);
    window.removeEventListener('click', onTargetClickCapture, true);
  };

  const restoreFocus = (reason) => {
    if (reason === 'target_clicked') return;
    if (returnFocusEl && returnFocusEl.isConnected && typeof returnFocusEl.focus === 'function') {
      window.setTimeout(() => {
        try {
          returnFocusEl.focus({ preventScroll: true });
        } catch {}
      }, 0);
    }
  };

  const runCleanup = (reason) => {
    if (cleanedUp) return;
    cleanedUp = true;
    onCleanup?.(reason);
  };

  function finishCancel(reason = 'closed') {
    if (closed || completed) return;
    closed = true;
    activeStepToken += 1;
    currentTargetEl = null;
    abortController.abort();
    cleanupListeners();
    try {
      driverObj?.destroy();
    } catch {}
    runCleanup(reason);
    restoreFocus(reason);
    onCancel?.(reason);
  }

  function finishComplete() {
    if (closed || completed) return;
    completed = true;
    activeStepToken += 1;
    currentTargetEl = null;
    abortController.abort();
    cleanupListeners();
    try {
      driverObj?.destroy();
    } catch {}
    runCleanup('complete');
    onComplete?.();
  }

  function onKeyDownCapture(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      finishCancel('escape');
    }
  }

  // Se o usuário clicar no botão/campo real destacado pela missão, fecha o modo de missão
  // sem bloquear a ação normal do clique na página.
  function onTargetClickCapture(e) {
    if (closed || completed || !currentTargetEl) return;
    const target = e.target;
    if (!(target instanceof Node)) return;
    if (target instanceof Element && target.closest('.driver-popover')) return;
    if (currentTargetEl.contains(target)) {
      window.setTimeout(() => {
        finishCancel('target_clicked');
      }, 0);
    }
  }

  const driverFactory = await loadDriver();
  if (signal.aborted) return () => {};

  window.addEventListener('keydown', onKeyDownCapture, true);
  window.addEventListener('click', onTargetClickCapture, true);

  const baseDriverConfig = {
    animate: !prefersReducedMotion,
    duration: prefersReducedMotion ? 0 : 180,
    smoothScroll: false,
    allowClose: true,
    showProgress: true,
    overlayOpacity: 0.62,
    stagePadding: 8,
    stageRadius: 12,
    popoverOffset: 12,
    popoverClass: 'norteia-driver-popover',
    onDestroyed: () => {
      if (!closed && !completed) {
        closed = true;
        activeStepToken += 1;
        currentTargetEl = null;
        abortController.abort();
        cleanupListeners();
        runCleanup('overlay');
        restoreFocus('overlay');
        onCancel?.('overlay');
      }
    },
  };

  driverObj = driverFactory(baseDriverConfig);

  async function showStep(rawIdx) {
    if (signal.aborted || closed || completed || isTransitioning) return;
    isTransitioning = true;
    const token = ++activeStepToken;
    const prevTargetEl = currentTargetEl;

    try {
      const idx = Math.max(0, Math.min(steps.length - 1, rawIdx));
      const step = steps[idx];

      const rotaAtual = getCurrentRoute?.();
      const mudouRota = Boolean(step.route && rotaAtual !== step.route);
      const temBeforeEnter = typeof step.beforeEnter === 'function';

      if (mudouRota || temBeforeEnter) {
        setTransitioningClass(true);
        await nextFrame();
      }

      if (token !== activeStepToken || signal.aborted || closed || completed) return;

      if (mudouRota) {
        navigate?.(step.route);
        await sleep(prefersReducedMotion ? 40 : 120);
      }

      if (token !== activeStepToken || signal.aborted || closed || completed) return;

      if (temBeforeEnter) {
        await step.beforeEnter({ signal });
      }

      if (token !== activeStepToken || signal.aborted || closed || completed) return;

      const targetEl = await waitForTourTarget(step.element, {
        fallbackSelector: step.fallbackElement,
        settleMs: mudouRota || temBeforeEnter ? (prefersReducedMotion ? 80 : 320) : 20,
        signal,
      });

      if (token !== activeStepToken || signal.aborted || closed || completed) return;

      if (targetEl && typeof targetEl.scrollIntoView === 'function' && !isElementInViewport(targetEl)) {
        const scrollInstantaneo = prefersReducedMotion || mudouRota || temBeforeEnter;
        targetEl.scrollIntoView({
          behavior: scrollInstantaneo ? 'auto' : 'smooth',
          block: 'center',
          inline: 'nearest',
        });
        await sleep(scrollInstantaneo ? 40 : 260);
      }

      if (token !== activeStepToken || signal.aborted || closed || completed) return;

      currentTargetEl = targetEl || null;
      onStepChange?.(idx, steps.length);
      const isFirst = idx === 0;
      const isLast = idx === steps.length - 1;

      const prevDesconectado = Boolean(prevTargetEl && !prevTargetEl.isConnected);
      if (prevDesconectado && !prefersReducedMotion) {
        driverObj.setConfig({ ...baseDriverConfig, animate: false, duration: 0 });
      }

      driverObj.highlight({
        element: targetEl || undefined,
        scrollIntoView: false,
        popover: {
          title: step.title,
          description: step.description,
          side: targetEl ? step.side || 'bottom' : 'over',
          align: step.align || 'center',
          showProgress: true,
          showButtons: ['previous', 'next', 'close'],
          disableButtons: isFirst ? ['previous'] : [],
          progressText: `Passo ${idx + 1} de ${steps.length}`,
          prevBtnText: 'Voltar',
          nextBtnText: isLast ? 'Concluir missão ✓' : 'Próximo →',
          onPrevClick: () => {
            if (!isFirst && !isTransitioning) showStep(idx - 1);
          },
          onNextClick: () => {
            if (isTransitioning) return;
            if (isLast) finishComplete();
            else showStep(idx + 1);
          },
          onCloseClick: () => {
            finishCancel('close_btn');
          },
        },
      });

      await nextFrame();
      await nextFrame();
      if (prevDesconectado && !prefersReducedMotion) {
        driverObj.setConfig(baseDriverConfig);
      }
      setTransitioningClass(false);
    } finally {
      setTransitioningClass(false);
      if (token === activeStepToken) {
        isTransitioning = false;
      }
    }
  }

  await showStep(startIndex);

  return () => {
    if (!closed && !completed) {
      finishCancel('stopped');
    }
  };
}
