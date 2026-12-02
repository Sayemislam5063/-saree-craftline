"use client";

import Link from "next/link";
import { useCart } from "./cart-provider";
import { useRouter } from "next/navigation";
import { getOptimizedCloudinaryUrl } from "../../lib/cloudinary/url";

type CartDrawerProps = {
  open: boolean;
  onClose: () => void;
};

export default function CartDrawer({
  open,
  onClose,
}: CartDrawerProps) {
  const router = useRouter();
  const {
    items,
    subtotal,
    updateQuantity,
    removeFromCart,
  } = useCart();

  if (!open) return null;

  return (
    <>
      <div
        className="drawer-overlay"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className="drawer"
        aria-label="Shopping cart"
      >
        <div className="drawer-header">
          <div>
            <p className="drawer-eyebrow">YOUR CART</p>
            <h2>আপনার কার্ট</h2>
          </div>

          <button
            type="button"
            className="close-button"
            onClick={onClose}
            aria-label="Close cart"
          >
            ×
          </button>
        </div>

        <div className="drawer-body">
          {items.length === 0 ? (
            <div className="empty-cart">
              <div className="empty-icon">🛍️</div>
              <h3>কার্ট এখনো খালি</h3>
              <p>পছন্দের শাড়ি কার্টে যোগ করুন।</p>
              <button
                type="button"
                className="continue-button"
                onClick={onClose}
              >
                Shopping চালিয়ে যান
              </button>
            </div>
          ) : (
            <div className="items">
              {items.map((item) => {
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

                const thumbnail = getOptimizedCloudinaryUrl(
                  item.product.images.find((image: any) => image.isThumbnail)?.url ||
                    item.product.images[0]?.url ||
                    "",
                  520,
                );

                return (
                  <div
                    key={`${item.product.id}-${item.blouseOption}`}
                    className="cart-item"
                  >
                    <div className="item-image">
                      {thumbnail ? (
                        <img src={thumbnail} alt={item.product.name} />
                      ) : (
                        <span>👗</span>
                      )}
                    </div>

                    <div className="item-info">
                      <h3>{item.product.name}</h3>
                      <p>
                        {item.blouseOption === "withBlouse" ? "Blouseসহ" : "Blouse ছাড়া"}
                      </p>
                      <strong>৳ {price.toLocaleString("bn-BD")}</strong>

                      <div className="item-bottom">
                        <div className="quantity">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.product.id, item.blouseOption, item.quantity - 1)}
                            disabled={item.quantity <= 1}
                          >
                            −
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.product.id, item.blouseOption, item.quantity + 1)}
                            disabled={item.quantity >= item.product.stock}
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          className="remove-button"
                          onClick={() => removeFromCart(item.product.id, item.blouseOption)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="drawer-footer">
            <div className="subtotal-row">
              <span>Subtotal</span>
              <strong>৳ {subtotal.toLocaleString("bn-BD")}</strong>
            </div>

            <Link href="/cart" onClick={onClose} className="view-cart-button">
              কার্ট দেখুন
            </Link>

            <button
              type="button"
              className="checkout-button"
              onClick={() => {
                onClose();
                router.push("/checkout");
              }}
            >
              Checkout →
            </button>
          </div>
        )}
      </aside>

      <style jsx>{`
        .drawer-overlay {
          position: fixed;
          inset: 0;
          z-index: 90;
          background: rgba(30, 22, 27, 0.4);
          backdrop-filter: blur(2px);
          animation: fadeIn 0.2s ease-out;
        }

        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        .drawer {
          position: fixed;
          top: 0;
          right: 0;
          z-index: 100;
          width: min(430px, 100%);
          height: 100dvh;
          display: flex;
          flex-direction: column;
          background: #fff;
          box-shadow: -10px 0 40px rgba(50, 30, 40, 0.15);
          border-radius: 20px 0 0 20px;
          animation: slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }

        @keyframes slideIn {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }

        .drawer-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 20px;
          border-bottom: 1px solid #f1edef;
        }

        .drawer-eyebrow {
          margin: 0 0 4px;
          color: #64172f;
          font-size: 10px;
          font-weight: 900;
          letter-spacing: 1.5px;
        }

        .drawer-header h2 {
          margin: 0;
          color: #241d22;
          font-size: 20px;
          font-weight: 800;
        }

        .close-button {
          width: 36px;
          height: 36px;
          border: 0;
          border-radius: 10px;
          background: #faf9f9;
          color: #332a2f;
          cursor: pointer;
          font-size: 24px;
          line-height: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: background 0.2s;
        }
        .close-button:hover { background: #f1edef; }

        .drawer-body {
          flex: 1;
          overflow-y: auto;
          padding: 16px;
        }

        .empty-cart {
          min-height: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          padding: 30px 20px;
        }

        .empty-icon { font-size: 50px; margin-bottom: 14px; }
        .empty-cart h3 { margin: 0 0 7px; font-size: 18px; color: #332a2f; }
        .empty-cart p { margin: 0 0 18px; color: #85757d; font-size: 13px; }

        .continue-button {
          border: 0;
          border-radius: 12px;
          padding: 12px 20px;
          background: #241d22;
          color: #fff;
          font-weight: 800;
          font-size: 13px;
          cursor: pointer;
        }

        .items { display: grid; gap: 12px; }

        .cart-item {
          display: grid;
          grid-template-columns: 75px minmax(0, 1fr);
          gap: 12px;
          padding: 10px;
          border: 1px solid #f1edef;
          border-radius: 16px;
          background: #fff;
          box-shadow: 0 2px 8px rgba(0,0,0,0.02);
        }

        .item-image {
          width: 75px;
          height: 90px;
          overflow: hidden;
          display: grid;
          place-items: center;
          border-radius: 12px;
          background: #faf9f9;
        }

        .item-image img { width: 100%; height: 100%; object-fit: cover; }
        .item-image span { font-size: 30px; }

        .item-info { min-width: 0; display: flex; flex-direction: column; justify-content: space-between; }

        .item-info h3 {
          margin: 0;
          color: #30262b;
          font-size: 13px;
          font-weight: 700;
          line-height: 1.35;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .item-info p { margin: 3px 0; color: #88757d; font-size: 10.5px; font-weight: 600; }
        .item-info strong { display: block; color: #64172f; font-size: 14px; font-weight: 800; }

        .item-bottom {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-top: 8px;
        }

        .quantity {
          display: inline-flex;
          align-items: center;
          overflow: hidden;
          border: 1px solid #e5dfe1;
          border-radius: 8px;
          background: #faf9f9;
        }

        .quantity button {
          width: 26px;
          height: 26px;
          border: 0;
          background: transparent;
          color: #241d22;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.2s;
        }
        .quantity button:hover:not(:disabled) { background: #f1edef; }
        .quantity button:disabled { opacity: 0.3; cursor: not-allowed; }

        .quantity span {
          min-width: 24px;
          text-align: center;
          font-size: 12px;
          font-weight: 800;
          color: #241d22;
        }

        .remove-button {
          border: 0;
          background: transparent;
          color: #a34b5d;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
          padding: 4px;
        }
        .remove-button:hover { text-decoration: underline; }

        .drawer-footer {
          padding: 16px 20px;
          padding-bottom: max(16px, env(safe-area-inset-bottom));
          border-top: 1px solid #f1edef;
          background: #fff;
          border-radius: 0 0 0 20px;
        }

        .subtotal-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 14px;
          color: #5f5157;
          font-size: 14px;
          font-weight: 600;
        }
        .subtotal-row strong { color: #241d22; font-size: 18px; font-weight: 900; }

        .view-cart-button,
        .checkout-button {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          min-height: 44px;
          margin-top: 8px;
          padding: 0 16px;
          border-radius: 12px;
          text-decoration: none;
          font-size: 13.5px;
          font-weight: 800;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .view-cart-button {
          border: 1.5px solid #e5dfe1;
          background: #fff;
          color: #64172f;
        }
        .view-cart-button:hover {
          background: #faf9f9;
          border-color: #64172f;
        }

        .checkout-button {
          border: 0;
          background: linear-gradient(135deg, #64172f, #3f0d20);
          color: #fff;
          box-shadow: 0 6px 16px rgba(100, 23, 47, 0.2);
        }
        .checkout-button:hover {
          transform: translateY(-1px);
          box-shadow: 0 8px 20px rgba(100, 23, 47, 0.3);
        }

        /* =========================================
           ✨ Mobile Specific - Half Screen Drawer
        ========================================= */
        @media (max-width: 768px) {
          .drawer {
            /* এখানে ড্রয়ারের প্রস্থ সেট করা হলো (স্ক্রিনের প্রায় ৬৫%) */
            width: 65vw;
            min-width: 260px;
            max-width: 320px;
            border-radius: 16px 0 0 16px;
          }

          .drawer-header { padding: 16px 14px; }
          .drawer-header h2 { font-size: 18px; }
          .drawer-eyebrow { font-size: 9px; }
          .close-button { width: 32px; height: 32px; font-size: 20px; }

          .drawer-body { padding: 12px; }
          .items { gap: 10px; }

          .cart-item {
            grid-template-columns: 60px minmax(0, 1fr);
            gap: 10px;
            padding: 8px;
            border-radius: 12px;
          }

          .item-image {
            width: 60px;
            height: 75px;
            border-radius: 10px;
          }

          .item-info h3 { font-size: 12px; }
          .item-info p { font-size: 9.5px; margin: 2px 0; }
          .item-info strong { font-size: 13px; }

          .item-bottom { margin-top: 6px; gap: 4px; }
          
          .quantity button { width: 24px; height: 24px; font-size: 14px; }
          .quantity span { min-width: 20px; font-size: 11px; }
          
          .remove-button { font-size: 10px; padding: 2px; }

          .drawer-footer {
            padding: 14px 12px;
            border-radius: 0;
          }

          .subtotal-row { font-size: 13px; margin-bottom: 10px; }
          .subtotal-row strong { font-size: 16px; }

          .view-cart-button, .checkout-button {
            min-height: 42px;
            font-size: 12.5px;
            border-radius: 10px;
            margin-top: 6px;
          }
        }
      `}</style>
    </>
  );
}