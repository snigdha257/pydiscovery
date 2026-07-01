/**
 * pyodideRuntime.js
 * =================
 * Browser-side Python execution via Pyodide (WebAssembly).
 * Lazy-loads on first sandbox mount.
 *
 * Usage:
 *   import { pyodideRuntime } from '../services/pyodideRuntime';
 *
 *   // Simple run
 *   const { stdout, stderr, result } = await pyodideRuntime.run(code);
 *
 *   // Trace execution — returns frame-by-frame snapshots for the debugger
 *   const { frames, objects } = await pyodideRuntime.runWithTrace(code);
 *
 * pyodide.version is set once the runtime is loaded and initialised.
 */

let pyodideInstance = null;
let initPromise = null;

/** CDN base for Pyodide assets */
const PYODIDE_CDN =
  (typeof window !== 'undefined' && window.PYODIDE_CDN_URL) ||
  'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/';

/** Load (once) and return the Pyodide instance */
function loadPyodide() {
  if (pyodideInstance) return Promise.resolve(pyodideInstance);
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const { loadPyodide: load } = await import('pyodide');
    pyodideInstance = await load({ indexURL: PYODIDE_CDN });
    return pyodideInstance;
  })();
  return initPromise;
}

/** Wrap code with a sys.settrace tracer that snapshots every line. */
function _buildTracedCode(userCode) {
  // We prefix user code so the trace starts from the learner's script,
  // not from the injected preamble.
  return `
import sys, json as __json

__frames = []
__obj_map = {}   # id(obj) -> {id, type, repr}

def __make_obj(val):
    try:
        obj_id = id(val)
    except Exception:
        obj_id = None
    if obj_id is None:
        return None
    if obj_id not in __obj_map:
        try:
            t = type(val).__name__
        except Exception:
            t = 'unknown'
        try:
            r = repr(val)
        except Exception:
            r = str(val)
        __obj_map[obj_id] = {'id': obj_id, 'type': t, 'repr': r[:120]}
    return obj_id

def __tracer(frame, event, arg):
    if event not in ('call', 'line', 'return'):
        return __tracer

    try:
        code = frame.f_code
        lineno = frame.f_lineno
        filename = code.co_filename
        funcname = code.co_name

        # Skip internal Pyodide / stdlib frames
        if '<ipython' in filename or 'pyodide' in filename.lower():
            if event == 'call':
                return __tracer
            return None

        # Skip the tracer frame itself
        if funcname == '__tracer':
            return __tracer

        local_vars = {}
        global_vars = {}

        for _k, _v in frame.f_locals.items():
            _oid = __make_obj(_v)
            local_vars[_k] = _oid

        for _k, _v in frame.f_globals.items():
            if _k.startswith('__') and _k.endswith('__'):
                continue
            _oid = __make_obj(_v)
            if _oid is not None:
                global_vars[_k] = _oid

        __frames.append({
            'event': event,
            'lineno': lineno,
            'funcname': funcname,
            'locals': local_vars,
            'globals': global_vars,
            'returnValue': __make_obj(arg) if arg is not None else None,
        })
    except Exception:
        pass

    return __tracer

sys.settrace(__tracer)
try:
${userCode.split('\n').map(l => '    ' + l).join('\n')}
finally:
    sys.settrace(None)

__result = __json.dumps({'frames': __frames, 'objects': __obj_map})
`;
}

/**
 * Run Python `code` in the browser and return { stdout, stderr, result }.
 *
 * @param {string} code
 * @returns {Promise<{ stdout: string, stderr: string, result: unknown }>}
 */
async function run(code) {
  const pyodide = await loadPyodide();

  let stdout = '';
  let stderr = '';

  pyodide.setStdout({ batched: (text) => { stdout += text + '\n'; } });
  pyodide.setStderr({ batched: (text) => { stderr += text + '\n'; } });

  try {
    const resultRaw = await pyodide.runPythonAsync(code);
    let result;
    try { result = JSON.parse(resultRaw); } catch { result = resultRaw ?? null; }
    return { stdout: stdout.trimEnd(), stderr: stderr.trimEnd(), result };
  } catch (err) {
    return { stdout: stdout.trimEnd(), stderr: (stderr + '\n' + err.message).trimEnd(), result: null };
  }
}

/**
 * Run Python `code` with frame-by-frame tracing.
 * Captures every local-variable snapshot across all lines executed.
 *
 * Returns { stdout, stderr, frames, objects }
 *   frames[]  — one entry per 'call'/'line'/'return' event
 *   objects   — map of object-id -> { id, type, repr }
 *
 * Each frame contains:
 *   { event, lineno, funcname, locals: {name->objId}, globals: {name->objId}, returnValue: objId|null }
 *
 * @param {string} code
 * @returns {Promise<{ stdout: string, stderr: string, frames: object[], objects: object }>}
 */
async function runWithTrace(code) {
  const pyodide = await loadPyodide();

  let stdout = '';
  let stderr = '';

  pyodide.setStdout({ batched: (text) => { stdout += text + '\n'; } });
  pyodide.setStderr({ batched: (text) => { stderr += text + '\n'; } });

  const tracedCode = _buildTracedCode(code);

  try {
    const raw = await pyodide.runPythonAsync(tracedCode);
    const parsed = JSON.parse(raw);
    return {
      stdout: stdout.trimEnd(),
      stderr: stderr.trimEnd(),
      frames: parsed.frames || [],
      objects: parsed.objects || {},
    };
  } catch (err) {
    return { stdout: stdout.trimEnd(), stderr: (stderr + '\n' + err.message).trimEnd(), frames: [], objects: {} };
  }
}

export const pyodideRuntime = { run, runWithTrace, loadPyodide };
export const loadPyodideRuntime = loadPyodide;