import { useQuery } from "react-query";
import { useCookies } from "react-cookie";
import { getAuthContext } from "@/services/auth";
import { AUTH_CONTEXT_QUERY_KEY } from "@/hooks/useStoreManagePermission";
import { flagFromUser, readStoredMustChangePassword } from "@/lib/must-change-password";

export const useMustChangePassword = () => {
  const [cookies] = useCookies();
  const cookieUser = cookies?.user;
  const hasSession = Boolean(cookies?.token || cookieUser);
  const query = useQuery(AUTH_CONTEXT_QUERY_KEY, getAuthContext, {
    staleTime: 5 * 60 * 1000,
    refetchOnMount: true,
    refetchOnWindowFocus: "always",
    retry: false,
    enabled: hasSession
  });
  const contextFlag = query.data?.data?.context?.mustChangePassword;
  const cookieFlag = flagFromUser(cookieUser);
  const storedFlag = cookieFlag === null ? readStoredMustChangePassword() : cookieFlag;
  const mustChangePassword = typeof contextFlag === "boolean" ? contextFlag : storedFlag === true;
  return { mustChangePassword, context: query.data?.data?.context };
};
