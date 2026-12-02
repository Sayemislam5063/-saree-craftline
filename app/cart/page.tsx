"use client";

import Link from "next/link";
import { useCart } from "../../components/cart/cart-provider";
import { getOptimizedCloudinaryUrl } from "../../lib/cloudinary/url";

export default function CartPage() {
  const {
    items,
    subtotal,
    removeFromCart,
    updateQuantity,
  } = useCart();

  const deliveryCharge = subtotal >= 3000 ? 0 : 80;
  const total = subtotal + deliveryCharge;

  if (items.length === 0) {
    return (
      <main className="cart-page empty-cart-page">
        <div className="empty-cart-box">
          <div className="empty-icon">🛍️</div>
          <h1>আপনার কার্ট খালি</h1>
          <p>আপনার পছন্দের শাড়ি কার্টে যোগ করুন।</p>
          <Link href="/" className="shop-btn">
            শাড়ি দেখুন →
          </Link>
        </div>

        <style jsx>{`
          .empty-cart-page {
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 40px 16px;
            min-height: 70vh;
          }
          .empty-cart-box {
            width: min(480px, 100%);
            text-align: center;
            padding: 48px 24px;
            border: 1px solid #f1edef;
            border-radius: 24px;
            background: #fff;
            box-shadow: 0 12px 32px rgba(60, 30, 45, 0.06);
            animation: fadeUp 0.4s ease-out;
          }
          @keyframes fadeUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
          .empty-icon {
            font-size: 56px;
            margin-bottom: 16px;
            animation: float 3s ease-in-out infinite;
          }
          @keyframes float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
          .empty-cart-box h1 {
            margin: 0 0 8px;
            font-size: 24px;
            color: #241d22;
            font-weight: 800;
          }
          .empty-cart-box p {
            margin: 0 0 24px;
            color: #88757d;
            font-size: 14px;
          }
          .shop-btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 48px;
            padding: 0 28px;
            border-radius: 14px;
            background: linear-gradient(135deg, #64172f, #3f0d20);
            color: #fff;
            text-decoration: none;
            font-weight: 800;
            font-size: 14px;
            box-shadow: 0 8px 20px rgba(125, 51, 85, 0.2);
            transition: all 0.2s ease;
          }
          .shop-btn:hover {
            transform: translateY(-2px);
            box-shadow: 0 12px 24px rgba(125, 51, 85, 0.3);
          }
        `}</style>
      </main>
    );
  }

  return (
    <main className="cart-page">
      <div className="container">
        {/* PAGE HEADER */}
        <div className="page-header">
          <div className="eyebrow">SAREE CRAFTLINE</div>
          <h1>আপনার কার্ট</h1>
          <p>আপনার পছন্দের শাড়িগুলো এখানে রয়েছে।</p>
        </div>

        {/* LAYOUT */}
        <div className="cart-layout">
          {/* CART ITEMS */}
          <div className="cart-items">
            {items.map((item) => {
              const image = getOptimizedCloudinaryUrl(
                item.product.images.find((img: any) => img.isThumbnail)?.url ||
                  item.product.images[0]?.url ||
                  "",
                520,
              );
                
              const pricing = item.product.pricing as {
                withoutBlouse: number;
                discountWithoutBlouse?: number;
                withBlouse: number;
                discountWithBlouse?: number;
                discountPrice?: number;
              };

              const price =
                item.blouseOption === "withBlouse"
                  ? pricing.discountWithBlouse ?? pricing.withBlouse
                  : pricing.discountWithoutBlouse ?? pricing.discountPrice ?? pricing.withoutBlouse;

              const itemTotal = price * item.quantity;

              return (
                <div className="cart-item" key={`${item.product.id}-${item.blouseOption}`}>
                  {/* IMAGE */}
                  <div className="item-image">
                    {image ? (
                      <img src={image} alt={item.product.name} loading="lazy" />
                    ) : (
                      <div className="no-image">👗</div>
                    )}
                  </div>

                  {/* INFO */}
                  <div className="item-info">
                    <div className="category-name">{item.product.categoryName}</div>
                    <Link href={`/products/${item.product.id}`} className="product-name">
                      {item.product.name}
                    </Link>
                    <div className="blouse-type">
                      {item.blouseOption === "withBlouse" ? "Blouseসহ" : "Blouse ছাড়া"}
                    </div>
                    <div className="unit-price">৳ {price.toLocaleString("bn-BD")}</div>

                    {/* QUANTITY CONTROLS */}
                    <div className="qty-control">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.product.id, item.blouseOption, Math.max(1, item.quantity - 1))}
                        disabled={item.quantity <= 1}
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.product.id, item.blouseOption, Math.min(item.product.stock, item.quantity + 1))}
                        disabled={item.quantity >= item.product.stock}
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* RIGHT SIDE */}
                  <div className="item-right">
                    <button
                      type="button"
                      className="remove-btn"
                      onClick={() => removeFromCart(item.product.id, item.blouseOption)}
                      aria-label="Remove product"
                    >
                      ×
                    </button>
                    <strong className="item-total">৳ {itemTotal.toLocaleString("bn-BD")}</strong>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ORDER SUMMARY */}
          <aside className="order-summary">
            <h2>অর্ডার সামারি</h2>

            <div className="summary-row">
              <span>Subtotal</span>
              <strong>৳ {subtotal.toLocaleString("bn-BD")}</strong>
            </div>

            <div className="summary-row">
              <span>Delivery Charge</span>
              <strong className={deliveryCharge === 0 ? "free" : ""}>
                {deliveryCharge === 0 ? "FREE" : `৳ ${deliveryCharge.toLocaleString("bn-BD")}`}
              </strong>
            </div>

            <div className="divider" />

            <div className="total-row">
              <span>Total</span>
              <strong>৳ {total.toLocaleString("bn-BD")}</strong>
            </div>

            <Link href="/checkout" className="checkout-btn">
              Checkout করুন →
            </Link>

            <Link href="/" className="continue-btn">
              ← আরো শাড়ি কিনুন
            </Link>
          </aside>
        </div>
      </div>

      <style jsx>{`
        * { box-sizing: border-box; }

        .cart-page {
          min-height: 75vh;
          padding: 30px 16px 100px; /* মোবাইলে যাতে নিচে লুকিয়ে না যায় তাই প্যাডিং বাড়ানো হয়েছে */
          background: radial-gradient(circle at top left, rgba(125, 51, 85, 0.04), transparent 40%), #faf9f9;
          font-family: "Inter", sans-serif;
          -webkit-font-smoothing: antialiased;
        }

        .container {
          width: min(1180px, 100%);
          margin: 0 auto;
        }

        /* ============ HEADER ============ */
        .page-header {
          margin-bottom: 24px;
          animation: slideDown 0.4s ease-out;
        }
        @keyframes slideDown { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: none; } }
        
        .eyebrow {
          font-size: 11px;
          font-weight: 900;
          letter-spacing: 1.5px;
          color: #64172f;
          margin-bottom: 6px;
        }
        .page-header h1 {
          margin: 0;
          font-size: 28px;
          color: #241d22;
          font-weight: 800;
          letter-spacing: -0.5px;
        }
        .page-header p {
          margin: 6px 0 0;
          color: #88757d;
          font-size: 13px;
        }

        /* ============ LAYOUT ============ */
        .cart-layout {
          display: grid;
          grid-template-columns: 1fr;
          gap: 20px;
          align-items: start;
        }
        @media (min-width: 900px) {
          .cart-layout {
            grid-template-columns: minmax(0, 1fr) 350px;
            gap: 24px;
          }
        }

        /* ============ CART ITEMS ============ */
        .cart-items {
          display: grid;
          gap: 14px;
        }

        .cart-item {
          display: grid;
          grid-template-columns: 80px minmax(0, 1fr) auto;
          gap: 14px;
          align-items: stretch;
          padding: 14px;
          border: 1px solid #f1edef;
          border-radius: 18px;
          background: #fff;
          box-shadow: 0 4px 12px rgba(60, 30, 45, 0.03);
          transition: box-shadow 0.2s ease, border-color 0.2s ease;
          animation: fadeUp 0.4s ease-out backwards;
        }
        .cart-item:hover {
          border-color: #e8dce1;
          box-shadow: 0 8px 24px rgba(60, 30, 45, 0.06);
        }

        .item-image {
          width: 80px;
          height: 80px;
          border-radius: 12px;
          overflow: hidden;
          background: #faf9f9;
          border: 1px solid #f1edef;
        }
        @media (min-width: 600px) {
          .item-image { width: 100px; height: 100px; }
          .cart-item { grid-template-columns: 100px minmax(0, 1fr) auto; }
        }
        .item-image img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .no-image {
          width: 100%;
          height: 100%;
          display: grid;
          place-items: center;
          font-size: 30px;
        }

        .item-info {
          display: flex;
          flex-direction: column;
          justify-content: center;
          min-width: 0;
        }
        .category-name {
          color: #64172f;
          font-size: 10px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-bottom: 2px;
        }
        .product-name {
          color: #241d22;
          font-size: 15px;
          font-weight: 700;
          text-decoration: none;
          line-height: 1.35;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          transition: color 0.2s;
        }
        .product-name:hover { color: #64172f; }
        
        .blouse-type {
          margin-top: 3px;
          font-size: 11px;
          color: #88757d;
          font-weight: 600;
        }
        .unit-price {
          margin-top: 4px;
          font-size: 15px;
          font-weight: 800;
          color: #241d22;
        }

        /* Quantity */
        .qty-control {
          display: inline-flex;
          align-items: center;
          width: fit-content;
          margin-top: 8px;
          border: 1px solid #e5dce0;
          border-radius: 8px;
          overflow: hidden;
          background: #faf9f9;
        }
        .qty-control button {
          width: 32px;
          height: 30px;
          border: 0;
          background: transparent;
          color: #3d3036;
          font-size: 16px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.2s;
        }
        .qty-control button:hover:not(:disabled) { background: #f1edef; }
        .qty-control button:disabled { opacity: 0.3; cursor: not-allowed; }
        .qty-control span {
          width: 34px;
          text-align: center;
          font-weight: 800;
          font-size: 13px;
          color: #241d22;
        }

        /* Right Side */
        .item-right {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          justify-content: space-between;
          padding-top: 2px;
        }
        .remove-btn {
          width: 30px;
          height: 30px;
          border: 0;
          border-radius: 50%;
          background: #faf9f9;
          color: #64172f;
          font-size: 20px;
          line-height: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background 0.2s, transform 0.2s;
        }
        .remove-btn:hover { background: #f8e5eb; transform: scale(1.1); }
        
        .item-total {
          font-size: 16px;
          font-weight: 900;
          color: #241d22;
          white-space: nowrap;
        }

        /* Mobile Specific Layout Tweaks */
        @media (max-width: 500px) {
          .cart-item {
            grid-template-columns: 72px minmax(0, 1fr);
            padding: 12px;
            gap: 12px;
          }
          .item-image { width: 72px; height: 72px; }
          
          .item-right {
            grid-column: 1 / -1;
            flex-direction: row-reverse;
            align-items: center;
            justify-content: space-between;
            padding-top: 10px;
            margin-top: 4px;
            border-top: 1px dashed #f1edef;
          }
          .remove-btn {
            width: auto;
            height: auto;
            border-radius: 6px;
            padding: 4px 10px;
            font-size: 12px;
            font-weight: 700;
            background: #faf9f9;
          }
          .remove-btn::after { content: " Remove"; }
        }

        /* ============ ORDER SUMMARY ============ */
        .order-summary {
          border: 1px solid #f1edef;
          border-radius: 20px;
          background: #fff;
          padding: 22px;
          box-shadow: 0 8px 30px rgba(60, 30, 45, 0.05);
          animation: fadeUp 0.5s ease-out backwards;
          margin-bottom: 40px; /* মোবাইলে নিচে স্পেস রাখার জন্য */
        }
        @media (min-width: 900px) {
          .order-summary {
            position: sticky;
            top: 90px;
            margin-bottom: 0;
          }
        }

        .order-summary h2 {
          margin: 0 0 20px;
          font-size: 18px;
          color: #241d22;
          font-weight: 800;
        }

        .summary-row {
          display: flex;
          justify-content: space-between;
          gap: 15px;
          margin-bottom: 12px;
          color: #78676e;
          font-size: 14px;
        }
        .summary-row strong {
          color: #241d22;
          font-weight: 700;
        }
        .summary-row strong.free {
          color: #17a673;
        }

        .divider {
          height: 1px;
          background: #f1edef;
          margin: 16px 0;
        }

        .total-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          margin-bottom: 22px;
        }
        .total-row span {
          font-size: 15px;
          font-weight: 700;
          color: #55464d;
        }
        .total-row strong {
          font-size: 24px;
          color: #64172f;
          font-weight: 900;
        }

        /* ============ 100% ROBUST MOBILE BUTTONS ============ */
        .checkout-btn {
          display: block;
          width: 100%;
          height: 52px;
          line-height: 52px;
          text-align: center;
          border-radius: 14px;
          background: linear-gradient(135deg, #7D3355, #3f0d20) !important;
          color: #ffffff !important;
          text-decoration: none;
          font-size: 16px;
          font-weight: 800;
          box-shadow: 0 8px 24px rgba(125, 51, 85, 0.25);
          transition: all 0.3s ease;
          position: relative;
          overflow: hidden;
          z-index: 10;
          margin-bottom: 12px;
        }
        .checkout-btn::before {
          content: "";
          position: absolute;
          top: 0;
          left: -100%;
          width: 50%;
          height: 100%;
          background: linear-gradient(to right, transparent, rgba(255, 255, 255, 0.25), transparent);
          transform: skewX(-20deg);
          transition: left 0.6s ease;
          z-index: -1; /* টেক্সটের নিচে রাখার জন্য */
        }
        .checkout-btn:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 28px rgba(125, 51, 85, 0.4);
        }
        .checkout-btn:hover::before {
          left: 150%;
        }

        .continue-btn {
          display: block;
          width: 100%;
          height: 50px;
          line-height: 46px; /* বর্ডারের জন্য ২ পিক্সেল কম */
          text-align: center;
          border-radius: 14px;
          border: 2px solid #e8dce1;
          background: #ffffff !important;
          color: #64172f !important;
          text-decoration: none;
          font-size: 15px;
          font-weight: 800;
          transition: all 0.25s ease;
          z-index: 10;
        }
        .continue-btn:hover {
          background: #fdfafb !important;
          border-color: #64172f;
          transform: translateY(-2px);
          box-shadow: 0 6px 16px rgba(100, 23, 47, 0.08);
        }
      `}</style>
    </main>
  );
}