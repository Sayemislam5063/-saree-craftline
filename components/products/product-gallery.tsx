"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getOptimizedCloudinaryUrl } from "../../lib/cloudinary/url";

type ProductGalleryProps = {
  productName: string;
  images: string[];
};

type PointerPoint = { x: number; y: number };

const MAX_SCALE = 3;
const MIN_SCALE = 1;

export default function ProductGallery({ productName, images }: ProductGalleryProps) {
  // ✅ FIX #6: guard against null/undefined images prop
  const safeImages = Array.isArray(images)
    ? images.filter((image) => typeof image === "string" && image.trim())
    : [];
  const galleryImages = safeImages.length > 0 ? safeImages : [""];

  const [selectedImage, setSelectedImage] = useState(0);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [imageOffset, setImageOffset] = useState({ x: 0, y: 0 });

  const pointersRef = useRef<Map<number, PointerPoint>>(new Map());
  const pinchStartRef = useRef<{ distance: number; scale: number } | null>(null);
  const dragStartRef = useRef<{
    x: number;
    y: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  // ✅ FIX #4: block accidental close right after a pinch
  const hadPinchRef = useRef(false);

  const currentImage = galleryImages[selectedImage] ?? "";

  useEffect(() => {
    if (selectedImage >= galleryImages.length) setSelectedImage(0);
  }, [selectedImage, galleryImages.length]);

  const resetZoom = useCallback(() => {
    setZoomScale(1);
    setImageOffset({ x: 0, y: 0 });
    pointersRef.current.clear();
    pinchStartRef.current = null;
    dragStartRef.current = null;
    hadPinchRef.current = false;
  }, []);

  const closeZoom = useCallback(() => {
    setIsZoomOpen(false);
    resetZoom();
  }, [resetZoom]);

  const openZoom = useCallback(() => {
    resetZoom();
    setIsZoomOpen(true);
  }, [resetZoom]);

  const showPreviousImage = useCallback(() => {
    setSelectedImage((current) =>
      (current - 1 + galleryImages.length) % galleryImages.length,
    );
    resetZoom();
  }, [galleryImages.length, resetZoom]);

  const showNextImage = useCallback(() => {
    setSelectedImage((current) => (current + 1) % galleryImages.length);
    resetZoom();
  }, [galleryImages.length, resetZoom]);

  // Scroll lock + keyboard nav
  useEffect(() => {
    if (!isZoomOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeZoom();
      else if (event.key === "ArrowRight" && galleryImages.length > 1) showNextImage();
      else if (event.key === "ArrowLeft" && galleryImages.length > 1) showPreviousImage();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isZoomOpen, galleryImages.length, closeZoom, showNextImage, showPreviousImage]);

  // Always clear pointer state on close (defensive)
  useEffect(() => {
    if (!isZoomOpen) {
      pointersRef.current.clear();
      pinchStartRef.current = null;
      dragStartRef.current = null;
      hadPinchRef.current = false;
    }
  }, [isZoomOpen]);

  function clampOffset(x: number, y: number, scale: number) {
    if (!Number.isFinite(x)) x = 0;
    if (!Number.isFinite(y)) y = 0;
    if (scale <= 1) return { x: 0, y: 0 };
    const maxPan = 500 * (scale - 1);
    return {
      x: Math.max(-maxPan, Math.min(maxPan, x)),
      y: Math.max(-maxPan, Math.min(maxPan, y)),
    };
  }

  function handleStagePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;

    // ✅ FIX #1: setPointerCapture can throw on mobile; swallow
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }

    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const points = Array.from(pointersRef.current.values());

    if (points.length >= 2) {
      hadPinchRef.current = true;
      const distance = Math.hypot(
        points[0].x - points[1].x,
        points[0].y - points[1].y,
      );
      pinchStartRef.current = {
        distance: Math.max(distance, 1),
        scale: zoomScale,
      };
      dragStartRef.current = null;
    } else if (zoomScale > 1) {
      dragStartRef.current = {
        x: event.clientX,
        y: event.clientY,
        offsetX: imageOffset.x,
        offsetY: imageOffset.y,
      };
    }
  }

  function handleStagePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const points = Array.from(pointersRef.current.values());

    if (points.length >= 2 && pinchStartRef.current) {
      const distance = Math.hypot(
        points[0].x - points[1].x,
        points[0].y - points[1].y,
      );
      const ratio = distance / pinchStartRef.current.distance;
      const rawScale = pinchStartRef.current.scale * ratio;
      // ✅ FIX #5: guard NaN/Infinity
      const nextScale = Number.isFinite(rawScale)
        ? Math.min(MAX_SCALE, Math.max(MIN_SCALE, rawScale))
        : 1;
      setZoomScale(nextScale);
      if (nextScale <= 1.01) setImageOffset({ x: 0, y: 0 });
      return;
    }

    if (points.length === 1 && dragStartRef.current && zoomScale > 1) {
      setImageOffset(
        clampOffset(
          dragStartRef.current.offsetX + event.clientX - dragStartRef.current.x,
          dragStartRef.current.offsetY + event.clientY - dragStartRef.current.y,
          zoomScale,
        ),
      );
    }
  }

  function handleStagePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    // ✅ FIX #2: release the capture explicitly (some mobile browsers keep it stuck otherwise)
    try {
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      /* ignore */
    }
    pointersRef.current.delete(event.pointerId);
    const remainingPoints = Array.from(pointersRef.current.values());

    if (remainingPoints.length < 2) pinchStartRef.current = null;

    if (remainingPoints.length === 1 && zoomScale > 1) {
      dragStartRef.current = {
        x: remainingPoints[0].x,
        y: remainingPoints[0].y,
        offsetX: imageOffset.x,
        offsetY: imageOffset.y,
      };
    } else {
      dragStartRef.current = null;
    }
  }

  function zoomWithDoubleClick() {
    if (zoomScale > 1) {
      setZoomScale(1);
      setImageOffset({ x: 0, y: 0 });
    } else {
      setZoomScale(2);
      setImageOffset({ x: 0, y: 0 });
    }
  }

  function handleStageClick(event: React.MouseEvent<HTMLDivElement>) {
    // ✅ FIX #4: swallow the synthetic click that follows a pinch
    if (hadPinchRef.current) {
      hadPinchRef.current = false;
      event.stopPropagation();
    }
  }

  function handleBackdropClick(event: React.MouseEvent<HTMLDivElement>) {
    if (hadPinchRef.current) {
      hadPinchRef.current = false;
      return;
    }
    if (event.target === event.currentTarget) closeZoom();
  }

  // ✅ FIX #5: never emit NaN into style
  const transformString =
    Number.isFinite(imageOffset.x) &&
    Number.isFinite(imageOffset.y) &&
    Number.isFinite(zoomScale)
      ? `translate3d(${imageOffset.x}px, ${imageOffset.y}px, 0) scale(${zoomScale})`
      : "translate3d(0, 0, 0) scale(1)";

  return (
    <section className="gallery">
      {/* MAIN IMAGE */}
      <div className="main-image">
        {currentImage ? (
          <button
            type="button"
            className="main-image-button"
            onClick={openZoom}
            aria-label={`${productName} — ছবি বড় করে দেখুন`}
            title="ছবি বড় করে দেখুন"
          >
            <img
              src={getOptimizedCloudinaryUrl(currentImage, 1600)}
              alt={productName}
              draggable={false}
            />
            <span className="zoom-hint">
              <span aria-hidden="true">🔍</span>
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
              onClick={() => {
                setSelectedImage(index);
                resetZoom();
              }}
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

      {/* LIGHTBOX */}
      {isZoomOpen && currentImage && (
        <div
          className="gallery-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${productName} — ছবি জুম`}
          onClick={handleBackdropClick}
        >
          <div
            className="lightbox-topbar"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="lightbox-counter">
              {selectedImage + 1} / {safeImages.length}
            </span>
            <button
              type="button"
              className="lightbox-close"
              onClick={closeZoom}
              aria-label="বন্ধ করুন"
            >
              ×
            </button>
          </div>

          {safeImages.length > 1 && (
            <>
              <button
                type="button"
                className="lightbox-nav previous"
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
                className="lightbox-nav next"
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

          <div
            className="lightbox-stage"
            onClick={handleStageClick}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
            onDoubleClick={zoomWithDoubleClick}
          >
            <img
              src={getOptimizedCloudinaryUrl(currentImage, 2000)}
              alt={productName}
              className="lightbox-image"
              draggable={false}
              style={{
                transform: transformString,
                cursor: zoomScale > 1 ? "grabbing" : "zoom-in",
              }}
            />
          </div>

          <div className="lightbox-hint">
            {zoomScale > 1
              ? "ছবি সরাতে ড্র্যাগ করুন · আগের অবস্থায় ফিরতে ডাবল ট্যাপ করুন"
              : "জুম করতে দুই আঙুলে পিঞ্চ করুন · ডাবল ট্যাপ করেও জুম করা যাবে"}
          </div>

          {safeImages.length > 1 && (
            <div
              className="lightbox-thumbnails"
              onClick={(event) => event.stopPropagation()}
            >
              {safeImages.slice(0, 5).map((image, index) => (
                <button
                  key={`lb-thumb-${index}-${image}`}
                  type="button"
                  className={
                    selectedImage === index
                      ? "lightbox-thumbnail active"
                      : "lightbox-thumbnail"
                  }
                  onClick={() => {
                    setSelectedImage(index);
                    resetZoom();
                  }}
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
          cursor: zoom-in;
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
          will-change: transform;
          -webkit-user-drag: none;
          user-select: none;
        }
        @media (hover: hover) and (pointer: fine) {
          .main-image-button:hover img { transform: scale(1.09); }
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
        .zoom-hint span { font-size: 19px; line-height: .8; }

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

        /* ============ LIGHTBOX ============ */
        .gallery-lightbox {
          position: fixed;
          inset: 0;
          z-index: 10000;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 70px 70px 94px;
          overflow: hidden;
          background: rgba(16, 8, 13, .95);
          backdrop-filter: blur(13px);
          -webkit-backdrop-filter: blur(13px);
          animation: lightboxFade 180ms ease-out;
        }

        .lightbox-topbar {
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
        .lightbox-counter {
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
        .lightbox-close {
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
        .lightbox-close:hover { background: rgba(255, 255, 255, .22); transform: rotate(90deg); }
        .lightbox-close:active { transform: scale(.92); }

        .lightbox-stage {
          display: flex;
          align-items: center;
          justify-content: center;
          width: min(88vw, 1180px);
          height: min(77vh, 850px);
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, .09);
          border-radius: 18px;
          background: rgba(255, 255, 255, .025);
          box-shadow: 0 28px 90px rgba(0, 0, 0, .38);
          touch-action: none;
          user-select: none;
          -webkit-user-select: none;
          cursor: grab;
        }

        .lightbox-image {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: contain;
          border-radius: 12px;
          user-select: none;
          -webkit-user-drag: none;
          transform-origin: center center;
          /* ✅ FIX #7: no transition during gesture — avoids jank/crash queues */
          transition: none;
          will-change: transform;
        }

        .lightbox-nav {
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
        .lightbox-nav:hover { background: rgba(255, 255, 255, .22); }
        .lightbox-nav.previous { left: max(16px, env(safe-area-inset-left)); }
        .lightbox-nav.next { right: max(16px, env(safe-area-inset-right)); }

        .lightbox-hint {
          position: absolute;
          bottom: 66px;
          left: 50%;
          transform: translateX(-50%);
          width: max-content;
          max-width: calc(100vw - 32px);
          color: rgba(255, 255, 255, .75);
          font-size: 11px;
          text-align: center;
          line-height: 1.5;
          pointer-events: none;
        }

        .lightbox-thumbnails {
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
        .lightbox-thumbnails::-webkit-scrollbar { display: none; }

        .lightbox-thumbnail {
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
        }
        .lightbox-thumbnail.active {
          border: 2px solid #f2c4d3;
          opacity: 1;
          box-shadow: 0 0 0 2px rgba(242, 196, 211, .17);
        }
        .lightbox-thumbnail img { display: block; width: 100%; height: 100%; object-fit: cover; }

        @keyframes lightboxFade { from { opacity: 0; } to { opacity: 1; } }

        @media (max-width: 700px) {
          .main-image { border-radius: 20px; }
          .thumbnail { width: 64px; height: 76px; flex-basis: 64px; }

          .gallery-lightbox {
            padding: max(64px, env(safe-area-inset-top)) 10px max(92px, env(safe-area-inset-bottom));
          }

          .lightbox-stage {
            width: 100%;
            height: calc(100vh - 178px);
            height: calc(100dvh - 178px);
            max-height: 76vh;
            border-radius: 13px;
          }

          /* ✅ Mobile: bigger tap targets for nav buttons */
          .lightbox-nav { width: 40px; height: 52px; border-radius: 12px; font-size: 30px; }
          .lightbox-nav.previous { left: 8px; }
          .lightbox-nav.next { right: 8px; }

          .lightbox-hint { bottom: 67px; font-size: 10px; }
          .lightbox-thumbnails { gap: 6px; max-width: calc(100vw - 20px); }
          .lightbox-thumbnail { width: 38px; height: 46px; flex-basis: 38px; }
          .lightbox-close { right: max(12px, env(safe-area-inset-right)); width: 44px; height: 44px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .main-image-button img,
          .lightbox-close,
          .thumbnail { transition: none; }
          .gallery-lightbox { animation: none; }
        }
      `}</style>
    </section>
  );
}