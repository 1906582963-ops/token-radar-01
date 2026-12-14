// One model for Node and the offline page. Rebuild from the sealed inputs before rendering.
;(function () {
  'use strict'
  const clip = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
  const alphabetical = (a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0)
  const bySize = (a, b) => b.tvl_usd - a.tvl_usd || alphabetical(a, b)
  const hasRecord = p => p.symbol != null || p.gecko_id != null || p.mcap_usd > 0
  const excludedCategories = new Set([
    'CEX', 'Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC'
  ])

  // Apply only the watchlist tests available in the snapshot. It has no parentProtocol.
  function launchable(p) {
    return !excludedCategories.has(p.category) &&
      !/\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/.test(p.name) &&
      !/\b(wrapped|staked|staking)\b/i.test(p.name) &&
      !/^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)/i.test(p.name)
  }

  function distribution(peers) {
    const ratios = peers.map(p => p.ratio).sort((a, b) => a - b)
    function quantile(q) {
      const offset = (ratios.length - 1) * q
      const i = Math.floor(offset)
      return ratios[i] + (ratios[Math.ceil(offset)] - ratios[i]) * (offset - i)
    }
    return { count: peers.length, median: quantile(.5), low: quantile(.25), high: quantile(.75) }
  }

  const K = 5
  function valuation(p, same, globalPool) {
    const n = same.length
    const pool = n ? distribution(same) : globalPool
    // Give the global median the weight of five peers. Bound the result after blending.
    const blend = key => n ? (n * pool[key] + K * globalPool[key]) / (n + K) : globalPool[key]
    const effective = blend('median')
    const base = clip(effective, .2, 8)
    const confidence = n >= 5 ? 'High' : n ? 'Medium' : 'Low'
    const growth = 1 + .4 * clip((p.change_7d ?? 0) / 100, -.35, .60)
    const maturity = Math.min(1.6, 1 + .25 * Math.log10(1 + (p.days ?? 0) / 120))
    const size = p.tvl_usd >= 1e9 ? .9 : 1
    const estimate = multiple => Math.round(p.tvl_usd * multiple * growth * maturity * size)
    return {
      pool, effective, base, growth, maturity, size, confidence, sameCount: n,
      implied_value_usd: estimate(base),
      globalOnly: estimate(clip(globalPool.median, .2, 8)),
      // Sensitivity to peer selection, with the same caps as the point estimate.
      low: estimate(clip(blend('low'), .2, 8)),
      high: estimate(clip(blend('high'), .2, 8))
    }
  }

  function buildRadar({ protocols, watchlist, floor_usd, as_of }) {
    const tracked = new Set(watchlist)
    const all = protocols.map(p => ({
      ...p, category: p.category ?? 'Other', watch: tracked.has(p.slug),
      days: p.listed_at ? Math.max(0, (Date.parse(as_of) - Date.parse(p.listed_at)) / 86400000) : null
    }))
    const peers = all.filter(p => p.symbol && p.mcap_usd > 0 && p.tvl_usd > 0)
      .sort((a, b) => b.mcap_usd - a.mcap_usd || bySize(a, b))
      .map((p, i) => ({ ...p, rank: i + 1, ratio: p.mcap_usd / p.tvl_usd }))
    if (!peers.length) throw Error('Missing positive token comparables')
    const globalPool = distribution(peers)
    const groups = new Map()
    for (const p of peers) {
      if (!groups.has(p.category)) groups.set(p.category, [])
      groups.get(p.category).push(p)
    }
    const unrecorded = all.filter(p => !hasRecord(p))
    const watch = unrecorded.filter(p => p.watch)
    if (watch.length !== tracked.size) throw Error('Watchlist and token records disagree')
    const extension = unrecorded.filter(p => !p.watch && launchable(p)).sort(bySize)
    const rows = watch.concat(extension).map(p => {
      const same = groups.get(p.category) || []
      const plan = globalThis.farmPlan(p)
      return {
        ...p, below: p.tvl_usd < floor_usd,
        ...valuation(p, same, globalPool), plan, farm_steps: plan.steps.map(s => s.text)
      }
    }).sort((a, b) => b.implied_value_usd - a.implied_value_usd || bySize(a, b))
      .map((p, i) => ({ ...p, rank: i + 1 }))
    return { rows, peers, groups, globalPool, unrecorded: unrecorded.length }
  }

  function boardRows(rows) {
    return rows.map(({ rank, slug, name, implied_value_usd, farm_steps, sameCount, confidence }) =>
      ({ rank, slug, name, implied_value_usd, farm_steps, peer_count: sameCount, confidence }))
  }
  globalThis.radar = { buildRadar, boardRows, K }
})()
