import { useQuery } from "react-query";
import { getAuthContext } from "@/services/auth";
import { AUTH_CONTEXT_QUERY_KEY } from "@/hooks/useStoreManagePermission";

/**
 * Usaha yang bisa dibuka pemilik akun ini di aplikasi ini ("Ganti usaha").
 * Usaha jenis lain (laundry, salon, dst.) punya aplikasinya sendiri.
 */
export const useBusinesses = ({ enabled = true } = {}) => {
  const { data } = useQuery(AUTH_CONTEXT_QUERY_KEY, getAuthContext, {
    enabled,
    staleTime: 5 * 60 * 1000,
    refetchOnMount: true,
    retry: false
  });
  const all = data?.data?.context?.businesses || [];
  const active = all.find((b) => b.isActive);
  if (!active) return { businesses: [], active: null };
  return { businesses: all.filter((b) => b.businessType === active.businessType), active };
};
