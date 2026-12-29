import { useEffect, useMemo, useState } from "react";
import type { Address } from "viem";
import { assertDeployment, connectWallet, deployment, formatNative, publicClient, verifyChain } from "./ammora";

type Tab = "launch" | "trade" | "graduation";
type FeePreset = { label: string; bps: number; source: string };

declare global { interface Window { ethereum?: { request(args: { method: string; params?: unknown[] }): Promise<unknown> } } }

export default function App() {
  const [tab, setTab] = useState<Tab>("launch");
  const [wallet, setWallet] = useState<Address>();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Read-only until you prepare and confirm a transaction.");
  const [chainStatus, setChainStatus] = useState("Checking SDK deployment…");
  const [tokenName, setTokenName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [metadata, setMetadata] = useState("");
  const [configId, setConfigId] = useState("");
  const [curve, setCurve] = useState("");
  const [amount, setAmount] = useState("");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [slippage, setSlippage] = useState("1");
  const [preview, setPreview] = useState<any>(null);
  const [graduation, setGraduation] = useState<any>(null);
  const [market, setMarket] = useState<any>(null);
  const [feeChoice, setFeeChoice] = useState<number | "">("");
  const [feeOptions, setFeeOptions] = useState<FeePreset[]>([]);
  const preferredFee = 150; // 1.5%, represented in basis points; not assumed to be supported.

  useEffect(() => {
    try {
      const d = assertDeployment();
      setChainStatus(`SDK catalog loaded · chain ${d.chain.id} · V${d.contracts.launch.protocolVersion}`);
      verifyChain().then(x => setChainStatus(`Verified RPC + catalog · chain ${x.chainId}`))
        .catch(e => setChainStatus(`Deployment verification blocked: ${e.message}`));
    } catch (e: any) { setChainStatus(`SDK deployment error: ${e.message}`); }
  }, []);

  const shortened = (s?: string) => s ? `${s.slice(0, 6)}…${s.slice(-4)}` : "Not connected";
  const canPrepare = Boolean(wallet && chainStatus.startsWith("Verified"));

  async function doConnect() {
    setBusy(true);
    try {
      const w = await connectWallet(); setWallet(w.address); setStatus(`Connected ${shortened(w.address)} on GIWA Sepolia.`);
    } catch (e: any) { setStatus(e.message); } finally { setBusy(false); }
  }

  async function loadConfig() {
    setBusy(true);
    try {
      // Fee schedules must be read from the selected, confirmed on-chain Config.
      // Do not substitute a UI-preferred value for the contract's actual fee schedule.
      const id = configId.trim();
      if (!id) throw new Error("Enter the registered Config ID first.");
      setStatus("Config lookup requires the SDK 0.4.4 read adapter. No fee schedule has been assumed.");
      setFeeOptions([]);
      setFeeChoice("");
      setMarket({ configId: id, feeState: "Not loaded", note: "Connect the verified SDK Config reader before enabling a fee preset." });
    } catch (e: any) { setStatus(e.message); } finally { setBusy(false); }
  }

  function preparePreview(kind: "create" | "trade" | "graduate") {
    setPreview({
      kind, title: kind === "create" ? "Token creation preview" : kind === "trade" ? `${side.toUpperCase()} preview` : "Graduation preview",
      state: "BLOCKED — SDK 0.4.4 transaction adapter not verified",
      summary: kind === "create" ? `${tokenName || "Unnamed token"} (${symbol || "—"})` :
        kind === "trade" ? `${side} ${amount || "0"} · ${curve || "curve not set"}` : `Curve ${curve || "not set"}`,
      details: [
        { label: "Network", value: "GIWA Sepolia · 91342" },
        { label: "Signer", value: wallet || "Not connected" },
        { label: "SDK", value: "@ammora-protocol/sdk@0.4.4 (exact)" },
        { label: "Transaction", value: "No calldata prepared; no wallet prompt will be opened" },
        { label: "Gas / protocol fees", value: "Unavailable until a verified SDK plan is returned" }
      ],
      warnings: ["The public Ammora guide currently documents SDK 0.4.3. Do not sign a guessed ABI or planner call."]
    });
  }

  async function confirmPreview() {
    // Fail closed: previews without a verified SDK plan are never signable.
    if (!preview || preview.state !== "READY") return;
    setStatus("No transaction submitted.");
  }

  const requestedFeeSupported = feeOptions.some(x => x.bps === preferredFee);
  const feePercent = (bps: number) => `${(bps / 100).toFixed(2)}%`;

  return <main className="shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brandmark">A</span><span>ammora<span className="muted"> / launchpad</span></span></a>
      <div className="top-actions"><span className="network"><i /> GIWA Sepolia</span>
        <button className="wallet" onClick={doConnect} disabled={busy}>{wallet ? shortened(wallet) : "Connect wallet"}</button></div>
    </header>

    <section className="hero">
      <div><div className="eyebrow">TOKEN LAUNCH STUDIO <span>TESTNET</span></div>
        <h1>Launch with <em>confidence.</em></h1>
        <p>Configure a launch, inspect the curve, and review every fee before a wallet signature.</p>
      </div>
      <div className="hero-card"><div className="hero-label">NETWORK STATUS</div><div className="hero-value"><span className="pulse" />{chainStatus}</div>
        <div className="hero-foot">Chain ID <b>91342</b> <span>·</span> SDK catalog <b>V4</b></div></div>
    </section>

    <div className="layout">
      <aside className="sidebar">
        <div className="side-label">WORKSPACE</div>
        {(["launch", "trade", "graduation"] as Tab[]).map((t, i) => <button key={t} className={`nav-item ${tab === t ? "active" : ""}`} onClick={() => { setTab(t); setPreview(null); }}>
          <span className="nav-num">0{i + 1}</span><span>{t === "launch" ? "Create token" : t === "trade" ? "Bonding curve" : "Graduation"}</span><span className="nav-arrow">↗</span>
        </button>)}
        <div className="side-note"><div className="side-label">SAFETY MODE</div><div className="safe"><span>●</span> Preview first</div><p>Nothing is submitted until the plan is reviewed and explicitly confirmed.</p></div>
      </aside>

      <section className="content">
        {tab === "launch" && <div className="panel">
          <div className="panel-head"><div><div className="eyebrow">01 / TOKEN ISSUANCE</div><h2>Create a token</h2><p>Use your team's registered launch configuration.</p></div><span className="step">STEP 01</span></div>
          <label>Registered Config ID</label><div className="inline"><input value={configId} onChange={e => setConfigId(e.target.value)} placeholder="Enter confirmed Config ID" /><button className="secondary" onClick={loadConfig} disabled={busy}>Load config</button></div>
          <div className="grid2">
            <div><label>Token name</label><input value={tokenName} onChange={e => setTokenName(e.target.value)} placeholder="e.g. Giwa Community" /></div>
            <div><label>Token symbol</label><input value={symbol} onChange={e => setSymbol(e.target.value.toUpperCase())} placeholder="e.g. GIWA" maxLength={12} /></div>
          </div>
          <label>Metadata URI</label><input value={metadata} onChange={e => setMetadata(e.target.value)} placeholder="ipfs://… or https://…" />
          <div className="fee-box">
            <div><div className="fee-title">Preferred owner fee</div><div className="fee-sub">Your preference · 1.50%</div></div>
            <div className="fee-right"><b>{requestedFeeSupported ? "Supported" : "Not verified"}</b><span>{feeOptions.length ? "Select a supported Config preset" : "Load a Config to inspect its actual fee schedule"}</span></div>
          </div>
          {!requestedFeeSupported && <div className="notice">1.50% is not assumed or silently applied. Supported presets will be populated only from the selected on-chain Config and its SDK validation.</div>}
          {feeOptions.length > 0 && <><label>Supported fee preset</label><select value={feeChoice} onChange={e => setFeeChoice(e.target.value ? Number(e.target.value) : "")}><option value="">Choose a supported preset</option>{feeOptions.map(f => <option key={f.bps} value={f.bps}>{f.label} · {feePercent(f.bps)}</option>)}</select></>}
          <div className="actions"><button className="primary" onClick={() => preparePreview("create")} disabled={!tokenName || !symbol || !configId || !canPrepare}>Preview token creation <span>→</span></button></div>
        </div>}

        {tab === "trade" && <div className="panel">
          <div className="panel-head"><div><div className="eyebrow">02 / AMMORA LAUNCH CURVE</div><h2>Bonding curve</h2><p>Quote an exact-input buy or sell against the selected active curve.</p></div><span className="step">STEP 02</span></div>
          <label>Bonding curve address</label><input value={curve} onChange={e => setCurve(e.target.value)} placeholder="0x…" />
          <div className="segmented"><button className={side === "buy" ? "selected" : ""} onClick={() => setSide("buy")}>Buy token</button><button className={side === "sell" ? "selected" : ""} onClick={() => setSide("sell")}>Sell token</button></div>
          <label>Amount (human-readable)</label><input value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" inputMode="decimal" />
          <label>Slippage tolerance</label><select value={slippage} onChange={e => setSlippage(e.target.value)}><option value="0.5">0.50%</option><option value="1">1.00%</option><option value="2">2.00%</option></select>
          <div className="notice">Quotes must use raw integer input amounts and one confirmed block. The UI must stop on terminal-dust or wouldLeaveTerminalDust; partial sells are disabled.</div>
          <div className="actions"><button className="primary" onClick={() => preparePreview("trade")} disabled={!curve || !amount || !canPrepare}>Quote & preview trade <span>→</span></button></div>
        </div>}

        {tab === "graduation" && <div className="panel">
          <div className="panel-head"><div><div className="eyebrow">03 / CURVE LIFECYCLE</div><h2>Graduation</h2><p>Inspect migration readiness and the canonical destination pool.</p></div><span className="step">STEP 03</span></div>
          <label>Bonding curve address</label><input value={curve} onChange={e => setCurve(e.target.value)} placeholder="0x…" />
          <div className="graduation-stages"><div className="stage active"><span>01</span><b>Active curve</b><small>Buy / sell</small></div><div className="stage"><span>02</span><b>Ready to migrate</b><small>Final fill confirmed</small></div><div className="stage"><span>03</span><b>Graduated</b><small>Canonical pool</small></div></div>
          <div className="notice">Graduation is a separate transaction after the final buy is confirmed. Never repeat a final buy when resuming a migration.</div>
          <div className="actions"><button className="primary" onClick={() => preparePreview("graduate")} disabled={!curve || !canPrepare}>Inspect & preview migration <span>→</span></button></div>
        </div>}

        {preview && <div className="preview">
          <div className="preview-head"><div><div className="eyebrow">TRANSACTION REVIEW</div><h3>{preview.title}</h3></div><span className="blocked">{preview.state}</span></div>
          <p>{preview.summary}</p>
          <div className="details">{preview.details.map((d: any) => <div key={d.label}><span>{d.label}</span><b>{d.value}</b></div>)}</div>
          {preview.warnings?.map((w: string) => <div className="warning" key={w}>! {w}</div>)}
          <div className="preview-foot"><span>Wallet signature: <b>not requested</b></span><button className="confirm" disabled onClick={confirmPreview}>Confirm & sign</button></div>
        </div>}

        <div className="statusline"><span className="statusdot" />{status}</div>
      </section>
    </div>
    <footer><span>AMMORA SDK · GIWA SEPOLIA</span><span>Non-custodial · Preview before signing</span></footer>
  </main>;
}
