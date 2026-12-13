import { cpSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { compileBoard } from './lib/model.ts'
import { buildDossier } from './vendor/makefun-board.ts'

const { values } = parseArgs({
  options: {
    input: { type: 'string', default: '/input/snapshot.json' },
    output: { type: 'string', default: process.env.MAKEFUN_OUTPUT_DIR || '/output' },
    preview: { type: 'boolean', default: false }
  }
})
const path = resolve(values.input)
const file = statSync(path).isDirectory() ? join(path, 'snapshot.json') : path
const snapshot = JSON.parse(readFileSync(file, 'utf8'))
const rows = compileBoard(snapshot)
const board = JSON.stringify({ rows }) + '\n'
if (Buffer.byteLength(board) > 8 * 1024 ** 2) throw Error('Board exceeds 8 MiB')
const out = resolve(values.output)
if (out === import.meta.dirname) throw Error('Choose a separate output directory')
mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'board.json'), board)
writeFileSync(join(out, 'data.js'), 'window.input = ' + JSON.stringify({ snapshot, rows }) + '\n')
cpSync(join(import.meta.dirname, 'dashboard'), join(out, 'dashboard'), { recursive: true })
console.log(rows.length, 'ranked protocols in', out)

if (!values.preview) {
  const shots = readdirSync(join(import.meta.dirname, 'screenshots'))
  if (shots.length < 3) throw Error('Capture the three views with --preview first')
  cpSync(join(import.meta.dirname, 'screenshots'), join(out, 'screenshots'), { recursive: true })
  const dossier = buildDossier(out, {
    text_max_bytes: 65536,
    screenshots: { max: 4, max_bytes: 524288 },
    dashboard: { max_files: 400, max_bytes: 4194304 }
  })
  const text = JSON.parse(Buffer.from(dossier).toString('utf8')).text
  if (text.includes('[Cut at ')) throw Error('Dashboard source would be truncated')
  writeFileSync(join(out, 'dossier.json'), dossier)
  console.log(dossier.byteLength, 'bytes in dossier')
}
