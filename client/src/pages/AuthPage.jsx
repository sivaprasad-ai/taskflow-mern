import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../api/client';

export default function AuthPage({ mode }) {
  const isLogin = mode === 'login';
  const { login, register } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isLogin) await login({ email: form.email, password: form.password });
      else await register(form);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth">
      <form onSubmit={onSubmit} className="card">
        <h1>TaskFlow</h1>
        <p className="muted">{isLogin ? 'Sign in to your tasks' : 'Create your account'}</p>
        {error && <div className="alert" role="alert">{error}</div>}
        {!isLogin && (
          <label>Name<input name="name" value={form.name} onChange={onChange} required /></label>
        )}
        <label>Email<input type="email" name="email" value={form.email} onChange={onChange} required /></label>
        <label>
          Password
          <input type="password" name="password" value={form.password} onChange={onChange} minLength={6} required />
        </label>
        <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : isLogin ? 'Sign in' : 'Sign up'}</button>
        <p className="muted">
          {isLogin ? (<>No account? <Link to="/register">Sign up</Link></>) : (<>Have an account? <Link to="/login">Sign in</Link></>)}
        </p>
      </form>
    </main>
  );
}
