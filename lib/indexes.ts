import { isAddress, type Address } from "viem";
import { MAX_CONSTITUENTS, TOTAL_BASIS_POINTS } from "@/lib/config";

export type IndexConstituent = { tokenAddress: Address; weightBps: number };

export type IndexDefinitionInput = {
  name: string;
  description: string;
  constituents: IndexConstituent[];
};

export type IndexDraft = IndexDefinitionInput & {
  draftId: string;
  updatedAt: string;
};

export type RegistryIndex = IndexDefinitionInput & {
  indexId: bigint;
  creator: Address;
  owner: Address;
  createdAt: bigint;
  updatedAt: bigint;
  version: bigint;
  active: boolean;
};

export function sumWeights(constituents: IndexConstituent[]) {
  return constituents.reduce((total, constituent) => total + constituent.weightBps, 0);
}

export function parsePercentageToBps(value: string): number | null {
  const match = /^(0|[1-9]\d{0,2})(?:\.(\d{0,2}))?$/.exec(value.trim());
  if (!match) return null;
  const whole = Number(match[1]);
  const fraction = Number((match[2] || "").padEnd(2, "0") || "0");
  const basisPoints = whole * 100 + fraction;
  return basisPoints <= TOTAL_BASIS_POINTS ? basisPoints : null;
}

export function equalWeights(count: number): number[] {
  if (!Number.isInteger(count) || count <= 0 || count > MAX_CONSTITUENTS) return [];
  const base = Math.floor(TOTAL_BASIS_POINTS / count);
  const remainder = TOTAL_BASIS_POINTS - base * count;
  return Array.from({ length: count }, (_, index) => base + (index < remainder ? 1 : 0));
}

export function moveConstituent(constituents: IndexConstituent[], from: number, to: number) {
  if (from === to || from < 0 || to < 0 || from >= constituents.length || to >= constituents.length) return constituents;
  const next = [...constituents];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

function utf8Length(value: string) {
  return new TextEncoder().encode(value).length;
}

export function validateIndexDefinition(input: IndexDefinitionInput, supportedAddresses?: Set<string>): string[] {
  const errors: string[] = [];
  const name = input.name.trim();
  if (!name) errors.push("Enter an index name.");
  if (utf8Length(name) > 80) errors.push("Index name must be at most 80 UTF-8 bytes.");
  if (utf8Length(input.description.trim()) > 1200) errors.push("Description must be at most 1,200 UTF-8 bytes.");
  if (input.constituents.length === 0) errors.push("Add at least one supported stock.");
  if (input.constituents.length > MAX_CONSTITUENTS) errors.push(`Use no more than ${MAX_CONSTITUENTS} constituents.`);
  const addresses = new Set<string>();
  for (const constituent of input.constituents) {
    if (!isAddress(constituent.tokenAddress)) {
      errors.push("Every constituent must have a valid token contract address.");
      continue;
    }
    const normalized = constituent.tokenAddress.toLowerCase();
    if (addresses.has(normalized)) errors.push("Duplicate token addresses are not allowed.");
    addresses.add(normalized);
    if (supportedAddresses && !supportedAddresses.has(normalized)) errors.push("Every constituent must come from the current supported stock list.");
    if (!Number.isInteger(constituent.weightBps) || constituent.weightBps <= 0) errors.push("Every constituent needs a weight greater than zero.");
  }
  if (input.constituents.length > 0 && sumWeights(input.constituents) !== TOTAL_BASIS_POINTS) errors.push("Allocations must total exactly 100% (10,000 basis points).");
  return [...new Set(errors)];
}
