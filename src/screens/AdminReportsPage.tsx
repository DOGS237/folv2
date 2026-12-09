import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Check, Loader2, ShieldAlert, X } from "lucide-react";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import {
  handleReport,
  isCurrentUserAdmin,
  subscribeToReports,
  type ReportEntry,
} from "../lib/reports";
import { cn } from "../lib/utils";

type Filter = "pending" | "handled" | "all";

/**
 * Modération : liste des signalements et traitement.
 *
 * Accès réservé aux administrateurs (`admins/{uid}`, créé depuis la console
 * Firebase) — les règles Firestore refusent la lecture aux autres comptes.
 */
export function AdminReportsPage() {
  const { t } = useTranslation();
  const { back, depth } = useRouter();
  const { uid } = useSession();

  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [reports, setReports] = useState<ReportEntry[]>([]);
  const [filter, setFilter] = useState<Filter>("pending");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    void isCurrentUserAdmin(uid).then((admin) => {
      if (!cancelled) setIsAdmin(admin);
    });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  useEffect(() => {
    if (!isAdmin) return;
    return subscribeToReports(setReports, (reportsError) => {
      console.error("Lecture des signalements impossible:", reportsError);
      setError(
        t(
          "admin.readFailed",
          "Lecture impossible : vérifiez que votre compte est administrateur et que les règles sont publiées.",
        ),
      );
    });
  }, [isAdmin, t]);

  const visible = useMemo(() => {
    if (filter === "all") return reports;
    if (filter === "pending") return reports.filter((report) => report.status === "pending");
    return reports.filter((report) => report.status !== "pending");
  }, [reports, filter]);

  const pendingCount = useMemo(
    () => reports.filter((report) => report.status === "pending").length,
    [reports],
  );

  const act = async (reportId: string, status: "resolved" | "dismissed") => {
    if (!uid || busyId) return;
    setBusyId(reportId);
    setError(null);
    try {
      await handleReport({ reportId, adminUid: uid, status });
    } catch (handlerError) {
      console.error("Traitement impossible:", handlerError);
      setError(t("admin.actionFailed", "Action impossible. Réessayez."));
    } finally {
      setBusyId(null);
    }
  };

  const formatDate = (date: Date | null) =>
    date
      ? date.toLocaleDateString(undefined, {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : t("admin.unknownDate", "date inconnue");

  if (isAdmin === null) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-brand-50">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 overflow-y-auto bg-brand-50"
    >
      <div className="mx-auto w-full max-w-2xl px-5 py-6 sm:px-8 sm:py-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={back}
            disabled={depth <= 1}
            className="rounded-full border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:text-slate-900 disabled:opacity-40"
            aria-label={t("admin.back", "Retour")}
          >
            <ArrowLeft size={20} />
          </button>
          <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
            <ShieldAlert size={14} />
            {t("admin.open", "Modération — Signalements")}
          </span>
          {pendingCount > 0 && (
            <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white">
              {t("admin.pendingCount", "{{count}} en attente", { count: pendingCount })}
            </span>
          )}
        </div>

        <h1 className="mt-5 text-3xl font-display font-medium text-slate-900">
          {t("admin.title", "Modération")}
        </h1>
        <p className="mt-2 text-slate-600">
          {t("admin.subtitle", "Signalements envoyés par les utilisateurs.")}
        </p>

        {!isAdmin ? (
          <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            {t(
              "admin.restricted",
              "Espace réservé aux administrateurs. Votre compte n'a pas accès à la modération.",
            )}
          </div>
        ) : (
          <>
            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-700">
                {error}
              </div>
            )}

            <div className="mt-5 flex gap-2">
              {(["pending", "handled", "all"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilter(value)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    filter === value
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                  )}
                >
                  {t(`admin.filter.${value}`, value)}
                </button>
              ))}
            </div>

            <div className="mt-4 space-y-2">
              {visible.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  {t("admin.noReports", "Aucun signalement dans cette vue.")}
                </p>
              ) : (
                visible.map((report) => (
                  <div
                    key={report.id}
                    className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800">
                          {report.reportedName || report.reportedUid || t("admin.unknownUser", "Utilisateur inconnu")}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] text-slate-400 break-all">
                          {t("admin.reporter", "Par : {uid}").replace("{uid}", report.reporterUid)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                          report.status === "pending"
                            ? "bg-amber-100 text-amber-800"
                            : report.status === "resolved"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-600",
                        )}
                      >
                        {t(`admin.status.${report.status}`, report.status)}
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-slate-600">
                      {report.reason || t("admin.noReason", "Aucun motif précisé.")}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {formatDate(report.createdAt)}
                    </p>

                    {report.status === "pending" && (
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => void act(report.id, "resolved")}
                          disabled={busyId === report.id}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white disabled:opacity-50"
                        >
                          {busyId === report.id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Check size={14} />
                          )}
                          {t("admin.markResolved", "Marquer traité")}
                        </button>
                        <button
                          type="button"
                          onClick={() => void act(report.id, "dismissed")}
                          disabled={busyId === report.id}
                          className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-50"
                        >
                          <X size={14} />
                          {t("admin.dismiss", "Rejeter")}
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}
