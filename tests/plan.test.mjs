// Checks Bijli Desk's month planner and appliance sum.
// Run: node --test "tests/*.test.mjs"
import assert from "node:assert/strict";
import test from "node:test";
import { applianceUnits, planMonth } from "../plan.js";
import { checkSlabLimit, computeBill } from "../tariff.js";
import { billInUrdu, planInUrdu } from "../urdu.js";

const PROTECTED = { sanctionedLoadKw: 2, pastSixMonths: [150, 170, 180, 190, 160, 175] };

test("a pace that crosses 200 shows the saving and the units a day to cut", () => {
  const plan = planMonth({ ...PROTECTED, units: 130, daysPassed: 18, cycleDays: 30 });
  assert.equal(plan.ok, true);
  assert.equal(plan.pacePerDay, 7.2);
  assert.equal(plan.projectedUnits, 217);
  assert.equal(plan.projectedBill.group, "unprotected");
  assert.equal(plan.unitsPerDayToStayUnder, 5.8);
  assert.equal(plan.staysUnderAtThisPace, false);
  assert.equal(plan.savingIfStayingUnder, 4927.7);
  assert.equal(plan.cutPerDayNeeded, 1.5);
  assert.equal(plan.protectedCliff.extraText, "Rs 17,795.40");
  assert.equal(plan.projectionLosesProtection, true);
  assert.equal(plan.jumpForOneUnitOverTarget, "Rs 4,398.10");
});

test("a named target that the pace stays under gives no saving to chase", () => {
  const plan = planMonth({ ...PROTECTED, units: 90, daysPassed: 18, targetUnits: 200 });
  assert.equal(plan.daysLeft, 12);
  assert.equal(plan.projectedUnits, 150);
  assert.equal(plan.staysUnderAtThisPace, true);
  assert.equal(plan.savingIfStayingUnder, undefined);
  assert.equal(plan.nextJumpAfterProjection.unitsToSpare, 50);
  assert.equal(plan.protectedCliff.extraText, "Rs 17,795.40");
});

test("without a target, the plan aims at the top of the current slab", () => {
  const plan = planMonth({ ...PROTECTED, units: 90, daysPassed: 18 });
  assert.equal(plan.target, 100);
  assert.equal(plan.staysUnderAtThisPace, false);
  assert.equal(plan.unitsPerDayToStayUnder, 0.8);
  assert.equal(planMonth({ ...PROTECTED, units: 90, daysPassed: 18, targetUnits: 80 }).field, "targetUnits");
});

test("the planner refuses days it cannot use", () => {
  assert.equal(planMonth({ ...PROTECTED, units: 90, daysPassed: 0 }).field, "daysPassed");
  assert.equal(planMonth({ ...PROTECTED, units: 90, daysPassed: 31, cycleDays: 30 }).field, "daysPassed");
  assert.equal(planMonth({ ...PROTECTED, units: 90, daysPassed: 10, cycleDays: 50 }).field, "cycleDays");
  assert.equal(planMonth({ units: 90, sanctionedLoadKw: 2, daysPassed: 10, category: "auto" }).ok, false);
});

test("appliances add up from label watts, with the hours to cut each alone", () => {
  const sum = applianceUnits({ items: [{ name: "fan", watts: 80, hoursPerDay: 12, count: 3 }, { name: "AC", watts: 1500, hoursPerDay: 4 }], days: 12, cutPerDay: 1.5 });
  assert.equal(sum.totalUnitsPerDay, 8.9);
  assert.equal(sum.totalUnitsOverDays, 106.6);
  assert.equal(sum.items[1].hoursLessADayToSaveAlone, 1);
  const small = applianceUnits({ items: [{ name: "bulb", watts: 10, hoursPerDay: 5 }], cutPerDay: 1.5 });
  assert.equal(small.items[0].hoursLessADayToSaveAlone, null);
});

test("appliance input that is not a label reading is refused", () => {
  assert.equal(applianceUnits({ items: [] }).ok, false);
  assert.equal(applianceUnits({ items: [{ name: "fan", watts: 0, hoursPerDay: 5 }] }).ok, false);
  assert.equal(applianceUnits({ items: [{ name: "fan", watts: 80, hoursPerDay: 25 }] }).ok, false);
  assert.equal(applianceUnits({ items: [{ name: "fan", watts: 80, hoursPerDay: 5 }], cutPerDay: -1 }).ok, false);
});

test("daily budgets keep the promise they make, on every pace", () => {
  for (let units = 1; units < 200; units += 1) {
    for (const daysPassed of [1, 7, 10, 18, 29]) {
      const plan = planMonth({ ...PROTECTED, units, daysPassed, targetUnits: 200 });
      if (!plan.ok) {
        assert.equal(plan.field, "units");
        continue;
      }
      // Living on the budget stays at or under 200, and one more tenth a day would not.
      const end = units + plan.unitsPerDayToStayUnder * plan.daysLeft;
      assert.ok(end <= 200 + 1e-6, `${units} units on day ${daysPassed}`);
      assert.ok(end + 0.1 * plan.daysLeft > 200 - 1e-6);
      if (plan.cutPerDayNeeded !== undefined) {
        const pace = units / daysPassed - plan.cutPerDayNeeded;
        assert.ok(units + pace * plan.daysLeft <= 200 + 1e-6);
        assert.ok(plan.cutPerDayNeeded - (units / daysPassed - plan.unitsPerDayToStayUnder) < 0.1 - 1e-7, `cut is rounded up a step too far at ${units} units`);
      }
    }
  }
});

test("a pace beyond the covered range is refused in plain words", () => {
  const plan = planMonth({ ...PROTECTED, units: 900, daysPassed: 1 });
  assert.equal(plan.ok, false);
  assert.match(plan.reason, /27000 units/);
});

test("the Urdu summary carries the same numbers as the result", () => {
  const input = { ...PROTECTED, units: 185 };
  const bill = computeBill(input);
  const text = billInUrdu(bill, checkSlabLimit(input));
  for (const part of [bill.totalText, "15", "Rs 4,398.10", "Rs 17,795.40", "پروٹیکٹڈ"]) {
    assert.ok(text.includes(part), part);
  }
  assert.ok(planInUrdu(planMonth({ ...PROTECTED, units: 130, daysPassed: 18, targetUnits: 200 })).includes("5.8"));
  assert.ok(billInUrdu(computeBill({ ...input, units: 900 }), checkSlabLimit({ ...input, units: 900 })).includes("سب سے اوپر"));
});
