import { useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { canAccessUgc } from '../../../utils/ugcAccess';
import { sendOtp, verifyOtp } from '../../../utils/api';
import { safeUgcNext } from './paths';

function normalizePhone10(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export default function UgcLoginPage() {
  const { login, loginWithPhone, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeUgcNext(params.get('next'));
  const [mode, setMode] = useState('password');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [phoneStep, setPhoneStep] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const otpRef = useRef(null);

  if (isAuthenticated && canAccessUgc(user)) return <Navigate to={next} replace />;
  if (isAuthenticated && !canAccessUgc(user)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6">
          <h1 className="text-xl font-semibold text-slate-900">UGC Analytics</h1>
          <p className="mt-3 text-sm text-slate-600">You do not have access to UGC Analytics.</p>
        </section>
      </main>
    );
  }

  async function onPassword(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    const result = await login(username, password);
    setLoading(false);
    if (result.success) navigate(next, { replace: true });
    else setError(result.message || 'Login failed');
  }

  async function onSendOtp(event) {
    event.preventDefault();
    setError('');
    const p = normalizePhone10(phone);
    if (!/^\d{10}$/.test(p)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    setLoading(true);
    const result = await sendOtp('Admin', p, 'Admin Login');
    setLoading(false);
    if (!result.success) {
      setError(result.message || 'Could not send OTP.');
      return;
    }
    setPhoneStep(2);
    setTimeout(() => otpRef.current?.focus(), 50);
  }

  async function onVerify(event) {
    event.preventDefault();
    setError('');
    const p = normalizePhone10(phone);
    if (otp.length !== 6) {
      setError('Please enter all 6 digits.');
      return;
    }
    setLoading(true);
    const verified = await verifyOtp(p, otp);
    if (!verified.success || verified.data?.verified !== true) {
      setLoading(false);
      setError(verified.message || 'Invalid OTP.');
      return;
    }
    const result = await loginWithPhone(p);
    setLoading(false);
    if (result.success) navigate(next, { replace: true });
    else setError(result.message || 'Admin login failed.');
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 text-slate-900">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-[#1e3a5f]">GuideXpert UGC</p>
        <h1 className="mt-2 text-2xl font-semibold">Sign in</h1>
        <p className="mt-2 text-sm text-slate-600">Use your existing GuideXpert admin account. This workspace only opens UGC Analytics.</p>
        <div className="mt-5 flex gap-2" role="tablist" aria-label="Sign-in method">
          <button type="button" className={mode === 'password' ? 'rounded-md bg-[#1e3a5f] px-3 py-2 text-sm text-white' : 'rounded-md border border-slate-300 px-3 py-2 text-sm'} onClick={() => { setMode('password'); setError(''); }}>Password</button>
          <button type="button" className={mode === 'phone' ? 'rounded-md bg-[#1e3a5f] px-3 py-2 text-sm text-white' : 'rounded-md border border-slate-300 px-3 py-2 text-sm'} onClick={() => { setMode('phone'); setError(''); }}>Phone</button>
        </div>
        {mode === 'password' ? (
          <form className="mt-5 space-y-4" onSubmit={onPassword}>
            <label className="block text-sm font-medium">Username
              <input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} />
            </label>
            <label className="block text-sm font-medium">Password
              <input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
            {error ? <p className="text-sm text-red-700" role="alert">{error}</p> : null}
            <button type="submit" disabled={loading} className="w-full rounded-md bg-[#1e3a5f] px-3 py-2 text-sm font-medium text-white disabled:opacity-60">{loading ? 'Signing in' : 'Sign in'}</button>
          </form>
        ) : (
          <form className="mt-5 space-y-4" onSubmit={phoneStep === 1 ? onSendOtp : onVerify}>
            <label className="block text-sm font-medium">Mobile number
              <input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" inputMode="numeric" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
            </label>
            {phoneStep === 2 ? (
              <label className="block text-sm font-medium">One-time code
                <input ref={otpRef} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} />
              </label>
            ) : null}
            {error ? <p className="text-sm text-red-700" role="alert">{error}</p> : null}
            <button type="submit" disabled={loading} className="w-full rounded-md bg-[#1e3a5f] px-3 py-2 text-sm font-medium text-white disabled:opacity-60">{phoneStep === 1 ? 'Send code' : 'Verify and sign in'}</button>
          </form>
        )}
      </section>
    </main>
  );
}
