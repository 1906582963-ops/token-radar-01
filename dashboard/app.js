;(function () {
  'use strict'
  const $ = selector => document.querySelector(selector)
  const { snapshot, rows: published } = window.input
  const { rows, peers, groups, globalPool, unrecorded } = radar.buildRadar(snapshot)
  const { K } = radar
  // Check ranks, integer dollars and every plan line against the exact board sent to disk.
  if (JSON.stringify(radar.boardRows(rows)) !== JSON.stringify(published)) {
    $('#notice').hidden = false
    $('#notice').textContent = 'Board and snapshot differ. Rebuild the output with main.ts.'
    return
  }
  const watch = rows.filter(p => p.watch)
  const early = rows.filter(p => p.below)
  const aboveFloor = rows.filter(p => !p.watch && !p.below)
  const all = rows.concat(peers)
  const bySlug = new Map(all.map(p => [p.slug, p]))
  const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;')
  const usd = n => '$' + n.toLocaleString('en-US')
  const ratio = (x, digits = 3) => x.toFixed(digits) + '×'
  const pct = (x, precision = 2) => x == null ? '—' : (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(precision) + '%'
  const age = p => p.days == null ? '—' : p.days.toLocaleString('en-US') + 'd'
  const price = n => '<span title="' + usd(n) + '">' + compact(n) + '</span>'
  function compact(n) {
    for (const [scale, suffix] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) {
      if (n >= scale) return '$' + (n / scale).toFixed(2) + suffix
    }
    return usd(n)
  }
  const floor = compact(snapshot.floor_usd).replace('.00', '')
  const day = new Date(snapshot.as_of).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
  })
  $('#date').textContent = day + ' UTC'
  $('#pre b').textContent = rows.length
  $('#peers b').textContent = peers.length
  $('#coverage').innerHTML = '<i class="diamond"></i> Watchlist <b>' + watch.length + ' / ' +
    snapshot.watchlist.length + '</b><span>Below ' + floor + ' TVL <b>' + early.length + '</b></span>'
  $('#early').textContent = 'Below ' + floor
  $('#exclusions').textContent = 'The watchlist category and name rules screen out ' + (unrecorded - rows.length) +
    ' records, including exchanges, bridges, wrapped or staked products and versioned names.'
  $('#source').textContent = 'DefiLlama · ' + day + ' UTC · ' + snapshot.protocols.length +
    ' protocols. The base blends the category and global market cap / TVL medians with weights n and ' + K +
    '. Confidence reflects the number of priced category peers only.'

  const drawer = $('#drawer')
  const keys = ['mode', 'scope', 'category', 'chain', 'q', 'sort', 'dir', 'slug', 'view']
  let state, live, visible, stack = []
  function options(id, label, list) {
    const el = $('#' + id)
    el.replaceChildren(new Option(label, ''))
    for (const value of [...new Set(list)].sort()) el.add(new Option(value, value))
    el.value = state[id]
    if (!el.value) state[id] = ''
  }
  function mode() {
    live = state.mode === 'peers'
    if (live) state.scope = state.view = ''
    const source = live ? peers : rows
    options('category', 'All categories', source.map(p => p.category))
    options('chain', 'All chains', source.flatMap(p => p.chains))
    $('#quick').hidden = live
    $('#exclusions').hidden = live
    $('#q').value = state.q
    $('#pre').setAttribute('aria-pressed', !live)
    $('#peers').setAttribute('aria-pressed', live)
  }
  function sync() {
    const params = new URLSearchParams()
    for (const k of keys) if (state[k]) params.set(k, state[k])
    const url = new URL(location.href)
    url.search = params.toString()
    url.hash = ''
    try { history.replaceState(null, '', url.href) }
    catch { location.replace('#?' + params) }
  }
  function load() {
    const params = new URLSearchParams(location.hash.startsWith('#?') ? location.hash.slice(1) : location.search)
    state = Object.fromEntries(keys.map(k => [k, params.get(k) || '']))
    if (bySlug.get(state.slug)?.ratio && !params.has('mode')) state.mode = 'peers'
    mode()
    render()
    if (state.slug) openReport(state.slug)
  }

  function applyFilters(source) {
    const terms = state.q.toLowerCase().trim().split(/\s+/)
    return source.filter(p => (!state.category || p.category === state.category) &&
      (!state.chain || p.chains.includes(state.chain)) &&
      (state.scope !== 'watch' || p.watch) && (state.scope !== 'early' || p.below) &&
      terms.every(t => [p.name, p.slug, p.symbol || ''].join(' ').toLowerCase().includes(t)))
  }
  function columns() {
    if (state.view === 'farm') return [
      ['rank', 'Rank'], ['name', 'Protocol'], ['chains', 'Plan chain'], ['limit', 'Budget'],
      ['steps', 'Steps'], ['minutes', 'Active'], ['gas', 'Gas est.'], ['sameCount', 'Confidence'], ['implied_value_usd', 'Implied value']
    ]
    return [
      ['rank', 'Rank'], ['name', 'Protocol'], ['category', 'Category'], ['chains', 'Chains'],
      ['tvl_usd', 'TVL'], ['change_7d', '7d TVL'], ['days', 'Tracked'],
      ...(live ? [['ratio', 'Cap/TVL'], ['mcap_usd', 'Market cap']] : [['sameCount', 'Confidence'], ['implied_value_usd', 'Implied value']])
    ]
  }
  function sortResults(key, desc) {
    const read = p => {
      if (key === 'chains') return state.view !== 'farm' && state.chain || p.chains[0]
      if (key === 'gas') return Number(p.plan.gasTotal)
      if (key === 'steps') return p.farm_steps.length
      if (key === 'minutes' || key === 'limit') return p.plan[key]
      return p[key]
    }
    visible.sort((a, b) => {
      const x = read(a), y = read(b)
      if (x == null || y == null) return (x == null) - (y == null) || a.rank - b.rank
      const diff = typeof x === 'string' ? x.localeCompare(y, 'en') : x - y
      return (desc ? -diff : diff) || a.rank - b.rank
    })
  }
  function rowHTML(p) {
    const evidence = live ? '' : '<td class="evidence" title="Priced category peers: ' + p.sameCount +
      '"><span>' + p.confidence + '</span> n=' + p.sameCount + '</td>'
    const more = p.chains.length - 1
    const flag = p.watch ? '<i title="Watchlist" class="diamond"></i>' : ''
    const token = live ? ' <small>' + esc(p.symbol) + '</small>' : ''
    const first = '<tr data-slug="' + esc(p.slug) + '">' +
      '<td>' + p.rank + '</td><td><button title="' + esc(p.name) + '">' + flag + esc(p.name) + token + '</button></td>'
    if (state.view === 'farm') {
      const f = p.plan
      return first + '<td>' + esc(f.chain) + '</td><td>' + f.cap + '</td><td>' + f.steps.length +
        '</td><td>' + f.minutes + ' min</td><td>$' + f.gasTotal + '</td>' + evidence + '<td>' + price(p.implied_value_usd) + '</td></tr>'
    }
    return first + '<td title="' + esc(p.category) + '">' + esc(p.category) + '</td>' +
      '<td title="' + esc(p.chains.join(', ')) + '">' + esc(state.chain || p.chains[0] || '—') +
      (more > 0 ? ' <small>+' + more + '</small>' : '') + '</td>' +
      '<td>' + price(p.tvl_usd) + '</td><td class="' + (p.change_7d > 0 ? 'up' : '') + '">' + pct(p.change_7d) +
      '</td><td title="' + (p.listed_at || 'Listing date unavailable') + '">' + age(p) + '</td>' +
      (live ? '<td>' + ratio(p.ratio) + '</td>' : evidence) +
      '<td>' + price(live ? p.mcap_usd : p.implied_value_usd) + '</td></tr>'
  }
  function leaders(filtered) {
    // Keep the official cohort visible next to the broad product screen.
    const focus = !live && !filtered && !state.view
    const top = (focus ? watch : visible.slice().sort((a, b) => a.rank - b.rank)).slice(0, 15)
    const field = live ? 'mcap_usd' : 'implied_value_usd'
    $('#chartTitle').textContent = focus ? 'Watchlist leaders' : live ? 'Token leaders' :
      (state.category || (state.scope === 'watch' ? 'Watchlist' : 'Value')) + ' leaders'
    $('#chartNote').textContent = top.length ?
      'Top ' + top.length + ' by ' + (live ? 'market cap' : 'implied value') + ' · USD' : 'No matching protocols'
    $('#bars').innerHTML = top.map(p => {
      const share = p[field] / top[0][field] * 100
      return '<button data-slug="' + esc(p.slug) + '" title="' + esc(p.name) + ' · ' + usd(p[field]) + '">' +
        '<span>' + esc(p.name) + '</span><b>' + compact(p[field]) + '</b>' +
        '<svg width="100%" height="6" aria-hidden="true"><rect width="' + share + '%" height="6"/></svg></button>'
    }).join('')
    $('#chartFoot').textContent = focus ? 'Beyond the official watchlist, ' + early.length + ' candidates fall below ' +
      floor + ' TVL and ' + aboveFloor.length + ' meet or exceed it. Parent relationships are unavailable in this snapshot.' :
      'Ranks stay global when you filter. Select a protocol for its inputs and peers.'
    if (!live && state.category && top.length) {
      const p = top[0]
      $('#chartFoot').innerHTML = '<b>' + p.sameCount + ' priced ' + esc(p.category) +
        (p.sameCount === 1 ? ' peer' : ' peers') + '</b><br>' +
        (p.sameCount ? 'Category' : 'Global') + ' median ' + ratio(p.pool.median, 4) + '<br>' +
        'Blended ' + ratio(p.effective, 4) + ' · base ' + ratio(p.base, 4) +
        (p.sameCount ? '<br><button data-category-peers>Inspect token peers ↗</button>' : '')
    }
  }
  function render() {
    const source = live ? peers : rows
    visible = applyFilters(source)
    const cols = columns()
    const sort = cols.some(([k]) => k === state.sort) ? state.sort : cols.at(-1)[0]
    const desc = state.dir !== 'asc'
    sortResults(sort, desc)
    const order = $('#order')
    order.replaceChildren()
    for (const [key, label] of cols) {
      for (const dir of ['asc', 'desc']) order.add(new Option('Sort by ' + label + (dir === 'asc' ? ' ↑' : ' ↓'), key + '/' + dir))
    }
    order.value = sort + (desc ? '/desc' : '/asc')
    $('#board thead').innerHTML = '<tr>' + cols.map(([key, label]) =>
      '<th aria-sort="' + (key !== sort ? 'none' : desc ? 'descending' : 'ascending') +
      '"><button data-sort="' + key + '">' + label + (key === sort ? (desc ? ' ↓' : ' ↑') : '') +
      '</button></th>').join('') + '</tr>'
    $('#board tbody').innerHTML = visible.map(rowHTML).join('')
    $('#board').classList.toggle('live', live)
    $('#board').classList.toggle('farm', state.view === 'farm')
    $('#compare').setAttribute('aria-pressed', state.view === 'farm')
    for (const [i, [, label]] of cols.entries()) {
      if (i < 2 || i === cols.length - 1) continue
      for (const cell of document.querySelectorAll('#board td:nth-child(' + (i + 1) + ')')) cell.dataset.label = label
    }
    $('.grid').scrollTop = 0
    $('#empty').hidden = !!visible.length
    $('#count').textContent = visible.length + ' of ' + source.length + (live ? ' peers' : ' ranked')
    if (!live && visible.length) $('#count').innerHTML += '<span>Confidence by priced peers · High ≥5 · Medium 1–4 · Low 0</span>'
    $('#scope').textContent = live ? 'Token symbol and positive market cap recorded' :
      state.view === 'farm' ? 'First chain · estimates exclude waits and service fees' :
      'No token recorded · tracking age from first listing'
    for (const b of document.querySelectorAll('[data-scope]')) {
      b.setAttribute('aria-pressed', b.dataset.scope === state.scope)
    }
    const filtered = state.scope || state.chain || state.category || state.q
    $('.reset').disabled = !(filtered || state.sort || state.view)
    leaders(filtered)
  }

  function peerNote(p) {
    const n = p.sameCount
    const intro = '<b>' + p.confidence + ' confidence</b> · ' + n + ' priced category ' + (n === 1 ? 'peer' : 'peers')
    const global = ratio(globalPool.median, 4)
    if (!n) return intro + '. The base uses the global median of ' + global + ' across ' + globalPool.count + ' peers.'
    const bound = p.base === p.effective ? '' : ' (bounded to ' + ratio(p.base, 4) + ')'
    return intro + '. Median weights are ' + n + '/' + (n + K) +
      ' category and ' + K + '/' + (n + K) + ' global.' +
      '<span class="formula">(' + n + ' × ' + ratio(p.pool.median, 4) + ' + ' + K + ' × ' + global +
      ') / ' + (n + K) + ' ≈ ' + ratio(p.effective, 4) + bound + '</span>' +
      (n < 5 ? 'With the global median alone, the same inputs imply <b>' + compact(p.globalOnly) + '</b>.' : '')
  }
  function breakdown(p) {
    const lines = [
      ['TVL', usd(p.tvl_usd)], ['Base cap / TVL', ratio(p.base, 4)],
      ['7d growth', ratio(p.growth, 4)], ['Maturity', ratio(p.maturity, 4)], ['Scale', ratio(p.size, 2)]
    ]
    const baseline = Math.round(p.tvl_usd * p.base)
    const afterGrowth = Math.round(p.tvl_usd * p.base * p.growth)
    const beforeScale = Math.round(p.tvl_usd * p.base * p.growth * p.maturity)
    const delta = n => (n < 0 ? '−' : '+') + compact(Math.abs(n))
    return '<div class="equation">' + lines.map(([label, value]) =>
      '<div><small>' + label + '</small><b>' + value + '</b></div>').join('') + '</div>' +
      '<p class="impact">Base ' + compact(baseline) + ' <span>Growth ' + delta(afterGrowth - baseline) +
      '</span><span>Maturity ' + delta(beforeScale - afterGrowth) + '</span><span>Scale ' +
      delta(p.implied_value_usd - beforeScale) + '</span></p>' +
      '<p class="peerNote">' + peerNote(p) + '</p>' +
      '<p class="sensitivity">' + (p.low === p.high ? 'Both quartile scenarios reach the same bound at <b>' + compact(p.low) :
        'Blended quartile scenarios span <b>' + compact(p.low) + ' – ' + compact(p.high)) +
      '</b>. ' + (p.days == null ? 'Missing age uses 1×. ' : '') +
      (p.change_7d == null ? 'Missing growth uses 1×. ' : '') +
      '<button data-method>See formula ↗</button></p>'
  }
  function comparison(p) {
    const category = groups.get(p.category) || []
    const pool = category.length ? category : peers
    const ordered = pool.slice().sort((a, b) => a.ratio - b.ratio)
    const raw = p.ratio ? p.ratio : p.pool.median
    const mid = p.ratio ? ordered.indexOf(p) : (ordered.length - 1) / 2
    const start = Math.max(0, Math.min(ordered.length - 3, Math.round(mid) - 1))
    const heading = p.ratio ? esc(p.category) + ' peers' :
      (p.sameCount ? esc(p.category) : 'Global') + ' median ' + ratio(raw, 4)
    const summary = p.ratio ? 'Including this token' : !p.sameCount ? 'No priced category peers' :
      p.sameCount <= 3 ? 'All category peers shown' : 'Central ratios shown'
    function table(list) {
      return '<table class="comps"><thead><tr><th>Protocol</th><th>TVL</th><th>Market cap</th><th>Cap / TVL</th></tr></thead><tbody>' +
        list.map(c => '<tr class="' + (Math.abs(ordered.indexOf(c) - mid) <= .5 ? 'median' : '') + '">' +
          '<td><button data-slug="' + esc(c.slug) + '">' + esc(c.name) + '</button> <small>' + esc(c.symbol) +
          '</small></td><td>' + price(c.tvl_usd) + '</td><td>' + price(c.mcap_usd) + '</td><td>' +
          ratio(c.ratio, 4) + '</td></tr>').join('') + '</tbody></table>'
    }
    return '<div class="sectionHead"><h3>' + heading + '</h3><span>' + summary + '</span></div>' +
      table(ordered.slice(start, start + 3)) +
      (ordered.length > 3 ? '<details><summary>All ' + pool.length + ' priced peers</summary>' + table(ordered) + '</details>' : '')
  }
  function farm(p) {
    const { steps, chain, gas, cap, minutes, gasTotal, fallback } = p.plan
    return '<div class="sectionHead"><h3>Farm plan</h3><b>' + cap + ' limit · ~' + minutes +
      ' min · ~$' + gasTotal + ' gas</b></div>' +
      '<ol>' + steps.map(s => '<li><span>' + esc(s.action) + '</span><b>' + s.note + '</b></li>').join('') + '</ol>' +
      '<p class="fine">Illustrative only. ' + esc(chain) + ' gas at $' + gas.toFixed(2) +
      '/tx' + (fallback ? ' (default)' : '') + '. Active time excludes waiting. Check fees, locks and eligibility separately. No rewards assumed.</p>'
  }
  function report(p) {
    const token = p.ratio != null
    const status = token ? esc(p.symbol) + ' · Priced peer' : (p.watch ? '◆ Watchlist' : 'Extended screen') + ' · No token recorded'
    const chains = p.chains.length > 3 ? '<details><summary>' + p.chains.length + ' chains</summary>' +
      esc(p.chains.join(', ')) + '</details>' : esc(p.chains.join(', '))
    return '<div class="summary"><div><p class="status">' + status + '</p><h2 id="title">' + esc(p.name) + '</h2></div>' +
      '<div class="headline"><small>' + (token ? 'Market cap' : 'Implied value') + '</small><strong>' +
      usd(token ? p.mcap_usd : p.implied_value_usd) + '</strong></div></div>' +
      '<div class="facts"><b>' + esc(p.category) + '</b>' + chains + '<span>' + pct(p.change_7d, 4) + ' in 7d</span>' +
      '<span>' + (p.listed_at ? age(p) + ' since ' + p.listed_at : 'Listing date unknown') + '</span></div>' +
      (token ? '<p>TVL ' + usd(p.tvl_usd) + ' · Market cap / TVL ' + ratio(p.ratio, 5) +
        '. Excluded from the pre-token ranking.</p>' : breakdown(p)) +
      comparison(p) + (token ? '' : farm(p))
  }
  function methodology() {
    return '<div class="method"><h2 id="title">How the radar works</h2>' +
      '<h3>One snapshot, two populations</h3><p>DefiLlama tracked ' + snapshot.protocols.length +
      ' protocols on ' + day + '. Of ' + unrecorded + ' without a recorded symbol, Gecko ID or positive cap, we rank all ' +
      watch.length + ' official watchlist names and ' + (rows.length - watch.length) + ' additional candidates. ' +
      early.length + ' sit below the ' + floor + ' watchlist floor and ' + aboveFloor.length + ' additional names meet or exceed it.</p>' +
      '<p>Outside the watchlist we exclude CEX, Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking and Restaked BTC. We also skip names ending in a version, starting with a listed exchange or containing the words wrapped, staked or staking. Category matches are exact. The snapshot omits parent relationships, so related products may remain.</p>' +
      '<p>Of the remaining ' + (snapshot.protocols.length - unrecorded) + ' records, ' + peers.length +
      ' have a symbol and positive cap. They form a separate peer table ranked by observed market cap. The others supply no multiple.</p>' +
      '<h3>Implied market cap in USD</h3><p>Multiply TVL by the four factors below and round once to whole dollars. Ties favor higher TVL, then slug in ascending order. The model estimates scale at current conditions. It cannot predict issuance, date, price per token or airdrops.</p>' +
      '<p>Confidence measures category sample size only. High means at least five priced peers, Medium means one to four, and Low means none. A single extreme ratio can still dominate the estimate. These labels say nothing about launch odds.</p>' +
      '<ol><li><span><b>Base.</b> For n priced category peers, weight the category median of market cap / TVL by n and the global median (' + ratio(globalPool.median, 5) + ') by ' + K + '. Divide by n + ' + K + ', then bound to 0.2–8×. With zero peers, use the global median alone. Repeat with both groups’ 25th and 75th percentiles for sensitivity scenarios.</span></li>' +
      '<li><span><b>Growth.</b> Add 40% of the seven-day TVL return to 1, clipping the return to −35% through +60%. Missing growth is neutral.</span></li>' +
      '<li><span><b>Maturity.</b> Use days since first tracking as a proxy for time without a recorded token. Give diminishing credit via 1 + 0.25 log₁₀(1 + days / 120), up to 1.6×. Unknown dates get 1×.</span></li>' +
      '<li><span><b>Scale.</b> Apply 0.90× at $1B TVL and above to temper the assumption that locked capital converts linearly into market value.</span></li></ol>' +
      '<h3>Reading a farm plan</h3><p>Each plan is a conditional example. Assume assets already on the first listed chain. Check the official product, contracts, local access, token and campaign status first. Stop if any action is unsupported.</p>' +
      '<p>Illustrative capital limits rise from $250 to $500, $1,000 and $2,500 at $50M, $200M and $1B TVL. Gas and hands-on minutes assume all steps, including optional ones. Excludes waiting, slippage, borrowing, service and trading fees. Neither venues nor rates are verified by this snapshot.</p></div>'
  }
  function openReport(slug, push = false) {
    const p = bySlug.get(slug)
    if (push && state.slug && state.slug !== slug) stack.push(state.slug)
    state.slug = slug
    for (const tr of document.querySelectorAll('#board tr[data-slug]')) {
      tr.classList.toggle('selected', tr.dataset.slug === slug)
    }
    $('#trail').textContent = p ? (p.ratio ? 'Peer' : 'Rank') + ' #' + p.rank + '  /  ' + day : 'Model notes'
    $('#report').innerHTML = p ? report(p) : slug === 'method' ? methodology() :
      '<h2 id="title">Protocol outside the board</h2><p>Close this panel to browse the ranked set.</p>'
    $('#back').hidden = !stack.length
    if (!drawer.open) drawer.showModal()
    drawer.scrollTop = 0
    $('#close').focus({ preventScroll: true })
    sync()
  }
  drawer.addEventListener('close', () => {
    $('#board .selected')?.classList.remove('selected')
    stack = []
    state.slug = ''
    sync()
  })
  $('#order').addEventListener('change', e => {
    const [key, dir] = e.target.value.split('/')
    Object.assign(state, { sort: key, dir })
    render()
    sync()
  })
  for (const k of ['q', 'category', 'chain']) {
    $('#' + k).addEventListener('input', e => {
      state[k] = e.target.value
      render()
      sync()
    })
  }
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !drawer.open && !e.ctrlKey && !e.metaKey && e.target !== $('#q')) {
      e.preventDefault()
      $('#q').focus()
    }
  })
  document.addEventListener('click', e => {
    if (e.target === drawer && e.clientX < drawer.getBoundingClientRect().left) return drawer.close()
    const b = e.target.closest('button, [data-slug]')
    if (!b) return
    const slug = b.closest('[data-slug]')?.dataset.slug
    if (slug) return openReport(slug, drawer.open)
    if (b.id === 'close') return drawer.close()
    if (b.id === 'back') return openReport(stack.pop())
    const d = b.dataset
    if ('method' in d) return openReport('method', drawer.open)
    if (b.id === 'compare') {
      Object.assign(state, { view: state.view === 'farm' ? '' : 'farm', sort: '', dir: '' })
    } else if (d.mode || 'categoryPeers' in d) {
      const wantPeers = d.mode === 'peers' || 'categoryPeers' in d
      if (live === wantPeers) return
      Object.assign(state, { mode: wantPeers ? 'peers' : '', sort: '', dir: '' })
      mode()
    } else if ('reset' in d) {
      for (const k of keys) if (k !== 'mode') state[k] = ''
      mode()
    } else if (d.scope) {
      state.scope = d.scope === state.scope ? '' : d.scope
    } else if (d.sort) {
      const current = state.sort || columns().at(-1)[0]
      const asc = current === d.sort ? state.dir !== 'asc' : ['rank', 'name', 'category', 'chains'].includes(d.sort)
      state.sort = d.sort
      state.dir = asc ? 'asc' : 'desc'
    } else return
    render()
    if (d.sort) $('[data-sort="' + d.sort + '"]').focus({ preventScroll: true })
    sync()
  })
  load()
})()
