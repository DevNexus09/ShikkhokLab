/** A photographed answer sheet as a tiny SVG data URL: paper, corner markers, ruled answers, roll. */
function sampleSheet(roll: number): string {
  const tilt = ((roll * 37) % 7) - 3 // -3..3 degrees, deterministic per roll
  const rows = Array.from({ length: 10 }, (_, i) => {
    const y = 78 + i * 19
    const w = 40 + ((roll * (i + 3)) % 60)
    return `<rect x='30' y='${y}' width='${w}' height='3' fill='#9ca3af'/><rect x='140' y='${y - 6}' width='40' height='13' fill='none' stroke='#111' stroke-width='1.5'/>`
  }).join('')
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 320'><rect width='240' height='320' fill='#c9b79c'/><g transform='rotate(${tilt} 120 160)'><rect x='15' y='12' width='210' height='296' fill='#fbfaf6'/><rect x='22' y='19' width='12' height='12'/><rect x='206' y='19' width='12' height='12'/><rect x='22' y='289' width='12' height='12'/><rect x='206' y='289' width='12' height='12'/><text x='120' y='48' font-family='sans-serif' font-size='13' text-anchor='middle' fill='#111'>Roll ${roll}</text>${rows}</g></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export const sampleBatch = (count = 40) =>
  Array.from({ length: count }, (_, i) => ({
    id: `sample-${i + 1}`,
    url: sampleSheet(i + 1),
    name: `Sheet, roll ${i + 1}`,
  }))
