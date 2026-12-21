// Main shows an owner notice's banner silent for a sound chosen in Settings, then asks here to
// play that sound or speak a task summary: only a renderer can turn audio/TTS into output.
import { playDesktopNotificationSound } from '@/lib/notifications/desktop-notification-sound'
import { speakDesktopNotification } from '@/lib/notifications/desktop-notification-speech'

export function installOwnerNoticeSound(): () => void {
  const stopPlay = window.api.notifications.onPlayRequested((soundId, volume) => {
    void playDesktopNotificationSound(soundId, volume)
  })
  const stopSpeak = window.api.notifications.onSpeakRequested?.((request) => {
    speakDesktopNotification(request)
  })
  return () => {
    stopPlay()
    stopSpeak?.()
  }
}
