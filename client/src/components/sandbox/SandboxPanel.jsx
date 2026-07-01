/**
 * SandboxPanel.jsx
 * =================
 * Composes SandboxEditor and SandboxOutput.
 *
 * This component owns only the orchestration state:
 *   - Current code (owned by SandboxEditor via prop, not here)
 *   - Execution state: isRunning
 *   - Execution output: stdout, stderr, result
 *   - Run / Stop trigger
 *
 * It deliberately does NOT own editor state or output rendering — those live
 * in the single-responsibility children defined in §8.1.
 */

import { useCallback, useState } from 'react';
import SandboxEditor from './SandboxEditor';
import SandboxOutput from './SandboxOutput';
import { pyodideRuntime } from '../../services/pyodideRuntime';

export default function SandboxPanel({ initialCode = '' }) {
  // ── Execution state ──────────────────────────────────────────────────────
  const [code, setCode] = useState(initialCode);
  const [isRunning, setIsRunning] = useState(false);
  const [output, setOutput] = useState({ stdout: '', stderr: '', result: undefined });

  // ── Triggered by SandboxEditor debouncing ─────────────────────────────────
  const handleCodeChange = useCallback((newCode) => {
    setCode(newCode);
  }, []);

  // ── Run ───────────────────────────────────────────────────────────────────
  const handleRun = useCallback(async () => {
    if (isRunning) return; // prevent double-submission
    setIsRunning(true);
    setOutput({ stdout: '', stderr: '', result: undefined });

    try {
      const result = await pyodideRuntime.run(code);
      setOutput(result);
    } catch (err) {
      setOutput({
        stdout: '',
        stderr: err?.message || String(err),
        result: null,
      });
    } finally {
      setIsRunning(false);
    }
  }, [code, isRunning]);

  // ── Reset output ───────────────────────────────────────────────────────────
  const handleReset = useCallback(() => {
    setOutput({ stdout: '', stderr: '', result: undefined });
  }, []);

  return (
    <div
      className="sandbox-panel"
      data-testid="sandbox-panel"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        gap: '8px',
        padding: '12px',
        backgroundColor: 'var(--color-surface, transparent)',
      }}
    >
      {/* ── Toolbar ───────────────────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          flexShrink: 0,
        }}
      >
        <button
          onClick={handleRun}
          disabled={isRunning || !code.trim()}
          aria-label="Run Python code"
          aria-busy={isRunning}
          style={{
            padding: '6px 20px',
            borderRadius: '6px',
            border: 'none',
            backgroundColor: isRunning
              ? 'var(--color-disabled, #45475a)'
              : 'var(--color-primary, #cba6f7)',
            color: isRunning
              ? 'var(--color-text-muted, #6c7086)'
              : 'var(--color-on-primary, #1e1e2e)',
            fontWeight: 600,
            fontSize: '13px',
            cursor: isRunning || !code.trim() ? 'not-allowed' : 'pointer',
            transition: 'background-color 0.15s, opacity 0.15s',
            opacity: !code.trim() ? 0.5 : 1,
          }}
        >
          {isRunning ? 'Running\u2026' : 'Run'}
        </button>

        <button
          onClick={handleReset}
          disabled={isRunning || (!output.stdout && !output.stderr && output.result === undefined)}
          aria-label="Clear output"
          style={{
            padding: '6px 14px',
            borderRadius: '6px',
            border: `1px solid var(--color-border, #313244)`,
            backgroundColor: 'transparent',
            color: 'var(--color-text-muted, #6c7086)',
            fontSize: '13px',
            cursor: 'not-allowed',
            opacity: 0.5,
            transition: 'opacity 0.15s',
          }}
        >
          Clear
        </button>

        <span
          style={{
            marginLeft: 'auto',
            fontSize: '11px',
            color: 'var(--color-text-muted, #6c7086)',
            fontFamily: 'monospace',
          }}
          aria-hidden="true"
        >
          Python 3 via Pyodide
        </span>
      </div>

      {/* ── Editor + Output (split vertically on mobile, side-by-side on desktop) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          flex: 1,
          minHeight: 0,
          // On wide screens: side-by-side panels
          '@media (minWidth: 768px)': {
            flexDirection: 'row',
          },
        }}
      >
        {/* Editor pane */}
        <div style={{ flex: '1 1 50%', minWidth: 0, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <SandboxEditor
            initialCode={initialCode}
            onChange={handleCodeChange}
            debounceMs={300}
          />
        </div>

        {/* Output pane */}
        <div style={{ flex: '1 1 50%', minWidth: 0, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <SandboxOutput
            stdout={output.stdout}
            stderr={output.stderr}
            result={output.result}
            isLoading={isRunning}
          />
        </div>
      </div>
    </div>
  );
}