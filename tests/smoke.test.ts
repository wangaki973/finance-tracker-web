import { describe, expect, it } from "vitest";

describe("测试环境", () => {
  it("可以运行 TypeScript 测试", () => {
    expect(1 + 1).toBe(2);
  });

  it("提供隔离的 IndexedDB 测试环境", () => {
    expect(indexedDB).toBeDefined();
  });
});
