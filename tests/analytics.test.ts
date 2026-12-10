import { describe, expect, it } from "vitest";
import { calculateConcentration, calculateRebalance, REFERENCE_VALUE_DECIMALS } from "@/lib/analytics";
import { formatUnits } from "viem";

const positions = [
  { tokenAddress: "0x1", targetBps: 5000, rawBalance: 6_000_000_000n, decimals: 8, navPrice: 1 },
  { tokenAddress: "0x2", targetBps: 5000, rawBalance: 4_000_000_000n, decimals: 8, navPrice: 1 },
];

describe("concentration analytics", () => {
  it("computes HHI, effective constituents, and boundary assets", () => {
    const result = calculateConcentration([{ tokenAddress: "0x1", weightBps: 6000 }, { tokenAddress: "0x2", weightBps: 4000 }]);
    expect(result.hhiScaled).toBe(52_000_000);
    expect(result.effectiveConstituents).toBeCloseTo(1.9230769);
    expect(result.largest?.weightBps).toBe(6000);
    expect(result.smallest?.weightBps).toBe(4000);
  });
});

describe("rebalance previews", () => {
  it("derives observed value weights and threshold recommendations", () => {
    const result = calculateRebalance(positions, 500);
    expect(result.rows.map((row) => row.observedBps)).toEqual([6000, 4000]);
    expect(result.rows.map((row) => row.differenceBps)).toEqual([-1000, 1000]);
    expect(result.rows.every((row) => row.thresholdExceeded)).toBe(true);
    expect(result.rows[0].direction).toBe("reduce");
    expect(formatUnits(result.totalReferenceValueScaled, REFERENCE_VALUE_DECIMALS)).toBe("100");
  });

  it("does not multiply raw balances by both total-return NAV and the B20 multiplier", () => {
    const result = calculateRebalance([
      { tokenAddress: "0x1", targetBps: 5000, rawBalance: 100_000_000n, decimals: 8, navPrice: 2 },
      { tokenAddress: "0x2", targetBps: 5000, rawBalance: 100_000_000n, decimals: 8, navPrice: 2 },
    ], 500);
    expect(result.rows.map((row) => row.observedBps)).toEqual([5000, 5000]);
    expect(result.rows.every((row) => row.direction === "maintain")).toBe(true);
  });

  it("rejects zero-value positions and invalid target totals", () => {
    expect(() => calculateRebalance(positions.map((position) => ({ ...position, rawBalance: 0n })), 500)).toThrow("greater than zero");
    expect(() => calculateRebalance([{ ...positions[0], targetBps: 9000 }], 500)).toThrow("total 100%");
  });
});
