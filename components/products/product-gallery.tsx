"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getOptimizedCloudinaryUrl } from "../../lib/cloudinary/url";

type ProductGalleryProps = {
  productName: string;
  images: string[];
};

const SWIPE_THRESHOLD = 60;

export default function ProductGallery({ productName, images }: ProductGalleryProps) {
  const safeImages = Array.isArray(images)
    ? images.filter((image) => typeof image === "string" && image.trim())
    : [];
  const galleryImages = safeImages.length > 0 ? safeImages : [""];

  const [selectedImage, setSelectedImage] = useState(0);
  const [isViewerOpen, setIsViewerOpen] = useState(false);

  const touchStartXRef = useRef(0);
  const touchEndXRef = useRef(0);

  const currentImage = galleryImages[selectedImage] ?? "";

  useEffect(() => {
    if (selectedImage >= galleryImages.length) setSelectedImage(0);
  }, [selectedImage, galleryImages.length]);

  const openViewer = useCallback(() => setIsViewerOpen(true), []);
  const closeViewer = useCallback(() => setIsViewerOpen(false), []);

  const showPreviousImage = useCallback(() => {
    setSelectedImage((current) =>
      (current - 1 + galleryImages.length) % galleryImages.length,
    );
  }, [galleryImages.length]);

  const showNextImage = useCallback(() => {
    setSelectedImage((current) => (current + 1) % galleryImages.length);
  }, [galleryImages.length]);

  // Scroll lock + scrollbar compensation + keyboard nav
  useEffect(() => {
    if (!isViewerOpen) return;
    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;

    // ✅ Reserve scrollbar width to prevent page layout shift (a common source of "flash")
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeViewer();
      else if (event.key === "ArrowRight" && galleryImages.length > 1) showNextImage();
      else if (event.key === "ArrowLeft" && galleryImages.length > 1) showPreviousImage();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
    };
  }, [isViewerOpen, galleryImages.length, closeViewer, showNextImage, showPreviousImage]);

  // Mobile swipe
  const handleTouchStart = (event: React.TouchEvent) => {
    if (event.touches.length !== 1) return;
    touchStartXRef.current = event.touches[0].clientX;
    touchEndXRef.current = event.touches[0].clientX;
  };

  const handleTouchMove = (event: React.TouchEvent) => {
    if (event.touches.length !== 1) return;
    touchEndXRef.current = event.touches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (galleryImages.length <= 1) return;
    const delta = touchStartXRef.current - touchEndXRef.current;
    if (Math.abs(delta) > SWIPE_THRESHOLD) {
      if (delta > 0) showNextImage();
      else showPreviousImage();
    }
  };

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) closeViewer();
  };

  return (
    <section className="gallery">
      {/* MAIN IMAGE */}
      <div className="main-image">
        {currentImage ? (
          <button
            type="button"
            className="main-image-button"
            onClick={openViewer}
            aria-label={`${productName} — ছবি বড় করে দেখুন`}
            title="ছবি বড় করে দেখুন"
          >
            <img
              src={getOptimizedCloudinaryUrl(currentImage, 1600)}
              alt={productName}
              draggable={false}
            />
            <span className="zoom-hint">
              <span aria-hidden="true">⤢</span>
              ছবি বড় করে দেখুন
            </span>
          </button>
        ) : (
          <div className="placeholder">
            <span>👗</span>
            <small>ছবি উপলব্ধ নেই</small>
          </div>
        )}
      </div>

      {/* THUMBNAILS */}
      {safeImages.length > 1 && (
        <div className="thumbnails" aria-label="পণ্যের ছবিসমূহ">
          {safeImages.slice(0, 5).map((image, index) => (
            <button
              key={`thumb-${index}-${image}`}
              type="button"
              className={selectedImage === index ? "thumbnail active" : "thumbnail"}
              onClick={() => setSelectedImage(index)}
              aria-label={`ছবি ${index + 1} দেখুন`}
              aria-pressed={selectedImage === index}
            >
              <img
                src={getOptimizedCloudinaryUrl(image, 420)}
                alt={`${productName} ${index + 1}`}
              />
            </button>
          ))}
        </div>
      )}

      {/* FULLSCREEN VIEWER */}
      {isViewerOpen && currentImage && (
        <div
          className="gallery-viewer"
          role="dialog"
          aria-modal="true"
          aria-label={`${productName} — ছবি দেখুন`}
          onClick={handleBackdropClick}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {/* TOP: counter + close */}
          <div className="viewer-topbar" onClick={(e) => e.stopPropagation()}>
            <span className="viewer-counter">
              {selectedImage + 1} / {safeImages.length}
            </span>
            <button
              type="button"
              className="viewer-close"
              onClick={closeViewer}
              aria-label="বন্ধ করুন"
            >
              ×
            </button>
          </div>

          {/* SIDE NAV */}
          {safeImages.length > 1 && (
            <>
              <button
                type="button"
                className="viewer-nav previous"
                onClick={(e) => { e.stopPropagation(); showPreviousImage(); }}
                aria-label="আগের ছবি"
              >
                ‹
              </button>
              <button
                type="button"
                className="viewer-nav next"
                onClick={(e) => { e.stopPropagation(); showNextImage(); }}
                aria-label="পরের ছবি"
              >
                ›
              </button>
            </>
          )}

          {/* CENTER: image only — NO box, NO border, NO shadow */}
          <div
            className="viewer-image-wrap"
            onClick={(e) => { if (e.target === e.currentTarget) closeViewer(); }}
          >
            <img
              key={`viewer-${selectedImage}`}
              src={getOptimizedCloudinaryUrl(currentImage, 2000)}
              alt={productName}
              className="viewer-image"
              draggable={false}
              onClick={(e) => e.stopPropagation()}
            />
          </div>

          {/* BOTTOM: thumbnails */}
          {safeImages.length > 1 && (
            <div className="viewer-bottom" onClick={(e) => e.stopPropagation()}>
              <div className="viewer-thumbnails">
                {safeImages.slice(0, 5).map((image, index) => (
                  <button
                    key={`viewer-thumb-${index}-${image}`}
                    type="button"
                    className={
                      selectedImage === index
                        ? "viewer-thumbnail active"
                        : "viewer-thumbnail"
                    }
                    onClick={() => setSelectedImage(index)}
                    aria-label={`ছবি ${index + 1} দেখুন`}
                    aria-pressed={selectedImage === index}
                  >
                    <img src={getOptimizedCloudinaryUrl(image, 180)} alt="" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <style jsx>{`
        /* ===============================
           MAIN GALLERY
           =============================== */
        .gallery { min-width: 0; width: 100%; }

        .main-image {
          width: 100%;
          aspect-ratio: 4 / 5;
          max-height: 680px;
          overflow: hidden;
          border-radius: 25px;
          background: linear-gradient(145deg, #faf8f9, #f1edef);
          display: grid;
          place-items: center;
          box-shadow: 0 18px 48px rgba(83, 53, 66, .09);
        }
        .main-image-button {
          position: relative;
          display: block;
          width: 100%;
          height: 100%;
          padding: 0;
          border: 0;
          background: transparent;
          cursor: pointer;
          overflow: hidden;
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
        }
        .main-image-button img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 550ms cubic-bezier(.2, .75, .2, 1);
          transform: scale(1);
          -webkit-user-drag: none;
          user-select: none;
        }
        @media (hover: hover) and (pointer: fine) {
          .main-image-button:hover img { transform: scale(1.05); }
        }
        .main-image-button:focus-visible {
          outline: 3px solid rgba(100, 23, 47, .55);
          outline-offset: -4px;
        }

        .zoom-hint {
          position: absolute;
          right: 14px;
          bottom: 14px;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 9px 13px;
          border: 1px solid rgba(255, 255, 255, .42);
          border-radius: 999px;
          background: rgba(37, 17, 27, .68);
          color: #fff;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: .1px;
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          pointer-events: none;
        }
        .zoom-hint span { font-size: 15px; line-height: 1; }

        .placeholder {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
          font-size: 100px;
        }
        .placeholder small { color: #8a737d; font-size: 12px; }

        .thumbnails {
          display: flex;
          gap: 10px;
          overflow-x: auto;
          padding: 13px 2px 4px;
          scrollbar-width: thin;
          -webkit-overflow-scrolling: touch;
        }
        .thumbnail {
          width: 74px;
          height: 88px;
          flex: 0 0 74px;
          border: 1px solid rgba(93, 67, 77, .12);
          border-radius: 14px;
          overflow: hidden;
          background: #f8f6f7;
          cursor: pointer;
          padding: 0;
          transition: border-color .2s ease, box-shadow .2s ease, transform .2s ease;
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
        }
        .thumbnail:hover { transform: translateY(-2px); }
        .thumbnail.active {
          border: 2px solid #64172f;
          box-shadow: 0 0 0 3px rgba(100, 23, 47, .1);
        }
        .thumbnail img { display: block; width: 100%; height: 100%; object-fit: cover; }

        /* ===============================
           FULLSCREEN VIEWER
           - Grid: topbar | image | bottom
           - Image is ALWAYS centered in middle row
           - No backdrop-filter (fixes white flash)
           - No border/shadow around image
           =============================== */
        .gallery-viewer {
          position: fixed;
          inset: 0;
          z-index: 10000;

          display: grid;
          grid-template-rows: auto 1fr auto;
          grid-template-columns: 1fr;

          background: rgba(8, 4, 7, .98); /* ✅ solid dark, no blur flash */
          padding:
            max(12px, env(safe-area-inset-top))
            max(12px, env(safe-area-inset-right))
            max(12px, env(safe-area-inset-bottom))
            max(12px, env(safe-area-inset-left));

          overflow: hidden;
          cursor: default;
          user-select: none;
          -webkit-user-select: none;
          -webkit-tap-highlight-color: transparent;

          /* ✅ Fix Chromium GPU compositing white-flash */
          transform: translateZ(0);
          isolation: isolate;
          contain: layout paint;
          animation: viewerFade 180ms ease-out;
        }

        /* --- TOPBAR --- */
        .viewer-topbar {
          position: relative;
          z-index: 4;
          display: flex;
          align-items: center;
          justify-content: space-between;
          min-height: 48px;
          padding: 4px 4px 6px;
        }

        .viewer-counter {
          padding: 8px 14px;
          border: 1px solid rgba(255, 255, 255, .16);
          border-radius: 999px;
          background: rgba(255, 255, 255, .1);
          color: rgba(255, 255, 255, .94);
          font-size: 12px;
          font-weight: 850;
          font-variant-numeric: tabular-nums;
          letter-spacing: .4px;
        }

        .viewer-close {
          width: 46px;
          height: 46px;
          display: grid;
          place-items: center;
          border: 1px solid rgba(255, 255, 255, .22);
          border-radius: 50%;
          background: rgba(255, 255, 255, .12);
          color: #fff;
          font-size: 29px;
          line-height: 1;
          cursor: pointer;
          transition: background .2s ease, transform .2s ease;
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
          padding: 0 0 4px;
        }
        .viewer-close:hover { background: rgba(255, 255, 255, .22); transform: rotate(90deg); }
        .viewer-close:active { transform: scale(.92); }

        /* --- SIDE NAV (absolute, doesn't affect grid rows) --- */
        .viewer-nav {
          position: absolute;
          z-index: 3;
          top: 50%;
          transform: translateY(-50%);
          display: grid;
          place-items: center;
          width: 48px;
          height: 58px;
          border: 1px solid rgba(255, 255, 255, .22);
          border-radius: 15px;
          background: rgba(255, 255, 255, .12);
          color: #fff;
          font-size: 36px;
          line-height: 1;
          cursor: pointer;
          transition: background .2s ease;
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
          padding: 0 0 6px;
        }
        .viewer-nav:hover { background: rgba(255, 255, 255, .22); }
        .viewer-nav.previous { left: max(10px, env(safe-area-inset-left)); }
        .viewer-nav.next { right: max(10px, env(safe-area-inset-right)); }

        /* --- CENTER: image only --- */
        .viewer-image-wrap {
          grid-row: 2;
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 0;
          min-width: 0;
          padding: 4px 0;
          cursor: zoom-out;
        }

        .viewer-image {
          display: block;
          max-width: 100%;
          max-height: 100%;
          width: auto;
          height: auto;
          object-fit: contain;
          /* ✅ NO border-radius, NO box-shadow — just the image */
          -webkit-user-drag: none;
          user-select: none;
          pointer-events: auto;
          animation: viewerImageIn 200ms cubic-bezier(.22, 1, .36, 1);
        }

        /* --- BOTTOM: thumbnails --- */
        .viewer-bottom {
          grid-row: 3;
          display: flex;
          justify-content: center;
          padding: 6px 4px 4px;
          z-index: 4;
        }

        .viewer-thumbnails {
          display: flex;
          justify-content: center;
          gap: 8px;
          max-width: 100%;
          padding: 5px;
          overflow-x: auto;
          border: 1px solid rgba(255, 255, 255, .13);
          border-radius: 13px;
          background: rgba(255, 255, 255, .08);
          scrollbar-width: none;
        }
        .viewer-thumbnails::-webkit-scrollbar { display: none; }

        .viewer-thumbnail {
          width: 43px;
          height: 52px;
          flex: 0 0 43px;
          padding: 0;
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, .18);
          border-radius: 7px;
          background: rgba(255, 255, 255, .08);
          opacity: .7;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
          transition: opacity .2s ease, border-color .2s ease;
        }
        .viewer-thumbnail.active {
          border: 2px solid #f2c4d3;
          opacity: 1;
          box-shadow: 0 0 0 2px rgba(242, 196, 211, .17);
        }
        .viewer-thumbnail img { display: block; width: 100%; height: 100%; object-fit: cover; }

        /* --- Animations --- */
        @keyframes viewerFade {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes viewerImageIn {
          from { opacity: 0; transform: scale(.96); }
          to { opacity: 1; transform: scale(1); }
        }

        /* ===============================
           MOBILE
           =============================== */
        @media (max-width: 700px) {
          .main-image { border-radius: 20px; }
          .thumbnail { width: 64px; height: 76px; flex-basis: 64px; }

          .viewer-nav {
            width: 40px;
            height: 52px;
            border-radius: 12px;
            font-size: 30px;
          }
          .viewer-nav.previous { left: max(6px, env(safe-area-inset-left)); }
          .viewer-nav.next { right: max(6px, env(safe-area-inset-right)); }

          .viewer-close { width: 44px; height: 44px; }
          .viewer-thumbnails { gap: 6px; }
          .viewer-thumbnail { width: 38px; height: 46px; flex-basis: 38px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .main-image-button img,
          .viewer-close,
          .thumbnail { transition: none; }
          .gallery-viewer, .viewer-image { animation: none; }
        }
      `}</style>
    </section>
  );
}