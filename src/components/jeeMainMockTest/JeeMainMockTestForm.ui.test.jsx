import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import JeeMainMockTestForm from './JeeMainMockTestForm'

vi.mock('../../utils/api', () => ({
  saveJeeMainMockTestSection1: vi.fn(async () => ({ success: true, data: { data: { leadId: 'lead-1' } } })),
  saveJeeMainMockTestSection2: vi.fn(async () => ({ success: true })),
}))

vi.mock('../../utils/apiBaseUrl', () => ({ getApiBaseUrl: () => '/api' }))
vi.mock('../../utils/oneOnOneSessionTracking', () => ({
  resolveUtmAttribution: () => ({}),
  trackMainPageVisit: async () => '',
}))
vi.mock('../../utils/utm', () => ({ getVisitUtm: () => ({}) }))
vi.mock('../forms/MobileOtpField', () => ({
  default: function MockOtp({ onVerifiedChange, onMobileChange }) {
    return (
      <button
        type="button"
        onClick={() => {
          onMobileChange('9876543210')
          onVerifiedChange(true)
        }}
      >
        Verify test mobile
      </button>
    )
  },
}))

async function openStep2() {
  render(<JeeMainMockTestForm />)
  fireEvent.change(screen.getByPlaceholderText('Full name'), { target: { value: 'Asha Rao' } })
  fireEvent.click(screen.getByRole('button', { name: 'Verify test mobile' }))
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(await screen.findByPlaceholderText('name@email.com')).toBeInTheDocument()
}

afterEach(() => {
  cleanup()
})

describe('JEE Main mock test step 2', () => {
  it('asks every lead for an email and asks inter marks only for second-year students', async () => {
    await openStep2()
    expect(screen.queryByPlaceholderText('Percentage or marks, from 1 to 1000')).not.toBeInTheDocument()

    fireEvent.change(screen.getByRole('combobox'), { target: { value: '10th' } })
    expect(screen.queryByPlaceholderText('Percentage or marks, from 1 to 1000')).not.toBeInTheDocument()

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Inter 2nd Year' } })
    expect(screen.getByPlaceholderText('Percentage or marks, from 1 to 1000')).toBeInTheDocument()

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Inter 2nd Year Completed' } })
    expect(screen.getByPlaceholderText('Percentage or marks, from 1 to 1000')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('name@email.com'), { target: { value: 'not-an-email' } })
    fireEvent.change(screen.getByPlaceholderText('Percentage or marks, from 1 to 1000'), { target: { value: '95.5' } })
    fireEvent.change(screen.getByPlaceholderText('School or college name'), { target: { value: 'City College' } })
    fireEvent.change(screen.getByPlaceholderText('City or town'), { target: { value: 'Hyderabad' } })
    fireEvent.click(screen.getByRole('button', { name: 'Register' }))
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('name@email.com'), { target: { value: 'asha@college.edu.in' } })
    fireEvent.change(screen.getByPlaceholderText('Percentage or marks, from 1 to 1000'), { target: { value: '1001' } })
    fireEvent.click(screen.getByRole('button', { name: 'Register' }))
    expect(await screen.findByText('Enter inter marks as a number from 1 to 1000')).toBeInTheDocument()
  })
})
