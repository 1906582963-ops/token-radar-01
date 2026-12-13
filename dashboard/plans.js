// Illustrative budgets in USD equivalents. Coverage and eligibility must be checked first.
// Counts are assumed wallet transactions. Time is active work, including an exit review.
globalThis.farmPlan = function farmPlan(p) {
  const fees = {
    Ethereum: 6, Arbitrum: .15, Base: .03, Optimism: .10, Polygon: .02,
    Solana: .01, BSC: .25, Binance: .25, Avalanche: .05
  }
  const chain = p.chains[0] || 'unlisted network'
  const gas = fees[chain] ?? .5
  const limit = p.tvl_usd >= 1e9 ? 2500 : p.tvl_usd >= 2e8 ? 1000 : p.tvl_usd >= 5e7 ? 500 : 250
  const money = n => '$' + n.toLocaleString('en-US')
  const cap = money(limit), test = money(limit / 10), rest = money(limit * .9)
  const half = money(limit / 2), small = money(limit / 20)
  const steps = []
  function add(action, minutes, tx = 0) {
    const cost = tx * gas
    const note = '~' + minutes + ' min · ' + (tx ? '~$' + cost.toFixed(2) + ' gas' : '$0 gas')
    steps.push({ action, minutes, tx, cost, note, text: action + ' (' + note + ')' })
  }
  const venue = p.name + ' on ' + chain
  if (!p.watch) {
    const check = p.below ? 'Confirm contract ownership and test exit liquidity' :
      'Check for a parent token or wrapped product and verify campaign eligibility'
    add(check + ' before committing any of the ' + cap + ' budget to ' + p.name, 5)
  }
  const review = p.change_7d == null ? 'Verify missing TVL history' :
    p.change_7d <= -10 ? 'Investigate the ' + Math.abs(p.change_7d).toFixed(1) + '% weekly TVL drop and confirm exits' :
    p.change_7d > 30 ? 'Check for short-lived incentives behind the ' + p.change_7d.toFixed(1) + '% TVL surge' :
    'Verify access, supported assets and exit limits'
  add(review + ' at ' + venue + ' before reserving ' + cap, 6)
  switch (p.category) {
    case 'Lending':
      add('Supply ' + test + ' of eligible collateral and check the receipt balance', 4, 2)
      add('Top up by ' + rest + ' only if cash available covers a full withdrawal', 3, 1)
      add('Record APR and liquidation price, then borrow at most ' + test + ' for a hedge only if needed', 5, 1)
      add('Monitor health through day 1, clear any debt up to ' + test + ' plus interest, then withdraw collateral', 7, 2)
      break
    case 'Dexs':
    case 'Liquidity Manager':
      add('Quote a ' + cap + ' pool position and skip if price impact exceeds 0.5%', 4)
      add('For a balanced pool, pair ' + half + ' per side and save the LP receipt', 7, 3)
      add('After 7 days, compare the ' + cap + ' position with holding both assets to isolate divergence loss', 5)
      add('Collect fees if they cover gas, remove the ' + cap + ' position and record net proceeds', 6, 2)
      break
    case 'Yield':
    case 'Yield Aggregator':
    case 'Farm':
    case 'Options Vault':
      add('Read the vault mandate and redeem window, then deposit ' + test + ' and record shares', 7, 2)
      add('Check the share price against the receipt before adding ' + rest, 4, 1)
      add('On day 7, compare net APY on ' + cap + ' to entry and reinvest only if manual rewards exceed gas', 5, 1)
      add('Request redemption of the ' + cap + ' allocation at the first open window and log the payout', 4, 1)
      break
    case 'Liquid Staking':
    case 'Liquid Restaking':
    case 'Staking Pool':
    case 'Restaked BTC':
    case 'Restaking':
    case 'Collateral Markets':
      add('Check validator concentration, slashing terms and the unbonding delay for ' + cap, 7)
      add('Stake ' + test + ' and match the minted receipt or delegation entry to the deposit', 5, 2)
      add('Delegate the remaining ' + rest + ' only if the unstake quote holds and verify any restaking opt-in', 5, 1)
      add('At day 7, log rewards and any posted points on ' + cap + ' and request unstaking if the exit spread widens', 6, 1)
      break
    case 'RWA':
      add('Check jurisdiction and KYC rules, then apply only if the minimum fits ' + cap, 15)
      add('After approval, verify fees, lockup and next redemption date for a ' + cap + ' subscription', 8)
      add('If eligible, subscribe up to ' + cap + ' and reconcile allotted units to published NAV', 8, 2)
      add('At the first open window, request a ' + test + ' redemption and verify funds arrive', 6, 1)
      break
    case 'Risk Curators':
    case 'Onchain Capital Allocator':
    case 'CeDeFi':
      add('Find a matching vault, check curator permissions and reject a ' + cap + ' allocation above its liquid reserves', 8)
      add('Deposit ' + test + ' and check the withdrawal preview against shares received', 5, 2)
      add('Add the remaining ' + rest + ' only after reconciling market weights to the mandate', 4, 1)
      add('After 7 days, log drawdown on ' + cap + ' and request exit if the curator changed risk limits', 6, 1)
      break
    case 'CEX':
    case 'OTC Marketplace':
      add('Verify KYC, spot fees and withdrawal minimums before a ' + test + ' test deposit', 12, 1)
      add('Match the ' + test + ' credit to its transaction ID before funding any balance up to ' + cap, 5, 1)
      add('For an eligible spot order up to ' + test + ', compare the fill with the quote and log the trading fee', 4)
      add('Request withdrawal of the remaining balance up to ' + cap + ' and check receipt after confirmations', 6)
      break
    case 'Bridge':
    case 'Canonical Bridge':
    case 'Cross Chain Bridge':
    case 'Decentralized BTC':
    case 'Anchor BTC':
    case 'Stablecoin Wrapper':
      add('Verify mint or transfer access and price a ' + test + ' round trip including redemption fees', 6)
      add('Send ' + test + ' through the verified route and save both transaction and receipt IDs', 5, 2)
      add('After finality, verify the asset contract and redeem ' + test + ' before sizing up', 6, 1)
      add('Only if redemption cleared, route up to ' + rest + ' and reconcile the output less quoted fees', 4, 1)
      break
    case 'Basis Trading':
      add('Check how the vault hedges ' + cap + ' of spot exposure and identify its funding venue', 8)
      add('If deposits are open, test ' + test + ' and record net asset value and funding rate', 5, 2)
      add('After a full funding interval, compare carry on ' + test + ' with fees and inspect hedge drift', 6)
      add('Request redemption of the ' + test + ' trial at the next window and verify realized basis', 5, 1)
      break
    case 'Derivatives':
    case 'Prediction Market':
    case 'Leveraged Farming':
      add('Check margin, settlement and the worst case loss on a simulated ' + test + ' position', 8)
      add('If direct access exists, fund ' + test + ' and check available buying power without leverage', 5, 2)
      add('If fully funded, place a limit order up to ' + small + ' and log spread and holding costs', 5, 1)
      add('At the next settlement window, close any ' + small + ' exposure and reconcile realized fees before withdrawing', 7, 2)
      break
    case 'CDP':
    case 'CDP Manager':
    case 'Dual-Token Stablecoin':
      add('Preview a ' + cap + ' collateral position and record the oracle and liquidation threshold', 6)
      add('Lock ' + half + ' only if above the minimum and test the mint quote for ' + small, 6, 2)
      add('If supported, mint up to ' + small + ' and check the ratio against a 30% collateral shock', 4, 1)
      add('After 24h, clear the ' + small + ' debt plus fees and release the collateral', 6, 2)
      break
    case 'Payments':
    case 'Crypto Card Issuer':
    case 'Chain':
      add('Verify an eligible payment route and load only ' + test + ' after checking minimums', 5, 1)
      add('Send ' + small + ' to a verified recipient and reconcile both balances after settlement', 4, 1)
      add('For a second payment up to ' + small + ', compare fees with the first receipt and archive both IDs', 4, 1)
      break
    case 'Insurance':
      add('Review exclusions, claim triggers and maximum loss for a ' + cap + ' underwriting position', 10)
      add('If the pool accepts new capital, test ' + test + ' and record coverage period and premium share', 6, 2)
      add('At expiry, check outstanding claims before redeeming the ' + test + ' trial and recording net premium', 7, 1)
      break
    case 'Governance Incentives':
      add('Check how long ' + test + ' would be locked and when voting weight is measured', 6)
      add('If eligible, commit only ' + test + ' and verify voting power at the next epoch', 4, 2)
      add('Read one proposal before voting with the ' + test + ' position and log any posted accrual at epoch end', 12, 1)
      break
    default: {
      const route = p.category === 'Uncollateralized Lending' ? 'credit pool' : 'deposit route'
      add('Verify the ' + route + ' terms and test ' + test + ' only if the loss and lock limits are clear', 8, 2)
      add('Reconcile the receipt before allocating up to ' + rest + ' more to the same ' + route, 5, 1)
      add('On day 7, record the ' + cap + ' position, any accrual and the earliest permitted exit', 5)
    }
  }
  return {
    steps, chain, gas, fallback: fees[chain] == null, cap, limit,
    minutes: steps.reduce((n, s) => n + s.minutes, 0),
    gasTotal: steps.reduce((n, s) => n + s.cost, 0).toFixed(2)
  }
}
