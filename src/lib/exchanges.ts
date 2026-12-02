// Well-known exchange hot wallets on Solana. Every address here was checked by hand
// against its public label on Solscan (2 December 2026). Only add an address once
// Solscan shows the exchange label for it.

export interface ExchangeWallet {
  exchange: string;
  label: string; // the Solscan label
}

export const EXCHANGE_WALLETS: Record<string, ExchangeWallet> = {
  "5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9": { exchange: "Binance", label: "Binance 2" },
  "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM": { exchange: "Binance", label: "Binance 3" },
  H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS: { exchange: "Coinbase", label: "Coinbase 1" },
  "2AQdpHJ2JpcEgPiATUXjQxA8QmafFegfQwSLWSprPicm": { exchange: "Coinbase", label: "Coinbase 2" },
  "5VCwKtCXgCJ6kit5FybXjvriW3xELsFDhYrPSqtJNmcD": { exchange: "OKX", label: "OKX Hot Wallet" },
  AC5RDfQFmDS1deWZos921JfqscXdByf8BKHs5ACWjtW2: { exchange: "Bybit", label: "Bybit Hot Wallet" },
  FWznbcNXWQuHTawe9RxvQ2LdCENssh12dsznf4RiouN5: { exchange: "Kraken", label: "Kraken Hot Wallet" },
  BmFdpraQhkiDQE6SnfG5omcA1VwzqfXrwtNYBwWTymy6: { exchange: "KuCoin", label: "KuCoin Hot Wallet" },
  u6PJ8DtQuPFnfmwHbGFULQ4u4EgjDiyYKjVEsynXq2w: { exchange: "Gate", label: "Gate Hot Wallet" },
  ASTyfSima4LLAdDgoFGkgqoKowG1LZFDr9fAQrg7iaJZ: { exchange: "MEXC", label: "MEXC" },
};

export function exchangeFor(address: string | null | undefined): ExchangeWallet | null {
  return address ? (EXCHANGE_WALLETS[address] ?? null) : null;
}

export const solscanAccount = (a: string) => `https://solscan.io/account/${a}`;
