/** Plays the students' lines one after another. */
export interface VoicePlayer {
  play: (mp3Base64: string) => void
  /** Silence now, and forget what was waiting: the teacher is speaking. */
  stop: () => void
}

export function createVoicePlayer(): VoicePlayer {
  let waiting: string[] = []
  let current: HTMLAudioElement | undefined

  function next(): void {
    const [mp3, ...rest] = waiting
    waiting = rest
    current = undefined
    if (!mp3) return
    const audio = new Audio(`data:audio/mpeg;base64,${mp3}`)
    current = audio
    const done = () => current === audio && next()
    audio.onended = done
    audio.onerror = done
    audio.play().catch(done) // the line is on the screen too
  }

  return {
    play: (mp3) => {
      waiting = [...waiting, mp3]
      if (!current) next()
    },
    stop: () => {
      waiting = []
      current?.pause()
      current = undefined
    },
  }
}
