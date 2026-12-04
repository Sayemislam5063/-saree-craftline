"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getOptimizedCloudinaryUrl } from "../../lib/cloudinary/url";

type ProductGalleryProps = {
  productName: string;
  images: string[];
};

const SWIPE_THRESHOLD = 60;

export default function ProductGallery({ productName, images }: ProductGalleryProps) {
  // Guard against null / non-string entries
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

  // Scroll lock + keyboard nav
  useEffect(() => {
    if (!isViewerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeViewer();
      else if (event.key === "ArrowRight" && galleryImages.length > 1) showNextImage();
      else if (event.key === "ArrowLeft" && galleryImages.length > 1) showPreviousImage();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isViewerOpen, galleryImages.length, closeViewer, showNextImage, showPreviousImage]);

  // Mobile swipe
  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 1) return;
    touchStartXRef.current = event.touches[0].clientX;
    touchEndXRef.current = event.touches[0].clientX;
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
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
          <div
            className="viewer-topbar"
            onClick={(event) => event.stopPropagation()}
          >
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

          {safeImages.length > 1 && (
            <>
              <button
                type="button"
                className="viewer-nav previous"
                onClick={(event) => {
                  event.stopPropagation();
                  showPreviousImage();
                }}
                aria-label="আগের ছবি"
              >
                ‹
              </button>
              <button
                type="button"
                className="viewer-nav next"
                onClick={(event) => {
                  event.stopPropagation();
                  showNextImage();
                }}
                aria-label="পরের ছবি"
              >
                ›
              </button>
            </>
          )}

          <img
            key={`viewer-${selectedImage}`}
            src={getOptimizedCloudinaryUrl(currentImage, 2000)}
            alt={productName}
            className="viewer-image"
            draggable={false}
            onClick={(event) => event.stopPropagation()}
          />

          {safeImages.length > 1 && (
            <div
              className="viewer-thumbnails"
              onClick={(event) => event.stopPropagation()}
            >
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
           =============================== */
        .gallery-viewer {
          position: fixed;
          inset: 0;
          z-index: 10000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 70px 70px 94px;
          overflow: hidden;
          background: rgba(16, 8, 13, .95);
          backdrop-filter: blur(13px);
          -webkit-backdrop-filter: blur(13px);
          animation: viewerFade 180ms ease-out;
          /* No pinch/zoom — only horizontal swipe allowed */
          touch-action: pan-y;
          user-select: none;
          -webkit-user-select: none;
          -webkit-tap-highlight-color: transparent;
        }

        .viewer-image {
          display: block;
          max-width: 100%;
          max-height: 100%;
          width: auto;
          height: auto;
          object-fit: contain;
          border-radius: 12px;
          box-shadow: 0 20px 60px rgba(0, 0, 0, .5);
          -webkit-user-drag: none;
          pointer-events: auto;
          animation: viewerImageIn 220ms cubic-bezier(.22, 1, .36, 1);
        }

        .viewer-topbar {
          position: absolute;
          top: max(15px, env(safe-area-inset-top));
          left: 0;
          right: 0;
          z-index: 4;
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 48px;
          pointer-events: none;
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
          position: absolute;
          top: 0;
          right: max(18px, env(safe-area-inset-right));
          z-index: 5;
          width: 46px;
          height: 46px;
          border: 1px solid rgba(255, 255, 255, .22);
          border-radius: 50%;
          background: rgba(255, 255, 255, .12);
          color: #fff;
          font-size: 29px;
          line-height: 1;
          cursor: pointer;
          pointer-events: auto;
          transition: background .2s ease, transform .2s ease;
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
          padding: 0 0 4px;
        }
        .viewer-close:hover { background: rgba(255, 255, 255, .22); transform: rotate(90deg); }
        .viewer-close:active { transform: scale(.92); }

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
          transition: background .2s ease, transform .2s ease;
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
          padding: 0 0 6px;
        }
        .viewer-nav:hover { background: rgba(255, 255, 255, .22); }
        .viewer-nav.previous { left: max(16px, env(safe-area-inset-left)); }
        .viewer-nav.next { right: max(16px, env(safe-area-inset-right)); }

        .viewer-thumbnails {
          position: absolute;
          bottom: max(12px, env(safe-area-inset-bottom));
          left: 50%;
          transform: translateX(-50%);
          display: flex;
          justify-content: center;
          gap: 8px;
          max-width: calc(100vw - 32px);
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

        @keyframes viewerFade {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes viewerImageIn {
          from { opacity: 0; transform: scale(.97); }
          to { opacity: 1; transform: scale(1); }
        }

        /* ===============================
           MOBILE
           =============================== */
        @media (max-width: 700px) {
          .main-image { border-radius: 20px; }
          .thumbnail { width: 64px; height: 76px; flex-basis: 64px; }

          .gallery-viewer {
            padding:
              max(64px, env(safe-area-inset-top))
              10px
              max(92px, env(safe-area-inset-bottom));
          }

          .viewer-image {
            max-width: 100%;
            max-height: calc(100dvh - 178px);
            max-height: calc(100vh - 178px);
            border-radius: 10px;
          }

          .viewer-nav {
            width: 40px;
            height: 52px;
            border-radius: 12px;
            font-size: 30px;
          }
          .viewer-nav.previous { left: 8px; }
          .viewer-nav.next { right: 8px; }

          .viewer-thumbnails { gap: 6px; max-width: calc(100vw - 20px); }
          .viewer-thumbnail { width: 38px; height: 46px; flex-basis: 38px; }
          .viewer-close { right: max(12px, env(safe-area-inset-right)); width: 44px; height: 44px; }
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