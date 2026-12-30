import { describe, expect, it } from "vitest";
import { createPass, isPassValid, PASS_TTL_MS } from "../../supabase/functions/_shared/secretDoorPass";

describe("Secret Door pass", () => {
  it("opens the sector only for an untampered, current pass", async () => {
    const pass = await createPass("server-key", "hash-a", 1000);
    expect(await isPassValid(pass, "server-key", "hash-a", 2000)).toBe(true);
    expect(await isPassValid(pass, "other-key", "hash-a", 2000)).toBe(false);
    expect(await isPassValid(pass.replace(/^\d+/, "9999999999999"), "server-key", "hash-a", 2000)).toBe(false);
    expect(await isPassValid(pass, "server-key", "hash-a", 1000 + PASS_TTL_MS)).toBe(false);
    expect(await isPassValid(undefined, "server-key", "hash-a", 2000)).toBe(false);
  });

  it("stops working once the admin replaces or clears the code", async () => {
    const pass = await createPass("server-key", "hash-a", 1000);
    expect(await isPassValid(pass, "server-key", "hash-b", 2000)).toBe(false);
    expect(await isPassValid(pass, "server-key", null, 2000)).toBe(false);
  });
});
