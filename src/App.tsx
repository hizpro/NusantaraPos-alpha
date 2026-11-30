import React, { useState, useEffect } from 'react';
import { User, UserRole } from './types/index.ts';
import { db } from './db/offlineStorage.ts';
import { Navbar } from './components/Navbar.tsx';
import { POSCashierView } from './components/pos/POSCashierView.tsx';
import { WarehouseView } from './components/inventory/WarehouseView.tsx';
import { ManagerAnalyticsView } from './components/manager/ManagerAnalyticsView.tsx';
import { MemberAppSimulation } from './components/member/MemberAppSimulation.tsx';
import { KeyboardShortcutModal } from './components/common/KeyboardShortcutModal.tsx';
import { BluetoothPrinterModal } from './components/common/BluetoothPrinterModal.tsx';
import { ShoppingCart, Boxes, BarChart2, Shield } from 'lucide-react';

export default function App() {
  const [activeUser, setActiveUser] = useState<User>(() => db.getActiveUser());
  const [activeModule, setActiveModule] = useState<'pos' | 'warehouse' | 'manager'>('pos');
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);
  const [showPrinterModal, setShowPrinterModal] = useState<boolean>(false);
  const [showMemberApp, setShowMemberApp] = useState<boolean>(false);

  // Sync active module when role changes
  const handleSelectUser = (user: User) => {
    setActiveUser(user);
    db.setActiveUser(user);

    if (user.role === 'kasir') {
      setActiveModule('pos');
    } else if (user.role === 'gudang') {
      setActiveModule('warehouse');
    } else if (user.role === 'manajer') {
      setActiveModule('manager');
    }
  };

  useEffect(() => {
    // Initial role sync
    if (activeUser.role === 'kasir') setActiveModule('pos');
    else if (activeUser.role === 'gudang') setActiveModule('warehouse');
    else if (activeUser.role === 'manajer') setActiveModule('manager');
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-slate-950">
      {/* Top Navbar */}
      <Navbar
        activeUser={activeUser}
        onSelectUser={handleSelectUser}
        onOpenShortcuts={() => setShowShortcutsModal(true)}
        onOpenPrinter={() => setShowPrinterModal(true)}
        onToggleMemberApp={() => setShowMemberApp((prev) => !prev)}
      />

      {/* Module Selector Bar (Visible to Admin or for fast switching) */}
      <div className="bg-slate-900/60 border-b border-slate-800/80 px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
          <button
            onClick={() => setActiveModule('pos')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
              activeModule === 'pos'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>Kasir POS (F4/Bayar)</span>
          </button>

          {(activeUser.role === 'admin' || activeUser.role === 'gudang') && (
            <button
              onClick={() => setActiveModule('warehouse')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                activeModule === 'warehouse'
                  ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Boxes className="w-3.5 h-3.5" />
              <span>Gudang & Opname</span>
            </button>
          )}

          {(activeUser.role === 'admin' || activeUser.role === 'manajer') && (
            <button
              onClick={() => setActiveModule('manager')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                activeModule === 'manager'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              <span>Analitik & Laba Rugi</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="hidden sm:inline">Hak Akses:</span>
          <span className="px-2 py-0.5 rounded-md bg-slate-800 text-white font-mono uppercase font-bold border border-slate-700">
            {activeUser.role}
          </span>
          {activeUser.role === 'admin' && (
            <span className="text-[10px] text-emerald-400 flex items-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
              <Shield className="w-3 h-3" /> Full Access
            </span>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 p-3 md:p-4 overflow-hidden">
        {activeModule === 'pos' && (
          <POSCashierView
            activeUser={activeUser}
            onOpenShortcuts={() => setShowShortcutsModal(true)}
            onOpenPrinter={() => setShowPrinterModal(true)}
          />
        )}

        {activeModule === 'warehouse' && (
          <WarehouseView activeUser={activeUser} />
        )}

        {activeModule === 'manager' && (
          <ManagerAnalyticsView />
        )}
      </main>

      {/* MODALS */}
      <KeyboardShortcutModal
        isOpen={showShortcutsModal}
        onClose={() => setShowShortcutsModal(false)}
      />

      <BluetoothPrinterModal
        isOpen={showPrinterModal}
        onClose={() => setShowPrinterModal(false)}
      />

      <MemberAppSimulation
        isOpen={showMemberApp}
        onClose={() => setShowMemberApp(false)}
      />
    </div>
  );
}
