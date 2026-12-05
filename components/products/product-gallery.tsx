"use client";

import { useCallback, useEffect, useState } from "react";
import { getOptimizedCloudinaryUrl } from "../../lib/cloudinary/url";

type ProductGalleryProps = {
  productName: string;
  images: string[];
};

export default function ProductGallery({ productName, images }: ProductGalleryProps) {
  const safeImages = Array.isArray(images)
    ? images.filter((image) => typeof image === "string" && image.trim())
    : [];
  const galleryImages = safeImages.length > 0 ? safeImages : [""];
  const [selectedImage, setSelectedImage] = useState(0);
  const [isViewerOpen, setIsViewerOpen] = useState(false);

  const currentImage = galleryImages[selectedImage] ?? "";

  useEffect(() => {
    if (selectedImage >= galleryImages.length) setSelectedImage(0);
  }, [selectedImage, galleryImages.length]);

  const openViewer = useCallback(() => setIsViewerOpen(true), []);
  const closeViewer = useCallback(() => setIsViewerOpen(false), []);

  // Keep the page still while the image viewer is open; compensate for scrollbar width to prevent layout flash.
  useEffect(() => {
    if (!isViewerOpen) return;

    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeViewer();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
    };
  }, [isViewerOpen, closeViewer]);

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) closeViewer();
  };

  return (
    <section className="gallery">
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

      {isViewerOpen && currentImage && (
        <div
          className="gallery-viewer"
          role="dialog"
          aria-modal="true"
          aria-label={`${productName} — ছবি দেখুন`}
          onClick={handleBackdropClick}
        >
          <button
            type="button"
            className="viewer-close"
            onClick={closeViewer}
            aria-label="বন্ধ করুন"
            title="বন্ধ করুন"
          >
            ×
          </button>
          <img
            src={getOptimizedCloudinaryUrl(currentImage, 2000)}
            alt={productName}
            className="viewer-image"
            draggable={false}
          />
        </div>
      )}

      <style jsx>{`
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
          -webkit-user-drag: none;
          user-select: none;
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
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
        }
        .thumbnail.active {
          border: 2px solid #64172f;
          box-shadow: 0 0 0 3px rgba(100, 23, 47, .1);
        }
        .thumbnail img { display: block; width: 100%; height: 100%; object-fit: cover; }

        /* Stable foreground image: no hover transform, pointer tracking, or blur. */
        .gallery-viewer {
          position: fixed;
          inset: 0;
          z-index: 10000;
          display: grid;
          place-items: center;
          padding:
            max(64px, env(safe-area-inset-top))
            max(18px, env(safe-area-inset-right))
            max(28px, env(safe-area-inset-bottom))
            max(18px, env(safe-area-inset-left));
          overflow: hidden;
          background: rgba(8, 4, 7, .97);
          isolation: isolate;
          -webkit-tap-highlight-color: transparent;
        }
        .viewer-close {
          position: absolute;
          top: max(14px, env(safe-area-inset-top));
          right: max(14px, env(safe-area-inset-right));
          z-index: 2;
          display: grid;
          place-items: center;
          width: 46px;
          height: 46px;
          padding: 0 0 4px;
          border: 1px solid rgba(255, 255, 255, .24);
          border-radius: 50%;
          background: rgba(255, 255, 255, .12);
          color: #fff;
          font-size: 30px;
          line-height: 1;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
        }
        .viewer-close:hover { background: rgba(255, 255, 255, .2); }
        .viewer-image {
          display: block;
          max-width: min(100%, 1400px);
          max-height: 100%;
          width: auto;
          height: auto;
          object-fit: contain;
          -webkit-user-drag: none;
          user-select: none;
          pointer-events: none;
        }
        @media (max-width: 700px) {
          .main-image { border-radius: 20px; }
          .thumbnail { width: 64px; height: 76px; flex-basis: 64px; }
          .gallery-viewer {
            padding:
              max(62px, env(safe-area-inset-top))
              10px
              max(18px, env(safe-area-inset-bottom));
          }
          .viewer-image { max-width: 100%; max-height: 100%; }
          .viewer-close { width: 42px; height: 42px; }
        }
      `}</style>
    </section>
  );
}