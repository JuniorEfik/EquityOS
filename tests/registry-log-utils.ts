import { encodeAbiParameters, encodeEventTopics, type Address, type Hash, type TransactionReceipt } from "viem";
import type { IndexDefinitionInput } from "@/lib/indexes";
import { registryAbi } from "@/lib/registry-abi";

export const TEST_TX_HASH = "0x1111111111111111111111111111111111111111111111111111111111111111" as Hash;

function receiptLog(address: Address, data: Hash, topics: [Hash, ...Hash[]]) {
  return { address, data, topics } as TransactionReceipt["logs"][number];
}

export function indexCreatedLog(registryAddress: Address, account: Address, definition: IndexDefinitionInput, indexId = 7n) {
  const topics = encodeEventTopics({ abi: registryAbi, eventName: "IndexCreated", args: { indexId, creator: account, owner: account } }) as [Hash, ...Hash[]];
  const data = encodeAbiParameters(
    [{ type: "string" }, { type: "string" }, { type: "address[]" }, { type: "uint16[]" }, { type: "uint64" }],
    [definition.name, definition.description, definition.constituents.map((item) => item.tokenAddress), definition.constituents.map((item) => item.weightBps), 1n],
  );
  return receiptLog(registryAddress, data, topics);
}

export function indexUpdatedLog(registryAddress: Address, account: Address, definition: IndexDefinitionInput, indexId = 7n, version = 2n) {
  const topics = encodeEventTopics({ abi: registryAbi, eventName: "IndexUpdated", args: { indexId, owner: account } }) as [Hash, ...Hash[]];
  const data = encodeAbiParameters(
    [{ type: "string" }, { type: "string" }, { type: "address[]" }, { type: "uint16[]" }, { type: "uint64" }, { type: "uint64" }],
    [definition.name, definition.description, definition.constituents.map((item) => item.tokenAddress), definition.constituents.map((item) => item.weightBps), version, 2n],
  );
  return receiptLog(registryAddress, data, topics);
}

export function indexStatusChangedLog(registryAddress: Address, indexId: bigint, active: boolean, version: bigint) {
  const topics = encodeEventTopics({ abi: registryAbi, eventName: "IndexStatusChanged", args: { indexId } }) as [Hash, ...Hash[]];
  const data = encodeAbiParameters([{ type: "bool" }, { type: "uint64" }], [active, version]);
  return receiptLog(registryAddress, data, topics);
}
