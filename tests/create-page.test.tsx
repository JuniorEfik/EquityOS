import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CreatePage from "@/app/create/page";

vi.mock("@/components/index-builder", () => ({ IndexBuilder: () => <div>Create form</div> }));
vi.mock("@/components/edit-index-loader", () => ({ EditIndexLoader: ({ indexId }: { indexId: bigint }) => <div>Edit loader {indexId.toString()}</div> }));

describe("create edit parameter", () => {
  it("uses the create form only when edit is absent", async () => {
    render(await CreatePage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText("Create form")).toBeInTheDocument();
    expect(screen.queryByText(/Edit loader/)).not.toBeInTheDocument();
  });

  it("opens the requested editor for a positive decimal ID", async () => {
    render(await CreatePage({ searchParams: Promise.resolve({ edit: "12" }) }));
    expect(screen.getByText("Edit loader 12")).toBeInTheDocument();
    expect(screen.queryByText("Create form")).not.toBeInTheDocument();
  });

  it.each(["", "0", "-1", "1.5", "1e3", "12x"])("rejects invalid edit ID %j", async (edit) => {
    render(await CreatePage({ searchParams: Promise.resolve({ edit }) }));
    expect(screen.getByRole("alert")).toHaveTextContent("Invalid index edit link");
    expect(screen.queryByText("Create form")).not.toBeInTheDocument();
    expect(screen.queryByText(/Edit loader/)).not.toBeInTheDocument();
  });

  it("rejects repeated edit parameters", async () => {
    render(await CreatePage({ searchParams: Promise.resolve({ edit: ["1", "2"] }) }));
    expect(screen.getByText("Invalid index edit link")).toBeInTheDocument();
  });
});
