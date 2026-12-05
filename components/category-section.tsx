"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import type { Category } from "../types/category";
import type { Product } from "../types/product";
import ProductGrid from "./products/product-grid";

type CategorySectionProps = {
  category: Category;
  products: Product[];
};

export default function CategorySection({
  category,
  products,
}: CategorySectionProps) {
  const categoryProducts = products.filter(
    (product) => product.categoryId === category.id
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(true);
  const [itemsPerView, setItemsPerView] = useState(4);
  const [isMobile, setIsMobile] = useState(false);

  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const dragStartXRef = useRef(0);
  const hasDraggedRef = useRef(false);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 768;
      setItemsPerView(mobile ? 2 : 4);
      setIsMobile(mobile || window.matchMedia("(pointer: coarse)").matches);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const shouldSlide = categoryProducts.length > itemsPerView;

  // ✅ FIX #5: fewer products → items fill the row properly
  const effectiveItemsPerView = Math.min(
    itemsPerView,
    Math.max(categoryProducts.length, 1)
  );

  const displayProducts = shouldSlide
    ? [...categoryProducts, ...categoryProducts.slice(0, itemsPerView)]
    : categoryProducts;

  // ✅ FIX #1: Reset currentIndex when shouldSlide becomes false (THE KEY FIX)
  useEffect(() => {
    if (!shouldSlide && currentIndex !== 0) {
      setIsTransitioning(false);
      setCurrentIndex(0);
    }
  }, [shouldSlide, currentIndex]);

  // ✅ FIX #1b: Also reset if currentIndex goes out of bounds from itemsPerView change
  useEffect(() => {
    if (shouldSlide && currentIndex > categoryProducts.length) {
      setIsTransitioning(false);
      setCurrentIndex(0);
    }
  }, [currentIndex, categoryProducts.length, shouldSlide]);

  // Auto-slide
  useEffect(() => {
    if (!shouldSlide || isDragging) return;
    const interval = setInterval(() => {
      setIsTransitioning(true);
      // ✅ FIX #6: guard against overflow
      setCurrentIndex((prev) =>
        prev >= categoryProducts.length ? prev : prev + 1
      );
    }, 6000);
    return () => clearInterval(interval);
  }, [shouldSlide, currentIndex, isDragging, categoryProducts.length]);

  // Infinite loop reset
  useEffect(() => {
    if (!shouldSlide) return;
    if (currentIndex >= categoryProducts.length) {
      const timeout = setTimeout(() => {
        setIsTransitioning(false);
        setCurrentIndex(0);
      }, 800);
      return () => clearTimeout(timeout);
    }
  }, [currentIndex, categoryProducts.length, shouldSlide]);

  useEffect(() => {
    if (!isTransitioning) {
      const raf = requestAnimationFrame(() => setIsTransitioning(true));
      return () => cancelAnimationFrame(raf);
    }
  }, [isTransitioning]);

  const handleNext = useCallback(() => {
    if (currentIndex < categoryProducts.length) {
      setIsTransitioning(true);
      setCurrentIndex((prev) => prev + 1);
    }
  }, [currentIndex, categoryProducts.length]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setIsTransitioning(true);
      setCurrentIndex((prev) => prev - 1);
    }
  }, [currentIndex]);

  // ✅ FIX #2, #4: Reset hasDraggedRef on ALL pointerdowns (not just touch)
  const handlePointerDown = (e: React.PointerEvent) => {
    hasDraggedRef.current = false;
    setDragOffset(0);

    if (e.pointerType !== "touch") return;
    setIsDragging(true);
    dragStartXRef.current = e.clientX;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || e.pointerType !== "touch") return;
    const delta = e.clientX - dragStartXRef.current;
    if (Math.abs(delta) > 10) hasDraggedRef.current = true;
    if (hasDraggedRef.current) setDragOffset(delta);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDragging || e.pointerType !== "touch") return;
    setIsDragging(false);
    const threshold = 50;
    if (hasDraggedRef.current) {
      if (dragOffset < -threshold) handleNext();
      else if (dragOffset > threshold) handlePrev();
    }
    setDragOffset(0);
  };

  // ✅ FIX #3: pointercancel should NOT trigger swipe
  const handlePointerCancel = () => {
    if (!isDragging) return;
    setIsDragging(false);
    setDragOffset(0);
    hasDraggedRef.current = false;
  };

  // ✅ FIX #7: Reset hasDraggedRef after blocking, so next click works
  const handleClickCapture = (e: React.MouseEvent) => {
    if (hasDraggedRef.current) {
      e.preventDefault();
      e.stopPropagation();
      hasDraggedRef.current = false;
    }
  };

  if (!category.isActive || categoryProducts.length === 0) {
    return null;
  }

  const trackStyle = isDragging
    ? {
        transform: `translateX(calc(-${currentIndex * (100 / effectiveItemsPerView)}% + ${dragOffset}px))`,
        transition: "none",
      }
    : {
        transform: `translateX(-${currentIndex * (100 / effectiveItemsPerView)}%)`,
        transition: isTransitioning
          ? "transform 0.8s cubic-bezier(0.25, 1, 0.5, 1)"
          : "none",
      };

  return (
    <section
      className="section"
      style={{ "--items-per-view": effectiveItemsPerView } as React.CSSProperties}
    >
      {/* ============ SECTION HEADER ============ */}
      <div className="section-head">
        <div className="section-head-left">
          <div className="title-row">
            <span className="title-icon">✨</span>
            <h2 className="section-title">{category.name}</h2>
            <span className="title-count">{categoryProducts.length}+</span>
          </div>
          {category.description && (
            <p className="section-text">{category.description}</p>
          )}
        </div>

        <span className="connecting-line" />

        <Link href={`/category/${category.slug}`} className="see-all">
          <span>সবগুলো দেখুন</span>
          <span className="see-all-arrow">→</span>
        </Link>
      </div>

      {/* ============ PRODUCT SLIDER ============ */}
      <div className="slider-wrapper">
        {!isMobile && shouldSlide && (
          <button
            className={`slider-nav-btn left ${currentIndex === 0 ? "disabled" : ""}`}
            onClick={handlePrev}
            aria-label="Previous"
          >
            <svg
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
        )}

        <div
          className="slider-viewport"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onClickCapture={handleClickCapture}
          onDragStart={(e) => e.preventDefault()}
        >
          <div className="slider-track" style={trackStyle}>
            {displayProducts.map((product, index) => (
              <div className="slide-item" key={`${product.id}-${index}`}>
                <ProductGrid products={[product]} />
              </div>
            ))}
          </div>
        </div>

        {!isMobile && shouldSlide && (
          <button
            className="slider-nav-btn right"
            onClick={handleNext}
            aria-label="Next"
          >
            <svg
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
        )}
      </div>

      <style jsx>{`
        .section {
          padding: 34px 0;
          position: relative;
          overflow: visible;
        }

        /* ============ HEADER ============ */
        .section-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          margin-bottom: 22px;
          position: relative;
          padding-left: 16px;
        }

        .section-head::before {
          content: "";
          position: absolute;
          left: 0;
          top: 50%;
          transform: translateY(-50%);
          width: 4px;
          height: 40px;
          border-radius: 4px;
          background: linear-gradient(180deg, #64172f 0%, #64172f 100%);
          box-shadow: 0 4px 12px rgba(84, 17, 38, 0.3);
        }

        .section-head-left { min-width: 0; flex: 0 0 auto; }
        .title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .title-icon {
          font-size: 18px;
          line-height: 1;
          animation: sparkle 3s ease-in-out infinite;
          display: inline-block;
        }
        @keyframes sparkle {
          0%, 100% { transform: scale(1) rotate(0deg); opacity: 1; }
          50% { transform: scale(1.15) rotate(-8deg); opacity: 0.85; }
        }

        .section-title {
          margin: 0;
          font-size: 28px;
          letter-spacing: -0.8px;
          color: #241d22;
          font-weight: 900;
          text-transform: capitalize;
          line-height: 1.15;
          background: linear-gradient(135deg, #241d22 0%, #6b3d55 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }

        .title-count {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 3px 9px;
          border-radius: 10px;
          background: linear-gradient(135deg, #f8f7f7, #f8f7f7);
          color: #64172f;
          font-size: 11px;
          font-weight: 900;
          letter-spacing: 0.3px;
          line-height: 1;
          box-shadow: inset 0 0 0 1px rgba(84, 17, 38, 0.1);
        }

        .section-text {
          margin: 8px 0 0;
          color: #88757d;
          font-size: 13px;
          line-height: 1.65;
          max-width: 600px;
        }

        .connecting-line {
          flex: 1;
          height: 2px;
          min-width: 24px;
          position: relative;
          background-image: linear-gradient(
            to right,
            rgba(84, 17, 38, 0.35) 50%,
            transparent 50%
          );
          background-size: 10px 2px;
          background-repeat: repeat-x;
          background-position: 0 center;
          margin: 0 4px;
          animation: lineFlow 2s linear infinite;
        }
        .connecting-line::before {
          content: "";
          position: absolute;
          left: -4px;
          top: 50%;
          transform: translateY(-50%);
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #64172f;
          box-shadow: 0 0 0 3px rgba(84, 17, 38, 0.15);
        }
        @keyframes lineFlow {
          from { background-position: 0 center; }
          to { background-position: 20px center; }
        }

        .see-all {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 11px 20px;
          border-radius: 24px;
          text-decoration: none;
          color: #ffffff;
          background: linear-gradient(135deg, #64172f, #64172f);
          border: 1px solid #64172f;
          font-size: 12.5px;
          font-weight: 900;
          white-space: nowrap;
          flex-shrink: 0;
          box-shadow:
            0 8px 20px rgba(84, 17, 38, 0.28),
            inset 0 1px 0 rgba(255, 255, 255, 0.15);
          transition:
            transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1),
            box-shadow 0.3s ease;
          animation: btnSoftPulse 3s ease-in-out infinite;
        }
        @keyframes btnSoftPulse {
          0%, 100% {
            box-shadow:
              0 8px 20px rgba(84, 17, 38, 0.28),
              inset 0 1px 0 rgba(255, 255, 255, 0.15);
          }
          50% {
            box-shadow:
              0 10px 24px rgba(84, 17, 38, 0.4),
              0 0 0 4px rgba(84, 17, 38, 0.08),
              inset 0 1px 0 rgba(255, 255, 255, 0.15);
          }
        }
        .see-all:hover {
          animation: none;
          transform: translateY(-3px) !important;
          box-shadow:
            0 14px 28px rgba(84, 17, 38, 0.4),
            inset 0 1px 0 rgba(255, 255, 255, 0.2) !important;
        }

        /* ============ SLIDER NAVIGATION ARROWS ============ */
        .slider-wrapper {
          position: relative;
          padding: 0 10px;
        }

        .slider-nav-btn {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          z-index: 20;
          background: transparent;
          border: none;
          box-shadow: none;
          color: #64172f;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 10px;
          transition: all 0.2s ease;
        }
        .slider-nav-btn:hover:not(.disabled) {
          transform: translateY(-50%) scale(1.2);
          color: #3a0a18;
        }
        .slider-nav-btn.disabled {
          opacity: 0.2;
          cursor: not-allowed;
        }
        .slider-nav-btn.left { left: -35px; }
        .slider-nav-btn.right { right: -35px; }
        .slider-nav-btn svg { stroke-width: 2.5; }

        /* ============ SLIDER TRACK ============ */
        .slider-viewport {
          overflow: hidden;
          width: 100%;
          padding: 10px 0;
          touch-action: pan-y;
        }

        .slider-track {
          display: flex;
          width: 100%;
          will-change: transform;
        }

        .slide-item {
          flex: 0 0 calc(100% / var(--items-per-view));
          padding: 0 8px;
          box-sizing: border-box;
          min-width: 0;
        }

        .slide-item :global(img) {
          pointer-events: none;
          user-select: none;
          -webkit-user-drag: none;
        }

        .slide-item > :global(div) {
          display: grid !important;
          grid-template-columns: 1fr !important;
          width: 100% !important;
          max-width: 100% !important;
          gap: 0 !important;
        }

        /* Hide favorites in slider */
        .slide-item :global(.favorite-btn),
        .slide-item :global(.wishlist-btn),
        .slide-item :global(button[aria-label*="Favorite"]),
        .slide-item :global(button[aria-label*="Wishlist"]) {
          display: none !important;
        }

        /* ============ RESPONSIVE ============ */
        @media (max-width: 768px) {
          .section { padding: 22px 0; }
          .section-head { padding-left: 10px; margin-bottom: 14px; }
          .section-head::before { width: 3px; height: 28px; }
          .section-title { font-size: 20px; }
          .title-icon { font-size: 14px; }
          .title-count { font-size: 9.5px; padding: 2px 6px; }
          .section-text { font-size: 11px; margin-top: 4px; }
          .connecting-line { min-width: 10px; }
          .connecting-line::before { width: 5px; height: 5px; }
          
          /* স্লাইডারকে মোবাইলে সামান্য ছোট এবং সেন্টার করার জন্য প্যাডিং */
          .slide-item { padding: 0 5px; }
          .slider-nav-btn { display: none !important; }
          
          /* ✅ FIX: Adds breathing space to shrink the overall slider width */
          .slider-wrapper { padding: 0 12px; } 
        }
      `}</style>
    </section>
  );
}