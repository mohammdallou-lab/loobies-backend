import { describe, it, expect } from "vitest";
import {
  addPoints,
  comparePoints,
  discountedPoints,
  minPoints,
  multiplyPoints,
  points,
} from "./decimal.js";
describe("exact point arithmetic", () => {
  it("adds fractions without floating point error", () =>
    expect(addPoints("0.1", "0.2")).toBe("0.3"));
  it("preserves values beyond the JavaScript safe integer range", () =>
    expect(multiplyPoints("9007199254740993.1", 3)).toBe(
      "27021597764222979.3",
    ));
  it("does not round even a twenty-place discount result", () =>
    expect(discountedPoints("0.000000000000000001", 1)).toBe(
      "0.00000000000000000099",
    ));
  it("compares numerically rather than lexically", () => {
    expect(comparePoints("10", "2")).toBe(1);
    expect(comparePoints("1.00", "1")).toBe(0);
    expect(minPoints(["10", "2", "0.05"])).toBe("0.05");
  });
  it("normalizes trailing zeroes without changing the value", () =>
    expect(points("10.7500")).toBe("10.75"));
  it.each(["-1", "1e3", "NaN", "Infinity", "01", "1.", "0"])(
    "rejects invalid positive amount %s",
    (value) => expect(() => points(value)).toThrow(),
  );
});
