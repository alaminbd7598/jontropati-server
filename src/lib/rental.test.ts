import assert from "node:assert/strict";
import test from "node:test";
import { addDays, isDate, peakUse, quote, rentalDays, today } from "./rental.js";

test("counts both the first and the last day", () => {
  assert.equal(rentalDays("2027-05-01", "2027-05-01"), 1);
  assert.equal(rentalDays("2027-02-27", "2027-03-02"), 4);
});

test("charges a started week or month in full", () => {
  assert.equal(quote(500, "Daily", "2027-05-01", "2027-05-03", 2).amount, 3000);
  assert.equal(quote(500, "Weekly", "2027-05-01", "2027-05-08", 1).amount, 1000);
  assert.equal(quote(500, "Monthly", "2027-05-01", "2027-05-30", 1).amount, 500);
});

test("finds the busiest day, not the sum of bookings", () => {
  const taken = [
    { startDate: "2027-05-01", endDate: "2027-05-03", quantity: 2 },
    { startDate: "2027-05-05", endDate: "2027-05-07", quantity: 2 },
    { startDate: "2027-05-07", endDate: "2027-05-09", quantity: 1 },
  ];
  assert.equal(peakUse(taken, "2027-05-01", "2027-05-06"), 2);
  assert.equal(peakUse(taken, "2027-05-06", "2027-05-10"), 3);
  assert.equal(peakUse(taken, "2027-05-04", "2027-05-04"), 0);
});

test("rejects dates that do not exist", () => {
  assert.equal(isDate("2027-02-30"), false);
  assert.equal(isDate("2027-02-28"), true);
  assert.equal(addDays("2027-12-31", 1), "2028-01-01");
});

test("uses the date in Bangladesh", () => {
  assert.equal(today(Date.parse("2026-12-31T18:30:00Z")), "2027-01-01");
});
