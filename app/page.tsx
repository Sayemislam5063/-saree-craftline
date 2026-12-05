"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "../components/cart/cart-provider";
import CategorySlider from "../components/categories/category-slider";
import CategorySection from "../components/category-section";
import { supabase } from "../lib/supabase/supabase-client";
import { getOptimizedCloudinaryUrl } from "../lib/cloudinary/url";
import { subscribeToSynchronizedSliderTicks } from "../lib/slider-clock";

type HomeCategory = {
  id: string; name: string; slug: string; description: string; imageUrl: string; isActive: boolean;
};
type HomeProduct = {
  id: string; name: string; slug: string; description: string; categoryId: string; categoryName: string;
  images: { url: string; isThumbnail: boolean; alt: string; }[];
  price_type: string;
  pricing: { withoutBlouse: number; withBlouse: number; discountPrice?: number; };
  stock: number; isActive: boolean; isBestSelling: boolean; isFreeDelivery: boolean;
  showOnHomeSlider: boolean;
  averageRating?: number; reviewCount?: number;
};

const BUTTON_TRANSITION =
  "transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.2s ease, color 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease";

export default function HomePage() {
  const router = useRouter();
  const { addToCart } = useCart();
  const [categories, setCategories] = useState<HomeCategory[]>([]);
  const [products, setProducts] = useState<HomeProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [current3DIndex, setCurrent3DIndex] = useState(0);

  const [hovered, setHovered] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);

  const [isDragging, setIsDragging] = useState(false);
  const dragStartXRef = useRef(0);
  const hasDraggedRef = useRef(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("saree-craftline-favorites");
      const parsed = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed)) setFavoriteIds(parsed);
    } catch (error) {
      console.error("Favorite load error:", error);
    }
  }, []);

  useEffect(() => {
    async function loadHomepageData() {
      setLoading(true);
      const [categoriesResult, productsResult] = await Promise.all([
        supabase.from("categories").select("id, name, slug, image_url, is_active").eq("is_active", true),
        supabase.from("products").select(`
          id, name, description, category_id, stock_quantity, price_type,
          without_blouse_price, discount_without_blouse_price, with_blouse_price, discount_with_blouse_price,
          single_price, single_discount_price, images, thumbnail_index, is_active, is_free_delivery,
          show_on_home_slider, categories ( id, name, slug )
        `).eq("is_active", true).order("created_at", { ascending: false }),
      ]);

      const loadedCategories = (categoriesResult.data ?? []).map((category: any) => ({
        id: category.id, name: category.name, slug: category.slug, description: "", imageUrl: getOptimizedCloudinaryUrl(category.image_url ?? "", 480), isActive: category.is_active ?? true,
      }));

      let loadedProducts: HomeProduct[] = (productsResult.data ?? []).map((product: any) => {
        const category = Array.isArray(product.categories) ? product.categories[0] ?? null : product.categories ?? null;
        const rawImages = Array.isArray(product.images) ? product.images : [];
        const imageUrls = rawImages.filter((image: unknown): image is string => typeof image === "string");
        const isSingle = product.price_type === "single";

        return {
          id: product.id, name: product.name, slug: product.id, description: product.description ?? "",
          price_type: product.price_type,
          categoryId: product.category_id ?? "", categoryName: category?.name ?? "",
          images: imageUrls.map((url: string, index: number) => ({ url: getOptimizedCloudinaryUrl(url, 900), isThumbnail: index === Number(product.thumbnail_index ?? 0), alt: `${product.name} ${index + 1}` })),
          pricing: {
            withoutBlouse: isSingle ? Number(product.single_price ?? 0) : Number(product.without_blouse_price ?? 0),
            withBlouse: isSingle ? Number(product.single_price ?? 0) : Number(product.with_blouse_price ?? 0),
            discountPrice: isSingle ? (product.single_discount_price ?? undefined) : (product.discount_without_blouse_price ?? undefined),
          },
          stock: Number(product.stock_quantity ?? 0), isActive: product.is_active ?? true, isBestSelling: false, isFreeDelivery: Boolean(product.is_free_delivery),
          showOnHomeSlider: Boolean(product.show_on_home_slider),
        };
      });

      const featuredProductIds = loadedProducts
        .filter((product) => product.showOnHomeSlider)
        .slice(0, 5)
        .map((product) => product.id);
      if (featuredProductIds.length > 0) {
        const reviewsResult = await supabase
          .from("reviews")
          .select("product_id, rating")
          .in("product_id", featuredProductIds);
        const summaries = new Map<string, { total: number; count: number }>();
        for (const review of reviewsResult.data ?? []) {
          const current = summaries.get(review.product_id) ?? { total: 0, count: 0 };
          current.total += Number(review.rating ?? 0);
          current.count += 1;
          summaries.set(review.product_id, current);
        }
        loadedProducts = loadedProducts.map((product) => {
          const summary = summaries.get(product.id);
          return summary
            ? { ...product, averageRating: summary.total / summary.count, reviewCount: summary.count }
            : product;
        });
      }

      setCategories(loadedCategories);
      setProducts(loadedProducts);
      setLoading(false);
    }
    loadHomepageData();
  }, []);

  const topProductsFor3D = products.filter((product) => product.showOnHomeSlider).slice(0, 5);

  useEffect(() => {
    if (topProductsFor3D.length > 0 && current3DIndex >= topProductsFor3D.length) {
      setCurrent3DIndex(0);
    }
  }, [topProductsFor3D.length, current3DIndex]);

  useEffect(() => {
    if (topProductsFor3D.length <= 1) return;
    return subscribeToSynchronizedSliderTicks(() => {
      setCurrent3DIndex((prev) => (prev + 1) % topProductsFor3D.length);
    });
  }, [topProductsFor3D.length]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const target = e.target as HTMLElement;
    if (target.closest("button, a, input, select, textarea")) return;

    setIsDragging(true);
    dragStartXRef.current = e.clientX;
    hasDraggedRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const delta = e.clientX - dragStartXRef.current;
    if (Math.abs(delta) > 10) {
      hasDraggedRef.current = true;
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDragging) return;
    setIsDragging(false);

    if (hasDraggedRef.current && typeof e.clientX === "number" && Number.isFinite(e.clientX)) {
      const delta = e.clientX - dragStartXRef.current;
      if (delta > 50) {
        setCurrent3DIndex((prev) => (prev - 1 + topProductsFor3D.length) % topProductsFor3D.length);
      } else if (delta < -50) {
        setCurrent3DIndex((prev) => (prev + 1) % topProductsFor3D.length);
      }
    }
  };

  const handlePointerCancel = () => {
    if (!isDragging) return;
    setIsDragging(false);
  };

  const handleClickCapture = (e: React.MouseEvent) => {
    if (hasDraggedRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  function handleCardClick(index: number, position: string, productId: string) {
    if (position === "active") router.push(`/products/${productId}`);
    else setCurrent3DIndex(index);
  }

  const getDotStyle = (idx: number): React.CSSProperties => {
    const isActive = idx === current3DIndex;
    const isHovered = hovered === `dot-${idx}`;
    return {
      width: isActive ? "28px" : "8px",
      height: "8px",
      borderRadius: "999px",
      border: "none",
      padding: 0,
      cursor: "pointer",
      background: isActive
        ? "linear-gradient(90deg, #64172f 0%, #a03860 100%)"
        : isHovered
        ? "#8b5c6f"
        : "#e2d6dc",
      transform: isHovered && !isActive ? "scale(1.3)" : "scale(1)",
      transition:
        "transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.3s ease, width 0.45s cubic-bezier(0.19, 1, 0.22, 1), box-shadow 0.3s ease",
      boxShadow: isActive
        ? "0 3px 10px rgba(100, 23, 47, 0.35)"
        : isHovered
        ? "0 3px 8px rgba(139, 92, 111, 0.3)"
        : "none",
    };
  };

  if (loading) return <main className="site"><div style={{ minHeight: "70vh", display: "grid", placeItems: "center" }}>Products loading...</div></main>;

  return (
    <main className="site">
      {topProductsFor3D.length > 0 && (
        <section className="section homepage-featured-slider" style={{ paddingTop: 12, paddingBottom: 0 }}>
          <div className="container">
            <div
              className="slider-3d-wrapper"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerCancel}
              onClickCapture={handleClickCapture}
              onDragStart={(e) => e.preventDefault()}
            >
              <div className="slider-3d-container">
                {topProductsFor3D.map((product, index) => {
                  let position = "hidden";
                  if (index === current3DIndex) position = "active";
                  else if (index === (current3DIndex - 1 + topProductsFor3D.length) % topProductsFor3D.length) position = "prev";
                  else if (index === (current3DIndex + 1) % topProductsFor3D.length) position = "next";
                  else if (index === (current3DIndex - 2 + topProductsFor3D.length) % topProductsFor3D.length) position = "far-prev";
                  else if (index === (current3DIndex + 2) % topProductsFor3D.length) position = "far-next";
                  else return null;

                  const imageUrl = product.images.find((img) => img.isThumbnail)?.url || product.images[0]?.url || "";
                  const price = product.pricing.discountPrice || product.pricing.withoutBlouse;
                  const badge = product.isBestSelling ? "Best Seller" : index === 0 ? "Featured" : index === 1 ? "Trending" : "New";

                  return (
                    <div
                      key={product.id}
                      className={`slider-3d-card ${position}`}
                      onClick={() => handleCardClick(index, position, product.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          handleCardClick(index, position, product.id);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      aria-label={`${product.name}, ৳ ${price.toLocaleString("bn-BD")}`}
                      onMouseEnter={() => setHovered(`card-${index}`)}
                      onMouseLeave={() => setHovered(null)}
                    >
                      <div className="slider-3d-image-wrap">
                        {imageUrl ? <img src={imageUrl} alt={product.name} draggable={false} /> : <div className="slider-no-image">👗</div>}
                        <span className="slider-product-badge">✦ {badge}</span>
                        <span className="slider-image-sheen" aria-hidden="true" />
                      </div>
                      <div className="slider-3d-info">
                        <h4>{product.name}</h4>
                        <div className="slider-rating" aria-label={product.reviewCount ? `Rated ${product.averageRating?.toFixed(1)} from ${product.reviewCount} reviews` : "No reviews yet"}>
                          <span className="slider-stars">{Array.from({ length: 5 }, (_, star) => <i className={star < Math.round(product.averageRating ?? 0) ? "filled" : ""} key={star}>★</i>)}</span>
                          <small>{product.reviewCount ? `${product.averageRating?.toFixed(1)} · ${product.reviewCount} Reviews` : "নতুন কালেকশন"}</small>
                        </div>
                        <p>৳ {price.toLocaleString("bn-BD")}</p>
                        <div className="slider-actions">
                          <button
                            type="button"
                            className="slider-add-to-cart"
                            disabled={product.stock <= 0}
                            onClick={(event) => {
                              event.stopPropagation();
                              addToCart(product, "withoutBlouse", 1);
                            }}
                          >
                            {product.stock <= 0 ? "স্টক নেই" : "🛒 কার্টে যোগ করুন"}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="slider-3d-dots">
                {topProductsFor3D.map((_, idx) => (
                  <button key={idx} onClick={() => setCurrent3DIndex(idx)} onMouseEnter={() => setHovered(`dot-${idx}`)} onMouseLeave={() => setHovered(null)} style={getDotStyle(idx)} aria-label={`Go to slide ${idx + 1}`} />
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <div className="section-head">
            <h2 className="section-title">আমাদের কালেকশন</h2>
            <span className="section-title-underline" />
            <p className="section-text">আপনার পছন্দের শাড়ির ক্যাটাগরি বেছে নিন</p>
          </div>
          <CategorySlider categories={categories} />
        </div>
      </section>

      <div className="container">
        {categories.map((category) => (
          <CategorySection key={category.id} category={category} products={products} />
        ))}
        <div className="all-products-button">
          <Link
            href="/all-products"
            onMouseEnter={() => setHovered("viewAll")}
            onMouseLeave={() => setHovered(null)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              padding: "14px 28px",
              borderRadius: "999px",
              textDecoration: "none",
              color: "#ffffff",
              background: hovered === "viewAll" ? "linear-gradient(135deg, #64172f, #3f0d20)" : "linear-gradient(135deg, #3f0d20, #5e233d)",
              border: "1px solid #5e233d",
              fontSize: "13.5px",
              fontWeight: 900,
              transition: BUTTON_TRANSITION,
              transform: hovered === "viewAll" ? "translateY(-3px) scale(1.04)" : "translateY(0) scale(1)",
              boxShadow: hovered === "viewAll" ? "0 14px 30px rgba(125, 51, 85, 0.4)" : "0 6px 16px rgba(125, 51, 85, 0.18)",
              cursor: "pointer",
            }}
          >
            <span>সব প্রোডাক্ট দেখুন</span>
          </Link>
        </div>
      </div>

      <style jsx>{`
        .site { min-height: 100vh; background: #ffffff; color: #201a1d; font-family: "Inter", sans-serif; }
        .container { width: min(1180px, calc(100% - 32px)); margin: 0 auto; }
        .section { padding: 34px 0; }
        .section-head { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 4px; margin-bottom: 26px; }
        .section-title { margin: 0; font-size: clamp(26px, 3.5vw, 34px); letter-spacing: -0.7px; font-weight: 900; color: #3f0d20; text-align: center; }
        .section-title-underline { display: block; width: 70px; height: 3px; margin-top: 10px; border-radius: 3px; background: linear-gradient(90deg, transparent, #3f0d20, #5e233d, #3f0d20, transparent); }
        .section-text { margin: 8px 0 0; color: #88757d; font-size: 13px; text-align: center; }
        .all-products-button { padding: 24px 0 40px; text-align: center; }

        section.homepage-featured-slider,
        .homepage-featured-slider {
          display: block !important;
          visibility: visible !important;
          opacity: 1 !important;
          width: 100% !important;
        }

        /* ============================================================
           🎬 CINEMATIC BOKEH SHOWCASE
           A luxury editorial slider with ambient aura, premium shadows,
           and blurred bokeh side cards — inspired by high-end fashion.
           ============================================================ */

        .slider-3d-wrapper {
          position: relative;
          height: 640px;
          display: flex !important;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          margin: 0 0 4px;
          perspective: 2000px;
          perspective-origin: center center;
          overflow: hidden;
          width: 100%;
          visibility: visible !important;
          opacity: 1 !important;
          touch-action: pan-y;
          user-select: none;
          -webkit-user-select: none;
          -webkit-tap-highlight-color: transparent;
          cursor: grab;
          background:
            radial-gradient(ellipse 900px 500px at 50% 42%, rgba(100, 23, 47, 0.045) 0%, transparent 65%),
            linear-gradient(180deg, #fefdfd 0%, #ffffff 55%, #fdfbfc 100%);
        }
        .slider-3d-wrapper:active { cursor: grabbing; }

        /* Warm ambient aura behind the active card */
        .slider-3d-wrapper::before {
          content: "";
          position: absolute;
          top: 44%;
          left: 50%;
          width: 560px;
          height: 560px;
          transform: translate(-50%, -50%);
          background:
            radial-gradient(circle, rgba(125, 51, 85, 0.14) 0%, rgba(125, 51, 85, 0.05) 38%, transparent 68%);
          filter: blur(18px);
          z-index: 0;
          pointer-events: none;
        }

        .slider-3d-container {
          position: relative;
          width: 100%;
          height: 510px;
          transform-style: preserve-3d;
          display: flex;
          justify-content: center;
          align-items: center;
          z-index: 1;
        }

        /* ---------------- Card ---------------- */
        .slider-3d-card {
          position: absolute;
          width: clamp(300px, 32vw, 380px);
          height: 490px;
          border-radius: 26px;
          overflow: hidden;
          background: #ffffff;
          cursor: pointer;
          border: 1px solid rgba(229, 223, 225, 0.75);
          box-shadow:
            0 24px 55px -12px rgba(47, 24, 33, 0.16),
            0 8px 22px -8px rgba(47, 24, 33, 0.08);
          transform-origin: center;
          transition:
            transform 1s cubic-bezier(0.19, 1, 0.22, 1),
            box-shadow 0.55s ease,
            opacity 0.75s ease,
            filter 0.75s ease,
            border-color 0.55s ease;
          will-change: transform, opacity, filter;
          backface-visibility: hidden;
        }

        /* Active centerpiece — flat, crisp, glowing */
        .slider-3d-card.active {
          transform: translateX(0) translateZ(0) scale(1);
          z-index: 10;
          opacity: 1;
          filter: none;
          border-color: rgba(100, 23, 47, 0.14);
          box-shadow:
            0 36px 75px -18px rgba(63, 13, 32, 0.28),
            0 16px 40px -12px rgba(63, 13, 32, 0.16),
            0 0 0 1px rgba(255, 255, 255, 0.55) inset;
        }
        .slider-3d-card.active:hover {
          transform: translateX(0) translateZ(0) scale(1.012);
          box-shadow:
            0 44px 85px -18px rgba(63, 13, 32, 0.34),
            0 20px 48px -14px rgba(63, 13, 32, 0.2),
            0 0 0 1px rgba(255, 255, 255, 0.65) inset;
        }

        /* Side cards — soft bokeh out-of-focus */
        .slider-3d-card.prev {
          transform: translateX(-290px) translateZ(-160px) scale(0.7);
          z-index: 5;
          opacity: 0.78;
          filter: blur(1.8px) saturate(0.85) brightness(0.94);
          box-shadow:
            0 18px 40px -14px rgba(47, 24, 33, 0.22),
            0 6px 16px -8px rgba(47, 24, 33, 0.1);
        }
        .slider-3d-card.next {
          transform: translateX(290px) translateZ(-160px) scale(0.7);
          z-index: 5;
          opacity: 0.78;
          filter: blur(1.8px) saturate(0.85) brightness(0.94);
          box-shadow:
            0 18px 40px -14px rgba(47, 24, 33, 0.22),
            0 6px 16px -8px rgba(47, 24, 33, 0.1);
        }

        /* Far cards — ghostly distant hints */
        .slider-3d-card.far-prev {
          transform: translateX(-490px) translateZ(-320px) scale(0.46);
          z-index: 1;
          opacity: 0.32;
          filter: blur(4px) saturate(0.55) brightness(0.9);
          pointer-events: none;
        }
        .slider-3d-card.far-next {
          transform: translateX(490px) translateZ(-320px) scale(0.46);
          z-index: 1;
          opacity: 0.32;
          filter: blur(4px) saturate(0.55) brightness(0.9);
          pointer-events: none;
        }

        /* ---------------- Image ---------------- */
        .slider-3d-image-wrap {
          height: 60%;
          width: 100%;
          position: relative;
          overflow: hidden;
          background: linear-gradient(145deg, #faf7f8 0%, #f2ecee 100%);
        }
        .slider-3d-image-wrap img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: transform 0.7s cubic-bezier(0.19, 1, 0.22, 1);
          pointer-events: none;
          -webkit-user-drag: none;
          user-select: none;
        }
        .slider-3d-card.active:hover .slider-3d-image-wrap img {
          transform: scale(1.04);
        }
        .slider-no-image {
          display: grid;
          width: 100%;
          height: 100%;
          place-items: center;
          font-size: 72px;
          opacity: 0.6;
        }

        /* Subtle diagonal light sheen on active image */
        .slider-image-sheen {
          position: absolute;
          inset: 0;
          background: linear-gradient(120deg,
            transparent 30%,
            rgba(255, 255, 255, 0.18) 45%,
            rgba(255, 255, 255, 0.05) 55%,
            transparent 70%);
          opacity: 0;
          transition: opacity 0.5s ease;
          pointer-events: none;
        }
        .slider-3d-card.active:hover .slider-image-sheen {
          opacity: 1;
        }

        /* Glassmorphic badge */
        .slider-product-badge {
          position: absolute;
          top: 16px;
          left: 16px;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 13px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.92);
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
          color: #64172f;
          border: 1px solid rgba(100, 23, 47, 0.16);
          box-shadow:
            0 4px 14px rgba(84, 17, 38, 0.14),
            0 1px 3px rgba(84, 17, 38, 0.06);
          font-size: 10px;
          font-weight: 850;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        /* ---------------- Info ---------------- */
        .slider-3d-info {
          display: flex;
          height: 40%;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 5px;
          padding: 14px 20px 18px;
          text-align: center;
          background: linear-gradient(180deg, #ffffff 0%, #fcfafb 100%);
          border-top: 1px solid rgba(229, 223, 225, 0.55);
          position: relative;
        }
        .slider-3d-info::before {
          content: "";
          position: absolute;
          top: 0;
          left: 50%;
          transform: translateX(-50%);
          width: 44px;
          height: 2px;
          border-radius: 2px;
          background: linear-gradient(90deg, transparent, #64172f, transparent);
          opacity: 0.6;
        }
        .slider-3d-info h4 {
          max-width: 100%;
          margin: 0;
          color: #281c21;
          font-size: clamp(16px, 1.5vw, 20px);
          font-weight: 850;
          letter-spacing: -0.2px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .slider-3d-info p {
          margin: 2px 0 0;
          color: #64172f;
          font-size: 22px;
          font-weight: 950;
          letter-spacing: -0.4px;
        }
        .slider-rating {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          color: #64172f;
          line-height: 1;
        }
        .slider-stars { display: inline-flex; gap: 1.5px; }
        .slider-stars i { color: #e2d6dc; font-size: 14px; font-style: normal; transition: color 0.3s ease; }
        .slider-stars i.filled { color: #a03860; }
        .slider-rating small { color: #7a6f75; font-size: 11px; letter-spacing: 0.01em; }

        .slider-actions {
          display: flex;
          width: min(100%, 320px);
          margin-top: 8px;
        }
        .slider-3d-card:not(.active) .slider-actions {
          visibility: hidden;
          height: 0;
          margin: 0;
        }
        .slider-add-to-cart {
          flex: 1;
          min-height: 46px;
          padding: 0 16px;
          border: 1px solid #64172f;
          border-radius: 999px;
          background: linear-gradient(135deg, #64172f 0%, #4a0f23 100%);
          color: #fff;
          font: inherit;
          font-size: 13.5px;
          font-weight: 850;
          letter-spacing: 0.01em;
          cursor: pointer;
          transition:
            background 0.25s ease,
            transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1),
            box-shadow 0.25s ease;
          -webkit-tap-highlight-color: transparent;
        }
        .slider-add-to-cart:hover:not(:disabled) {
          transform: translateY(-2px);
          background: linear-gradient(135deg, #7a1c3a 0%, #5a1229 100%);
          box-shadow: 0 10px 24px -6px rgba(84, 17, 38, 0.35);
        }
        .slider-add-to-cart:active:not(:disabled) {
          transform: translateY(0) scale(0.98);
        }
        .slider-add-to-cart:disabled {
          border-color: #e2dadd;
          background: #f4f1f2;
          color: #a69aa0;
          cursor: not-allowed;
        }

        /* ---------------- Dots — glassmorphic pill ---------------- */
        .slider-3d-dots {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          margin-top: 22px;
          z-index: 20;
          padding: 8px 16px;
          background: rgba(255, 255, 255, 0.72);
          backdrop-filter: blur(16px) saturate(1.2);
          -webkit-backdrop-filter: blur(16px) saturate(1.2);
          border-radius: 999px;
          border: 1px solid rgba(229, 223, 225, 0.75);
          box-shadow:
            0 6px 20px rgba(47, 24, 33, 0.07),
            0 1px 4px rgba(47, 24, 33, 0.04);
        }
        .slider-3d-dots button { outline: none; }
        .slider-3d-dots button:focus-visible {
          outline: 2px solid #64172f;
          outline-offset: 3px;
        }

        /* ---------------- Responsive: Tablet ---------------- */
        @media (max-width: 900px) {
          .slider-3d-wrapper { height: 600px; }
          .slider-3d-container { height: 480px; }
          .slider-3d-card { width: min(340px, 50vw); height: 460px; }
          .slider-3d-card.prev {
            transform: translateX(-235px) translateZ(-150px) scale(0.68);
            opacity: 0.75;
            filter: blur(1.5px) saturate(0.85);
          }
          .slider-3d-card.next {
            transform: translateX(235px) translateZ(-150px) scale(0.68);
            opacity: 0.75;
            filter: blur(1.5px) saturate(0.85);
          }
          .slider-3d-card.far-prev {
            transform: translateX(-390px) translateZ(-280px) scale(0.44);
            opacity: 0.28;
            filter: blur(3px) saturate(0.55);
          }
          .slider-3d-card.far-next {
            transform: translateX(390px) translateZ(-280px) scale(0.44);
            opacity: 0.28;
            filter: blur(3px) saturate(0.55);
          }
          .slider-3d-info { padding: 12px 16px 14px; }
          .slider-3d-info p { font-size: 20px; }
          .slider-stars i { font-size: 13px; }
          .slider-rating small { font-size: 10px; }
        }

        /* ============================================================
           📱 MOBILE — clean 3-card cinematic layout
           Active centerpiece + blurred bokeh left/right, no far cards
           ============================================================ */
        @media (max-width: 600px) {
          .homepage-featured-slider {
            display: block !important;
            width: 100%;
            visibility: visible !important;
            opacity: 1 !important;
          }
          .slider-3d-wrapper {
            display: flex !important;
            width: 100%;
            height: 540px;
            min-height: 540px;
            margin: 0 auto;
            overflow: hidden;
            visibility: visible !important;
            opacity: 1 !important;
            perspective: 1400px;
          }
          .slider-3d-wrapper::before {
            width: 420px;
            height: 420px;
          }
          .slider-3d-container {
            display: flex !important;
            position: relative;
            width: 100%;
            height: 440px;
            visibility: visible !important;
          }
          .slider-3d-card {
            width: min(280px, calc(100vw - 90px));
            height: 440px;
            border-radius: 22px;
          }
          .slider-3d-card.active {
            display: block !important;
            visibility: visible !important;
            opacity: 1 !important;
            transform: translateX(0) scale(1) !important;
            z-index: 10;
            box-shadow:
              0 26px 55px -14px rgba(63, 13, 32, 0.28),
              0 10px 26px -10px rgba(63, 13, 32, 0.15);
          }
          .slider-3d-card.prev {
            display: block !important;
            visibility: visible !important;
            opacity: 0.82 !important;
            transform: translateX(-170px) translateZ(-140px) scale(0.7) !important;
            filter: blur(1.4px) saturate(0.85) brightness(0.94);
            z-index: 5;
            pointer-events: auto !important;
          }
          .slider-3d-card.next {
            display: block !important;
            visibility: visible !important;
            opacity: 0.82 !important;
            transform: translateX(170px) translateZ(-140px) scale(0.7) !important;
            filter: blur(1.4px) saturate(0.85) brightness(0.94);
            z-index: 5;
            pointer-events: auto !important;
          }
          .slider-3d-card.far-prev,
          .slider-3d-card.far-next {
            display: none !important;
            visibility: hidden !important;
            opacity: 0 !important;
            pointer-events: none !important;
          }

          .slider-3d-image-wrap { height: 58%; }
          .slider-3d-info { height: 42%; gap: 4px; padding: 10px 14px 12px; }
          .slider-3d-info::before { width: 36px; }
          .slider-product-badge { top: 12px; left: 12px; padding: 7px 11px; font-size: 9px; }
          .slider-3d-info h4 { font-size: 15.5px; }
          .slider-3d-info p { font-size: 19px; }
          .slider-actions { width: min(100%, 260px); margin-top: 6px; }
          .slider-add-to-cart { min-height: 42px; padding: 0 12px; font-size: 12px; }
          .slider-3d-dots { margin-top: 14px; padding: 7px 14px; gap: 7px; }
        }

        /* 📱 Extra small phones */
        @media (max-width: 380px) {
          .slider-3d-wrapper { height: 510px; min-height: 510px; perspective: 1200px; }
          .slider-3d-container { height: 410px; }
          .slider-3d-card { width: min(250px, calc(100vw - 80px)); height: 410px; }
          .slider-3d-card.prev {
            transform: translateX(-150px) translateZ(-120px) scale(0.68) !important;
          }
          .slider-3d-card.next {
            transform: translateX(150px) translateZ(-120px) scale(0.68) !important;
          }
        }
      `}</style>
    </main>
  );
}