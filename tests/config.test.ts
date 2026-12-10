import { afterEach, describe, expect, it, vi } from "vitest";
import { getRegistryDeploymentBlock } from "@/lib/config";

afterEach(() => vi.unstubAllEnvs());

describe("registry deployment block", () => {
  it("parses a configured decimal block", () => {
    vi.stubEnv("NEXT_PUBLIC_REGISTRY_DEPLOYMENT_BLOCK", "68321869");
    expect(getRegistryDeploymentBlock()).toBe(68321869n);
  });

  it.each(["", "-1", "1.5", "1e3", "abc", "12 3"])("rejects invalid decimal value %j", (value) => {
    vi.stubEnv("NEXT_PUBLIC_REGISTRY_DEPLOYMENT_BLOCK", value);
    expect(getRegistryDeploymentBlock()).toBe(0n);
  });
});
