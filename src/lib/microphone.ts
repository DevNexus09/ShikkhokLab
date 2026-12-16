/** The real microphone. Sound goes to the callback only between record() and the stop it returns. */

let stream: MediaStream | undefined

const mute = (muted: boolean) =>
  stream?.getAudioTracks().forEach((track) => {
    track.enabled = !muted
  })

/**
 * Asks for permission, once, and keeps the microphone open but muted: opening it for every sentence
 * makes some browsers ask every time. Rejects when the teacher says no or there is no microphone.
 */
export async function allowMicrophone(): Promise<void> {
  if (stream?.active) return
  stream = await navigator.mediaDevices.getUserMedia({
    // So the students' voices from the speaker are not heard as the teacher's.
    audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
  })
  mute(true)
}

/** Turns the microphone off; the browser's recording sign goes away. */
export function releaseMicrophone(): void {
  stream?.getTracks().forEach((track) => track.stop())
  stream = undefined
}

/** Sends 16 kHz 16-bit mono sound in pieces of 50 ms until the returned function is called. */
export async function record(onSound: (piece: ArrayBuffer) => void): Promise<() => void> {
  await allowMicrophone()
  if (!stream) throw new Error('The microphone was turned off.')
  const context = new AudioContext()
  const stop = () => {
    mute(true)
    void context.close()
  }
  try {
    await context.resume() // Safari may start it paused
    await context.audioWorklet.addModule('/microphone-worklet.js')
    const worklet = new AudioWorkletNode(context, 'microphone')
    worklet.port.onmessage = (e: MessageEvent<ArrayBuffer>) => onSound(e.data)
    context.createMediaStreamSource(stream).connect(worklet)
    mute(false)
  } catch (error) {
    stop()
    throw error
  }
  return stop
}
