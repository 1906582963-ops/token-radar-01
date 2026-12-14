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
  const change = p.change_7d
  const falling = change != null && change <= -10
  const surging = change != null && change >= 30
  const thinHistory = p.days == null || p.days < 90
  const watchExit = falling || change == null
  const first = (action, minutes, tx = 0) => add(venue + ' — ' + action, minutes, tx)
  // The TVL tier is a ceiling. Some routes use only a fraction of it.
  let capital = limit
  switch (p.category) {
    case 'Lending':
    case 'CDP':
    case 'CDP Manager': {
      const loan = p.category === 'Lending'
      const debt = watchExit ? small : test
      const cash = p.chains.length > 1 ? 'Verify borrow APR and local cash on ' + chain + ' alone.' :
        thinHistory ? 'Check borrow APR and the market’s supply cap before entry.' : 'Check borrow APR and available cash.'
      first('Check eligible collateral, max LTV, oracle and liquidation threshold for ' + cap + '. ' +
        (loan ? cash : 'Verify the debt floor and stability fee.'), loan && p.chains.length > 1 ? 8 : 6)
      add((loan ? 'Supply ' : 'Lock ') + cap + ' in approved collateral only if the withdrawal preview covers it. Save the receipt.', 5, 2)
      add((loan ? 'Borrow ' : 'Mint ') + debt + ' only if permitted and still below the LTV ceiling after a 30% collateral fall. Hold it for repayment.', 4, 1)
      add('Set a liquidation alert now. Review ' + debt + ' of debt weekly against the live oracle' +
        (watchExit ? ' and check withdrawal liquidity daily.' : '. Repay early if the safety buffer erodes.'), watchExit ? 11 : 4)
      add('At day 7 or on alert, approve and repay ' + debt + ' plus accrued fees and interest. Verify zero debt before unlocking ' + cap + '.', 7, 3)
      break
    }
    case 'Dexs':
    case 'Liquidity Manager': {
      const subnet = chain === 'Bittensor'
      const managed = p.category === 'Liquidity Manager'
      const pool = subnet ? 'TAO/alpha' : 'two-asset'
      const check = subnet ? 'Skip subnets with user liquidity disabled' :
        managed ? 'Verify the manager’s range policy and rebalance fee' : 'Confirm public LP access and supported ranges'
      if (watchExit || surging) capital = limit / 10
      const size = money(capital)
      first(check + '. Check ' + pool + ' pool depth and fee tier for ' + size + '.', 6)
      const entry = watchExit ? 'Recheck exit depth. Record both token amounts.' :
        surging ? 'Exclude temporary incentives from fee projections. Record both amounts.' : 'Record both token amounts.'
      add(entry + ' Supply up to ' + size + ' at the quoted mix in a band around spot only if slippage is under 0.5%.',
        watchExit || surging ? 10 : 7, subnet ? 1 : 3)
      add(managed ? 'Weekly, check the manager’s last rebalance against the target band and costs on ' + size + '.' :
        'Review the ' + size + ' position weekly. Recenter only if out of range and earned fees cover the move.', managed ? 4 : 8, managed ? 0 : 2)
      add('On day 14, estimate impermanent loss on ' + size + '. Compare the LP value before fees with the same tokens held outside the pool.', 5)
      add('Collect fees and withdraw both assets. Compare net proceeds with the ' + size + ' entry after gas.', 6, 2)
      break
    }
    case 'Yield':
    case 'Yield Aggregator':
    case 'Farm': {
      const auto = p.category === 'Yield Aggregator'
      if (watchExit || thinHistory || surging) capital = limit / 10
      const size = money(capital)
      first('Identify the curator, check performance and exit fees, and verify a redemption window for ' + size + '.', 7)
      const liquidity = watchExit ? 'the redemption queue clears and reserves cover the withdrawal' :
        p.chains.length > 1 ? 'redeemable locally without bridging back' :
        thinHistory ? 'a prior harvest and withdrawal can be verified' : 'liquid reserves cover the full amount'
      add('Deposit ' + size + ' only if ' + liquidity + '. Save share count, price and net APY.', watchExit ? 8 : 5, 2)
      if (auto) {
        add('On day 7, reconcile automatic compounding on ' + size + ' with the latest harvest. ' +
          (watchExit ? 'Recheck idle cash before the next allocation.' : 'Compare the change in share value with reported rewards.'), 5)
      } else {
        add('On day 7, claim and compound rewards on ' + size + ' only if manual reinvestment is supported and rewards exceed both gas charges.', 6, 2)
      }
      add('Compare APY on ' + size + ' with a same-asset vault at the same lock term' +
        (surging ? ', stripping out fees and temporary bonuses after the TVL spike.' : '. Deduct fees from both quotes.'), 5)
      if (watchExit && auto) {
        add('At the next window, redeem half the ' + size + ' trial. After settlement, redeem the rest and compare delays and net payouts.', 9, 2)
      } else {
        add('Redeem all shares at the next window. Subtract ' + size + ' and gas from the payout to log net earnings.', 5, 1)
      }
      break
    }
    case 'Liquid Staking':
    case 'Liquid Restaking':
    case 'Staking Pool':
    case 'Restaked BTC':
    case 'Restaking':
    case 'Collateral Markets': {
      const restake = ['Restaking', 'Liquid Restaking', 'Restaked BTC', 'Collateral Markets'].includes(p.category)
      capital = limit / 10
      first('Check operator concentration, slashing, minimum stake and the unbonding delay for ' + test +
        (watchExit ? '. Inspect outstanding exit requests first.' : thinHistory ? '. Verify a completed withdrawal from a prior epoch.' : '.'), watchExit || thinHistory ? 9 : 7)
      add('Stake ' + test + '. Verify the minted receipt against the exchange rate or match the native stake record.', 6, 2)
      add(restake ? 'Restake the ' + test + ' receipt only if eligible and the additional slashing terms are acceptable.' :
        'Confirm the ' + test + ' delegation and select a validator if needed. Log its commission.', 5, 1)
      add('After one epoch, record rewards and any published points on ' + test + ' separately. Assign no cash value to points.', 4)
      add('Request unbonding for the full ' + test + ' trial. After the cooldown, claim and verify the returned balance.', 6, 2)
      break
    }
    case 'RWA': {
      first('Verify jurisdiction, KYC and investor eligibility. Skip if the subscription minimum exceeds ' + cap + '.', 15)
      add('After approval, confirm the next subscription window, settlement asset and fees on ' + cap +
        (p.chains.length > 1 ? '. Verify that the issuer accepts settlement on ' + chain + '.' : '.'), p.chains.length > 1 ? 7 : 5)
      add('Read the lockup, notice period and redemption gates before committing ' + cap +
        (watchExit ? '. Obtain a current liquidity statement before proceeding.' : '. Record the first exit date.'), watchExit ? 10 : 6)
      add('Subscribe up to ' + cap + ' in the open window. Reconcile allocated units with the issue NAV net of fees.', 8, 2)
      add('Submit a full redemption before the notice deadline. Match settlement to the ' + cap + ' cost basis and record fees.', 7, 1)
      break
    }
    case 'Risk Curators':
    case 'Onchain Capital Allocator': {
      const curator = p.category === 'Risk Curators'
      const mandate = curator ? 'eligible collateral and per-market limits' : 'strategy weights and exposure limits'
      const local = p.chains.length > 1 ? ' Verify cash on ' + chain + ' separately from the other listed networks.' :
        ' Check idle cash and pending withdrawals.'
      first('Read the mandate. Check ' + mandate + ' for a ' + cap + ' allocation.' + local, p.chains.length > 1 ? 9 : 6)
      // TVL is a liquidity signal. Measure drawdown separately from vault share prices.
      const trial = watchExit || surging || thinHistory
      if (trial) capital = limit / 10
      const size = money(capital)
      if (trial) {
        const reason = watchExit ? 'Check the exit queue and recent redemptions' :
          surging ? 'Isolate incentive-driven inflows' : 'Check the short track record against prior vault reports'
        add(reason + '. If clear, deposit only ' + test + ' and verify the full redemption quote. Skip any top-up.', 8, 2)
      } else if (gas * 4 > limit * .02) {
        add('Simulate a ' + test + ' deposit and exit first. Skip if round-trip costs exceed the expected earnings on ' + cap + '.', 5)
        add('Make one deposit of up to ' + cap + ' only if liquid reserves cover it. Save shares and the entry price.', 5, 2)
      } else {
        add('Deposit ' + test + ' into the verified vault. Match shares to the entry price and preview a full exit.', 5, 2)
        add('After 24 hours, add up to ' + rest + ' only if ' +
          (change < -5 ? 'the withdrawal queue has cleared and local reserves cover the full position.' :
            change > 5 ? 'the largest new allocation stays inside the mandate.' : 'portfolio weights match the mandate and the exit quote still holds.'), 5, 1)
      }
      add('Track ' + size + ' daily for a week. Measure share-price drawdown from its peak and ' +
        (curator ? 'flag any raised collateral cap.' : 'compare actual allocations with approved weights.'), 14)
      add('Request full redemption of the ' + size + ' position on a 5% drawdown, a mandate breach or day 7, whichever comes first. Log queue time.', 6, 1)
      break
    }
    case 'Prediction Market':
      capital = limit / 10
      first('Verify local eligibility, outcome rules and the dispute window. Fund ' + test + ' only if withdrawal minimums allow' +
        (p.chains.length > 1 ? ' and the same network handles settlement.' : '.'), 9, 2)
      add('Place a limit order risking at most ' + small + ' including fees. Cancel any unfilled balance at the cutoff.', 5, 1)
      add('After the dispute window, verify the final outcome and redeem any winning shares from the ' + small + ' order.', 5, 1)
      add('Withdraw all available funds and compare receipts net of fees with the initial ' + test + ' deposit.', 4, 1)
      break
    case 'Basis Trading':
      capital = limit / 10
      first('Verify that the vault hedges ' + test + ' of spot with an equal short perpetual. Check funding, fees and exit terms.', 8)
      add('If the hedge is disclosed and funding covers costs, deposit ' + test + '. Save NAV and the spot and perpetual marks.', 6, 2)
      if (thinHistory) add('For this short tracking history, match the first funding credit on ' + test + ' to an actual vault statement before extending the trial.', 5)
      add('After one funding interval, log the basis (perpetual minus spot) and net carry on ' + test +
        (watchExit ? '. Review exit liquidity before rolling the hedge.' : '. Check the hedge ratio.'), watchExit ? 8 : 6)
      add('Request full redemption of the ' + test + ' position at the next window or earlier if funding flips. Reconcile the payout to closing NAV.', 5, 1)
      break
    case 'Derivatives':
      capital = limit * .6
      first('Check funding direction, margin rules, spreads and fees for a ' + test + ' hedge. ' +
        (p.chains.length > 1 ? 'Require both legs to settle on ' + chain + '.' : 'Skip if either leg is unavailable.'), 8)
      if (thinHistory || change < -5) add('Simulate closing both legs of the ' + test + ' hedge at current depth. Stop if exit costs exceed expected carry.', 5)
      add('Reserve ' + half + ' for isolated margin. Pair ' + test + ' of spot with a short perpetual of equal units. Cancel or unwind unmatched fills.', 9, 3)
      add('Set a margin alert. After one funding interval, check the spot-perpetual basis on the ' + test + ' hedge and deduct both legs’ fees.', 6)
      add('Close the short and sell the matching ' + test + ' spot leg together. Withdraw free margin and record net carry.', 7, 3)
      break
    case 'Bridge':
    case 'Cross Chain Bridge':
    case 'Decentralized BTC':
    case 'Anchor BTC':
    case 'Stablecoin Wrapper':
      first('Verify access, both asset IDs and the return route. Quote ' + test + ' each way. Skip if slippage exceeds 0.5%.', 7)
      add('Route ' + test + ' and verify the receipt after finality. Reverse the test and reconcile both transaction IDs.', 8, 3)
      add('Only after funds return, route up to ' + rest + ' if the new quote still fits the slippage limit.', 4, 1)
      add('Reverse the ' + rest + ' transfer at the first open window. Log final balances, settlement time and any destination fees.', 6, 1)
      break
    case 'Payments':
    case 'Chain':
    case 'Crypto Card Issuer':
      capital = limit * .15
      first('Check access, network limits and fees for a ' + test + ' payment to a verified recipient.', 5)
      add('Send a ' + small + ' test payment. Verify the amount received and save the settlement reference.', 4, 1)
      add('Only after confirmation, pay up to ' + test + ' on the same route for a second eligible purchase.', 4, 1)
      add('Reconcile both receipts against the ' + cap + ' budget, record fees and withdraw any unused float.', 5, 1)
      break
    default: {
      const terms = {
        Insurance: 'claim exclusions and cover expiry',
        'Governance Incentives': 'vote lock and epoch cutoff',
        'Uncollateralized Lending': 'borrower defaults and loss priority',
        'OTC Marketplace': 'counterparty limits and settlement terms',
        'Dual-Token Stablecoin': 'reserve backing and redemption spread',
        'Leveraged Farming': 'unlevered access and exit penalties',
        'Interest Rate Derivatives': 'margin requirements and settlement dates',
        Indexes: 'basket weights and rebalance fees',
        CeDeFi: 'custody terms and withdrawal limits'
      }[p.category] || 'deposit minimum and exit fees'
      first('Verify eligibility, ' + terms + ' for ' + cap + '. Require an accessible exit route.', 8)
      add('Test with ' + test + ' only. Verify the credited units and preview a full withdrawal including fees.', 6, 2)
      add('After settlement, add up to ' + rest + ' only if the receipt matches and liquidity covers the combined balance.', 5, 1)
      add('At the first permitted exit, withdraw the full position. Log the transaction ID and net change from ' + cap + '.', 6, 1)
    }
  }
  const gasTotal = steps.reduce((sum, step) => sum + step.cost, 0).toFixed(2)
  const feeCheck = Number(gasTotal) > capital * .02 ?
    ' Skip if the activity is not worth $' + gasTotal + ' in gas plus other fees.' : ''
  const trend = change == null ? 'verify missing TVL history' :
    (falling ? 'investigate the TVL fall' : surging ? 'check for temporary TVL inflows' : 'review TVL') +
    ' (' + (change > 0 ? '+' : '') + change.toFixed(4) + '% in 7d)'
  add('Before funding, check audits and ' + trend + '. Cap exposure at the lower of ' + money(capital) +
    ' and 1% of portfolio value.' + feeCheck, 2)
  return {
    steps, chain, gas, fallback: fees[chain] == null, cap, limit, gasTotal,
    minutes: steps.reduce((n, s) => n + s.minutes, 0)
  }
}
