import type { Address, Hash } from "viem";
import { describe, expect, it } from "vitest";
import { getPublicationConfirmation, type PublicationSubmission } from "@/lib/publication";
import { indexCreatedLog, indexStatusChangedLog, indexUpdatedLog, TEST_TX_HASH } from "./registry-log-utils";

const account = "0x0000000000000000000000000000000000000001" as Address;
const registryAddress = "0x0000000000000000000000000000000000000003" as Address;
const otherAddress = "0x0000000000000000000000000000000000000004" as Address;
const definition = {
  name: "AI Index",
  description: "Methodology",
  constituents: [{ tokenAddress: "0x0000000000000000000000000000000000000002" as Address, weightBps: 10_000 }],
};
const createSubmission: PublicationSubmission = { operation: "create", registryAddress, account, definition };
const replacementHash = "0x2222222222222222222222222222222222222222222222222222222222222222" as Hash;

function receipt(logs: ReturnType<typeof indexCreatedLog>[], transactionHash = TEST_TX_HASH) {
  return { status: "success" as const, transactionHash, logs };
}

describe("publication confirmation", () => {
  it("requires and returns a matching creation event with the mined hash", () => {
    const result = getPublicationConfirmation(receipt([indexCreatedLog(registryAddress, account, definition)], replacementHash), createSubmission);
    expect(result).toEqual({ operation: "create", indexId: 7n, version: 1n, transactionHash: replacementHash });
  });

  it("does not confirm a successful cancellation or unrelated registry event", () => {
    expect(getPublicationConfirmation(receipt([], replacementHash), createSubmission)).toBeNull();
    expect(getPublicationConfirmation(receipt([indexCreatedLog(otherAddress, account, definition)]), createSubmission)).toBeNull();
    expect(getPublicationConfirmation(receipt([indexCreatedLog(registryAddress, otherAddress, definition)]), createSubmission)).toBeNull();
  });

  it("rejects an event for a different submitted definition", () => {
    const changed = { ...definition, name: "Changed while pending" };
    expect(getPublicationConfirmation(receipt([indexCreatedLog(registryAddress, account, changed)]), createSubmission)).toBeNull();
  });

  it("accepts a later emitted update version without predicting it", () => {
    const submission: PublicationSubmission = { operation: "update", registryAddress, account, definition, indexId: 7n };
    expect(getPublicationConfirmation(receipt([indexUpdatedLog(registryAddress, account, definition, 7n, 8n)]), submission)).toEqual({ operation: "update", indexId: 7n, version: 8n, transactionHash: TEST_TX_HASH });
    expect(getPublicationConfirmation(receipt([indexUpdatedLog(registryAddress, account, definition, 8n, 3n)]), submission)).toBeNull();
  });

  it("resolves a paired status change as its own mined operation", () => {
    const submission: PublicationSubmission = { operation: "update", registryAddress, account, definition, indexId: 7n };
    const logs = [indexUpdatedLog(registryAddress, account, definition, 7n, 4n), indexStatusChangedLog(registryAddress, 7n, false, 4n)];
    expect(getPublicationConfirmation(receipt(logs), submission)).toEqual({ operation: "status", active: false, indexId: 7n, version: 4n, transactionHash: TEST_TX_HASH });
  });

  it("does not pair a status event from a different version", () => {
    const submission: PublicationSubmission = { operation: "update", registryAddress, account, definition, indexId: 7n };
    const logs = [indexUpdatedLog(registryAddress, account, definition, 7n, 5n), indexStatusChangedLog(registryAddress, 7n, false, 4n)];
    expect(getPublicationConfirmation(receipt(logs), submission)).toEqual({ operation: "update", indexId: 7n, version: 5n, transactionHash: TEST_TX_HASH });
  });
});
