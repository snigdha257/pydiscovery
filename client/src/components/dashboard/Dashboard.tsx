import { useState, useEffect } from 'react';
import '../../styles/Dashboard.css';

interface Module {
  _id: string;
  title: string;
  description: string;
  tier?: number;
  bloomLevel?: string;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export default function Dashboard() {
  const [modules, setModules] = useState<Module[]>([]);
  const [state, setState] = useState<'loading' | 'success' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    let abortController = new AbortController();

    (async () => {
      try {
        console.log('Fetching modules from:', `${API_BASE_URL}/modules`);
        const response = await fetch(`${API_BASE_URL}/modules`, {
          credentials: 'include',
          signal: abortController.signal
        });
        
        if (!response.ok) {
          throw new Error(`Server responded with status ${response.status}`);
        }
        
        const data = await response.json();
        console.log('Modules fetched:', data);
        
        if (mounted) {
          setModules(Array.isArray(data) ? data : []);
          setState('success');
          setErrorMsg(null);
        }
      } catch (err) {
        if (mounted) {
          if (err instanceof Error && err.name === 'AbortError') {
            console.log('Fetch aborted');
          } else {
            const msg = err instanceof Error ? err.message : 'Failed to load modules';
            console.error('Error fetching modules:', err);
            setErrorMsg(msg);
            setState('error');
          }
        }
      }
    })();

    return () => {
      mounted = false;
      abortController.abort();
    };
  }, []);

  if (state === 'loading') {
    return (
      <div className="dashboard">
        <div className="loading">Loading modules...</div>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="dashboard">
        <div className="error">
          <h2>Cannot Connect to Server</h2>
          <p>{errorMsg}</p>
          <p>Make sure the server is running:</p>
          <code>cd server && npm run dev</code>
          <p style={{ fontSize: '0.9rem', marginTop: '1rem' }}>Backend should be on port 3000</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>PyDiscovery Modules</h1>
        <p className="subtitle">Learn Python step by step</p>
      </div>

      {modules.length === 0 ? (
        <div className="no-modules">
          <p>No modules available yet</p>
        </div>
      ) : (
        <div className="modules-grid">
          {modules.map((module) => (
            <div key={module._id} className="module-card">
              <div className="module-header">
                <h3>{module.title}</h3>
                {module.tier && (
                  <span className="module-tier">Tier {module.tier}</span>
                )}
              </div>
              <p className="module-description">{module.description}</p>
              {module.bloomLevel && (
                <p className="module-level">Level: {module.bloomLevel}</p>
              )}
              <button className="module-button">Start Learning</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
