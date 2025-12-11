const fs = require('fs')
const path = require('path')
const xlsx = require('xlsx')

const projectRoot = path.resolve(__dirname, '..')
const cheatPath = path.join(projectRoot, "TI_4 Evernoob's Super Cheat Sheet 1.6.xlsx")
const refPath = path.join(projectRoot, 'TI4 Reference.xlsx')
const outDir = path.join(projectRoot, 'src', 'battle', 'generated')
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true })

function extractUnitsFromTextBlock(text, sheetName) {
  const units = []
  if (typeof text !== 'string') return units
  if (!/Cost:\s*\d+/i.test(text) || !/Combat:\s*\d+/i.test(text)) return units
  const lines = text.split(/\n+/).map(s => s.trim()).filter(Boolean)
  if (lines.length === 0) return units
  const rawNameLine = lines[0]
  const name = rawNameLine.replace(/:.*/, '').trim()
  if (!name) return units
  const cost = parseNumber(text.match(/Cost:\s*([0-9]+)/i)?.[1])
  const attack = parseNumber(text.match(/Combat:\s*([0-9]+)/i)?.[1])
  const capacity = parseNumber(text.match(/Capacity:\s*([0-9]+)/i)?.[1])
  const move = parseNumber(text.match(/Move:\s*([0-9]+)/i)?.[1])
  let notes = []
  if (/Sustain Damage/i.test(text)) notes.push('Sustain Damage')
  if (/BOMBARDMENT\s*([0-9]+)/i.test(text)) notes.push('Bombardment ' + RegExp.$1)
  if (/ANTI-FIGHTER BARRAGE\s*([0-9]+)/i.test(text)) notes.push('Anti-fighter barrage ' + RegExp.$1)
  if (/Planetary Shield/i.test(text)) notes.push('Planetary Shield')
  if (/SPACE CANNON\s*([0-9]+)/i.test(text)) notes.push('Space cannon ' + RegExp.$1)
  const unit = {
    name,
    attack,
    defense: null,
    hp: /Sustain Damage/i.test(text) ? 2 : 1,
    cost,
    capacity,
    move,
    notes: notes.length ? notes.join('; ') : null,
    sourceSheet: sheetName
  }
  units.push(unit)
  return units
}

function normalizeHeader(h) {
  if (h == null) return ''
  return String(h).trim().toLowerCase().replace(/\s+/g, ' ').replace(/[^a-z0-9 ]/g, '')
}

function parseNumber(v) {
  if (v == null) return null
  const s = String(v).trim()
  // try direct number
  const m = s.match(/[-+]?[0-9]+(\.[0-9]+)?/)
  if (m) return Number(m[0])
  return null
}

function detectHeaderRow(rows) {
  // rows: array of arrays
  for (let i = 0; i < Math.min(3, rows.length); i++) {
    const r = rows[i]
    // consider header row if it has any string-like cells and at least one cell matching known header keywords
    const joined = r.map(c => String(c || '').toLowerCase()).join(' ')
    if (/name|unit|ship|attack|atk|defense|def|hp|hits|cost|capacity|cap/.test(joined)) return i
  }
  // fallback: first row
  return 0
}

function mapHeaders(headerRow) {
  const map = {}
  headerRow.forEach((h, idx) => {
    const nh = normalizeHeader(h)
    if (/^(name|unit|ship|type)$/.test(nh)) map.name = idx
    else if(/^(attack|atk|primary|primaryroll|attackroll|attack value)$/.test(nh)) map.attack = idx
    else if(/^(defense|def|secondary|defenseroll|defenserollvalue)$/.test(nh)) map.defense = idx
    else if(/^(hp|hits|sustain|sustaindamage)$/.test(nh)) map.hp = idx
    else if(/^(cost|price|resource)$/.test(nh)) map.cost = idx
    else if(/^(capacity|cap|fightercapacity|carcap)$/.test(nh)) map.capacity = idx
    else if(/^(notes|ability|abilities|special)$/.test(nh)) map.notes = idx
  })
  return map
}

function processSheet(sheetName, sheet) {
  const rows = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: null })
  if (!rows || rows.length === 0) return null
  const headerIdx = detectHeaderRow(rows)
  const headerRow = rows[headerIdx]
  const mapping = mapHeaders(headerRow)
  // if no name column, skip
  if (mapping.name == null) return null
  const units = []
  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r]
    const rawName = row[mapping.name]
    if (!rawName) continue
    const name = String(rawName).trim()
    if (name.length === 0) continue
    // skip obvious non-unit rows
    if (/^(directive|law|agenda|note|notes|sheet|title)$/i.test(name)) continue

    const attack = mapping.attack != null ? parseNumber(row[mapping.attack]) : null
    const defense = mapping.defense != null ? parseNumber(row[mapping.defense]) : null
    const hp = mapping.hp != null ? parseNumber(row[mapping.hp]) : null
    const cost = mapping.cost != null ? parseNumber(row[mapping.cost]) : null
    const capacity = mapping.capacity != null ? parseNumber(row[mapping.capacity]) : null
    const notes = mapping.notes != null ? row[mapping.notes] : null

    units.push({ name, attack, defense, hp, cost, capacity, notes, sourceSheet: sheetName })
  }
  return { sheetName, headerRow, mapping, units }
}

function processTechSheet(sheetName, sheet) {
  const rows = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: null })
  const units = []
  rows.forEach(row => {
    row.forEach(cell => {
      const extracted = extractUnitsFromTextBlock(cell, sheetName)
      if (extracted.length) units.push(...extracted)
    })
  })
  return { sheetName, headerRow: null, mapping: null, units }
}

function isLikelyUnit(u) {
  if (!u || !u.name) return false
  const name = String(u.name).toLowerCase()
  // hard include if the name contains common TI unit terms
  if (/(fighter|destroyer|cruiser|carrier|dreadnought|warsun|war sun|flagship|mech|infantry|pds|space dock|spacedock|sustain)/.test(name)) return true
  // exclude obvious non-units
  if (/(agenda|law|directive|planet|explore|relic|objective|strategy card|action card|rider|technology)/.test(name)) return false
  // include if it has numeric attack or defense
  if (u.attack != null || u.defense != null) return true
  return false
}

function scanWorkbook(p) {
  if (!fs.existsSync(p)) return []
  const wb = xlsx.readFile(p)
  const results = []
  wb.SheetNames.forEach((n) => {
    try {
      const sheet = wb.Sheets[n]
      const res = n.startsWith('Technology') ? processTechSheet(n, sheet) : processSheet(n, sheet)
      if (res && res.units && res.units.length) results.push(res)
    } catch (e) {
      console.error('Error processing sheet', n, e && e.message)
    }
  })
  return results
}

function dedupeUnits(list) {
  const map = new Map()
  list.forEach(u => {
    if (!u || !u.name) return
    const key = String(u.name).toLowerCase()
    if (!map.has(key)) map.set(key, u)
    else {
      // merge fields if missing
      const ex = map.get(key)
      if (!ex) {
        map.set(key, u)
        return
      }
      ;['attack','defense','hp','cost','capacity','notes'].forEach(f => {
        if (ex && (ex[f] == null || ex[f] === '') && (u[f] != null)) ex[f] = u[f]
      })
    }
  })
  return Array.from(map.values())
}

function main() {
  console.log('Scanning cheat sheet...')
  const cheatResults = scanWorkbook(cheatPath)
  console.log('Found', cheatResults.length, 'candidate sheets in cheat sheet')
  console.log('Scanning TI reference...')
  const refResults = scanWorkbook(refPath)
  console.log('Found', refResults.length, 'candidate sheets in TI reference')

  const combined = []
  cheatResults.forEach(s => combined.push(...s.units))
  refResults.forEach(s => combined.push(...s.units))

  const filtered = combined.filter(isLikelyUnit)

  const cleaned = dedupeUnits(filtered)
    try {
      fs.writeFileSync(path.join(outDir, 'units_clean.json'), JSON.stringify({ count: cleaned.length, units: cleaned }, null, 2))
      // also write a short report of sheets
      const report = { cheatSheets: cheatResults.map(s => ({ sheet: s.sheetName, rows: s.units.length })), refSheets: refResults.map(s => ({ sheet: s.sheetName, rows: s.units.length })) }
      fs.writeFileSync(path.join(outDir, 'parse_report.json'), JSON.stringify(report, null, 2))
      console.log('Wrote units_clean.json and parse_report.json')
    } catch (e) {
      console.error('Failed writing outputs', e && e.message)
    }
}

main()
