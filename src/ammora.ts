import {
  giwaSepoliaAutoRouteDeployment,
  AmmoraV4LaunchCurveClient,
  AmmoraSwapClient
} from "@ammora-protocol/sdk";
import { createPublicClient, custom, http, type Address, type Hex, type PublicClient, type WalletClient } from "viem";

export const CHAIN_ID = 91342;
export const deployment = giwaSepoliaAutoRouteDeployment;

export function assertDeployment() {
  if (deployment.chain.id !== CHAIN_ID) throw new Error("SDK deployment is not GIWA Sepolia (91342).");
  if (deployment.contracts.launch.protocolVersion !== 4) throw new Error("Expected Ammora V4 Launch deployment.");
  if (!deployment.contracts.launch.configRegistry || !deployment.contracts.launch.factory) {
    throw new Error("Pinned SDK catalog is missing the launch Registry or Factory.");
  }
  return deployment;
}

export const giwaChain = {
  id: CHAIN_ID,
  name: "GIWA Sepolia",
  nativeCurrency: { name: "GIWA ETH", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [import.meta.env.VITE_GIWA_RPC_URL || "https://rpc-testnet.giwa.io"] } },
  blockExplorers: { default: { name: "GIWA Explorer", url: "https://sepolia-explorer.giwa.io" } },
  testnet: true
} as const;

export function publicClient(): PublicClient {
  assertDeployment();
  return createPublicClient({ chain: giwaChain, transport: http(import.meta.env.VITE_GIWA_RPC_URL || undefined) });
}

export async function connectWallet(): Promise<{ address: Address; wallet: WalletClient }> {
  if (!window.ethereum) throw new Error("No injected wallet found. Install MetaMask or another EIP-1193 wallet.");
  const provider = window.ethereum;
  const chainHex = await provider.request({ method: "eth_chainId" }) as string;
  if (Number.parseInt(chainHex, 16) !== CHAIN_ID) {
    try {
      await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: `0x${CHAIN_ID.toString(16)}` }] });
    } catch (e: any) {
      if (e?.code !== 4902) throw e;
      await provider.request({
        method: "wallet_addEthereumChain",
        params: [{ chainId: `0x${CHAIN_ID.toString(16)}`, chainName: "GIWA Sepolia",
          nativeCurrency: { name: "GIWA ETH", symbol: "ETH", decimals: 18 },
          rpcUrls: [import.meta.env.VITE_GIWA_RPC_URL || "https://rpc-testnet.giwa.io"],
          blockExplorerUrls: ["https://sepolia-explorer.giwa.io"] }]
      });
    }
  }
  const accounts = await provider.request({ method: "eth_requestAccounts" }) as Address[];
  if (!accounts[0]) throw new Error("Wallet returned no account.");
  const wallet = (await import("viem")).createWalletClient({ account: accounts[0], chain: giwaChain, transport: custom(provider) });
  return { address: accounts[0], wallet };
}

export type UnsignedPlan = {
  title: string;
  summary: string;
  to: Address;
  data: Hex;
  value?: bigint;
  gas?: bigint;
  estimatedGasCostWei?: bigint;
  details: Array<{ label: string; value: string }>;
  warnings?: string[];
};

export function formatNative(value?: bigint) {
  if (value === undefined) return "Not available";
  const n = Number(value) / 1e18;
  return `${n.toFixed(6)} ETH`;
}

/**
 * SDK integration boundary:
 * the published docs currently describe 0.4.3, not the requested 0.4.4.
 * The catalog and client exports are intentionally imported from the exact installed SDK.
 * Do not guess method signatures or ABI arguments across an unpublished/unverified SDK version.
 * See README for the version gate and the exact SDK examples to wire after package verification.
 */
export function createCurveClient(client = publicClient()) {
  return new AmmoraV4LaunchCurveClient(client as any, deployment as any);
}
export function createSwapClient(client = publicClient()) {
  return new AmmoraSwapClient(client as any, deployment as any);
}

export async function verifyChain() {
  const d = assertDeployment();
  const pc = publicClient();
  const [chainId, registryCode, factoryCode] = await Promise.all([
    pc.getChainId(),
    pc.getBytecode({ address: d.contracts.launch.configRegistry as Address }),
    pc.getBytecode({ address: d.contracts.launch.factory as Address })
  ]);
  if (chainId !== CHAIN_ID) throw new Error(`RPC reports chain ${chainId}; expected ${CHAIN_ID}.`);
  if (!registryCode || registryCode === "0x") throw new Error("No Registry bytecode at SDK catalog address.");
  if (!factoryCode || factoryCode === "0x") throw new Error("No Factory bytecode at SDK catalog address.");
  return { chainId, registry: d.contracts.launch.configRegistry, factory: d.contracts.launch.factory };
}
