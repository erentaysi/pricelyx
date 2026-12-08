"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, SlidersHorizontal, X, Check } from "lucide-react";
import type { FilterBrand, FilterCategory } from "@/lib/listing-filters";

import { listingUrl, type Current } from "@/lib/listing-url";

const OPEN_EVENT = "piinti:open-filters";

/** Telefonda sonuç listesinin üstündeki "Filtrele" düğmesi. */
export function MobileFilterButton({ active }: { active: number }) {
  return (
    <button
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
      className="md:hidden h-10 px-3 inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 cursor-pointer"
    >
      <SlidersHorizontal className="w-4 h-4" aria-hidden="true" /> Filtrele
      {active > 0 && <span className="min-w-5 h-5 px-1 rounded-full bg-primary text-white text-[11px] flex items-center justify-center">{active}</span>}
    </button>
  );
}

/** Sıralama seçimi (veritabanında best_price / store_count ile sıralanır). */
export function SortSelect({ current }: { current: Current }) {
  const router = useRouter();
  return (
    <label className="inline-flex items-center gap-2 text-sm text-slate-600">
      <span className="hidden sm:inline">Sırala:</span>
      <select
        value={current.sort || "recommended"}
        onChange={(e) => router.push(listingUrl(current, { sort: e.target.value }))}
        className="h-10 rounded-lg border border-slate-300 bg-white px-2 text-sm font-semibold text-slate-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/30"
        aria-label="Sıralama"
      >
        <option value="recommended">Önerilen</option>
        <option value="price_asc">En düşük fiyat</option>
        <option value="price_desc">En yüksek fiyat</option>
      </select>
    </label>
  );
}

function Option({ selected, label, onClick, count }: { selected: boolean; label: string; onClick: () => void; count?: number }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={selected}
      className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-md text-left text-sm transition-colors cursor-pointer ${selected ? "text-primary font-semibold bg-primary/5" : "text-slate-700 hover:bg-slate-50"}`}
    >
      <span className={`w-4 h-4 shrink-0 rounded border flex items-center justify-center ${selected ? "bg-primary border-primary" : "border-slate-300 bg-white"}`}>
        {selected && <Check className="w-3 h-3 text-white" strokeWidth={3} aria-hidden="true" />}
      </span>
      <span className="flex-1 truncate">{label}</span>
      {count !== undefined && <span className="text-xs text-slate-400">{count}</span>}
    </button>
  );
}

export default function FilterSidebar({ categories, brands, current }: {
  categories: FilterCategory[];
  brands: FilterBrand[];
  current: Current;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [brandQuery, setBrandQuery] = useState("");
  const activeMain = categories.find((m) => m.slug === current.cat || m.subs.some((s) => s.slug === current.cat));
  const [expanded, setExpanded] = useState<number | null>(activeMain?.id ?? null);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  const go = (change: Partial<Current>) => {
    setOpen(false);
    router.push(listingUrl(current, change));
  };

  const filteredBrands = brands.filter((b) => b.name.toLocaleLowerCase("tr").includes(brandQuery.toLocaleLowerCase("tr")));
  const shownBrands = showAllBrands || brandQuery ? filteredBrands : filteredBrands.slice(0, 12);
  const hasFilters = !!(current.cat || current.brand || current.q);

  const panel = (
    <div className="divide-y divide-slate-100">
      {hasFilters && (
        <div className="pb-4">
          <div className="flex flex-wrap gap-2">
            {current.q && <Chip label={`"${current.q}"`} onRemove={() => go({ q: undefined })} />}
            {current.cat && <Chip label={activeMain?.slug === current.cat ? activeMain.name : activeMain?.subs.find((s) => s.slug === current.cat)?.name || current.cat} onRemove={() => go({ cat: undefined })} />}
            {current.brand && <Chip label={current.brand} onRemove={() => go({ brand: undefined })} />}
          </div>
          <button onClick={() => go({ q: undefined, cat: undefined, brand: undefined })} className="mt-3 text-sm font-semibold text-primary hover:underline cursor-pointer">
            Tüm filtreleri temizle
          </button>
        </div>
      )}

      <section className={hasFilters ? "py-4" : "pb-4"}>
        <h2 className="text-sm font-bold text-slate-900 mb-2">Kategori</h2>
        <div className="space-y-0.5">
          {categories.map((m) => {
            const isOpen = expanded === m.id;
            return (
              <div key={m.id}>
                <button
                  onClick={() => (m.subs.length ? setExpanded(isOpen ? null : m.id) : go({ cat: m.slug }))}
                  aria-expanded={m.subs.length ? isOpen : undefined}
                  className={`w-full flex items-center justify-between px-2 py-2 rounded-md text-sm text-left cursor-pointer transition-colors ${activeMain?.id === m.id ? "text-primary font-semibold" : "text-slate-800 hover:bg-slate-50"}`}
                >
                  <span className="truncate">{m.name}</span>
                  {m.subs.length > 0 && <ChevronDown className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />}
                </button>
                {isOpen && (
                  <div className="ml-2 pl-2 border-l border-slate-200 my-1">
                    {m.hasProducts && <Option selected={current.cat === m.slug} label={`Tüm ${m.name}`} onClick={() => go({ cat: m.slug })} />}
                    {m.subs.map((s) => (
                      <Option key={s.id} selected={current.cat === s.slug} label={s.name} onClick={() => go({ cat: current.cat === s.slug ? undefined : s.slug })} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {brands.length > 0 && (
        <section className="py-4">
          <h2 className="text-sm font-bold text-slate-900 mb-2">Marka</h2>
          {brands.length > 12 && (
            <input
              type="search"
              value={brandQuery}
              onChange={(e) => setBrandQuery(e.target.value)}
              placeholder="Marka ara"
              aria-label="Marka ara"
              className="w-full h-9 mb-2 px-3 rounded-md border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          )}
          <div className="space-y-0.5">
            {shownBrands.map((b) => (
              <Option key={b.name} selected={current.brand === b.name} label={b.name} onClick={() => go({ brand: current.brand === b.name ? undefined : b.name })} />
            ))}
            {brandQuery && shownBrands.length === 0 && <p className="text-sm text-slate-500 px-2 py-2">Marka bulunamadı</p>}
          </div>
          {!brandQuery && filteredBrands.length > 12 && (
            <button onClick={() => setShowAllBrands((v) => !v)} className="mt-2 px-2 text-sm font-semibold text-primary hover:underline cursor-pointer">
              {showAllBrands ? "Daha az göster" : `Tüm markalar (${filteredBrands.length})`}
            </button>
          )}
        </section>
      )}
    </div>
  );

  return (
    <>
      <aside className="hidden md:block w-60 shrink-0">
        <div className="sticky top-20 bg-white rounded-xl border border-slate-200 p-4 max-h-[calc(100vh-6rem)] overflow-y-auto">
          {panel}
        </div>
      </aside>

      {open && (
        <div className="md:hidden fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Filtreler">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] bg-white rounded-t-2xl flex flex-col">
            <div className="flex items-center justify-between px-4 h-14 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Filtrele</h2>
              <button onClick={() => setOpen(false)} className="w-11 h-11 -mr-2 flex items-center justify-center rounded-lg hover:bg-slate-100 cursor-pointer" aria-label="Kapat">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-4 py-4">{panel}</div>
          </div>
        </div>
      )}
    </>
  );
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 h-8 pl-3 pr-1 rounded-full bg-primary/10 text-primary text-[13px] font-semibold">
      <span className="truncate max-w-[160px]">{label}</span>
      <button onClick={onRemove} className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-primary/20 cursor-pointer" aria-label={`${label} filtresini kaldır`}>
        <X className="w-3.5 h-3.5" />
      </button>
    </span>
  );
}
