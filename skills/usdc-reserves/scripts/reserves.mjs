import { pathToFileURL } from 'node:url'

const markets = {
  ethereum: [1, '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', '0x87870bca3f3fd6335c3f4ce8392d69350b4fa4e2'],
  base: [8453, '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', '0xa238dd80c259a72e81d7e4664a9801593f98d1c5'],
}

function parseAmount(text) {
  if (!/^(0|[1-9]\d{0,17})(\.\d{1,6})?$/.test(text)) throw new Error('Invalid USDC amount')
  const [whole, fraction = ''] = text.split('.')
  const amount = BigInt(whole + fraction.padEnd(6, '0'))
  if (!amount) throw new Error('Expected positive USDC amount')
  return amount
}

async function readReserve(network, amount, request) {
  const [chain, asset, pool] = markets[network]
  try {
    const response = await request('https://www.bitpont.com/api/v1/read/aave.reserve?network=' + network, {
      signal: AbortSignal.timeout(10000), redirect: 'error',
    })
    if (!response.ok) return { network, status: 'unavailable' }
    const { resource, state, freshness, data } = await response.json()
    const age = Date.now() - data.blockTimestampMs
    if (resource !== 'aave.reserve' || state !== 'available' || freshness !== 'observed' ||
        !Number.isSafeInteger(data.blockTimestampMs) || age < -30000 || age > 300000 ||
        data.chainId !== chain || data.asset.toLowerCase() !== asset || data.pool.toLowerCase() !== pool ||
        data.decimals !== 6 || !Number.isFinite(data.apy) || typeof data.liquidity !== 'string' ||
        !/^\d{1,78}$/.test(data.liquidity) ||
        ![data.active, data.frozen, data.paused].every(flag => typeof flag === 'boolean')) {
      return { network, status: 'unverified' }
    }
    const units = BigInt(data.liquidity)
    return {
      network, status: 'observed', blockTime: new Date(data.blockTimestampMs).toISOString(),
      supplyApyPercent: data.apy,
      liquidityUSDC: String(units / 1000000n) + '.' + String(units % 1000000n).padStart(6, '0'),
      active: data.active, frozen: data.frozen, paused: data.paused,
      ...(amount === undefined ? {} : { liquidityAtLeastAmount: units >= amount }),
    }
  } catch {
    return { network, status: 'unavailable' }
  }
}

export async function compare(args, request = fetch) {
  if (args.length > 1) throw new Error('Expected at most one USDC amount')
  const amount = args.length ? parseAmount(args[0]) : undefined
  return Promise.all(Object.keys(markets).map(network => readReserve(network, amount, request)))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const results = await compare(process.argv.slice(2))
    console.log(JSON.stringify(results, null, 2))
    if (results.every(row => row.status !== 'observed')) process.exitCode = 1
  } catch {
    console.error('Usage: node reserves.mjs [positive USDC amount with up to 6 decimals]')
    process.exitCode = 2
  }
}
