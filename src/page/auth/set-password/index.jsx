import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LOGIN_PATH } from "@/constants/routes";
import { consumePasswordLink } from "@/services/auth";

const TOKEN_KEY = "jk-set-password-token";
const MIN = 8;
const MAX = 120;

/**
 * The token leaves the address bar at once, so it does not end up in browser
 * history or a shared screenshot. This tab keeps it, so a refresh still works.
 */
const takeToken = () => {
  const fromUrl = new URLSearchParams(window.location.search).get("token");
  try {
    if (fromUrl) sessionStorage.setItem(TOKEN_KEY, fromUrl);
    return fromUrl || sessionStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return fromUrl || "";
  }
};
const forgetToken = () => {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage blocked */
  }
};

/** CON-9A: the owner opens the one-time link and chooses their own password. */
export default function SetPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [token] = useState(takeToken);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState(token ? "form" : "invalid");
  const [errors, setErrors] = useState({});

  useEffect(() => {
    window.history.replaceState(window.history.state, "", window.location.pathname);
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (password.length < MIN || password.length > MAX)
      next.password = t("page.setPassword.length");
    if (password !== confirm) next.confirm = t("page.setPassword.mismatch");
    setErrors(next);
    if (next.password || next.confirm) return;
    setBusy(true);
    try {
      await consumePasswordLink({ token, newPassword: password });
      forgetToken();
      setState("done");
    } catch (err) {
      const body = err.response?.data;
      if (body?.code === "TOKEN_INVALID") {
        forgetToken();
        setState("invalid");
      } else {
        setErrors({ root: body?.message || t("page.setPassword.failed") });
      }
    } finally {
      setBusy(false);
    }
  };

  const toggle = (
    <button
      type="button"
      onClick={() => setShow((v) => !v)}
      aria-label={t(show ? "page.setPassword.hide" : "page.setPassword.show")}
      className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {show ? <EyeOff size={16} /> : <Eye size={16} />}
    </button>
  );

  return (
    <main className="flex min-h-svh items-center justify-center bg-background p-4 text-foreground">
      <div className="w-full max-w-md space-y-5 rounded-xl border bg-card p-6 shadow-sm">
        {state === "form" ? (
          <form onSubmit={submit} noValidate className="space-y-5">
            <div className="space-y-1.5">
              <h1 className="text-xl font-semibold">{t("page.setPassword.title")}</h1>
              <p className="text-sm text-muted-foreground">{t("page.setPassword.desc")}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-password">{t("page.setPassword.password")}</Label>
              <div className="relative">
                <Input
                  id="new-password"
                  aria-describedby="new-password-desc"
                  aria-invalid={!!errors.password}
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  maxLength={MAX}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-11"
                />
                {toggle}
              </div>
              <p
                id="new-password-desc"
                role={errors.password ? "alert" : undefined}
                className={`text-xs ${errors.password ? "font-medium text-destructive" : "text-muted-foreground"}`}>
                {t("page.setPassword.length")}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">{t("page.setPassword.confirm")}</Label>
              <Input
                id="confirm-password"
                aria-invalid={!!errors.confirm}
                type={show ? "text" : "password"}
                autoComplete="new-password"
                maxLength={MAX}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
              {errors.confirm && (
                <p role="alert" className="text-xs font-medium text-destructive">
                  {errors.confirm}
                </p>
              )}
            </div>
            {errors.root && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {errors.root}
              </p>
            )}
            <Button type="submit" className="w-full" loading={busy}>
              {t("page.setPassword.submit")}
            </Button>
          </form>
        ) : (
          <>
            <div role="status" className="space-y-1.5">
              <h1 className="text-xl font-semibold">
                {t(
                  state === "done" ? "page.setPassword.doneTitle" : "page.setPassword.invalidTitle"
                )}
              </h1>
              <p className="text-sm text-muted-foreground">
                {t(state === "done" ? "page.setPassword.doneDesc" : "page.setPassword.invalidDesc")}
              </p>
            </div>
            <Button
              className="w-full"
              variant={state === "done" ? "default" : "outline"}
              onClick={() => navigate(LOGIN_PATH, { replace: true })}>
              {t("page.setPassword.login")}
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
