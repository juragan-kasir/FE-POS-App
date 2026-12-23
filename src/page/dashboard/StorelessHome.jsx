import React from "react";
import { useQuery } from "react-query";
import NoStore from "@/components/ui/NoStore";
import { Skeleton } from "@/components/ui/skeleton";
import { AUTH_CONTEXT_QUERY_KEY } from "@/hooks/useStoreManagePermission";
import { getAuthContext } from "@/services/auth";
import Dashboard from "@/page/dashboard";

// A new owner (tenant_admin) whose business has no outlet yet starts by adding
// one. Any other admin without a store keeps the "contact your admin" message.
const StorelessHome = () => {
  const { data, isLoading } = useQuery(AUTH_CONTEXT_QUERY_KEY, getAuthContext, {
    staleTime: 5 * 60 * 1000,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
    retry: false
  });
  if (isLoading) return <Skeleton className="h-64 w-full" />;
  return data?.data?.context?.activeRole === "tenant_admin" ? <NoStore /> : <Dashboard />;
};

export default StorelessHome;
