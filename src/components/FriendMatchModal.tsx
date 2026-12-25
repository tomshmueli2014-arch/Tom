import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  Loader2,
  MessageCircle,
  MessageSquare,
  Play,
  Share2,
  Shield,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { calculateSquadOvr } from '../game/clubStore';
import { PLAYERS } from '../game/legends';
import { MultiplayerClient } from '../game/MultiplayerClient';
import type {
  FriendRoomSnapshot,
  FriendSide,
  FriendSquadSetup,
} from '../game/multiplayerTypes';
import type { ClubState, SquadSource, StadiumAtmosphere } from '../game/types';

interface FriendMatchModalProps {
  club: ClubState;
  atmosphere: StadiumAtmosphere;
  initialInviteCode?: string | null;
  mpClient: MultiplayerClient;
  existingRoom: FriendRoomSnapshot | null;
  existingSide: FriendSide | null;
  onAtmosphereChange: (atmo: StadiumAtmosphere) => void;
  onClose: () => void;
}

const NAME_STORAGE_KEY = 'fc_legends_27_nickname';

function loadSavedName(): string {
  try {
    const saved = window.localStorage.getItem(NAME_STORAGE_KEY);
    if (saved && saved.trim()) return saved.trim().slice(0, 18);
  } catch {
    // ignore
  }
  return 'Captain';
}

function isAppleDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPhone|iPad|iPod|Macintosh/i.test(navigator.userAgent);
}

export const FriendMatchModal: React.FC<FriendMatchModalProps> = ({
  club,
  atmosphere,
  initialInviteCode,
  mpClient,
  existingRoom,
  existingSide,
  onAtmosphereChange,
  onClose,
}) => {
  const [tab, setTab] = useState<'host' | 'join'>(
    existingRoom
      ? existingSide === 'away'
        ? 'join'
        : 'host'
      : initialInviteCode
      ? 'join'
      : 'host',
  );
  const [playerName, setPlayerName] = useState<string>(() => loadSavedName());
  const [squadSource, setSquadSource] = useState<SquadSource>('legends');
  const [durationSec, setDurationSec] = useState<number>(180);
  const [joinCode, setJoinCode] = useState<string>(
    (initialInviteCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8),
  );

  const [room, setRoom] = useState<FriendRoomSnapshot | null>(existingRoom);
  const [side, setSide] = useState<FriendSide | null>(existingSide);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedKind, setCopiedKind] = useState<'code' | 'link' | null>(null);

  const clubOvr = useMemo(() => calculateSquadOvr(club), [club]);

  const mySquad: FriendSquadSetup = useMemo(() => {
    const safeName = playerName.trim().slice(0, 18) || 'Captain';
    if (squadSource === 'club') {
      return {
        playerName: safeName,
        squadSource: 'club',
        outfieldIds: [
          club.activeLineup.forward,
          club.activeLineup.winger,
          club.activeLineup.midfielder,
        ],
        gkId: club.activeLineup.goalkeeper,
        ovr: clubOvr,
      };
    }
    return {
      playerName: safeName,
      squadSource: 'legends',
      outfieldIds: ['messi', 'ronaldo', 'pele'],
      gkId: 'gk_home',
      ovr: 122,
    };
  }, [playerName, squadSource, club, clubOvr]);

  // Attach UI listeners while modal is open
  useEffect(() => {
    mpClient.setUIListeners({
      onRoomJoined: (joinedSide, nextRoom) => {
        setBusy(false);
        setErrorMsg(null);
        setSide(joinedSide);
        setRoom(nextRoom);
      },
      onRoomUpdate: (nextRoom) => {
        setRoom(nextRoom);
      },
      onPeerLeft: (message) => {
        setStatusMsg(message);
        if (mpClient.mySide === null) {
          setSide(null);
          setRoom(null);
        }
      },
      onError: (message) => {
        setBusy(false);
        setErrorMsg(message);
      },
    });
  }, [mpClient]);

  // Sync name & squad updates while waiting in room
  useEffect(() => {
    try {
      window.localStorage.setItem(NAME_STORAGE_KEY, playerName.trim().slice(0, 18) || 'Captain');
    } catch {
      // ignore
    }
    if (room && room.status !== 'playing') {
      mpClient.updateSquad(mySquad);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mySquad]);

  // Auto-create room if user lands on Host tab with no active room yet
  const handleCreateRoom = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await mpClient.createRoom(mySquad, durationSec, atmosphere, 'pro');
    } catch (err) {
      setBusy(false);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to connect to server.');
    }
  };

  useEffect(() => {
    if (tab === 'host' && !room && !busy) {
      void handleCreateRoom();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  // Auto-join if launched from an ?invite=CODE link
  useEffect(() => {
    if (initialInviteCode && !room && !busy) {
      const clean = initialInviteCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      if (clean.length >= 4) {
        setJoinCode(clean);
        setBusy(true);
        mpClient.joinRoom(clean, mySquad).catch((err) => {
          setBusy(false);
          setErrorMsg(err instanceof Error ? err.message : 'Unable to join room.');
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialInviteCode]);

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (clean.length < 4) {
      setErrorMsg('Enter the 6-character invitation code from your friend.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await mpClient.joinRoom(clean, mySquad);
    } catch (err) {
      setBusy(false);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to connect to server.');
    }
  };

  const inviteUrl = useMemo(() => {
    if (!room) return '';
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}?invite=${encodeURIComponent(room.code)}`;
  }, [room]);

  const shareText = useMemo(() => {
    if (!room) return '';
    return `⚽ Challenge me in SL 27 — Soccer Legends 27 (3v3)! Use invitation code ${room.code} to join my match:\n${inviteUrl}`;
  }, [room, inviteUrl]);

  const whatsappHref = useMemo(() => {
    if (!shareText) return '#';
    return `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  }, [shareText]);

  const imessageHref = useMemo(() => {
    if (!shareText) return '#';
    // Apple Messages accepts sms:&body=... on iOS & macOS; Android uses sms:?body=...
    const prefix = isAppleDevice() ? 'sms:&body=' : 'sms:?body=';
    return `${prefix}${encodeURIComponent(shareText)}`;
  }, [shareText]);

  const handleCopy = async (kind: 'code' | 'link') => {
    if (!room) return;
    const text = kind === 'code' ? room.code : inviteUrl;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKind(kind);
      window.setTimeout(() => setCopiedKind(null), 2000);
    } catch {
      setStatusMsg(`Share code: ${room.code}`);
    }
  };

  const handleNativeShare = async () => {
    if (!room || !('share' in navigator)) return;
    try {
      await navigator.share({
        title: 'SL 27 — Play vs Friend (Soccer Legends 27)',
        text: `Challenge me in SL 27 (Soccer Legends 27)! Invite code: ${room.code}`,
        url: inviteUrl,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleLeaveOrClose = () => {
    mpClient.leaveRoom();
    setRoom(null);
    setSide(null);
    onClose();
  };

  const renderSquadAvatars = (ids: string[]) => (
    <div className="flex items-center -space-x-2">
      {ids.map((id, i) => {
        const p = PLAYERS[id] || PLAYERS.messi;
        return (
          <img
            key={`${id}-${i}`}
            src={p.photoUrl}
            alt={p.shirtName}
            title={`${p.name} (${p.ovr})`}
            className="w-8 h-8 rounded-full object-cover object-top border-2 border-[#0F1624] bg-slate-800"
          />
        );
      })}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-[#050B10]/90 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-2xl bg-[#071119] fc-diagonal-slash border border-[#1DF59C]/45 shadow-[0_24px_70px_rgba(0,0,0,0.82)] p-5 sm:p-6 max-h-[92vh] overflow-y-auto text-white">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/12 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-8 fc-crest-clip bg-gradient-to-br from-[#1DF59C] to-[#C8FF29] flex items-center justify-center text-[#03120B] shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-black italic uppercase tracking-wide leading-none">
                PLAY VS <span className="text-[#1DF59C]">FRIENDS</span>
              </h3>
              <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-300/85 mt-1">
                Live 3v3 Online · Invite via iMessage or WhatsApp
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLeaveOrClose}
            aria-label="Close Friend Match"
            className="w-9 h-9 bg-[#0C1923] border border-white/12 hover:border-[#1DF59C]/55 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch Tabs */}
        <div className="grid grid-cols-2 gap-1.5 mt-4 p-1 bg-[#050B10] border border-white/12">
          <button
            type="button"
            onClick={() => {
              if (side === 'away') mpClient.leaveRoom();
              setRoom(null);
              setSide(null);
              setErrorMsg(null);
              setTab('host');
            }}
            className={`min-h-[42px] font-display text-sm sm:text-base font-black italic uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
              tab === 'host'
                ? 'bg-[#1DF59C] text-[#03120B]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            Create Invite Code
          </button>
          <button
            type="button"
            onClick={() => {
              if (side === 'home') mpClient.leaveRoom();
              setRoom(null);
              setSide(null);
              setErrorMsg(null);
              setTab('join');
            }}
            className={`min-h-[42px] rounded-lg font-display text-sm sm:text-base font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              tab === 'join'
                ? 'bg-[#38BDF8] text-[#04121D]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            Join with Code
          </button>
        </div>

        {/* Your Name + Active Squad Selector */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-mono-tabular uppercase tracking-wider text-slate-400 mb-1">
              Your Display Name
            </label>
            <input
              type="text"
              maxLength={18}
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Enter nickname"
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A0F1A] border border-white/14 text-sm font-semibold text-white focus:outline-none focus:border-[#00E072]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono-tabular uppercase tracking-wider text-slate-400 mb-1">
              Your 3v3 Squad
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setSquadSource('legends')}
                className={`min-h-[40px] px-2.5 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer border ${
                  squadSource === 'legends'
                    ? 'bg-[#00E072]/18 border-[#00E072] text-[#00E072]'
                    : 'bg-[#0A0F1A] border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                Legends (122)
              </button>
              <button
                type="button"
                onClick={() => setSquadSource('club')}
                className={`min-h-[40px] px-2.5 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer border ${
                  squadSource === 'club'
                    ? 'bg-[#38BDF8]/18 border-[#38BDF8] text-[#38BDF8]'
                    : 'bg-[#0A0F1A] border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                My Club ({clubOvr})
              </button>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-3 px-3.5 py-2.5 rounded-lg bg-red-500/15 border border-red-400/40 text-xs font-semibold text-red-200">
            {errorMsg}
          </div>
        )}

        {statusMsg && (
          <div className="mt-3 px-3.5 py-2.5 rounded-lg bg-amber-500/15 border border-amber-400/40 text-xs font-semibold text-amber-200">
            {statusMsg}
          </div>
        )}

        {/* TAB 1: HOST MATCH + IMESSAGE / WHATSAPP SHARE */}
        {tab === 'host' && (
          <div className="mt-4 flex flex-col gap-4">
            {!room ? (
              <div className="rounded-xl bg-[#0A0F1A] border border-white/10 p-6 flex items-center justify-center gap-3 text-slate-300 text-sm">
                {busy ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin text-[#00E072]" />
                    <span>Generating live match invitation code...</span>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleCreateRoom}
                    className="px-5 py-2.5 rounded-lg bg-[#00E072] text-[#04140B] font-display text-lg font-extrabold uppercase cursor-pointer"
                  >
                    Create Room
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Big Invitation Code + Copy & Share Buttons */}
                <div className="rounded-xl bg-gradient-to-br from-[#0F1B2E] via-[#102033] to-[#0B1726] border border-[#00E072]/35 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-mono-tabular uppercase tracking-widest text-[#00E072]">
                        Invitation Code
                      </div>
                      <div className="font-mono-tabular text-3xl sm:text-4xl font-black tracking-[0.22em] text-white mt-0.5 select-all">
                        {room.code}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopy('code')}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/16 border border-white/15 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedKind === 'code' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#00E072]" />
                            <span className="text-[#00E072]">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Code</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopy('link')}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/16 border border-white/15 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedKind === 'link' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#00E072]" />
                            <span className="text-[#00E072]">Link Copied</span>
                          </>
                        ) : (
                          <>
                            <Link2 className="w-3.5 h-3.5" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Direct Share via iMessage or WhatsApp */}
                  <div className="mt-3.5 pt-3 border-t border-white/10">
                    <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-slate-300 mb-2">
                      Send Invitation Directly
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <a
                        href={imessageHref}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#0A84FF] to-[#00C853] hover:brightness-110 text-white font-display text-base font-extrabold uppercase tracking-wide flex items-center justify-center gap-2 shadow-lg"
                      >
                        <MessageSquare className="w-4 h-4 fill-current" />
                        <span>Share on iMessage</span>
                      </a>

                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#1EBE5D] to-[#25D366] hover:brightness-110 text-[#031B0B] font-display text-base font-extrabold uppercase tracking-wide flex items-center justify-center gap-2 shadow-lg"
                      >
                        <MessageCircle className="w-4 h-4 fill-current" />
                        <span>Share on WhatsApp</span>
                      </a>
                    </div>

                    {typeof navigator !== 'undefined' && 'share' in navigator && (
                      <button
                        type="button"
                        onClick={handleNativeShare}
                        className="mt-2 w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>More Share Options</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Host Match Settings */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-slate-400 mb-1.5">
                      Match Length
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {[120, 180, 300].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            setDurationSec(sec);
                            mpClient.updateSettings({ matchDurationSec: sec });
                          }}
                          className={`min-h-[36px] rounded-lg text-xs font-bold font-mono-tabular cursor-pointer ${
                            room.matchDurationSec === sec
                              ? 'bg-[#00E072] text-[#05120B]'
                              : 'bg-[#0A0F1A] text-slate-300 border border-white/10'
                          }`}
                        >
                          {sec / 60}M
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-slate-400 mb-1.5">
                      Stadium Sky
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          ['midday', 'Day'],
                          ['sunset', 'Dusk'],
                          ['night', 'Night'],
                        ] as [StadiumAtmosphere, string][]
                      ).map(([val, lbl]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => {
                            onAtmosphereChange(val);
                            mpClient.updateSettings({ atmosphere: val });
                          }}
                          className={`min-h-[36px] rounded-lg text-xs font-bold cursor-pointer ${
                            room.atmosphere === val
                              ? 'bg-[#F5D27A] text-[#090B10]'
                              : 'bg-[#0A0F1A] text-slate-300 border border-white/10'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 2: JOIN WITH CODE */}
        {tab === 'join' && !room && (
          <form onSubmit={handleJoinRoom} className="mt-4 rounded-xl bg-[#0A0F1A] border border-white/12 p-4 flex flex-col gap-3">
            <label className="text-[11px] font-mono-tabular uppercase tracking-wider text-slate-300">
              Enter 6-Character Invitation Code
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                maxLength={8}
                value={joinCode}
                onChange={(e) =>
                  setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                }
                placeholder="e.g. K7M9P2"
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#121A2B] border border-white/18 font-mono-tabular text-2xl font-black tracking-[0.22em] text-center uppercase text-white focus:outline-none focus:border-[#38BDF8]"
              />
              <button
                type="submit"
                disabled={busy}
                className="min-h-[48px] px-6 rounded-xl bg-[#38BDF8] hover:brightness-110 disabled:opacity-60 text-[#04121D] font-display text-lg font-extrabold uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                <span>Join Match</span>
              </button>
            </div>
          </form>
        )}

        {/* LIVE VS FACEOFF PANEL (Once Room Exists) */}
        {room && (
          <div className="mt-4 rounded-xl bg-[#0A0F1A] border border-white/12 p-4">
            <div className="grid grid-cols-1 sm:grid-cols-11 gap-3 items-center">
              {/* HOME (HOST) */}
              <div className="sm:col-span-5 rounded-xl bg-[#122036]/80 border border-[#5EB5F7]/40 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#5EB5F7]">
                    HOME · HOST {side === 'home' ? '(YOU)' : ''}
                  </div>
                  <div className="font-display text-lg font-extrabold uppercase text-white truncate">
                    {room.home.name}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-slate-300">
                    OVR {room.home.squad.ovr}
                  </div>
                </div>
                {renderSquadAvatars(room.home.squad.outfieldIds)}
              </div>

              <div className="sm:col-span-1 flex items-center justify-center">
                <span className="font-display text-xl font-black italic text-[#F5D27A]">VS</span>
              </div>

              {/* AWAY (FRIEND) */}
              <div
                className={`sm:col-span-5 rounded-xl p-3 flex items-center justify-between gap-2 border ${
                  room.away
                    ? 'bg-[#2B131B]/80 border-[#EF4444]/45'
                    : 'bg-[#111622] border-dashed border-white/15'
                }`}
              >
                {room.away ? (
                  <>
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#FCA5A5]">
                        AWAY · FRIEND {side === 'away' ? '(YOU)' : ''}
                      </div>
                      <div className="font-display text-lg font-extrabold uppercase text-white truncate">
                        {room.away.name}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-300">
                        OVR {room.away.squad.ovr}
                      </div>
                    </div>
                    {renderSquadAvatars(room.away.squad.outfieldIds)}
                  </>
                ) : (
                  <div className="w-full py-1.5 flex items-center justify-center gap-2 text-xs font-mono-tabular uppercase tracking-wider text-slate-400">
                    <span className="w-2 h-2 rounded-full bg-[#00E072] animate-ping" />
                    <span>Waiting for friend...</span>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Kick Off / Waiting Action */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Shield className="w-4 h-4 text-[#00E072]" />
                <span>
                  {room.matchDurationSec / 60} min · Real-time 3v3 · Room {room.code}
                </span>
              </div>

              {side === 'home' ? (
                <button
                  type="button"
                  disabled={!room.away}
                  onClick={() => mpClient.startMatch()}
                  className="min-h-[44px] px-6 py-2 rounded-xl bg-gradient-to-r from-[#00E072] to-[#C8FF29] disabled:opacity-40 disabled:cursor-not-allowed text-[#05120B] font-display text-lg font-extrabold uppercase tracking-wide flex items-center gap-2 cursor-pointer shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{room.away ? 'Kick Off Match' : 'Waiting for Friend'}</span>
                </button>
              ) : (
                <div className="px-4 py-2 rounded-xl bg-[#132238] border border-[#38BDF8]/40 font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#38BDF8] flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Connected! Waiting for {room.home.name} to kick off...</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
