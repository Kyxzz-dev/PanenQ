
import { useState } from 'react';
import { Eye, EyeOff, LockKeyhole, Mail, Sprout } from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import './LoginPage.css';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) throw error;
    } catch (err) {
      setError(
        err.message === 'Invalid login credentials'
          ? 'Email atau password yang kamu masukkan salah.'
          : 'Login gagal. Silakan coba kembali.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-decoration login-decoration-one" />
      <div className="login-decoration login-decoration-two" />

      <section className="login-card">
        <div className="login-brand">
          <div className="login-logo">
            <Sprout size={29} strokeWidth={2} />
          </div>
          <h1>Panen<span>Q</span></h1>
          <p>Harvest Management System</p>
        </div>

        <div className="login-heading">
          <h2>Selamat datang kembali</h2>
          <p>Masuk untuk melanjutkan ke dashboard kebun.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="login-field">
            <label htmlFor="login-email">Email</label>
            <div className="login-input-wrapper">
              <Mail size={18} />
              <input
                id="login-email"
                type="email"
                placeholder="Masukkan email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
              />
            </div>
          </div>

          <div className="login-field">
            <label htmlFor="login-password">Password</label>
            <div className="login-input-wrapper">
              <LockKeyhole size={18} />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Masukkan password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="login-password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="login-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="login-submit"
            disabled={loading}
          >
            {loading ? 'Memproses...' : 'Masuk ke PanenQ'}
          </button>
        </form>

        <div className="login-footer">
          <span>© {new Date().getFullYear()} PanenQ</span>
          <span>Harvest Management System</span>
        </div>
      </section>
    </main>
  );
}
