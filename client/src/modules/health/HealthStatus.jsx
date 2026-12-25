import { useEffect, useState } from 'react';

export default function HealthStatus() {
  const [state, setState] = useState({
    status: 'loading',
    apiStatus: null,
    timestamp: null,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function checkHealth() {
      setState({
        status: 'loading',
        apiStatus: null,
        timestamp: null,
        error: null,
      });

      try {
        const response = await fetch('/api/health', {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Server responded with status ${response.status}`);
        }

        const data = await response.json();

        setState({
          status: 'connected',
          apiStatus: data.status,
          timestamp: data.timestamp,
          error: null,
        });
      } catch (err) {
        // Ignore abort errors caused by unmounting or starting a retry.
        if (err.name === 'AbortError') {
          return;
        }

        setState({
          status: 'error',
          apiStatus: null,
          timestamp: null,
          error: err.message || 'Could not reach the backend server.',
        });
      }
    }

    checkHealth();

    return () => controller.abort();
  }, [attempt]);

  function handleRetry() {
    setAttempt((current) => current + 1);
  }

  return (
    <section
      aria-live="polite"
      className="w-full max-w-md rounded-2xl border border-emerald-700/60 bg-emerald-950/70 p-6 shadow-lg"
    >
      <h2 className="text-sm font-medium uppercase tracking-wider text-amber-300/90">
        Backend Status
      </h2>

      {state.status === 'loading' && (
        <p className="mt-3 text-emerald-100/80">Checking connection to API...</p>
      )}

      {state.status === 'connected' && (
        <div className="mt-3 space-y-2">
          <p className="text-lg font-semibold text-emerald-300">
            API Connected ({state.apiStatus})
          </p>
          <p className="text-sm text-emerald-100/75">
            Server time: <span className="font-mono">{state.timestamp}</span>
          </p>
        </div>
      )}

      {state.status === 'error' && (
        <div className="mt-3 space-y-3">
          <p className="text-base font-medium text-amber-200">
            Unable to reach the API
          </p>
          <p className="text-sm text-emerald-100/75">{state.error}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="rounded-lg bg-amber-400/90 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:ring-offset-2 focus:ring-offset-emerald-950"
          >
            Retry
          </button>
        </div>
      )}
    </section>
  );
}
