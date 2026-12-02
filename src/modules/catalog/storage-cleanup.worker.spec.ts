import { StorageCleanupWorker } from "./storage-cleanup.worker.js";
import type { DataSource } from "typeorm";
import type { StorageService } from "../../common/services/Storage Service.js";

describe("storage cleanup worker", () => {
  it("completes an unreferenced image job after deletion", async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce([
        { id: "job", storageKey: "products/image", attempts: 1 },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    const remove = vi.fn().mockResolvedValue(undefined);
    const worker = new StorageCleanupWorker(
      { query } as unknown as DataSource,
      { delete: remove } as unknown as StorageService,
    );
    await worker.poll();
    expect(remove).toHaveBeenCalledWith("products/image");
    expect(query.mock.calls[2][0]).toContain("status='completed'");
    expect(query.mock.calls[2][1][1]).toBe(query.mock.calls[0][1][0]);
  });
  it("records a failed deletion for retry without exposing the storage key", async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce([
        { id: "job", storageKey: "products/image", attempts: 1 },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    const remove = vi
      .fn()
      .mockRejectedValue(new Error("private provider details"));
    const worker = new StorageCleanupWorker(
      { query } as unknown as DataSource,
      { delete: remove } as unknown as StorageService,
    );
    await worker.poll();
    expect(query.mock.calls[2][0]).toContain("attempts>=8");
    expect(query.mock.calls[2][1][1]).toBe(query.mock.calls[0][1][0]);
  });
  it("never deletes a still-referenced image", async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce([
        { id: "job", storageKey: "products/image", attempts: 1 },
      ])
      .mockResolvedValueOnce([{ exists: 1 }])
      .mockResolvedValueOnce([]);
    const remove = vi.fn();
    await new StorageCleanupWorker(
      { query } as unknown as DataSource,
      { delete: remove } as unknown as StorageService,
    ).poll();
    expect(remove).not.toHaveBeenCalled();
    expect(query.mock.calls[2][0]).toContain("attempts>=8");
  });
});
