/**
 * pyodideRuntime.js
 * =================
 * Browser-side Python execution via Pyodide (WebAssembly).
 *
 * Requirements (§15.3):
 *   - Lazy-load: Pyodide WASM is only downloaded on first sandbox mount.
 *   - Target: < 1.5 s first-execution latency.
 *   - No server endpoint — runs entirely in the browser.
 *
 * Usage:
 *   import { pyodideRuntime } from '../services/pyodideRuntime';
 *   const { stdout, stderr, result } = await pyodideRuntime.run(code);
 *
 * pyodide.version is set once the runtime is loaded and initialised.
 */

let pyodideInstance = null;
let initPromise = null;

/**
 * Load and initialise Pyodide (once). Subsequent calls return the same promise.
 *
 * Pyodide is loaded from the CDN configured in vite.config.js / index.html.
 * The CDN URL is window.PYODIDE_CDN_URL or falls back to the official Pyodide CDN.
 */
function loadPyodide() {
  if (pyodideInstance) return Promise.resolve(pyodideInstance);
  if (initPromise) return initPromise;

  initPromise = (async () => {
    // Dynamic import so the bundle never includes Pyodide until first mount.
    const { loadPyodide: load } = await import('pyodide');

    const cdnUrl =
      (typeof window !== 'undefined' && window.PYODIDE_CDN_URL) ||
      'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/';

    const instance = await load({ indexURL: cdnUrl });

    // Patch stdout/stderr so captured streams are available.
    // Pyodide's setStdout/setStderr require the runtime to be fully initialised.
    pyodideInstance = instance;
    return instance;
  })();

  return initPromise;
}

/**
 * Run Python `code` in the browser and return captured stdout, stderr, and
 * the raw result value (serialised via JSON for complex objects).
 *
 * @param {string} code
 * @returns {Promise<{ stdout: string, stderr: string, result: unknown }>}
 */
async function run(code) {
  const pyodide = await loadPyodide();

  let stdout = '';
  let stderr = '';

  pyodide.setStdout({
    batched: (text) => {
      stdout += text + '\n';
    },
  });

  pyodide.setStderr({
    batched: (text) => {
      stderr += text + '\n';
    },
  });

  try {
    // runPythonAsync handles top-level await and returns serialised values.
    const resultRaw = await pyodide.runPythonAsync(code);

    // Serialise: attempt JSON round-trip; fall back to repr for non-JSON values.
    let result;
    try {
      result = JSON.parse(resultRaw);
    } catch {
      // resultRaw may be a Python repr string or undefined.
      result = resultRaw ?? null;
    }

    return { stdout: stdout.trimEnd(), stderr: stderr.trimEnd(), result };
  } catch (err) {
    // Propagate Python tracebacks as stderr.
    const message = err.message || String(err);
    // Pyodide errors contain the Python traceback in the message.
    return {
      stdout: stdout.trimEnd(),
      stderr: (stderr + '\n' + message).trimEnd(),
      result: null,
    };
  }
}

export const pyodideRuntime = { run, loadPyodide };

// Named exports for convenience
export const loadPyodideRuntime = loadPyodide;