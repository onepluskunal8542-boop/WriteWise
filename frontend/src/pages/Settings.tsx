import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "@/auth/AuthContext";
import { AppShell } from "@/components/layout/AppShell";
import { getAppNavItems, isAdminRole, practicalRoleLabel } from "@/components/layout/navItems";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { LogOut } from "@/components/ui/icons";
import {
  ApiError,
  DOCUMENT_TYPE_LABELS,
  organizationApi,
  type DocumentType,
  type OrgLanguage,
  type OrgTone,
  type OrganizationSettings,
} from "@/lib/api";
import { cn } from "@/lib/cn";

function formatJoinDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/* ------------------------------------------------------------------ */
/* Phase 6: organisation profile & workspace preferences               */
/* ------------------------------------------------------------------ */

const TONE_OPTIONS: { value: OrgTone; label: string }[] = [
  { value: "professional", label: "Professional" },
  { value: "formal", label: "Formal" },
  { value: "friendly", label: "Friendly" },
  { value: "conversational", label: "Conversational" },
  { value: "concise", label: "Concise" },
  { value: "confident", label: "Confident" },
  { value: "persuasive", label: "Persuasive" },
  { value: "academic", label: "Academic" },
];

const LANGUAGE_OPTIONS: { value: OrgLanguage; label: string }[] = [
  { value: "en", label: "English" },
  { value: "hi", label: "Hindi" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
  { value: "de", label: "German" },
];

const DOCUMENT_TYPE_OPTIONS = Object.entries(DOCUMENT_TYPE_LABELS).map(
  ([value, label]) => ({ value: value as DocumentType, label }),
);

/** Stored plan ids presented honestly: billing is not enabled in preview. */
const PLAN_LABELS: Record<string, string> = {
  free_trial: "Free (preview)",
  starter: "Starter (preview)",
  growth: "Professional (preview)",
  enterprise: "Team (preview)",
};

const selectClass =
  "h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm text-navy-900 focus:border-peach-400 focus:outline-none focus:ring-2 focus:ring-peach-400/50 disabled:bg-gray-50 disabled:text-gray-500";

function OrganisationCard() {
  const [org, setOrg] = useState<OrganizationSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [noOrganisation, setNoOrganisation] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [tone, setTone] = useState<OrgTone>("professional");
  const [language, setLanguage] = useState<OrgLanguage>("en");
  const [documentType, setDocumentType] = useState<DocumentType>("general");

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const applyOrg = (data: OrganizationSettings) => {
    setOrg(data);
    setName(data.name);
    setDescription(data.description);
    setWebsiteUrl(data.website_url);
    setTone(data.default_tone);
    setLanguage(data.default_language);
    setDocumentType(data.default_document_type);
  };

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    setNoOrganisation(false);
    try {
      applyOrg(await organizationApi.getMy());
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setNoOrganisation(true);
      } else {
        setLoadError("We couldn't load your organisation settings. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canEdit = org?.is_admin ?? false;
  const dirty =
    org !== null &&
    (name.trim() !== org.name ||
      description.trim() !== org.description ||
      websiteUrl.trim() !== org.website_url ||
      tone !== org.default_tone ||
      language !== org.default_language ||
      documentType !== org.default_document_type);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaveError(null);
    setSaveSuccess(null);
    if (name.trim().length < 2) {
      setSaveError("Please enter an organisation name of at least 2 characters.");
      return;
    }
    const site = websiteUrl.trim();
    if (site !== "") {
      let valid = false;
      try {
        const url = new URL(site);
        valid = url.protocol === "http:" || url.protocol === "https:";
      } catch {
        valid = false;
      }
      if (!valid) {
        setSaveError("Please enter a valid website URL starting with http:// or https://");
        return;
      }
    }
    setSaving(true);
    try {
      const updated = await organizationApi.updateMy({
        name: name.trim(),
        description: description.trim(),
        website_url: site,
        default_tone: tone,
        default_language: language,
        default_document_type: documentType,
      });
      applyOrg(updated);
      setSaveSuccess("Organisation settings saved.");
    } catch (err) {
      setSaveError(
        err instanceof ApiError
          ? err.message
          : "We couldn't save the organisation settings. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-6">
      <h2 className="font-display text-lg font-semibold text-navy-900">Organisation</h2>
      <p className="mt-1 text-sm text-gray-500">
        Your workspace profile and the writing defaults applied across WriteWise.
      </p>

      {loading ? (
        <p className="mt-6 text-sm text-gray-500" role="status">
          Loading organisation settings…
        </p>
      ) : noOrganisation ? (
        <p className="mt-6 rounded-xl bg-cream px-4 py-3 text-sm text-gray-600" role="status">
          No organisation is assigned to your account yet. Organisation settings will appear
          here once an admin adds you to a workspace.
        </p>
      ) : loadError ? (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <p className="text-sm text-red-700" role="alert">
            {loadError}
          </p>
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      ) : org ? (
        <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
          <Input
            label="Organisation name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            disabled={!canEdit}
            maxLength={200}
          />
          <div>
            <label htmlFor="org-description" className="mb-1.5 block text-sm font-medium text-navy-800">
              Description
            </label>
            <textarea
              id="org-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={1000}
              disabled={!canEdit}
              placeholder="A short description of what the organisation does…"
              className="w-full rounded-xl border border-navy-200 bg-white px-3.5 py-3 text-sm text-navy-900 placeholder:text-gray-400 transition focus:border-peach-400 focus:outline-none focus:ring-2 focus:ring-peach-400/50 disabled:bg-gray-50 disabled:text-gray-500"
            />
          </div>
          <Input
            label="Website URL"
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
            placeholder="https://example.com"
            inputMode="url"
            disabled={!canEdit}
            maxLength={500}
            hint={canEdit ? undefined : "Only organisation admins can change these settings."}
          />

          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-gray-600">
            <span>
              <span className="font-medium text-navy-800">Plan:</span>{" "}
              {PLAN_LABELS[org.plan] ?? org.plan}
            </span>
            <span aria-hidden="true">·</span>
            <span>Billing is not enabled yet — nothing is charged.</span>
            <Link
              to="/pricing"
              className="font-semibold text-peach-600 underline-offset-2 hover:text-peach-700 hover:underline"
            >
              View pricing
            </Link>
          </p>

          <div className="grid gap-4 border-t border-gray-100 pt-5 sm:grid-cols-3">
            <div>
              <label htmlFor="org-tone" className="mb-1.5 block text-sm font-medium text-navy-800">
                Default writing tone
              </label>
              <select
                id="org-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value as OrgTone)}
                disabled={!canEdit}
                className={selectClass}
              >
                {TONE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="org-language" className="mb-1.5 block text-sm font-medium text-navy-800">
                Default language
              </label>
              <select
                id="org-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as OrgLanguage)}
                disabled={!canEdit}
                className={selectClass}
              >
                {LANGUAGE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="org-doc-type" className="mb-1.5 block text-sm font-medium text-navy-800">
                Default document type
              </label>
              <select
                id="org-doc-type"
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value as DocumentType)}
                disabled={!canEdit}
                className={selectClass}
              >
                {DOCUMENT_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {canEdit ? (
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={saving || !dirty}>
                {saving ? "Saving…" : "Save organisation settings"}
              </Button>
              {dirty && !saving && (
                <span className="text-xs text-gray-500">You have unsaved changes.</span>
              )}
            </div>
          ) : (
            <p className="-mt-1 text-xs text-gray-500">
              Only organisation admins can change these settings. You can view them here.
            </p>
          )}
        </form>
      ) : null}

      {saveError && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {saveError}
        </p>
      )}
      {saveSuccess && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700" role="status">
          {saveSuccess}
        </p>
      )}
    </Card>
  );
}

export default function Settings() {
  const { user, logout, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!user) return null;

  const isAdmin = isAdminRole(user.role);
  const dirty = fullName.trim() !== user.full_name;

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      setError("Please enter a name of at least 2 characters.");
      return;
    }
    setSaving(true);
    try {
      await updateProfile(trimmed);
      setSuccess("Your display name has been updated.");
    } catch {
      setError("We couldn't save your changes. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Settings"
      subtitle="Manage your account information"
      navItems={getAppNavItems(isAdmin)}
      userName={user.full_name}
      userRoleLabel={practicalRoleLabel(user.role)}
      workspaceName="WriteWise Workspace"
      onLogout={() => void handleLogout()}
    >
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <Card className="p-6">
          <h2 className="font-display text-lg font-semibold text-navy-900">Profile</h2>
          <p className="mt-1 text-sm text-gray-500">
            Your display name appears in the sidebar and on your dashboard.
          </p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            <Input
              label="Display name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              required
            />
            <Input label="Email address" value={user.email} disabled readOnly />
            <p className="-mt-2 text-xs text-gray-500">
              Email address is used to sign in and cannot be changed here.
            </p>
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={saving || !dirty}>
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>

          {error && (
            <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700" role="status">
              {success}
            </p>
          )}
        </Card>

        <OrganisationCard />

        <Card className="p-6">
          <h2 className="font-display text-lg font-semibold text-navy-900">Account</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-gray-500">Current role</dt>
              <dd className="mt-1 font-medium text-navy-900">
                {practicalRoleLabel(user.role)}
                <span className="ml-2 rounded-full bg-lavender-100 px-2 py-0.5 text-[11px] font-semibold text-lavender-700">
                  {user.role}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-gray-500">Account status</dt>
              <dd className="mt-1 font-medium text-navy-900">
                {user.is_active ? "Active" : "Inactive"}
              </dd>
            </div>
            <div>
              <dt className="text-gray-500">Member since</dt>
              <dd className={cn("mt-1 font-medium text-navy-900")}>
                {formatJoinDate(user.created_at)}
              </dd>
            </div>
          </dl>

          <div className="mt-6 border-t border-gray-100 pt-5">
            <Button variant="secondary" onClick={() => void handleLogout()}>
              <LogOut size={16} /> Log out
            </Button>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
