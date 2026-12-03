import { BadRequestException } from "@nestjs/common";
import { Matches, IsString } from "class-validator";
import { Transform } from "class-transformer";
import { ApiProperty } from "@nestjs/swagger";

// Values cross the API as decimal strings. Never round or coerce money to Number.
export const DECIMAL = /^(?:0|[1-9]\d{0,29})(?:\.\d{1,18})?$/;
export function IsPoints() {
  return (target: object, key: string) => {
    ApiProperty({
      type: String,
      pattern: DECIMAL.source,
      example: "10.75",
      description: "Exact decimal points; never rounded. 1 SYP = 1 point.",
    })(target, key);
    Transform(({ obj, key: field }) => obj[field])(target, key);
    IsString()(target, key);
    Matches(DECIMAL)(target, key);
  };
}
export function points(value: string, allowZero = false): string {
  if (
    typeof value !== "string" ||
    !/^(?:0|[1-9]\d{0,59})(?:\.\d{1,100})?$/.test(value)
  )
    throw new BadRequestException("Use an exact decimal string");
  const [whole, fraction = ""] = value.split(".");
  const tail = fraction.replace(/0+$/, "");
  const result = tail ? `${whole}.${tail}` : whole;
  if (!allowZero && result === "0")
    throw new BadRequestException("Points must be positive");
  return result;
}
function scaled(value: string, digits: number): bigint {
  const [whole, fraction = ""] = points(value, true).split(".");
  return BigInt(whole + fraction.padEnd(digits, "0"));
}
export function comparePoints(a: string, b: string): number {
  const scale = Math.max(
    a.split(".")[1]?.length ?? 0,
    b.split(".")[1]?.length ?? 0,
  );
  const left = scaled(a, scale),
    right = scaled(b, scale);
  return left < right ? -1 : left > right ? 1 : 0;
}
export function minPoints(values: string[]): string | null {
  return values.length
    ? values.reduce((a, b) => (comparePoints(a, b) <= 0 ? a : b))
    : null;
}
function formatted(value: bigint, scale: number) {
  const digits = value.toString().padStart(scale + 1, "0");
  return points(
    scale ? `${digits.slice(0, -scale)}.${digits.slice(-scale)}` : digits,
    true,
  );
}
export function addPoints(a: string, b: string): string {
  const scale = Math.max(
    a.split(".")[1]?.length ?? 0,
    b.split(".")[1]?.length ?? 0,
  );
  return formatted(scaled(a, scale) + scaled(b, scale), scale);
}
export function multiplyPoints(a: string, quantity: number): string {
  if (!Number.isSafeInteger(quantity) || quantity < 0)
    throw new BadRequestException("Invalid quantity");
  const scale = a.split(".")[1]?.length ?? 0;
  return formatted(scaled(a, scale) * BigInt(quantity), scale);
}
export function discountedPoints(a: string, percent: number): string {
  if (!Number.isInteger(percent) || percent < 1 || percent > 99)
    throw new BadRequestException("Invalid discount");
  const scale = a.split(".")[1]?.length ?? 0;
  return formatted(scaled(a, scale) * BigInt(100 - percent), scale + 2);
}
