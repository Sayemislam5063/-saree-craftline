"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { getOptimizedCloudinaryUrl } from "../../lib/cloudinary/url";
import { subscribeToSynchronizedSliderTicks } from "../../lib/slider-clock";

type Category = {
  id: string;
  name: string;
  slug: string;
  imageUrl: string;
  isActive: boolean;
};

export default function CategorySlider({ categories }: { categories: Category[] }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(true);
  const [itemsPerView, setItemsPerView] = useState(3);

  // ✨ নতুন: ড্র্যাগ (স্লাইড) করার জন্য স্টেট
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const dragStartXRef = useRef(0);
  const hasDraggedRef = useRef(false);

  // ✨ স্ক্রিন সাইজ অনুযায়ী কয়টি কার্ড দেখাবে তা ঠিক করা
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth <= 600) setItemsPerView(1);
      else if (window.innerWidth <= 900) setItemsPerView(2);
      else setItemsPerView(3);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const shouldSlide = categories.length > itemsPerView;

  // ইনফিনিট লুপের জন্য এক্সট্রা কার্ড ক্লোন করা
  const displayCategories = shouldSlide 
    ? [...categories, ...categories.slice(0, itemsPerView)] 
    : categories;

  // Category cards advance on the same shared 6-second tick as every other slider.
  useEffect(() => {
    if (!shouldSlide) return;

    return subscribeToSynchronizedSliderTicks(() => {
      if (isDragging) return;
      setIsTransitioning(true);
      setCurrentIndex((prev) => prev + 1);
    });
  }, [shouldSlide, isDragging]);

  // ✨ শেষে পৌঁছালে চুপিসারে শুরুতে ফিরে যাবে
  useEffect(() => {
    if (!shouldSlide) return;
    
    if (currentIndex >= categories.length) {
      const timeout = setTimeout(() => {
        setIsTransitioning(false);
        setCurrentIndex(0);
      }, 800); // ট্রানজিশন টাইম (৮০০ মিলি সেকেন্ড)
      
      return () => clearTimeout(timeout);
    }
  }, [currentIndex, categories.length, shouldSlide]);

  useEffect(() => {
    if (!isTransitioning) {
      const raf = requestAnimationFrame(() => setIsTransitioning(true));
      return () => cancelAnimationFrame(raf);
    }
  }, [isTransitioning]);

  // ✨ ম্যানুয়াল ড্র্যাগ ইভেন্ট হ্যান্ডলার
  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return; // শুধুমাত্র লেফট ক্লিক বা টাচ
    
    setIsDragging(true);
    dragStartXRef.current = e.clientX;
    hasDraggedRef.current = false;
    setDragOffset(0);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    
    const delta = e.clientX - dragStartXRef.current;
    
    // ১০ পিক্সেলের বেশি ড্র্যাগ হলে তবেই কার্ড স্লাইড হবে
    if (Math.abs(delta) > 10) {
      hasDraggedRef.current = true;
    }
    
    if (hasDraggedRef.current) {
      setDragOffset(delta);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDragging) return;
    
    setIsDragging(false);
    const threshold = 50; // ৫০ পিক্সেল ড্র্যাগ করলে কার্ড চেঞ্জ হবে
    
    if (hasDraggedRef.current) {
      if (dragOffset < -threshold) {
        // বাম দিকে স্লাইড
        if (currentIndex < categories.length) {
          setIsTransitioning(true);
          setCurrentIndex((prev) => prev + 1);
        }
      } else if (dragOffset > threshold) {
        // ডান দিকে স্লাইড
        if (currentIndex > 0) {
          setIsTransitioning(true);
          setCurrentIndex((prev) => prev - 1);
        }
      }
    }
    
    setDragOffset(0);
  };

  // ✨ ড্র্যাগ করার সময় ভুল ক্লিক আটকানোর জন্য
  const handleClickCapture = (e: React.MouseEvent) => {
    if (hasDraggedRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  if (!categories || categories.length === 0) return null;

  const activeDot = currentIndex % categories.length;

  // ✨ ড্র্যাগ করার সময় স্লাইডারের পজিশন ক্যালকুলেশন
  const trackStyle = isDragging
    ? {
        transform: `translateX(calc(-${currentIndex * (100 / itemsPerView)}% + ${dragOffset}px))`,
        transition: "none",
        cursor: "grabbing",
      }
    : {
        transform: `translateX(-${currentIndex * (100 / itemsPerView)}%)`,
        transition: isTransitioning ? "transform 0.8s cubic-bezier(0.25, 1, 0.5, 1)" : "none",
        cursor: "grab",
      };

  return (
    <div className="slider-container">
      <div 
        className="slider-viewport"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClickCapture={handleClickCapture}
        onDragStart={(e) => e.preventDefault()}
      >
        <div 
          className="slider-track" 
          style={trackStyle}
        >
          {displayCategories.map((category, index) => (
            <div 
              className="slide-item" 
              key={`${category.id}-${index}`}
              style={{ flex: `0 0 ${100 / itemsPerView}%` }}
            >
              <Link href={`/category/${category.slug}`} className="category-card">
                <div className="image-box">
                  {category.imageUrl ? (
                    <img src={getOptimizedCloudinaryUrl(category.imageUrl, 480)} alt={category.name} draggable={false} />
                  ) : (
                    <div className="no-image">No Image</div>
                  )}
                  <div className="category-name-overlay">
                    <span className="category-name-text">{category.name}</span>
                  </div>
                </div>
              </Link>
            </div>
          ))}
        </div>
      </div>

      {shouldSlide && (
        <div className="dots-container">
          {categories.map((_, idx) => (
            <button
              key={idx}
              className={`dot ${idx === activeDot ? "active" : ""}`}
              onClick={() => {
                setIsTransitioning(true);
                setCurrentIndex(idx);
              }}
            />
          ))}
        </div>
      )}

      <style jsx>{`
        .slider-container { width: 100%; margin: 20px 0; }
        
        .slider-viewport { 
          overflow: hidden; 
          width: 100%; 
          /* মোবাইলে ড্র্যাগ করার জন্য এবং টেক্সট সিলেক্ট হওয়া বন্ধ করতে */
          touch-action: pan-y; 
          user-select: none;
        }

        .slider-track { display: flex; width: 100%; }
        
        .slide-item { 
          padding: 0 10px; 
          box-sizing: border-box; 
        }

        .category-card { display: block; text-decoration: none; transition: transform 0.3s ease; border-radius: 16px; }
        .category-card:hover { transform: translateY(-5px); }
        
        .image-box { 
          position: relative; 
          width: 100%; 
          aspect-ratio: 16 / 9; 
          border-radius: 16px; 
          overflow: hidden; 
          box-shadow: 0 8px 20px rgba(125, 51, 85, 0.12); 
          border: 1px solid #e5dfe1; 
          background: #ffffff; 
        }
        
        .image-box img { 
          width: 100%; 
          height: 100%; 
          object-fit: cover; 
          transition: transform 0.5s ease; 
          /* ইমেজ ড্র্যাগ বন্ধ */
          pointer-events: none; 
          -webkit-user-drag: none; 
        }
        
        .category-card:hover .image-box img { transform: scale(1.08); }
        .no-image { width: 100%; height: 100%; display: grid; place-items: center; color: #806d74; font-size: 14px; }

        .category-name-overlay { 
          position: absolute; 
          bottom: 0; 
          left: 0; 
          width: 100%; 
          padding: 30px 15px 15px; 
          background: linear-gradient(to top, rgba(0, 0, 0, 0.8) 0%, rgba(0, 0, 0, 0) 100%); 
          display: flex; 
          justify-content: center; 
          align-items: flex-end; 
          transition: background 0.3s ease; 
        }
        
        .category-card:hover .category-name-overlay { background: linear-gradient(to top, rgba(125, 51, 85, 0.95) 0%, rgba(125, 51, 85, 0.1) 100%); }
        
        .category-name-text { 
          color: #ffffff; 
          font-size: 16px; 
          font-weight: 900; 
          text-align: center; 
          text-shadow: 0 2px 4px rgba(0,0,0,0.4); 
          letter-spacing: 0.5px; 
          white-space: nowrap; 
          overflow: hidden; 
          text-overflow: ellipsis; 
          width: 100%; 
        }

        .dots-container { display: flex; justify-content: center; gap: 8px; margin-top: 25px; }
        .dot { width: 10px; height: 10px; border-radius: 50%; border: none; background: rgba(125, 51, 85, 0.2); cursor: pointer; transition: all 0.3s ease; }
        .dot.active { width: 25px; border-radius: 10px; background: #3f0d20; }

        @media (max-width: 600px) {
          .category-name-text { font-size: 14px; }
        }
      `}</style>
    </div>
  );
}