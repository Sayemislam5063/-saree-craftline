"use client";

import { useEffect, useRef, useState } from "react";
import { getOptimizedCloudinaryUrl } from "../../lib/cloudinary/url";

type ProductGalleryProps = {
  productName: string;
  images: string[];
};

type PointerPoint = { x: number; y: number };

export default function ProductGallery({ productName, images }: ProductGalleryProps) {
  const safeImages = images.filter((image) => typeof image === "string" && image.trim());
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

  const currentImage = galleryImages[selectedImage] ?? "";

  useEffect(() => {
    if (selectedImage >= galleryImages.length) setSelectedImage(0);
  }, [selectedImage, galleryImages.length]);

  useEffect(() => {
    if (!isZoomOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeZoom();
      } else if (event.key === "ArrowRight" && galleryImages.length > 1) {
        setSelectedImage((current) => (current + 1) % galleryImages.length);
        resetZoom();
      } else if (event.key === "ArrowLeft" && galleryImages.length > 1) {
        setSelectedImage((current) => (current - 1 + galleryImages.length) % galleryImages.length);
        resetZoom();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isZoomOpen, galleryImages.length]);

  function resetZoom() {
    setZoomScale(1);
    setImageOffset({ x: 0, y: 0 });
    pointersRef.current.clear();
    pinchStartRef.current = null;
    dragStartRef.current = null;
  }

  function openZoom() {
    resetZoom();
    setIsZoomOpen(true);
  }

  function closeZoom() {
    setIsZoomOpen(false);
    resetZoom();
  }

  function showPreviousImage() {
    setSelectedImage((current) => (current - 1 + galleryImages.length) % galleryImages.length);
    resetZoom();
  }

  function showNextImage() {
    setSelectedImage((current) => (current + 1) % galleryImages.length);
    resetZoom();
  }

  function handleStagePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    const points = Array.from(pointersRef.current.values());

    if (points.length >= 2) {
      const distance = Math.hypot(
        points[0].x - points[1].x,
        points[0].y - points[1].y,
      );
      pinchStartRef.current = { distance: Math.max(distance, 1), scale: zoomScale };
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

    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = Array.from(pointersRef.current.values());

    if (points.length >= 2 && pinchStartRef.current) {
      const distance = Math.hypot(
        points[0].x - points[1].x,
        points[0].y - points[1].y,
      );
      const nextScale = Math.min(
        3,
        Math.max(1, pinchStartRef.current.scale * (distance / pinchStartRef.current.distance)),
      );

      setZoomScale(nextScale);
      if (nextScale <= 1.01) setImageOffset({ x: 0, y: 0 });
      return;
    }

    if (points.length === 1 && dragStartRef.current && zoomScale > 1) {
      setImageOffset({
        x: dragStartRef.current.offsetX + event.clientX - dragStartRef.current.x,
        y: dragStartRef.current.offsetY + event.clientY - dragStartRef.current.y,
      });
    }
  }

  function handleStagePointerUp(event: React.PointerEvent<HTMLDivElement>) {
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
      resetZoom();
    } else {
      setZoomScale(2);
      setImageOffset({ x: 0, y: 0 });
    }
  }

  return (
    <section className="gallery">
      <div className="main-image">
        {currentImage ? (
          <button
            type="button"
            className="main-image-button"
            onClick={openZoom}
            aria-label="à¦›à¦¬à¦¿ à¦¬à§œ à¦•à¦°à§‡ à¦¦à§‡à¦–à§à¦¨"
            title="à¦›à¦¬à¦¿à¦¤à§‡ à¦•à§à¦²à¦¿à¦• à¦•à¦°à§‡ à¦¬à§œ à¦•à¦°à§‡ à¦¦à§‡à¦–à§à¦¨"
          >
            <img
              src={getOptimizedCloudinaryUrl(currentImage, 1600)}
              alt={productName}
              draggable={false}
            />
            <span className="zoom-hint">
              <span aria-hidden="true">âŒ•</span>
              à¦›à¦¬à¦¿ à¦¬à§œ à¦•à¦°à§‡ à¦¦à§‡à¦–à§à¦¨
            </span>
          </button>
        ) : (
          <div className="placeholder">
            <span>ðŸ‘—</span>
            <small>à¦›à¦¬à¦¿ à¦ªà¦¾à¦“à§Ÿà¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿</small>
          </div>
        )}
      </div>

      {safeImages.length > 1 && (
        <div className="thumbnails" aria-label="à¦ªà¦£à§à¦¯à§‡à¦° à¦…à¦¨à§à¦¯à¦¾à¦¨à§à¦¯ à¦›à¦¬à¦¿">
          {safeImages.slice(0, 5).map((image, index) => (
            <button
              key={image + index}
              type="button"
              className={selectedImage === index ? "thumbnail active" : "thumbnail"}
              onClick={() => {
                setSelectedImage(index);
                resetZoom();
              }}
              aria-label={"à¦›à¦¬à¦¿ " + (index + 1) + " à¦¦à§‡à¦–à§à¦¨"}
              aria-pressed={selectedImage === index}
            >
              <img src={getOptimizedCloudinaryUrl(image, 420)} alt={productName + " " + (index + 1)} />
            </button>
          ))}
        </div>
      )}

      {isZoomOpen && currentImage && (
        <div
          className="gallery-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={productName + " à¦¬à§œ à¦›à¦¬à¦¿"}
          onClick={closeZoom}
        >
          <div className="lightbox-topbar" onClick={(event) => event.stopPropagation()}>
            <span className="lightbox-counter">
              {selectedImage + 1} / {safeImages.length}
            </span>
            <button
              type="button"
              className="lightbox-close"
              onClick={closeZoom}
              aria-label="à¦¬à¦¨à§à¦§ à¦•à¦°à§à¦¨"
            >
              Ã—
            </button>
          </div>

          {safeImages.length > 1 && (
            <>
              <button
                type="button"
                className="lightbox-nav previous"
                onClick={(event) => { event.stopPropagation(); showPreviousImage(); }}
                aria-label="à¦†à¦—à§‡à¦° à¦›à¦¬à¦¿"
              >
                â€¹
              </button>
              <button
                type="button"
                className="lightbox-nav next"
                onClick={(event) => { event.stopPropagation(); showNextImage(); }}
                aria-label="à¦ªà¦°à§‡à¦° à¦›à¦¬à¦¿"
              >
                â€º
              </button>
            </>
          )}

          <div
            className="lightbox-stage"
            onClick={(event) => event.stopPropagation()}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
          >
            <img
              src={getOptimizedCloudinaryUrl(currentImage, 2000)}
              alt={productName}
              className="lightbox-image"
              draggable={false}
              onDoubleClick={zoomWithDoubleClick}
              style={{
                transform:
                  "translate3d(" +
                  imageOffset.x +
                  "px, " +
                  imageOffset.y +
                  "px, 0) scale(" +
                  zoomScale +
                  ")",
                cursor: zoomScale > 1 ? "grabbing" : "zoom-in",
              }}
            />
          </div>

          <div className="lightbox-hint">
            {zoomScale > 1
              ? "à¦›à¦¬à¦¿ à¦¸à¦°à¦¾à¦¤à§‡ à¦†à¦™à§à¦² à¦¦à¦¿à§Ÿà§‡ à¦Ÿà¦¾à¦¨à§à¦¨ â€¢ à¦›à§‹à¦Ÿ à¦•à¦°à¦¤à§‡ à¦†à¦¬à¦¾à¦° à¦¦à§à¦‡ à¦†à¦™à§à¦² à¦•à¦¾à¦›à§‡ à¦†à¦¨à§à¦¨"
              : "à¦®à§‹à¦¬à¦¾à¦‡à¦²à§‡ à¦¦à§à¦‡ à¦†à¦™à§à¦² à¦¦à¦¿à§Ÿà§‡ à¦œà§à¦® à¦•à¦°à§à¦¨ â€¢ à¦•à¦®à§à¦ªà¦¿à¦‰à¦Ÿà¦¾à¦°à§‡ à¦¡à¦¾à¦¬à¦²-à¦•à§à¦²à¦¿à¦• à¦•à¦°à§à¦¨"}
          </div>

          {safeImages.length > 1 && (
            <div className="lightbox-thumbnails" onClick={(event) => event.stopPropagation()}>
              {safeImages.slice(0, 5).map((image, index) => (
                <button
                  key={image + "-lightbox-" + index}
                  type="button"
                  className={selectedImage === index ? "lightbox-thumbnail active" : "lightbox-thumbnail"}
                  onClick={() => {
                    setSelectedImage(index);
                    resetZoom();
                  }}
                  aria-label={"à¦›à¦¬à¦¿ " + (index + 1) + " à¦¦à§‡à¦–à§à¦¨"}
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
        }
        .main-image-button img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 550ms cubic-bezier(.2, .75, .2, 1);
          transform: scale(1);
          will-change: transform;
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
        }
        .thumbnail:hover { transform: translateY(-2px); }
        .thumbnail.active {
          border: 2px solid #64172f;
          box-shadow: 0 0 0 3px rgba(100, 23, 47, .1);
        }
        .thumbnail img { display: block; width: 100%; height: 100%; object-fit: cover; }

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
        }
        .lightbox-close:hover { background: rgba(255, 255, 255, .22); transform: rotate(90deg); }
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
          transition: transform 80ms linear;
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
          .lightbox-nav { width: 36px; height: 48px; border-radius: 12px; font-size: 30px; }
          .lightbox-nav.previous { left: 8px; }
          .lightbox-nav.next { right: 8px; }
          .lightbox-hint { bottom: 67px; font-size: 10px; }
          .lightbox-thumbnails { gap: 6px; max-width: calc(100vw - 20px); }
          .lightbox-thumbnail { width: 38px; height: 46px; flex-basis: 38px; }
          .lightbox-close { right: max(12px, env(safe-area-inset-right)); width: 42px; height: 42px; }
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