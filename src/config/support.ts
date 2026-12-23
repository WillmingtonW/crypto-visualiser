/**
 * Voluntary-support configuration (the only place addresses live).
 *
 * Replace each `address` below with a receiving address you control. While the value still
 * contains "REPLACE", the support field shows a placeholder warning so nobody sends funds
 * to a non-address by mistake.
 */
export type SupportNetworkId = "bitcoin" | "ethereum" | "cardano" | "midnight" | "bittensor";

export interface SupportNetworkConfig {
  network: SupportNetworkId;
  /** Human label, always shown next to the address so donors never mix networks. */
  networkLabel: string;
  ticker: string;
  address: string;
  /** Optional BIP21 / CIP-13 style URI prefix used inside the QR code. */
  uriScheme: string | null;
}

export const SUPPORT_CONFIG: Record<SupportNetworkId, SupportNetworkConfig> = {
  bitcoin: {
    network: "bitcoin",
    networkLabel: "Bitcoin (BTC) mainnet",
    ticker: "BTC",
    address: "bc1q-REPLACE-WITH-TRB-BITCOIN-ADDRESS",
    uriScheme: "bitcoin",
  },
  ethereum: {
    network: "ethereum",
    networkLabel: "Ethereum (ETH) mainnet",
    ticker: "ETH",
    address: "0xREPLACE-WITH-TRB-ETHEREUM-ADDRESS",
    uriScheme: null,
  },
  cardano: {
    network: "cardano",
    networkLabel: "Cardano (ADA) mainnet",
    ticker: "ADA",
    address: "addr1-REPLACE-WITH-TRB-CARDANO-ADDRESS",
    uriScheme: null,
  },
  midnight: {
    network: "midnight",
    networkLabel: "Midnight (NIGHT) mainnet",
    ticker: "NIGHT",
    address: "mn_addr-REPLACE-WITH-TRB-MIDNIGHT-ADDRESS",
    uriScheme: null,
  },
  bittensor: {
    network: "bittensor",
    networkLabel: "Bittensor (TAO) mainnet",
    ticker: "TAO",
    address: "5REPLACE-WITH-TRB-BITTENSOR-ADDRESS",
    uriScheme: null,
  },
};

export function isPlaceholderAddress(address: string): boolean {
  return /REPLACE/i.test(address);
}

export function qrPayload(config: SupportNetworkConfig): string {
  return config.uriScheme ? `${config.uriScheme}:${config.address}` : config.address;
}
