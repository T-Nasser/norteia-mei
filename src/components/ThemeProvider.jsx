import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { repository } from '@/data/repository';

const ThemeContext = createContext({ tema: 'escuro', alternar: () => {}, definir: () => {} });

export function ThemeProvider({ children }) {
  // Por padrão inicia sempre no modo escuro a cada novo acesso, a menos que o usuário alterne durante a navegação
  const [tema, setTema] = useState(() => repository.getTema() || 'escuro');

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', tema === 'escuro');
    repository.setTema(tema);
  }, [tema]);

  const definir = useCallback((novo) => {
    const root = document.documentElement;
    const reduz = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduz) {
      root.classList.add('theme-transition');
      setTimeout(() => root.classList.remove('theme-transition'), 220);
    }
    setTema(novo);
  }, []);

  const alternar = useCallback(() => {
    definir(tema === 'escuro' ? 'claro' : 'escuro');
  }, [tema, definir]);

  return <ThemeContext.Provider value={{ tema, alternar, definir }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

