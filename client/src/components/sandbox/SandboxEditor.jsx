/**
 * SandboxEditor.jsx
 * =================
 * Owns the code-editor state for the sandbox.
 *
 * Responsibilities (SRP — §8.1):
 *   - Render CodeMirror with Python syntax highlighting.
 *   - Expose debounced onChange(code: string) to the parent.
 *   - Read theme variables (--color-code-bg, --color-text, etc.) from the
 *     active theme tokens so it integrates with the theming system.
 *
 * It does NOT own: output, execution, Pyodide, or any runtime state.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { EditorView } from 'codemirror';

// Theme tokens read from the active CSS theme.
// Themes must expose at minimum:
//   --color-code-bg   : editor background
//   --color-text      : default text
//   --color-border    : border / gutter
//   --color-accent    : selection / active line highlight

function useDebounce(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export default function SandboxEditor({ initialCode = '', onChange, debounceMs = 300 }) {
  const [code, setCode] = useState(initialCode);
  const debouncedCode = useDebounce(code, debounceMs);

  // Propagate debounced value upward — parent owns the debounce contract.
  useEffect(() => {
    onChange?.(debouncedCode);
  }, [debouncedCode, onChange]);

  // Read live CSS variables from the :root so this works with any active theme.
  const [theme, setTheme] = useState(() => buildThemeVars());

  // Re-read CSS vars on window resize or theme change (MutationObserver on <html>).
  useEffect(() => {
    const mo = new MutationObserver(() => setTheme(buildThemeVars()));
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    });
    const ro = new ResizeObserver(() => setTheme(buildThemeVars()));
    ro.observe(document.documentElement);
    return () => { mo.disconnect(); ro.disconnect(); };
  }, []);

  const handleChange = useCallback((value) => {
    setCode(value);
  }, []);

  // CodeMirror extensions: Python language + line numbers + active line highlight
  const extensions = [
    python(),
    EditorView.lineWrapping,
    EditorView.theme({
      '&': {
        backgroundColor: theme.bg,
        color: theme.text,
        fontSize: '14px',
        fontFamily: '"Fira Code", "Cascadia Code", "JetBrains Mono", monospace',
        height: '100%',
      },
      '.cm-content': {
        caretColor: theme.accent,
        padding: '12px 0',
      },
      '.cm-cursor': {
        borderLeftColor: theme.accent,
      },
      '.cm-gutters': {
        backgroundColor: theme.gutterBg,
        color: theme.gutterColor,
        borderRight: `1px solid ${theme.border}`,
      },
      '.cm-activeLineGutter': {
        backgroundColor: theme.activeGutter,
      },
      '.cm-activeLine': {
        backgroundColor: theme.activeLine,
      },
      '.cm-selectionBackground, ::selection': {
        backgroundColor: theme.selectionBg + ' !important',
      },
      '.cm-matchingBracket': {
        backgroundColor: theme.matchingBg,
        outline: `1px solid ${theme.accent}`,
      },
      '.cm-scroller': {
        overflow: 'auto',
        maxHeight: '100%',
      },
    }),
  ];

  return (
    <div
      className="sandbox-editor"
      data-testid="sandbox-editor"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        border: `1px solid ${theme.border}`,
        borderRadius: '6px',
        overflow: 'hidden',
        // Inherit available height from parent flex container
        flex: '1 1 0%',
        minHeight: 0,
      }}
    >
      <CodeMirror
        value={code}
        onChange={handleChange}
        extensions={extensions}
        theme={undefined} // We use EditorView.theme above — prevents uiw double-theming
        height="100%"
        style={{ height: '100%', overflow: 'hidden' }}
        basicSetup={{
          lineNumbers: true,
          highlightActiveLineGutter: true,
          highlightActiveLine: true,
          foldGutter: true,
          dropCursor: true,
          allowMultipleSelections: true,
          indentOnInput: true,
          bracketMatching: true,
          closeBrackets: true,
          autocompletion: true,
          rectangularSelection: true,
          crosshairCursor: false,
          highlightSelectionMatches: true,
        }}
      />
    </div>
  );
}

/**
 * Read the current theme's CSS variables and return a plain object
 * that can be passed to EditorView.theme().
 *
 * Fallbacks ensure the editor is usable even if the host theme
 * hasn't defined all tokens yet.
 */
function buildThemeVars() {
  const s = getComputedStyle(document.documentElement);
  const varOr = (name, fallback) => {
    const v = s.getPropertyValue(name).trim();
    return v || fallback;
  };
  return {
    bg:            varOr('--color-code-bg',      '#1e1e2e'),
    text:          varOr('--color-text',          '#cdd6f4'),
    border:        varOr('--color-border',        '#313244'),
    accent:        varOr('--color-accent',        '#cba6f7'),
    gutterBg:      varOr('--color-gutter-bg',     '#181825'),
    gutterColor:   varOr('--color-gutter-text',   '#6c7086'),
    activeLine:    varOr('--color-active-line',   '#31324460'),
    activeGutter:  varOr('--color-active-gutter', '#31324460'),
    selectionBg:   varOr('--color-selection-bg',  '#45475a'),
    matchingBg:    varOr('--color-matching-bg',   '#f5c2e740'),
  };
}