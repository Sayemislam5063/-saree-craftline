import { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Saree Craftline Admin',
    short_name: 'SC Admin',
    description: 'Admin Panel for Saree Craftline',
    start_url: '/admin', // অ্যাপ ওপেন হলে সরাসরি অ্যাডমিনে যাবে
    display: 'standalone', // এটি ব্রাউজার বার হাইড করে অ্যাপের মতো দেখাবে
    background_color: '#f6f4f7',
    theme_color: '#64172f', // আপনার অ্যাডমিন প্যানেলের মেইন কালার
    icons: [
      {
        src: '/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  }
}