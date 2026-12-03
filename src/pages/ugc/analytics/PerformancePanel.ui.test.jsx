import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import PerformancePanel from './PerformancePanel'
import { buildContentFixture, buildPerformanceFixture, perHour } from './performanceFixture'

describe('historical performance panel', () => {
  it('shows the 10-hour and 14-hour view velocities as slowing', () => {
    expect(perHour(1000, 10)).toBe(100)
    expect(perHour(1260, 14)).toBe(90)
    const data = buildPerformanceFixture()
    expect(data.content[0].momentum.state).toBe('slowing')
    expect(data.content[0].viewVelocity.absolute).toBe(1260)
    render(<PerformancePanel data={data} />)
    expect(screen.getByText(/Fixture preview/)).toBeInTheDocument()
    expect(screen.getByText('slowing')).toBeInTheDocument()
    expect(screen.getByText('90/h over 14h')).toBeInTheDocument()
    expect(screen.getByText(/100 per hour/)).toBeInTheDocument()
    expect(screen.getByText(/90 per hour/)).toBeInTheDocument()
    expect(screen.getByText(/Not in the latest sample/)).toBeInTheDocument()
    expect(screen.getByText(/Collaborator, not owned/)).toBeInTheDocument()
    expect(screen.getByText(/does not erase the last successful sync/)).toBeInTheDocument()
    const missing = screen.getAllByText('Missing')
    expect(missing.length).toBeGreaterThan(0)
    expect(screen.queryByText(/^0 views$/)).not.toBeInTheDocument()
  })

  it('shows an individual post series from the same fixture', () => {
    const data = buildContentFixture()
    render(<PerformancePanel data={data} title="Post performance" />)
    expect(screen.getByRole('region', { name: 'Post performance' })).toBeInTheDocument()
    expect(screen.getByText(/2260/)).toBeInTheDocument()
    expect(screen.getByText(/90 per hour over 14 hours/)).toBeInTheDocument()
  })

  it('keeps loading, empty, and error states explicit', () => {
    const { rerender } = render(<PerformancePanel loading />)
    expect(screen.getByRole('status')).toHaveTextContent(/Loading stored performance/)
    rerender(<PerformancePanel error="This API process does not expose historical performance yet." />)
    expect(screen.getByRole('alert')).toHaveTextContent(/does not expose historical performance/)
    rerender(<PerformancePanel data={{ status: 'unavailable' }} />)
    expect(screen.getByText(/No stored comparison/)).toBeInTheDocument()
  })
})
