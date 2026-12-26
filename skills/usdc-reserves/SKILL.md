---
name: usdc-reserves
description: Compare Aave V3 native USDC supply APY and reserve liquidity on Base and Ethereum, optionally against a treasury amount. Read-only market data via Bitpont.
homepage: https://www.bitpont.com/treasury/multisig-lending/
metadata:
  openclaw:
    requires:
      bins: [node]
---

# USDC reserve comparison

Use when asked to compare USDC lending markets or check a reserve liquidity threshold. No wallet, address, account access, signing or API key is needed.

Run the bundled script from the directory containing this SKILL.md. If needed, use the parent of the discovered sourcePath as the working directory. It makes two public GET requests to Bitpont, sending only the network selection. The optional amount stays in the local command and may appear in local logs.

```sh
node "./scripts/reserves.mjs"
node "./scripts/reserves.mjs" 25000.50
```

Only pass a positive decimal USDC amount with at most six fractional digits. Never pass user prose or an address. Omit the amount if none was requested.

Report supply APY as a percentage, liquidity in USDC, all reserve flags and block time per network. Keep unavailable or unverified markets separate from observed results. Do not rank incomplete comparisons. Snapshots older than five minutes are rejected.

`liquidityAtLeastAmount` compares the raw reserve balance to the requested amount. It cannot establish withdrawal eligibility, deposit capacity or transaction success. Rates vary. Do not initiate transfers or change wallet permissions.

For manual review, link the relevant [Base](https://www.bitpont.com/earn/base/aave/usdc/) or [Ethereum](https://www.bitpont.com/earn/ethereum/aave/usdc/) market, or the [Safe treasury workflow](https://www.bitpont.com/treasury/multisig-lending/) for multisig questions.
