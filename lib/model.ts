import assert from 'node:assert/strict'
import '../dashboard/plans.js'
import '../dashboard/radar.js'

interface Snapshot {
  protocols: { slug: string, name: string }[]
  watchlist: string[]
  floor_usd: number
  as_of: string
}
interface Row {
  slug: string
  name: string
  rank: number
  implied_value_usd: number
  peer_count: number
  confidence: 'High' | 'Medium' | 'Low'
  farm_steps: string[]
}

type Valuation = Omit<Row, 'peer_count'> & { sameCount: number }
const model = (globalThis as typeof globalThis & {
  radar: {
    buildRadar(s: Snapshot): { rows: Valuation[] }
    boardRows(rows: Valuation[]): Row[]
  }
}).radar

export function compileBoard(snapshot: Snapshot): Row[] {
  const rows = model.boardRows(model.buildRadar(snapshot).rows)
  const names = new Map(snapshot.protocols.map(p => [p.slug, p.name]))
  const used = new Set<string>()
  assert(rows.length >= 100 && rows.length <= 4000)
  let previous = 100_000_000_000_000
  for (const [i, row] of rows.entries()) {
    const { slug, rank, name, implied_value_usd: value, farm_steps } = row
    assert(!used.has(slug) && names.get(slug) === name && name.trim(), slug)
    used.add(slug)
    assert(rank === i + 1 && Number.isSafeInteger(value) && value > 0 && value <= previous, slug)
    previous = value
    assert(Number.isInteger(row.peer_count) && row.peer_count >= 0, slug)
    assert.equal(row.confidence, row.peer_count >= 5 ? 'High' : row.peer_count ? 'Medium' : 'Low', slug)
    assert(farm_steps.length >= 4 && farm_steps.length <= 6, slug)
    for (const step of farm_steps) {
      assert(step.trim().length >= 20 && step.trim().length <= 600, slug)
    }
  }
  assert(rows[0].implied_value_usd > previous)
  for (const slug of snapshot.watchlist) assert(used.has(slug), slug)
  return rows
}
