import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { Address } from "viem";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IndexBuilder } from "@/components/index-builder";
import { parseStockAsset } from "@/lib/stocks";
import { indexCreatedLog, TEST_TX_HASH } from "./registry-log-utils";

const account = "0x0000000000000000000000000000000000000001" as Address;
const registryAddress = "0x0000000000000000000000000000000000000003" as Address;
const asset = parseStockAsset({ contract_address: "0x0000000000000000000000000000000000000002", symbol: "ALPHAc", name: "Alpha Infrastructure", decimals: 8, total_supply: 100, multiplier: 1 });
const replacementHash = "0x2222222222222222222222222222222222222222222222222222222222222222" as const;
const mocks = vi.hoisted(() => ({ writeContract: vi.fn(), reset: vi.fn(), receipt: undefined as unknown }));

vi.mock("wagmi", () => ({
  useAccount: () => ({ address: account, isConnected: true }),
  useChainId: () => 8453,
  useSwitchChain: () => ({ switchChain: vi.fn(), isPending: false }),
  useWriteContract: () => ({ writeContract: mocks.writeContract, error: null, isPending: false, reset: mocks.reset }),
  useWaitForTransactionReceipt: ({ hash }: { hash?: string }) => ({ data: mocks.receipt, isLoading: Boolean(hash && !mocks.receipt), error: null }),
}));

function view(client: QueryClient) {
  return <QueryClientProvider client={client}><IndexBuilder /></QueryClientProvider>;
}

async function renderSubmittedBuilder() {
  const client = new QueryClient();
  const utils = render(view(client));
  fireEvent.click(await screen.findByRole("button", { name: /Select your first constituent/ }));
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  fireEvent.change(screen.getByLabelText("Allocation for ALPHAc"), { target: { value: "100" } });
  fireEvent.change(screen.getByPlaceholderText("e.g. AI Infrastructure Index"), { target: { value: "Submitted index" } });
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  fireEvent.click(screen.getByRole("button", { name: "Sign & publish on Base" }));
  expect(mocks.writeContract).toHaveBeenCalledTimes(1);
  const [variables, callbacks] = mocks.writeContract.mock.calls[0];
  const definition = { name: "Submitted index", description: "", constituents: [{ tokenAddress: asset.contractAddress, weightBps: 10_000 }] };
  expect(variables.functionName).toBe("createIndex");
  await act(async () => callbacks.onSuccess(TEST_TX_HASH));
  return { client, utils, callbacks, definition };
}

beforeEach(() => {
  localStorage.clear();
  process.env.NEXT_PUBLIC_REGISTRY_ADDRESS = registryAddress;
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ assets: [asset], fetchedAt: new Date().toISOString(), rejectedRecords: 0 }) }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.NEXT_PUBLIC_REGISTRY_ADDRESS;
  mocks.writeContract.mockReset();
  mocks.reset.mockReset();
  mocks.receipt = undefined;
});

describe("IndexBuilder transaction lifecycle", () => {
  it("keeps tracking and blocks resubmission after edits while pending", async () => {
    await renderSubmittedBuilder();
    fireEvent.change(screen.getByPlaceholderText("e.g. AI Infrastructure Index"), { target: { value: "Edited while pending" } });
    const publish = screen.getByRole("button", { name: "Confirming on Base…" });
    expect(publish).toBeDisabled();
    fireEvent.click(publish);
    expect(mocks.writeContract).toHaveBeenCalledTimes(1);
    expect(mocks.reset).toHaveBeenCalledTimes(1);
  });

  it("retains the draft and enables retry after a successful cancellation receipt", async () => {
    const { client, utils } = await renderSubmittedBuilder();
    mocks.receipt = { status: "success", transactionHash: replacementHash, logs: [] };
    utils.rerender(view(client));
    expect(await screen.findByRole("alert")).toHaveTextContent("did not emit the expected registry event");
    expect(localStorage.getItem("equityos:draft:v1")).not.toBeNull();
    expect(screen.queryByText("Index published")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign & publish on Base" })).toBeEnabled();
    expect(document.querySelector(`a[href="https://basescan.org/tx/${replacementHash}"]`)).toBeInTheDocument();
  });

  it("clears a matching draft only after the expected creation event", async () => {
    const { client, utils, definition } = await renderSubmittedBuilder();
    mocks.receipt = { status: "success", transactionHash: replacementHash, logs: [indexCreatedLog(registryAddress, account, definition)] };
    utils.rerender(view(client));
    expect(await screen.findByText("Index published")).toBeInTheDocument();
    expect(localStorage.getItem("equityos:draft:v1")).toBeNull();
    expect(screen.getByRole("link", { name: /Open published index/ })).toHaveAttribute("href", "/indexes/7");
    expect(document.querySelector(`a[href="https://basescan.org/tx/${replacementHash}"]`)).toBeInTheDocument();
  });

  it("preserves a different draft saved after submission", async () => {
    const { client, utils, definition } = await renderSubmittedBuilder();
    fireEvent.change(screen.getByPlaceholderText("e.g. AI Infrastructure Index"), { target: { value: "New saved draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    mocks.receipt = { status: "success", transactionHash: replacementHash, logs: [indexCreatedLog(registryAddress, account, definition)] };
    utils.rerender(view(client));
    expect(await screen.findByText("Index published")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("equityos:draft:v1") || "{}").name).toBe("New saved draft");
  });
});
