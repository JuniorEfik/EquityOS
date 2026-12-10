import { EventEmitter } from "node:events";
import https from "node:https";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { requestIcon, requestJson } from "@/lib/server/http";

vi.mock("node:https", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:https")>();
  return { ...actual, default: { get: vi.fn() } };
});

class MockRequest extends EventEmitter {
  destroy = vi.fn((error?: Error) => {
    if (error) queueMicrotask(() => this.emit("error", error));
    return this;
  });
}

type MockResponse = EventEmitter & {
  statusCode: number;
  headers: Record<string, string>;
  readableEnded: boolean;
  destroy: ReturnType<typeof vi.fn>;
};

const getMock = https.get as unknown as ReturnType<typeof vi.fn>;
let request: MockRequest;
let response: MockResponse;

beforeEach(() => {
  request = new MockRequest();
  response = Object.assign(new EventEmitter(), {
    statusCode: 200,
    headers: {},
    readableEnded: false,
    destroy: vi.fn((error?: Error) => {
      if (error) queueMicrotask(() => response.emit("error", error));
      return response;
    }),
  }) as MockResponse;
  getMock.mockReset();
  getMock.mockImplementation((_url, _options, callback) => {
    queueMicrotask(() => callback(response));
    return request;
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("HTTP response lifecycle", () => {
  it("returns PNG icon bytes and rejects other response bodies", async () => {
    const validPromise = requestIcon("https://metadata.coinbase.com/icon.png", 0);
    await Promise.resolve();
    expect(getMock.mock.calls[0][1].lookup).toEqual(expect.any(Function));
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01]);
    response.emit("data", png);
    response.readableEnded = true;
    response.emit("end");
    response.emit("close");
    await expect(validPromise).resolves.toEqual(png);

    const invalidPromise = requestIcon("https://metadata.coinbase.com/icon.png", 0);
    await Promise.resolve();
    response.emit("data", Buffer.from("not a png"));
    response.readableEnded = true;
    response.emit("end");
    response.emit("close");
    await expect(invalidPromise).rejects.toThrow("invalid PNG");
  });

  it("resolves a complete JSON response", async () => {
    const promise = requestJson("https://api.coinbase.com/test", 0);
    await Promise.resolve();
    response.emit("data", Buffer.from('{"ok":true}'));
    response.readableEnded = true;
    response.emit("end");
    response.emit("close");
    await expect(promise).resolves.toEqual({ ok: true });
  });

  it("rejects a response-stream error", async () => {
    const promise = requestJson("https://api.coinbase.com/test", 0);
    await Promise.resolve();
    response.emit("error", new Error("stream reset"));
    await expect(promise).rejects.toThrow("stream reset");
  });

  it("rejects premature closure before the body completes", async () => {
    const promise = requestJson("https://api.coinbase.com/test", 0);
    await Promise.resolve();
    response.emit("data", Buffer.from('{"partial"'));
    response.emit("close");
    await expect(promise).rejects.toThrow("closed the response prematurely");
  });

  it("enforces the total deadline while the response body is pending", async () => {
    vi.useFakeTimers();
    const promise = requestJson("https://api.coinbase.com/test", 0);
    const rejection = expect(promise).rejects.toThrow("timed out");
    await vi.advanceTimersByTimeAsync(10_000);
    await rejection;
    expect(request.destroy).toHaveBeenCalled();
    expect(response.destroy).toHaveBeenCalled();
  });

  it("enforces the total deadline before response headers", async () => {
    vi.useFakeTimers();
    getMock.mockImplementation(() => request);
    const promise = requestJson("https://api.coinbase.com/test", 0);
    const rejection = expect(promise).rejects.toThrow("timed out");
    await vi.advanceTimersByTimeAsync(10_000);
    await rejection;
    expect(request.destroy).toHaveBeenCalled();
  });
});
