/**
 * Voluntary-support configuration (the only place addresses live).
 * Edit the `address` values here; each tab reads the matching entry.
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
    address: "bc1qfe6a8lv99skejredlhszp3xq4rn26u3vw4pzge",
    uriScheme: "bitcoin",
  },
  ethereum: {
    network: "ethereum",
    networkLabel: "Base Mainnet",
    ticker: "ETH",
    address: "0xF38E95098f97F9E0232BB128F3436ccE1478E534",
    uriScheme: null,
  },
  cardano: {
    network: "cardano",
    networkLabel: "Cardano (ADA) mainnet",
    ticker: "ADA",
    address: "addr1q9c4guuj8x4lkewp48euq9k7r02uw6q5q4gg28gjh0t2unqvwafudk94lz2heayvxynh95kncz70mzpcc9ejhlv0ejjqr4zjx8",
    uriScheme: null,
  },
  midnight: {
    network: "midnight",
    networkLabel: "Unshielded",
    ticker: "NIGHT",
    address: "mn_addr1r0fntu86xulcgm86mu2nd3awkkty9yr3a70am4tknk4zczyq22xsl046t7",
    uriScheme: null,
  },
  bittensor: {
    network: "bittensor",
    networkLabel: "Bittensor (TAO) mainnet",
    ticker: "TAO",
    address: "5FZ5UCkefXUykUxuXLX3EngyWXd3YbJJLHDftgNGbLdqezDB",
    uriScheme: null,
  },
};

export function isPlaceholderAddress(address: string): boolean {
  return /REPLACE/i.test(address);
}

export function qrPayload(config: SupportNetworkConfig): string {
  return config.uriScheme ? `${config.uriScheme}:${config.address}` : config.address;
}
