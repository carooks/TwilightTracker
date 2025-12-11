const { Jimp } = require('jimp')
const path = require('path')
const fs = require('fs')

async function main() {
  const src = path.join(__dirname, '..', 'src', 'assets', 'ti-sheet.jpg')
  const outDir = path.join(__dirname, '..', 'src', 'assets', 'ships')
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true })

  const img = await Jimp.read(src)
  const w = img.bitmap.width
  const h = img.bitmap.height

  // assume 3 columns, 1 row
  const cols = 3
  const rows = 1
  const tileW = Math.floor(w / cols)
  const tileH = Math.floor(h / rows)

  let index = 0
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const crop = img.clone().crop({ x: x * tileW, y: y * tileH, w: tileW, h: tileH })
      const outPath = path.join(outDir, `ship-${index + 1}.png`)
      await crop.write(outPath)
      console.log('Wrote', outPath)
      index++
    }
  }
  console.log('Done slicing', w, 'x', h, 'into', index, 'tiles of', tileW, 'x', tileH)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
