# iteatsiz · Ammora GIWA Sepolia Launchpad

A Vite + React + TypeScript launchpad shell targeting **GIWA Sepolia (chain ID 91342)**. It pins the requested SDK dependency exactly:

```bash
npm install --save-exact @ammora-protocol/sdk@0.4.4
```

## Important SDK compatibility gate

The current public Ammora documentation and launchpad guide identify **SDK 0.4.3**, not 0.4.4. This project intentionally pins `0.4.4` as requested, but does **not** guess transaction-builder signatures or contract ABIs for an SDK release that the public docs do not document. The UI therefore fails closed: it can connect and verify the catalog, but transaction preview is marked blocked and the signing button stays disabled until the 0.4.4 adapter is verified against the installed package's declarations/examples.

Do not change the dependency to 0.4.3 silently. First confirm that `npm view @ammora-protocol/sdk@0.4.4 version` succeeds and inspect the installed SDK's `.d.ts` files and release notes. If npm returns `E404`, the requested exact version is not available from that registry and the project cannot be made runnable against it without an approved package source.

## Local setup

Requires Node.js 22 or 24 and npm.

```bash
npm install --save-exact @ammora-protocol/sdk@0.4.4
npm install
cp .env.example .env
npm run check:deployment
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). Connect an injected wallet, switch to GIWA Sepolia, and fund it with test ETH for gas. Never place a private key in `.env`, browser source, or local storage.

## Testnet walkthrough

1. **Verify deployment.** Run `npm run check:deployment`. The script imports `giwaSepoliaAutoRouteDeployment` from the SDK catalog, checks chain ID 91342 and V4 protocol version, and prints the Registry and Factory addresses from that pinned catalog. Then the browser independently checks the RPC chain and that Registry/Factory bytecode exists.
2. **Register a launch Config.** The operator must create and register a reviewed V4 Config using the Config owner wallet. Include real recipients, token supply, curve segments, graduation target, destination liquidity, fee schedules, and lock/vesting policy. Save the confirmed Config ID/hash. The UI's Config reader is deliberately gated pending 0.4.4 adapter verification.
3. **Create a token.** Connect the Creator wallet, enter the registered Config ID, token name, symbol and metadata URI. The Creator pays gas and any Config-defined creation fee. Preview the SDK-generated unsigned transaction, check Factory/Config/recipients, then explicitly confirm in the wallet.
4. **Buy and sell.** Use the actual curve address and quote asset. Quote exact input at a single confirmed block; display output, minimum output, price impact, approval target/amount, native gas and protocol/creator/partner fees. Stop on `terminal-dust`, `wouldLeaveTerminalDust`, invalid quotes, and partial sells. Never auto-approve unlimited allowance.
5. **Graduate.** A curve reaching its configured target becomes `ReadyToMigrate`; confirm the final buy receipt, inspect reserves and prepare migration as a separate transaction. Once migration confirms, read and display `canonicalPool` and verified LP positions. Do not repeat the final buy if migration needs to be resumed.

## Fees

The project preference is `preferredOwnerFeePercent: 1.5` (150 bps). This is treated as a preference only, not an approved fee. The UI does not apply it to a Config or invent fee tiers. The supported choices must be read from the selected on-chain Config and validated by the installed SDK. If 150 bps is absent, show only the actual supported presets and require the operator to choose one. Do not change protocol fee settings or use a fee field that is not part of the approved Config.

## Transaction safety

- Read and quote first; build an unsigned plan; show calldata target, value, approvals, recipients, slippage/minimum output, gas estimate and every supported fee; then ask for explicit confirmation.
- Simulate at the same state snapshot and refresh immediately before execution.
- Keep `bigint` raw amounts internally. Never round-trip raw amounts through JavaScript `number`.
- Treat approval and swap as separate transactions when needed; approval must be exact and independently previewed.
- Save submitted hashes and reconcile nonce, receipt, canonical block and actual balance changes before retrying.
- A quote is not a promise of execution or finality.
- The current scaffold keeps the Confirm button disabled until a verified SDK 0.4.4 adapter returns a `READY` plan.

## SDK adapter completion checklist

After installing the exact package, inspect `node_modules/@ammora-protocol/sdk` and wire the browser adapter to the actual 0.4.4 API:
- `giwaSepoliaAutoRouteDeployment` and `giwaSepoliaTokenLockDeployment`
- Config read/validation and supported fee schedule extraction
- `buildCreateAmmoraV4Launch` (or the exact 0.4.4 documented launch planner)
- `AmmoraV4LaunchCurveClient` for state, exact-input quote and `planMigrateAtBlock`
- `AmmoraSwapClient.prepareExactIn()` / prepared execution lifecycle
- Receipt parsers for launch creation, swap and migration
- Explicit approval planner and canonical receipt reconciliation

Do not copy the 0.4.3 constructor or method signatures into 0.4.4 without checking the installed declarations.

## Sources

- https://docs.ammora.org/guides/launchpad
- https://docs.ammora.org/guides/sdk-quickstart
- https://docs.ammora.org/guides/src-launch-readme
- https://docs.ammora.org/guides/fee-sharing
