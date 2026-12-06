import type { JobShareCardData } from "./jobShareCard"

export async function renderJobShareCard(card: JobShareCardData): Promise<Blob> {
  const canvas = document.createElement("canvas")
  canvas.width = 1080
  canvas.height = 1080
  const drawingContext = canvas.getContext("2d")
  if (!drawingContext) throw new Error("Could not create a canvas context")
  const context = drawingContext

  const ink = "#16142a"
  const muted = "#53536c"
  const accent = "#6539d4"

  function panel(x: number, y: number, width: number, height: number, radius: number, fill: string) {
    context.beginPath()
    context.roundRect(x, y, width, height, radius)
    context.fillStyle = fill
    context.fill()
  }

  function label(value: string, x: number, y: number, size: number, weight: number, color: string, maxWidth: number) {
    context.fillStyle = color
    context.font = `${weight} ${size}px system-ui, sans-serif`
    context.fillText(value, x, y, maxWidth)
  }

  const background = context.createLinearGradient(0, 0, 1080, 1080)
  background.addColorStop(0, "#e9e0ff")
  background.addColorStop(1, "#e9f4ff")
  context.fillStyle = background
  context.fillRect(0, 0, 1080, 1080)
  panel(44, 44, 992, 992, 50, "#ffffff")
  panel(98, 103, 46, 10, 5, accent)
  label("ApproxMate", 160, 121, 34, 750, ink, 270)
  context.textAlign = "right"
  label("Job X-Ray", 982, 121, 31, 650, accent, 250)
  context.textAlign = "left"

  panel(98, 174, 884, 380, 34, "#f5f0ff")
  label(card.heading, 146, 247, 41, 700, ink, 788)
  const score = String(card.score)
  label(score, 138, 418, 170, 750, ink, 370)
  const scoreEnd = 138 + context.measureText(score).width
  label("/ 100", scoreEnd + 24, 412, 54, 600, muted, 175)
  context.textAlign = "right"
  label(card.rating, 934, 412, 39, 700, accent, 345)
  context.textAlign = "left"
  label(card.description, 146, 503, 28, 500, muted, 788)

  card.rows.forEach(({ label: name, status, text }, index) => {
    const y = 583 + index * 105
    const indicator = status === "present" ? "#237063" : accent
    panel(98, y, 884, 87, 24, "#f6f6fb")
    panel(133, y + 37, 13, 13, 6.5, indicator)
    label(name, 169, y + 55, 32, 650, ink, 393)
    context.textAlign = "right"
    label(text, 948, y + 54, 29, 550, status === "present" ? indicator : muted, 364)
    context.textAlign = "left"
  })

  label(card.url, 98, 978, 31, 650, accent, 884)
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error("Could not export the PNG"))
    }, "image/png")
  })
}
