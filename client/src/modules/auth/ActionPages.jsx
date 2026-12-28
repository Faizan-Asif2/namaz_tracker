import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, MailX, KeyRound, ShieldCheck } from 'lucide-react';

// Every email action page requires an explicit button click sending POST
// so automated email security scanners can never trigger state changes.

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  const handleVerify = async () => {
    setStatus('loading');
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');
      setStatus('done');
      setMessage(data.message);
    } catch (err) {
      setStatus('error');
      setMessage(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="nt-card p-8 text-center space-y-4">
        <ShieldCheck className="mx-auto h-10 w-10 nt-gold" />
        <h1 className="font-display text-2xl font-bold">Verify your email</h1>
        <p className="text-sm nt-secondary">
          Click below to confirm your email address.
        </p>
        {message && (
          <p className={`text-sm ${status === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}>
            {message}
          </p>
        )}
        {status !== 'done' ? (
          <button type="button" onClick={handleVerify} disabled={!token || status === 'loading'} className="nt-btn-gold px-6 py-2.5 text-sm">
            {status === 'loading' ? 'Verifying...' : 'Confirm email address'}
          </button>
        ) : (
          <Link to="/auth" className="nt-btn-emerald inline-block px-6 py-2.5 text-sm">
            Go to login
          </Link>
        )}
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('loading');
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reset failed');
      setStatus('done');
      setMessage(data.message);
    } catch (err) {
      setStatus('error');
      setMessage(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="nt-card p-8 space-y-4">
        <div className="text-center">
          <KeyRound className="mx-auto h-10 w-10 nt-gold" />
          <h1 className="mt-2 font-display text-2xl font-bold">Choose a new password</h1>
        </div>
        {message && (
          <p className={`text-sm text-center ${status === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}>
            {message}
          </p>
        )}
        {status !== 'done' ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New password (8+ characters)"
              className="nt-input w-full px-3 py-2 text-sm"
            />
            <button type="submit" disabled={!token || status === 'loading'} className="nt-btn-gold w-full py-2.5 text-sm">
              Update password
            </button>
          </form>
        ) : (
          <Link to="/auth" className="nt-btn-emerald block text-center py-2.5 text-sm">
            Log in now
          </Link>
        )}
      </div>
    </div>
  );
}

export function ConfirmPrayerPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [choice, setChoice] = useState('on_time');
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  const handleConfirm = async () => {
    setStatus('loading');
    try {
      const res = await fetch('/api/notifications/confirm-prayer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, status: choice }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not confirm prayer');
      setStatus('done');
      setMessage(data.message);
    } catch (err) {
      setStatus('error');
      setMessage(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="nt-card p-8 text-center space-y-4">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
        <h1 className="font-display text-2xl font-bold">Confirm your prayer</h1>
        <p className="text-sm nt-secondary">
          Tap the button below to record your prayer. Opening this link alone never marks it automatically.
        </p>

        {status !== 'done' && (
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => setChoice('on_time')}
              className={`px-4 py-2 text-xs rounded-lg border ${choice === 'on_time' ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300' : 'nt-btn-outline'}`}
            >
              On time
            </button>
            <button
              type="button"
              onClick={() => setChoice('late')}
              className={`px-4 py-2 text-xs rounded-lg border ${choice === 'late' ? 'bg-amber-500/20 border-amber-400 text-amber-300' : 'nt-btn-outline'}`}
            >
              Late
            </button>
          </div>
        )}

        {message && (
          <p className={`text-sm ${status === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}>
            {message}
          </p>
        )}

        {status !== 'done' ? (
          <button type="button" onClick={handleConfirm} disabled={!token || status === 'loading'} className="nt-btn-gold px-6 py-2.5 text-sm">
            {status === 'loading' ? 'Saving...' : 'I have prayed'}
          </button>
        ) : (
          <Link to="/" className="nt-btn-emerald inline-block px-6 py-2.5 text-sm">
            Return to Dashboard
          </Link>
        )}
      </div>
    </div>
  );
}

export function UnsubscribePage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  const handleUnsubscribe = async () => {
    setStatus('loading');
    try {
      const res = await fetch('/api/notifications/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not unsubscribe');
      setStatus('done');
      setMessage(data.message);
    } catch (err) {
      setStatus('error');
      setMessage(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="nt-card p-8 text-center space-y-4">
        <MailX className="mx-auto h-10 w-10 nt-gold" />
        <h1 className="font-display text-2xl font-bold">Unsubscribe from email reminders</h1>
        <p className="text-sm nt-secondary">
          You can always re-enable prayer reminder emails later in Settings.
        </p>
        {message && (
          <p className={`text-sm ${status === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}>
            {message}
          </p>
        )}
        {status !== 'done' && (
          <button type="button" onClick={handleUnsubscribe} disabled={!token || status === 'loading'} className="nt-btn-gold px-6 py-2.5 text-sm">
            Confirm unsubscribe
          </button>
        )}
      </div>
    </div>
  );
}
