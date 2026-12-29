import {
  giwaSepoliaAutoRouteDeployment,
  giwaSepoliaAutoRoutePoolProfiles,
  AmmoraV4LaunchCurveClient,
  AmmoraSwapClient,
} from "@ammora-protocol/sdk";

import {
  createPublicClient,
  custom,
  http,
  zeroAddress,
  type Address,
  type Hex,
  type PublicClient,
  type WalletClient,
} from "viem";

export const CHAIN_ID = 91342;

export const deployment = giwaSepoliaAutoRouteDeployment;

export function assertDeployment() {
  if (deployment.chain.id !== CHAIN_ID) {
    throw new Error("Wrong chain: expected GIWA Sepolia (91342).");
  }

  if (deployment.contracts.launch.protocolVersion !== 4) {
    throw new Error("Expected Ammora V4 Launch deployment.");
  }

  if (
    !deployment.contracts.launch.configRegistry ||
    !deployment.contracts.launch.factory
  ) {
    throw new Error(
      "SDK catalog is missing the Launch Registry or Factory."
    );
  }

  return deployment;
}

export const giwaChain = {
  id: CHAIN_ID,
  name: "GIWA Sepolia",
  nativeCurrency: {
    name: "GIWA ETH",
    symbol: "ETH",
    decimals: 18,
  },
  rpcUrls: {
    default: {
      http: [
        import.meta.env.VITE_GIWA_RPC_URL ||
          "https://rpc-testnet.giwa.io",
      ],
    },
  },
  blockExplorers: {
    default: {
      name: "GIWA Explorer",
      url: "https://sepolia-explorer.giwa.io",
    },
  },
  testnet: true,
} as const;

export function publicClient(): PublicClient {
  assertDeployment();

  return createPublicClient({
    chain: giwaChain,
    transport: http(
      import.meta.env.VITE_GIWA_RPC_URL || undefined
    ),
  });
}

export async function connectWallet(): Promise<{
  address: Address;
  wallet: WalletClient;
}> {
  if (!window.ethereum) {
    throw new Error(
      "No injected wallet found. Install MetaMask or another EIP-1193 wallet."
    );
  }

  const provider = window.ethereum;

  const chainHex = (await provider.request({
    method: "eth_chainId",
  })) as string;

  if (Number.parseInt(chainHex, 16) !== CHAIN_ID) {
    try {
      await provider.request({
        method: "wallet_switchEthereumChain",
        params: [
          {
            chainId: `0x${CHAIN_ID.toString(16)}`,
          },
        ],
      });
    } catch (error: any) {
      if (error?.code !== 4902) {
        throw error;
      }

      await provider.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: `0x${CHAIN_ID.toString(16)}`,
            chainName: "GIWA Sepolia",
            nativeCurrency: {
              name: "GIWA ETH",
              symbol: "ETH",
              decimals: 18,
            },
            rpcUrls: [
              import.meta.env.VITE_GIWA_RPC_URL ||
                "https://rpc-testnet.giwa.io",
            ],
            blockExplorerUrls: [
              "https://sepolia-explorer.giwa.io",
            ],
          },
        ],
      });
    }
  }

  const accounts = (await provider.request({
    method: "eth_requestAccounts",
  })) as Address[];

  if (!accounts[0]) {
    throw new Error("Wallet returned no account.");
  }

  const { createWalletClient } = await import("viem");

  const wallet = createWalletClient({
    account: accounts[0],
    chain: giwaChain,
    transport: custom(provider as any),
  });

  return {
    address: accounts[0],
    wallet,
  };
}

export type UnsignedPlan = {
  title: string;
  summary: string;
  to: Address;
  data: Hex;
  value?: bigint;
  gas?: bigint;
  estimatedGasCostWei?: bigint;
  details: Array<{
    label: string;
    value: string;
  }>;
  warnings?: string[];
};

export function formatNative(value?: bigint): string {
  if (value === undefined) {
    return "Not available";
  }

  const amount = Number(value) / 1e18;

  return `${amount.toFixed(6)} ETH`;
}

/**
 * Return the verified V4 Launch core addresses.
 *
 * All addresses come from the pinned SDK deployment catalog.
 */
export function getLaunchCore() {
  assertDeployment();

  const launch = deployment.contracts.launch;

  return {
    configRegistry: launch.configRegistry,
    launchFactory: launch.factory,
    graduationAdapter:
      launch.graduationAdapter ?? zeroAddress,
    feePolicy: launch.feePolicy ?? zeroAddress,
  };
}

/**
 * Create the V4 launch curve client.
 *
 * IMPORTANT:
 * AmmoraV4LaunchCurveClient requires THREE arguments:
 *
 * 1. PublicClient
 * 2. Curve address
 * 3. V4 core deployment addresses
 */
export function createCurveClient(
  curve: Address,
  client: PublicClient = publicClient()
): AmmoraV4LaunchCurveClient {
  assertDeployment();

  const core = getLaunchCore();

  return new AmmoraV4LaunchCurveClient(
    client,
    curve,
    core
  );
}

/**
 * Create the Ammora Swap client.
 *
 * IMPORTANT:
 * AmmoraSwapClient has a private constructor.
 * Use its official asynchronous static create() method.
 *
 * The deployment catalog and pool profiles are taken
 * directly from the installed Ammora SDK.
 */
export async function createSwapClient(
  client: PublicClient = publicClient()
): Promise<AmmoraSwapClient> {
  assertDeployment();

  return await AmmoraSwapClient.create(client, {
    deploymentCatalog: {
      [CHAIN_ID]: deployment,
    },
    factoryProfiles: giwaSepoliaAutoRoutePoolProfiles,
  });
}

/**
 * Verify the connected RPC and the SDK deployment.
 */
export async function verifyChain() {
  const d = assertDeployment();

  const pc = publicClient();

  const [
    chainId,
    registryCode,
    factoryCode,
  ] = await Promise.all([
    pc.getChainId(),

    pc.getBytecode({
      address: d.contracts.launch.configRegistry as Address,
    }),

    pc.getBytecode({
      address: d.contracts.launch.factory as Address,
    }),
  ]);

  if (chainId !== CHAIN_ID) {
    throw new Error(
      `RPC reports chain ${chainId}; expected ${CHAIN_ID}.`
    );
  }

  if (!registryCode || registryCode === "0x") {
    throw new Error(
      "No Registry bytecode at SDK catalog address."
    );
  }

  if (!factoryCode || factoryCode === "0x") {
    throw new Error(
      "No Factory bytecode at SDK catalog address."
    );
  }

  return {
    chainId,
    registry: d.contracts.launch.configRegistry,
    factory: d.contracts.launch.factory,
  };
}
