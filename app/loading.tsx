"use client";

import { useState } from "react";

export default function Loading() {
  // ✅ FIX #1: fallback for missing/broken logo
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <div
      className="global-loader-wrapper"
      role="status"          // ✅ FIX #3
      aria-live="polite"     // ✅ FIX #3
    >
      <div className="loader-content">
        {/* ✅ FIX #4: decorative area hidden from screen readers */}
        <div className="ripple-container" aria-hidden="true">
          <div className="ripple ripple-1" />
          <div className="ripple ripple-2" />
          <div className="ripple ripple-3" />

          <div className="logo-wrapper">
            {!logoFailed ? (
              <img
                src="/assets/brand/logo/logo.png"
                alt=""
                className="loader-logo"
                onError={() => setLogoFailed(true)}
                draggable={false}
                loading="eager"
                decoding="async"
              />
            ) : (
              <span className="logo-fallback">SC</span>
            )}
          </div>
        </div>

        <div className="loader-text">
          <span className="brand-name">Saree Craftline</span>
          <span className="loading-dots">
            Loading
            <span className="dot">.</span>
            <span className="dot">.</span>
            <span className="dot">.</span>
          </span>
        </div>
      </div>

      <style jsx>{`
        /* ===============================
           WRAPPER
           =============================== */
        .global-loader-wrapper {
          position: fixed;
          inset: 0;
          z-index: 9999; /* ✅ FIX #7 — high but not absurd */
          display: flex;
          align-items: center;
          justify-content: center;
          /* ✅ FIX #8 — safe-area support for notched devices */
          padding:
            max(16px, env(safe-area-inset-top))
            max(16px, env(safe-area-inset-right))
            max(16px, env(safe-area-inset-bottom))
            max(16px, env(safe-area-inset-left));
          background: radial-gradient(
            circle at center,
            #ffffff 40%,
            #fcf9fa 100%
          );
          -webkit-tap-highlight-color: transparent;
        }

        .loader-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 24px;
          max-width: 100%;
        }

        /* ===============================
           RIPPLE + LOGO
           =============================== */
        .ripple-container {
          position: relative;
          width: 140px;
          height: 140px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .logo-wrapper {
          position: relative;
          z-index: 10;
          width: 75px;
          height: 75px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #ffffff;
          border-radius: 50%;
          box-shadow: 0 8px 24px rgba(100, 23, 47, 0.15);
          animation: logoPulse 2s ease-in-out infinite;
          will-change: transform, box-shadow; /* ✅ FIX #5 */
        }

        .loader-logo {
          width: 80%;
          height: 80%;
          object-fit: contain;
          user-select: none;
          -webkit-user-drag: none;
          /* ✅ FIX #9 — smooth fade-in when image decodes */
          animation: logoFadeIn 400ms ease-out both;
        }

        .logo-fallback {
          font-size: 24px;
          font-weight: 900;
          color: #64172f;
          letter-spacing: -0.5px;
          line-height: 1;
        }

        .ripple {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          background: rgba(100, 23, 47, 0.12);
          border: 2px solid rgba(100, 23, 47, 0.25);
          opacity: 0;
          animation: rippleExpand 2.5s cubic-bezier(0.2, 0.8, 0.4, 1) infinite;
          will-change: transform, opacity; /* ✅ FIX #5 */
          pointer-events: none;
        }
        .ripple-1 { animation-delay: 0s; }
        .ripple-2 { animation-delay: 0.6s; }
        .ripple-3 { animation-delay: 1.2s; }

        /* ===============================
           TEXT
           =============================== */
        .loader-text {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 6px;
          text-align: center;
        }

        .brand-name {
          font-size: 18px;
          font-weight: 900;
          color: #64172f;
          letter-spacing: 0.5px;
          line-height: 1.2;
        }

        .loading-dots {
          display: inline-flex;
          align-items: baseline;
          font-size: 11px;
          font-weight: 700;
          color: #a98290;
          letter-spacing: 1px;
          text-transform: uppercase;
          line-height: 1.2;
          white-space: nowrap;
        }

        /* ✅ FIX #10 — consistent spacing across browsers */
        .dot {
          display: inline-block;
          animation: dotJump 1.4s infinite ease-in-out;
          will-change: transform, opacity; /* ✅ FIX #5 */
        }
        .dot:nth-child(1) { animation-delay: 0s; }
        .dot:nth-child(2) { animation-delay: 0.2s; }
        .dot:nth-child(3) { animation-delay: 0.4s; }

        /* ===============================
           KEYFRAMES
           =============================== */
        @keyframes logoPulse {
          0%, 100% { transform: scale(1); }
          50% {
            transform: scale(1.08);
            box-shadow: 0 12px 30px rgba(100, 23, 47, 0.25);
          }
        }

        @keyframes rippleExpand {
          0%   { transform: scale(0.6); opacity: 0.8; }
          100% { transform: scale(1.8); opacity: 0; }
        }

        @keyframes dotJump {
          0%, 80%, 100% { transform: translateY(0);    opacity: 0.5; }
          40%           { transform: translateY(-4px); opacity: 1;   }
        }

        @keyframes logoFadeIn {
          from { opacity: 0; }
          to   { opacity: 1; }
        }

        /* ===============================
           RESPONSIVE — SMALL PHONES
           =============================== */
        @media (max-width: 360px) {
          .ripple-container { width: 110px; height: 110px; }
          .logo-wrapper     { width: 62px;  height: 62px;  }
          .logo-fallback    { font-size: 20px; }
          .brand-name       { font-size: 16px; }
          .loader-content   { gap: 18px; }
        }

        /* ===============================
           ACCESSIBILITY
           =============================== */
        @media (prefers-reduced-motion: reduce) {
          .ripple,
          .logo-wrapper,
          .dot {
            animation: none;
          }
          .ripple  { opacity: 0; }
          .dot     { opacity: 0.6; }
          .loader-logo { animation: none; }
        }
      `}</style>
    </div>
  );
}