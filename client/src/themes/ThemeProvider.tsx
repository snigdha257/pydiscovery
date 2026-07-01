import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';

export type ThemeName = 'turing' | 'feynman' | 'darwin' | 'apollo' | 'agora';

/* ── Available themes ─────────────────────────────────────── */
export const THEMES: ThemeName[] = ['turing', 'feynman', 'darwin', 'apollo', 'agora'];

export const THEME_META: Record<
  ThemeName,
  { label: string; description: string }
> = {
  turing: {
    label: 'Turing',
    description: 'Amber CRT on near-black terminal',
  },
  feynman: {
    label: 'Feynman',
    description: 'Chalk on a blackboard, academic warmth',
  },
  darwin: {
    label: 'Darwin',
    description: "Victorian naturalist's field journal",
  },
  apollo: {
    label: 'Apollo',
    description: '1970s NASA mission-control terminal',
  },
  agora: {
    label: 'Agora',
    description: 'Mediterranean sunlight on limestone',
  },
};

/* ── Context ──────────────────────────────────────────────── */
type ThemeContextValue = {
  theme: ThemeName;
  setTheme: (t: ThemeName) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

/* ── Provider ─────────────────────────────────────────────── */
interface ThemeProviderProps {
  children: ReactNode;
  defaultTheme?: ThemeName;
}

export function ThemeProvider({
  children,
  defaultTheme = 'feynman',
}: ThemeProviderProps) {
  const [theme, setThemeState] = useState<ThemeName>(defaultTheme);

  /* ── Apply theme to <html> via data-theme attribute ─────
     This is the ONLY side-effect. Components are never
     swapped — they only consume CSS custom properties. */
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const setTheme = useCallback((t: ThemeName) => {
    setThemeState(t);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

/* ── Hook ─────────────────────────────────────────────────── */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside <ThemeProvider>');
  }
  return ctx;
}