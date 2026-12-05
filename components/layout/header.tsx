"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "../cart/cart-provider";
import CartDrawer from "../cart/cart-drawer";
import { supabase } from "../../lib/supabase/supabase-client";
import { getOptimizedCloudinaryUrl } from "../../lib/cloudinary/url";

const PROMO_MESSAGES = [
  {
    eyebrow: "অগ্রিম ছাড়া কেনাকাটা",
    title: "এক টাকাও অগ্রিম লাগবে না",
    description: "সম্পূর্ণ Cash on Delivery • পণ্য হাতে পেয়ে টাকা দিন",
    icon: "৳",
  },
  {
    eyebrow: "HOTLINE & WHATSAPP",
    title: "সাহায্য লাগলে কথা বলুন",
    description: "01904872658 নম্বরে কল অথবা WhatsApp করুন",
    icon: "☎",
  },
  {
    eyebrow: "আমাদের অঙ্গীকার",
    title: "সঠিক পণ্য, ন্যায্য দাম",
    description: "বিশ্বাস ও যত্নের সঙ্গে শাড়ি কেনাকাটা",
    icon: "✓",
  },
  {
    eyebrow: "SAREE CRAFTLINE",
    title: "নিশ্চিন্তে পছন্দের শাড়ি বেছে নিন",
    description: "আপনার কেনাকাটায় স্বচ্ছতা ও আন্তরিকতা",
    icon: "♡",
  },
] as const;

const HOTLINE_NUMBER = "01904872658";
const HOTLINE_TEL = "+8801904872658";
const WHATSAPP_URL = "https://wa.me/8801904872658";

const iconBoxStyle: React.CSSProperties = {
  position: "relative",
  width: "44px",
  height: "44px",
  flex: "0 0 44px",
  display: "grid",
  placeItems: "center",
  border: "0",
  borderRadius: "13px",
  background: "linear-gradient(135deg, #f8f7f7, #f8f7f7)",
  color: "#3b3035",
  textDecoration: "none",
  cursor: "pointer",
  boxSizing: "border-box",
};

type CategoryRow = { id: string; name: string; slug: string };
type SearchRow = {
  id: string;
  name: string;
  images: string[] | null;
  thumbnail_index: number | null;
  single_discount_price: number | null;
  discount_without_blouse_price: number | null;
  single_price: number | null;
  without_blouse_price: number | null;
};

export default function Header() {
  const router = useRouter();
  const { totalProducts } = useCart();
  const [cartOpen, setCartOpen] = useState(false);
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const lastScrollY = useRef(0);
  const [hovered, setHovered] = useState<null | "track" | "cart" | "logo">(null);
  const [promoIndex, setPromoIndex] = useState(0);
  const activePromo = PROMO_MESSAGES[promoIndex];

  /* ============ 🔍 SEARCH + 📂 CATEGORY STATE ============ */
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchRow[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchTimeoutRef = useRef<number | null>(null);

  /* Promo rotation */
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setPromoIndex((current) => (current + 1) % PROMO_MESSAGES.length);
    }, 3800);
    return () => window.clearInterval(intervalId);
  }, []);

  /* Header hide on scroll */
  useEffect(() => {
    lastScrollY.current = window.scrollY;
    const handleScroll = () => {
      const currentY = window.scrollY;
      if (currentY <= 24) setIsHeaderHidden(false);
      else if (currentY > lastScrollY.current + 4) setIsHeaderHidden(true);
      else if (currentY < lastScrollY.current - 4) setIsHeaderHidden(false);
      lastScrollY.current = currentY;
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  /* Load categories once */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("categories")
        .select("id, name, slug")
        .eq("is_active", true)
        .order("name", { ascending: true });
      if (!cancelled && Array.isArray(data)) {
        setCategories(data as CategoryRow[]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /* Debounced search */
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    if (searchTimeoutRef.current) window.clearTimeout(searchTimeoutRef.current);

    searchTimeoutRef.current = window.setTimeout(async () => {
      const terms = trimmed.split(/\s+/).filter(Boolean);
      const orFilter = terms.map((t) => `name.ilike.%${t}%`).join(",");

      const { data, error } = await supabase
        .from("products")
        .select(
          "id, name, images, thumbnail_index, single_discount_price, discount_without_blouse_price, single_price, without_blouse_price"
        )
        .eq("is_active", true)
        .or(orFilter)
        .limit(8);

      if (!error) setSearchResults((data ?? []) as SearchRow[]);
      else setSearchResults([]);
      setSearching(false);
    }, 300);

    return () => {
      if (searchTimeoutRef.current) window.clearTimeout(searchTimeoutRef.current);
    };
  }, [searchQuery]);

  /* Close dropdown on outside click */
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /* Handlers */
  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const slug = e.target.value;
    setSelectedCategory(slug);
    if (slug) {
      router.push(`/category/${slug}`);
    }
  };

  const handleProductClick = (id: string) => {
    setSearchOpen(false);
    setSearchQuery("");
    setSearchResults([]);
    router.push(`/products/${id}`);
  };

  const getThumbFor = (product: SearchRow) => {
    const images = Array.isArray(product.images) ? product.images : [];
    const idx = Number(product.thumbnail_index ?? 0);
    const url = images[idx] || images[0] || "";
    return url ? getOptimizedCloudinaryUrl(url, 120) : "";
  };

  const getPriceFor = (product: SearchRow) => {
    return (
      product.single_discount_price ??
      product.discount_without_blouse_price ??
      product.single_price ??
      product.without_blouse_price ??
      0
    );
  };

  return (
    <>
      <header className={`header ${isHeaderHidden ? "is-hidden" : ""}`}>
        <div className="container header-inner">

          {/* ============ LOGO ============ */}
          <Link
            href="/"
            onMouseEnter={() => setHovered("logo")}
            onMouseLeave={() => setHovered(null)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "12px",
              textDecoration: "none",
              color: "#241d22",
              flexShrink: 0,
              transition:
                "transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s ease",
              transform: hovered === "logo" ? "translateY(-2px)" : "none",
              opacity: hovered === "logo" ? 0.9 : 1,
            }}
          >
            <img
              src="/assets/brand/logo/logo.png"
              alt="Saree Craftline"
              style={{
                width: "58px",
                height: "58px",
                objectFit: "contain",
                flexShrink: 0,
                display: "block",
                transition: "filter 0.2s ease",
                filter:
                  hovered === "logo"
                    ? "drop-shadow(0 6px 12px rgba(84, 17, 38, 0.18))"
                    : "none",
              }}
            />
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: "5px" }}>
              <span
                style={{
                  fontSize: "18px",
                  fontWeight: 900,
                  letterSpacing: "-0.3px",
                  color: hovered === "logo" ? "#64172f" : "#241d22",
                  whiteSpace: "nowrap",
                  lineHeight: "1",
                  transition: "color 0.2s ease",
                }}
              >
                Saree Craftline
              </span>
              <span style={{ fontSize: "11px", fontWeight: 600, color: "#806d74", whiteSpace: "nowrap", lineHeight: "1" }}>
                সঠিক পণ্য, ন্যায্য দাম
              </span>
            </div>
          </Link>

          {/* ============ 🔍 SEARCH + 📂 CATEGORY FILTER ============ */}
          <div className="search-wrap" ref={searchRef}>
            <div className="search-box">
              <select
                className="category-select"
                value={selectedCategory}
                onChange={handleCategoryChange}
                aria-label="ক্যাটাগরি ফিল্টার"
              >
                <option value="">সব ক্যাটাগরি</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>

              <div className="search-divider" aria-hidden="true" />

              <input
                type="text"
                className="search-input"
                placeholder="শাড়ির নাম দিয়ে খুঁজুন..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setSearchOpen(false);
                  if (e.key === "Enter" && searchResults.length > 0) {
                    handleProductClick(searchResults[0].id);
                  }
                }}
                aria-label="শাড়ি খুঁজুন"
              />

              <button
                type="button"
                className="search-btn"
                onClick={() => {
                  if (searchResults.length > 0) handleProductClick(searchResults[0].id);
                }}
                aria-label="খুঁজুন"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m21 21-4.35-4.35" />
                </svg>
              </button>
            </div>

            {searchOpen && searchQuery.trim() && (
              <div className="search-results" role="listbox">
                {searching ? (
                  <div className="search-status">খোঁজা হচ্ছে...</div>
                ) : searchResults.length === 0 ? (
                  <div className="search-empty">
                    <span className="search-empty-icon">🔍</span>
                    <p>এই নামে কোনো শাড়ি পাওয়া যায়নি</p>
                    <small>অন্য নাম বা বানান দিয়ে আবার চেষ্টা করুন</small>
                  </div>
                ) : (
                  searchResults.map((product) => {
                    const thumb = getThumbFor(product);
                    const price = getPriceFor(product);
                    return (
                      <button
                        type="button"
                        key={product.id}
                        className="search-result-item"
                        onClick={() => handleProductClick(product.id)}
                      >
                        {thumb ? (
                          <img src={thumb} alt={product.name} />
                        ) : (
                          <div className="search-result-placeholder">👗</div>
                        )}
                        <div className="search-result-info">
                          <h4>{product.name}</h4>
                          <p>৳ {Number(price).toLocaleString("bn-BD")}</p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* ============ ACTIONS ============ */}
          <div className="actions-wrap">
            <Link
              href="/order-tracking"
              aria-label="ট্র্যাক অর্ডার"
              className={`icon-btn animated-btn ${hovered === "track" ? "is-hovered" : ""}`}
              style={iconBoxStyle}
              onMouseEnter={() => setHovered("track")}
              onMouseLeave={() => setHovered(null)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="1" y="3" width="15" height="13"></rect>
                <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon>
                <circle cx="5.5" cy="18.5" r="2.5"></circle>
                <circle cx="18.5" cy="18.5" r="2.5"></circle>
              </svg>
            </Link>

            <button
              type="button"
              aria-label="Cart"
              className={`icon-btn animated-btn ${hovered === "cart" ? "is-hovered" : ""}`}
              style={iconBoxStyle}
              onMouseEnter={() => setHovered("cart")}
              onMouseLeave={() => setHovered(null)}
              onClick={() => setCartOpen(true)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="9" cy="21" r="1.5" />
                <circle cx="20" cy="21" r="1.5" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
              {totalProducts > 0 && (
                <span className="cart-count">
                  {totalProducts > 99 ? "99+" : totalProducts}
                </span>
              )}
            </button>
          </div>

          {/* ============ TRUST PANEL (second row) ============ */}
          <section className="trust-panel" aria-label="কেনাকাটার সুবিধা">
            <div className="trust-message">
              <span className="trust-icon" aria-hidden="true">{activePromo.icon}</span>
              <div className="trust-copy" key={promoIndex} aria-live="polite" aria-atomic="true">
                <span className="trust-eyebrow">{activePromo.eyebrow}</span>
                <strong className="trust-title">{activePromo.title}</strong>
                <p className="trust-description">{activePromo.description}</p>
              </div>
            </div>

            <div className="trust-contact" aria-label="যোগাযোগ">
              <a className="trust-contact-link hotline-link" href={`tel:${HOTLINE_TEL}`} aria-label={`হটলাইন ${HOTLINE_NUMBER}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6.6 3.8 9 3.2l2 4.7-1.8 1.5a15 15 0 0 0 5.4 5.4l1.5-1.8 4.7 2-.6 2.4a2 2 0 0 1-2 1.5A15.8 15.8 0 0 1 4.9 5.8a2 2 0 0 1 1.7-2Z" />
                </svg>
                <span><small>হটলাইন</small><strong>{HOTLINE_NUMBER}</strong></span>
              </a>
              <a className="trust-contact-link whatsapp-link" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp-এ যোগাযোগ করুন">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 11.7a8 8 0 0 1-11.8 7L4 20l1.3-4.1A8 8 0 1 1 20 11.7Z" />
                  <path d="M9 8.5c.2-.5.5-.5.8-.5h.5c.2 0 .4.1.5.4l.7 1.6c.1.2.1.4-.1.6l-.5.6c-.2.2-.2.3-.1.5.5.9 1.2 1.5 2.1 2 .2.1.4.1.5-.1l.7-.8c.2-.2.4-.2.6-.1l1.5.7c.3.1.4.3.4.5 0 .4-.2 1.1-.7 1.4-.5.4-1.1.6-1.8.5-1-.1-2.2-.6-3.5-1.7-1.1-.9-1.8-2-2-2.8-.3-.9 0-1.8.4-2.3Z" />
                </svg>
                <span><small>WhatsApp</small><strong>মেসেজ দিন</strong></span>
              </a>
            </div>
          </section>
        </div>
      </header>

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />

      <style jsx>{`
        .header { position: sticky; top: 0; z-index: 50; width: 100%; background: rgba(248, 243, 235, 0.94); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border-bottom: 1px solid rgba(93, 67, 77, 0.08); box-shadow: 0 4px 20px rgba(83, 53, 66, 0.04); transform: translateY(0); opacity: 1; transition: transform .24s ease, opacity .2s ease; }
        .header.is-hidden { transform: translateY(-105%); opacity: 0; pointer-events: none; }
        .container { width: min(1240px, calc(100% - 32px)); margin: 0 auto; }

        /* Two-row flex: [Logo | Search | Actions] then [Trust Panel] */
        .header-inner {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
          padding: 10px 0;
          row-gap: 10px;
        }

        /* ============ 🔍 SEARCH WRAP ============ */
        .search-wrap {
          position: relative;
          flex: 1 1 320px;
          min-width: 0;
          order: 0;
        }
        .search-box {
          display: flex;
          align-items: stretch;
          height: 44px;
          background: #fffdfa;
          border: 1px solid rgba(151, 116, 83, 0.28);
          border-radius: 14px;
          overflow: hidden;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9);
        }
        .search-box:focus-within {
          border-color: #64172f;
          box-shadow: 0 0 0 3px rgba(100, 23, 47, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.9);
        }
        .category-select {
          appearance: none;
          -webkit-appearance: none;
          border: none;
          outline: none;
          background-color: #fbf6f0;
          background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6' fill='none'%3e%3cpath d='M1 1l4 4 4-4' stroke='%235b2938' stroke-width='1.6' stroke-linecap='round'/%3e%3c/svg%3e");
          background-repeat: no-repeat;
          background-position: right 11px center;
          padding: 0 28px 0 12px;
          font-size: 12px;
          font-weight: 700;
          color: #5b2938;
          cursor: pointer;
          max-width: 150px;
          flex: 0 0 auto;
          height: 100%;
        }
        .category-select:hover { background-color: #f5ede4; }
        .search-divider {
          width: 1px;
          background: rgba(151, 116, 83, 0.22);
          flex: 0 0 1px;
        }
        .search-input {
          flex: 1 1 auto;
          min-width: 0;
          border: none;
          outline: none;
          background: transparent;
          padding: 0 12px;
          font-size: 13px;
          font-weight: 500;
          color: #30262b;
          font-family: inherit;
        }
        .search-input::placeholder { color: #a89a9f; font-weight: 500; }
        .search-btn {
          border: none;
          background: linear-gradient(135deg, #64172f, #4a0f23);
          color: #fff;
          padding: 0 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background 0.2s ease;
          flex: 0 0 auto;
        }
        .search-btn:hover { background: linear-gradient(135deg, #7a1c3a, #5a1229); }
        .search-btn:active { transform: scale(0.96); }

        /* Dropdown results */
        .search-results {
          position: absolute;
          top: calc(100% + 8px);
          left: 0;
          right: 0;
          background: #fff;
          border: 1px solid rgba(151, 116, 83, 0.24);
          border-radius: 14px;
          box-shadow: 0 16px 40px rgba(47, 24, 33, 0.16), 0 4px 12px rgba(47, 24, 33, 0.06);
          max-height: 420px;
          overflow-y: auto;
          z-index: 100;
          padding: 6px;
          animation: searchIn 0.18s ease-out;
        }
        @keyframes searchIn {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .search-status {
          padding: 22px;
          text-align: center;
          font-size: 12px;
          color: #8a7d82;
        }
        .search-empty {
          padding: 28px 20px;
          text-align: center;
        }
        .search-empty-icon {
          display: block;
          font-size: 32px;
          margin-bottom: 10px;
          opacity: 0.55;
        }
        .search-empty p {
          margin: 0 0 4px;
          font-size: 14px;
          font-weight: 800;
          color: #4a3c42;
        }
        .search-empty small {
          font-size: 11px;
          color: #8a7d82;
        }
        .search-result-item {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          padding: 8px;
          border: none;
          background: transparent;
          text-align: left;
          border-radius: 10px;
          cursor: pointer;
          transition: background 0.15s ease;
          font-family: inherit;
        }
        .search-result-item:hover { background: #f8f3eb; }
        .search-result-item img,
        .search-result-placeholder {
          width: 46px;
          height: 46px;
          object-fit: cover;
          border-radius: 9px;
          flex: 0 0 46px;
          background: #f4ece3;
        }
        .search-result-placeholder {
          display: grid;
          place-items: center;
          font-size: 22px;
          opacity: 0.6;
        }
        .search-result-info {
          flex: 1 1 auto;
          min-width: 0;
        }
        .search-result-info h4 {
          margin: 0;
          font-size: 13px;
          font-weight: 800;
          color: #30262b;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          line-height: 1.3;
        }
        .search-result-info p {
          margin: 3px 0 0;
          font-size: 12px;
          font-weight: 900;
          color: #64172f;
        }

        /* ============ ACTIONS ============ */
        .actions-wrap {
          display: flex;
          align-items: center;
          gap: 8px;
          flex: 0 0 auto;
          order: 0;
        }

        /* ============ MATTE TRUST PANEL (full row) ============ */
        .trust-panel {
          position: relative;
          isolation: isolate;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex: 1 0 100%;
          order: 100;
          min-width: 0;
          width: 100%;
          min-height: 62px;
          margin: 0;
          padding: 9px 12px 9px 14px;
          overflow: hidden;
          border: 1px solid rgba(151, 116, 83, 0.24);
          border-radius: 16px;
          background: linear-gradient(135deg, rgba(255, 252, 246, 0.98), rgba(238, 226, 209, 0.94));
          box-shadow: 0 7px 22px rgba(86, 59, 43, 0.09), inset 0 1px 0 rgba(255, 255, 255, 0.9);
        }
        .trust-panel::before {
          content: "";
          position: absolute;
          z-index: -1;
          top: -48px;
          right: 16%;
          width: 180px;
          height: 150px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(194, 159, 125, 0.16), transparent 72%);
          pointer-events: none;
        }
        .trust-message { display: flex; align-items: center; gap: 10px; flex: 1 1 auto; min-width: 0; }
        .trust-icon {
          display: grid;
          place-items: center;
          flex: 0 0 39px;
          width: 39px;
          height: 39px;
          border-radius: 13px;
          color: #fffaf3;
          background: linear-gradient(145deg, #7c3545, #4d1c2d);
          box-shadow: 0 5px 12px rgba(91, 37, 52, 0.2);
          font-size: 20px;
          font-weight: 900;
        }
        .trust-copy { display: flex; flex-direction: column; min-width: 0; animation: trustMessageIn 0.55s cubic-bezier(0.2, 0.75, 0.25, 1) both; }
        .trust-eyebrow { margin-bottom: 3px; color: #98765d; font-size: 9px; font-weight: 900; letter-spacing: 0.9px; line-height: 1.1; }
        .trust-title { display: block; overflow: hidden; color: #482332; font-size: 14px; font-weight: 900; line-height: 1.25; text-overflow: ellipsis; white-space: nowrap; }
        .trust-description { margin: 3px 0 0; overflow: hidden; color: #76675d; font-size: 10px; font-weight: 600; line-height: 1.3; text-overflow: ellipsis; white-space: nowrap; }
        .trust-contact { display: flex; align-items: center; flex: 0 0 auto; gap: 7px; }
        .trust-contact-link {
          display: flex;
          align-items: center;
          gap: 6px;
          min-height: 42px;
          padding: 6px 9px;
          border: 1px solid rgba(125, 89, 66, 0.16);
          border-radius: 12px;
          background: rgba(255, 255, 255, 0.68);
          color: #5b2938;
          text-decoration: none;
          transition: transform 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
        }
        .trust-contact-link:hover { transform: translateY(-2px); background: #fff; box-shadow: 0 5px 12px rgba(86, 59, 43, 0.1); }
        .trust-contact-link svg { width: 17px; height: 17px; flex: 0 0 17px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
        .trust-contact-link span { display: flex; flex-direction: column; gap: 2px; line-height: 1.05; white-space: nowrap; }
        .trust-contact-link small { color: #947b6c; font-size: 8px; font-weight: 800; }
        .trust-contact-link strong { color: #4b2634; font-size: 10px; font-weight: 900; }
        .whatsapp-link { border-color: rgba(73, 131, 86, 0.22); color: #39724a; }
        .whatsapp-link strong { color: #326b43; }
        @keyframes trustMessageIn { from { opacity: 0; transform: translateY(9px); } to { opacity: 1; transform: translateY(0); } }

        /* ============ ICON BUTTONS ============ */
        .icon-btn { transition: all 0.3s ease; }
        .animated-btn { animation: iconPulse 2.5s infinite; }
        .icon-btn.is-hovered { background: linear-gradient(135deg, #f8f7f7, #f8f7f7) !important; color: #64172f !important; animation: iconPop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) forwards, iconPulseHover 1.5s infinite 0.4s; }
        .icon-btn.is-hovered svg { animation: iconWiggle 0.5s ease-in-out infinite; }
        .icon-btn:active { transform: scale(0.9); }

        @keyframes iconPulse { 0% { box-shadow: 0 0 0 0 rgba(84, 17, 38, 0.15); } 50% { box-shadow: 0 0 0 8px rgba(84, 17, 38, 0); } 100% { box-shadow: 0 0 0 0 rgba(84, 17, 38, 0); } }
        @keyframes iconPop { 0% { transform: scale(1); } 50% { transform: scale(1.15) translateY(-3px); } 100% { transform: scale(1) translateY(-2px); } }
        @keyframes iconPulseHover { 0% { box-shadow: 0 0 0 0 rgba(84, 17, 38, 0.4); } 50% { box-shadow: 0 0 0 12px rgba(84, 17, 38, 0); } 100% { box-shadow: 0 0 0 0 rgba(84, 17, 38, 0); } }
        @keyframes iconWiggle { 0%, 100% { transform: rotate(0deg); } 25% { transform: rotate(-10deg); } 75% { transform: rotate(10deg); } }

        .cart-count { position: absolute; top: -5px; right: -5px; min-width: 20px; height: 20px; padding: 0 5px; display: flex; align-items: center; justify-content: center; border-radius: 999px; background: linear-gradient(135deg, #64172f, #3f0d20); color: #fff; border: 2px solid #fff; font-size: 10px; font-weight: 900; line-height: 1; pointer-events: none; box-shadow: 0 4px 10px rgba(84, 17, 38, 0.32); animation: badgePop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) forwards, badgePulse 2s infinite 1s; }
        @keyframes badgePop { 0% { transform: scale(0); } 100% { transform: scale(1); } }
        @keyframes badgePulse { 0% { box-shadow: 0 0 0 0 rgba(84, 17, 38, 0.5); } 50% { box-shadow: 0 0 0 6px rgba(84, 17, 38, 0); } 100% { box-shadow: 0 0 0 0 rgba(84, 17, 38, 0); } }

        /* ============ RESPONSIVE ============ */
        @media (max-width: 1100px) {
          .search-wrap { flex-basis: 260px; }
          .trust-panel { gap: 8px; padding-left: 10px; }
          .trust-contact { gap: 5px; }
          .trust-contact-link { padding: 6px 7px; }
        }
        @media (max-width: 920px) {
          /* Mobile order: Logo(0) | Actions(2) | Search(3, full-width) | Trust(4, full-width) */
          .actions-wrap { order: 2; }
          .search-wrap { order: 3; flex: 1 0 100%; }
          .trust-panel { order: 4; }
        }
        @media (max-width: 600px) {
          .container { width: calc(100% - 20px); }
          .header-inner { gap: 8px; row-gap: 9px; padding: 9px 0; }
          .search-box { height: 42px; border-radius: 12px; }
          .category-select { max-width: 105px; padding: 0 24px 0 10px; font-size: 11px; background-position: right 8px center; }
          .search-input { font-size: 12.5px; padding: 0 10px; }
          .search-btn { padding: 0 12px; }
          .search-results { max-height: 360px; }
          .trust-panel { min-height: 0; flex-direction: column; align-items: stretch; gap: 8px; padding: 9px; border-radius: 15px; }
          .trust-message { gap: 9px; }
          .trust-icon { flex-basis: 34px; width: 34px; height: 34px; border-radius: 11px; font-size: 18px; }
          .trust-eyebrow { font-size: 8px; margin-bottom: 2px; }
          .trust-title { font-size: 13px; }
          .trust-description { font-size: 9px; white-space: normal; }
          .trust-contact { display: grid; grid-template-columns: 1fr 1fr; width: 100%; gap: 7px; }
          .trust-contact-link { justify-content: center; min-height: 38px; padding: 5px 7px; }
          .trust-contact-link svg { width: 15px; height: 15px; flex-basis: 15px; }
          .trust-contact-link strong { font-size: 9px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .trust-copy, .animated-btn, .cart-count, .search-results { animation: none !important; }
          .trust-contact-link, .header, .search-box { transition: none !important; }
        }
      `}</style>

      <style jsx global>{`
        html { min-height: 100%; background: #f2ece3; }
        body {
          min-height: 100vh;
          color: #30262b;
          background-color: #f2ece3 !important;
          background-image:
            radial-gradient(ellipse at 8% 2%, rgba(210, 185, 151, 0.22), transparent 40%),
            radial-gradient(ellipse at 92% 16%, rgba(181, 143, 147, 0.12), transparent 37%),
            linear-gradient(135deg, #f6f1e9 0%, #eee6da 52%, #f7f2ea 100%) !important;
          background-attachment: fixed;
        }
        main.page, .loading-page, .not-found { background: transparent !important; }
        ::selection { color: #fff; background: #743447; }
        @media (max-width: 700px) { body { background-attachment: scroll; } }
      `}</style>
    </>
  );
}