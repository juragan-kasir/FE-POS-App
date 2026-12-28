import { filterNavCategoriesByPermission } from "@/utils/permission";
import { getLeafItemsGrouped } from "@/page/role/rolePermissions";
import { navCategories } from "@/utils/sidebar-menu";

// The cashier role the server creates (BE employee.js CASHIER_MENU).
const cashier = {
  roleType: "kasir",
  accessMenu: [
    { menu: "/home", view: true, add: true },
    { menu: "/my-shift", view: true },
    { menu: "/my-overtime", view: true }
  ]
};
const hrefs = (user) =>
  filterNavCategoriesByPermission(navCategories.super_admin, user).flatMap((c) =>
    c.sections.flatMap((s) => s.items.map((i) => i.href))
  );

test("a cashier with the permission finds Shift Saya and Lembur Saya in the menu", () => {
  expect(hrefs(cashier)).toEqual(expect.arrayContaining(["/my-shift", "/my-overtime"]));
});

test("without the permission Lembur Saya stays hidden", () => {
  expect(hrefs({ ...cashier, accessMenu: cashier.accessMenu.slice(0, 2) })).not.toContain(
    "/my-overtime"
  );
});

test("the owner can give Lembur Saya in Role Management", () => {
  const items = getLeafItemsGrouped().flatMap((g) => g.items);
  expect(items.find((i) => i.href === "/my-overtime")?.actions).toEqual(["view"]);
});
