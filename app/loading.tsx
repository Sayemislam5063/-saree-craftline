"use client";

export default function Loading() {
  return (
    <div className="global-loader-wrapper">
      <div className="loader-content">
        {/* ✨ জলের ফোঁটার (Ripple) মতো ছড়িয়ে পড়ার অ্যানিমেশন */}
        <div className="ripple-container">
          <div className="ripple ripple-1"></div>
          <div className="ripple ripple-2"></div>
          <div className="ripple ripple-3"></div>
          
          {/* ✨ আপনার ওয়েবসাইটের আসল লোগো */}
          <div className="logo-wrapper">
            {/* 
              আপনার লোগোর সঠিক পাথটি এখানে দিন। 
              আগের স্ক্রিনশট থেকে দেখেছি আপনার লোগোটি /assets/brand/logo/logo.png তে আছে 
            */}
            <img 
              src="/assets/brand/logo/logo.png" 
              alt="Saree Craftline" 
              className="loader-logo" 
            />
          </div>
        </div>

        {/* ✨ লোগোর নিচে সুন্দর একটি লেখা */}
        <div className="loader-text">
          <span className="brand-name">Saree Craftline</span>
          <span className="loading-dots">
            Loading<span>.</span><span>.</span><span>.</span>
          </span>
        </div>
      </div>

      <style jsx>{`
        .global-loader-wrapper {
          position: fixed;
          inset: 0;
          z-index: 99999;
          display: flex;
          align-items: center;
          justify-content: center;
          /* হালকা একটি মারুন গ্লো সহ সম্পূর্ণ সাদা ব্যাকগ্রাউন্ড */
          background: radial-gradient(circle at center, #ffffff 40%, #fcf9fa 100%);
        }

        .loader-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 24px;
        }

        .ripple-container {
          position: relative;
          width: 140px;
          height: 140px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        /* ✨ লোগোটি হালকা শ্বাস নেওয়ার মতো ছোট-বড় হবে */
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
          box-shadow: 0 8px 24px rgba(100, 23, 47, 0.15); /* মারুন শ্যাডো */
          animation: logoPulse 2s ease-in-out infinite;
        }

        .loader-logo {
          width: 80%;
          height: 80%;
          object-fit: contain;
        }

        /* ✨ জলের ফোঁটার মতো ছড়িয়ে পড়া (Ripple) */
        .ripple {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          background: rgba(100, 23, 47, 0.12); /* মারুন কালার */
          border: 2px solid rgba(100, 23, 47, 0.25);
          opacity: 0;
          animation: rippleExpand 2.5s cubic-bezier(0.2, 0.8, 0.4, 1) infinite;
        }

        /* তিনটি রিপল একে একে বের হবে */
        .ripple-1 { animation-delay: 0s; }
        .ripple-2 { animation-delay: 0.6s; }
        .ripple-3 { animation-delay: 1.2s; }

        /* ✨ লেখার স্টাইল */
        .loader-text {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 6px;
        }

        .brand-name {
          font-size: 18px;
          font-weight: 900;
          color: #64172f; /* আপনার মেইন মারুন কালার */
          letter-spacing: 0.5px;
        }

        .loading-dots {
          font-size: 11px;
          font-weight: 700;
          color: #a98290;
          letter-spacing: 1px;
          text-transform: uppercase;
        }

        /* ডটগুলো একে একে লাফাবে */
        .loading-dots span {
          animation: dotJump 1.4s infinite;
          display: inline-block;
        }
        .loading-dots span:nth-child(2) { animation-delay: 0.2s; }
        .loading-dots span:nth-child(3) { animation-delay: 0.4s; }

        /* ✨ অ্যানিমেশনগুলোর কী-ফ্রেম (Keyframes) */
        
        /* লোগো ছোট-বড় হওয়ার অ্যানিমেশন */
        @keyframes logoPulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.08); box-shadow: 0 12px 30px rgba(100, 23, 47, 0.25); }
        }

        /* জল ছড়িয়ে পড়ার অ্যানিমেশন */
        @keyframes rippleExpand {
          0% {
            transform: scale(0.6);
            opacity: 0.8;
          }
          100% {
            transform: scale(1.8);
            opacity: 0;
          }
        }

        /* ডট লাফানোর অ্যানিমেশন */
        @keyframes dotJump {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.5; }
          40% { transform: translateY(-4px); opacity: 1; }
        }
      `}</style>
    </div>
  );
}