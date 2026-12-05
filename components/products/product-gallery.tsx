"use client";

import { useEffect, useState } from "react";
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

  const currentImage = galleryImages[selectedImage] ?? "";

  useEffect(() => {
    if (selectedImage >= galleryImages.length) setSelectedImage(0);
  }, [selectedImage, galleryImages.length]);

  return (
    <section className="gallery" aria-label={`${productName} ছবির গ্যালারি`}>
      <div className="main-image">
        {currentImage ? (
          <img
            src={getOptimizedCloudinaryUrl(currentImage, 1200)}
            alt={productName}
            draggable={false}
          />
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
        .main-image > img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          -webkit-user-drag: none;
          user-select: none;
        }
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
        .thumbnail img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        @media (max-width: 700px) {
          .main-image { border-radius: 20px; }
          .thumbnail { width: 64px; height: 76px; flex-basis: 64px; }
        }
      `}</style>
    </section>
  );
}
