import React from "react";
import { Navigate } from "react-router-dom";
import { CHANGE_PASSWORD_PATH } from "@/constants/routes";
import { useMustChangePassword } from "@/hooks/useMustChangePassword";

export const RequirePasswordChanged = ({ children }) => {
  const { mustChangePassword } = useMustChangePassword();
  if (mustChangePassword) return <Navigate to={CHANGE_PASSWORD_PATH} replace />;
  return children;
};

export default RequirePasswordChanged;
