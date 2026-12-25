/* global __dirname */
import fs from "fs";
import path from "path";

// The API refuses null for these optional texts, so a reservation without an
// email or notes could not be saved.
test.each(["AddReservation", "EditReservation"])("%s sends empty text, not null", (page) => {
  const source = fs.readFileSync(path.join(__dirname, `../page/reservation/${page}.jsx`), "utf8");
  for (const field of ["customerPhone", "customerEmail", "notes"]) {
    expect(source).toContain(`${field}: values.${field} || ""`);
  }
});
