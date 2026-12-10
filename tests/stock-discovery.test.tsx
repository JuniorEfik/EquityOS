import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StockDiscovery } from "@/components/stock-discovery";
import { parseStockAsset } from "@/lib/stocks";

const assets = [
  parseStockAsset({ contract_address: "0x0000000000000000000000000000000000000001", symbol: "ALPHAc", name: "Alpha Infrastructure", decimals: 8, total_supply: 100, multiplier: 1 }),
  parseStockAsset({ contract_address: "0x0000000000000000000000000000000000000002", symbol: "BETAc", name: "Beta Robotics", decimals: 8, multiplier: 1 }),
];

afterEach(() => vi.unstubAllGlobals());

describe("StockDiscovery", () => {
  it("shows loading, searches assets, and filters zero supply", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ assets, fetchedAt: new Date().toISOString(), rejectedRecords: 0 }) }));
    render(<StockDiscovery />);
    expect(screen.getByRole("status", { name: "Loading data" })).toBeInTheDocument();
    expect(await screen.findByText("Alpha Infrastructure")).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("Search name, symbol, or contract address"), { target: { value: "robotics" } });
    expect(screen.queryByText("Alpha Infrastructure")).not.toBeInTheDocument();
    expect(screen.getByText("Beta Robotics")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Zero supply" }));
    expect(screen.getByText("Beta Robotics")).toBeInTheDocument();
  });

  it("shows an honest error and retries the live request", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: "Unavailable" }) });
    vi.stubGlobal("fetch", fetchMock);
    render(<StockDiscovery />);
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn’t load live stock data");
    fireEvent.click(screen.getByRole("button", { name: "Retry live request" }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
