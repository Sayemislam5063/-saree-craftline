"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "../cart/cart-provider";
import CartDrawer from "../cart/cart-drawer";
import { supabase } from "../../lib/supabase/supabase-client";

/* ✨ Shared inline style for all icon boxes */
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

export default function Header() {
  const { totalProducts } = useCart();
  const [cartOpen, setCartOpen] = useState(false);
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const lastScrollY = useRef(0);
  const router = useRouter();

  // ✨ সার্চ এবং ক্যাটাগরি স্টেট
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [categories, setCategories] = useState<{ slug: string; name: string }[]>([]);

  // ✨ হোভার অ্যানিমেশনের জন্য স্টেট (Link-এ কাজ করার জন্য)
  const [hovered, setHovered] = useState<null | "track" | "fav" | "cart" | "logo" | "search">(null);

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

  useEffect(() => {
    // ক্যাটাগরিগুলো লোড করা হচ্ছে
    const loadCategories = async () => {
      const { data } = await supabase
        .from("categories")
        .select("slug, name")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });
      if (data) setCategories(data);
    };
    loadCategories();
  }, []);

  // ✨ সার্চ সাবমিট
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.append("q", searchQuery.trim());
    if (selectedCategory) params.append("category", selectedCategory);
    router.push(`/all-products?${params.toString()}`);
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
              transition: "transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s ease",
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
                filter: hovered === "logo" ? "drop-shadow(0 6px 12px rgba(84, 17, 38, 0.18))" : "none",
              }}
            />

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                gap: "5px",
              }}
            >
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

              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  color: "#806d74",
                  whiteSpace: "nowrap",
                  lineHeight: "1",
                }}
              >
                সঠিক পণ্য, ন্যায্য দাম
              </span>
            </div>
          </Link>

          {/* ============ SEARCH BAR ============ */}
          <form className="search-bar-container" onSubmit={handleSearch}>
            <input
              type="text"
              placeholder="Search for products"
              aria-label="Search products"
              className="search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            
            <div className="search-divider" />

            <select
              className="category-select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="">SELECT CATEGORY</option>
              {categories.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>

            <button 
              type="submit" 
              className="search-submit-btn" 
              aria-label="Search"
              onMouseEnter={() => setHovered("search")}
              onMouseLeave={() => setHovered(null)}
              style={{
                transform: hovered === "search" ? "scale(1.08) translateY(-1px)" : "scale(1)",
                background: hovered === "search" ? "#64172f" : "#3f0d20",
                boxShadow: hovered === "search" ? "0 4px 12px rgba(84, 17, 38, 0.3)" : "none",
                transition: "all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)"
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.35-4.35" />
              </svg>
            </button>
          </form>

          {/* ============ ACTIONS ============ */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              flex: "0 0 auto",
            }}
          >
            {/* Track Order Icon */}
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

            {/* Favorites */}
            <Link
              href="/favorites"
              aria-label="Favorites"
              className={`icon-btn animated-btn ${hovered === "fav" ? "is-hovered" : ""}`}
              style={iconBoxStyle}
              onMouseEnter={() => setHovered("fav")}
              onMouseLeave={() => setHovered(null)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
            </Link>

            {/* Cart */}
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
        </div>
      </header>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
      />

      <style jsx>{`
        .header { position: sticky; top: 0; z-index: 50; width: 100%; background: rgba(255, 255, 255, 0.96); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border-bottom: 1px solid rgba(93, 67, 77, 0.08); box-shadow: 0 4px 20px rgba(83, 53, 66, 0.04); transform: translateY(0); opacity: 1; transition: transform .24s ease, opacity .2s ease; }
        .header.is-hidden { transform: translateY(-105%); opacity: 0; pointer-events: none; }
        .container { width: min(1240px, calc(100% - 32px)); margin: 0 auto; }
        .header-inner { min-height: 84px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }

        /* ============ SEARCH BAR STYLES ============ */
        .search-bar-container {
          display: flex;
          align-items: center;
          flex: 1;
          max-width: 650px;
          height: 48px;
          background: #fff;
          border: 1px solid #e5dfe1;
          border-radius: 999px;
          padding: 4px;
          margin: 0 20px;
          transition: border-color 0.3s ease, box-shadow 0.3s ease;
        }
        .search-bar-container:focus-within {
          border-color: #64172f;
          box-shadow: 0 0 0 3px rgba(84, 17, 38, 0.1);
        }
        .search-input {
          flex: 1;
          height: 100%;
          border: none;
          background: transparent;
          outline: none;
          padding: 0 20px;
          font-size: 14px;
          color: #30262b;
        }
        .search-input::placeholder {
          color: #b9a9b2;
        }
        .search-divider {
          width: 1px;
          height: 24px;
          background: #e5dfe1;
        }
        .category-select {
          height: 100%;
          border: none;
          background: transparent;
          outline: none;
          padding: 0 15px;
          font-size: 12px;
          font-weight: 700;
          color: #6b5b63;
          cursor: pointer;
          max-width: 180px;
          appearance: none;
          -webkit-appearance: none;
          -moz-appearance: none;
          background-image: url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%236b5b63%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E");
          background-repeat: no-repeat;
          background-position: right 10px center;
          background-size: 8px;
          padding-right: 25px;
        }
        .search-submit-btn {
          width: 40px;
          height: 40px;
          flex-shrink: 0;
          border: none;
          border-radius: 50%;
          background: #3f0d20;
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }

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

        /* CART BADGE ANIMATION */
        .cart-count { position: absolute; top: -5px; right: -5px; min-width: 20px; height: 20px; padding: 0 5px; display: flex; align-items: center; justify-content: center; border-radius: 999px; background: linear-gradient(135deg, #64172f, #3f0d20); color: #fff; border: 2px solid #fff; font-size: 10px; font-weight: 900; line-height: 1; pointer-events: none; box-shadow: 0 4px 10px rgba(84, 17, 38, 0.32); animation: badgePop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) forwards, badgePulse 2s infinite 1s; }
        @keyframes badgePop { 0% { transform: scale(0); } 100% { transform: scale(1); } }
        @keyframes badgePulse { 0% { box-shadow: 0 0 0 0 rgba(84, 17, 38, 0.5); } 50% { box-shadow: 0 0 0 6px rgba(84, 17, 38, 0); } 100% { box-shadow: 0 0 0 0 rgba(84, 17, 38, 0); } }

        /* ============ RESPONSIVE ============ */
        @media (max-width: 1024px) { 
          .header-inner { min-height: 76px; gap: 14px; } 
          .search-bar-container { margin: 0 10px; max-width: 400px; }
          .category-select { max-width: 120px; font-size: 11px; }
        }
        
        @media (max-width: 800px) { 
          .header-inner { flex-wrap: wrap; padding: 12px 0; min-height: auto; row-gap: 10px; } 
          .search-bar-container { order: 3; margin: 0; max-width: 100%; width: 100%; flex-basis: 100%; }
        }

        /* ✨ মোবাইলের জন্য ফিক্স (এখানে display: none রিমুভ করা হয়েছে) */
        @media (max-width: 600px) { 
          .container { width: calc(100% - 20px); } 
          .header-inner { min-height: 60px; gap: 6px; } 
          .search-bar-container { height: 44px; padding: 3px; }
          .search-input { padding: 0 10px; font-size: 12px; }
          
          /* ড্রপডাউন এখন মোবাইলে দেখা যাবে */
          .search-divider { display: block; height: 18px; }
          .category-select { 
            display: block; 
            max-width: 105px; /* মোবাইলে ফিট হওয়ার জন্য সাইজ ছোট করা হয়েছে */
            font-size: 10px; 
            padding: 0 15px 0 5px; 
            background-position: right 5px center; 
            background-size: 7px;
          }
          
          /* সার্চ বাটনটি একটু ছোট করা হয়েছে */
          .search-submit-btn { width: 34px; height: 34px; }
          .search-submit-btn svg { width: 16px; height: 16px; }
        }
      `}</style>
    </>
  );
}