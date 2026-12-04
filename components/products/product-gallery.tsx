"use client";

import { useEffect, useState } from "react";
import { getOptimizedCloudinaryUrl } from "../../lib/cloudinary/url";

type ProductGalleryProps = {
  productName: string;
  images: string[];
};

export default function ProductGallery({ productName, images }: ProductGalleryProps) {
  const safeImages = images.length > 0 ? images : ["", "", "", "", ""];
  const actualImageCount = safeImages.filter(Boolean).length;
  const [selectedImage, setSelectedImage] = useState(0);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const currentImage = safeImages[selectedImage] ?? "";

  useEffect(() => {
    if (!isZoomOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsZoomOpen(false);
        setIsZoomed(false);
      } else if (event.key === "ArrowRight" && safeImages.length > 1) {
        setSelectedImage((current) => (current + 1) % safeImages.length);
        setIsZoomed(false);
      } else if (event.key === "ArrowLeft" && safeImages.length > 1) {
        setSelectedImage((current) => (current - 1 + safeImages.length) % safeImages.length);
        setIsZoomed(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isZoomOpen, safeImages.length]);

  const closeZoom = () => {
    setIsZoomOpen(false);
    setIsZoomed(false);
  };

  const showPreviousImage = () => {
    setSelectedImage((current) => (current - 1 + safeImages.length) % safeImages.length);
    setIsZoomed(false);
  };

  const showNextImage = () => {
    setSelectedImage((current) => (current + 1) % safeImages.length);
    setIsZoomed(false);
  };

  return (
    <section className="gallery">
      <div className="main-image">
        {currentImage ? (
          <button
            type="button"
            className="main-image-button"
            onClick={() => setIsZoomOpen(true)}
            aria-label="ছবি বড় করে দেখুন"
            title="ছবি বড় করে দেখুন"
          >
            <img src={getOptimizedCloudinaryUrl(currentImage, 1600)} alt={productName} />
            <span className="zoom-hint"><span aria-hidden="true">⌕</span> Zoom</span>
          </button>
        ) : (
          <div className="placeholder">
            <span>👗</span>
            <small>Image {selectedImage + 1}</small>
          </div>
        )}
      </div>

      <div className="thumbnails">
        {safeImages.slice(0, 5).map((image, index) => (
          <button
            key={index}
            type="button"
            className={selectedImage === index ? "thumbnail active" : "thumbnail"}
            onClick={() => setSelectedImage(index)}
            aria-label={`Image ${index + 1}`}
          >
            {image ? (
              <img src={getOptimizedCloudinaryUrl(image, 420)} alt={`${productName} ${index + 1}`} />
            ) : (
              <span>👗<small>{index + 1}</small></span>
            )}
          </button>
        ))}
      </div>

      {isZoomOpen && currentImage && (
        <div
          className="gallery-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${productName} বড় ছবি`}
          onClick={closeZoom}
        >
          <button
            type="button"
            className="lightbox-close"
            onClick={(event) => { event.stopPropagation(); closeZoom(); }}
            aria-label="বন্ধ করুন"
          >×</button>
          <div className="lightbox-counter">{selectedImage + 1} / {actualImageCount || safeImages.length}</div>

          {safeImages.length > 1 && (
            <>
              <button type="button" className="lightbox-nav previous" onClick={(event) => { event.stopPropagation(); showPreviousImage(); }} aria-label="আগের ছবি">‹</button>
              <button type="button" className="lightbox-nav next" onClick={(event) => { event.stopPropagation(); showNextImage(); }} aria-label="পরের ছবি">›</button>
            </>
          )}

          <div className="lightbox-stage" onClick={(event) => event.stopPropagation()}>
            <img
              src={getOptimizedCloudinaryUrl(currentImage, 2000)}
              alt={productName}
              className={isZoomed ? "lightbox-image zoomed" : "lightbox-image"}
              onClick={() => setIsZoomed((current) => !current)}
              title={isZoomed ? "ছোট করতে ট্যাপ করুন" : "আরও জুম করতে ট্যাপ করুন"}
            />
          </div>
          <div className="lightbox-hint">{isZoomed ? "ছোট করতে ছবিতে ট্যাপ করুন" : "আরও জুম করতে ছবিতে ট্যাপ করুন"}</div>
        </div>
      )}

      <style jsx>{`
        .gallery { min-width: 0; }
        .main-image { width: 100%; aspect-ratio: 4 / 5; overflow: hidden; border-radius: 28px; background: radial-gradient(circle at 30% 25%, rgba(255,255,255,.85), transparent 22%), linear-gradient(145deg,#f8f7f7,#f8f7f7); display: grid; place-items: center; box-shadow: 0 20px 50px rgba(83,53,66,.08); }
        .main-image-button { position: relative; display: block; width: 100%; height: 100%; padding: 0; border: 0; background: transparent; cursor: zoom-in; }
        .main-image-button img { display: block; width: 100%; height: 100%; object-fit: cover; transition: transform 450ms ease; }
        .main-image-button:hover img { transform: scale(1.025); }
        .zoom-hint { position: absolute; right: 12px; bottom: 12px; display: inline-flex; align-items: center; gap: 5px; padding: 7px 11px; border: 1px solid rgba(255,255,255,.45); border-radius: 999px; background: rgba(42,20,30,.62); color: #fff; font-size: 11px; font-weight: 800; backdrop-filter: blur(8px); }
        .zoom-hint span { font-size: 18px; line-height: .8; }
        .placeholder { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; font-size: 110px; }
        .placeholder small { font-size: 12px; color: #8a737d; }
        .thumbnails { display: flex; gap: 10px; overflow-x: auto; padding-top: 12px; scrollbar-width: thin; }
        .thumbnail { width: 74px; height: 88px; flex: 0 0 74px; border: 1px solid rgba(93,67,77,.1); border-radius: 14px; overflow: hidden; background: #f8f7f7; cursor: pointer; display: grid; place-items: center; padding: 0; }
        .thumbnail.active { border: 2px solid #64172f; box-shadow: 0 0 0 3px rgba(100,23,47,.1); }
        .thumbnail img { width: 100%; height: 100%; object-fit: cover; }
        .thumbnail span { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: 30px; }
        .thumbnail span small { font-size: 9px; color: #8a737d; }
        .gallery-lightbox { position: fixed; inset: 0; z-index: 10000; display: flex; align-items: center; justify-content: center; padding: 58px 16px 54px; overflow: auto; background: rgba(18,10,15,.94); animation: lightboxFade 180ms ease-out; touch-action: pan-y pinch-zoom; }
        .lightbox-stage { display: flex; align-items: center; justify-content: center; max-width: 96vw; max-height: 84vh; overflow: auto; border-radius: 12px; }
        .lightbox-image { display: block; max-width: 94vw; max-height: 84vh; width: auto; height: auto; object-fit: contain; border-radius: 12px; box-shadow: 0 24px 80px rgba(0,0,0,.45); cursor: zoom-in; transition: transform 260ms cubic-bezier(.2,.8,.2,1); touch-action: pinch-zoom; user-select: none; }
        .lightbox-image.zoomed { transform: scale(1.6); cursor: zoom-out; }
        .lightbox-close { position: absolute; top: max(12px,env(safe-area-inset-top)); right: max(12px,env(safe-area-inset-right)); z-index: 3; width: 46px; height: 46px; border: 1px solid rgba(255,255,255,.24); border-radius: 50%; background: rgba(255,255,255,.13); color: #fff; font-size: 29px; line-height: 1; cursor: pointer; }
        .lightbox-counter { position: absolute; top: 22px; left: 50%; transform: translateX(-50%); color: rgba(255,255,255,.9); font-size: 12px; font-weight: 800; }
        .lightbox-nav { position: absolute; z-index: 2; top: 50%; transform: translateY(-50%); width: 44px; height: 54px; border: 1px solid rgba(255,255,255,.25); border-radius: 14px; background: rgba(255,255,255,.12); color: #fff; font-size: 35px; line-height: 1; cursor: pointer; }
        .lightbox-nav.previous { left: max(10px,env(safe-area-inset-left)); }
        .lightbox-nav.next { right: max(10px,env(safe-area-inset-right)); }
        .lightbox-hint { position: absolute; bottom: max(16px,env(safe-area-inset-bottom)); left: 50%; transform: translateX(-50%); width: max-content; max-width: calc(100vw - 32px); color: rgba(255,255,255,.76); font-size: 11px; text-align: center; }
        @keyframes lightboxFade { from { opacity: 0; } to { opacity: 1; } }
        @media (max-width: 600px) { .main-image { border-radius: 22px; } .thumbnail { width: 64px; height: 76px; flex-basis: 64px; } .gallery-lightbox { padding-inline: 10px; } .lightbox-stage { max-width: 100%; } .lightbox-image { max-width: 96vw; max-height: 82vh; } .lightbox-nav { width: 38px; height: 48px; } }
        @media (prefers-reduced-motion: reduce) { .main-image-button img, .lightbox-image { transition: none; } .gallery-lightbox { animation: none; } }
      `}</style>
    </section>
  );
}
