import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCheck,
  Flag,
  Loader2,
  MessageSquare,
  Reply,
  Search,
  Send,
  ShieldAlert,
  X,
} from "lucide-react";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import {
  markChatAsRead,
  openChat,
  sendChatMessage,
  subscribeToChats,
  subscribeToMessages,
  type ChatListItem,
  type MessageItem,
} from "../lib/chat";
import {
  reportUser,
  setBlocked,
  subscribeToBlockedUids,
} from "../lib/moderation";
import { subscribeToPresence, type PresenceInfo } from "../lib/presence";
import { isCurrentUserAdmin } from "../lib/reports";
import { searchDirectory, type DirectoryUser } from "../lib/directory";
import { isMinorProfile, type ChatReply } from "../lib/types";
import { cn } from "../lib/utils";

interface ActiveConversation {
  id: string;
  otherUid: string;
  otherName: string;
  otherPhoto: string | null;
}

const PENDING_USER_KEY = "folv2_pending_user";

/** « à l'instant / il y a 5 min / il y a 3 h / il y a 2 j / le 12/10/2026 ». */
function formatLastSeen(value: Date): string {
  const diff = Date.now() - value.getTime();
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return "à l'instant";
  if (diff < hour) return `il y a ${Math.floor(diff / minute)} min`;
  if (diff < day) return `il y a ${Math.floor(diff / hour)} h`;
  if (diff < 30 * day) return `il y a ${Math.floor(diff / day)} j`;
  return `le ${value.toLocaleDateString("fr-FR")}`;
}

/** Mémorise l'intention « ouvrir une conversation avec cette personne ». */
export function rememberPrivateChatTarget(target: {
  uid: string;
  name: string;
  photoUrl?: string | null;
}): void {
  try {
    sessionStorage.setItem(PENDING_USER_KEY, JSON.stringify(target));
  } catch {
    // sans conséquence
  }
}

function formatTime(timestamp: unknown): string {
  const date =
    timestamp && typeof (timestamp as { toDate?: () => Date }).toDate === "function"
      ? (timestamp as { toDate: () => Date }).toDate()
      : null;
  if (!date) return "";
  return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function formatDay(timestamp: unknown): string {
  const date =
    timestamp && typeof (timestamp as { toDate?: () => Date }).toDate === "function"
      ? (timestamp as { toDate: () => Date }).toDate()
      : null;
  if (!date) return "";
  return date.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

/**
 * Messagerie privée.
 *
 * Deux vues dans le même écran : la liste des conversations, puis une
 * conversation. Le retour ferme la conversation avant de quitter l'écran, ce
 * qui évite les sorties incohérentes.
 */
export function ChatPage() {
  const { t } = useTranslation();
  const { back, navigate, depth } = useRouter();
  const { uid, profile } = useSession();
  const minor = isMinorProfile(profile);

  const [chats, setChats] = useState<ChatListItem[]>([]);
  const [blockedUids, setBlockedUids] = useState<string[]>([]);
  const [active, setActive] = useState<ActiveConversation | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [presence, setPresence] = useState<PresenceInfo | null>(null);

  const [input, setInput] = useState("");
  const [replyingTo, setReplyingTo] = useState<MessageItem | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isOpening, setIsOpening] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<DirectoryUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Comptes homonymes : on affiche un suffixe d'UID pour les distinguer.
  const duplicateNames = useMemo(() => {
    const counts = new Map<string, number>();
    searchResults.forEach((person) => {
      const key = person.name.trim().toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return counts;
  }, [searchResults]);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const myName = profile?.user_name || t("home.guest", "Voyageur");
  const myPhoto = profile?.user_photo_url ?? null;

  // Accusé de lecture « Lu » : heure de dernière lecture de l'interlocuteur
  // (`chats/{id}.readAt[otherUid]`), comparée à l'heure de chaque message.
  const activeChat = active
    ? chats.find((item) => item.id === active.id) ?? null
    : null;
  const otherReadMs = useMemo(() => {
    if (!active) return 0;
    const raw = activeChat?.readAt?.[active.otherUid] as
      | { toMillis?: () => number }
      | undefined;
    return typeof raw?.toMillis === "function" ? raw.toMillis() : 0;
  }, [active, activeChat]);

  // Conversations.
  useEffect(() => {
    if (!uid) return;
    return subscribeToChats(
      uid,
      setChats,
      (error) => {
        console.error("Écoute des conversations impossible:", error);
        setError(
          t(
            "chat.rulesError",
            "Accès aux conversations impossible : les règles Firestore doivent être publiées.",
          ),
        );
      },
    );
  }, [uid, t]);

  // Blocages (les miens uniquement : les règles ne montrent que ceux-là).
  useEffect(() => {
    if (!uid) return;
    return subscribeToBlockedUids(uid, setBlockedUids, (error) =>
      console.warn("Écoute des blocages impossible:", error),
    );
  }, [uid]);

  // Rôle administrateur : seule condition d'accès à la modération.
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

  // Messages de la conversation ouverte.
  useEffect(() => {
    if (!active) {
      setMessages([]);
      return;
    }
    return subscribeToMessages(
      active.id,
      setMessages,
      (error) => console.warn("Écoute des messages impossible:", error),
    );
  }, [active]);

  // Présence de l'interlocuteur.
  useEffect(() => {
    if (!active) {
      setPresence(null);
      return;
    }
    return subscribeToPresence(active.otherUid, setPresence, (error) =>
      console.warn("Écoute de la présence impossible:", error),
    );
  }, [active]);

  // Défilement automatique.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, active?.id]);

  // Marque la conversation comme lue (une seule fois par ouverture).
  useEffect(() => {
    if (!active || !uid) return;
    const chat = chats.find((item) => item.id === active.id);
    if (chat && chat.unread > 0) {
      void markChatAsRead(active.id, uid).catch((error) =>
        console.warn("Marquage lu impossible:", error),
      );
    }
  }, [active, chats, uid]);

  // Intention d'ouverture reçue d'un autre écran (liste des membres).
  useEffect(() => {
    if (!uid) return;
    const raw = sessionStorage.getItem(PENDING_USER_KEY);
    if (!raw) return;
    sessionStorage.removeItem(PENDING_USER_KEY);
    try {
      const target = JSON.parse(raw) as {
        uid?: string;
        name?: string;
        photoUrl?: string | null;
      };
      if (!target?.uid) return;
      void openConversation({
        uid: target.uid,
        name: target.name || "Utilisateur",
        photoUrl: target.photoUrl ?? null,
      });
    } catch {
      // sans conséquence
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  // Recherche d'adultes (désactivée pour un compte enfant).
  useEffect(() => {
    const term = searchTerm.trim();
    if (minor || term.length < 2 || !uid) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        setSearchResults(await searchDirectory(term, uid));
      } catch (searchError) {
        console.warn("Recherche impossible:", searchError);
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchTerm, uid, minor]);

  const openConversation = async (target: {
    uid: string;
    name: string;
    photoUrl: string | null;
  }) => {
    if (!uid || isOpening) return;
    setIsOpening(true);
    setError(null);
    try {
      const chatId = await openChat({
        myUid: uid,
        myName,
        myPhoto,
        otherUid: target.uid,
        otherName: target.name,
        otherPhoto: target.photoUrl,
      });
      setActive({
        id: chatId,
        otherUid: target.uid,
        otherName: target.name,
        otherPhoto: target.photoUrl,
      });
      setSearchTerm("");
      setSearchResults([]);
    } catch (openError: any) {
      console.error("Ouverture de la conversation impossible:", openError);
      setError(
        openError?.code === "permission-denied"
          ? t(
              "chat.openDenied",
              "Conversation refusée : soit cette personne vous a bloqué, soit un des comptes est un compte enfant hors famille.",
            )
          : t("chat.openFailed", "Ouverture impossible. Réessayez."),
      );
    } finally {
      setIsOpening(false);
    }
  };

  const handleSend = async () => {
    if (!uid || !active || !input.trim() || isSending) return;
    if (blockedUids.includes(active.otherUid)) {
      setError(
        t("chat.blockedCantSend", "Vous avez bloqué cette personne : débloquez-la pour lui écrire."),
      );
      return;
    }

    const text = input;
    const replyPayload: ChatReply | null = replyingTo
      ? {
          messageId: replyingTo.id,
          senderId: replyingTo.senderId,
          text: replyingTo.text.slice(0, 240),
        }
      : null;

    setInput("");
    setReplyingTo(null);
    setIsSending(true);
    try {
      await sendChatMessage({
        chatId: active.id,
        senderId: uid,
        otherUid: active.otherUid,
        text,
        replyTo: replyPayload,
      });
    } catch (sendError: any) {
      console.error("Envoi impossible:", sendError);
      setInput(text);
      setError(
        sendError?.code === "permission-denied"
          ? t(
              "chat.sendDenied",
              "Message refusé : conversation restreinte (blocage, ou compte enfant hors de sa famille).",
            )
          : t("chat.sendFailed", "Envoi impossible. Réessayez."),
      );
    } finally {
      setIsSending(false);
    }
  };

  const toggleBlock = async () => {
    if (!uid || !active) return;
    const isBlocked = blockedUids.includes(active.otherUid);
    try {
      await setBlocked({ myUid: uid, otherUid: active.otherUid, blocked: !isBlocked });
      setNotice(
        isBlocked
          ? t("chat.unblocked", "Utilisateur débloqué.")
          : t("chat.blocked", "Utilisateur bloqué."),
      );
    } catch (blockError) {
      console.error("Blocage impossible:", blockError);
      setError(t("chat.blockFailed", "Action impossible. Réessayez."));
    }
  };

  const handleReport = async () => {
    if (!uid || !active) return;
    try {
      await reportUser({
        reporterUid: uid,
        targetUid: active.otherUid,
        reason: "signalement depuis la conversation",
      });
      setNotice(t("chat.reported", "Signalement transmis à la modération."));
    } catch (reportError) {
      console.error("Signalement impossible:", reportError);
      setError(t("chat.reportFailed", "Signalement impossible. Réessayez."));
    }
  };

  const grouped = useMemo(() => {
    const groups: { day: string; items: MessageItem[] }[] = [];
    messages.forEach((message) => {
      const day = formatDay(message.createdAt) || "—";
      const last = groups[groups.length - 1];
      if (last && last.day === day) last.items.push(message);
      else groups.push({ day, items: [message] });
    });
    return groups;
  }, [messages]);

  const closeTo = () => {
    if (active) {
      setActive(null);
      setMessages([]);
      setReplyingTo(null);
      setError(null);
      return;
    }
    back();
  };

  /* ─────────────────────────── Vue conversation ─────────────────────────── */
  if (active) {
    const isBlocked = blockedUids.includes(active.otherUid);
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="absolute inset-0 flex flex-col bg-[#0b071e]"
      >
        <header className="flex items-center gap-3 border-b border-white/10 px-3 py-2.5">
          <button
            type="button"
            onClick={closeTo}
            className="rounded-full bg-white/5 p-2 text-slate-300 hover:bg-white/10"
            aria-label={t("common.back", "Retour")}
          >
            <ArrowLeft size={20} />
          </button>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/10 text-xs font-bold uppercase text-white">
            {active.otherPhoto ? (
              <img src={active.otherPhoto} alt="" className="h-full w-full object-cover" />
            ) : (
              active.otherName.trim().charAt(0) || "?"
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-semibold text-white">
              {active.otherName}
            </h1>
            <p className="text-[11px] text-slate-400">
              {presence?.online
                ? t("chat.online", "en ligne")
                : presence?.lastSeen
                  ? t("chat.lastSeen", "vu récemment")
                  : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void toggleBlock()}
            className={cn(
              "rounded-full p-2",
              isBlocked
                ? "bg-rose-500/20 text-rose-300"
                : "bg-white/5 text-slate-300 hover:bg-white/10",
            )}
            aria-label={t("chat.block", "Bloquer")}
          >
            <Ban size={18} />
          </button>
          <button
            type="button"
            onClick={() => void handleReport()}
            className="rounded-full bg-white/5 p-2 text-slate-300 hover:bg-white/10"
            aria-label={t("chat.report", "Signaler")}
          >
            <Flag size={18} />
          </button>
        </header>

        {(error || notice) && (
          <div className="px-3 pt-2">
            <div
              className={cn(
                "rounded-xl border px-3 py-2 text-xs font-medium",
                error
                  ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                  : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span>{error ?? notice}</span>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setNotice(null);
                  }}
                  className="shrink-0 opacity-70 hover:opacity-100"
                  aria-label={t("common.close", "Fermer")}
                >
                  ×
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-3 py-3">
          {messages.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              {t("chat.firstMessage", "Aucun message. Écrivez le premier !")}
            </p>
          ) : (
            grouped.map((group) => (
              <div key={group.day} className="space-y-1.5">
                {group.day !== "—" && (
                  <div className="flex justify-center py-2">
                    <span className="rounded-full bg-white/5 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {group.day}
                    </span>
                  </div>
                )}
                {group.items.map((message) => {
                  const mine = message.senderId === uid;
                  return (
                    <div
                      key={message.id}
                      className={cn("flex", mine ? "justify-end" : "justify-start")}
                    >
                      <div
                        onClick={() => setReplyingTo(message)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setReplyingTo(message);
                          }
                        }}
                        className={cn(
                          "max-w-[80%] cursor-pointer rounded-2xl px-3 py-2 text-sm shadow transition-shadow",
                          mine ? "bg-emerald-600/90 text-white" : "bg-white/10 text-slate-100",
                          replyingTo?.id === message.id && "ring-2 ring-cyan-400",
                        )}
                      >
                        {message.replyTo && (
                          <div className="mb-1 rounded-lg border-l-2 border-white/30 bg-black/20 px-2 py-1">
                            <p className="text-[10px] font-bold text-cyan-200">
                              {message.replyTo.senderId === uid
                                ? t("chat.you", "Moi")
                                : active.otherName}
                            </p>
                            <p className="truncate text-[11px] text-slate-300">
                              {message.replyTo.text}
                            </p>
                          </div>
                        )}
                        <p className="whitespace-pre-wrap break-words">{message.text}</p>
                        <div className="mt-1 flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setReplyingTo(message)}
                            className="text-[10px] text-white/50 hover:text-white/90"
                            aria-label={t("chat.reply", "Répondre")}
                          >
                            <Reply size={12} />
                          </button>
                          <span
                            className={cn(
                              "text-[10px]",
                              mine ? "text-emerald-100/70" : "text-slate-400",
                            )}
                          >
                            {formatTime(message.createdAt)}
                          </span>
                          {mine &&
                            (() => {
                              const sentMs =
                                (
                                  message.createdAt as
                                    | { toMillis?: () => number }
                                    | null
                                )?.toMillis?.() ?? 0;
                              const read =
                                otherReadMs > 0 && sentMs > 0 && sentMs <= otherReadMs;
                              return (
                                <span
                                  aria-label={
                                    read
                                      ? t("chat.lu", "Lu")
                                      : t("chat.sent", "Envoyé")
                                  }
                                  className={cn(
                                    "flex items-center gap-0.5 text-[10px] font-semibold",
                                    read ? "text-sky-300" : "text-emerald-100/60",
                                  )}
                                >
                                  {read ? <CheckCheck size={13} /> : <Check size={12} />}
                                  {read && <span>{t("chat.lu", "Lu")}</span>}
                                </span>
                              );
                            })()}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {isBlocked && (
          <p className="border-t border-rose-500/20 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
            {t(
              "chat.blockedBanner",
              "Vous avez bloqué cette personne. Débloquez-la pour reprendre la conversation.",
            )}
          </p>
        )}

        {replyingTo && (
          <div className="flex items-center gap-2 border-t border-white/10 px-3 py-1.5">
            <Reply size={14} className="shrink-0 text-cyan-300" />
            <p className="min-w-0 flex-1 truncate text-[11px] text-slate-400">
              {replyingTo.text}
            </p>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              className="text-slate-400 hover:text-white"
              aria-label={t("common.cancel", "Annuler")}
            >
              <X size={14} />
            </button>
          </div>
        )}

        <div className="border-t border-white/10 px-3 py-2.5">
          <div className="flex items-end gap-2">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void handleSend();
                }
              }}
              placeholder={t("chat.placeholder", "Écrivez un message…")}
              disabled={isSending || isBlocked}
              className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={!input.trim() || isSending || isBlocked}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white hover:bg-emerald-400 disabled:opacity-40"
              aria-label={t("chat.send", "Envoyer")}
            >
              {isSending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  /* ───────────────────────────── Vue liste ──────────────────────────────── */
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 flex flex-col bg-[#0b071e]"
    >
      <header className="flex items-center gap-3 border-b border-white/10 px-3 py-2.5">
        <button
          type="button"
          onClick={() => back()}
          disabled={depth <= 1}
          className="rounded-full bg-white/5 p-2 text-slate-300 hover:bg-white/10 disabled:opacity-40"
          aria-label={t("common.back", "Retour")}
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="flex-1 text-sm font-semibold text-white">
          {t("chat.title", "Messagerie")}
        </h1>
        {isAdmin && (
          <button
            type="button"
            onClick={() => navigate("adminReports")}
            className="rounded-full bg-white/5 p-2 text-slate-300 hover:bg-white/10"
            aria-label={t("admin.open", "Modération — Signalements")}
          >
            <ShieldAlert size={18} />
          </button>
        )}
      </header>

      {(error || notice) && (
        <div className="px-3 pt-2">
          <div
            className={cn(
              "rounded-xl border px-3 py-2 text-xs font-medium",
              error
                ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <span>{error ?? notice}</span>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setNotice(null);
                }}
                className="shrink-0 opacity-70 hover:opacity-100"
                aria-label={t("common.close", "Fermer")}
              >
                ×
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recherche : réservée aux adultes (un enfant discute via sa famille). */}
      <div className="px-3 pt-3">
        {minor ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5">
            <p className="flex items-start gap-2 text-[11px] leading-relaxed text-emerald-200">
              <ShieldAlert size={14} className="mt-0.5 shrink-0" />
              {t(
                "chat.minorNotice",
                "Pour ta sécurité, tu peux discuter avec les membres de ta famille (le groupe familial) — et leur écrire en privé depuis le chat familial.",
              )}
            </p>
            <button
              type="button"
              onClick={() => navigate("familyChat")}
              className="mt-2 w-full rounded-lg bg-emerald-500 py-2 text-xs font-bold text-white hover:bg-emerald-400"
            >
              {t("chat.openFamilyChat", "Ouvrir le chat familial")}
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3">
              <Search size={16} className="shrink-0 text-slate-400" />
              <input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder={t("chat.searchPlaceholder", "Rechercher une personne…")}
                className="w-full bg-transparent py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              {isSearching && <Loader2 size={14} className="shrink-0 animate-spin text-slate-400" />}
            </div>

            {searchResults.length > 0 && (
              <div className="mt-2 divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10">
                {searchResults.map((person) => {
                  const duplicate =
                    (duplicateNames.get(person.name.trim().toLowerCase()) ?? 0) >
                    1;
                  // Compte réellement utilisé = dernière activité la plus
                  // récente. Les homonymes portent en plus un suffixe d'UID.
                  const subtitle = [
                    person.mode === "zoe"
                      ? "Zoé"
                      : person.mode === "bio"
                        ? "Bio"
                        : "",
                    person.lastSeen
                      ? `vu ${formatLastSeen(person.lastSeen)}`
                      : "jamais vu",
                    duplicate ? `#${person.uid.slice(0, 6)}` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <button
                      key={person.uid}
                      type="button"
                      onClick={() =>
                        void openConversation({
                          uid: person.uid,
                          name: person.name,
                          photoUrl: person.photoUrl,
                        })
                      }
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-white/5"
                    >
                      {person.photoUrl ? (
                        <img
                          src={person.photoUrl}
                          alt=""
                          className="h-8 w-8 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold uppercase text-white">
                          {person.name.trim().charAt(0) || "?"}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-slate-100">
                          {person.name}
                        </span>
                        <span className="block truncate text-[10px] text-slate-400">
                          {subtitle}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3">
        {chats.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">
            <MessageSquare size={28} className="mx-auto mb-3 text-slate-600" />
            <p>{t("chat.empty", "Aucune conversation pour l'instant.")}</p>
            {minor && (
              <p className="mx-auto mt-2 max-w-xs text-xs">
                {t(
                  "chat.emptyMinor",
                  "Ouvre le chat familial pour écrire à ta famille.",
                )}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-1">
            {chats.map((chat) => (
              <button
                key={chat.id}
                type="button"
                onClick={() =>
                  void openConversation({
                    uid: chat.otherUid,
                    name: chat.otherName,
                    photoUrl: chat.otherPhoto,
                  })
                }
                className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left hover:bg-white/5"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/10 text-sm font-bold uppercase text-white">
                  {chat.otherPhoto ? (
                    <img src={chat.otherPhoto} alt="" className="h-full w-full object-cover" />
                  ) : (
                    chat.otherName.trim().charAt(0) || "?"
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-white">
                      {chat.otherName}
                    </span>
                    <span className="shrink-0 text-[10px] text-slate-500">
                      {formatTime(chat.lastMessage?.at)}
                    </span>
                  </span>
                  <span className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="truncate text-xs text-slate-400">
                      {chat.lastMessage?.text || ""}
                    </span>
                    {chat.unread > 0 && (
                      <span className="shrink-0 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {chat.unread}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
