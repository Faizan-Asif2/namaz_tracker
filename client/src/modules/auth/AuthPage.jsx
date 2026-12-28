import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import KaabaLogo from '../layout/KaabaLogo.jsx';
import { useAuth } from './AuthContext.jsx';

export default function AuthPage() {
  const [mode, setMode] = useState('login'); // login | signup | forgot
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { setUser } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not log in');
        setUser(data.user);
        navigate('/');
      } else if (mode === 'signup') {
        const res = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            email,
            password,
            phoneNumber: phoneNumber.trim() || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not create account');
        setMessage('Account created! Please check your email for a verification link.');
        setMode('login');
      } else {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not send reset email');
        setMessage(data.message);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="nt-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <KaabaLogo size={44} />
          <h1 dir="rtl" lang="ar" className="font-arabic text-3xl font-bold nt-gold">
            تَطْمَئِنُّ الْقُلُوبُ
          </h1>
          <p className="text-sm nt-secondary">
            {mode === 'login'
              ? 'Sign in to view and update your personal prayers.'
              : mode === 'signup'
                ? 'Create your private account.'
                : 'Request a one-hour password reset link.'}
          </p>
        </div>

        <div className="flex gap-2 rounded-xl p-1 nt-card-elevated text-xs font-medium">
          {[
            { id: 'login', label: 'Log in' },
            { id: 'signup', label: 'Sign up' },
            { id: 'forgot', label: 'Forgot password' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setError('');
                setMessage('');
              }}
              className={`flex-1 rounded-lg py-2 transition ${
                mode === tab.id ? 'bg-amber-400 text-[#052019] font-semibold' : 'nt-secondary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {error && <p className="rounded-lg bg-rose-500/15 border border-rose-400/35 p-3 text-xs text-rose-300">{error}</p>}
        {message && <p className="rounded-lg bg-emerald-500/15 border border-emerald-400/35 p-3 text-xs text-emerald-300">{message}</p>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium nt-secondary mb-1">
                Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="nt-input w-full px-3 py-2 text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium nt-secondary mb-1">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="nt-input w-full px-3 py-2 text-sm"
            />
          </div>

          {mode !== 'forgot' && (
            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium nt-secondary mb-1">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="nt-input w-full px-3 py-2 text-sm"
              />
            </div>
          )}

          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-phone" className="block text-xs font-medium nt-secondary mb-1">
                Phone number (optional, e.g. +923001234567)
              </label>
              <input
                id="auth-phone"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+923001234567"
                className="nt-input w-full px-3 py-2 text-sm"
              />
            </div>
          )}

          <button type="submit" disabled={submitting} className="nt-btn-gold w-full py-2.5 text-sm">
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Log in'
                : mode === 'signup'
                  ? 'Create account'
                  : 'Send reset link'}
          </button>
        </form>
      </div>
    </div>
  );
}
