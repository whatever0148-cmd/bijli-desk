// Bijli Desk tariff engine. Pure code, no page access, so the page, the agent actions
// and the bridge that other agent sites call all use the same rules.
//
// Every number here comes from NEPRA's own notified schedule. Nothing is estimated.
// Code computes the numbers; the assistant only explains them.
import { adjustmentsForBill, checkBillMonth } from "./adjustments.js";

/**
 * The notified residential schedule (A-1, sanctioned load below 5 kW, postpaid, non time
 * of use) for the ex-WAPDA distribution companies, as the Government of Pakistan applies
 * it. Variable charges are rupees per unit (kWh). Fixed charges are rupees per kW of
 * sanctioned load per month.
 */
export const TARIFF = Object.freeze({
  id: "nepra-a1-residential-2026-02",
  title: "A-1 residential tariff, sanctioned load below 5 kW (GoP applicable)",
  effectiveFrom: "2026-02-12",
  checkedOn: "2026-12-26",
  companies: ["LESCO", "MEPCO", "FESCO", "IESCO", "GEPCO", "PESCO", "HESCO", "SEPCO", "QESCO", "TESCO", "HAZECO"],
  source: {
    name: "NEPRA S.R.O. 279(I)/2026 dated 12 February 2026, Annex-A-1, GoP applicable variable charges",
    url: "https://nepra.org.pk/tariff/Tariff/Notifications/2026/02%20Feb/S.R.O.%20279(1)2026%20dated%2012-02-2026.pdf",
  },
  definitionsSource: {
    name: "NEPRA tariff determination for XWDISCOs dated 23 September 2021 (definitions of protected and lifeline consumers)",
    url: "https://www.nepra.org.pk/tariff/Tariff/Ex-WAPDA%20DISCOS/2021/TRF-100%20Determination%20XWDISCOs%2023-09-2021%2037543-45.PDF",
  },
  lifeline: Object.freeze([
    Object.freeze({ from: 1, to: 50, rate: 3.95, fixedPerKw: 0 }),
    Object.freeze({ from: 51, to: 100, rate: 7.74, fixedPerKw: 0 }),
  ]),
  protected: Object.freeze([
    Object.freeze({ from: 1, to: 100, rate: 10.54, fixedPerKw: 200 }),
    Object.freeze({ from: 101, to: 200, rate: 13.01, fixedPerKw: 300 }),
  ]),
  unprotected: Object.freeze([
    Object.freeze({ from: 1, to: 100, rate: 22.44, fixedPerKw: 275 }),
    Object.freeze({ from: 101, to: 200, rate: 28.91, fixedPerKw: 300 }),
    Object.freeze({ from: 201, to: 300, rate: 33.10, fixedPerKw: 350 }),
    Object.freeze({ from: 301, to: 400, rate: 36.46, fixedPerKw: 400 }),
    Object.freeze({ from: 401, to: 500, rate: 38.95, fixedPerKw: 500 }),
    Object.freeze({ from: 501, to: 600, rate: 40.22, fixedPerKw: 675 }),
    Object.freeze({ from: 601, to: 700, rate: 41.85, fixedPerKw: 675 }),
    Object.freeze({ from: 701, to: null, rate: 47.20, fixedPerKw: 675 }),
  ]),
  // The per-unit adjustments NEPRA notified for bills on top of the schedule. They change
  // every few months, so they carry the billing months they are for and are never used outside them.
  currentAdjustments: Object.freeze({
    billMonths: Object.freeze(["2026-12", "2027-01", "2027-02"]),
    billMonthsText: "December 2026, January 2027 and February 2027 bills",
    fcaPerUnit: 2.86,
    qtaPerUnit: 1.1948,
    checkedOn: "2026-12-26",
    note: "Lifeline consumers do not pay the QTA. The adjustments printed on the bill are the final word.",
    fcaSource: Object.freeze({
      name: "NEPRA S.R.O. 2353(I)/2026 dated 8 December 2026, order 33(i): FFCA of Rs 2.86 per kWh",
      url: "https://nepra.org.pk/tariff/Tariff/Notifications/2026/12%20Dec/SRO2353(I)2026%20FFCA%20XWDISCOs%20Oct-2026%20to%20Dec-2026%20Dated%2008-12-2026.PDF",
    }),
    qtaSource: Object.freeze({
      name: "Dawn, on NEPRA's notification of the Rs 1.1948 per kWh quarterly adjustment",
      url: "https://www.dawn.com/news/2050457/nepra-notifies-fresh-rs119-per-unit-hike",
    }),
  }),
  minimumCharge: Object.freeze({ single: 75, three: 150 }),
  rules: Object.freeze([
    "Protected: a non time of use residential consumer who used 200 units or less in each of the past 6 months.",
    "Lifeline: single phase, sanctioned load up to 1 kW, and no month above 100 units in the last 12 months and this month.",
    "Only protected consumers get the benefit of one previous slab: their first 100 units are charged at the 1-100 rate.",
    "Lifeline and unprotected consumers get no slab benefit: all units are charged at the rate of the slab the month reaches.",
    "Fixed charges are per kW of sanctioned load, at the rate of the slab the month reaches.",
    "Where no fixed charge applies (lifeline), a minimum monthly charge of Rs 75 (single phase) or Rs 150 (three phase) applies even with no use.",
    "A protected consumer whose month goes above 200 units is billed as unprotected for that month, and loses protected status until 6 months in a row are back at 200 or less.",
  ]),
  notIncluded: Object.freeze([
    "Monthly fuel charges adjustment (FCA) and quarterly adjustment (QTA): enter them from your own bill, per unit.",
    "Sales tax, income tax, electricity duty, TV fee and other taxes and levies, which depend on the bill and the province.",
    "Time of use meters (sanctioned load 5 kW and above), prepaid meters, three-phase industrial or commercial connections, and K-Electric.",
    "Net metering or solar export credits.",
  ]),
});

const MAX_UNITS = 5000;

/**
 * Round a rupee amount to paisa.
 *
 * :param value: A number of rupees.
 * :return: The value rounded to 2 decimals.
 */
function money(value) {
  return Math.round(value * 100) / 100;
}

/**
 * Show a rupee amount the way a bill does.
 *
 * :param value: A number of rupees.
 * :return: Text such as "Rs 6,653.10".
 */
export function rupees(value) {
  const sign = value < 0 ? "-" : "";
  const parts = Math.abs(money(value)).toFixed(2).split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}Rs ${parts.join(".")}`;
}

/**
 * The notified FCA and QTA for a bill month, or null when none is on file for it.
 *
 * :param billMonth: The bill's month as "YYYY-MM".
 * :return: {fcaPerUnit, qtaPerUnit} or null.
 */
export function adjustmentsFor(billMonth) {
  const known = TARIFF.currentAdjustments;
  return known.billMonths.includes(billMonth) ? { fcaPerUnit: known.fcaPerUnit, qtaPerUnit: known.qtaPerUnit } : null;
}

/**
 * Check that a value is a whole number of units in range.
 *
 * :param value: The value to check.
 * :return: True when it is an integer from 0 to MAX_UNITS.
 */
function isUnits(value) {
  return Number.isInteger(value) && value >= 0 && value <= MAX_UNITS;
}

/**
 * Check the household's details before any bill is worked out.
 *
 * :param input: The details, as computeBill takes them.
 * :return: {ok: true} or {ok: false, reason, field}.
 */
export function checkInput(input) {
  if (!input || typeof input !== "object") {
    return { ok: false, reason: "Give the units used this month and the sanctioned load.", field: "units" };
  }
  if (!isUnits(input.units)) {
    return { ok: false, reason: `Units this month must be a whole number from 0 to ${MAX_UNITS}, as on the bill.`, field: "units" };
  }
  const load = input.sanctionedLoadKw;
  if (typeof load !== "number" || !Number.isFinite(load) || load <= 0) {
    return { ok: false, reason: "Sanctioned load must be a number of kW above 0, as printed on the bill.", field: "sanctionedLoadKw" };
  }
  if (load >= 5) {
    return { ok: false, reason: "A sanctioned load of 5 kW or more is billed on a time of use meter, which Bijli Desk does not cover yet.", field: "sanctionedLoadKw" };
  }
  if (input.phase !== undefined && input.phase !== "single" && input.phase !== "three") {
    return { ok: false, reason: "Phase must be single or three.", field: "phase" };
  }
  if (input.pastSixMonths !== undefined) {
    const past = input.pastSixMonths;
    if (Array.isArray(past) && past.length < 6 && past.every(isUnits)) {
      return { ok: false, reason: "Fewer than 6 past months were given. Give all 6 from the bill's history table. For a new connection with less history, give the category printed on the bill instead.", field: "pastSixMonths" };
    }
    if (!Array.isArray(past) || past.length !== 6 || !past.every(isUnits)) {
      return { ok: false, reason: "Past 6 months must be exactly 6 whole numbers of units, from the history table on the bill.", field: "pastSixMonths" };
    }
  }
  if (input.highestLast12Months !== undefined && !isUnits(input.highestLast12Months)) {
    return { ok: false, reason: "Highest month in the last 12 months must be a whole number of units.", field: "highestLast12Months" };
  }
  for (const field of ["fcaPerUnit", "qtaPerUnit"]) {
    const value = input[field];
    if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > 50)) {
      return { ok: false, reason: `${field === "fcaPerUnit" ? "FCA" : "QTA"} must be rupees per unit from the bill, between -50 and 50.`, field };
    }
  }
  if (input.fcaMonthUnits !== undefined && !isUnits(input.fcaMonthUnits)) {
    return { ok: false, reason: "Units of the FCA's month must be a whole number of units, from the bill's history table.", field: "fcaMonthUnits" };
  }
  if (input.billMonth !== undefined) {
    const month = checkBillMonth(input);
    if (!month.ok) {
      return month;
    }
  }
  const category = input.category === undefined ? "auto" : input.category;
  if (!["auto", "lifeline", "protected", "unprotected"].includes(category)) {
    return { ok: false, reason: "Category must be auto, lifeline, protected or unprotected.", field: "category" };
  }
  if (category === "auto" && input.pastSixMonths === undefined) {
    return { ok: false, reason: "To tell protected from unprotected, give the units of each of the past 6 months from the bill's history table, or give the category printed on the bill.", field: "pastSixMonths" };
  }
  return { ok: true };
}

/**
 * Work out which tariff group the household falls in this month.
 *
 * :param input: Checked details.
 * :return: {group, wasProtected, losesProtection, why}.
 */
export function classify(input) {
  const phase = input.phase || "single";
  const category = input.category === undefined ? "auto" : input.category;
  const past = input.pastSixMonths;
  const wasProtected = Array.isArray(past) ? past.every((units) => units <= 200) : category === "protected";
  if (category !== "auto") {
    if (category === "protected" && input.units > 200) {
      return { group: "unprotected", wasProtected: true, losesProtection: true, why: "This month is above 200 units, so a protected consumer is billed at unprotected rates and loses protected status." };
    }
    if (category === "lifeline" && input.units > 100) {
      return { group: "unprotected", wasProtected: false, losesProtection: false, why: "This month is above 100 units, so the lifeline rates no longer apply. Without your past 6 months, Bijli Desk bills it as unprotected." };
    }
    return { group: category, wasProtected, losesProtection: false, why: `Using the category you gave: ${category}.` };
  }
  const highest = Math.max(input.units, ...past, input.highestLast12Months ?? 0);
  const lifelineKnown = input.highestLast12Months !== undefined;
  if (phase === "single" && input.sanctionedLoadKw <= 1 && lifelineKnown && highest <= 100) {
    return { group: "lifeline", wasProtected, losesProtection: false, why: "Single phase, sanctioned load up to 1 kW, and no month above 100 units in the last 12 months." };
  }
  if (wasProtected && input.units <= 200) {
    return { group: "protected", wasProtected: true, losesProtection: false, why: "Each of the past 6 months was 200 units or less." };
  }
  if (wasProtected) {
    return { group: "unprotected", wasProtected: true, losesProtection: true, why: "The past 6 months were all 200 units or less, but this month is above 200, so it is billed at unprotected rates and protected status is lost." };
  }
  const over = past.filter((units) => units > 200).length;
  return { group: "unprotected", wasProtected: false, losesProtection: false, why: `${over} of the past 6 months went above 200 units, so the household is unprotected.` };
}

/**
 * Find the slab of a group that a month's units reach.
 *
 * :param group: "lifeline", "protected" or "unprotected".
 * :param units: Units this month.
 * :return: The slab.
 */
function slabFor(group, units) {
  const slabs = TARIFF[group];
  const reached = Math.max(units, 1);
  return slabs.find((slab) => slab.to === null || reached <= slab.to) || slabs[slabs.length - 1];
}

/**
 * Work out the base bill for one month from the notified schedule.
 *
 * :param input: {units, sanctionedLoadKw, phase?, pastSixMonths?, highestLast12Months?,
 *   fcaPerUnit?, qtaPerUnit?, category?, billMonth?, fcaMonthUnits?}. With billMonth
 *   ("YYYY-MM") the FCA and QTA on file for that month are added. fcaMonthUnits are the units
 *   the FCA is charged on, when they are another month's.
 * :return: {ok: true, ...breakdown} or {ok: false, reason, field}.
 */
export function computeBill(input) {
  const check = checkInput(input);
  if (!check.ok) {
    return check;
  }
  const status = classify(input);
  const phase = input.phase || "single";
  const units = input.units;
  const slab = slabFor(status.group, units);
  const lines = [];
  let energy = 0;
  if (status.group === "protected" && units > 100) {
    const first = TARIFF.protected[0];
    energy = 100 * first.rate + (units - 100) * slab.rate;
    lines.push({ label: `First 100 units at Rs ${first.rate.toFixed(2)}`, amount: money(100 * first.rate) });
    lines.push({ label: `Next ${units - 100} units at Rs ${slab.rate.toFixed(2)}`, amount: money((units - 100) * slab.rate) });
  } else {
    energy = units * slab.rate;
    lines.push({ label: `${units} units at Rs ${slab.rate.toFixed(2)}`, amount: money(energy) });
  }
  const fixed = slab.fixedPerKw * input.sanctionedLoadKw;
  if (fixed > 0) {
    lines.push({ label: `Fixed charge: ${input.sanctionedLoadKw} kW at Rs ${slab.fixedPerKw} per kW`, amount: money(fixed) });
  }
  let minimumTopUp = 0;
  if (fixed === 0) {
    const minimum = TARIFF.minimumCharge[phase];
    if (energy < minimum) {
      minimumTopUp = minimum - energy;
      lines.push({ label: `Minimum monthly charge (${phase} phase) top-up`, amount: money(minimumTopUp) });
    }
  }
  const month = input.billMonth === undefined ? null : adjustmentsForBill(input, status.group);
  const { fcaPerUnit, qtaPerUnit } = month ?? input;
  const fcaUnits = input.fcaMonthUnits ?? units;
  const fca = fcaPerUnit === undefined ? 0 : fcaUnits * fcaPerUnit;
  const qta = qtaPerUnit === undefined ? 0 : units * qtaPerUnit;
  if (fcaPerUnit !== undefined) {
    lines.push({ label: `FCA: ${fcaUnits} units at Rs ${fcaPerUnit}`, amount: money(fca) });
  }
  if (qtaPerUnit !== undefined) {
    lines.push({ label: `QTA: ${units} units at Rs ${qtaPerUnit}`, amount: money(qta) });
  }
  const total = energy + fixed + minimumTopUp + fca + qta;
  return {
    ok: true,
    units,
    group: status.group,
    why: status.why,
    losesProtection: status.losesProtection,
    slab: { from: slab.from, to: slab.to, rate: slab.rate, fixedPerKw: slab.fixedPerKw },
    energyCharge: money(energy),
    fixedCharge: money(fixed),
    minimumTopUp: money(minimumTopUp),
    adjustments: money(fca + qta),
    totalBeforeTaxes: money(total),
    totalText: rupees(total),
    averagePerUnit: units > 0 ? money(total / units) : null,
    lines,
    notIncluded: TARIFF.notIncluded,
    tariffId: TARIFF.id,
    source: TARIFF.source.name,
    ...(month ? { adjustmentsUsed: month.used } : {}),
  };
}

/**
 * Work out how many more units this month can use before the price jumps, and what
 * crossing costs, including what losing protected status costs over the next 6 months.
 *
 * :param input: The same details as computeBill, with units as the meter reading so far
 *   or the expected month.
 * :return: {ok: true, ...} or {ok: false, reason, field}.
 */
export function checkSlabLimit(input) {
  const now = computeBill(input);
  if (!now.ok) {
    return now;
  }
  const limit = now.slab.to;
  if (limit === null) {
    return { ok: true, units: now.units, group: now.group, unitsLeft: null, message: "This month is already in the top slab, so there is no further jump.", now: summary(now), ...monthUsed(now) };
  }
  const atLimit = computeBill({ ...input, units: limit });
  const overLimit = computeBill({ ...input, units: limit + 1 });
  const result = {
    ok: true,
    units: now.units,
    group: now.group,
    limit,
    unitsLeft: limit - now.units,
    now: summary(now),
    atLimit: summary(atLimit),
    oneUnitOver: summary(overLimit),
    jumpForOneUnit: money(overLimit.totalBeforeTaxes - atLimit.totalBeforeTaxes),
    jumpText: rupees(overLimit.totalBeforeTaxes - atLimit.totalBeforeTaxes),
    ...monthUsed(now),
  };
  if (now.group === "protected" && limit === 200 && overLimit.losesProtection && Array.isArray(input.pastSixMonths)) {
    result.protectedCliff = sixMonthCost(input);
  }
  return result;
}

/**
 * Estimate the cost of losing protected status: the next 6 months at the household's own
 * average use, billed as unprotected instead of protected. Base charges only.
 *
 * :param input: Checked details with pastSixMonths.
 * :return: The usual month, both bills and the 6-month difference.
 */
function sixMonthCost(input) {
  const usual = Math.round(input.pastSixMonths.reduce((sum, units) => sum + units, 0) / 6);
  const base = { ...input, units: usual, fcaPerUnit: undefined, qtaPerUnit: undefined, billMonth: undefined, fcaMonthUnits: undefined };
  const asProtected = computeBill({ ...base, category: "protected", pastSixMonths: undefined, highestLast12Months: undefined });
  const asUnprotected = computeBill({ ...base, category: "unprotected", pastSixMonths: undefined, highestLast12Months: undefined });
  const extra = 6 * (asUnprotected.totalBeforeTaxes - asProtected.totalBeforeTaxes);
  return {
    usualMonthUnits: usual,
    protectedMonth: rupees(asProtected.totalBeforeTaxes),
    unprotectedMonth: rupees(asUnprotected.totalBeforeTaxes),
    extraOverSixMonths: money(extra),
    extraText: rupees(extra),
    note: "Base charges only, at your own average of the past 6 months, before FCA, QTA and taxes.",
  };
}

/**
 * Keep the parts of a bill a comparison needs.
 *
 * :param bill: A computeBill result.
 * :return: Units, group, total and its text.
 */
function summary(bill) {
  return { units: bill.units, group: bill.group, totalBeforeTaxes: bill.totalBeforeTaxes, totalText: bill.totalText };
}

/**
 * The FCA and QTA a bill used, when it was worked out for a named bill month.
 *
 * :param bill: A computeBill result.
 * :return: {adjustmentsUsed} or {}.
 */
function monthUsed(bill) {
  return bill.adjustmentsUsed ? { adjustmentsUsed: bill.adjustmentsUsed } : {};
}

/**
 * Bills for a range of monthly units, for a table or a chart.
 *
 * :param input: The household's details; units is ignored.
 * :param from: First units value.
 * :param to: Last units value.
 * :param step: Step between rows.
 * :return: {ok: true, rows} or {ok: false, reason, field}.
 */
export function billTable(input, from, to, step) {
  if (!isUnits(from) || !isUnits(to) || from > to || !Number.isInteger(step) || step < 1 || (to - from) / step > 60) {
    return { ok: false, reason: "Give a range of units from 0 to 5000 with at most 60 rows.", field: "from" };
  }
  const rows = [];
  let used = {};
  for (let units = from; units <= to; units += step) {
    const bill = computeBill({ ...input, units });
    if (!bill.ok) {
      return bill;
    }
    rows.push(summary(bill));
    used = monthUsed(bill);
  }
  return { ok: true, rows, ...used };
}
