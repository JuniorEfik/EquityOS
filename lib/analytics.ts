import { parseUnits } from "viem";
import { TOTAL_BASIS_POINTS } from "@/lib/config";
import type { IndexConstituent } from "@/lib/indexes";

export const NAV_DECIMALS = 8;
export const VALUE_DECIMALS = 36;
export const REFERENCE_VALUE_DECIMALS = NAV_DECIMALS + VALUE_DECIMALS;

export type RebalancePosition = {
  tokenAddress: string;
  targetBps: number;
  rawBalance: bigint;
  decimals: number;
  navPrice: number;
};

export type RebalanceRow = RebalancePosition & {
  observedBps: number;
  differenceBps: number;
  thresholdExceeded: boolean;
  direction: "increase" | "reduce" | "maintain";
  adjustmentValueScaled: bigint;
  currentValueScaled: bigint;
};

export function calculateConcentration(constituents: IndexConstituent[]) {
  if (!constituents.length) return { hhiScaled: 0, effectiveConstituents: 0, largest: null, smallest: null };
  const sorted = [...constituents].sort((left, right) => right.weightBps - left.weightBps);
  const hhiScaled = constituents.reduce((sum, item) => sum + item.weightBps * item.weightBps, 0);
  return {
    hhiScaled,
    effectiveConstituents: hhiScaled ? 100_000_000 / hhiScaled : 0,
    largest: sorted[0],
    smallest: sorted[sorted.length - 1],
  };
}

function navScaled(navPrice: number) {
  if (!Number.isFinite(navPrice) || navPrice <= 0) throw new Error("A positive NAV reference is required");
  return parseUnits(navPrice.toFixed(NAV_DECIMALS), NAV_DECIMALS);
}

function distributeObservedWeights(values: bigint[]) {
  const total = values.reduce((sum, value) => sum + value, 0n);
  if (total === 0n) throw new Error("Observed position value must be greater than zero");
  const rows = values.map((value, index) => {
    const scaled = value * BigInt(TOTAL_BASIS_POINTS);
    return { index, weight: Number(scaled / total), remainder: scaled % total };
  });
  let remainder = TOTAL_BASIS_POINTS - rows.reduce((sum, row) => sum + row.weight, 0);
  const ordered = [...rows].sort((left, right) => left.remainder === right.remainder ? left.index - right.index : left.remainder > right.remainder ? -1 : 1);
  for (const row of ordered) {
    if (remainder === 0) break;
    rows[row.index].weight += 1;
    remainder -= 1;
  }
  return rows.map((row) => row.weight);
}

export function calculateRebalance(positions: RebalancePosition[], thresholdBps: number) {
  if (!positions.length) throw new Error("At least one position is required");
  if (!Number.isInteger(thresholdBps) || thresholdBps < 0 || thresholdBps > TOTAL_BASIS_POINTS) throw new Error("Invalid drift threshold");
  if (positions.reduce((sum, position) => sum + position.targetBps, 0) !== TOTAL_BASIS_POINTS) throw new Error("Target allocation must total 100%");
  const values = positions.map((position) => {
    if (position.rawBalance < 0n || !Number.isInteger(position.decimals) || position.decimals < 0 || position.decimals > VALUE_DECIMALS) throw new Error("Invalid raw position");
    return position.rawBalance * navScaled(position.navPrice) * 10n ** BigInt(VALUE_DECIMALS - position.decimals);
  });
  const total = values.reduce((sum, value) => sum + value, 0n);
  const observedWeights = distributeObservedWeights(values);
  const rows = positions.map((position, index): RebalanceRow => {
    const currentValueScaled = values[index];
    const targetValueScaled = total * BigInt(position.targetBps) / BigInt(TOTAL_BASIS_POINTS);
    const valueDifference = targetValueScaled - currentValueScaled;
    const differenceBps = position.targetBps - observedWeights[index];
    return {
      ...position,
      observedBps: observedWeights[index],
      differenceBps,
      thresholdExceeded: Math.abs(differenceBps) > thresholdBps,
      direction: valueDifference > 0n ? "increase" : valueDifference < 0n ? "reduce" : "maintain",
      adjustmentValueScaled: valueDifference < 0n ? -valueDifference : valueDifference,
      currentValueScaled,
    };
  });
  return { rows, totalReferenceValueScaled: total, thresholdBps, valueDecimals: REFERENCE_VALUE_DECIMALS };
}
