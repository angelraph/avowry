// Which chain a wallet lives on, and where to look things up for it.
// Solana is Avowry's home and record layer; EVM wallets can be added to the same statement.

export const EVM_NETWORKS: { id: string; name: string; explorer: string }[] = [
  { id: "eth", name: "Ethereum", explorer: "https://etherscan.io" },
  { id: "base", name: "Base", explorer: "https://basescan.org" },
  { id: "arbitrum", name: "Arbitrum", explorer: "https://arbiscan.io" },
  { id: "optimism", name: "Optimism", explorer: "https://optimistic.etherscan.io" },
  { id: "polygon_pos", name: "Polygon", explorer: "https://polygonscan.com" },
  { id: "bsc", name: "BNB Chain", explorer: "https://bscscan.com" },
  { id: "avax", name: "Avalanche", explorer: "https://snowtrace.io" },
];

export const isEvmAddress = (a: string) => /^0x[0-9a-fA-F]{40}$/.test(a);

/** EVM addresses are compared in lower case; Solana addresses are case-sensitive. */
export const normalizeWallet = (a: string) => (isEvmAddress(a) ? a.toLowerCase() : a);

export function networkName(id: string | undefined): string {
  if (!id || id === "solana") return "Solana";
  return EVM_NETWORKS.find((n) => n.id === id)?.name ?? id;
}

export function txUrl(network: string | undefined, hash: string): string {
  if (!network || network === "solana") return `https://solscan.io/tx/${hash}`;
  const n = EVM_NETWORKS.find((x) => x.id === network);
  return `${n?.explorer ?? "https://etherscan.io"}/tx/${hash}`;
}

export function addressUrl(network: string | undefined, address: string): string {
  if (!network || network === "solana") return `https://solscan.io/account/${address}`;
  const n = EVM_NETWORKS.find((x) => x.id === network);
  return `${n?.explorer ?? "https://etherscan.io"}/address/${address}`;
}
