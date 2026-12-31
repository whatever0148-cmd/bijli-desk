// Bijli Desk's month planner: plain arithmetic on top of the tariff engine.
// It has no page access, so the page, the agent and the action bridge can all use it.
import { checkSlabLimit, rupees } from "./tariff.js";

/**
 * Round to paisa.
 *
 * :param value: A rupee amount.
 * :return: The amount rounded to 2 decimals.
 */
function money(value) {
  return Math.round(value * 100) / 100;
}

/**
 * Round to one decimal place.
 *
 * :param value: A number of units.
 * :return: The number rounded to 1 decimal.
 */
function tenth(value) {
  return Math.round(value * 10) / 10;
}

/**
 * Round up or down to one decimal. Decimals such as 1.1 - 1.0 are stored as a hair more or
 * less than they are, so a tiny slack keeps 0.1 from becoming 0.2.
 *
 * :param value: A number.
 * :return: The number to 1 decimal, never below (up) or above (down) its true value.
 */
const upTenth = (value) => Math.ceil(value * 10 - 1e-6) / 10;
const downTenth = (value) => Math.floor(value * 10 + 1e-6) / 10;

/**
 * Said for a period over 30 days. Source: NEPRA's 2024 billing inquiry, as reported in
 * https://www.dawn.com/news/1849564
 */
const CYCLE_NOTE = "This period is over 30 days. Going by NEPRA's 2024 billing inquiry, such bills are meant to be pro-rated, so the slab may be judged on fewer units than the meter shows. This plan does not pro-rate, so it errs on the careful side.";

/**
 * Plan the rest of a billing month so the household stays at or under a number of units.
 *
 * :param input: The household details, with units used so far, daysPassed, cycleDays and an
 *     optional targetUnits. Without targetUnits the target is the top of the slab the
 *     household is in now, where the next price jump starts.
 * :return: The pace so far, where that pace ends the month, and the daily units that keep
 *     the household at its target, or {ok: false, reason, field}.
 */
export function planMonth(input) {
  const cycleDays = input.cycleDays ?? 30;
  if (!Number.isInteger(cycleDays) || cycleDays < 25 || cycleDays > 40) {
    return { ok: false, reason: "Days in the billing month must be a whole number from 25 to 40, from the reading dates on the bill.", field: "cycleDays" };
  }
  if (!Number.isInteger(input.daysPassed) || input.daysPassed < 1 || input.daysPassed > cycleDays) {
    return { ok: false, reason: "Days since the last meter reading must be a whole number from 1 to the days in the billing month.", field: "daysPassed" };
  }
  const { targetUnits, daysPassed, cycleDays: ignored, ...household } = input;
  const now = checkSlabLimit(household);
  if (!now.ok) {
    return now;
  }
  if (targetUnits !== undefined && (!Number.isInteger(targetUnits) || targetUnits < household.units || targetUnits > 5000)) {
    return { ok: false, reason: "The target must be a whole number of units, not below the units used so far.", field: "targetUnits" };
  }
  const daysLeft = cycleDays - daysPassed;
  const pace = household.units / daysPassed;
  const projectedUnits = Math.round(household.units + pace * daysLeft);
  if (projectedUnits > 5000) {
    return { ok: false, reason: `At this pace the month would end at ${projectedUnits} units, more than Bijli Desk covers. Check the units so far and the days since the last reading.`, field: "units" };
  }
  const projected = checkSlabLimit({ ...household, units: projectedUnits });
  if (!projected.ok) {
    return projected;
  }
  const result = {
    ok: true,
    unitsSoFar: household.units,
    daysPassed,
    daysLeft,
    pacePerDay: tenth(pace),
    projectedUnits,
    projectedBill: { ...projected.now },
    projectionLosesProtection: now.group === "protected" && projected.now.group === "unprotected",
    nextJumpAfterProjection: projected.unitsLeft === null ? null : { atUnits: projected.limit + 1, unitsToSpare: projected.unitsLeft, jumpText: projected.jumpText },
  };
  if (projected.adjustmentsUsed) {
    result.adjustmentsUsed = projected.adjustmentsUsed;
  }
  if (cycleDays > 30) {
    result.cycleNote = CYCLE_NOTE;
  }
  const target = targetUnits ?? now.limit;
  if (target === undefined || target === null) {
    result.target = null;
    result.message = "This month is already in the top slab, so there is no further jump to stay under.";
    return result;
  }
  const atTarget = checkSlabLimit({ ...household, units: target });
  result.target = target;
  result.targetIs = targetUnits === undefined ? "top of the current slab" : "the visitor's own target";
  result.unitsLeftToTarget = target - household.units;
  result.staysUnderAtThisPace = projectedUnits <= target;
  result.unitsPerDayToStayUnder = daysLeft === 0 ? null : downTenth((target - household.units) / daysLeft);
  result.billAtTarget = { ...atTarget.now };
  if (atTarget.unitsLeft === 0) {
    result.jumpForOneUnitOverTarget = atTarget.jumpText;
  }
  if (!result.staysUnderAtThisPace) {
    const saving = projected.now.totalBeforeTaxes - atTarget.now.totalBeforeTaxes;
    result.savingIfStayingUnder = money(saving);
    result.savingText = rupees(saving);
    if (result.unitsPerDayToStayUnder !== null) {
      result.cutPerDayNeeded = upTenth(pace - result.unitsPerDayToStayUnder);
    }
  }
  if (atTarget.protectedCliff) {
    result.protectedCliff = atTarget.protectedCliff;
  }
  if (daysLeft === 0) {
    result.message = "The billing month has ended, so there are no days left to plan.";
  }
  return result;
}

/**
 * Work out the units the visitor's own appliances use, from the watts on their labels.
 *
 * :param input: {items: [{name, watts, hoursPerDay, count}], days, cutPerDay}. cutPerDay is
 *     the units a day the visitor wants to save, such as the gap from planMonth.
 * :return: Units per day and over the days for each item and in total, and for each item
 *     the hours a day less that would save cutPerDay on its own, or {ok: false, reason, field}.
 */
export function applianceUnits(input) {
  const days = input.days ?? 1;
  if (!Number.isInteger(days) || days < 1 || days > 40) {
    return { ok: false, reason: "Days must be a whole number from 1 to 40.", field: "days" };
  }
  if (!Array.isArray(input.items) || input.items.length === 0 || input.items.length > 12) {
    return { ok: false, reason: "Give 1 to 12 appliances, each with its watts from the label and hours a day.", field: "items" };
  }
  const cut = input.cutPerDay;
  if (cut !== undefined && (!Number.isFinite(cut) || cut <= 0 || cut > 200)) {
    return { ok: false, reason: "Units a day to save must be a number above 0 and up to 200.", field: "cutPerDay" };
  }
  const rows = [];
  for (const item of input.items) {
    const count = item.count ?? 1;
    const okNumbers = Number.isFinite(item.watts) && item.watts > 0 && item.watts <= 10000
      && Number.isFinite(item.hoursPerDay) && item.hoursPerDay >= 0 && item.hoursPerDay <= 24
      && Number.isInteger(count) && count >= 1 && count <= 20;
    if (!okNumbers || typeof item.name !== "string" || item.name.trim() === "") {
      return { ok: false, reason: "Each appliance needs a name, its watts from the label (up to 10000), hours a day (0 to 24) and how many (1 to 20).", field: "items" };
    }
    const perDay = (item.watts * count * item.hoursPerDay) / 1000;
    const row = { name: item.name.trim().slice(0, 40), watts: item.watts, count, hoursPerDay: item.hoursPerDay, unitsPerDay: tenth(perDay), unitsOverDays: tenth(perDay * days) };
    if (cut !== undefined) {
      const hours = cut / ((item.watts * count) / 1000);
      row.hoursLessADayToSaveAlone = hours <= item.hoursPerDay ? upTenth(hours) : null;
    }
    rows.push(row);
  }
  const totalPerDay = rows.reduce((sum, row) => sum + (row.watts * row.count * row.hoursPerDay) / 1000, 0);
  const result = { ok: true, days, items: rows, totalUnitsPerDay: tenth(totalPerDay), totalUnitsOverDays: tenth(totalPerDay * days), note: "1 unit is 1 kWh. Label watts are the rated power. Real use can be lower, for example on an inverter AC or on a fridge that switches on and off." };
  if (cut !== undefined) {
    result.cutPerDay = cut;
    result.cutNote = "hoursLessADayToSaveAlone is null when cutting that appliance alone, even to 0 hours, does not save enough.";
  }
  return result;
}
