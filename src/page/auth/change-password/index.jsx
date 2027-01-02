import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useCookies } from "react-cookie";
import { useQueryClient } from "react-query";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LOGIN_PATH } from "@/constants/routes";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/constants/password";
import { changePassword } from "@/services/auth";
import { endSession, SESSION_END_REASON } from "@/services/session";
import { clearMustChangePassword } from "@/lib/must-change-password";
import { useMustChangePassword } from "@/hooks/useMustChangePassword";
import { getRoleDashboard } from "@/utils/role";

const EMPTY_VALUES = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: ""
};

const validate = (values, t) => {
  const errors = {};
  if (!values.currentPassword) {
    errors.currentPassword = t("page.changePassword.currentRequired");
  }
  if (
    values.newPassword.length < PASSWORD_MIN_LENGTH ||
    values.newPassword.length > PASSWORD_MAX_LENGTH
  ) {
    errors.newPassword = t("page.changePassword.length");
  }
  if (!values.confirmPassword) {
    errors.confirmPassword = t("page.changePassword.confirmRequired");
  } else if (values.confirmPassword !== values.newPassword) {
    errors.confirmPassword = t("page.changePassword.mismatch");
  }
  return errors;
};

const errorsFromResponse = (error, t) => {
  const body = error?.response?.data;
  if (body?.code === "INVALID_PASSWORD") {
    return { currentPassword: t("page.changePassword.invalidCurrent") };
  }
  const message = typeof body?.message === "string" && body.message.trim() ? body.message : null;
  return { form: message || t("page.changePassword.failed") };
};

const FieldError = ({ children }) => {
  if (!children) return null;
  return (
    <p role="alert" className="text-xs font-medium text-destructive">
      {children}
    </p>
  );
};

export default function ChangePasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [cookies, setCookie] = useCookies();
  const user = cookies?.user;
  const hasSession = Boolean(cookies?.token || user);
  const { mustChangePassword } = useMustChangePassword();
  const [values, setValues] = useState(EMPTY_VALUES);
  const [errors, setErrors] = useState({});
  const [confirmTouched, setConfirmTouched] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!hasSession) return <Navigate to={LOGIN_PATH} replace />;
  if (!mustChangePassword) return <Navigate to={getRoleDashboard(user?.roleType)} replace />;

  const setField = (field) => (event) => {
    const value = event.target.value;
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field] && !previous.form) return previous;
      const next = { ...previous };
      delete next[field];
      delete next.form;
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = validate(values, t);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setBusy(true);
    try {
      await changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword
      });
      setBusy(false);
      clearMustChangePassword({ setCookie, cookieUser: user, queryClient });
      navigate(getRoleDashboard(user?.roleType), { replace: true });
    } catch (error) {
      setBusy(false);
      setErrors(errorsFromResponse(error, t));
    }
  };

  const confirmError =
    errors.confirmPassword ||
    (confirmTouched && values.confirmPassword && values.confirmPassword !== values.newPassword
      ? t("page.changePassword.mismatch")
      : null);
  const passwordType = show ? "text" : "password";

  return (
    <main className="flex min-h-svh items-center justify-center bg-background p-4 text-foreground">
      <div className="w-full max-w-md space-y-5 rounded-xl border bg-card p-6 shadow-sm">
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold">{t("page.changePassword.title")}</h1>
            <p className="text-sm text-muted-foreground">{t("page.changePassword.desc")}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="current-password">{t("page.changePassword.current")}</Label>
            <div className="relative">
              <Input
                id="current-password"
                aria-invalid={Boolean(errors.currentPassword)}
                type={passwordType}
                autoComplete="current-password"
                value={values.currentPassword}
                onChange={setField("currentPassword")}
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShow((value) => !value)}
                aria-label={t(show ? "page.changePassword.hide" : "page.changePassword.show")}
                className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <FieldError>{errors.currentPassword}</FieldError>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-password">{t("page.changePassword.new")}</Label>
            <Input
              id="new-password"
              aria-invalid={Boolean(errors.newPassword)}
              type={passwordType}
              autoComplete="new-password"
              value={values.newPassword}
              onChange={setField("newPassword")}
            />
            <FieldError>{errors.newPassword}</FieldError>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm-password">{t("page.changePassword.confirm")}</Label>
            <Input
              id="confirm-password"
              aria-invalid={Boolean(confirmError)}
              type={passwordType}
              autoComplete="new-password"
              value={values.confirmPassword}
              onChange={setField("confirmPassword")}
              onBlur={() => setConfirmTouched(true)}
            />
            <FieldError>{confirmError}</FieldError>
          </div>
          {errors.form && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {errors.form}
            </p>
          )}
          <Button type="submit" className="w-full" loading={busy}>
            {t("page.changePassword.submit")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => endSession({ reason: SESSION_END_REASON.LOGOUT, revoke: true })}>
            {t("header.logout")}
          </Button>
        </form>
      </div>
    </main>
  );
}
