import { expect, type Page } from '@playwright/test'

// Inspect geometry returned with the actual bitmap. The four crossbars are sampled from its pixels.
export async function inspectImage(page: Page) {
  return page.evaluate(async () => {
    const image = document.querySelector<HTMLImageElement>('.scene-image[aria-busy="false"]')
    if (!image) return { lines: 0, dots: 0, lamps: 0, crossbars: 0, png: '' }
    await image.decode()
    type Point = { x: number; y: number }
    const regions: { kind: string; at: Point; end?: Point }[] = JSON.parse(image.dataset.geometry!)
    const guides = regions.filter(r => r.kind === 'guide' && r.end)
    let crossbars = 0
    if (guides.length >= 2) {
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth; canvas.height = image.naturalHeight
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, 0, 0)
      const plane = image.closest('.scene')!.getBoundingClientRect()
      const ratio = image.closest('.editor') ? canvas.width / plane.width : canvas.width / Number(image.dataset.referenceWidth)
      for (const t of [.16, .48, .72, .9]) {
        const [a,b] = guides.map(g => ({ x: g.at.x * (1-t) + g.end!.x*t, y: g.at.y*(1-t) + g.end!.y*t }))
        const pixels = ctx.getImageData(Math.round((a.x+b.x)*ratio/2)-1, Math.round((a.y+b.y)*ratio/2)-1, 3, 3).data
        if (pixels.some((v,i) => i%4 === 3 && v > 0)) crossbars++
      }
    }
    return { lines: guides.length, crossbars, dots: regions.filter(r => r.kind === 'guide' && !r.end).length,
      lamps: regions.filter(r => r.kind === 'assist').length, png: image.src }
  })
}
export async function expectDrawing(page: Page, field: 'lines' | 'dots' | 'lamps' | 'crossbars', count: number) {
  await expect.poll(async () => (await inspectImage(page))[field]).toBe(count)
}
