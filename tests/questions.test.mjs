// Household questions with answers worked out by a separate script (questions.py), and the rules
// for bill months. No page, no model.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { adjustmentHistory } from "../adjustments.js";
import { TARIFF, computeBill } from "../tariff.js";
import { calculateBill, computeLimit, computePlan, compareUnits, readSchedule } from "../bill-tools.js";

const questions = JSON.parse(fs.readFileSync(new URL("./questions.json", import.meta.url)));
const LOW = [150, 160, 170, 180, 190, 150];

test("household questions match answers worked out apart from this code", () => {
  for (const { q, input, want } of questions) {
    const bill = calculateBill(input);
    if (typeof want === "number") {
      assert.equal(bill.ok, true, `${q}: ${bill.reason}`);
      assert.ok(Math.abs(bill.totalBeforeTaxes - want) < 0.011, `${q}: ${bill.totalBeforeTaxes}, not ${want}`);
    } else {
      assert.equal(bill.ok, false, q);
      assert.equal(bill.field, want.refuse, q);
    }
  }
});

test("the amounts on file for current bills are the ones the page shows", () => {
  const { months } = adjustmentHistory().adjustmentHistory;
  for (const month of TARIFF.currentAdjustments.billMonths) {
    const onFile = months.find((entry) => entry.billMonth === month);
    assert.equal(onFile.fcaPerUnit, TARIFF.currentAdjustments.fcaPerUnit);
    assert.equal(onFile.qtaPerUnit, TARIFF.currentAdjustments.qtaPerUnit);
  }
  for (const entry of months) {
    assert.match(entry.fcaUrl, /^https:\/\//);
    assert.match(entry.qtaUrl, /^https:\/\//);
  }
});

test("a month not on file is refused by every tool, never counted as zero", () => {
  const home = { units: 120, sanctionedLoadKw: 2, pastSixMonths: LOW, billMonth: "2027-05" };
  assert.match(calculateBill(home).reason, /not zero/);
  assert.equal(computeLimit(home).ok, false);
  assert.equal(computePlan({ ...home, daysPassed: 10 }).ok, false);
  assert.equal(compareUnits({ ...home, units: undefined, fromUnits: 100, toUnits: 200, stepUnits: 50 }).ok, false);
});

test("a bill for a named month says which amounts it used and where they come from", () => {
  const bill = calculateBill({ units: 150, sanctionedLoadKw: 2, pastSixMonths: LOW, billMonth: "2027-01" });
  assert.match(bill.adjustmentsUsed.fca.source, /2353\(I\)\/2026/);
  assert.match(bill.adjustmentsUsed.notes.join(" "), /2027 reset/);
  assert.equal(computeBill({ units: 150, sanctionedLoadKw: 2, pastSixMonths: LOW }).adjustmentsUsed, undefined);
});

test("the schedule tells the model today's date", () => {
  assert.match(readSchedule().today, /^\d{4}-\d{2}-\d{2}$/);
});
