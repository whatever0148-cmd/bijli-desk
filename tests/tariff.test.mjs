// Checks Bijli Desk's tariff engine against hand-worked bills from the notified schedule.
// Run: node --test "tests/*.test.mjs"
import assert from "node:assert/strict";
import test from "node:test";
import { TARIFF, adjustmentsFor, billTable, checkSlabLimit, classify, computeBill, rupees } from "../tariff.js";

const PROTECTED_HISTORY = [150, 170, 180, 190, 160, 175];
const UNPROTECTED_HISTORY = [210, 190, 230, 250, 200, 220];

test("the schedule matches S.R.O. 279(I)/2026 Annex-A-1", () => {
  assert.deepEqual(TARIFF.lifeline.map((s) => s.rate), [3.95, 7.74]);
  assert.deepEqual(TARIFF.protected.map((s) => [s.rate, s.fixedPerKw]), [[10.54, 200], [13.01, 300]]);
  assert.deepEqual(TARIFF.unprotected.map((s) => [s.rate, s.fixedPerKw]), [
    [22.44, 275], [28.91, 300], [33.10, 350], [36.46, 400], [38.95, 500], [40.22, 675], [41.85, 675], [47.20, 675],
  ]);
  assert.match(TARIFF.source.name, /279\(I\)\/2026/);
  assert.ok(TARIFF.source.url.startsWith("https://nepra.org.pk/"));
});

test("a protected month gets the previous-slab benefit", () => {
  // 100 x 10.54 + 50 x 13.01 + 300 x 2 kW
  const bill = computeBill({ units: 150, sanctionedLoadKw: 2, pastSixMonths: PROTECTED_HISTORY });
  assert.equal(bill.group, "protected");
  assert.equal(bill.energyCharge, 1704.5);
  assert.equal(bill.fixedCharge, 600);
  assert.equal(bill.totalBeforeTaxes, 2304.5);
  const small = computeBill({ units: 80, sanctionedLoadKw: 1.5, pastSixMonths: PROTECTED_HISTORY });
  assert.equal(small.totalBeforeTaxes, Math.round((80 * 10.54 + 200 * 1.5) * 100) / 100);
});

test("unit 201 ends protected billing and bills every unit at the 201-300 rate", () => {
  const bill = computeBill({ units: 201, sanctionedLoadKw: 2, pastSixMonths: PROTECTED_HISTORY });
  assert.equal(bill.group, "unprotected");
  assert.equal(bill.losesProtection, true);
  assert.equal(bill.totalBeforeTaxes, 7353.1); // 201 x 33.10 + 350 x 2
});

test("an unprotected month bills all units at the reached slab's rate", () => {
  const bill = computeBill({ units: 240, sanctionedLoadKw: 3, pastSixMonths: UNPROTECTED_HISTORY });
  assert.equal(bill.group, "unprotected");
  assert.equal(bill.totalBeforeTaxes, Math.round((240 * 33.10 + 350 * 3) * 100) / 100);
  const top = computeBill({ units: 750, sanctionedLoadKw: 4, category: "unprotected" });
  assert.equal(top.totalBeforeTaxes, Math.round((750 * 47.20 + 675 * 4) * 100) / 100);
});

test("lifeline needs single phase, 1 kW or less and no month above 100", () => {
  const lifeline = { units: 40, sanctionedLoadKw: 1, pastSixMonths: [40, 50, 60, 70, 80, 90], highestLast12Months: 95 };
  assert.equal(computeBill(lifeline).group, "lifeline");
  assert.equal(computeBill(lifeline).totalBeforeTaxes, 158);
  assert.equal(computeBill({ ...lifeline, units: 80 }).totalBeforeTaxes, Math.round(80 * 7.74 * 100) / 100);
  assert.equal(computeBill({ ...lifeline, highestLast12Months: 120 }).group, "protected");
  assert.equal(computeBill({ ...lifeline, phase: "three" }).group, "protected");
  assert.equal(computeBill({ ...lifeline, sanctionedLoadKw: 2 }).group, "protected");
  // Lifeline has no fixed charge, so the minimum monthly charge applies.
  const empty = computeBill({ ...lifeline, units: 10 });
  assert.equal(empty.totalBeforeTaxes, 75);
});

test("FCA and QTA from the bill are added per unit", () => {
  const bill = computeBill({ units: 150, sanctionedLoadKw: 2, pastSixMonths: PROTECTED_HISTORY, fcaPerUnit: -0.5, qtaPerUnit: 1.2 });
  assert.equal(bill.adjustments, 105);
  assert.equal(bill.totalBeforeTaxes, 2409.5);
});

test("bad or missing details are refused with a reason", () => {
  assert.equal(computeBill({ units: 150, sanctionedLoadKw: 2 }).field, "pastSixMonths");
  assert.equal(computeBill({ units: -1, sanctionedLoadKw: 2, category: "unprotected" }).field, "units");
  assert.equal(computeBill({ units: 1.5, sanctionedLoadKw: 2, category: "unprotected" }).field, "units");
  assert.equal(computeBill({ units: 100, sanctionedLoadKw: 5, category: "unprotected" }).field, "sanctionedLoadKw");
  assert.equal(computeBill({ units: 100, sanctionedLoadKw: 2, pastSixMonths: [1, 2, 3] }).field, "pastSixMonths");
  assert.equal(computeBill({ units: 100, sanctionedLoadKw: 2, category: "unprotected", fcaPerUnit: 99 }).field, "fcaPerUnit");
  assert.equal(computeBill(null).ok, false);
});

test("the slab limit gives units left, the jump and the 6-month cost of losing protection", () => {
  const limit = checkSlabLimit({ units: 195, sanctionedLoadKw: 2, pastSixMonths: PROTECTED_HISTORY });
  assert.equal(limit.unitsLeft, 5);
  assert.equal(limit.atLimit.totalBeforeTaxes, 2955); // 100 x 10.54 + 100 x 13.01 + 600
  assert.equal(limit.jumpForOneUnit, 4398.1);
  assert.equal(limit.protectedCliff.usualMonthUnits, 171);
  const usualProtected = 100 * 10.54 + 71 * 13.01 + 600;
  const usualUnprotected = 171 * 28.91 + 600;
  assert.equal(limit.protectedCliff.extraOverSixMonths, Math.round(6 * (usualUnprotected - usualProtected) * 100) / 100);
  const top = checkSlabLimit({ units: 800, sanctionedLoadKw: 2, category: "unprotected" });
  assert.equal(top.unitsLeft, null);
});

test("a range table has one row per step and refuses a huge range", () => {
  const table = billTable({ sanctionedLoadKw: 2, pastSixMonths: PROTECTED_HISTORY }, 150, 250, 10);
  assert.equal(table.rows.length, 11);
  assert.equal(table.rows[5].units, 200);
  assert.equal(table.rows[6].group, "unprotected");
  assert.equal(billTable({ sanctionedLoadKw: 2, category: "unprotected" }, 0, 5000, 1).ok, false);
});

test("a category given by the visitor is used, and above its limit it falls back", () => {
  assert.equal(classify({ units: 150, sanctionedLoadKw: 2, category: "protected" }).group, "protected");
  assert.equal(classify({ units: 250, sanctionedLoadKw: 2, category: "protected" }).losesProtection, true);
  assert.equal(classify({ units: 150, sanctionedLoadKw: 1, category: "lifeline" }).group, "unprotected");
});

test("rupee text is shown as on a bill", () => {
  assert.equal(rupees(7353.1), "Rs 7,353.10");
  assert.equal(rupees(-12.5), "-Rs 12.50");
});

test("the notified adjustments are used only for their own bill months", () => {
  assert.deepEqual(adjustmentsFor("2026-12"), { fcaPerUnit: 2.86, qtaPerUnit: 1.1948 });
  assert.deepEqual(adjustmentsFor("2027-02"), { fcaPerUnit: 2.86, qtaPerUnit: 1.1948 });
  assert.equal(adjustmentsFor("2027-03"), null);
  assert.equal(adjustmentsFor("2026-11"), null);
  const bill = computeBill({ units: 200, sanctionedLoadKw: 2, category: "protected", ...adjustmentsFor("2026-12") });
  assert.equal(bill.adjustments, 810.96);
  assert.equal(bill.totalBeforeTaxes, 3765.96);
});

test("every bill from 0 to 1000 units matches a separately written sum of the schedule", () => {
  // Written apart from tariff.js, with the notified numbers typed in again.
  const flat = (units, slabs) => slabs.find(([top]) => units <= top);
  const open = [[100, 22.44, 275], [200, 28.91, 300], [300, 33.1, 350], [400, 36.46, 400], [500, 38.95, 500], [600, 40.22, 675], [700, 41.85, 675], [Infinity, 47.2, 675]];
  for (let units = 0; units <= 1000; units += 1) {
    for (const kw of [0.5, 2, 4.9]) {
      const [, rate, fixed] = flat(units, open);
      const plain = units * rate + fixed * kw;
      assert.ok(Math.abs(computeBill({ units, sanctionedLoadKw: kw, category: "unprotected" }).totalBeforeTaxes - plain) < 0.006, `${units} units`);
      const guarded = units > 200 ? plain : units > 100 ? 1054 + (units - 100) * 13.01 + 300 * kw : units * 10.54 + 200 * kw;
      assert.ok(Math.abs(computeBill({ units, sanctionedLoadKw: kw, pastSixMonths: [150, 170, 180, 190, 160, 175] }).totalBeforeTaxes - guarded) < 0.006, `${units} units, protected history`);
    }
  }
});
