import { describe, expect, it } from "vitest";
import { formatTokenAmount, fromUIAmount, hasPendingMultiplier, parseTokenAmount, toUIAmount, WAD } from "@/lib/b20";

describe("B20 amount conversion", () => {
  it("keeps raw balances fixed while doubling share-equivalent UI balances", () => {
    const raw = parseTokenAmount("100", 8)!;
    expect(toUIAmount(raw, WAD)).toBe(raw);
    expect(toUIAmount(raw, 2n * WAD)).toBe(parseTokenAmount("200", 8));
    expect(raw).toBe(parseTokenAmount("100", 8));
  });

  it("handles reverse splits and documents integer round-down behavior", () => {
    const raw = parseTokenAmount("100", 8)!;
    expect(toUIAmount(raw, WAD / 2n)).toBe(parseTokenAmount("50", 8));
    expect(fromUIAmount(1n, 3n * WAD)).toBe(0n);
    expect(toUIAmount(fromUIAmount(1n, 3n * WAD), 3n * WAD)).toBe(0n);
  });

  it("parses exact token units and only treats future effectiveAt as pending", () => {
    expect(parseTokenAmount("1.23456789", 8)).toBe(123_456_789n);
    expect(parseTokenAmount("1.234567891", 8)).toBeNull();
    expect(formatTokenAmount(123_456_789n, 8, 4)).toBe("1.2345");
    expect(hasPendingMultiplier(101n, 100n)).toBe(true);
    expect(hasPendingMultiplier(100n, 100n)).toBe(false);
    expect(hasPendingMultiplier(0n, 100n)).toBe(false);
  });
});
