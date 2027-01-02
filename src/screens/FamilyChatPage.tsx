import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Copy,
  Link2,
  Loader2,
  Lock,
  Reply,
  Send,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { Button } from "../components/ui/Button";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import { listChildren } from "../lib/family";
import {
  ensureFamilyRoom,
  markFamilyRoomRead,
  sendFamilyMessage,
  subscribeToFamilyMessages,
  subscribeToFamilyReads,
  subscribeToFamilyRooms,
  type FamilyChatMessage,
  type FamilyRoomSummary,
} from "../lib/familyChat";
import {
  buildSponsorLink,
  createSponsorLink,
  joinRoomWithToken,
  revokeSponsorLink,
} from "../lib/sponsors";
import { cn } from "../lib/utils";
import { isMinorProfile } from "../lib/types";
import { rememberPrivateChatTarget } from "./ChatPage";

function formatDayLabel(timestamp: unknown): string {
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

function formatTime(timestamp: unknown): string {
  const date =
    timestamp && typeof (timestamp as { toDate?: () => Date }).toDate === "function"
      ? (timestamp as { toDate: () => Date }).toDate()
      : null;
  if (!date) return "";
  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Horodatage Firestore → millisecondes (0 si absent). */
function toMillis(timestamp: unknown): number {
  const value = timestamp as { toMillis?: () => number } | null | undefined;
  return typeof value?.toMillis === "function" ? value.toMillis() : 0;
}

/**
 * Chat familial.
 *
 * Sert le propriétaire (qui voit son salon et peut inviter des adultes) comme
 * les membres (enfants et adultes invités). Les conversations privées entre
 * membres arrivent avec la messagerie (phase 4).
 */
export function FamilyChatPage() {
  const { t } = useTranslation();
  const { back, navigate, depth } = useRouter();
  const { uid, profile } = useSession();

  const [rooms, setRooms] = useState<FamilyRoomSummary[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<FamilyChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Message auquel on est en train de répondre (citation). */
  const [replyingTo, setReplyingTo] = useState<FamilyChatMessage | null>(null);

  const [membersOpen, setMembersOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [isCreatingInvite, setIsCreatingInvite] = useState(false);
  const [inviteCopied, setInviteCopied] = useState<"code" | "link" | null>(null);

  const [joinCode, setJoinCode] = useState("");
  const [isJoining, setIsJoining] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeRoom = useMemo(
    () => rooms.find((room) => room.id === activeRoomId) ?? rooms[0] ?? null,
    [rooms, activeRoomId],
  );
  const isOwner = !!activeRoom && activeRoom.ownerUid === uid;
  // Un compte enfant ne peut pas adhérer par code (les règles le refusent) :
  // on ne lui montre pas ce formulaire.
  const isMinor = isMinorProfile(profile);

  // Accusés de lecture du groupe : heure de dernière lecture de chaque membre
  // (miroir de `family_read_marks` dans `presence/{uid}`, lisible par tous).
  // On écoute TOUS les membres, y compris soi : la marque « presence » doit
  // exister même si la marque locale (`users`) est déjà à jour (badge de
  // non-lus initialisé à l'ouverture de l'accueil).
  const [reads, setReads] = useState<Record<string, string>>({});
  const roomMembers = useMemo(
    () => activeRoom?.members ?? [],
    [activeRoom?.members],
  );
  const otherMembers = useMemo(
    () => roomMembers.filter((memberUid) => memberUid !== uid),
    [roomMembers, uid],
  );
  useEffect(() => {
    if (!activeRoom?.id) {
      setReads({});
      return;
    }
    return subscribeToFamilyReads(
      activeRoom.id,
      roomMembers,
      setReads,
      (readsError) => console.warn("Écoute des lectures impossible:", readsError),
    );
  }, [activeRoom?.id, roomMembers]);

  // 1. Préparation du salon, UNIQUEMENT pour un parent qui a inscrit des
  //    enfants. Sans ce test, chaque compte (enfant, adulte invité) créerait un
  //    salon parasite à son propre nom.
  useEffect(() => {
    if (!uid) return;
    (async () => {
      try {
        const children = await listChildren(uid);
        if (children.length === 0) return;
        await ensureFamilyRoom({
          ownerUid: uid,
          ownerName: profile?.user_name || "",
        });
      } catch (roomError) {
        console.warn("Préparation du salon impossible:", roomError);
      }
    })();
  }, [uid, profile?.user_name]);

  // 2. Salons dont je suis membre.
  useEffect(() => {
    if (!uid) return;
    const unsubscribe = subscribeToFamilyRooms(
      uid,
      (nextRooms) => setRooms(nextRooms),
      (roomsError) => {
        console.error("Écoute des salons impossible:", roomsError);
        setError(
          t(
            "familyChat.rulesError",
            "Accès au salon impossible : les règles Firestore doivent être publiées.",
          ),
        );
      },
    );
    return unsubscribe;
  }, [uid, t]);

  // 3. Messages du salon actif.
  useEffect(() => {
    if (!activeRoom?.id) {
      setMessages([]);
      return;
    }
    const unsubscribe = subscribeToFamilyMessages(
      activeRoom.id,
      (nextMessages) => setMessages(nextMessages),
      (messagesError) => console.error("Écoute des messages impossible:", messagesError),
    );
    return unsubscribe;
  }, [activeRoom?.id]);

  // 4. Défilement en bas à chaque nouveau message.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeRoom?.id]);

  // 5. Marque le salon comme lu jusqu'au dernier message : le badge de non-lus
  //    de l'accueil retombe et la marque publique (`presence`) alimente
  //    l'accusé « Lu » / « Lu par … ».
  useEffect(() => {
    if (!uid || !activeRoom?.id || messages.length === 0) return;
    const latestMs = messages.reduce((max, message) => {
      const ms = toMillis(message.createdAt);
      return Math.max(max, ms);
    }, 0);
    if (latestMs <= 0) return;
    const stored = profile?.family_read_marks?.[activeRoom.id];
    const storedMs = stored ? Date.parse(stored) : 0;
    const myPresence = reads[uid];
    const presenceMs = myPresence ? Date.parse(myPresence) : 0;
    if (storedMs >= latestMs && presenceMs >= latestMs) return;
    void markFamilyRoomRead(uid, activeRoom.id, new Date(latestMs).toISOString()).catch(
      () => undefined,
    );
  }, [uid, activeRoom?.id, messages, profile?.family_read_marks, reads]);

  const handleSend = async () => {
    if (!uid || !activeRoom?.id || !input.trim() || isSending) return;
    const text = input;
    const replyPayload = replyingTo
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
      await sendFamilyMessage({
        roomId: activeRoom.id,
        senderId: uid,
        text,
        replyTo: replyPayload,
      });
    } catch (sendError) {
      console.error("Envoi impossible:", sendError);
      setInput(text);
      setError(
        t(
          "familyChat.sendFailed",
          "Message non envoyé. Vérifiez votre connexion puis réessayez.",
        ),
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleCreateInvite = async () => {
    if (!uid || !activeRoom?.id || isCreatingInvite) return;
    setIsCreatingInvite(true);
    setError(null);
    try {
      setInviteToken(
        await createSponsorLink({ ownerUid: uid, roomId: activeRoom.id }),
      );
    } catch (inviteError) {
      console.error("Création de l'invitation impossible:", inviteError);
      setError(
        t(
          "familyChat.inviteFailed",
          "Création de l'invitation impossible. Vérifiez les règles Firestore.",
        ),
      );
    } finally {
      setIsCreatingInvite(false);
    }
  };

  const handleCopy = async (kind: "code" | "link") => {
    if (!inviteToken) return;
    const value =
      kind === "link" ? buildSponsorLink(inviteToken) || inviteToken : inviteToken;
    try {
      await navigator.clipboard.writeText(value);
      setInviteCopied(kind);
      window.setTimeout(() => setInviteCopied(null), 2000);
    } catch {
      setError(t("familyChat.copyFailed", "Copie impossible."));
    }
  };

  const handleRevokeInvite = async () => {
    if (!inviteToken) return;
    try {
      await revokeSponsorLink(inviteToken);
    } catch (revokeError) {
      console.warn("Révocation impossible:", revokeError);
    }
    setInviteToken(null);
  };

  const handleJoinWithCode = async () => {
    if (!uid || !joinCode.trim() || isJoining) return;
    setIsJoining(true);
    setError(null);
    try {
      const { ownerName } = await joinRoomWithToken({
        token: joinCode,
        uid,
      });
      setJoinCode("");
      setNotice(
        t("familyChat.joinSuccess", "Vous avez rejoint la famille de {{name}}.", {
          name: ownerName || t("familyChat.family", "la famille"),
        }),
      );
      setMembersOpen(false);
    } catch (joinError) {
      console.error("Adhésion impossible:", joinError);
      setError(t("familyChat.joinFailed", "Code inconnu ou expiré."));
    } finally {
      setIsJoining(false);
    }
  };

  const nameOf = (memberUid: string) => {
    if (memberUid === uid) return t("chat.you", "Moi");
    return activeRoom?.memberNames?.[memberUid] || t("chat.someone", "Quelqu'un");
  };

  // Regroupe les messages par jour pour les séparateurs de date.
  const grouped = useMemo(() => {
    const groups: { day: string; items: FamilyChatMessage[] }[] = [];
    messages.forEach((message) => {
      const day = formatDayLabel(message.createdAt) || "—";
      const last = groups[groups.length - 1];
      if (last && last.day === day) last.items.push(message);
      else groups.push({ day, items: [message] });
    });
    return groups;
  }, [messages]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 flex flex-col bg-[#0b071e]"
    >
      {/* En-tête */}
      <header className="flex items-center gap-3 border-b border-white/10 px-3 py-2.5">
        <button
          type="button"
          onClick={back}
          disabled={depth <= 1}
          className="rounded-full bg-white/5 p-2 text-slate-300 transition-colors hover:bg-white/10 disabled:opacity-40"
          aria-label={t("common.back", "Retour")}
        >
          <ArrowLeft size={20} />
        </button>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-500 to-cyan-500">
          <Users size={18} className="text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold text-white">
            {activeRoom?.ownerName
              ? t("familyChat.roomOf", "Famille de {{name}}", {
                  name: activeRoom.ownerName,
                })
              : t("familyChat.title", "Chat familial")}
          </h1>
          <button
            type="button"
            onClick={() => setMembersOpen(true)}
            className="text-[11px] font-medium text-cyan-300 hover:text-cyan-200"
          >
            {t("familyChat.memberCount", "{{count}} membres", {
              count: activeRoom?.members?.length ?? 0,
            })}
          </button>
        </div>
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

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-3">
        {!activeRoom ? (
          <div className="mx-auto max-w-sm py-16 text-center text-sm text-slate-400">
            <p className="font-medium text-slate-300">
              {t("familyChat.emptyTitle", "Aucun salon pour l'instant")}
            </p>
            <p className="mt-2">
              {t(
                "familyChat.empty",
                "Le salon est créé par le compte qui inscrit les membres : inscrivez au moins un enfant depuis « Inscrire un enfant ».",
              )}
            </p>
            <button
              type="button"
              onClick={() => setMembersOpen(true)}
              className="mt-4 rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/5"
            >
              {t("familyChat.joinTitle", "J'ai un code d'invitation")}
            </button>
          </div>
        ) : messages.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            {t("familyChat.firstMessage", "Aucun message. Écrivez le premier !")}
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
                        mine
                          ? "bg-emerald-600/90 text-white"
                          : "bg-white/10 text-slate-100",
                        replyingTo?.id === message.id && "ring-2 ring-cyan-400",
                      )}
                    >
                      {!mine && (
                        <p className="mb-0.5 text-[11px] font-bold text-cyan-300">
                          {nameOf(message.senderId)}
                        </p>
                      )}
                      {message.replyTo && (
                        <div className="mb-1 rounded-lg border-l-2 border-white/30 bg-black/20 px-2 py-1">
                          <p className="text-[10px] font-bold text-cyan-200">
                            {message.replyTo.senderId === uid
                              ? t("chat.you", "Moi")
                              : nameOf(message.replyTo.senderId)}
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
                            const sentMs = toMillis(message.createdAt);
                            const readBy = otherMembers.filter((memberUid) => {
                              const iso = reads[memberUid];
                              return !!iso && sentMs > 0 && Date.parse(iso) >= sentMs;
                            });
                            const allRead =
                              otherMembers.length > 0 &&
                              readBy.length === otherMembers.length;
                            const label =
                              readBy.length === 0
                                ? t("chat.sent", "Envoyé")
                                : allRead
                                  ? t("chat.lu", "Lu")
                                  : `${t("chat.luBy", "Lu par")} ${readBy
                                      .map((memberUid) => nameOf(memberUid))
                                      .slice(0, 2)
                                      .join(", ")}${readBy.length > 2 ? "…" : ""}`;
                            return (
                              <span
                                aria-label={label}
                                className={cn(
                                  "flex items-center gap-0.5 text-[10px] font-semibold",
                                  allRead ? "text-sky-300" : "text-emerald-100/60",
                                )}
                              >
                                {readBy.length > 0 ? (
                                  <CheckCheck size={13} />
                                ) : (
                                  <Check size={12} />
                                )}
                                {readBy.length > 0 && (
                                  <span>{label}</span>
                                )}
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

      {/* Saisie */}
      <div className="border-t border-white/10 px-3 py-2.5">
        {replyingTo && (
          <div className="mb-2 flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5">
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
            placeholder={
              activeRoom
                ? t("familyChat.placeholder", "Écrivez à votre famille…")
                : t("familyChat.joinFirst", "Rejoignez un salon pour écrire")
            }
            disabled={!activeRoom || isSending}
            className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none disabled:opacity-50"
          />
          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={!activeRoom || !input.trim() || isSending}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white transition-colors hover:bg-emerald-400 disabled:opacity-40"
            aria-label={t("chat.send", "Envoyer")}
          >
            {isSending ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Send size={18} />
            )}
          </button>
        </div>
      </div>

      {/* Panneau des membres */}
      {membersOpen && (
        <div className="absolute inset-0 z-30 flex items-end justify-center bg-black/60 p-3 sm:items-center">
          <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl bg-[#0f0b24] p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                {t("familyChat.members", "Membres")}
              </h2>
              <button
                type="button"
                onClick={() => setMembersOpen(false)}
                className="text-slate-400 hover:text-white"
                aria-label={t("common.close", "Fermer")}
              >
                ×
              </button>
            </div>

            <p className="mt-1 text-[11px] text-slate-400">
              {t("familyChat.membersHint", "Touchez un membre pour lui écrire en privé.")}
            </p>

            <div className="mt-3 divide-y divide-white/5">
              {(activeRoom?.members ?? []).map((memberUid) => (
                <button
                  key={memberUid}
                  type="button"
                  onClick={() => {
                    if (memberUid === uid) return;
                    // Ouvre la conversation privée : le chat consomme
                    // l'intention au montage (voir ChatPage).
                    rememberPrivateChatTarget({
                      uid: memberUid,
                      name: nameOf(memberUid),
                      photoUrl: null,
                    });
                    setMembersOpen(false);
                    navigate("chatPage");
                  }}
                  className="flex w-full items-center gap-3 py-2.5 text-left"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold uppercase text-white">
                    {nameOf(memberUid).trim().charAt(0) || "?"}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-100">
                    {nameOf(memberUid)}
                  </span>
                  {memberUid === activeRoom?.ownerUid && (
                    <span className="rounded bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      {t("familyChat.roleOwner", "Responsable")}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Invitation (propriétaire) */}
            {isOwner && (
              <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3">
                <p className="text-xs font-semibold text-cyan-300">
                  {t("familyChat.inviteTitle", "Inviter un adulte")}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                  {t(
                    "familyChat.inviteHint",
                    "Partagez le lien : l'invité l'ouvre et entre dans la famille sans rien saisir. Le code sert de secours.",
                  )}
                </p>

                {inviteToken ? (
                  <div className="mt-2 space-y-2">
                    <p className="break-all rounded-lg bg-black/30 p-2 font-mono text-[11px] text-slate-200">
                      {buildSponsorLink(inviteToken) || inviteToken}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {t("familyChat.inviteCode", "Code d'invitation")} :{" "}
                      <span className="font-mono tracking-widest text-slate-200">
                        {inviteToken}
                      </span>
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopy("link")}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-tr from-cyan-500 to-indigo-600 py-2 text-xs font-bold text-white"
                      >
                        <Link2 size={14} />
                        {inviteCopied === "link"
                          ? t("familyChat.copied", "Copié !")
                          : t("familyChat.copyLink", "Copier le lien")}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopy("code")}
                        className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200"
                      >
                        <Copy size={14} />
                        {inviteCopied === "code"
                          ? t("familyChat.copied", "Copié !")
                          : t("familyChat.copyCode", "Code")}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRevokeInvite()}
                        className="rounded-lg border border-rose-400/30 px-3 py-2 text-xs font-semibold text-rose-300"
                      >
                        {t("familyChat.revoke", "Révoquer")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    className="mt-2 w-full"
                    onClick={() => void handleCreateInvite()}
                    disabled={isCreatingInvite}
                  >
                    {isCreatingInvite ? (
                      <>
                        <Loader2 size={14} className="mr-2 animate-spin" />
                        {t("familyChat.creating", "Création…")}
                      </>
                    ) : (
                      t("familyChat.createInvite", "Créer un lien d'invitation")
                    )}
                  </Button>
                )}
              </div>
            )}

            {/* Adhésion par code — masquée pour un compte enfant : les règles
                Firestore l'en empêchent, inutile de lui proposer. */}
            {!isMinor && (
            <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <ShieldCheck size={14} />
                {t("familyChat.joinTitle", "J'ai un code d'invitation")}
              </p>
              <div className="mt-2 flex gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-white/10 bg-black/30 px-2">
                  <Lock size={13} className="shrink-0 text-slate-500" />
                  <input
                    value={joinCode}
                    onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                    placeholder={t("familyChat.joinPlaceholder", "Ex : K7MPQR4T")}
                    autoCapitalize="characters"
                    autoCorrect="off"
                    className="w-full bg-transparent py-2 font-mono text-xs tracking-widest text-slate-100 placeholder:tracking-normal placeholder:text-slate-500 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleJoinWithCode()}
                  disabled={!joinCode.trim() || isJoining}
                  className="shrink-0 rounded-lg bg-emerald-500 px-3 text-xs font-bold text-white disabled:opacity-40"
                >
                  {isJoining ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    t("familyChat.joinAction", "Rejoindre")
                  )}
                </button>
              </div>
              <p className="mt-2 flex items-center gap-1 text-[10px] text-slate-500">
                <Check size={11} />
                {t(
                  "familyChat.validity",
                  "Valable 7 jours. Révoquer invalide immédiatement le code.",
                )}
              </p>
            </div>
            )}

            <button
              type="button"
              onClick={() => setMembersOpen(false)}
              className="mt-4 w-full rounded-xl border border-white/15 py-2.5 text-sm font-semibold text-slate-200"
            >
              {t("common.close", "Fermer")}
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}
