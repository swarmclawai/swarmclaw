import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compare } from './reserves.mjs'

function sample(overrides = {}) {
  return Response.json({
    resource: 'aave.reserve', state: 'available', freshness: 'observed',
    data: {
      chainId: 8453, asset: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
      pool: '0xa238dd80c259a72e81d7e4664a9801593f98d1c5',
      decimals: 6, liquidity: '9007199254740992', apy: 0,
      blockTimestampMs: Date.now(), active: true, paused: true, frozen: false,
      ...overrides,
    },
  })
}

test('compares exact micro-USDC locally, preserving flags and independent results', async () => {
  const request = async url => {
    assert.match(url, /^https:\/\/www\.bitpont\.com\/api\/v1\/read\/aave\.reserve\?network=(base|ethereum)$/)
    return url.endsWith('base') ? sample() : new Response(null, { status: 503 })
  }
  const [eth, base] = await compare(['9007199254.740992'], request)
  assert.equal(eth.status, 'unavailable')
  assert.equal(base.liquidityUSDC, '9007199254.740992')
  assert.equal(base.liquidityAtLeastAmount, true)
  assert.equal(base.paused, true)
  assert.equal(base.supplyApyPercent, 0)
  assert.equal((await compare(['9007199254.740993'], request))[1].liquidityAtLeastAmount, false)
})

test('rejects stale blocks, wrong markets and malformed amounts', async () => {
  for (const fields of [{ blockTimestampMs: 1 }, { chainId: 1 }, { asset: 'other' }, { liquidity: '1.2' }]) {
    const [, base] = await compare([], async () => sample(fields))
    assert.deepEqual(base, { network: 'base', status: 'unverified' })
  }
})

test('does not request data for invalid input', async () => {
  let calls = 0
  for (const args of [['0'], ['1e4'], ['-1'], ['1.1234567'], ['1', '2']]) {
    await assert.rejects(compare(args, async () => { calls++; return sample() }))
  }
  assert.equal(calls, 0)
})
