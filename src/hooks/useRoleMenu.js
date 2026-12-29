import { useMemo } from "react";
import { useUserSession } from "@/hooks/useUserSession";
import { filterMenuByModules } from "@/lib/modules";
import { useModulesStore } from "@/state/modules";
import { filterMenuByPermission } from "@/utils/permission";
import { isAdminRole, isCashierRole, isSuperAdminRole } from "@/utils/role";
import {
  sidebarMenuAdmin,
  sidebarMenuCashier,
  sidebarMenuSuperAdmin,
  sidebarMenuUser
} from "@/utils/sidebar-menu";

/** Every menu this account may open: role, access menu and active modules. */
export const useRoleMenu = () => {
  const user = useUserSession();
  const modules = useModulesStore((s) => s.modules);
  return useMemo(() => {
    const hasAccessMenu = Array.isArray(user?.accessMenu) && user.accessMenu.length > 0;
    let baseMenu = sidebarMenuUser;
    if (hasAccessMenu || isSuperAdminRole(user)) baseMenu = sidebarMenuSuperAdmin;
    else if (isAdminRole(user)) baseMenu = sidebarMenuAdmin;
    else if (isCashierRole(user)) baseMenu = sidebarMenuCashier;
    return filterMenuByModules(filterMenuByPermission(baseMenu, user), modules);
  }, [user, modules]);
};
