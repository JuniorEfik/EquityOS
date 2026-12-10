import { describe, expect, it } from "vitest";
import { equalWeights, moveConstituent, parsePercentageToBps, sumWeights, validateIndexDefinition, type IndexConstituent } from "@/lib/indexes";

const first = "0x0000000000000000000000000000000000000001";
const second = "0x0000000000000000000000000000000000000002";
const constituents: IndexConstituent[] = [{ tokenAddress: first, weightBps: 6000 }, { tokenAddress: second, weightBps: 4000 }];

describe("basis-point allocation math", () => {
  it("parses decimal percentages without floating-point weights", () => {
    expect(parsePercentageToBps("35.25")).toBe(3525);
    expect(parsePercentageToBps("100")).toBe(10_000);
    expect(parsePercentageToBps("0.01")).toBe(1);
    expect(parsePercentageToBps("100.01")).toBeNull();
    expect(parsePercentageToBps("1.001")).toBeNull();
    expect(parsePercentageToBps("-2")).toBeNull();
  });

  it("distributes equal weights with an exact integer remainder", () => {
    expect(equalWeights(3)).toEqual([3334, 3333, 3333]);
    expect(sumWeights(constituents.map((item, index) => ({ ...item, weightBps: equalWeights(2)[index] })))).toBe(10_000);
    for (let count = 1; count <= 20; count += 1) expect(equalWeights(count).reduce((sum, value) => sum + value, 0)).toBe(10_000);
  });

  it("reorders constituents without changing their identity or weight", () => {
    expect(moveConstituent(constituents, 0, 1)).toEqual([constituents[1], constituents[0]]);
  });
});

describe("index validation", () => {
  it("accepts a valid supported definition", () => {
    expect(validateIndexDefinition({ name: "AI Infrastructure", description: "Target methodology", constituents }, new Set([first, second]))).toEqual([]);
  });

  it("rejects duplicates, unsupported assets, zero weights, and invalid totals", () => {
    expect(validateIndexDefinition({ name: "Duplicate", description: "", constituents: [{ tokenAddress: first, weightBps: 5000 }, { tokenAddress: first, weightBps: 5000 }] })).toContain("Duplicate token addresses are not allowed.");
    expect(validateIndexDefinition({ name: "Unsupported", description: "", constituents }, new Set([first]))).toContain("Every constituent must come from the current supported stock list.");
    expect(validateIndexDefinition({ name: "Zero", description: "", constituents: [{ tokenAddress: first, weightBps: 0 }, { tokenAddress: second, weightBps: 10_000 }] })).toContain("Every constituent needs a weight greater than zero.");
    expect(validateIndexDefinition({ name: "Invalid", description: "", constituents: [{ tokenAddress: first, weightBps: 9000 }] })).toContain("Allocations must total exactly 100% (10,000 basis points).");
  });
});
