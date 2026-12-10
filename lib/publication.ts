import { parseEventLogs, type Address, type Hash, type TransactionReceipt } from "viem";
import type { IndexDefinitionInput } from "@/lib/indexes";
import { registryAbi } from "@/lib/registry-abi";

type SubmissionBase = {
  registryAddress: Address;
  account: Address;
  definition: IndexDefinitionInput;
};

export type PublicationSubmission = SubmissionBase & (
  | { operation: "create" }
  | { operation: "update"; indexId: bigint }
);

type PublicationReceipt = Pick<TransactionReceipt, "logs" | "status" | "transactionHash">;
type ConfirmationBase = { indexId: bigint; version: bigint; transactionHash: Hash };
export type PublicationConfirmation = ConfirmationBase & (
  | { operation: "create" | "update" }
  | { operation: "status"; active: boolean }
);

function sameAddress(left: string, right: string) {
  return left.toLowerCase() === right.toLowerCase();
}

function matchesDefinition(
  event: { name: string; description: string; constituents: readonly string[]; weights: readonly number[] },
  definition: IndexDefinitionInput,
) {
  return event.name === definition.name.trim()
    && event.description === definition.description.trim()
    && event.constituents.length === definition.constituents.length
    && event.weights.length === definition.constituents.length
    && definition.constituents.every((constituent, index) => sameAddress(event.constituents[index], constituent.tokenAddress) && event.weights[index] === constituent.weightBps);
}

export function getPublicationConfirmation(receipt: PublicationReceipt | undefined, submission: PublicationSubmission | null): PublicationConfirmation | null {
  if (!receipt || !submission || receipt.status !== "success") return null;
  if (submission.operation === "create") {
    const events = parseEventLogs({ abi: registryAbi, eventName: "IndexCreated", logs: receipt.logs });
    const event = events.find((log) => sameAddress(log.address, submission.registryAddress)
      && sameAddress(log.args.creator, submission.account)
      && sameAddress(log.args.owner, submission.account)
      && matchesDefinition(log.args, submission.definition));
    return event ? { operation: "create", indexId: event.args.indexId, version: 1n, transactionHash: receipt.transactionHash } : null;
  }
  const events = parseEventLogs({ abi: registryAbi, eventName: "IndexUpdated", logs: receipt.logs });
  const event = events.find((log) => sameAddress(log.address, submission.registryAddress)
    && log.args.indexId === submission.indexId
    && sameAddress(log.args.owner, submission.account)
    && matchesDefinition(log.args, submission.definition));
  if (!event) return null;
  const status = parseEventLogs({ abi: registryAbi, eventName: "IndexStatusChanged", logs: receipt.logs }).find((log) => sameAddress(log.address, submission.registryAddress)
    && log.args.indexId === event.args.indexId
    && log.args.version === event.args.version);
  if (status) return { operation: "status", active: status.args.active, indexId: event.args.indexId, version: event.args.version, transactionHash: receipt.transactionHash };
  return { operation: "update", indexId: event.args.indexId, version: event.args.version, transactionHash: receipt.transactionHash };
}
