// Clean single-file parser: reads two XLSX files and the RTF and writes normalized JSON outputs.
const fs = require('fs')
const path = require('path')
const xlsx = require('xlsx')

const projectRoot = path.resolve(__dirname, '..')
const files = {
  tiRef: path.join(projectRoot, 'TI4 Reference.xlsx'),
  cheat: path.join(projectRoot, "TI_4 Evernoob's Super Cheat Sheet 1.6.xlsx"),
  rtf: path.join(projectRoot, 'TI-4 Race Summaries.rtf')
}

function safeReadFile(p) {
  try { return fs.readFileSync(p) }
  catch (e) { return null }
}

function normalizeKey(k){
  if(!k) return k
  return k.toString().trim().toLowerCase().replace(/\s+/g,' ').replace(/[^a-z0-9 ]/g,'')
}

function findBestField(row){
  const map = {}
  Object.keys(row).forEach(k=>{
    const nk = normalizeKey(k)
    const v = row[k]
    if(/^(unit|ship|type|name)$/.test(nk)) map.name = v
    else if(/^(attack|atk|primary|primary roll|combat attack)$/.test(nk)) map.attack = v
    else if(/^(defense|def|defend|secondary|defense roll|combat defense)$/.test(nk)) map.defense = v
    else if(/^(hp|hits|sustain|sustain damage|hps?)$/.test(nk)) map.hp = v
    else if(/^(cost|price|resource|pips?)$/.test(nk)) map.cost = v
    else if(/^(capacity|cap|carcap|fighter capacity)$/.test(nk)) map.capacity = v
    else if(/^(notes|ability|abilities|special)$/.test(nk)) map.notes = v
  })
  return map
}

function parseWorkbook(p){
  const buf = safeReadFile(p)
  if(!buf) return null
  const wb = xlsx.read(buf, {type:'buffer'})
  const out = { file: path.basename(p), sheets: {} }
  wb.SheetNames.forEach(name => {
    const sheet = wb.Sheets[name]
    const rows = xlsx.utils.sheet_to_json(sheet, {defval: null})
    out.sheets[name] = rows
  })
  return out
}

function mapUnitsFromWorkbook(parsed){
  const units = []
  Object.keys(parsed.sheets).forEach(sheetName => {
    const rows = parsed.sheets[sheetName]
    rows.forEach(row => {
      const mapped = findBestField(row)
      if(mapped.name){
        const unit = {
          name: mapped.name,
          attack: mapped.attack != null ? Number(mapped.attack) : null,
          defense: mapped.defense != null ? Number(mapped.defense) : null,
          hp: mapped.hp != null ? Number(mapped.hp) : null,
          cost: mapped.cost != null ? Number(mapped.cost) : null,
          capacity: mapped.capacity != null ? Number(mapped.capacity) : null,
          notes: mapped.notes || null,
          sourceSheet: sheetName
        }
        units.push(unit)
      }
    })
  })
  return units
}

function extractRulesFromRtf(buf){
  if(!buf) return { raw: null, keywords: [] }
  const text = buf.toString('utf8')
  // crude RTF to plaintext: remove braces and backslash-words
  const stripped = text.replace(/\\'[0-9a-fA-F]{2}/g,'')
    .replace(/\\[a-zA-Z]+-?[0-9]?[:]?/g,'')
    .replace(/[{}]/g,'')
    .replace(/\r\n|\r|\n/g,'\n')
  const lower = stripped.toLowerCase()
  const keywords = []
  const lookFor = ['sustain','sustain damage','fragile','anti-fighter','anti fighter','capacity','flagship','bombard','retreat','sustain-dmg','9','10','primary','secondary','anti-fighter barrage']
  lookFor.forEach(k=>{ if(lower.indexOf(k) !== -1) keywords.push(k) })
  return { raw: stripped, keywords }
}

function ensureDir(p){ if(!fs.existsSync(p)) fs.mkdirSync(p, {recursive:true}) }

async function main(){
  console.log('Parsing spreadsheets and RTF...')
  const outDir = path.join(projectRoot, 'src','battle','generated')
  ensureDir(outDir)

  const refParsed = parseWorkbook(files.tiRef)
  if(refParsed){
    const units = mapUnitsFromWorkbook(refParsed)
    fs.writeFileSync(path.join(outDir,'units_from_TI_Reference.json'), JSON.stringify({meta:refParsed.file, units}, null, 2))
    console.log('Wrote units_from_TI_Reference.json', units.length, 'rows')
  } else console.warn('TI Reference.xlsx not found or unreadable')

  const cheatParsed = parseWorkbook(files.cheat)
  if(cheatParsed){
    const units2 = mapUnitsFromWorkbook(cheatParsed)
    fs.writeFileSync(path.join(outDir,'units_from_CheatSheet.json'), JSON.stringify({meta:cheatParsed.file, units:units2}, null, 2))
    console.log('Wrote units_from_CheatSheet.json', units2.length, 'rows')
  } else console.warn('Cheat sheet XLSX not found or unreadable')

  const rtfBuf = safeReadFile(files.rtf)
  const rtfRules = extractRulesFromRtf(rtfBuf)
  fs.writeFileSync(path.join(outDir,'rtf_extracted.json'), JSON.stringify(rtfRules, null, 2))
  console.log('Wrote rtf_extracted.json with', rtfRules.keywords.length, 'keywords')

  console.log('Parsing complete. Check src/battle/generated/')
}

main().catch(e=>{ console.error(e); process.exit(1) })
