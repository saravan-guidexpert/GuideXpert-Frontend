import { useEffect, useState } from 'react';
import { submitFdpTeacherAttendance } from '../utils/api';
import { Field, FdpCard, FdpHeader, SuccessPanel } from '../components/fdp/FdpFormParts';
import {
  FDP_SUBJECTS,
  inputBad,
  inputBase,
  inputOk,
  selectArrow,
} from '../components/fdp/fdpFormConstants';

const INITIAL = { name: '', mobileNumber: '', teachingSubject: '', schoolOrCollege: '', city: '' };

const VALIDATORS = {
  name: (v) => {
    const t = v.trim();
    if (!t) return 'Name is required';
    if (t.length < 2) return 'Enter at least 2 characters';
    return '';
  },
  mobileNumber: (v) => {
    if (!v) return 'Mobile number is required';
    if (!/^[6-9]\d{9}$/.test(v)) return 'Enter a valid 10-digit mobile number';
    return '';
  },
  teachingSubject: (v) => (v ? '' : 'Select your teaching subject'),
  schoolOrCollege: (v) => {
    const t = v.trim();
    if (!t) return 'School / College is required';
    if (t.length < 2) return 'Enter at least 2 characters';
    return '';
  },
  city: (v) => {
    const t = v.trim();
    if (!t) return 'City is required';
    if (t.length < 2) return 'Enter at least 2 characters';
    return '';
  },
};

/**
 * Public FDP teacher attendance form.
 * Route: /fdp-attendance
 */
export default function FdpTeacherAttendanceForm() {
  const [values, setValues] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    document.title = 'FDP Teacher Attendance | NIAT';
  }, []);

  const setField = (key, raw) => {
    const value = key === 'mobileNumber' ? raw.replace(/\D/g, '').slice(0, 10) : raw;
    setValues((prev) => ({ ...prev, [key]: value }));
    setSubmitError('');
    // Clear a stale error as soon as the user starts fixing it; full check happens on blur/submit.
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: VALIDATORS[key](value) }));
  };

  const validateField = (key) => {
    setErrors((prev) => ({ ...prev, [key]: VALIDATORS[key](values[key]) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const nextErrors = {};
    for (const key of Object.keys(VALIDATORS)) {
      const msg = VALIDATORS[key](values[key]);
      if (msg) nextErrors[key] = msg;
    }
    setErrors(nextErrors);
    const firstInvalid = Object.keys(VALIDATORS).find((k) => nextErrors[k]);
    if (firstInvalid) {
      document.getElementById(`fdp-${firstInvalid}`)?.focus();
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await submitFdpTeacherAttendance({
        name: values.name.trim(),
        mobileNumber: values.mobileNumber,
        teachingSubject: values.teachingSubject,
        schoolOrCollege: values.schoolOrCollege.trim(),
        city: values.city.trim(),
      });
      if (!res.success) {
        setSubmitError(res.message || 'Could not submit. Please try again.');
        return;
      }
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setSubmitError('Connection issue. Please check your network and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const fieldProps = (key) => ({
    id: `fdp-${key}`,
    value: values[key],
    disabled: submitting,
    onBlur: () => validateField(key),
    onChange: (e) => setField(key, e.target.value),
    'aria-invalid': errors[key] ? 'true' : 'false',
    'aria-describedby': errors[key] ? `fdp-${key}-error` : undefined,
    className: `${inputBase} ${errors[key] ? inputBad : inputOk}`,
  });

  return (
    <FdpCard>
      {submitted ? (
        <>
          <FdpHeader title="FDP Teacher Attendance" />
          <SuccessPanel
            title="Attendance recorded"
            message={`Thank you, ${values.name.trim().split(' ')[0]}. Your attendance has been marked successfully.`}
          />
        </>
      ) : (
        <>
          <FdpHeader title="FDP Teacher Attendance" subtitle="Please fill in your details to mark your attendance." />
            <form onSubmit={handleSubmit} noValidate className="space-y-5 px-6 py-7 sm:px-8">
              <Field id="fdp-name" label="Name" error={errors.name}>
                <input {...fieldProps('name')} type="text" autoComplete="name" maxLength={100} placeholder="Your full name" />
              </Field>

              <Field id="fdp-mobileNumber" label="Mobile number" error={errors.mobileNumber}>
                <div className="flex">
                  <span className="inline-flex select-none items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 text-[15px] text-slate-500">
                    +91
                  </span>
                  <input
                    {...fieldProps('mobileNumber')}
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    placeholder="10-digit mobile number"
                    className={`${inputBase} rounded-l-none ${errors.mobileNumber ? inputBad : inputOk}`}
                  />
                </div>
              </Field>

              <Field id="fdp-teachingSubject" label="Teaching subject" error={errors.teachingSubject}>
                <select
                  {...fieldProps('teachingSubject')}
                  className={`${inputBase.replace('text-slate-900', values.teachingSubject ? 'text-slate-900' : 'text-slate-400')} cursor-pointer appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-10 ${
                    errors.teachingSubject ? inputBad : inputOk
                  }`}
                  style={{ backgroundImage: selectArrow }}
                >
                  <option value="" disabled>
                    Select one
                  </option>
                  {FDP_SUBJECTS.map((subject) => (
                    <option key={subject} value={subject} className="text-slate-900">
                      {subject}
                    </option>
                  ))}
                </select>
              </Field>

              <Field id="fdp-schoolOrCollege" label="School / College" error={errors.schoolOrCollege}>
                <input {...fieldProps('schoolOrCollege')} type="text" autoComplete="organization" maxLength={150} placeholder="Name of your institution" />
              </Field>

              <Field id="fdp-city" label="City" error={errors.city}>
                <input {...fieldProps('city')} type="text" autoComplete="address-level2" maxLength={80} placeholder="City" />
              </Field>

              {submitError ? (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                  {submitError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#8c2822] px-4 py-3 text-[15px] font-semibold text-white transition hover:bg-[#a52f28] focus:outline-none focus:ring-4 focus:ring-[#8c2822]/25 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? 'Submitting…' : 'Submit'}
              </button>
            </form>
        </>
      )}
    </FdpCard>
  );
}
