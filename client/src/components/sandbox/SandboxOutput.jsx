/**
 * SandboxOutput.jsx
 * =================
 * Owns the execution-output rendering for the sandbox.
 *
 * Responsibilities (SRP — §8.1):
 *   - Display stdout, stderr, and the result value from Pyodide execution.
 *   - Render stdout/stderr inside an aria-live="polite" region (accessibility).
 *   - Differentiate error output visually (red / error colour).
 *
 * It does NOT own: the editor, execution trigger, Pyodide, or any state that
 * lives outside of presenting the latest execution result.
 */

import { useEffect, useRef } from 'react';

/**
 * ANSI-colour stripping for plain-text display.
 * Pyodide output may contain basic ANSI escape sequences; we strip them
 * so they don't leak into the DOM or confuse screen readers.
 */
function stripAnsi(text) {
  // Remove common ANSI escape sequences: SGR (Select Graphic Rendition) codes.
  return (text || '').replace(/\x1b\[[0-9;]*m/g, '');
}

/**
 * Normalise multiline output for a clean preformatted display.
 * Trailing blank lines are trimmed; leading blank lines are preserved.
 */
function formatOutput(text) {
  return stripAnsi(text)
    .split('\n')
    .map((line) => line || '\u00A0') // non-breaking space for truly empty lines
    .join('\n');
}

export default function SandboxOutput({ stdout, stderr, result, isLoading }) {
  const outputRef = useRef(null);

  // Auto-scroll to the bottom when new output arrives.
  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [stdout, stderr, result]);

  const hasOutput = stdout || stderr || result !== undefined;
  const isEmpty = !stdout && !stderr && result === undefined;

  return (
    <div
      className="sandbox-output"
      data-testid="sandbox-output"
      aria-label="Python execution output"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        backgroundColor: 'var(--color-output-bg, #11111b)',
        border: '1px solid var(--color-border, #313244)',
        borderRadius: '6px',
        overflow: 'hidden',
        flex: '1 1 0%',
        minHeight: 0,
      }}
    >
      {/* Header bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '6px 12px',
          borderBottom: '1px solid var(--color-border, #313244)',
          backgroundColor: 'var(--color-output-header-bg, #181825)',
          fontSize: '11px',
          fontFamily: 'monospace',
          color: 'var(--color-text-muted, #6c7086)',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
        }}
      >
        <span
          style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            backgroundColor: isLoading
              ? 'var(--color-warning, #f9e2af)'
              : hasOutput
              ? stderr
                ? 'var(--color-error, #f38ba8)'
                : 'var(--color-success, #a6e3a1)'
              : 'var(--color-border, #313244)',
            flexShrink: 0,
            transition: 'background-color 0.2s',
          }}
          aria-hidden="true"
        />
        <span>{isLoading ? 'Running\u2026' : 'Output'}</span>
      </div>

      {/* Live output region */}
      <div
        ref={outputRef}
        aria-live="polite"
        aria-atomic="false"
        role="region"
        aria-label="Execution stdout and stderr"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px 14px',
          fontFamily: '"Fira Code", "Cascadia Code", "JetBrains Mono", monospace',
          fontSize: '13px',
          lineHeight: '1.6',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        {/* Loading skeleton */}
        {isLoading && (
          <span style={{ color: 'var(--color-text-muted, #6c7086)', fontStyle: 'italic' }}>
            Initialising Python runtime…
          </span>
        )}

        {/* Empty state */}
        {!isLoading && isEmpty && (
          <span style={{ color: 'var(--color-text-muted, #6c7086)', fontStyle: 'italic' }}>
            Press Run to execute your code.
          </span>
        )}

        {/* stdout */}
        {!isLoading && stdout && (
          <pre
            style={{
              margin: 0,
              marginBottom: result !== undefined || stderr ? '8px' : 0,
              color: 'var(--color-stdout, #cdd6f4)',
              whiteSpace: 'pre-wrap',
            }}
          >
            {formatOutput(stdout)}
          </pre>
        )}

        {/* stderr */}
        {!isLoading && stderr && (
          <pre
            style={{
              margin: 0,
              marginBottom: result !== undefined ? '8px' : 0,
              color: 'var(--color-stderr, #f38ba8)',
              whiteSpace: 'pre-wrap',
            }}
          >
            {formatOutput(stderr)}
          </pre>
        )}

        {/* Return value */}
        {!isLoading && result !== undefined && result !== null && (
          <pre
            style={{
              margin: 0,
              color: 'var(--color-result, #a6e3a1)',
              borderTop: '1px dashed var(--color-border, #313244)',
              paddingTop: '8px',
            }}
          >
            {String(result)}
          </pre>
        )}
      </div>
    </div>
  );
}