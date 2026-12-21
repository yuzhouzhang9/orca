import { describe, expect, it } from 'vitest'
import { buildSpokenNotificationText } from './notification-spoken-text'

describe('buildSpokenNotificationText', () => {
  it('announces a specific Bot and task name when finished', () => {
    const text = buildSpokenNotificationText({
      source: 'agent-task-complete',
      worktreeLabel: 'Alpha Bot',
      terminalTitle: 'Fix auth retry',
      agentState: 'done',
      agentTurnOutcome: 'success'
    })
    expect(text).toBe('Alpha Bot finished Fix auth retry')
  })

  it('omits generic Home Chat titles so the spoken line stays natural', () => {
    const text = buildSpokenNotificationText({
      source: 'agent-task-complete',
      worktreeLabel: 'Alpha Bot',
      terminalTitle: 'Home Chat',
      agentState: 'done',
      agentTurnOutcome: 'success'
    })
    expect(text).toBe('Alpha Bot task finished')
  })

  it('announces when an agent is blocked waiting for approval or input', () => {
    const text = buildSpokenNotificationText({
      source: 'agent-task-complete',
      worktreeLabel: 'Payments',
      terminalTitle: 'Deploy migration',
      agentState: 'blocked'
    })
    expect(text).toBe('Payments needs your input on Deploy migration')
  })

  it('announces task failure and strips URLs/markdown noise', () => {
    const text = buildSpokenNotificationText({
      source: 'agent-task-complete',
      worktreeLabel: '**Backend** https://example.com',
      terminalTitle: '`Build`',
      agentState: 'done',
      agentTurnOutcome: 'failure'
    })
    expect(text).toBe('Backend failed on Build')
  })

  it('supports test notifications and terminal bell alerts', () => {
    expect(buildSpokenNotificationText({ source: 'test' })).toBe(
      'Orca voice announcements are enabled.'
    )
    expect(
      buildSpokenNotificationText({ source: 'terminal-bell', worktreeLabel: 'orca-dev' })
    ).toBe('Attention requested in orca-dev')
  })
})
