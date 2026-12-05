import { useEffect, useRef, useState } from 'react';
import { lookupFdpTeacher, submitFdpTeacherFeedback } from '../utils/api';
import { Field, FdpCard, FdpHeader, SuccessPanel } from '../components/fdp/FdpFormParts';
import {
  FDP_SUBJECTS,
  inputBad,
  inputBase,
  inputOk,
  selectArrow,
} from '../components/fdp/fdpFormConstants';

const INITIAL = {
  mobileNumber: '',
  name: '',
  email: '',
  teachingSubject: '',
  schoolOrCollege: '',
  city: '',
  rating: 0,
  feedback: '',
};

/** Fields that can be pre-filled from the teacher's FDP attendance record. */
const AUTOFILL_KEYS = ['name', 'teachingSubject', 'schoolOrCollege', 'city'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RATING_LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
const FEEDBACK_MAX = 1000;

const requiredText = (label) => (v) => {
  const t = v.trim();
  if (!t) return `${label} is required`;
  if (t.length < 2) return 'Enter at least 2 characters';
  return '';
};

const VALIDATORS = {
  mobileNumber: (v) => {
    if (!v) return 'Mobile number is required';
    if (!/^[6-9]\d{9}$/.test(v)) return 'Enter a valid 10-digit mobile number';
    return '';
  },
  name: requiredText('Name'),
  email: (v) => {
    const t = v.trim();
    if (!t) return '';
    return EMAIL_RE.test(t) ? '' : 'Enter a valid email address';
  },
  teachingSubject: (v) => (v ? '' : 'Select your teaching subject'),
  schoolOrCollege: requiredText('School / College'),
  city: requiredText('City'),
  rating: (v) => (v >= 1 && v <= 5 ? '' : 'Please select a rating'),
};

const FIELD_ORDER = ['mobileNumber', 'name', 'email', 'teachingSubject', 'schoolOrCollege', 'city', 'rating'];

function StarIcon({ filled }) {
  return (
    <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden="true">
      <path
        d="M12 2.8l2.78 5.64 6.22.9-4.5 4.38 1.06 6.2L12 17.0l-5.56 2.92 1.06-6.2L3 9.34l6.22-.9L12 2.8z"
        fill={filled ? '#d99a1b' : 'none'}
        stroke={filled ? '#d99a1b' : '#cbd5e1'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Public FDP teacher feedback form. Entering a registered mobile number pre-fills the
 * teacher's details from their FDP attendance record.
 * Route: /fdp-feedback
 */
export default function FdpTeacherFeedbackForm() {
  const [values, setValues] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [lookupState, setLookupState] = useState('idle'); // idle | loading | found | notfound
  const [hoverRating, setHoverRating] = useState(0);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const autofilledRef = useRef(new Set());
  const lookupIdRef = useRef(0);
  const valuesRef = useRef(values);

  useEffect(() => {
    valuesRef.current = values;
  }, [values]);

  useEffect(() => {
    document.title = 'FDP Teacher Feedback | NIAT';
  }, []);

  const clearError = (keys) =>
    setErrors((prev) => {
      const next = { ...prev };
      keys.forEach((k) => delete next[k]);
      return next;
    });

  const runLookup = async (mobileNumber) => {
    const lookupId = ++lookupIdRef.current;
    setLookupState('loading');
    const res = await lookupFdpTeacher(mobileNumber);
    if (lookupId !== lookupIdRef.current) return; // number changed while waiting

    if (!res.success) {
      setLookupState('idle'); // lookup is a convenience only; manual entry still works
      return;
    }
    if (!res.data?.found) {
      setLookupState('notfound');
      return;
    }

    // Only fill fields the user hasn't typed into; remember which ones we filled.
    const record = res.data.data || {};
    const fills = {};
    AUTOFILL_KEYS.forEach((key) => {
      if (!valuesRef.current[key] && record[key]) fills[key] = record[key];
    });
    Object.keys(fills).forEach((key) => autofilledRef.current.add(key));
    setValues((prev) => ({ ...prev, ...fills }));
    clearError(Object.keys(fills));
    setLookupState('found');
  };

  const handleMobileChange = (raw) => {
    const digits = raw.replace(/\D/g, '').slice(0, 10);
    const toClear = [...autofilledRef.current];
    autofilledRef.current = new Set();
    lookupIdRef.current += 1; // invalidate any in-flight lookup
    setSubmitError('');
    setLookupState('idle');
    // A different number means previously auto-filled details no longer apply.
    setValues((prev) => {
      const next = { ...prev, mobileNumber: digits };
      toClear.forEach((key) => {
        next[key] = '';
      });
      return next;
    });
    if (errors.mobileNumber) {
      setErrors((prev) => ({ ...prev, mobileNumber: VALIDATORS.mobileNumber(digits) }));
    }
    if (/^[6-9]\d{9}$/.test(digits)) runLookup(digits);
  };

  const setField = (key, value) => {
    autofilledRef.current.delete(key); // user has taken over this field
    setValues((prev) => ({ ...prev, [key]: value }));
    setSubmitError('');
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: VALIDATORS[key](value) }));
  };

  const validateField = (key) => {
    setErrors((prev) => ({ ...prev, [key]: VALIDATORS[key](values[key]) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const nextErrors = {};
    FIELD_ORDER.forEach((key) => {
      const msg = VALIDATORS[key](values[key]);
      if (msg) nextErrors[key] = msg;
    });
    setErrors(nextErrors);
    const firstInvalid = FIELD_ORDER.find((k) => nextErrors[k]);
    if (firstInvalid) {
      document.getElementById(`fdp-${firstInvalid}`)?.focus();
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await submitFdpTeacherFeedback({
        name: values.name.trim(),
        mobileNumber: values.mobileNumber,
        email: values.email.trim(),
        teachingSubject: values.teachingSubject,
        schoolOrCollege: values.schoolOrCollege.trim(),
        city: values.city.trim(),
        rating: values.rating,
        feedback: values.feedback.trim(),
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

  const mobileHint =
    lookupState === 'loading' ? (
      'Looking up your details…'
    ) : lookupState === 'found' ? (
      <span className="font-medium text-emerald-700">Details filled from your FDP attendance. Please check them.</span>
    ) : lookupState === 'notfound' ? (
      'We couldn’t find an FDP attendance record for this number. Please fill in your details.'
    ) : null;

  const shownRating = hoverRating || values.rating;

  return (
    <FdpCard>
      {submitted ? (
        <>
          <FdpHeader title="FDP Teacher Feedback" />
          <SuccessPanel
            title="Thank you for your feedback"
            message={`We appreciate your time, ${values.name.trim().split(' ')[0]}. Your feedback has been submitted.`}
          />
        </>
      ) : (
        <>
          <FdpHeader
            title="FDP Teacher Feedback"
            subtitle="Enter your mobile number and we’ll fill in your details. Then tell us how the FDP went."
          />
          <form onSubmit={handleSubmit} noValidate className="space-y-5 px-6 py-7 sm:px-8">
            <Field id="fdp-mobileNumber" label="Mobile number" error={errors.mobileNumber} hint={mobileHint}>
              <div className="flex">
                <span className="inline-flex select-none items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 text-[15px] text-slate-500">
                  +91
                </span>
                <input
                  {...fieldProps('mobileNumber')}
                  onChange={(e) => handleMobileChange(e.target.value)}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  className={`${inputBase} rounded-l-none ${errors.mobileNumber ? inputBad : inputOk}`}
                />
              </div>
            </Field>

            <Field id="fdp-name" label="Name" error={errors.name}>
              <input {...fieldProps('name')} type="text" autoComplete="name" maxLength={100} placeholder="Your full name" />
            </Field>

            <Field id="fdp-email" label="Email" optional error={errors.email}>
              <input {...fieldProps('email')} type="email" autoComplete="email" maxLength={120} placeholder="you@example.com" />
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

            <div className="border-t border-slate-200 pt-5">
              <p id="fdp-rating-label" className="mb-2 text-sm font-medium text-slate-700">
                How was your FDP experience?
              </p>
              <div
                role="radiogroup"
                aria-labelledby="fdp-rating-label"
                aria-describedby={errors.rating ? 'fdp-rating-error' : undefined}
                className="flex items-center gap-1"
                onMouseLeave={() => setHoverRating(0)}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    id={n === 1 ? 'fdp-rating' : undefined}
                    type="button"
                    role="radio"
                    aria-checked={values.rating === n}
                    aria-label={`${n} star${n > 1 ? 's' : ''} – ${RATING_LABELS[n]}`}
                    disabled={submitting}
                    onClick={() => setField('rating', n)}
                    onMouseEnter={() => setHoverRating(n)}
                    onFocus={() => setHoverRating(n)}
                    onBlur={() => setHoverRating(0)}
                    className="rounded-md p-0.5 transition focus:outline-none focus-visible:ring-4 focus-visible:ring-[#8c2822]/20 disabled:cursor-not-allowed"
                  >
                    <StarIcon filled={n <= shownRating} />
                  </button>
                ))}
                <span className="ml-2 min-w-[5rem] text-sm font-medium text-slate-600" aria-hidden="true">
                  {RATING_LABELS[shownRating]}
                </span>
              </div>
              {errors.rating ? (
                <p id="fdp-rating-error" role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                  {errors.rating}
                </p>
              ) : null}
            </div>

            <Field id="fdp-feedback" label="Comments" optional>
              <textarea
                id="fdp-feedback"
                rows={4}
                value={values.feedback}
                disabled={submitting}
                maxLength={FEEDBACK_MAX}
                onChange={(e) => setField('feedback', e.target.value)}
                placeholder="What did you like? What could be better?"
                className={`${inputBase} resize-y ${inputOk}`}
              />
              <p className="mt-1 text-right text-xs text-slate-400">
                {values.feedback.length}/{FEEDBACK_MAX}
              </p>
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
              {submitting ? 'Submitting…' : 'Submit feedback'}
            </button>
          </form>
        </>
      )}
    </FdpCard>
  );
}
