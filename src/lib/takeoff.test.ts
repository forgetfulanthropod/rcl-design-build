import assert from "node:assert/strict";
import { test } from "node:test";
import { parseTakeoffCsv } from "./takeoff.ts";

test("takeoff CSV reads item, description, quantity, and unit cost", () => {
  const rows = parseTakeoffCsv(
    "item,description,unit,quantity,unit_cost\nDRY-01,1/2in drywall 4x8,sheet,120,14.25\nSTUD-02,2x4x8 SPF stud,ea,340,4.10\n",
  );
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], {
    item: "DRY-01",
    description: "1/2in drywall 4x8",
    unit: "sheet",
    quantity: 120,
    unitCost: 14.25,
  });
  assert.equal(rows[1].item, "STUD-02");
});

test("takeoff CSV rejects a file with no lines", () => {
  assert.throws(() => parseTakeoffCsv("item,description,quantity\n"), /no lines|at least one line/);
});
