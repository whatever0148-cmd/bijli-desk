// Input schema and small wrappers shared by the page actions and the bridge.
// No page access, so the bridge frame can load it.
import { planMonth, applianceUnits } from "./plan.js";
import { adjustmentHistory } from "./adjustments.js";
import { TARIFF, billTable, checkSlabLimit, computeBill } from "./tariff.js";

/**
 * The household details the page's form holds, described for the model.
 */
export const HOUSEHOLD_PROPERTIES = Object.freeze({
  units: { type: "integer", minimum: 0, maximum: 5000, description: "Units (kWh) this month, or so far." },
  sanctionedLoadKw: { type: "number", minimum: 0.1, maximum: 50, description: "Sanctioned load in kW, from the bill." },
  phase: { type: "string", enum: ["single", "three"], description: "Leave out if unknown." },
  pastSixMonths: { type: "array", maxItems: 6, items: { type: "integer", minimum: 0, maximum: 5000 }, description: "Units of the past 6 months, from the bill. Needed unless category is given." },
  highestLast12Months: { type: "integer", minimum: 0, maximum: 5000, description: "Highest of the last 12 months. Only for lifeline." },
  fcaPerUnit: { type: "number", minimum: -50, maximum: 50, description: "FCA, Rs per unit, from the bill." },
  qtaPerUnit: { type: "number", minimum: -50, maximum: 50, description: "QTA, likewise." },
  category: { type: "string", enum: ["auto", "lifeline", "protected", "unprotected"], description: "Only what the bill prints; else leave out." },
});

/**
 * The bill month, which adds the FCA and QTA on file for it. The page's form has no such field.
 */
const MONTH_PROPERTIES = Object.freeze({
  billMonth: { type: "string", maxLength: 10, description: "Bill's month, YYYY-MM. Adds its FCA and QTA." },
  fcaMonthUnits: { type: "integer", minimum: 0, maximum: 5000, description: "Units of the month the FCA is for, if asked." },
});

/**
 * Input of the bill and slab limit actions. Units come as a number or as two meter readings.
 */
export const BILL_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  required: ["sanctionedLoadKw"],
  properties: {
    ...HOUSEHOLD_PROPERTIES,
    readings: { type: "array", maxItems: 2, items: { type: "integer", minimum: 0 }, description: "In place of units: last and current meter reading." },
    ...MONTH_PROPERTIES,
  },
});

const { units: ignoredUnits, ...WITHOUT_UNITS } = HOUSEHOLD_PROPERTIES;

/**
 * Input of the range comparison.
 */
export const COMPARE_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  required: ["sanctionedLoadKw", "fromUnits", "toUnits", "stepUnits"],
  properties: {
    ...WITHOUT_UNITS,
    ...MONTH_PROPERTIES,
    fromUnits: { type: "integer", minimum: 0, maximum: 5000 },
    toUnits: { type: "integer", minimum: 0, maximum: 5000 },
    stepUnits: { type: "integer", minimum: 1, maximum: 1000 },
  },
});

/**
 * Turn two meter readings into units, so the model never subtracts.
 *
 * :param args: The validated details.
 * :return: {ok: true, input} with units, or {ok: false, reason, field}.
 */
function withUnits(args) {
  const { readings, ...input } = args;
  if (readings === undefined) {
    return { ok: true, input };
  }
  if (readings.length !== 2) {
    return { ok: false, reason: "Give two meter readings: the one before and the current one.", field: "readings" };
  }
  const units = readings[1] - readings[0];
  if (units < 0) {
    return { ok: false, reason: "The current reading is lower than the one before, so the meter was changed, passed its last digit, or the readings are swapped. Give the units printed on the bill instead.", field: "readings" };
  }
  if (input.units !== undefined && input.units !== units) {
    return { ok: false, reason: `The two readings are ${units} units apart, not ${input.units}. Give only the right one.`, field: "readings" };
  }
  return { ok: true, input: { ...input, units } };
}

/**
 * Work out one month's bill.
 *
 * :param args: The validated details.
 * :return: The bill, or a refusal.
 */
export function calculateBill(args) {
  const ready = withUnits(args);
  return ready.ok ? computeBill(ready.input) : ready;
}

/**
 * The schedule, with today's date and the FCA and QTA of every bill month on file.
 *
 * :return: Plain data.
 */
export function readSchedule() {
  return JSON.parse(JSON.stringify({ ...TARIFF, ...adjustmentHistory() }));
}

/**
 * Run the slab limit check.
 *
 * :param args: The validated details.
 * :return: The check, or a refusal.
 */
export function computeLimit(args) {
  const ready = withUnits(args);
  return ready.ok ? checkSlabLimit(ready.input) : ready;
}

/**
 * Run the range comparison.
 *
 * :param args: The validated details with fromUnits, toUnits and stepUnits.
 * :return: The rows, or a refusal.
 */
export function compareUnits(args) {
  const { fromUnits, toUnits, stepUnits, ...household } = args;
  return billTable({ ...household, units: fromUnits }, fromUnits, toUnits, stepUnits);
}


/**
 * What the month planner does, for the model. The page and the bridge share it.
 */
export const PLAN_DESCRIPTION = "From the units used since the last meter reading and the days passed, work out the daily pace, where that pace ends the month, its base bill, and the units a day that keep the household at a target (the top of its current slab, or one the visitor names), with what staying under saves. Changes nothing on the page.";

/**
 * What the appliance sum does, for the model. The page and the bridge share it.
 */
export const APPLIANCE_DESCRIPTION = "Add up the units a day, and over a number of days, that the visitor's own appliances use, from the watts on their labels and their hours a day. Never guess watts. Changes nothing on the page.";

/**
 * Input of the month planner: the household, its units so far and where it is in the billing month.
 */
export const PLAN_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  required: ["sanctionedLoadKw", "daysPassed"],
  properties: {
    ...BILL_SCHEMA.properties,
    units: { type: "integer", minimum: 0, maximum: 5000, description: "Units used since the last meter reading." },
    daysPassed: { type: "integer", minimum: 1, maximum: 40, description: "Days since the last meter reading." },
    cycleDays: { type: "integer", minimum: 25, maximum: 40, description: "Days in the billing month. Leave out if unknown; 30 is assumed." },
    targetUnits: { type: "integer", minimum: 1, maximum: 5000, description: "Units to stay at or under, such as 200, when the visitor names one. Leave out for the top of the current slab." },
  },
});

/**
 * Input of the appliance units sum: the visitor's own appliances, from their labels.
 */
export const APPLIANCE_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  required: ["items"],
  properties: {
    items: {
      type: "array",
      minItems: 1,
      maxItems: 12,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "watts", "hoursPerDay"],
        properties: {
          name: { type: "string", maxLength: 40, description: "What the visitor calls it, such as fan." },
          watts: { type: "number", minimum: 1, maximum: 10000, description: "Watts the visitor read on the label. Never guess." },
          hoursPerDay: { type: "number", minimum: 0, maximum: 24 },
          count: { type: "integer", minimum: 1, maximum: 20, description: "How many. Leave out for 1." },
        },
      },
    },
    days: { type: "integer", minimum: 1, maximum: 40, description: "Days to add up. Leave out for 1." },
    cutPerDay: { type: "number", minimum: 0.1, maximum: 200, description: "Units a day to save, such as the gap from plan_month. Gives each appliance's hours a day less that would save it alone." },
  },
});

/**
 * Run the month planner.
 *
 * :param args: The validated details.
 * :return: The plan, or a refusal.
 */
export function computePlan(args) {
  const ready = withUnits(args);
  return ready.ok ? planMonth(ready.input) : ready;
}

/**
 * Add up the visitor's appliances.
 *
 * :param args: The validated appliances.
 * :return: The units, or a refusal.
 */
export function computeAppliances(args) {
  return applianceUnits(args);
}
