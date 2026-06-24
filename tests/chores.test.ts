import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function jsonResponse(status: number, body: unknown): Response {
  const headers = new Headers();
  headers.set("content-type", "application/json");
  return new Response(JSON.stringify(body), { status, headers });
}

describe("updateChore", () => {
  beforeEach(() => {
    process.env.SKYLIGHT_TOKEN = "test-token";
    process.env.SKYLIGHT_FRAME_ID = "4392120";
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete process.env.SKYLIGHT_TOKEN;
    delete process.env.SKYLIGHT_FRAME_ID;
  });

  it("sends a flat PUT body and maps status 'completed' -> 'complete'", async () => {
    let capturedMethod = "";
    let capturedBody: Record<string, unknown> = {};

    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      expect(url).toContain("/api/frames/4392120/chores/123");
      capturedMethod = init?.method ?? "GET";
      capturedBody = JSON.parse((init?.body as string) ?? "{}");
      return jsonResponse(200, {
        data: { id: "123", type: "chore", attributes: { status: "complete", completed_on: "2026-06-24" } },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const { updateChore } = await import("../src/api/endpoints/chores.js");
    const result = await updateChore("123", { status: "completed" });

    expect(capturedMethod).toBe("PUT");
    // Flat body, not JSON:API nested { data: { attributes } }
    expect(capturedBody).toEqual({ status: "complete" });
    expect("data" in capturedBody).toBe(false);
    expect(result.attributes.status).toBe("complete");
  });

  it("passes through a literal 'pending' status unchanged", async () => {
    let capturedBody: Record<string, unknown> = {};
    const fetchMock = vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
      capturedBody = JSON.parse((init?.body as string) ?? "{}");
      return jsonResponse(200, {
        data: { id: "123", type: "chore", attributes: { status: "pending" } },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const { updateChore } = await import("../src/api/endpoints/chores.js");
    await updateChore("123", { status: "pending" });

    expect(capturedBody).toEqual({ status: "pending" });
  });
});
