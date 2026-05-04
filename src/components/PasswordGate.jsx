import { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function PasswordGate({ onUnlock }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setChecking(true);
    setError(false);

    try {
      const { data, error: fetchErr } = await supabase
        .from('settings')
        .select('value')
        .eq('key', 'app_password')
        .single();

      if (fetchErr || !data) {
        setError(true);
        setShaking(true);
        setTimeout(() => setShaking(false), 500);
        setChecking(false);
        return;
      }

      if (password === data.value) {
        onUnlock();
      } else {
        setError(true);
        setShaking(true);
        setTimeout(() => setShaking(false), 500);
      }
    } catch {
      setError(true);
    }
    setChecking(false);
  };

  return (
    <div className="gate-overlay">
      <div className={`gate-card ${shaking ? 'shake' : ''}`}>
        <div className="gate-icon">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            <circle cx="12" cy="16" r="1" />
          </svg>
        </div>
        <h1 className="gate-title">MyFiles</h1>
        <p className="gate-subtitle">Enter password to access your files</p>
        <form onSubmit={handleSubmit} className="gate-form">
          <div className="gate-input-wrapper">
            <input
              id="password-input"
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(false); }}
              placeholder="Enter password..."
              className={`gate-input ${error ? 'gate-input-error' : ''}`}
              autoFocus
            />
            {error && <span className="gate-error-text">Incorrect password</span>}
          </div>
          <button type="submit" className="gate-button" id="unlock-button" disabled={checking}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 9.9-1" />
            </svg>
            {checking ? 'Checking...' : 'Unlock'}
          </button>
        </form>
      </div>
    </div>
  );
}
