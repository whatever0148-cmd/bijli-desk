// The reads Bijli Desk shares with other agent sites, through its action bridge.
// They run the same tariff code as the page, on numbers the caller passes. They read no
// page and nothing a visitor typed here, and return only public schedule math, so every
// site may call them.
import { TARIFF, computeBill } from "../tariff.js";
import { APPLIANCE_DESCRIPTION, APPLIANCE_SCHEMA, HOUSEHOLD_PROPERTIES, PLAN_DESCRIPTION, PLAN_SCHEMA, computeAppliances, computeLimit, computePlan, compareUnits } from "../bill-tools.js";

/**
 * Shares Bijli Desk's schedule and bill math with the partner sites that call its network.
 */
class BridgeActions {
  /**
   * Every site on the web. These reads return only the public notified schedule and math
   * on the numbers the caller sends.
   */
  static EVERY_SITE = ["*"];

  /**
   * Register the shared reads.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.read("get_tariff_schedule", "Read the notified A-1 residential schedule Bijli Desk uses: every slab's Rs per unit and fixed Rs per kW, the rules for protected and lifeline, what is not included, the effective date and the official source with its link. Changes nothing. Call it before answering any question about rates, slabs or rules.", { type: "object", properties: {}, additionalProperties: false }, BridgeActions.schedule));
    actions.register(BridgeActions.read("calculate_bill", "Work out one month's base bill (energy charge, fixed charge, any FCA or QTA given) from the notified schedule, with each line, the group (lifeline, protected, unprotected) and why. Taxes are not included. Changes nothing. Returns ok false with a reason when a detail is missing or out of range.", { type: "object", additionalProperties: false, required: ["units", "sanctionedLoadKw"], properties: HOUSEHOLD_PROPERTIES }, computeBill));
    actions.register(BridgeActions.read("check_slab_limit", "For the units used so far this month, work out how many more units keep the household in its current slab, what one unit over adds to the bill, and, for a protected household near 200 units, what losing protected status costs over the next 6 months at its usual use. Changes nothing.", { type: "object", additionalProperties: false, required: ["units", "sanctionedLoadKw"], properties: HOUSEHOLD_PROPERTIES }, computeLimit));
    const range = { ...HOUSEHOLD_PROPERTIES };
    delete range.units;
    actions.register(BridgeActions.read("compare_units", "Work out the base bill at each step of a range of monthly units, such as 150 to 250 in steps of 10, for a table or chart. At most 60 rows. Changes nothing.", {
      type: "object",
      additionalProperties: false,
      required: ["sanctionedLoadKw", "fromUnits", "toUnits", "stepUnits"],
      properties: {
        ...range,
        fromUnits: { type: "integer", minimum: 0, maximum: 5000, description: "First monthly units value." },
        toUnits: { type: "integer", minimum: 0, maximum: 5000, description: "Last monthly units value." },
        stepUnits: { type: "integer", minimum: 1, maximum: 1000, description: "Units between rows." },
      },
    }, compareUnits));
    actions.register(BridgeActions.read("plan_month", PLAN_DESCRIPTION.replace(" on the page", ""), PLAN_SCHEMA, computePlan));
    actions.register(BridgeActions.read("appliance_units", APPLIANCE_DESCRIPTION.replace(" on the page", ""), APPLIANCE_SCHEMA, computeAppliances));
  }

  /**
   * Describe one shared read.
   *
   * :param name: The page action's name.
   * :param description: What it does, for the model.
   * :param inputSchema: The same input as the page's action.
   * :param execute: The function that runs it.
   * :return: The action definition.
   */
  static read(name, description, inputSchema, execute) {
    return { name, description, effect: "read", availability: "bridge", callerOrigins: BridgeActions.EVERY_SITE, inputSchema, execute };
  }

  /**
   * Return a copy of the schedule.
   *
   * :return: The schedule as plain data.
   */
  static schedule() {
    return JSON.parse(JSON.stringify(TARIFF));
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
