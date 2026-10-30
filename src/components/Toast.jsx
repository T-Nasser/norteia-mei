import { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { uid } from '@/lib/format';

const ToastContext = createContext({ toast: () => {} });

const ICONS = {
  pos: { Icon: CheckCircle2, cls: 'text-pos' },
  warn: { Icon: AlertTriangle, cls: 'text-warn' },
  info: { Icon: Info, cls: 'text-accent' },
};

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);

  const remove = useCallback((id) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((msg, tone = 'pos') => {
    const id = uid('t');
    setItems((prev) => [...prev.slice(-2), { id, msg, tone }]);
    setTimeout(() => remove(id), 3200);
  }, [remove]);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        <AnimatePresence initial={false}>
          {items.map((t) => {
            const { Icon, cls } = ICONS[t.tone] || ICONS.pos;
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                className="pointer-events-auto glass rounded-ctl px-4 py-3 flex items-center gap-3 shadow-lg"
                style={{ border: '1px solid var(--glass-border)' }}
              >
                <Icon className={`w-5 h-5 shrink-0 ${cls}`} aria-hidden="true" />
                <span className="text-body text-ink font-medium flex-1">{t.msg}</span>
                <button
                  type="button"
                  onClick={() => remove(t.id)}
                  aria-label="Fechar aviso"
                  className="text-ink3 hover:text-ink p-1 rounded-ctl"
                >
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

