// Bijli Desk page script. One page object, App.page, shared by the page's own form and
// the assistant's actions, so both follow the rules in tariff.js.
import { TARIFF, adjustmentsFor, computeBill, checkSlabLimit, rupees } from "./tariff.js";
import { planMonth } from "./plan.js";
import { billInUrdu, planInUrdu } from "./urdu.js";

/**
 * The calculator on the page: its inputs, its last result and how it is shown.
 */
class Calculator {
  /**
   * Make a calculator with empty inputs.
   */
  constructor() {
    this.inputs = null;
    this.result = null;
    this.limit = null;
    this.version = 0;
  }

  /**
   * Read what the page shows, as plain data.
   *
   * :return: The tariff's name and date, the inputs, the last bill and limit check.
   */
  getState() {
    return JSON.parse(JSON.stringify({
      tariff: { id: TARIFF.id, title: TARIFF.title, effectiveFrom: TARIFF.effectiveFrom, checkedOn: TARIFF.checkedOn, source: TARIFF.source },
      inputs: this.inputs,
      bill: this.result,
      slabLimit: this.limit,
      version: this.version,
    }));
  }

  /**
   * Put details in the calculator, work out the bill and show it. The visitor can change
   * or clear the inputs afterwards, so this can be undone.
   *
   * :param input: The details, as computeBill takes them.
   * :return: The new page state, or {ok: false, reason, field}.
   */
  fill(input) {
    const bill = computeBill(input);
    Calculator.clearError();
    if (!bill.ok) {
      Calculator.showError(bill.reason);
      return bill;
    }
    this.inputs = { ...input };
    this.result = bill;
    this.limit = checkSlabLimit(input);
    this.version += 1;
    Calculator.writeForm(input);
    Calculator.render(bill, this.limit);
    return { ok: true, ...this.getState() };
  }

  /**
   * Clear the calculator.
   *
   * :return: The new page state.
   */
  clear() {
    this.inputs = null;
    this.result = null;
    this.limit = null;
    this.version += 1;
    Calculator.clearError();
    if (typeof document !== "undefined") {
      document.querySelector("#bill-form")?.reset();
      const out = document.querySelector("#result");
      if (out) {
        out.hidden = true;
      }
    }
    return { ok: true, ...this.getState() };
  }

  /**
   * Find one of the form's fields by its name.
   *
   * :param name: The field's name.
   * :return: The field element.
   */
  static field(name) {
    return document.querySelector(`#f-${name}`);
  }

  /**
   * Read the page's form into calculator details.
   *
   * :return: The details, with blank optional fields left out.
   */
  static readForm() {
    const value = (name) => String(Calculator.field(name).value ?? "").trim();
    const number = (name) => (value(name) === "" ? undefined : Number(value(name)));
    const input = {
      units: number("units"),
      sanctionedLoadKw: number("sanctionedLoadKw"),
      phase: value("phase") || "single",
      category: value("category") || "auto",
    };
    const past = [];
    for (let i = 1; i <= 6; i += 1) {
      past.push(number(`m${i}`));
    }
    if (past.every((units) => units !== undefined)) {
      input.pastSixMonths = past;
    }
    for (const name of ["highestLast12Months", "fcaPerUnit", "qtaPerUnit"]) {
      if (number(name) !== undefined) {
        input[name] = number(name);
      }
    }
    return input;
  }

  /**
   * Show details in the page's form.
   *
   * :param input: The details.
   */
  static writeForm(input) {
    if (typeof document === "undefined") {
      return;
    }
    const form = document.querySelector("#bill-form");
    if (!form) {
      return;
    }
    const set = (name, value) => {
      Calculator.field(name).value = value === undefined || value === null ? "" : String(value);
    };
    set("units", input.units);
    set("sanctionedLoadKw", input.sanctionedLoadKw);
    set("phase", input.phase || "single");
    set("category", input.category || "auto");
    for (let i = 1; i <= 6; i += 1) {
      set(`m${i}`, input.pastSixMonths ? input.pastSixMonths[i - 1] : "");
    }
    set("highestLast12Months", input.highestLast12Months);
    set("fcaPerUnit", input.fcaPerUnit);
    set("qtaPerUnit", input.qtaPerUnit);
  }

  /**
   * Show a bill and its slab limit in the result panel.
   *
   * :param bill: A computeBill result.
   * :param limit: A checkSlabLimit result.
   */
  static render(bill, limit) {
    if (typeof document === "undefined") {
      return;
    }
    const out = document.querySelector("#result");
    if (!out) {
      return;
    }
    out.hidden = false;
    document.querySelector("#result-total").textContent = bill.totalText;
    document.querySelector("#result-group").textContent = `${bill.group[0].toUpperCase()}${bill.group.slice(1)}: ${bill.why}`;
    const list = document.querySelector("#result-lines");
    list.replaceChildren();
    for (const line of bill.lines) {
      const row = document.createElement("tr");
      const label = document.createElement("td");
      label.textContent = line.label;
      const amount = document.createElement("td");
      amount.textContent = rupees(line.amount);
      row.append(label, amount);
      list.append(row);
    }
    const warn = document.querySelector("#result-limit");
    warn.className = "limit";
    if (limit.unitsLeft === null) {
      warn.textContent = limit.message;
    } else {
      let text = `${limit.unitsLeft} more units this month keep you in the ${limit.limit === 200 && bill.group === "protected" ? "protected 101-200" : `${bill.slab.from}-${limit.limit}`} slab. Unit ${limit.limit + 1} adds ${limit.jumpText} to the bill.`;
      if (limit.protectedCliff) {
        text += ` Going above 200 also ends protected status: at your usual ${limit.protectedCliff.usualMonthUnits} units, the next 6 bills cost about ${limit.protectedCliff.extraText} more.`;
        warn.className = "limit danger";
      } else if (limit.unitsLeft <= 20) {
        warn.className = "limit warn";
      }
      warn.textContent = text;
    }
    document.querySelector("#result-ur").textContent = billInUrdu(bill, limit);
  }

  /**
   * Show the site's reason for refusing the details.
   *
   * :param reason: The reason text.
   */
  static showError(reason) {
    if (typeof document === "undefined") {
      return;
    }
    const box = document.querySelector("#form-error");
    if (box) {
      box.textContent = reason;
      box.hidden = false;
    }
  }

  /**
   * Remove an old refusal message.
   */
  static clearError() {
    if (typeof document === "undefined") {
      return;
    }
    const box = document.querySelector("#form-error");
    if (box) {
      box.textContent = "";
      box.hidden = true;
    }
  }
}

/**
 * The page: one calculator, wired to the form, and the schedule table.
 */
export { Calculator };

export class App {
  static page = new Calculator();

  /**
   * Wire the form and draw the schedule table.
   */
  static start() {
    const form = document.querySelector("#bill-form");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      App.page.fill(Calculator.readForm());
    });
    form.addEventListener("reset", () => {
      // Let the browser clear the fields first.
      setTimeout(() => App.page.clear(), 0);
    });
    App.wireAdjustments(form);
    App.drawSchedule();
  }

  /**
   * Offer the notified FCA and QTA while they are current. A visitor who has the bill can
   * still type the bill's own numbers.
   *
   * :param form: The bill check form.
   * :param month: The month now as "YYYY-MM".
   */
  static wireAdjustments(form, month = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" }).slice(0, 7)) {
    const button = document.querySelector("#use-adjustments");
    const known = adjustmentsFor(month);
    button.hidden = known === null;
    if (known === null) {
      return;
    }
    button.textContent = `Use NEPRA's FCA and QTA for ${TARIFF.currentAdjustments.billMonthsText}`;
    button.addEventListener("click", () => {
      Calculator.field("fcaPerUnit").value = String(known.fcaPerUnit);
      Calculator.field("qtaPerUnit").value = String(known.qtaPerUnit);
      if (Calculator.field("units").value === "") {
        return;
      }
      const shown = App.page.fill(Calculator.readForm());
      if (shown.ok && shown.bill.group === "lifeline") {
        // Lifeline consumers do not pay the QTA.
        Calculator.field("qtaPerUnit").value = "";
        App.page.fill(Calculator.readForm());
      }
    });
  }

  /**
   * Draw the notified schedule from TARIFF, so the page and the code show one set of numbers.
   */
  static drawSchedule() {
    const body = document.querySelector("#schedule-rows");
    const groups = [["Lifeline", TARIFF.lifeline], ["Protected", TARIFF.protected], ["Unprotected", TARIFF.unprotected]];
    for (const [name, slabs] of groups) {
      for (const slab of slabs) {
        const row = document.createElement("tr");
        for (const text of [name, slab.to === null ? `Above ${slab.from - 1}` : `${slab.from}-${slab.to}`, slab.rate.toFixed(2), slab.fixedPerKw ? String(slab.fixedPerKw) : "None"]) {
          const cell = document.createElement("td");
          cell.textContent = text;
          row.append(cell);
        }
        body.append(row);
      }
    }
    const rules = document.querySelector("#schedule-rules");
    for (const rule of TARIFF.rules) {
      const item = document.createElement("li");
      item.textContent = rule;
      rules.append(item);
    }
    const missing = document.querySelector("#not-included");
    for (const line of TARIFF.notIncluded) {
      const item = document.createElement("li");
      item.textContent = line;
      missing.append(item);
    }
    const known = TARIFF.currentAdjustments;
    const adjustments = document.querySelector("#adjustments");
    adjustments.textContent = `For ${known.billMonthsText}: FCA Rs ${known.fcaPerUnit} and QTA Rs ${known.qtaPerUnit} per unit. ${known.note} Sources: `;
    for (const [index, item] of [known.fcaSource, known.qtaSource].entries()) {
      const link = document.createElement("a");
      link.href = item.url;
      link.textContent = item.name;
      adjustments.append(index ? "; " : "", link);
    }
    const source = document.querySelector("#schedule-source");
    source.href = TARIFF.source.url;
    source.textContent = TARIFF.source.name;
    const definitions = document.querySelector("#definitions-source");
    definitions.href = TARIFF.definitionsSource.url;
    definitions.textContent = TARIFF.definitionsSource.name;
    document.querySelector("#checked-on").textContent = TARIFF.checkedOn;
  }
}

/**
 * The page's month planner. It reads the bill check's details and its own three fields.
 */
export class Planner {
  /**
   * Read the planner's own fields.
   *
   * :return: daysPassed, cycleDays and targetUnits, with blank ones left out.
   */
  static readFields() {
    const fields = {};
    for (const name of ["daysPassed", "cycleDays", "targetUnits"]) {
      const text = String(document.querySelector(`#p-${name}`).value ?? "").trim();
      if (text !== "") {
        fields[name] = Number(text);
      }
    }
    return fields;
  }

  /**
   * Plan the month from the page's fields and show the result.
   *
   * :return: The plan, or a refusal.
   */
  static run() {
    const plan = planMonth({ ...Calculator.readForm(), ...Planner.readFields() });
    const error = document.querySelector("#plan-error");
    const box = document.querySelector("#plan-result");
    if (!plan.ok) {
      error.textContent = plan.reason;
      error.hidden = false;
      return plan;
    }
    error.textContent = "";
    error.hidden = true;
    const lines = [
      ["Your pace so far", `${plan.pacePerDay} units a day`],
      ["At this pace the month ends at", `${plan.projectedUnits} units, ${plan.projectedBill.totalText} before taxes (${plan.projectedBill.group})`],
    ];
    if (plan.target !== null) {
      lines.push([`To stay at or under ${plan.target} units`, plan.unitsPerDayToStayUnder === null ? "No days left in this billing month" : `${plan.unitsPerDayToStayUnder} units a day for the next ${plan.daysLeft} days`]);
      lines.push([`Bill at ${plan.target} units`, `${plan.billAtTarget.totalText} before taxes`]);
    }
    const body = document.querySelector("#plan-lines");
    body.replaceChildren();
    for (const [label, value] of lines) {
      const row = document.createElement("tr");
      for (const text of [label, value]) {
        const cell = document.createElement("td");
        cell.textContent = text;
        row.append(cell);
      }
      body.append(row);
    }
    const notes = [];
    if (plan.message) {
      notes.push(plan.message);
    } else if (plan.staysUnderAtThisPace) {
      notes.push(`At this pace you stay under ${plan.target} units.`);
    } else {
      notes.push(`At this pace you go over ${plan.target} units. Using ${plan.cutPerDayNeeded} fewer units a day keeps you there and saves about ${plan.savingText} on this bill, before taxes.`);
    }
    if (plan.projectionLosesProtection) {
      notes.push("Going over 200 units ends protected status.");
    }
    if (plan.protectedCliff) {
      notes.push(`Losing protected status would cost about ${plan.protectedCliff.extraText} more over the next 6 months at your usual use.`);
    }
    document.querySelector("#plan-note").textContent = notes.join(" ");
    document.querySelector("#plan-ur").textContent = planInUrdu(plan);
    box.hidden = false;
    return plan;
  }

  /**
   * Wire the planner's form.
   */
  static start() {
    const form = document.querySelector("#plan-form");
    if (!form) {
      return;
    }
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      Planner.run();
    });
  }
}

if (typeof document !== "undefined" && document.querySelector("#bill-form")) {
  App.start();
  Planner.start();
}
