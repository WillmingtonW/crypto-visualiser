import { describe, expect, it } from "vitest";
import {
  findNewCardanoAddressTx,
  netLovelaceForAddress,
  normalizeBlockchairAddressTxs,
  normalizeBlockchairTx,
  parseCardanoWatchInput,
  summarizeCardanoTx,
  type CardanoTxRaw,
} from "./cardanoWatch";

const TXID = "c7b10dd1644df828ca0aee0a9e318ece718b2deaf0f963fc334d2d52705dbb2d";
const SHELLEY = "addr1qx2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgse35a3x";
const BYRON = "Ae2tdPwUPEZEDRULLq26qnRYMeb9oDePYHaU5YgG7QUJvG1xRy2QCepNw5x";

function tx(overrides: Partial<CardanoTxRaw> = {}): CardanoTxRaw {
  return {
    txid: TXID,
    blockHeight: 14_327_753,
    fees: 169_197,
    totalOutput: 31_361_606,
    inputs: [{ address: BYRON, lovelace: 31_530_803 }],
    outputs: [
      { address: "Ae2other", lovelace: 9_830_803 },
      { address: BYRON, lovelace: 21_530_803 },
    ],
    ...overrides,
  };
}

describe("parseCardanoWatchInput", () => {
  it("accepts txids, shelley and byron addresses", () => {
    expect(parseCardanoWatchInput(` ${TXID.toUpperCase()} `)).toEqual({
      ok: true,
      target: { kind: "tx", id: TXID },
    });
    expect(parseCardanoWatchInput(SHELLEY)).toEqual({ ok: true, target: { kind: "address", id: SHELLEY } });
    expect(parseCardanoWatchInput(BYRON)).toEqual({ ok: true, target: { kind: "address", id: BYRON } });
  });

  it("rejects empty, testnet, stake and unknown inputs with a reason", () => {
    expect(parseCardanoWatchInput("").ok).toBe(false);
    const testnet = parseCardanoWatchInput("addr_test1qz2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgs68faae");
    expect(!testnet.ok && testnet.reason).toMatch(/testnet/i);
    expect(parseCardanoWatchInput("stake1uy89kzrdlpaz5rzu8x95r4qnlpqhd3f8mf09edjp73vcs3qhktrtm").ok).toBe(false);
    expect(parseCardanoWatchInput("bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq").ok).toBe(false);
  });
});

describe("Cardano tx matching and summary", () => {
  it("computes net lovelace for an address", () => {
    expect(netLovelaceForAddress(tx(), BYRON)).toBe(21_530_803 - 31_530_803);
    expect(netLovelaceForAddress(tx(), "Ae2other")).toBe(9_830_803);
  });

  it("only matches history rows that were not present at watch start", () => {
    const old = tx({ txid: "1".repeat(64) });
    const fresh = tx({ txid: "2".repeat(64) });
    expect(findNewCardanoAddressTx([old], new Set(["1".repeat(64)]))).toBeNull();
    expect(findNewCardanoAddressTx([fresh, old], new Set(["1".repeat(64)]))?.txid).toBe("2".repeat(64));
  });

  it("summarises an included tx with confirmations from the tip", () => {
    const summary = summarizeCardanoTx(tx(), { kind: "tx", id: TXID }, 14_327_757);
    expect(summary).toMatchObject({
      network: "cardano",
      status: "confirmed",
      confirmations: 5,
      blockHeight: 14_327_753,
      amountLabel: "Total output",
      amount: "31.36 ₳",
      fee: "0.169197 ₳",
    });
    const net = summarizeCardanoTx(tx(), { kind: "address", id: BYRON }, null);
    expect(net.amountLabel).toBe("Net to address");
    expect(net.amount).toBe("-10.00 ₳");
    expect(net.confirmations).toBe(1);
  });

  it("treats a row without a block height as still pending", () => {
    const summary = summarizeCardanoTx(tx({ blockHeight: null }), { kind: "tx", id: TXID }, 14_327_757);
    expect(summary.status).toBe("pending");
    expect(summary.confirmations).toBe(0);
  });
});

describe("Blockchair watch payloads", () => {
  it("normalises /raw/transaction/:id", () => {
    const parsed = normalizeBlockchairTx(
      {
        data: {
          [TXID]: {
            transaction: {
              ctsBlockHeight: 14_327_753,
              ctsFees: { getCoin: "169197" },
              ctsTotalOutput: { getCoin: "31361606" },
              ctsInputs: [{ ctaAddress: BYRON, ctaAmount: { getCoin: "31530803" } }],
              ctsOutputs: [{ ctaAddress: BYRON, ctaAmount: { getCoin: "21530803" } }],
            },
          },
        },
      },
      TXID,
    );
    expect(parsed).toMatchObject({ txid: TXID, blockHeight: 14_327_753, fees: 169_197, totalOutput: 31_361_606 });
    expect(parsed?.outputs).toEqual([{ address: BYRON, lovelace: 21_530_803 }]);
    expect(normalizeBlockchairTx({ data: null }, TXID)).toBeNull();
    expect(normalizeBlockchairTx({ data: { [TXID]: null } }, TXID)).toBeNull();
  });

  it("normalises /raw/address/:addr history rows", () => {
    const rows = normalizeBlockchairAddressTxs(
      {
        data: {
          [BYRON]: {
            address: {
              caTxList: [
                {
                  ctbId: TXID,
                  ctbFees: { getCoin: "169197" },
                  ctbOutputSum: "31361606",
                  ctbInputs: [{ ctaAddress: BYRON, ctaAmount: { getCoin: "31530803" } }],
                  ctbOutputs: [],
                },
              ],
            },
          },
        },
      },
      BYRON,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ txid: TXID, blockHeight: null, fees: 169_197, totalOutput: 31_361_606 });
    expect(normalizeBlockchairAddressTxs({ data: null }, BYRON)).toEqual([]);
  });
});
