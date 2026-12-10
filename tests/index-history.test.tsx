import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { Address } from "viem";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IndexHistory } from "@/components/index-history";

const mocks = vi.hoisted(() => ({ getLogs: vi.fn(), getBlockNumber: vi.fn() }));

vi.mock("wagmi", () => ({ usePublicClient: () => ({ getLogs: mocks.getLogs, getBlockNumber: mocks.getBlockNumber }) }));

const registryAddress = "0x0000000000000000000000000000000000000003" as Address;
const activeHash = "0x1111111111111111111111111111111111111111111111111111111111111111";
const inactiveHash = "0x2222222222222222222222222222222222222222222222222222222222222222";
const definitionHash = "0x3333333333333333333333333333333333333333333333333333333333333333";

beforeEach(() => {
  process.env.NEXT_PUBLIC_REGISTRY_ADDRESS = registryAddress;
  process.env.NEXT_PUBLIC_REGISTRY_DEPLOYMENT_BLOCK = "100";
  mocks.getLogs.mockReset();
  mocks.getBlockNumber.mockResolvedValue(130n);
  mocks.getLogs.mockResolvedValue([
    { eventName: "IndexStatusChanged", args: { indexId: 7n, active: true, version: 2n }, transactionHash: activeHash, blockNumber: 110n, logIndex: 1 },
    { eventName: "IndexStatusChanged", args: { indexId: 7n, active: false, version: 3n }, transactionHash: inactiveHash, blockNumber: 120n, logIndex: 1 },
    { eventName: "IndexUpdated", args: { indexId: 7n, version: 2n, name: "AI Index", timestamp: 110n }, transactionHash: activeHash, blockNumber: 110n, logIndex: 0 },
    { eventName: "IndexUpdated", args: { indexId: 7n, version: 3n, name: "AI Index", timestamp: 120n }, transactionHash: inactiveHash, blockNumber: 120n, logIndex: 0 },
    { eventName: "IndexUpdated", args: { indexId: 7n, version: 4n, name: "AI Infrastructure", timestamp: 130n }, transactionHash: definitionHash, blockNumber: 130n, logIndex: 0 },
  ]);
});

afterEach(() => {
  delete process.env.NEXT_PUBLIC_REGISTRY_ADDRESS;
  delete process.env.NEXT_PUBLIC_REGISTRY_DEPLOYMENT_BLOCK;
});

describe("IndexHistory", () => {
  it("renders paired status events once and preserves unpaired definition updates", async () => {
    render(<QueryClientProvider client={new QueryClient()}><IndexHistory indexId={7n} currentVersion={4n} /></QueryClientProvider>);
    expect(await screen.findByText("Index activated")).toBeInTheDocument();
    expect(screen.getByText("Index deactivated")).toBeInTheDocument();
    expect(screen.getByText("v2")).toBeInTheDocument();
    expect(screen.getByText("v3")).toBeInTheDocument();
    expect(screen.getByText("v4")).toBeInTheDocument();
    expect(screen.getAllByText("Definition updated")).toHaveLength(1);
    expect(screen.getByText("AI Infrastructure")).toBeInTheDocument();
    expect(document.querySelector(`a[href="https://basescan.org/tx/${inactiveHash}"]`)).toBeInTheDocument();
    expect(mocks.getLogs).toHaveBeenCalledTimes(1);
    expect(mocks.getLogs.mock.calls[0][0]).toEqual(expect.objectContaining({ address: registryAddress, fromBlock: 100n, toBlock: 130n, strict: true }));
    expect(mocks.getLogs.mock.calls[0][0].events.map((event: { name: string }) => event.name)).toEqual(["IndexCreated", "IndexUpdated", "IndexOwnershipTransferred", "IndexStatusChanged"]);
  });

  it("filters combined registry logs to the requested index", async () => {
    mocks.getLogs.mockResolvedValue([{ eventName: "IndexUpdated", args: { indexId: 8n, version: 4n, name: "Other index", timestamp: 130n }, transactionHash: definitionHash, blockNumber: 130n, logIndex: 0 }]);
    render(<QueryClientProvider client={new QueryClient()}><IndexHistory indexId={7n} currentVersion={4n} /></QueryClientProvider>);
    expect(await screen.findByText("No events for this index in the latest 2,000-block window. Older events are not shown.")).toBeInTheDocument();
    expect(screen.queryByText("Other index")).not.toBeInTheDocument();
  });

  it("queries only the latest 2,000 blocks in one request", async () => {
    mocks.getBlockNumber.mockResolvedValue(20_505n);
    mocks.getLogs.mockResolvedValue([]);
    render(<QueryClientProvider client={new QueryClient()}><IndexHistory indexId={7n} currentVersion={4n} /></QueryClientProvider>);
    expect(await screen.findByText("No events for this index in the latest 2,000-block window. Older events are not shown.")).toBeInTheDocument();
    expect(mocks.getLogs).toHaveBeenCalledTimes(1);
    expect(mocks.getLogs.mock.calls.map(([input]) => [input.fromBlock, input.toBlock])).toEqual([[18_506n, 20_505n]]);
    expect(screen.getByText("Latest 2,000 blocks at most · older events are omitted · not a complete history")).toBeInTheDocument();
  });
});
