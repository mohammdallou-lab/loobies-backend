import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { AdminProductQueryDto } from "./admin-product-query.dto.js";

describe("Admin product pagination", () => {
  it("accepts defaults and numeric strings and rejects invalid page sizes", async () => {
    expect(await validate(plainToInstance(AdminProductQueryDto, {}))).toEqual(
      [],
    );
    const query = plainToInstance(AdminProductQueryDto, {
      page: "2",
      size: "10",
    });
    expect(query.page).toBe(2);
    expect(query.size).toBe(10);
    expect(await validate(query)).toEqual([]);
    for (const fields of [
      { page: "abc" },
      { page: "-1" },
      { size: "0" },
      { size: "101" },
    ]) {
      expect(
        (await validate(plainToInstance(AdminProductQueryDto, fields))).length,
      ).toBeGreaterThan(0);
    }
  });
});
