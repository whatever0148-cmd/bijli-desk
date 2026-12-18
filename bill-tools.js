// Input schema and small wrappers shared by the page actions and the bridge.
// No page access, so the bridge frame can load it.
import { planMonth, applianceUnits } from "./plan.js";
import { checkSlabLimit, billTable } from "./tariff.js";

/**
 * The household details every bill action takes, described for the model.
 */
export const HOUSEHOLD_PROPERTIES = Object.freeze({
  units: { type: "integer", minimum: 0, maximum: 5000, description: "Units (kWh) this month, or so far." },
  sanctionedLoadKw: { type: "number", minimum: 0.1, maximum: 50, description: "Sanctioned load in kW, from the bill." },
  phase: { type: "string", enum: ["single", "three"], description: "Leave out if unknown; single is assumed." },
  pastSixMonths: { type: "array", minItems: 6, maxItems: 6, items: { type: "integer", minimum: 0, maximum: 5000 }, description: "Units of the past 6 months, from the bill's history. Needed when category is auto." },
  highestLast12Months: { type: "integer", minimum: 0, maximum: 5000, description: "Highest month in the last 12. Only for lifeline. Leave out if unknown." },
  fcaPerUnit: { type: "number", minimum: -50, maximum: 50, description: "Fuel charges adjustment, Rs per unit, from the bill. Leave out if not given." },
  qtaPerUnit: { type: "number", minimum: -50, maximum: 50, description: "Quarterly adjustment, Rs per unit, from the bill. Leave out if not given." },
  category: { type: "string", enum: ["auto", "lifeline", "protected", "unprotected"], description: "auto uses pastSixMonths. Another value only when the visitor says what the bill prints." },
});

/**
 * Run the slab limit check.
 *
 * :param args: The validated details.
 * :return: The check, or a refusal.
 */
export function computeLimit(args) {
  return checkSlabLimit(args);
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
  required: ["units", "sanctionedLoadKw", "daysPassed"],
  properties: {
    ...HOUSEHOLD_PROPERTIES,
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
  return planMonth(args);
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
