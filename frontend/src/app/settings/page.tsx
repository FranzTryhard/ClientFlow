"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BookmarkIcon,
  HelpCircleIcon,
  TrashIcon,
  UploadIcon,
} from "@/components/ui/Icons";
import { RevealOnScroll } from "@/components/ui/Motion";
import {
  AlertBanner,
  BUTTON_PRIMARY_CLASS,
  BUTTON_SECONDARY_CLASS,
  Card,
  INPUT_CLASS,
  LoadingRows,
  PageHeader,
} from "@/components/ui/Primitives";
import { changePassword, getMe, updateProfile } from "@/lib/api";
import type { User } from "@/types/user";

function formatMemberSince(iso?: string): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

export default function SettingsPage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    getMe()
      .then((me) => {
        if (!active) return;
        setUser(me);
        setName(me.name);
        setLoadError(null);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : "Failed to load account profile",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleProfileSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setProfileNotice({ tone: "error", message: "Display name cannot be empty." });
      return;
    }
    setSavingProfile(true);
    setProfileNotice(null);
    try {
      const updated = await updateProfile({ name: trimmed });
      setUser(updated);
      setName(updated.name);
      window.dispatchEvent(new Event("cf:user-updated"));
      setProfileNotice({ tone: "success", message: "Display name updated." });
    } catch (err) {
      setProfileNotice({
        tone: "error",
        message: err instanceof Error ? err.message : "Failed to update profile.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPasswordNotice(null);

    if (newPassword.length < 8) {
      setPasswordNotice({
        tone: "error",
        message: "New password must be at least 8 characters.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordNotice({
        tone: "error",
        message: "New password and confirmation do not match.",
      });
      return;
    }

    setSavingPassword(true);
    try {
      await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordNotice({
        tone: "success",
        message: "Password changed successfully.",
      });
    } catch (err) {
      setPasswordNotice({
        tone: "error",
        message: err instanceof Error ? err.message : "Failed to change password.",
      });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account Settings"
        description="Manage your profile details, password security, and workspace tools."
      />

      {loadError && <AlertBanner message={loadError} />}

      {loading ? (
        <Card>
          <LoadingRows rows={4} />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <RevealOnScroll>
            <Card className="p-6">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Profile</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Member since {formatMemberSince(user?.created_at)}
                  </p>
                </div>
                {user?.role && (
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium capitalize text-blue-700 ring-1 ring-inset ring-blue-600/20">
                    {user.role}
                  </span>
                )}
              </div>

              <form onSubmit={(e) => void handleProfileSubmit(e)} className="mt-5 space-y-4">
                {profileNotice && (
                  <AlertBanner
                    tone={profileNotice.tone}
                    message={profileNotice.message}
                  />
                )}

                <div>
                  <label
                    htmlFor="settings-email"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Email address
                  </label>
                  <input
                    id="settings-email"
                    type="email"
                    value={user?.email ?? ""}
                    disabled
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="settings-name"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Display name
                  </label>
                  <input
                    id="settings-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    required
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className={BUTTON_PRIMARY_CLASS}
                  >
                    {savingProfile ? "Saving…" : "Save Profile"}
                  </button>
                </div>
              </form>
            </Card>
          </RevealOnScroll>

          <RevealOnScroll delayMs={60}>
            <Card className="p-6">
              <div className="border-b border-slate-100 pb-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Change Password
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Use at least 8 characters to keep your workspace account secure.
                </p>
              </div>

              <form onSubmit={(e) => void handlePasswordSubmit(e)} className="mt-5 space-y-4">
                {passwordNotice && (
                  <AlertBanner
                    tone={passwordNotice.tone}
                    message={passwordNotice.message}
                  />
                )}

                <div>
                  <label
                    htmlFor="current-password"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Current password
                  </label>
                  <input
                    id="current-password"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-password"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    New password
                  </label>
                  <input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="confirm-password"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Confirm new password
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className={BUTTON_PRIMARY_CLASS}
                  >
                    {savingPassword ? "Updating…" : "Update Password"}
                  </button>
                </div>
              </form>
            </Card>
          </RevealOnScroll>

          <RevealOnScroll delayMs={120} className="lg:col-span-2">
            <Card className="p-6">
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Workspace Recovery & Shortcuts
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Jump to data management tools or inspect keyboard shortcuts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event("cf:open-help"))}
                  className={BUTTON_SECONDARY_CLASS}
                >
                  <HelpCircleIcon className="h-4 w-4 text-slate-500" />
                  <span>Keyboard Shortcuts</span>
                </button>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <Link
                  href="/trash"
                  className="group flex items-start gap-3 rounded-xl border border-slate-200 p-4 transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50/40"
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                    <TrashIcon className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-slate-900 group-hover:text-blue-700">
                      Trash & Restore
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Recover deleted customers, deals, or tasks.
                    </p>
                  </div>
                </Link>

                <Link
                  href="/views"
                  className="group flex items-start gap-3 rounded-xl border border-slate-200 p-4 transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50/40"
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    <BookmarkIcon className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-slate-900 group-hover:text-blue-700">
                      Saved Views
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Manage custom customer filters and sorts.
                    </p>
                  </div>
                </Link>

                <Link
                  href="/import"
                  className="group flex items-start gap-3 rounded-xl border border-slate-200 p-4 transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50/40"
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <UploadIcon className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-slate-900 group-hover:text-blue-700">
                      Import CSV
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Bulk import customer contacts from a spreadsheet.
                    </p>
                  </div>
                </Link>
              </div>
            </Card>
          </RevealOnScroll>
        </div>
      )}
    </div>
  );
}
