/* global __dirname:readonly */
import fs from "fs";
import path from "path";
import { CASHIER_ROLE, roleOptions, withRole } from "@/page/employee/employeeForm";

const builtIn = [
  { id: 3, name: "Staff/Karyawan", roleType: "user" },
  { id: 1, name: "Super Admin", roleType: "super_admin" },
  { id: 2, name: "Admin Toko", roleType: "admin" }
];
const labels = (roles, opts = {}) =>
  roleOptions(roles, { cashierLabel: "Kasir", canGrantSuperAdmin: false, ...opts }).map(
    (o) => o.label
  );

test("a new business can pick Kasir without making a role first", () => {
  const [first] = roleOptions(builtIn, { cashierLabel: "Kasir" });
  expect(first).toEqual({ value: CASHIER_ROLE, label: "Kasir" });
  expect(withRole({ fullName: "Rina", roleId: CASHIER_ROLE })).toEqual({
    fullName: "Rina",
    userType: "kasir"
  });
});

test("super admin is offered only to an account that may grant it", () => {
  expect(labels(builtIn)).toEqual(["Kasir", "Staff/Karyawan", "Admin Toko"]);
  expect(labels(builtIn, { canGrantSuperAdmin: true })).toContain("Super Admin");
  expect(labels(builtIn, { currentRoleId: 1 })).toContain("Super Admin");
});

test("the outlets' own Kasir roles do not repeat, custom ones stay", () => {
  const roles = [
    ...builtIn,
    { id: 8, name: "Kasir", roleType: "kasir", store: 1 },
    { id: 9, name: "Kasir", roleType: "kasir", store: 2 },
    { id: 10, name: "Kasir Senior", roleType: "kasir", store: 1 }
  ];
  expect(labels(roles)).toEqual(["Kasir", "Staff/Karyawan", "Admin Toko", "Kasir Senior"]);
});

test("someone who is already a cashier keeps their exact role", () => {
  const roles = [...builtIn, { id: 8, name: "Kasir", roleType: "kasir", store: 1 }];
  const options = roleOptions(roles, { cashierLabel: "Kasir", currentRoleId: 8 });
  expect(options.filter((o) => o.label === "Kasir")).toEqual([{ value: "8", label: "Kasir" }]);
});

test("other choices send the role id, no choice sends nothing", () => {
  expect(withRole({ roleId: "2" })).toEqual({ roleId: "2" });
  expect(withRole({ roleId: "" })).toEqual({});
});

test("both employee forms use the shared role list", () => {
  for (const file of ["AddEmployee.jsx", "EditEmployee.jsx"]) {
    const source = fs.readFileSync(path.join(__dirname, "../page/employee", file), "utf8");
    expect(source).toMatch(/roleOptions\(/);
    expect(source).toMatch(/mutate\(withRole\(payload\)\)/);
  }
});
