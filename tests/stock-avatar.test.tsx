import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StockAvatar } from "@/components/stock-avatar";

const iconHash = "a".repeat(64);
const iconUrl = `https://metadata.coinbase.com/equity_icons/${iconHash}.png`;

describe("StockAvatar", () => {
  it("loads issuer icons through the same-origin proxy and falls back on failure", () => {
    render(<StockAvatar symbol="TESTc" name="Test Equity" iconUrl={iconUrl} />);
    const image = screen.getByRole("img", { name: "Test Equity icon" }) as HTMLImageElement;
    expect(new URL(image.src).pathname).toBe(`/api/stock-icon/${iconHash}`);
    fireEvent.error(image);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("TE")).toBeInTheDocument();
  });

  it("uses initials when issuer metadata has no supported icon", () => {
    render(<StockAvatar symbol="TESTc" name="Test Equity" iconUrl="https://example.com/icon.png" />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("TE")).toBeInTheDocument();
  });
});
