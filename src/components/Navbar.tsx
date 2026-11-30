import React, { useState, useEffect } from 'react';
import {
  Store,
  Wifi,
  WifiOff,
  RefreshCw,
  Users,
  Shield,
  Smartphone,
  Keyboard,
  Printer,
  Volume2,
  VolumeX,
  Clock,
  RotateCcw,
  CheckCircle2,
  ChevronDown,
} from 'lucide-react';
import { User, UserRole } from '../types/index.ts';
import { db } from '../db/offlineStorage.ts';
import { getAudioMuted, setAudioMuted, playSuccessChime } from '../utils/audioBeep.ts';

interface Props {
  activeUser: User;
  onSelectUser: (user: User) => void;
  onOpenShortcuts: () => void;
  onOpenPrinter: () => void;
  onToggleMemberApp: () => void;
}

export const Navbar: React.FC<Props> = ({
  activeUser,
  onSelectUser,
  onOpenShortcuts,
  onOpenPrinter,
  onToggleMemberApp,
}) => {
  const [users, setUsers] = useState<User[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isMuted, setIsMutedState] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<string>('');
  const [showRoleDropdown, setShowRoleDropdown] = useState<boolean>(false);

  useEffect(() => {
    setUsers(db.getUsers());
    setIsOnline(db.isOnline());
    setPendingCount(db.getPendingSyncCount());
    setIsMutedState(getAudioMuted());

    const updateTimer = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          timeZoneName: 'short',
        })
      );
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);

    const unsub = db.subscribe(() => {
      setIsOnline(db.isOnline());
      setPendingCount(db.getPendingSyncCount());
    });

    return () => {
      clearInterval(timer);
      unsub();
    };
  }, []);

  const handleToggleOnline = () => {
    const nextState = !isOnline;
    if (nextState) {
      setIsSyncing(true);
      setTimeout(() => {
        db.setOnline(true);
        setIsSyncing(false);
        playSuccessChime();
      }, 700);
    } else {
      db.setOnline(false);
    }
  };

  const handleManualSync = () => {
    setIsSyncing(true);
    setTimeout(() => {
      db.syncPendingTransactions();
      setIsSyncing(false);
      playSuccessChime();
    }, 800);
  };

  const handleToggleAudio = () => {
    const next = !isMuted;
    setAudioMuted(next);
    setIsMutedState(next);
  };

  const getRoleBadgeStyle = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
      case 'kasir':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      case 'gudang':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      case 'manajer':
        return 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40';
    }
  };

  return (
    <header className="h-16 bg-slate-900/95 border-b border-slate-800 px-4 flex items-center justify-between gap-3 sticky top-0 z-40 backdrop-blur-md select-none">
      {/* Brand & Store Status */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-emerald-500/20">
          <Store className="w-6 h-6 text-slate-950" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-extrabold text-white text-base tracking-tight">Nusantara Swalayan</h1>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-md bg-slate-800 text-slate-400 border border-slate-700">
              POS Enterprise
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Clock className="w-3 h-3 text-slate-500" />
            <span className="font-mono text-[11px]">{currentTime || 'WIB'}</span>
          </div>
        </div>
      </div>

      {/* Center Actions: Offline/Online status & Sync */}
      <div className="hidden md:flex items-center gap-3">
        {/* Offline / Cloud Status Pill */}
        <div className="flex items-center gap-2 bg-slate-950 p-1.5 rounded-xl border border-slate-800 text-xs">
          <button
            onClick={handleToggleOnline}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold transition ${
              isOnline
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
            }`}
            title="Klik untuk simulasi mode Online/Offline"
          >
            {isOnline ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                <span>Cloud Online</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-rose-400" />
                <span>Offline First</span>
              </>
            )}
          </button>

          {pendingCount > 0 && (
            <button
              onClick={handleManualSync}
              disabled={isSyncing || !isOnline}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-[11px] font-bold transition disabled:opacity-40 animate-pulse"
            >
              <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{pendingCount} Pending Sync</span>
            </button>
          )}
        </div>
      </div>

      {/* Right Controls: HP Member, Shortcuts, Printer, Audio, & Multi-Role Switcher */}
      <div className="flex items-center gap-2">
        {/* HP Member Simulation Trigger */}
        <button
          onClick={onToggleMemberApp}
          className="flex items-center gap-1.5 px-2.5 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-600/20 transition"
          title="Buka Simulasi Layar HP Member (Android/iOS)"
        >
          <Smartphone className="w-4 h-4" />
          <span className="hidden sm:inline">HP Member</span>
        </button>

        {/* Printer Setup Button */}
        <button
          onClick={onOpenPrinter}
          className="p-2 bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white rounded-xl border border-slate-700 transition"
          title="Koneksi Printer Bluetooth & Thermal POS"
        >
          <Printer className="w-4 h-4 text-slate-400" />
        </button>

        {/* Shortcuts F1 button */}
        <button
          onClick={onOpenShortcuts}
          className="hidden sm:flex items-center gap-1 px-2 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white rounded-xl border border-slate-700 text-xs font-mono font-semibold transition"
          title="Pintasan Keyboard (F1)"
        >
          <Keyboard className="w-3.5 h-3.5 text-emerald-400" />
          <span>F1</span>
        </button>

        {/* Audio Mute toggle */}
        <button
          onClick={handleToggleAudio}
          className="p-2 bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white rounded-xl border border-slate-700 transition"
          title={isMuted ? 'Aktifkan Suara Beep Scanner' : 'Bisukan Suara Beep'}
        >
          {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
        </button>

        {/* Multi-User Role Switcher Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowRoleDropdown(!showRoleDropdown)}
            className="flex items-center gap-2 p-1.5 pr-2.5 bg-slate-800 hover:bg-slate-750 border border-slate-700 rounded-xl transition"
          >
            <div className="w-7 h-7 rounded-lg bg-slate-700 flex items-center justify-center text-xs font-bold text-white uppercase">
              {activeUser.name.charAt(0)}
            </div>
            <div className="hidden sm:flex flex-col text-left">
              <span className="text-xs font-bold text-white leading-tight">{activeUser.name.split(' ')[0]}</span>
              <span className={`text-[9px] px-1 py-0.2 rounded font-semibold uppercase border ${getRoleBadgeStyle(activeUser.role)}`}>
                {activeUser.role}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {/* Role selection dropdown */}
          {showRoleDropdown && (
            <div className="absolute right-0 mt-2 w-64 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-2 z-50 animate-fadeIn">
              <div className="px-3 py-2 border-b border-slate-800 text-xs font-bold text-slate-400">
                Ganti Akun & Hak Akses (4 Peran):
              </div>
              <div className="space-y-1 py-1">
                {users.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => {
                      onSelectUser(u);
                      setShowRoleDropdown(false);
                      playSuccessChime();
                    }}
                    className={`w-full flex items-center justify-between p-2 rounded-xl text-left text-xs transition ${
                      activeUser.id === u.id ? 'bg-slate-800 text-white font-bold' : 'text-slate-300 hover:bg-slate-800/60'
                    }`}
                  >
                    <div>
                      <div className="text-white font-semibold">{u.name}</div>
                      <span className="text-[10px] text-slate-500 font-mono">PIN: {u.pin}</span>
                    </div>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase border ${getRoleBadgeStyle(u.role)}`}>
                      {u.role}
                    </span>
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-500 px-2 flex justify-between items-center">
                <span>Database: PostgreSQL / Cloud</span>
                <button
                  onClick={() => {
                    if (confirm('Reset ulang data demo ke pengaturan awal toko?')) {
                      db.resetToFactoryDefaults();
                      window.location.reload();
                    }
                  }}
                  className="text-amber-400 hover:underline flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> Reset Demo
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
