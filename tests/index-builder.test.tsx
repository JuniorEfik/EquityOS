import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { base } from "viem/chains";
import { http } from "viem";
import { createConfig, WagmiProvider } from "wagmi";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IndexBuilder } from "@/components/index-builder";
import { parseStockAsset } from "@/lib/stocks";

const assets = [
  parseStockAsset({ contract_address: "0x0000000000000000000000000000000000000001", symbol: "ALPHAc", name: "Alpha Infrastructure", decimals: 8, total_supply: 100, multiplier: 1 }),
  parseStockAsset({ contract_address: "0x0000000000000000000000000000000000000002", symbol: "BETAc", name: "Beta Robotics", decimals: 8, total_supply: 100, multiplier: 1 }),
];
const config = createConfig({ chains: [base], connectors: [], transports: { [base.id]: http() } });

function renderBuilder() {
  return render(<WagmiProvider config={config}><QueryClientProvider client={new QueryClient()}><IndexBuilder /></QueryClientProvider></WagmiProvider>);
}

beforeEach(() => {
  localStorage.clear();
  process.env.NEXT_PUBLIC_REGISTRY_ADDRESS = "0x0000000000000000000000000000000000000003";
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ assets, fetchedAt: new Date().toISOString(), rejectedRecords: 0 }) }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.NEXT_PUBLIC_REGISTRY_ADDRESS;
});

describe("IndexBuilder", () => {
  it("adds live assets, updates exact allocations, and saves a local draft", async () => {
    renderBuilder();
    fireEvent.click(await screen.findByRole("button", { name: /Select your first constituent/ }));
    fireEvent.click(screen.getAllByRole("button", { name: "Add" })[0]);
    fireEvent.change(screen.getByLabelText("Allocation for ALPHAc"), { target: { value: "60" } });
    fireEvent.click(screen.getByRole("button", { name: "Add stock" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Add" })[0]);
    fireEvent.change(screen.getByLabelText("Allocation for BETAc"), { target: { value: "40" } });
    expect(screen.getByText("Ready: allocations total exactly 100%.")).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("e.g. AI Infrastructure Index"), { target: { value: "AI Test Index" } });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    const saved = JSON.parse(localStorage.getItem("equityos:draft:v1") || "{}");
    expect(saved.name).toBe("AI Test Index");
    expect(saved.constituents.map((item: { weightBps: number }) => item.weightBps)).toEqual([6000, 4000]);
  });

  it("shows validation feedback instead of publishing an invalid total", async () => {
    renderBuilder();
    fireEvent.click(await screen.findByRole("button", { name: /Select your first constituent/ }));
    fireEvent.click(screen.getAllByRole("button", { name: "Add" })[0]);
    fireEvent.change(screen.getByLabelText("Allocation for ALPHAc"), { target: { value: "90" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign & publish on Base" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Allocations must total exactly 100%");
    expect(screen.getByText("10% remaining to allocate")).toBeInTheDocument();
  });

  it("retries stale stock data without resetting the editor", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ assets, fetchedAt: new Date().toISOString(), rejectedRecords: 0, servedFromStaleCache: true }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ assets, fetchedAt: new Date().toISOString(), rejectedRecords: 0 }) });
    vi.stubGlobal("fetch", fetchMock);
    renderBuilder();
    fireEvent.change(await screen.findByPlaceholderText("e.g. AI Infrastructure Index"), { target: { value: "Preserved draft" } });
    fireEvent.click(await screen.findByRole("button", { name: "Retry live data" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1][0]).toBe("/api/stocks?refresh=1");
    expect(fetchMock.mock.calls[1][1]).toEqual(expect.objectContaining({ cache: "no-store" }));
    await waitFor(() => expect(screen.queryByText(/short-lived cached list/)).not.toBeInTheDocument());
    expect(screen.getByPlaceholderText("e.g. AI Infrastructure Index")).toHaveValue("Preserved draft");
  });
});
