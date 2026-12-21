import type { NotificationSpeakRequest } from '../../../../shared/notifications/notification-settings-types'

const SPEECH_COALESCE_MS = 250

let pendingSpeakTimer: ReturnType<typeof setTimeout> | null = null
let pendingRequest: NotificationSpeakRequest | null = null

function normalizeSpeechLang(rawLang: string): string {
  const lower = rawLang.trim().toLowerCase()
  if (lower.startsWith('zh-hant') || lower.startsWith('zh-tw') || lower.startsWith('zh-hk')) {
    return 'zh-TW'
  }
  if (lower.startsWith('zh')) {
    return 'zh-CN'
  }
  if (lower.startsWith('en')) {
    return 'en-US'
  }
  return rawLang || 'en-US'
}

function pickBestVoice(
  voices: readonly SpeechSynthesisVoice[],
  targetLang: string
): SpeechSynthesisVoice | null {
  if (voices.length === 0) {
    return null
  }
  const normalizedTarget = targetLang.toLowerCase()
  const baseLang = normalizedTarget.split('-')[0] ?? normalizedTarget
  const exactLocal = voices.find(
    (voice) => voice.localService && voice.lang.toLowerCase() === normalizedTarget
  )
  if (exactLocal) {
    return exactLocal
  }
  const prefixLocal = voices.find(
    (voice) => voice.localService && voice.lang.toLowerCase().startsWith(baseLang)
  )
  if (prefixLocal) {
    return prefixLocal
  }
  return (
    voices.find((voice) => voice.lang.toLowerCase() === normalizedTarget) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith(baseLang)) ??
    null
  )
}

function flushPendingSpeech(): void {
  pendingSpeakTimer = null
  const request = pendingRequest
  pendingRequest = null
  if (!request) {
    return
  }
  if (typeof window === 'undefined' || window.speechSynthesis === undefined) {
    return
  }
  const text = request.text.trim()
  if (!text) {
    return
  }
  const volume = Math.min(1, Math.max(0, request.volume / 100))
  if (volume <= 0) {
    return
  }
  try {
    const synthesis = window.speechSynthesis
    // Cancel any in-flight utterance so simultaneous completions never queue into a long monologue.
    synthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    const lang = normalizeSpeechLang(request.lang)
    utterance.lang = lang
    utterance.volume = volume
    utterance.rate = 1.05
    const voice = pickBestVoice(synthesis.getVoices(), lang)
    if (voice) {
      utterance.voice = voice
    }
    synthesis.speak(utterance)
  } catch {
    // Speech synthesis is best-effort and must never surface errors in the UI.
  }
}

/**
 * Speak a concise task announcement using OS/system TTS, coalescing bursts within 250ms
 * so multiple tasks completing together never stack announcements.
 */
export function speakDesktopNotification(
  request: NotificationSpeakRequest,
  options?: { readonly immediate?: boolean }
): void {
  pendingRequest = request
  if (pendingSpeakTimer !== null) {
    clearTimeout(pendingSpeakTimer)
    pendingSpeakTimer = null
  }
  if (options?.immediate) {
    flushPendingSpeech()
    return
  }
  pendingSpeakTimer = setTimeout(flushPendingSpeech, SPEECH_COALESCE_MS)
}
