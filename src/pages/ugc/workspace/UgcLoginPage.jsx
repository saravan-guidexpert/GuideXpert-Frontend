import { useRef, useState } from 'react';
import { FiEye, FiEyeOff, FiLock, FiMail, FiPhone } from 'react-icons/fi';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { canAccessUgc } from '../../../utils/ugcAccess';
import { sendOtp, verifyOtp } from '../../../utils/api';
import { safeUgcNext } from './paths';
import CrmAuthFrame, { CrmAuthAlert } from '../../crm-app/CrmAuthFrame';

function normalizePhone10(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

const frameProps = {
  accent: 'cherry',
  brand: 'UGC',
  stageLabel: 'GuideXpert UGC',
  headline: 'Creator analytics, in one workspace.',
  stageCopy: 'Review creators, platform accounts, and collected content in one place.',
};

export default function UgcLoginPage() {
  const { login, loginWithPhone, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeUgcNext(params.get('next'));
  const [mode, setMode] = useState('password');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [phoneStep, setPhoneStep] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const otpRef = useRef(null);

  if (isAuthenticated && canAccessUgc(user)) return <Navigate to={next} replace />;
  if (isAuthenticated && !canAccessUgc(user)) {
    return (
      <CrmAuthFrame title="UGC Analytics" lede="This account cannot open the UGC workspace." {...frameProps}>
        <CrmAuthAlert>You do not have access to UGC Analytics.</CrmAuthAlert>
      </CrmAuthFrame>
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

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
  }

  return (
    <CrmAuthFrame title="Welcome back" lede="Sign in to continue to your UGC workspace." {...frameProps}>
      {mode === 'password' ? (
        <form onSubmit={onPassword} noValidate>
          {error ? <CrmAuthAlert>{error}</CrmAuthAlert> : null}
          <div className="gx-login-field">
            <label htmlFor="ugc-login-identifier">Email or username</label>
            <div className="gx-login-control has-icon">
              <FiMail className="gx-login-leading" aria-hidden="true" />
              <input
                id="ugc-login-identifier"
                type="text"
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck="false"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                disabled={loading}
              />
            </div>
          </div>
          <div className="gx-login-field">
            <label htmlFor="ugc-login-password">Password</label>
            <div className="gx-login-control has-icon has-toggle">
              <FiLock className="gx-login-leading" aria-hidden="true" />
              <input
                id="ugc-login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={loading}
              />
              <button
                type="button"
                className="gx-login-show"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((current) => !current)}
              >
                {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
              </button>
            </div>
          </div>
          <div className="gx-login-row">
            <span />
            <button type="button" className="gx-login-recover" onClick={() => switchMode('phone')}>Sign in with phone</button>
          </div>
          <button className="gx-login-submit" type="submit" disabled={loading} aria-busy={loading}>
            {loading ? <span className="gx-login-spinner" aria-hidden="true" /> : null}
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      ) : (
        <form onSubmit={phoneStep === 1 ? onSendOtp : onVerify} noValidate>
          {error ? <CrmAuthAlert>{error}</CrmAuthAlert> : null}
          <div className="gx-login-field">
            <label htmlFor="ugc-login-phone">Mobile number</label>
            <div className="gx-login-control has-icon">
              <FiPhone className="gx-login-leading" aria-hidden="true" />
              <input
                id="ugc-login-phone"
                type="text"
                inputMode="numeric"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                disabled={loading}
              />
            </div>
          </div>
          {phoneStep === 2 ? (
            <div className="gx-login-field">
              <label htmlFor="ugc-login-otp">One-time code</label>
              <div className="gx-login-control">
                <input
                  id="ugc-login-otp"
                  ref={otpRef}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  disabled={loading}
                />
              </div>
            </div>
          ) : null}
          <div className="gx-login-row">
            <span />
            <button type="button" className="gx-login-recover" onClick={() => switchMode('password')}>Use password instead</button>
          </div>
          <button className="gx-login-submit" type="submit" disabled={loading} aria-busy={loading}>
            {loading ? <span className="gx-login-spinner" aria-hidden="true" /> : null}
            {phoneStep === 1 ? (loading ? 'Sending code…' : 'Send code') : (loading ? 'Signing in…' : 'Verify and sign in')}
          </button>
        </form>
      )}
    </CrmAuthFrame>
  );
}
