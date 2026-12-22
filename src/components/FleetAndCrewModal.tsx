import React, { useState } from 'react';
import { Bus, Check, Lock, Plane, Truck, X } from 'lucide-react';
import { formatCurrency } from '../sim/airlineRegistry';
import {
  AIRCRAFT_CATALOG,
  AircraftCatalogEntry,
  FLEET_CATALOG,
  FleetItemCatalogEntry,
  FleetProgressionState,
  PLANE_EXPANSION_SLOTS,
} from '../sim/fleetAndCrew';

interface FleetAndCrewModalProps {
  fleet: FleetProgressionState;
  money: number;
  onBuyFleetItem: (item: FleetItemCatalogEntry) => void;
  onUnlockPlane: (slotIndex: number, price: number) => void;
  onUnlockAircraftType: (entry: AircraftCatalogEntry) => void;
  onClose: () => void;
}

type TabKey = 'vehicles' | 'planes' | 'aircraftTypes';

export const FleetAndCrewModal: React.FC<FleetAndCrewModalProps> = ({
  fleet,
  money,
  onBuyFleetItem,
  onUnlockPlane,
  onUnlockAircraftType,
  onClose,
}) => {
  const [tab, setTab] = useState<TabKey>('vehicles');

  return (
    <div
      role="dialog"
      aria-label="Fleet and Aircraft Manager"
      data-testid="fleet-crew-modal"
      className="apple-glass-backdrop pointer-events-auto fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="apple-glass-modal flex h-full max-h-[500px] w-full max-w-[760px] flex-col overflow-hidden rounded-3xl border border-white/25 text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/15 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <Truck className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <h2 className="text-sm font-bold tracking-tight">Fleet &amp; Stands</h2>
            <span className="rounded bg-emerald-400/20 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-emerald-300">
              {formatCurrency(money)}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="close-fleet-modal"
            aria-label="Close fleet manager"
            className="apple-glass-btn flex h-7 w-7 items-center justify-center rounded-xl border border-white/20 text-slate-200 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-3 gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-2 text-[11px]">
          <div>
            <span className="text-slate-400">Ground Fleet: </span>
            <span className="font-mono-tabular font-bold text-sky-300">
              {fleet.ownedVehicles.length} trucks · {fleet.ownedBusCount} bus{fleet.ownedBusCount > 1 ? 'es' : ''}
            </span>
          </div>
          <div>
            <span className="text-slate-400">Active Stands: </span>
            <span className="font-mono-tabular font-bold text-amber-300">{fleet.unlockedPlaneCount} / 5</span>
          </div>
          <div>
            <span className="text-slate-400">Aircraft Models: </span>
            <span className="font-mono-tabular font-bold text-emerald-300">
              {fleet.unlockedAircraftTypes.length} / {AIRCRAFT_CATALOG.length}
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-2">
          {(
            [
              { id: 'vehicles', label: 'Trucks & Buses', icon: Bus },
              { id: 'planes', label: 'Stands (1→5)', icon: Plane },
              { id: 'aircraftTypes', label: 'Aircraft Models', icon: Plane },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`fleet-tab-${t.id}`}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  tab === t.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/8 text-slate-300 hover:bg-white/16'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
          {tab === 'vehicles' && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {FLEET_CATALOG.map((item) => {
                const owned =
                  item.kind === 'vehicle'
                    ? fleet.ownedVehicles.includes(item.id as typeof fleet.ownedVehicles[number])
                    : item.id === 'bus_2'
                      ? fleet.ownedBusCount >= 2
                      : item.id === 'bus_3'
                        ? fleet.ownedBusCount >= 3
                        : fleet.ownedBusCount >= 4;
                const canAfford = money >= item.price;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/12 bg-white/[0.04] p-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">{item.label}</div>
                      <div className="text-[10.5px] text-slate-400">{item.shortDesc}</div>
                    </div>
                    {owned ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded bg-emerald-400/20 px-2 py-1 text-[10px] font-bold text-emerald-300">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Owned
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        data-testid={`buy-fleet-${item.id}`}
                        onClick={() => onBuyFleetItem(item)}
                        className={`shrink-0 rounded px-2.5 py-1 font-mono-tabular text-[11px] font-bold ${
                          canAfford
                            ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                            : 'cursor-not-allowed bg-white/10 text-slate-500'
                        }`}
                      >
                        Buy {formatCurrency(item.price)}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'planes' && (
            <div className="flex flex-col gap-2">
              {PLANE_EXPANSION_SLOTS.map((slot) => {
                const unlocked = fleet.unlockedPlaneCount >= slot.slotIndex;
                const isNext = slot.slotIndex === fleet.unlockedPlaneCount + 1;
                const canAfford = money >= slot.price;
                return (
                  <div
                    key={slot.slotIndex}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/12 bg-white/[0.04] p-2.5"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">
                        Plane #{slot.slotIndex} · {slot.standLabel}
                      </div>
                      <div className="text-[10.5px] text-slate-400">{slot.aircraftDesc}</div>
                    </div>
                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-400/20 px-2 py-1 text-[10px] font-bold text-emerald-300">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Active
                      </span>
                    ) : isNext ? (
                      <button
                        type="button"
                        disabled={!canAfford}
                        data-testid={`unlock-plane-${slot.slotIndex}`}
                        onClick={() => onUnlockPlane(slot.slotIndex, slot.price)}
                        className={`rounded px-3 py-1 font-mono-tabular text-[11px] font-bold ${
                          canAfford
                            ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                            : 'cursor-not-allowed bg-white/10 text-slate-500'
                        }`}
                      >
                        Unlock {formatCurrency(slot.price)}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Unlock Plane #{slot.slotIndex - 1} first
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'aircraftTypes' && (
            <div className="flex flex-col gap-2">
              <div className="rounded-md border border-amber-400/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                Buy new aircraft models to add variety to your airport! Once unlocked, those planes automatically arrive at your stands with higher turnaround payouts.
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {AIRCRAFT_CATALOG.map((ac) => {
                  const unlocked = fleet.unlockedAircraftTypes.includes(ac.id);
                  const canAfford = money >= ac.price;
                  return (
                    <div
                      key={ac.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/12 bg-white/[0.04] p-2.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-white">
                          {ac.label}{' '}
                          <span className="text-[10px] font-medium text-sky-300">({ac.category})</span>
                        </div>
                        <div className="text-[10.5px] text-slate-400">{ac.shortDesc}</div>
                        {ac.rewardBonusPct > 0 && (
                          <div className="mt-0.5 text-[10px] font-semibold text-emerald-300">
                            +{ac.rewardBonusPct}% turnaround reward
                          </div>
                        )}
                      </div>
                      {unlocked ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-emerald-400/20 px-2 py-1 text-[10px] font-bold text-emerald-300">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Unlocked
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          data-testid={`unlock-aircraft-${ac.id}`}
                          onClick={() => onUnlockAircraftType(ac)}
                          className={`shrink-0 rounded px-2.5 py-1 font-mono-tabular text-[11px] font-bold ${
                            canAfford
                              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                              : 'cursor-not-allowed bg-white/10 text-slate-500'
                          }`}
                        >
                          Unlock {formatCurrency(ac.price)}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
