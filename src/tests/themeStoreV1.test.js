import { act } from "@testing-library/react";
import { fontScaleOf, resolveTheme, useThemeStore } from "@/state/theme";

describe("theme store (header spec v1)", () => {
  beforeEach(() => {
    localStorage.clear();
    useThemeStore.setState({
      theme: "light",
      resolvedTheme: "light",
      fontScale: "normal",
      byUser: {},
      userKey: null
    });
  });

  test("tema berputar terang → gelap → ikuti sistem → terang", () => {
    const seen = [];
    for (let i = 0; i < 4; i += 1) {
      act(() => useThemeStore.getState().toggleTheme());
      seen.push(useThemeStore.getState().theme);
    }
    expect(seen).toEqual(["dark", "system", "light", "dark"]);
    expect(["light", "dark"]).toContain(resolveTheme("system"));
  });

  test("ukuran huruf memakai skala bersama dan nilai lama dipetakan", () => {
    expect(fontScaleOf("md").id).toBe("normal");
    expect(fontScaleOf("lg").id).toBe("large");
    act(() => useThemeStore.getState().cycleFontScale());
    expect(useThemeStore.getState().fontScale).toBe("large");
    expect(document.documentElement.style.fontSize).toBe("112.5%");
  });

  test("ukuran huruf disimpan per user", () => {
    act(() => useThemeStore.getState().bindUser("1"));
    act(() => useThemeStore.getState().setFontScale("xlarge"));
    act(() => useThemeStore.getState().bindUser("2"));
    expect(useThemeStore.getState().fontScale).toBe("normal");
    act(() => useThemeStore.getState().bindUser("1"));
    expect(useThemeStore.getState().fontScale).toBe("xlarge");
  });
});
