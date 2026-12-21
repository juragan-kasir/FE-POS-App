import { useEffect } from "react";
import { useQuery } from "react-query";
import { getAuthContext } from "@/services/auth";
import { AUTH_CONTEXT_QUERY_KEY } from "@/hooks/useStoreManagePermission";
import { useModulesStore } from "@/state/modules";

/**
 * Modul usaha, disegarkan dari /auth/context. Dipasang sekali per layout.
 * Dimuat ulang tiap tab kembali aktif, jadi perubahan di Console berlaku
 * tanpa login ulang (BR-ENT-008).
 */
export const useModules = () => {
  const { data, dataUpdatedAt, isLoading } = useQuery(AUTH_CONTEXT_QUERY_KEY, getAuthContext, {
    staleTime: 5 * 60 * 1000,
    refetchOnMount: true,
    refetchOnWindowFocus: "always",
    retry: false
  });
  const modules = useModulesStore((s) => s.modules);
  const setModules = useModulesStore((s) => s.setModules);
  const context = data?.data?.context;

  useEffect(() => {
    if (context) setModules(context.modules);
  }, [context, dataUpdatedAt, setModules]);

  return { modules, isLoading };
};
