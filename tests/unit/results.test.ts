import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { RESULTS } from "@/product/results";
const file = (n: string) => JSON.parse(readFileSync(`docs/${n}.json`, "utf8"));
it("the numbers on the site are the measured ones", () => {
  expect(RESULTS).toEqual({ frozen: file("frozen"), sets: file("scores").sets, order: file("order-result"), joining: file("joining-result"), blur: file("blur-audit") });
});
