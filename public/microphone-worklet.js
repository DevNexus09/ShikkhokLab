/* Turns the microphone's sound into what the server hears: 16 kHz, 16-bit, mono, in short pieces. */
const RATE = 16000
const PIECE = 800 // samples: 50 ms

class Microphone extends AudioWorkletProcessor {
  constructor() {
    super()
    this.step = sampleRate / RATE
    this.at = 0
    this.sum = 0
    this.count = 0
    this.piece = new Int16Array(PIECE)
    this.filled = 0
  }

  process([input]) {
    for (const sample of input[0] ?? []) {
      this.sum += sample
      this.count += 1
      this.at += 1
      if (this.at < this.step) continue
      this.at -= this.step
      const level = Math.max(-1, Math.min(1, this.sum / this.count))
      this.piece[this.filled++] = level * 32767
      this.sum = this.count = 0
      if (this.filled === PIECE) {
        this.port.postMessage(this.piece.buffer, [this.piece.buffer])
        this.piece = new Int16Array(PIECE)
        this.filled = 0
      }
    }
    return true
  }
}

registerProcessor('microphone', Microphone)
