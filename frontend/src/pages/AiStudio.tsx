import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { useAuth } from "@/auth/AuthContext";
import { AppShell } from "@/components/layout/AppShell";
import {
  getAppNavItems,
  isAdminRole,
  practicalRoleLabel,
} from "@/components/layout/navItems";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  AlertTriangle,
  BarChart3,
  Check,
  Copy,
  FileText,
  Maximize2,
  MessageSquare,
  PenLine,
  RefreshCw,
  Scissors,
  Sparkles,
  Trash2,
  Type,
  Undo2,
} from "@/components/ui/icons";
import {
  aiApi,
  ApiError,
  documentsApi,
  organizationApi,
  type AiAssistPayload,
  type AiAssistResult,
  type AiStatus,
  type AiTone,
  type OrgLanguage,
} from "@/lib/api";
import { docToText, textToDoc } from "@/lib/richText";
import { cn } from "@/lib/cn";

const MAX_CHARS = 8000;

const TONES: { value: AiTone; label: string }[] = [
  { value: "formal", label: "Formal" },
  { value: "professional", label: "Professional" },
  { value: "friendly", label: "Friendly" },
  { value: "concise", label: "Concise" },
  { value: "persuasive", label: "Persuasive" },
  { value: "confident", label: "Confident" },
  { value: "academic", label: "Academic" },
  { value: "conversational", label: "Conversational" },
];

const REWRITE_STYLES: { label: string; style?: string; operation?: "rewrite" | "restructure" }[] = [
  { label: "Professional", style: "professional" },
  { label: "Natural", style: "natural" },
  { label: "Clear & simple", style: "simple" },
  { label: "Engaging", style: "engaging" },
  { label: "Restructure sentences", operation: "restructure" },
];

const SUMMARY_STYLES: { label: string; style: string }[] = [
  { label: "Short summary", style: "short" },
  { label: "Bullet points", style: "bullets" },
  { label: "Key takeaways", style: "key_takeaways" },
];

type Group = "rewrite" | "summarise" | "tone" | null;

function countWords(value: string): number {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function busyLabel(payload: AiAssistPayload): string {
  switch (payload.operation) {
    case "grammar":
      return "Checking grammar and spelling…";
    case "rewrite":
      return "Rewriting your text…";
    case "restructure":
      return "Restructuring your sentences…";
    case "tone":
      return `Applying a ${payload.tone ?? ""} tone…`;
    case "shorten":
      return "Shortening your text…";
    case "expand":
      return "Expanding your text…";
    case "summarise":
      return "Summarising your text…";
    case "analyse":
      return "Analysing your writing…";
    default:
      return "Improving your writing…";
  }
}

function scoreBarClass(score: number): string {
  if (score >= 80) return "bg-green-500";
  if (score >= 60) return "bg-peach-500";
  return "bg-red-400";
}

interface SelectionRange {
  start: number;
  end: number;
}

export default function AiStudio() {
  const { user, logout } = useAuth();
  const editorRef = useRef<HTMLTextAreaElement>(null);

  const [text, setText] = useState("");
  const [selection, setSelection] = useState<SelectionRange | null>(null);

  const [activeGroup, setActiveGroup] = useState<Group>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [result, setResult] = useState<AiAssistResult | null>(null);
  const [resultText, setResultText] = useState("");
  const [tab, setTab] = useState<"result" | "original">("result");
  const [lastRequest, setLastRequest] = useState<AiAssistPayload | null>(null);
  const [processedRange, setProcessedRange] = useState<SelectionRange | null>(null);
  const [undoText, setUndoText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const [status, setStatus] = useState<AiStatus | null>(null);
  // Distinguishes "status check failed" (session/network) from a genuine
  // server-side "unconfigured" response — never conflate the two.
  const [statusError, setStatusError] = useState<"session" | "connection" | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);

  // Organisation defaults (Phase 6 preferences): the default tone is
  // highlighted in the tone picker and the default language is sent with
  // AI requests automatically. Loaded non-fatally — users without an
  // organisation simply get no highlighting and the model's default
  // language behaviour.
  const [orgTone, setOrgTone] = useState<AiTone | null>(null);
  const [orgLanguage, setOrgLanguage] = useState<OrgLanguage | undefined>(undefined);

  // Phase 5 document handoff: ?documentId= loads a saved document into the
  // Studio; results stay unapplied until the user clicks "Apply to document".
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const documentId = searchParams.get("documentId");
  const [docTitle, setDocTitle] = useState<string | null>(null);
  const [docVersion, setDocVersion] = useState<number | null>(null);
  const [applying, setApplying] = useState(false);
  const [appliedToDoc, setAppliedToDoc] = useState(false);

  const checkStatus = useCallback(async () => {
    setCheckingStatus(true);
    try {
      const data = await aiApi.status();
      setStatus(data);
      setStatusError(null);
    } catch (err) {
      setStatusError(err instanceof ApiError && err.status === 401 ? "session" : "connection");
    } finally {
      setCheckingStatus(false);
    }
  }, []);

  useEffect(() => {
    void checkStatus();
  }, [checkStatus]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const org = await organizationApi.getMy();
        if (cancelled) return;
        setOrgTone(org.default_tone);
        setOrgLanguage(org.default_language);
      } catch {
        /* no organisation assigned or offline — sensible defaults apply */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load the handed-off document's text into the Studio editor.
  useEffect(() => {
    if (!documentId) return;
    let cancelled = false;
    void (async () => {
      try {
        const doc = await documentsApi.get(documentId);
        if (cancelled) return;
        setText(docToText(doc.content ?? undefined));
        setDocTitle(doc.title);
        setDocVersion(doc.version);
        setSelection(null);
        setResult(null);
        setAppliedToDoc(false);
      } catch {
        if (!cancelled)
          setError("We couldn't load the document you came from. You can still write freely here.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  if (!user) return null;

  const isAdmin = isAdminRole(user.role);
  const targetText = selection ? text.slice(selection.start, selection.end) : text;
  const selectionMode = selection !== null && targetText.trim().length > 0;
  const busyNow = busy !== null;
  const aiUnavailable = status !== null && !status.configured && statusError === null;
  const overLimit = targetText.length > MAX_CHARS;

  const currentRange = (): SelectionRange =>
    selection ?? { start: 0, end: text.length };

  const run = async (payload: AiAssistPayload, range: SelectionRange = currentRange()) => {
    if (!payload.text.trim()) {
      setError("Write or paste some text first, then choose an AI action above.");
      editorRef.current?.focus();
      return;
    }
    setBusy(busyLabel(payload));
    setError(null);
    setCopied(false);
    setLastRequest(payload);
    setProcessedRange(range);
    try {
      const data = await aiApi.assist(payload);
      setResult(data);
      setResultText(data.result_text);
      setTab("result");
      setUndoText(null);
      setAppliedToDoc(false);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 0) {
          setError("The AI service timed out. Please try again — your text is unchanged.");
        } else if (err.status === 503) {
          setError("AI assistance isn't configured on this server yet. Your text is unchanged.");
        } else {
          setError(err.message);
        }
      } else {
        setError("Something went wrong while contacting the AI service. Please try again.");
      }
    } finally {
      setBusy(null);
    }
  };

  const runWith = (partial: Omit<AiAssistPayload, "text">) =>
    void run({
      ...partial,
      text: targetText,
      // Organisation default language applies unless the caller set one.
      ...(orgLanguage && !partial.language ? { language: orgLanguage } : {}),
    });

  /** Persist the current AI result back into the handed-off document. */
  const applyToDocument = async () => {
    if (!documentId || !result || applying) return;
    setApplying(true);
    setError(null);
    try {
      const updated = await documentsApi.update(documentId, {
        content: textToDoc(resultText),
        ...(docVersion !== null ? { version: docVersion } : {}),
      });
      setDocVersion(updated.version);
      setDocTitle(updated.title);
      setAppliedToDoc(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError(
          "That document changed elsewhere since you opened it. Open it from My Documents to reload, then try applying again — nothing was overwritten.",
        );
      } else {
        setError(
          err instanceof ApiError
            ? err.message
            : "We couldn't save the result to your document. Please try again.",
        );
      }
    } finally {
      setApplying(false);
    }
  };

  const copyResult = async () => {
    try {
      await navigator.clipboard.writeText(resultText);
    } catch {
      const helper = document.createElement("textarea");
      helper.value = resultText;
      document.body.appendChild(helper);
      helper.select();
      document.execCommand("copy");
      document.body.removeChild(helper);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const replaceOriginal = () => {
    if (!result) return;
    let next: string;
    if (
      processedRange &&
      processedRange.end <= text.length &&
      text.slice(processedRange.start, processedRange.end) === result.original_text
    ) {
      next =
        text.slice(0, processedRange.start) +
        resultText +
        text.slice(processedRange.end);
    } else {
      next = resultText;
    }
    setUndoText(text);
    setText(next);
    setSelection(null);
  };

  const undoReplace = () => {
    if (undoText === null) return;
    setText(undoText);
    setUndoText(null);
  };

  const clearEditor = () => {
    setText("");
    setResult(null);
    setResultText("");
    setError(null);
    setSelection(null);
    setLastRequest(null);
    setProcessedRange(null);
    setUndoText(null);
    setConfirmClear(false);
    editorRef.current?.focus();
  };

  const armOrClear = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 3000);
      return;
    }
    clearEditor();
  };

  const useAllText = () => {
    const ta = editorRef.current;
    if (ta) {
      ta.focus();
      ta.setSelectionRange(text.length, text.length);
    }
    setSelection(null);
  };

  const toggleGroup = (group: Exclude<Group, null>) =>
    setActiveGroup((current) => (current === group ? null : group));

  const actionButtonProps = {
    disabled: busyNow || aiUnavailable,
  } as const;

  const groupButtonClass = (group: Exclude<Group, null>) =>
    cn(
      activeGroup === group &&
        "border-peach-400 bg-peach-50 text-navy-900 hover:bg-peach-100",
    );

  return (
    <AppShell
      title="AI Writing Studio"
      subtitle="Improve, rewrite and analyse your writing with AI"
      navItems={getAppNavItems(isAdmin)}
      userName={user.full_name}
      userRoleLabel={practicalRoleLabel(user.role)}
      workspaceName="WriteWise Workspace"
      onLogout={() => void logout()}
    >
      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-navy-900">
              WriteWise AI Studio
            </h2>
            <p className="mt-1 max-w-xl text-sm text-gray-500">
              Paste your draft, choose an AI action, then copy or replace —
              every result stays editable until you decide.
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={armOrClear}
            className={cn(confirmClear && "border-red-300 bg-red-50 text-red-700 hover:bg-red-50")}
          >
            <Trash2 size={16} />
            {confirmClear ? "Click again to clear" : "New writing"}
          </Button>
        </div>

        {/* Mode banners */}
        {status?.is_mock && (
          <div className="flex items-start gap-3 rounded-2xl border border-peach-300 bg-peach-50 px-4 py-3 text-sm text-navy-900" role="status">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-peach-600" />
            <p>
              <strong>Demo mode:</strong> no AI provider key is configured on this
              server, so results below are mock responses for exploring the Studio —
              not real AI output. Add <code className="rounded bg-white/70 px-1">AI_API_KEY</code> in
              the backend environment (see <code className="rounded bg-white/70 px-1">backend/.env.example</code>) for live AI.
            </p>
          </div>
        )}
        {aiUnavailable && (
          <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <p>
              AI assistance is not configured on this server yet. Set{" "}
              <code className="rounded bg-white/70 px-1">AI_API_KEY</code> (or{" "}
              <code className="rounded bg-white/70 px-1">OPENAI_API_KEY</code>) in the backend environment to enable it.
            </p>
          </div>
        )}

        {statusError && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-peach-300 bg-peach-50 px-4 py-3 text-sm text-navy-900" role="alert">
            <AlertTriangle size={18} className="shrink-0 text-peach-600" />
            <p className="min-w-0 flex-1">
              {statusError === "session" ? (
                <>
                  We couldn't verify AI availability because your sign-in session may have
                  expired in this preview. The AI service is configured on the server —
                  please sign in again.
                </>
              ) : (
                <>
                  We couldn't reach the AI service to check its availability. Please check
                  your connection and try again.
                </>
              )}
            </p>
            <div className="flex shrink-0 gap-2">
              <Button variant="secondary" size="sm" disabled={checkingStatus} onClick={() => void checkStatus()}>
                {checkingStatus ? "Checking…" : "Retry"}
              </Button>
              {statusError === "session" && (
                <Button size="sm" onClick={() => navigate("/login")}>
                  Sign in
                </Button>
              )}
            </div>
          </div>
        )}

        {documentId && docTitle && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-lavender-300 bg-lavender-100/60 px-4 py-3 text-sm text-navy-900" role="status">
            <FileText size={18} className="shrink-0 text-lavender-600" />
            <p className="min-w-0 flex-1">
              Working on document <strong className="font-semibold">{docTitle}</strong>. Nothing
              is saved back until you click <strong className="font-semibold">Apply to document</strong> on a result.
            </p>
            <Button variant="secondary" size="sm" onClick={() => navigate(`/app/documents/${documentId}`)}>
              Open document
            </Button>
          </div>
        )}

        {/* AI action toolbar */}
        <Card className="p-4 sm:p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
            AI actions{selectionMode ? " — applies to your selection" : ""}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" {...actionButtonProps} onClick={() => runWith({ operation: "improve" })}>
              <Sparkles size={16} className="text-peach-500" /> Improve Writing
            </Button>
            <Button variant="secondary" {...actionButtonProps} onClick={() => runWith({ operation: "grammar" })}>
              <Type size={16} className="text-navy-700" /> Fix Grammar
            </Button>
            <Button
              variant="secondary"
              {...actionButtonProps}
              className={groupButtonClass("rewrite")}
              onClick={() => toggleGroup("rewrite")}
              aria-expanded={activeGroup === "rewrite"}
            >
              <PenLine size={16} className="text-navy-700" /> Rewrite
            </Button>
            <Button
              variant="secondary"
              {...actionButtonProps}
              className={groupButtonClass("summarise")}
              onClick={() => toggleGroup("summarise")}
              aria-expanded={activeGroup === "summarise"}
            >
              <FileText size={16} className="text-navy-700" /> Summarise
            </Button>
            <Button variant="secondary" {...actionButtonProps} onClick={() => runWith({ operation: "shorten" })}>
              <Scissors size={16} className="text-navy-700" /> Shorten
            </Button>
            <Button variant="secondary" {...actionButtonProps} onClick={() => runWith({ operation: "expand" })}>
              <Maximize2 size={16} className="text-navy-700" /> Expand
            </Button>
            <Button
              variant="secondary"
              {...actionButtonProps}
              className={groupButtonClass("tone")}
              onClick={() => toggleGroup("tone")}
              aria-expanded={activeGroup === "tone"}
            >
              <MessageSquare size={16} className="text-navy-700" /> Change Tone
            </Button>
            <Button variant="secondary" {...actionButtonProps} onClick={() => runWith({ operation: "analyse" })}>
              <BarChart3 size={16} className="text-lavender-600" /> Analyse Writing
            </Button>
          </div>

          {activeGroup === "rewrite" && (
            <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Rewrite styles">
              <span className="text-xs font-medium text-gray-500">Rewrite as:</span>
              {REWRITE_STYLES.map((option) => (
                <button
                  key={option.label}
                  type="button"
                  disabled={busyNow || aiUnavailable}
                  onClick={() =>
                    runWith(
                      option.operation === "restructure"
                        ? { operation: "restructure" }
                        : { operation: "rewrite", style: option.style },
                    )
                  }
                  className="rounded-full border border-navy-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800 transition-colors hover:border-peach-400 hover:bg-peach-50 disabled:opacity-50"
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}

          {activeGroup === "summarise" && (
            <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Summary styles">
              <span className="text-xs font-medium text-gray-500">Summarise as:</span>
              {SUMMARY_STYLES.map((option) => (
                <button
                  key={option.label}
                  type="button"
                  disabled={busyNow || aiUnavailable}
                  onClick={() => runWith({ operation: "summarise", style: option.style })}
                  className="rounded-full border border-navy-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800 transition-colors hover:border-peach-400 hover:bg-peach-50 disabled:opacity-50"
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}

          {activeGroup === "tone" && (
            <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Tone options">
              <span className="text-xs font-medium text-gray-500">Rewrite in a… tone:</span>
              {TONES.map((tone) => (
                <button
                  key={tone.value}
                  type="button"
                  disabled={busyNow || aiUnavailable}
                  title={
                    tone.value === orgTone
                      ? "Your organisation's default tone"
                      : undefined
                  }
                  onClick={() => runWith({ operation: "tone", tone: tone.value })}
                  className="inline-flex items-center gap-1.5 rounded-full border border-navy-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800 transition-colors hover:border-peach-400 hover:bg-peach-50 disabled:opacity-50"
                >
                  {tone.label}
                  {tone.value === orgTone && (
                    <span className="rounded-full bg-lavender-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-lavender-600">
                      Org default
                    </span>
                  )}
                </button>
              ))}
              {orgLanguage && orgLanguage !== "en" && (
                <span className="text-xs text-gray-400">
                  Results will be written in{" "}
                  {orgLanguage === "hi"
                    ? "Hindi"
                    : orgLanguage === "es"
                      ? "Spanish"
                      : orgLanguage === "fr"
                        ? "French"
                        : "German"}
                  , your organisation's default language.
                </span>
              )}
            </div>
          )}
        </Card>

        {/* Editor + output */}
        <div className="grid items-stretch gap-6 lg:grid-cols-2">
          {/* Editor */}
          <Card className="flex flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-3">
              <h3 className="font-display text-base font-semibold text-navy-900">Your writing</h3>
              <p className={cn("text-xs tabular-nums", overLimit ? "font-semibold text-red-600" : "text-gray-500")}>
                {countWords(text)} words · {text.length} characters
              </p>
            </div>
            <textarea
              ref={editorRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onSelect={(e) => {
                const ta = e.currentTarget;
                if (ta.selectionStart !== ta.selectionEnd) {
                  setSelection({ start: ta.selectionStart ?? 0, end: ta.selectionEnd ?? 0 });
                } else {
                  setSelection(null);
                }
              }}
              placeholder={"Paste or type your text here…\n\nTip: select part of your text afterwards and the AI will work on just that section."}
              aria-label="Your writing"
              className="min-h-[320px] w-full flex-1 resize-y bg-transparent px-5 py-4 text-[15px] leading-relaxed text-navy-900 placeholder:text-gray-400 focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-gray-100 px-5 py-3 text-xs text-gray-500">
              {selectionMode ? (
                <>
                  <span className="font-medium text-navy-800">
                    Selected text: {countWords(targetText)} words — AI actions use this selection.
                  </span>
                  <button type="button" onClick={useAllText} className="font-semibold text-peach-600 hover:text-peach-700">
                    Use all text instead
                  </button>
                </>
              ) : (
                <span>Select a passage to have the AI work on just that part.</span>
              )}
              {overLimit && (
                <span className="font-semibold text-red-600">
                  Selection is over the {MAX_CHARS.toLocaleString()} character AI limit — shorten it to continue.
                </span>
              )}
            </div>
          </Card>

          {/* Output */}
          <Card className="flex flex-col" aria-busy={busyNow}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-3">
              <h3 className="font-display text-base font-semibold text-navy-900">AI result</h3>
              {result && (
                <div className="flex items-center gap-2">
                  {result.is_mock && (
                    <span className="rounded-full bg-peach-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-peach-600">
                      Mock response
                    </span>
                  )}
                  <div className="inline-flex rounded-full bg-cream p-1" role="tablist" aria-label="Result view">
                    {(["result", "original"] as const).map((view) => (
                      <button
                        key={view}
                        type="button"
                        role="tab"
                        aria-selected={tab === view}
                        onClick={() => setTab(view)}
                        className={cn(
                          "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                          tab === view ? "bg-white text-navy-900 shadow-sm" : "text-gray-500 hover:text-navy-800",
                        )}
                      >
                        {view === "result" ? "Improved" : "Original"}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-1 flex-col">
              {busyNow ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-10 text-center">
                  <span className="h-10 w-10 animate-spin rounded-full border-4 border-navy-100 border-t-peach-500" aria-hidden="true" />
                  <p className="text-sm font-medium text-navy-800">{busy}</p>
                  <p className="text-xs text-gray-500">You can keep editing on the left while we work.</p>
                </div>
              ) : error ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-10 text-center">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-500">
                    <AlertTriangle size={22} />
                  </span>
                  <p className="max-w-sm text-sm text-navy-900" role="alert">{error}</p>
                  {lastRequest && !aiUnavailable && (
                    <Button variant="secondary" onClick={() => void run(lastRequest, processedRange ?? currentRange())}>
                      <RefreshCw size={16} /> Try again
                    </Button>
                  )}
                </div>
              ) : !result ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-10 text-center">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-lavender-100 text-lavender-600">
                    <Sparkles size={22} />
                  </span>
                  <p className="font-display text-base font-semibold text-navy-900">
                    Your AI result will appear here
                  </p>
                  <p className="max-w-sm text-sm leading-relaxed text-gray-500">
                    Try <strong className="font-semibold text-navy-800">Improve Writing</strong> for a polished
                    version, <strong className="font-semibold text-navy-800">Fix Grammar</strong> for corrections,
                    or <strong className="font-semibold text-navy-800">Analyse Writing</strong> for scores and feedback.
                  </p>
                </div>
              ) : tab === "original" ? (
                <div className="min-h-[320px] flex-1 overflow-y-auto whitespace-pre-wrap px-5 py-4 text-[15px] leading-relaxed text-gray-600">
                  {result.original_text}
                </div>
              ) : (
                <>
                  <textarea
                    value={resultText}
                    onChange={(e) => setResultText(e.target.value)}
                    aria-label="AI-improved text (editable)"
                    className="min-h-[220px] w-full flex-1 resize-y bg-transparent px-5 py-4 text-[15px] leading-relaxed text-navy-900 focus:outline-none"
                  />

                  {result.analysis && (
                    <div className="border-t border-gray-100 px-5 py-4">
                      <div className="flex items-center gap-4">
                        <p className="font-display text-4xl font-semibold text-navy-900">
                          {result.analysis.overall_score}
                          <span className="text-base font-medium text-gray-400"> /100</span>
                        </p>
                        <div className="min-w-0 flex-1">
                          <div className="h-2.5 overflow-hidden rounded-full bg-navy-100">
                            <div
                              className={cn("h-full rounded-full transition-all", scoreBarClass(result.analysis.overall_score))}
                              style={{ width: `${result.analysis.overall_score}%` }}
                            />
                          </div>
                          <p className="mt-1.5 text-xs text-gray-500">Overall writing quality</p>
                        </div>
                      </div>
                      <dl className="mt-4 grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2">
                        {(
                          [
                            ["Grammar", result.analysis.grammar],
                            ["Clarity", result.analysis.clarity],
                            ["Readability", result.analysis.readability],
                            ["Tone consistency", result.analysis.tone_consistency],
                            ["Repetition", result.analysis.repetition],
                          ] as const
                        ).map(([label, value]) => (
                          <div key={label}>
                            <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">{label}</dt>
                            <dd className="mt-0.5 text-navy-800">{value}</dd>
                          </div>
                        ))}
                      </dl>
                      {result.analysis.suggestions.length > 0 && (
                        <ul className="mt-4 space-y-1.5">
                          {result.analysis.suggestions.map((tip, i) => (
                            <li key={i} className="flex items-start gap-2 text-sm text-navy-800">
                              <Check size={16} className="mt-0.5 shrink-0 text-peach-500" /> {tip}
                            </li>
                          ))}
                        </ul>
                      )}
                      <p className="mt-3 text-xs italic text-gray-400">
                        This is an AI-generated writing assessment, not an objective academic grade.
                      </p>
                    </div>
                  )}

                  {result.explanation && (
                    <div className="mx-5 mb-4 flex items-start gap-2.5 rounded-2xl bg-lavender-100/70 px-4 py-3 text-sm text-navy-800">
                      <Sparkles size={16} className="mt-0.5 shrink-0 text-lavender-600" />
                      <p>{result.explanation}</p>
                    </div>
                  )}

                  {result.suggestions.length > 0 && (
                    <ul className="space-y-1.5 px-5 pb-4">
                      {result.suggestions.map((tip, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-gray-600">
                          <Check size={16} className="mt-0.5 shrink-0 text-peach-500" /> {tip}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>

            {result && !busyNow && (
              <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 px-5 py-3.5">
                <Button variant="primary" size="sm" onClick={() => void copyResult()}>
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? "Copied!" : "Copy result"}
                </Button>
                <Button variant="secondary" size="sm" onClick={replaceOriginal}>
                  Replace original
                </Button>
                {undoText !== null && (
                  <Button variant="ghost" size="sm" onClick={undoReplace}>
                    <Undo2 size={16} /> Undo replace
                  </Button>
                )}
                {lastRequest && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void run(lastRequest, processedRange ?? currentRange())}
                  >
                    <RefreshCw size={16} /> Regenerate
                  </Button>
                )}
                {documentId && (
                  <>
                    <Button size="sm" disabled={applying || appliedToDoc} onClick={() => void applyToDocument()}>
                      <Check size={15} />
                      {applying ? "Applying…" : appliedToDoc ? "Applied to document" : "Apply to document"}
                    </Button>
                    {appliedToDoc && (
                      <button
                        type="button"
                        onClick={() => navigate(`/app/documents/${documentId}`)}
                        className="text-sm font-semibold text-peach-600 underline-offset-2 hover:text-peach-700 hover:underline"
                      >
                        View document →
                      </button>
                    )}
                  </>
                )}
                <span className="ml-auto text-[11px] text-gray-400">
                  via {result.provider} · {result.model}
                </span>
              </div>
            )}
          </Card>
        </div>

        <p className="text-xs leading-relaxed text-gray-500">
          Tip: after generating, you can edit the result on the right before copying it or
          replacing your original text. Documents, history and cloud saving arrive in the next phase.
        </p>
      </div>
    </AppShell>
  );
}
