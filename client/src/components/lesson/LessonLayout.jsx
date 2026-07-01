import { useReducer, useEffect, useState, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { SandboxPanel } from '../sandbox/SandboxPanel';
import { MemoryVisualizer } from '../sandbox/MemoryVisualizer';
import { api } from '../../services/api';

/* ---------------------------------------------------------------------------
 * Discovery Loop State Machine  (§5.2)
 * States: ENCOUNTER → QUESTION → EXPERIMENT → CONSTRUCT → VALIDATE → EXTEND
 * --------------------------------------------------------------------------- */
const DISCOVERY_STATES = [
  'ENCOUNTER',
  'QUESTION',
  'EXPERIMENT',
  'CONSTRUCT',
  'VALIDATE',
  'EXTEND',
];

const DISCOVERY_LABELS = {
  ENCOUNTER:   '💡 Encounter',
  QUESTION:    '❓ Question',
  EXPERIMENT:  '🧪 Experiment',
  CONSTRUCT:   '🔨 Construct',
  VALIDATE:    '✅ Validate',
  EXTEND:      '🚀 Extend',
};

function discoveryReducer(state, action) {
  switch (action.type) {
    case 'ADVANCE':
      return { ...state, phase: action.phase };
    case 'SET_LAYER':
      return { ...state, activeLayer: action.layer };
    case 'SET_MODULE':
      return { ...state, module: action.module, moduleContent: null };
    case 'SET_CONTENT':
      return { ...state, moduleContent: action.content };
    case 'SET_TRACED_FRAMES':
      return { ...state, tracedFrames: action.frames, tracedObjects: action.objects };
    case 'SET_PREV_OBJECTS':
      return { ...state, prevObjects: action.objects };
    default:
      return state;
  }
}

const INITIAL_STATE = {
  phase: 'ENCOUNTER',
  activeLayer: 1,
  module: null,
  moduleContent: null,
  tracedFrames: [],
  tracedObjects: {},
  prevObjects: {},
};

/* ---------------------------------------------------------------------------
 * Tooltip component  (§4.9 — cognitive load: one new concept at a time)
 * --------------------------------------------------------------------------- */
function Tooltip({ term, children }) {
  const [visible, setVisible] = useState(false);
  return (
    <span
      className="tooltip-wrap"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
    >
      <u style={{ color: 'var(--accent)', cursor: 'help' }}>{term}</u>
      {visible && (
        <div className="tooltip-bubble">
          {children}
        </div>
      )}
    </span>
  );
}

/* ---------------------------------------------------------------------------
 * Layer progress stepper  (§5.1 — progressive disclosure, not all-at-once)
 * --------------------------------------------------------------------------- */
function LayerStepper({ activeLayer, completedLayers, onSelect }) {
  return (
    <div style={{ display: 'flex', gap: 4, marginBottom: 16 }}>
      {[1, 2, 3].map((layer) => {
        const done   = completedLayers.has(layer);
        const active = activeLayer === layer;
        const locked = layer > activeLayer && !completedLayers.has(layer - 1);
        return (
          <button
            key={layer}
            onClick={() => !locked && onSelect(layer)}
            disabled={locked}
            style={{
              flex: 1,
              padding: '8px 4px',
              background: active ? 'var(--accent)' : done ? 'var(--surface-2)' : 'var(--surface-1)',
              color: active ? '#000' : done ? 'var(--text)' : 'var(--text-muted)',
              border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
              borderRadius: 6,
              cursor: locked ? 'not-allowed' : 'pointer',
              fontSize: 12,
              fontWeight: 600,
              opacity: locked ? 0.4 : 1,
            }}
          >
            {done ? '✓' : ''} Layer {layer}
            <div style={{ fontWeight: 400, fontSize: 10, marginTop: 2 }}>
              {layer === 1 && '5–10 min'}
              {layer === 2 && '15–25 min'}
              {layer === 3 && '20–40 min'}
            </div>
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Phase nav bar  (Discovery Loop state machine)
 * --------------------------------------------------------------------------- */
function PhaseBar({ phase, onPhaseChange }) {
  const idx = DISCOVERY_STATES.indexOf(phase);
  return (
    <div style={{ display: 'flex', gap: 2, marginBottom: 24, flexWrap: 'wrap' }}>
      {DISCOVERY_STATES.map((s, i) => {
        const isActive  = s === phase;
        const isPast    = i < idx;
        return (
          <button
            key={s}
            onClick={() => onPhaseChange(s)}
            style={{
              padding: '4px 10px',
              background: isActive ? 'var(--accent)' : isPast ? 'var(--surface-2)' : 'transparent',
              color: isActive ? '#000' : isPast ? 'var(--text-muted)' : 'var(--text-muted)',
              border: `1px solid ${isActive ? 'var(--accent)' : 'var(--border)'}`,
              borderRadius: 20,
              fontSize: 11,
              fontWeight: isActive ? 700 : 400,
              cursor: 'pointer',
            }}
          >
            {DISCOVERY_LABELS[s]}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Layer 1 — Surface (Remember + Understand)
 * --------------------------------------------------------------------------- */
function Layer1Content({ module, onComplete }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Narrative intro */}
      <section>
        <h2 style={{ fontSize: 18, marginBottom: 8 }}>{module.title}</h2>
        {module.description && (
          <p style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>{module.description}</p>
        )}
        {module.philosophyAnchor && (
          <blockquote style={{
            borderLeft: '3px solid var(--accent)',
            margin: '16px 0',
            padding: '8px 16px',
            background: 'var(--surface-1)',
            borderRadius: '0 6px 6px 0',
            fontSize: 13,
            color: 'var(--text-muted)',
          }}>
            <strong style={{ color: 'var(--text)' }}>
              {module.philosophyAnchor.thinker}
            </strong>
            {' — '}
            <em>{module.philosophyAnchor.work}</em>
            <br />
            <span style={{ fontSize: 12 }}>{module.philosophyAnchor.core_idea}</span>
          </blockquote>
        )}
      </section>

      {/* First experiment sandbox */}
      <SandboxPanel moduleId={module.id} />

      {/* Complete button */}
      <button
        onClick={onComplete}
        style={{ alignSelf: 'flex-start', padding: '10px 24px', background: 'var(--accent)', color: '#000', border: 'none', borderRadius: 6, fontWeight: 700, cursor: 'pointer' }}
      >
        ✓ Complete Layer 1 — Continue to Layer 2 →
      </button>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Layer 2 — Mechanism (Apply + Analyze)
 * --------------------------------------------------------------------------- */
function Layer2Content({ module, tracedFrames, tracedObjects, prevObjects, onComplete }) {
  const [currentFrame, setCurrentFrame] = useState(0);

  const handleFrameChange = useCallback((frameIdx) => {
    setCurrentFrame(frameIdx);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <section>
        <h2 style={{ fontSize: 16, marginBottom: 8 }}>How It Works — Mechanism</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.7 }}>
          Compare the code below with the live object graph. Every variable update
          is tracked — watch how state evolves as each line executes.
        </p>
      </section>

      {/* Side-by-side: sandbox + memory visualizer */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <SandboxPanel
          moduleId={module.id}
          showTrace
          onTraceResult={({ frames, objects }) => {
            // prevObjects is stored by parent; pass via state if needed
          }}
        />
        <MemoryVisualizer
          frame={tracedFrames[currentFrame]}
          objects={tracedObjects}
          prevObjects={prevObjects}
        />
      </div>

      <button
        onClick={onComplete}
        style={{ alignSelf: 'flex-start', padding: '10px 24px', background: 'var(--accent)', color: '#000', border: 'none', borderRadius: 6, fontWeight: 700, cursor: 'pointer' }}
      >
        ✓ Complete Layer 2 — Continue to Layer 3 →
      </button>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Layer 3 — Implication (Evaluate + Create)
 * --------------------------------------------------------------------------- */
function Layer3Content({ module, onComplete }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <section>
        <h2 style={{ fontSize: 16, marginBottom: 8 }}>Why It Matters — Implications</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.7 }}>
          Code archaeology, edge cases, historical context, and open problems.
          By the end of this layer you should be able to evaluate trade-offs
          and create original examples.
        </p>
      </section>

      {module.layer3Concept && (
        <div style={{
          background: 'var(--surface-1)',
          border: '1px solid var(--border)',
          borderRadius: 8,
          padding: '16px',
          fontSize: 13,
        }}>
          <div style={{ color: 'var(--accent)', fontWeight: 600, marginBottom: 8 }}>Central Concept</div>
          <p style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>{module.layer3Concept}</p>
        </div>
      )}

      {/* Free experiment */}
      <SandboxPanel moduleId={module.id} />

      <button
        onClick={onComplete}
        style={{ alignSelf: 'flex-start', padding: '10px 24px', background: 'var(--accent)', color: '#000', border: 'none', borderRadius: 6, fontWeight: 700, cursor: 'pointer' }}
      >
        ✓ Mark Module Complete
      </button>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Main LessonLayout  (§5.1 — Three-Layer Depth Model + Discovery Loop)
 * --------------------------------------------------------------------------- */
export function LessonLayout() {
  const { id: moduleId } = useParams();
  const [state, dispatch] = useReducer(discoveryReducer, {
    ...INITIAL_STATE,
    module: null,
  });
  const [completedLayers, setCompletedLayers] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const prevObjectsRef = useRef({});

  // Load module metadata
  useEffect(() => {
    if (!moduleId) return;
    dispatch({ type: 'SET_LAYER', layer: 1 });
    dispatch({ type: 'SET_LAYER', layer: 1 });  // ensure layer reset
    setCompletedLayers(new Set());
    setLoading(true);

    fetch(`/api/modules/${moduleId}`)
      .then((r) => r.json())
      .then((mod) => {
        dispatch({ type: 'SET_MODULE', module: mod });
        setLoading(false);
      })
      .catch(() => setLoading(false));

    // Load saved progress
    api.getProgress()
      .then(({ layersCompleted = [] } = {}) => {
        const done = new Set(layersCompleted.map(Number));
        setCompletedLayers(done);
        if (done.size > 0) {
          const maxLayer = Math.max(...done);
          dispatch({ type: 'SET_LAYER', layer: Math.min(maxLayer + 1, 3) });
        }
      })
      .catch(() => {});
  }, [moduleId]);

  const handleLayerComplete = useCallback(async (layer) => {
    const next = new Set(completedLayers);
    next.add(layer);
    setCompletedLayers(next);

    try {
      await api.patchProgress({
        moduleId,
        layerCompleted: layer,
      });
    } catch (_) {}

    if (layer < 3) {
      dispatch({ type: 'SET_LAYER', layer: layer + 1 });
    }
  }, [completedLayers, moduleId]);

  const handlePhaseChange = useCallback((phase) => {
    dispatch({ type: 'ADVANCE', phase });
  }, []);

  const handleTraceResult = useCallback(({ frames, objects }) => {
    dispatch({ type: 'SET_PREV_OBJECTS', objects: prevObjectsRef.current });
    prevObjectsRef.current = objects;
    dispatch({ type: 'SET_TRACED_FRAMES', frames, objects });
  }, []);

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Loading module…</div>;
  if (!state.module) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Module not found.</div>;

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '24px 16px' }}>
      {/* Module title */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>
          {state.module.topic} · Tier {state.module.tier}
        </div>
        <h1 style={{ fontSize: 24, fontWeight: 700 }}>{state.module.title}</h1>
      </div>

      {/* Layer stepper — progressive disclosure, never all-at-once */}
      <LayerStepper
        activeLayer={state.activeLayer}
        completedLayers={completedLayers}
        onSelect={(l) => dispatch({ type: 'SET_LAYER', layer: l })}
      />

      {/* Discovery Loop phase bar */}
      <PhaseBar phase={state.phase} onPhaseChange={handlePhaseChange} />

      {/* Phase content gating */}
      {state.phase === 'ENCOUNTER' && state.activeLayer === 1 && (
        <Layer1Content
          module={state.module}
          onComplete={() => handleLayerComplete(1)}
        />
      )}

      {state.phase === 'EXPERIMENT' && state.activeLayer === 2 && (
        <Layer2Content
          module={state.module}
          tracedFrames={state.tracedFrames}
          tracedObjects={state.tracedObjects}
          prevObjects={state.prevObjects}
          onComplete={() => handleLayerComplete(2)}
        />
      )}

      {state.phase === 'EXTEND' && state.activeLayer === 3 && (
        <Layer3Content
          module={state.module}
          onComplete={() => handleLayerComplete(3)}
        />
      )}

      {/* Fallback for other state combos */}
      {((state.activeLayer === 2 && state.phase !== 'EXPERIMENT') ||
        (state.activeLayer === 3 && state.phase !== 'EXTEND')) && (
        <div style={{ padding: '20px 0', color: 'var(--text-muted)', fontSize: 13 }}>
          Advance through the discovery loop phases to unlock this layer.
        </div>
      )}
    </div>
  );
}