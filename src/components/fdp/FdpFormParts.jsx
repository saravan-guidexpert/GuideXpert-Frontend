/** Building blocks shared by the public FDP attendance and feedback forms. */

export function Field({ id, label, optional = false, error, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
        {optional ? <span className="ml-1.5 text-xs font-normal text-slate-400">(optional)</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
          {error}
        </p>
      ) : hint ? (
        <div aria-live="polite" className="mt-1.5 text-xs text-slate-500">
          {hint}
        </div>
      ) : null}
    </div>
  );
}

export function FdpHeader({ title, subtitle }) {
  return (
    <div className="bg-[#8c2822] px-6 py-6 sm:px-8">
      <img
        src="/niat-lockup.svg"
        alt="NIAT - NxtWave of Innovation in Advanced Technologies"
        width={171}
        height={40}
        className="h-10 w-auto"
      />
      <h1 className="mt-5 text-xl font-semibold tracking-tight text-white sm:text-2xl">{title}</h1>
      {subtitle ? <p className="mt-1 text-sm text-white/80">{subtitle}</p> : null}
    </div>
  );
}

export function FdpCard({ children }) {
  return (
    <div className="min-h-screen bg-slate-100 px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-[0_1px_3px_rgba(15,23,42,0.08),0_10px_30px_-10px_rgba(15,23,42,0.15)]">
        {children}
      </div>
    </div>
  );
}

export function SuccessPanel({ title, message }) {
  return (
    <div className="px-6 py-12 text-center sm:px-8">
      <div
        className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </div>
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <p className="mt-1.5 text-sm text-slate-500">{message}</p>
    </div>
  );
}
