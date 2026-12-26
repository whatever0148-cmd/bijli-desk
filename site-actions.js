// Registers Bijli Desk's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
// The numbers come from tariff.js, the same code the page's own form uses.
import { App } from "./script.js";
import { TARIFF, computeBill } from "./tariff.js";
import { APPLIANCE_DESCRIPTION, APPLIANCE_SCHEMA, PLAN_DESCRIPTION, HOUSEHOLD_PROPERTIES, PLAN_SCHEMA, computeAppliances, computeLimit, computePlan, compareUnits } from "./bill-tools.js";

/**
 * Describes the site's operations as actions the agents can call.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.scheduleAction());
    actions.register(SiteActions.calculateAction());
    actions.register(SiteActions.slabLimitAction());
    actions.register(SiteActions.tableAction());
    actions.register(SiteActions.planAction());
    actions.register(SiteActions.applianceAction());
    actions.register(SiteActions.pageStateAction());
    actions.register(SiteActions.fillAction());
  }

  /**
   * Describe the read of the notified schedule.
   *
   * :return: The action definition.
   */
  static scheduleAction() {
    return {
      name: "get_tariff_schedule",
      description: "Read the notified A-1 residential schedule: each slab's Rs per unit and fixed Rs per kW, protected and lifeline rules, what is not included, the notified FCA and QTA and their bill months, dates and the official source link. Call it before answering about rates, slabs or rules.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: SiteActions.schedule,
    };
  }

  /**
   * Return a copy of the schedule.
   *
   * :return: The schedule as plain data.
   */
  static schedule() {
    return JSON.parse(JSON.stringify(TARIFF));
  }

  /**
   * Describe the bill calculation.
   *
   * :return: The action definition.
   */
  static calculateAction() {
    return {
      name: "calculate_bill",
      description: "Work out one month's base bill (energy, fixed charge, any FCA or QTA given) with each line, the group (lifeline, protected, unprotected) and why. No taxes. Changes nothing on the page. Returns ok false with a reason when a detail is missing.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, required: ["units", "sanctionedLoadKw"], properties: HOUSEHOLD_PROPERTIES },
      execute: computeBill,
    };
  }

  /**
   * Describe the check of units left before the price jumps.
   *
   * :return: The action definition.
   */
  static slabLimitAction() {
    return {
      name: "check_slab_limit",
      description: "For the units so far this month: units left in the current slab, what one unit over adds, and, for a protected household near 200, what losing protected status costs over 6 months. Changes nothing on the page.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, required: ["units", "sanctionedLoadKw"], properties: HOUSEHOLD_PROPERTIES },
      execute: computeLimit,
    };
  }

  /**
   * Describe the plan for the rest of the billing month.
   *
   * :return: The action definition.
   */
  static planAction() {
    return {
      name: "plan_month",
      description: PLAN_DESCRIPTION,
      effect: "read",
      inputSchema: PLAN_SCHEMA,
      execute: computePlan,
    };
  }

  /**
   * Describe the sum of the visitor's appliances.
   *
   * :return: The action definition.
   */
  static applianceAction() {
    return {
      name: "appliance_units",
      description: APPLIANCE_DESCRIPTION,
      effect: "read",
      inputSchema: APPLIANCE_SCHEMA,
      execute: computeAppliances,
    };
  }

  /**
   * Describe the table of bills over a range of units.
   *
   * :return: The action definition.
   */
  static tableAction() {
    const properties = { ...HOUSEHOLD_PROPERTIES };
    delete properties.units;
    return {
      name: "compare_units",
      description: "Work out the base bill at each step of a range of monthly units, such as 150 to 250 in steps of 10, for a table or chart. At most 60 rows. Changes nothing on the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["sanctionedLoadKw", "fromUnits", "toUnits", "stepUnits"],
        properties: {
          ...properties,
          fromUnits: { type: "integer", minimum: 0, maximum: 5000, description: "First monthly units value." },
          toUnits: { type: "integer", minimum: 0, maximum: 5000, description: "Last monthly units value." },
          stepUnits: { type: "integer", minimum: 1, maximum: 1000, description: "Units between rows." },
        },
      },
      execute: compareUnits,
    };
  }

  /**
   * Describe the read of what the visitor entered on the page.
   *
   * :return: The action definition.
   */
  static pageStateAction() {
    return {
      name: "get_page_state",
      description: "Read the page's bill check form and the bill and slab limit it shows. Call it when the visitor refers to the page, such as 'my numbers above', in each turn that needs it.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: SiteActions.pageState,
    };
  }

  /**
   * Return the page state.
   *
   * :return: The page state.
   */
  static pageState() {
    return App.page.getState();
  }

  /**
   * Describe the write that fills the page's form.
   *
   * :return: The action definition.
   */
  static fillAction() {
    return {
      name: "fill_bill_check",
      description: "Call it only when the visitor asks to see the numbers on the page. Put the details in the page's bill check form and show the breakdown there, replacing what the form held. The visitor can change or clear it. Returns the page state, or ok false with a reason.",
      effect: "write",
      inputSchema: { type: "object", additionalProperties: false, required: ["units", "sanctionedLoadKw"], properties: HOUSEHOLD_PROPERTIES },
      execute: SiteActions.fill,
    };
  }

  /**
   * Fill the page's form through the page's own function.
   *
   * :param args: The validated details.
   * :return: The page state or a refusal.
   */
  static fill(args) {
    return App.page.fill(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
