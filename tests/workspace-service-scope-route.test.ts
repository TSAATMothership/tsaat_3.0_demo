import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/workspace-service-scope/route";
import { loadWorkspaceServiceScope } from "@/lib/workspace-service-scope-data";

vi.mock("@/lib/workspace-service-scope-data", () => ({ loadWorkspaceServiceScope: vi.fn() }));

const load = vi.mocked(loadWorkspaceServiceScope);
const request = (query: string) => new NextRequest("http://localhost/api/workspace-service-scope?" + query);

describe("Workspace service scope API", () => {
  beforeEach(() => { load.mockReset(); });

  it("resolves the requested historical snapshot and domains with distinct service IDs", async () => {
    const scope = { snapshotDate: "2026-11-07", systemIds: ["s1"], networkIds: ["n1"], assetIds: ["a"] };
    load.mockResolvedValue(scope);
    const response = await GET(request("missionService=m1&missionService=m2&missionService=m1&securityDomain=secret&dataDate=2026-11-08"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual(scope);
    expect(load).toHaveBeenCalledWith({ missionService: ["m1", "m2"], businessService: [], securityDomain: "SECRET", dataDate: "2026-11-08" });
  });

  it.each(["", "missionService=m1&businessService=b1", "businessService=b1&dataDate=now", "missionService=m1&securityDomain=wrong"])(
    "rejects an invalid selection before reading the snapshot (%s)", async query => {
      expect((await GET(request(query))).status).toBe(400);
      expect(load).not.toHaveBeenCalled();
    }
  );

  it("reports a provider failure without presenting it as a successful empty scope", async () => {
    load.mockRejectedValue(new Error("store is unavailable"));
    expect((await GET(request("businessService=b1"))).status).toBe(503);
  });
});
