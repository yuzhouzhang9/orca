import { mainI18n, translateMain } from '../../i18n/main-i18n'
import {
  NOTIFICATION_SPEAK_REQUESTED_CHANNEL,
  type NotificationDispatchRequest,
  type NotificationSettings
} from '../../../shared/notifications/notification-settings-types'
import { buildSpokenNotificationText } from '../../../shared/notifications/notification-spoken-text'
import { focusedFullWindow, fullAppWindows, mainWindow } from '../../window/app-window-registry'

function pickTrustedSpeechRenderer(): Electron.WebContents | null {
  const candidates = [
    focusedFullWindow()?.window.webContents ?? null,
    mainWindow()?.webContents ?? null,
    ...fullAppWindows().map((entry) => entry.window.webContents)
  ]
  for (const contents of candidates) {
    if (contents && !contents.isDestroyed() && !contents.isLoading() && !contents.isCrashed()) {
      return contents
    }
  }
  return null
}

/**
 * Ask a trusted renderer window to speak a concise local TTS summary for a delivered desktop
 * notification when the user opted into spoken task announcements.
 */
export function requestSpokenNotificationAnnouncement(
  args: NotificationDispatchRequest,
  settings: NotificationSettings
): boolean {
  if (!settings.spokenAnnouncementEnabled || settings.customSoundVolume <= 0) {
    return false
  }
  const renderer = pickTrustedSpeechRenderer()
  if (!renderer) {
    return false
  }
  const text = buildSpokenNotificationText(args, translateMain)
  if (!text) {
    return false
  }
  renderer.send(NOTIFICATION_SPEAK_REQUESTED_CHANNEL, {
    text,
    lang: mainI18n.language || 'en',
    volume: settings.customSoundVolume
  })
  return true
}
