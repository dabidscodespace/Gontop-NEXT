"use client";

import { useRouter } from "next/navigation";
import { AlertCircle, Check, Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { useMemo, useState } from "react";

type Feedback = { type: "success" | "error"; message: string } | null;

function FeedbackBanner({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;
  const success = feedback.type === "success";
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm ${
        success
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
          : "border-red-200 bg-red-50 text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
      }`}
    >
      {success ? <Check className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
      <span>{feedback.message}</span>
    </div>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 flex items-center gap-1 text-xs font-medium text-red-500">
      <AlertCircle className="h-3.5 w-3.5" />
      {message}
    </p>
  );
}

const inputClass =
  "h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 shadow-[0_1px_2px_rgba(16,24,40,0.02)] outline-none transition placeholder:text-gray-400 hover:border-gray-300 focus:border-accent-orange focus:ring-4 focus:ring-accent-orange/10 aria-[invalid=true]:border-red-400 dark:border-white/10 dark:bg-[#0f0f16] dark:text-white dark:hover:border-white/20";

const PHONE_PATTERN = /^[0-9+\-\s()]*$/;

export function ProfileForm({
  defaultName,
  defaultPhone,
  email,
}: {
  defaultName: string;
  defaultPhone: string;
  email: string;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState({ name: defaultName, phone: defaultPhone });
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState(defaultPhone);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const trimmedName = name.trim();
  const errors = {
    name:
      trimmedName.length < 2
        ? "Enter at least 2 characters."
        : trimmedName.length > 80
          ? "Name must be 80 characters or fewer."
          : undefined,
    phone: !PHONE_PATTERN.test(phone.trim())
      ? "Use digits, spaces, +, - or parentheses only."
      : phone.trim().length > 20
        ? "WhatsApp number is too long."
        : undefined,
  };
  const dirty = trimmedName !== saved.name.trim() || phone.trim() !== saved.phone.trim();
  const valid = !errors.name && !errors.phone;

  function reset() {
    setName(saved.name);
    setPhone(saved.phone);
    setFeedback(null);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!dirty || !valid || loading) return;
    setLoading(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName, phone: phone.trim() }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Could not save your profile.");
      setSaved({ name: trimmedName, phone: phone.trim() });
      setName(trimmedName);
      setPhone(phone.trim());
      setFeedback({ type: "success", message: "Profile updated successfully." });
      router.refresh();
    } catch (saveError) {
      setFeedback({
        type: "error",
        message: saveError instanceof Error ? saveError.message : "Could not save your profile.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <div>
        <label htmlFor="profile-email" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">
          Email <Lock className="h-3 w-3" />
        </label>
        <input id="profile-email" value={email} disabled className={`${inputClass} cursor-not-allowed bg-gray-100 text-gray-500`} />
        <p className="mt-1 text-xs text-gray-400">Your sign-in email can&apos;t be changed here.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="profile-name" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
            Full name
          </label>
          <input
            id="profile-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "profile-name-error" : undefined}
            className={inputClass}
          />
          <FieldError id="profile-name-error" message={errors.name} />
        </div>
        <div>
          <label htmlFor="profile-phone" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
            WhatsApp number
          </label>
          <input
            id="profile-phone"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="01XXXXXXXXX"
            inputMode="tel"
            autoComplete="tel"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "profile-phone-error" : undefined}
            className={inputClass}
          />
          <FieldError id="profile-phone-error" message={errors.phone} />
        </div>
      </div>

      <FeedbackBanner feedback={feedback} />

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
        {dirty && (
          <button
            type="button"
            onClick={reset}
            disabled={loading}
            className="h-11 rounded-xl px-5 text-sm font-semibold text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50"
          >
            Discard
          </button>
        )}
        <button
          type="submit"
          disabled={!dirty || !valid || loading}
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-accent-orange px-6 text-sm font-bold text-white shadow-[0_6px_16px_rgba(249,96,0,0.18)] transition hover:-translate-y-px hover:bg-[#e95700] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none disabled:hover:translate-y-0"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {loading ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

function passwordStrength(password: string) {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  const labels = ["Too short", "Weak", "Fair", "Good", "Strong", "Excellent"];
  const colors = ["bg-gray-300", "bg-red-500", "bg-amber-500", "bg-yellow-400", "bg-emerald-500", "bg-emerald-600"];
  return { score, label: labels[score], color: colors[score] };
}

export function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const strength = useMemo(() => passwordStrength(newPassword), [newPassword]);
  const errors = {
    newPassword:
      newPassword.length > 0 && newPassword.length < 8 ? "Password must be at least 8 characters." : undefined,
    confirmPassword:
      confirmPassword.length > 0 && confirmPassword !== newPassword ? "Passwords don't match." : undefined,
    sameAsCurrent:
      newPassword.length > 0 && newPassword === currentPassword ? "Choose a password different from the current one." : undefined,
  };
  const valid = newPassword.length >= 8 && confirmPassword === newPassword && !errors.sameAsCurrent;
  const fieldError = errors.newPassword ?? errors.sameAsCurrent;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!valid || loading) return;
    setLoading(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "password", currentPassword, newPassword }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Could not update your password.");
      setFeedback({ type: "success", message: "Password updated. Use it next time you sign in." });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTouched(false);
    } catch (saveError) {
      setFeedback({
        type: "error",
        message: saveError instanceof Error ? saveError.message : "Could not update your password.",
      });
    } finally {
      setLoading(false);
    }
  }

  const type = showPasswords ? "text" : "password";

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <div>
        <label htmlFor="current-password" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
          Current password
        </label>
        <input
          id="current-password"
          type={type}
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          autoComplete="current-password"
          className={inputClass}
        />
        <p className="mt-1 text-xs text-gray-400">Google-only accounts can leave this empty to set a first password.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="new-password" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
            New password
          </label>
          <input
            id="new-password"
            type={type}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            autoComplete="new-password"
            maxLength={200}
            aria-invalid={Boolean(touched && fieldError)}
            className={inputClass}
          />
          {newPassword.length > 0 && (
            <div className="mt-2">
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((step) => (
                  <span
                    key={step}
                    className={`h-1 flex-1 rounded-full transition ${step <= strength.score ? strength.color : "bg-gray-200"}`}
                  />
                ))}
              </div>
              <p className="mt-1 text-xs text-gray-500">Strength: {strength.label}</p>
            </div>
          )}
          <FieldError id="new-password-error" message={touched ? fieldError : undefined} />
        </div>
        <div>
          <label htmlFor="confirm-password" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
            Confirm password
          </label>
          <input
            id="confirm-password"
            type={type}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            maxLength={200}
            aria-invalid={Boolean(errors.confirmPassword)}
            className={inputClass}
          />
          <FieldError id="confirm-password-error" message={errors.confirmPassword} />
        </div>
      </div>

      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-gray-500">
        <input
          type="checkbox"
          checked={showPasswords}
          onChange={(event) => setShowPasswords(event.target.checked)}
          className="h-4 w-4 accent-accent-orange"
        />
        {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        Show passwords
      </label>

      <FeedbackBanner feedback={feedback} />

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={loading || !valid}
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-gray-900 px-6 text-sm font-bold text-white transition hover:bg-accent-orange disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-gray-900 dark:hover:bg-accent-orange dark:hover:text-white"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {loading ? "Updating…" : "Update password"}
        </button>
      </div>
    </form>
  );
}
