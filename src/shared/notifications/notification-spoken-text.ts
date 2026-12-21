import type { NotificationDispatchRequest } from './notification-settings-types'

export type SpokenNotificationTranslator = (key: string, fallback: string) => string

const MAX_SPOKEN_PART_LENGTH = 48
const MAX_SPOKEN_TOTAL_LENGTH = 110

const englishTranslator: SpokenNotificationTranslator = (_key, fallback) => fallback

function cleanSpokenSegment(
  raw: string | null | undefined,
  maxLen = MAX_SPOKEN_PART_LENGTH
): string {
  if (!raw) {
    return ''
  }
  const collapsed = raw
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[`*_~#>[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!collapsed) {
    return ''
  }
  return collapsed.length <= maxLen ? collapsed : collapsed.slice(0, maxLen).trim()
}

function fillPlaceholders(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name: string) =>
    Object.hasOwn(values, name) ? (values[name] ?? '') : match
  )
}

function normalizeTaskTitle(terminalTitle: string | null | undefined, subject: string): string {
  const cleaned = cleanSpokenSegment(terminalTitle)
  if (!cleaned) {
    return ''
  }
  const lower = cleaned.toLowerCase()
  if (
    lower === subject.toLowerCase() ||
    lower === 'home' ||
    lower === 'home chat' ||
    lower === 'chat' ||
    lower === '主聊天'
  ) {
    return ''
  }
  return cleaned
}

function resolveSpokenSubject(
  args: NotificationDispatchRequest,
  translate: SpokenNotificationTranslator
): string {
  const worktree = cleanSpokenSegment(args.worktreeLabel)
  const repo = cleanSpokenSegment(args.repoLabel)
  if (worktree) {
    return worktree
  }
  if (repo) {
    return repo
  }
  return translate('notifications.workspaceFallback', 'workspace')
}

function resolveAgentOutcomeKind(
  args: NotificationDispatchRequest
): 'needsInput' | 'failed' | 'stopped' | 'finished' {
  if (args.agentState === 'blocked' || args.agentState === 'waiting') {
    return 'needsInput'
  }
  if (args.agentState === 'done') {
    switch (args.agentTurnOutcome) {
      case 'failure':
      case 'interruption':
        return 'failed'
      case 'cancellation':
      case 'superseded':
      case 'unconfirmed':
        return 'stopped'
      case 'success':
      case undefined:
        return 'finished'
    }
  }
  return 'finished'
}

/**
 * Build a concise, Siri-style spoken status sentence naming the specific Bot/workspace and task
 * (e.g. "Alpha Bot finished: multi-window view" or "Alpha Bot 的多窗口视图任务已完成").
 */
export function buildSpokenNotificationText(
  args: NotificationDispatchRequest,
  translate: SpokenNotificationTranslator = englishTranslator
): string {
  if (args.source === 'test') {
    return translate('notifications.spoken.test', 'Orca voice announcements are enabled.')
  }

  const subject = resolveSpokenSubject(args, translate)

  if (args.source === 'terminal-bell') {
    return cleanSpokenSegment(
      fillPlaceholders(
        translate('notifications.spoken.bell', 'Attention requested in {{subject}}'),
        { subject }
      ),
      MAX_SPOKEN_TOTAL_LENGTH
    )
  }

  const task = normalizeTaskTitle(args.terminalTitle, subject)
  const outcome = resolveAgentOutcomeKind(args)

  const template =
    outcome === 'needsInput'
      ? task
        ? translate(
            'notifications.spoken.needsInputWithTask',
            '{{subject}} needs your input on {{task}}'
          )
        : translate('notifications.spoken.needsInput', '{{subject}} needs your input')
      : outcome === 'failed'
        ? task
          ? translate('notifications.spoken.failedWithTask', '{{subject}} failed on {{task}}')
          : translate('notifications.spoken.failed', '{{subject}} task failed')
        : outcome === 'stopped'
          ? task
            ? translate('notifications.spoken.stoppedWithTask', '{{subject}} stopped on {{task}}')
            : translate('notifications.spoken.stopped', '{{subject}} stopped')
          : task
            ? translate('notifications.spoken.finishedWithTask', '{{subject}} finished {{task}}')
            : translate('notifications.spoken.finished', '{{subject}} task finished')

  return cleanSpokenSegment(fillPlaceholders(template, { subject, task }), MAX_SPOKEN_TOTAL_LENGTH)
}
