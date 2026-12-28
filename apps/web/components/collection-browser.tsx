"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Filter, SlidersHorizontal, X } from "lucide-react";
import { ApiProduct } from "@/lib/api";
import { ProductCard } from "./product-card";
import styles from "./collection-browser.module.css";
import { compareSizes } from "@/lib/product-card-utils";
import { filterCatalogue, PRICE_LABELS } from "@/lib/catalogue-discovery";
import { focusFirst, trapFocus } from "@/lib/focus-management";

const COLOR_SWATCHES: Record<string, string> = {
  Sage: "#9fa88d",
  Sand: "#c9b69d",
  Indigo: "#3f5577",
  Beige: "#d9c9b2",
  Olive: "#70764b",
  "Dusty Rose": "#c78f94",
  "Powder Blue": "#9db8d1",
  Blue: "#4f7fb7",
  Peach: "#dda790",
  Mint: "#a9c9b4",
  Ivory: "#f3eee3",
  Wine: "#6f2937",
  "Gold Beige": "#b99b63",
  Gold: "#c7a445",
  White: "#ffffff",
  "Off White": "#f1eee5",
  Black: "#292927",
  Green: "#6ba268",
  Pink: "#dda0b5",
  Red: "#c9575c",
  Yellow: "#ddca45",
  Maroon: "#8b334c",
  Purple: "#7d3f87",
  Silver: "#b7b8b6",
  Orange: "#dc8531",
  Brown: "#8a5840",
  Teal: "#3b8d8c",
  Mustard: "#c3953e",
  Grey: "#9ca3a6",
  "Golden Yellow": "#e3b52f",
  "Grey / Beige": "linear-gradient(90deg, #9ca3a6 50%, #d9c9b2 50%)",
  Lavender: "#b9a0cf",
  "Light Orchid Pink": "#e6b4d5",
  "Navy Blue": "#243858",
  "Olive Green": "#70764b",
  "Rust Orange": "#b85b35",
  "Wine Purple": "#702850",
  "Royal Blue": "#3155b7",
  "Fuchsia Pink": "#d64291",
  "White and Purple": "linear-gradient(90deg, #ffffff 50%, #7d3f87 50%)",
  "Megenta Pink": "#c93c8a",
  "Magenta Pink": "#c93c8a",
  "Dusty Pink": "#c994a4",
  "Chocolate Brown": "#654035",
  "Baby Pink": "#f0c4d3",
  "Teal Blue": "#27858c",
  "Lilac Pink": "#cda7cd",
  "Pista Green": "#b4c887",
  Cream: "#f5edcf",
  "White / Off-White": "linear-gradient(90deg, #ffffff 50%, #f1eee5 50%)",
  "Cream / Off-White": "linear-gradient(90deg, #f5edcf 50%, #f1eee5 50%)",
  "Pastel Yellow": "#f3e6a4",
  "Bright Orange": "#ef852d",
  "Coral Pink": "#eb929b",
  "Sage Green with Multicolour Print": "conic-gradient(#9fa88d 0% 65%, #c9575c 65% 77%, #c7a445 77% 89%, #4f7fb7 89%)",
  "Sky Blue with White Floral Print": "linear-gradient(135deg, #9ec9e3 0% 65%, #ffffff 65%)",
  "Navy Blue with Pink and Multicolour Embr": "conic-gradient(#243858 0% 65%, #dda0b5 65% 80%, #c7a445 80% 90%, #6ba268 90%)",
  "Red with Multicolour Floral Print": "conic-gradient(#c9575c 0% 65%, #dda0b5 65% 80%, #c7a445 80% 90%, #6ba268 90%)",
};

function normalizeColour(value: string) {
  return value.trim().toLowerCase().replace(/[-_]+/g, " ").replace(/\s+/g, " ");
}

const NORMALIZED_SWATCHES = new Map(Object.entries(COLOR_SWATCHES).map(([name, color]) => [normalizeColour(name), color]));

function colourBackground(value: string) {
  const name = normalizeColour(value);
  const known = NORMALIZED_SWATCHES.get(name);
  if (known) return known;
  // Pattern names describe several colours rather than a single flat shade.
  if (/multi\s*colou?r|floral/.test(name)) {
    return "conic-gradient(#c9575c, #dda0b5, #c7a445, #6ba268, #4f7fb7, #c9575c)";
  }
  return "#b8b5ae";
}

function toggleValue(current: string[], value: string) {
  return current.includes(value)
    ? current.filter((item) => item !== value)
    : [...current, value];
}

export function CollectionBrowser({ products }: { products: ApiProduct[] }) {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".collection-page");
    if (root) {
      root.dataset.hidiCollectionHydrated = "true";
      window.dispatchEvent(new Event("hidi:collection-ready"));
    }
  }, []);

  const savedColourHexes = useMemo(() => {
    const hexes = new Map<string, string>();
    for (const product of products) {
      for (const variant of product.variants) {
        const hex = variant.colorHex?.trim();
        if (hex && /^#[0-9a-f]{6}$/i.test(hex) && !hexes.has(variant.color)) {
          hexes.set(variant.color, hex);
        }
      }
    }
    return hexes;
  }, [products]);
  const sizes = useMemo(
    () => Array.from(new Set(products.flatMap((p) => p.variants.map((v) => v.size)))).sort(compareSizes),
    [products],
  );
  const colors = useMemo(
    () => Array.from(new Set(products.flatMap((p) => p.variants.map((v) => v.color)))).sort(),
    [products],
  );
  const fabrics = useMemo(
    () => Array.from(new Set(products.map((p) => p.fabric).filter((value): value is string => Boolean(value)))).sort(),
    [products],
  );
  const colorCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    products.forEach((product) => {
      const availableColours = new Set(
        product.variants.filter((variant) => variant.available > 0).map((variant) => variant.color),
      );
      availableColours.forEach((colour) => {
        counts[colour] = (counts[colour] ?? 0) + 1;
      });
    });
    return counts;
  }, [products]);

  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedFabrics, setSelectedFabrics] = useState<string[]>([]);
  const [price, setPrice] = useState("");
  const [sort, setSort] = useState("featured");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileColumns, setMobileColumns] = useState<1 | 2>(2);
  const PAGE_BATCH_SIZE = 24;
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const filterDialogRef = useRef<HTMLElement>(null);
  const filterTriggerRef = useRef<HTMLButtonElement | null>(null);

  function closeFilters(restoreFocus = true) {
    setMobileOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => filterTriggerRef.current?.focus({ preventScroll: true }));
    }
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => focusFirst(filterDialogRef.current), 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeFilters(true);
        return;
      }
      trapFocus(event, filterDialogRef.current);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  const filtered = useMemo(() => filterCatalogue(products, {
    sizes: selectedSizes, colors: selectedColors, fabrics: selectedFabrics, price, sort,
  }), [products, selectedSizes, selectedColors, selectedFabrics, price, sort]);
  const visibleProducts = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);
  const hasMoreProducts = visibleCount < filtered.length;

  useEffect(() => {
    setVisibleCount(PAGE_BATCH_SIZE);
  }, [filtered]);

  useEffect(() => {
    if (!hasMoreProducts || typeof IntersectionObserver === "undefined") return;
    const node = loadMoreRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((current) => Math.min(current + PAGE_BATCH_SIZE, filtered.length));
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMoreProducts, filtered.length]);

  const hasFilters = selectedSizes.length > 0 || selectedColors.length > 0 || selectedFabrics.length > 0 || Boolean(price);
  const activeControlCount = selectedSizes.length + selectedColors.length + selectedFabrics.length + (price ? 1 : 0) + (sort !== "featured" ? 1 : 0);

  function clearFilters() {
    setSelectedSizes([]);
    setSelectedColors([]);
    setSelectedFabrics([]);
    setPrice("");
  }

  const sidebar = (
    <aside
      ref={filterDialogRef}
      className={`${styles.sidebar} ${styles.sidebarOpen}`}
      aria-label="Product filters"
      role="dialog"
      aria-modal="true"
    >
      <div className={styles.filterHeading}>
        <span className={styles.filterHeadingLabel}><SlidersHorizontal size={16} strokeWidth={1.6} /> Filter &amp; Sort</span>
        <span>
          {hasFilters && <button className={styles.clearButton} type="button" onClick={clearFilters}>Clear all</button>}
          <button className={styles.drawerClose} type="button" aria-label="Close filters" onClick={() => closeFilters(true)}><X size={22} strokeWidth={1.5} /></button>
        </span>
      </div>

      <div className={styles.filterScroll}>
      <details className={styles.filterSection} open>
        <summary className={styles.filterSummary}><span>Size</span><ChevronDown className={styles.chevron} size={16} strokeWidth={1.5} /></summary>
        <div className={styles.options}>
          {sizes.map((value) => <label className={styles.option} key={value}>
            <input type="checkbox" checked={selectedSizes.includes(value)} onChange={() => setSelectedSizes((current) => toggleValue(current, value))} />
            <span>{value}</span>
          </label>)}
        </div>
      </details>

      <details className={styles.filterSection} open>
        <summary className={styles.filterSummary}><span>Colour</span><ChevronDown className={styles.chevron} size={16} strokeWidth={1.5} /></summary>
        <div className={styles.options}>
          {colors.map((value) => <label className={styles.colorOption} key={value}>
            <input type="checkbox" checked={selectedColors.includes(value)} onChange={() => setSelectedColors((current) => toggleValue(current, value))} />
            <span
              className={`${styles.colorSwatch} ${styles.colorSwatchLight}`}
              style={{ background: savedColourHexes.get(value) ?? colourBackground(value) }}
              aria-hidden="true"
            />
            <span className={styles.colorLabel}>{value}</span>
            <span className={styles.colorCount}>({colorCounts[value] ?? 0})</span>
          </label>)}
        </div>
      </details>

      {fabrics.length > 0 && <details className={styles.filterSection}>
        <summary className={styles.filterSummary}><span>Fabric</span><ChevronDown className={styles.chevron} size={16} strokeWidth={1.5} /></summary>
        <div className={styles.options}>
          {fabrics.map((value) => <label className={styles.option} key={value}>
            <input type="checkbox" checked={selectedFabrics.includes(value)} onChange={() => setSelectedFabrics((current) => toggleValue(current, value))} />
            <span>{value}</span>
          </label>)}
        </div>
      </details>}

      <details className={styles.filterSection} open>
        <summary className={styles.filterSummary}><span>Sort</span><ChevronDown className={styles.chevron} size={16} strokeWidth={1.5} /></summary>
        <div className={styles.options}>
          {[
            ["featured", "Featured"],
            ["price-low", "Price: Low to high"],
            ["price-high", "Price: High to low"],
            ["name", "Name: A–Z"],
          ].map(([value, label]) => <label className={styles.option} key={value}>
            <input type="radio" name="catalog-sort" checked={sort === value} onChange={() => setSort(value)} />
            <span>{label}</span>
          </label>)}
        </div>
      </details>

      <details className={styles.filterSection}>
        <summary className={styles.filterSummary}><span>Price</span><ChevronDown className={styles.chevron} size={16} strokeWidth={1.5} /></summary>
        <div className={styles.options}>
          {[
            ["", "All prices"],
            ["under1500", "Under ₹1,500"],
            ["1500to2000", "₹1,500–₹2,000"],
            ["over2000", "Above ₹2,000"],
          ].map(([value, label]) => <label className={styles.option} key={value || "all"}>
            <input type="radio" name="catalog-price" checked={price === value} onChange={() => setPrice(value)} />
            <span>{label}</span>
          </label>)}
        </div>
      </details>
      </div>
      <div className={styles.drawerApply}>
        <button className="button button-dark" type="button" onClick={() => closeFilters(true)}>Show {filtered.length} styles</button>
      </div>
    </aside>
  );

  return <>
    {mobileOpen && <button className={styles.drawerBackdrop} type="button" tabIndex={-1} aria-hidden="true" onClick={() => closeFilters(true)} />}
    {mobileOpen && sidebar}

    <div className={styles.layout}>
      <section className={styles.content}>
        <div className={styles.mobileCatalogueBar}>
          <button
            className={styles.mobileFilterSort}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={mobileOpen}
            onClick={(event) => { filterTriggerRef.current = event.currentTarget; setMobileOpen(true); }}
          >
            <span>Filter &amp; Sort{activeControlCount ? ` (${activeControlCount})` : ""}</span>
            <ChevronRight size={17} strokeWidth={1.5} aria-hidden="true" />
          </button>

          <span className={styles.mobileProductCount} aria-live="polite" aria-atomic="true">{filtered.length} Products</span>

          <div className={styles.mobileGridSwitcher} aria-label="Product grid layout">
            <button
              type="button"
              className={mobileColumns === 2 ? styles.gridActive : undefined}
              aria-pressed={mobileColumns === 2}
              aria-label="Show two products per row"
              onClick={() => setMobileColumns(2)}
            >
              <span className={styles.twoGridIcon} aria-hidden="true"><i /><i /></span>
            </button>
            <button
              type="button"
              className={mobileColumns === 1 ? styles.gridActive : undefined}
              aria-pressed={mobileColumns === 1}
              aria-label="Show one product per row"
              onClick={() => setMobileColumns(1)}
            >
              <span className={styles.oneGridIcon} aria-hidden="true"><i /></span>
            </button>
          </div>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>
            <button
              className={styles.mobileFilterButton}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={mobileOpen}
              onClick={(event) => { filterTriggerRef.current = event.currentTarget; setMobileOpen(true); }}
            >
              <Filter size={16} strokeWidth={1.6} />
              Filter
              {hasFilters && <span className={styles.filterCount}>{selectedSizes.length + selectedColors.length + selectedFabrics.length + (price ? 1 : 0)}</span>}
            </button>
            <span className={styles.styleCount} aria-live="polite" aria-atomic="true">{filtered.length} styles</span>
          </div>

          <div className={styles.toolbarRight}>
            <span className={styles.sortLabel}>Sort by</span>
            <select className={styles.sortSelect} aria-label="Sort products" value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="featured">Featured</option>
              <option value="price-low">Price: Low to high</option>
              <option value="price-high">Price: High to low</option>
              <option value="name">Name: A–Z</option>
            </select>
          </div>
        </div>

        {hasFilters && <div className={styles.activeFilters} role="group" aria-label="Applied filters">
          {selectedSizes.map(value => <button key={"size-" + value} type="button" aria-label={`Remove size ${value} filter`} onClick={() => setSelectedSizes(current => toggleValue(current, value))}>Size {value} <X size={14} aria-hidden="true" /></button>)}
          {selectedColors.map(value => <button key={"color-" + value} type="button" aria-label={`Remove colour ${value} filter`} onClick={() => setSelectedColors(current => toggleValue(current, value))}>{value} <X size={14} aria-hidden="true" /></button>)}
          {selectedFabrics.map(value => <button key={"fabric-" + value} type="button" aria-label={`Remove fabric ${value} filter`} onClick={() => setSelectedFabrics(current => toggleValue(current, value))}>{value} <X size={14} aria-hidden="true" /></button>)}
          {price && <button type="button" aria-label="Remove price filter" onClick={() => setPrice("")}>{PRICE_LABELS[price]} <X size={14} aria-hidden="true" /></button>}
          <button type="button" onClick={clearFilters}>Clear all filters</button>
        </div>}
        {filtered.length
          ? <>
              <div className={`${styles.productGrid} ${mobileColumns === 1 ? styles.gridOne : styles.gridTwo}`}>{visibleProducts.map((product, index) => (
                <ProductCard key={product.id} product={product} priorityMedia={index < 2}
                  imageSizes={mobileColumns === 1 ? "(max-width: 720px) 100vw, (max-width: 1050px) 50vw, 33vw" : "(max-width: 1050px) 50vw, 33vw"} />
              ))}</div>
              {hasMoreProducts && (
                <div ref={loadMoreRef} className={styles.loadMoreWrap}>
                  <button
                    type="button"
                    className={styles.loadMoreButton}
                    onClick={() => setVisibleCount((current) => Math.min(current + PAGE_BATCH_SIZE, filtered.length))}
                  >
                    Show more styles ({filtered.length - visibleProducts.length} remaining)
                  </button>
                </div>
              )}
            </>
          : <div className={styles.empty}><h2>No styles match those filters.</h2><p>Try clearing one or more filters.</p><button className="button button-light" type="button" onClick={clearFilters}>Clear filters</button></div>}
      </section>
    </div>
  </>;
}
