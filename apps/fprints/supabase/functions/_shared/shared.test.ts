import { afterEach, describe, expect, test, vi } from "vite-plus/test";

import {
  factorioBinPost,
  factorioBinUrl,
  fetchFactorioBin,
  isFactorioSchoolId,
} from "./allowed-url.ts";
import { uploadedImageName } from "./uploaded-image.ts";

describe("FactorioBin addresses", () => {
  test("accepts the site, its CDN and its posts", () => {
    expect(factorioBinUrl("https://cdn.factoriobin.com/a.png")).not.toBeNull();
    expect(factorioBinPost("https://factoriobin.com/post/qg7tCyzw/")).toBe(
      "https://factoriobin.com/post/qg7tCyzw"
    );
  });

  test.each([
    "http://factoriobin.com/post/a",
    "https://factoriobin.com.evil.com/post/a",
    "https://evilfactoriobin.com/post/a",
    "https://factoriobin.com@evil.com/post/a",
    "https://factoriobin.com:8080/post/a",
    "http://169.254.169.254/",
    "nonsense",
    undefined,
  ])("rejects %s", (url) => {
    expect(factorioBinUrl(url)).toBeNull();
    expect(factorioBinPost(url)).toBeNull();
  });
});

describe("fetchFactorioBin", () => {
  afterEach(() => vi.unstubAllGlobals());

  const redirectTo = (location: string) =>
    vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(null, { status: 302, headers: { location } })
      )
      .mockResolvedValueOnce(new Response("ok"));

  test("follows a redirect within the site", async () => {
    vi.stubGlobal("fetch", redirectTo("https://cdn.factoriobin.com/x"));
    const response = await fetchFactorioBin("https://factoriobin.com/x");
    expect(await response.text()).toBe("ok");
  });

  test("refuses a redirect to another site", async () => {
    const fetchMock = redirectTo("http://169.254.169.254/");
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchFactorioBin("https://factoriobin.com/x")).rejects.toThrow(
      "URL not allowed"
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

test("isFactorioSchoolId refuses a path", () => {
  expect(isFactorioSchoolId("-OBUHJnkshGV3rGETQZk")).toBe(true);
  expect(isFactorioSchoolId("../users")).toBe(false);
});

describe("uploadedImageName", () => {
  const name = "5da89c94-0cf8-47f1-9cbd-75d65a6d923c.webp";
  const base = "https://fprints-data.b-cdn.net/uploads/";

  test("reads the name of an upload", () => {
    expect(uploadedImageName(base + name, "fprints-data", "uploads")).toBe(name);
  });

  test.each([`${base}../${name}`, `${base}og.webp`, `https://i.imgur.com/${name}`])(
    "refuses %s",
    (url) => {
      expect(uploadedImageName(url, "fprints-data", "uploads")).toBeNull();
    }
  );
});
