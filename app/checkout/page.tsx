"use client";

import { FormEvent, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase/supabase-client";
import Link from "next/link";

import { useCart } from "../../components/cart/cart-provider";
import type { BlouseOption } from "../../types/cart";
import { getOptimizedCloudinaryUrl } from "../../lib/cloudinary/url";

const GOOGLE_SHEET_WEB_APP_URL =
  "https://script.google.com/macros/s/AKfycbwiAzscsL8wCALvZBQeHNWWYuGpQIm67pLIaxzcoJmO4uprTX7OWxp6gyeo_pnOO4wBXw/exec";

function getItemPrice(
  item: {
    product: {
      pricing: {
        withoutBlouse: number;
        discountWithoutBlouse?: number;
        withBlouse: number;
        discountWithBlouse?: number;
        discountPrice?: number;
      };
    };
    blouseOption: BlouseOption;
  },
) {
  if (item.blouseOption === "withBlouse") {
    return (
      item.product.pricing.discountWithBlouse ??
      item.product.pricing.withBlouse
    );
  }

  return (
    item.product.pricing.discountWithoutBlouse ??
    item.product.pricing.discountPrice ??
    item.product.pricing.withoutBlouse
  );
}

const districts = [
  "ঢাকা", "টাঙ্গাইল", "গাজীপুর", "নারায়ণগঞ্জ", "নরসিংদী", "মুন্সিগঞ্জ", "মানিকগঞ্জ",
  "কিশোরগঞ্জ", "ময়মনসিংহ", "জামালপুর", "শেরপুর", "নেত্রকোনা", "ফরিদপুর", "গোপালগঞ্জ",
  "মাদারীপুর", "রাজবাড়ী", "শরীয়তপুর", "চট্টগ্রাম", "কক্সবাজার", "কুমিল্লা",
  "ব্রাহ্মণবাড়িয়া", "চাঁদপুর", "ফেনী", "নোয়াখালী", "লক্ষ্মীপুর", "খাগড়াছড়ি",
  "রাঙামাটি", "বান্দরবান", "রাজশাহী", "নাটোর", "নওগাঁ", "চাঁপাইনবাবগঞ্জ", "পাবনা",
  "সিরাজগঞ্জ", "বগুড়া", "জয়পুরহাট", "রংপুর", "দিনাজপুর", "ঠাকুরগাঁও", "পঞ্চগড়",
  "কুড়িগ্রাম", "লালমনিরহাট", "নীলফামারী", "গাইবান্ধা", "খুলনা", "যশোর", "সাতক্ষীরা",
  "বাগেরহাট", "ঝিনাইদহ", "মাগুরা", "নড়াইল", "কুষ্টিয়া", "চুয়াডাঙ্গা", "মেহেরপুর",
  "বরিশাল", "ভোলা", "পটুয়াখালী", "পিরোজপুর", "বরগুনা", "ঝালকাঠি", "সিলেট",
  "মৌলভীবাজার", "হবিগঞ্জ", "সুনামগঞ্জ"
];

const upazilasByDistrict: Record<string, string[]> = {
  ঢাকা: ["ধামরাই", "দোহার", "কেরানীগঞ্জ", "নবাবগঞ্জ", "সাভার"],
  টাঙ্গাইল: ["বাসাইল", "ভূঞাপুর", "দেলদুয়ার", "ধনবাড়ী", "ঘাটাইল", "গোপালপুর", "কালিহাতী", "মধুপুর", "মির্জাপুর", "নাগরপুর", "সখিপুর", "টাঙ্গাইল সদর"],
  গাজীপুর: ["গাজীপুর সদর", "কালিয়াকৈর", "কালীগঞ্জ", "কাপাসিয়া", "শ্রীপুর"],
  নারায়ণগঞ্জ: ["আড়াইহাজার", "সোনারগাঁ", "নারায়ণগঞ্জ সদর", "রূপগঞ্জ", "বন্দর"],
  নরসিংদী: ["বেলাবো", "মনোহরদী", "নরসিংদী সদর", "পলাশ", "রায়পুরা", "শিবপুর"],
  মুন্সিগঞ্জ: ["গজারিয়া", "লৌহজং", "মুন্সীগঞ্জ সদর", "সিরাজদিখান", "শ্রীনগর", "টংগিবাড়ী"],
  মানিকগঞ্জ: ["দৌলতপুর", "ঘিওর", "হরিরামপুর", "মানিকগঞ্জ সদর", "সাটুরিয়া", "শিবালয়", "সিংগাইর"],
  কিশোরগঞ্জ: ["অষ্টগ্রাম", "বাজিতপুর", "ভৈরব", "হোসেনপুর", "ইটনা", "করিমগঞ্জ", "কটিয়াদী", "কিশোরগঞ্জ সদর", "কুলিয়ারচর", "মিঠামইন", "নিকলী", "পাকুন্দিয়া", "তাড়াইল"],
  ফরিদপুর: ["আলফাডাঙ্গা", "ভাঙ্গা", "বোয়ালমারী", "চরভদ্রাসন", "ফরিদপুর সদর", "মধুখালী", "নগরকান্দা", "সদরপুর", "সালথা"],
  গোপালগঞ্জ: ["গোপালগঞ্জ সদর", "কাশিয়ানী", "কোটালীপাড়া", "মুকসুদপুর", "টুঙ্গিপাড়া"],
  মাদারীপুর: ["কালকিনি", "মাদারীপুর সদর", "রাজৈর", "শিবচর", "ডাসার"],
  রাজবাড়ী: ["বালিয়াকান্দি", "গোয়ালন্দ", "কালুখালী", "পাংশা", "রাজবাড়ী সদর"],
  শরীয়তপুর: ["ভেদরগঞ্জ", "ডামুড্যা", "গোসাইরহাট", "নড়িয়া", "শরীয়তপুর সদর", "জাজিরা"],
  চট্টগ্রাম: ["আনোয়ারা", "বাঁশখালী", "বোয়ালখালী", "চন্দনাইশ", "ফটিকছড়ি", "হাটহাজারী", "লোহাগাড়া", "মীরসরাই", "পটিয়া", "রাঙ্গুনিয়া", "রাউজান", "সন্দ্বীপ", "সাতকানিয়া", "সীতাকুন্ড", "কর্ণফুলী"],
  কক্সবাজার: ["চকরিয়া", "কক্সবাজার সদর", "কুতুবদিয়া", "মহেশখালী", "পেকুয়া", "রামু", "টেকনাফ", "উখিয়া", "ঈদগাঁও"],
  কুমিল্লা: ["বরুড়া", "ব্রাহ্মণপাড়া", "বুড়িচং", "চান্দিনা", "চৌদ্দগ্রাম", "আদর্শ সদর", "সদর দক্ষিণ", "দাউদকান্দি", "দেবিদ্বার", "হোমনা", "লাকসাম", "মনোহরগঞ্জ", "মেঘনা", "মুরাদনগর", "নাঙ্গলকোট", "তিতাস", "লালমাই"],
  ব্রাহ্মণবাড়িয়া: ["আখাউড়া", "বাঞ্ছারামপুর", "বিজয়নগর", "ব্রাহ্মণবাড়িয়া সদর", "আশুগঞ্জ", "কসবা", "নবীনগর", "নাসিরনগর", "সরাইল"],
  চাঁদপুর: ["চাঁদপুর সদর", "ফরিদগঞ্জ", "হাইমচর", "হাজীগঞ্জ", "কচুয়া", "মতলব দক্ষিণ", "মতলব উত্তর", "শাহরাস্তি"],
  ফেনী: ["ছাগলনাইয়া", "দাগনভূঞা", "ফেনী সদর", "ফুলগাজী", "পরশুরাম", "সোনাগাজী"],
  নোয়াখালী: ["বেগমগঞ্জ", "চাটখিল", "কোম্পানীগঞ্জ", "হাতিয়া", "সেনবাগ", "সোনাইমুড়ী", "সুবর্ণচর", "নোয়াখালী সদর", "কবিরহাট"],
  লক্ষ্মীপুর: ["কমলনগর", "লক্ষ্মীপুর সদর", "রায়পুর", "রামগঞ্জ", "রামগতি", "চন্দ্রগঞ্জ"],
  খাগড়াছড়ি: ["দীঘিনালা", "মানিকছড়ি", "খাগড়াছড়ি সদর", "লক্ষীছড়ি", "মহালছড়ি", "মাটিরাঙ্গা", "পানছড়ি", "রামগড়", "গুইমারা"],
  রাঙামাটি: ["বাঘাইছড়ি", "বরকল", "কাউখালী", "কাপ্তাই", "জুরাছড়ি", "লংগদু", "নানিয়ারচর", "রাঙ্গামাটি সদর", "রাজস্থলী", "বিলাইছড়ি"],
  বান্দরবান: ["আলীকদম", "বান্দরবান সদর", "লামা", "নাইক্ষ্যংছড়ি", "রোয়াংছড়ি", "রুমা", "থানচি"],
  রাজশাহী: ["বাঘা", "বাগমারা", "চারঘাট", "দুর্গাপুর", "গোদাগাড়ী", "মোহনপুর", "পবা", "পুঠিয়া", "তানোর"],
  নাটোর: ["বাগাতিপাড়া", "বড়াইগ্রাম", "গুরুদাসপুর", "লালপুর", "নাটোর সদর", "সিংড়া", "নলডাঙ্গা"],
  নওগাঁ: ["আত্রাই", "ধামইরহাট", "মান্দা", "মহাদেবপুর", "নওগাঁ সদর", "নিয়ামতপুর", "পত্নীতলা", "রাণীনগর", "সাপাহার", "বদলগাছী", "পোরশা"],
  চাঁপাইনবাবগঞ্জ: ["ভোলাহাট", "গোমস্তাপুর", "নাচোল", "চাঁপাইনবাবগঞ্জ সদর", "শিবগঞ্জ"],
  পাবনা: ["আটঘরিয়া", "বেড়া", "ভাঙ্গুড়া", "চাটমোহর", "ফরিদপুর", "ঈশ্বরদী", "পাবনা সদর", "সাঁথিয়া", "সুজানগর"],
  সিরাজগঞ্জ: ["বেলকুচি", "চৌহালি", "কামারখন্দ", "কাজীপুর", "রায়গঞ্জ", "শাহজাদপুর", "সিরাজগঞ্জ সদর", "তাড়াশ", "উল্লাপাড়া"],
  বগুড়া: ["আদমদিঘি", "বগুড়া সদর", "ধুনট", "দুপচাচিঁয়া", "গাবতলী", "কাহালু", "নন্দিগ্রাম", "সারিয়াকান্দি", "শাজাহানপুর", "শেরপুর", "শিবগঞ্জ", "সোনাতলা", "মোকামতলা"],
  জয়পুরহাট: ["আক্কেলপুর", "জয়পুরহাট সদর", "কালাই", "পাঁচবিবি", "ক্ষেতলাল"],
  রংপুর: ["বদরগঞ্জ", "কাউনিয়া", "রংপুর সদর", "মিঠাপুকুর", "পীরগাছা", "পীরগঞ্জ", "তারাগঞ্জ", "গংগাচড়া"],
  দিনাজপুর: ["বিরামপুর", "বীরগঞ্জ", "বিরল", "বোচাগঞ্জ", "চিরিরবন্দর", "ফুলবাড়ী", "ঘোড়াঘাট", "হাকিমপুর", "কাহারোল", "খানসামা", "নবাবগঞ্জ", "পার্বতীপুর", "দিনাজপুর সদর"],
  ঠাকুরগাঁও: ["বালিয়াডাঙ্গী", "হরিপুর", "পীরগঞ্জ", "রাণীশংকৈল", "ঠাকুরগাঁও সদর", "ভূল্লী", "রুহিয়া"],
  পঞ্চগড়: ["আটোয়ারী", "বোদা", "দেবীগঞ্জ", "পঞ্চগড় সদর", "তেঁতুলিয়া"],
  কুড়িগ্রাম: ["ভূরুঙ্গামারী", "চর রাজিবপুর", "চিলমারী", "ফুলবাড়ী", "কুড়িগ্রাম সদর", "নাগেশ্বরী", "রাজারহাট", "রৌমারী", "উলিপুর"],
  লালমনিরহাট: ["আদিতমারী", "হাতীবান্ধা", "কালীগঞ্জ", "লালমনিরহাট সদর", "পাটগ্রাম"],
  নীলফামারী: ["ডোমার", "জলঢাকা", "কিশোরগঞ্জ", "নীলফামারী সদর", "সৈয়দপুর", "ডিমলা"],
  গাইবান্ধা: ["ফুলছড়ি", "গাইবান্ধা সদর", "গোবিন্দগঞ্জ", "পলাশবাড়ী", "সাদুল্লাপুর", "সাঘাটা", "সুন্দরগঞ্জ"],
  খুলনা: ["বটিয়াঘাটা", "দাকোপ", "ডুমুরিয়া", "কয়রা", "পাইকগাছা", "ফুলতলা", "রূপসা", "তেরখাদা", "দিঘলিয়া"],
  যশোর: ["অভয়নগর", "বাঘারপাড়া", "চৌগাছা", "ঝিকরগাছা", "কেশবপুর", "যশোর সদর", "মণিরামপুর", "শার্শা"],
  সাতক্ষীরা: ["আশাশুনি", "দেবহাটা", "কলারোয়া", "কালিগঞ্জ", "সাতক্ষীরা সদর", "শ্যামনগর", "তালা"],
  বাগেরহাট: ["চিতলমারী", "ফকিরহাট", "কচুয়া", "মোল্লাহাট", "মোংলা", "মোরেলগঞ্জ", "রামপাল", "শরণখোলা", "বাগেরহাট সদর"],
  ঝিনাইদহ: ["হরিণাকুন্ডু", "ঝিনাইদহ সদর", "কালীগঞ্জ", "কোটচাঁদপুর", "মহেশপুর", "শৈলকুপা"],
  মাগুরা: ["মাগুরা সদর", "মহম্মদপুর", "শালিখা", "শ্রীপুর"],
  নড়াইল: ["কালিয়া", "লোহাগড়া", "নড়াইল সদর"],
  কুষ্টিয়া: ["ভেড়ামারা", "দৌলতপুর", "খোকসা", "কুমারখালী", "কুষ্টিয়া সদর", "মিরপুর"],
  চুয়াডাঙ্গা: ["আলমডাঙ্গা", "চুয়াডাঙ্গা সদর", "দামুড়হুদা", "জীবননগর"],
  মেহেরপুর: ["গাংনী", "মুজিবনগর", "মেহেরপুর সদর"],
  বরিশাল: ["আগৈলঝাড়া", "বাবুগঞ্জ", "বাকেরগঞ্জ", "বানারীপাড়া", "গৌরনদী", "হিজলা", "বরিশাল সদর", "মেহেন্দিগঞ্জ", "মুলাদী", "উজিরপুর"],
  ভোলা: ["ভোলা সদর", "বোরহানউদ্দিন", "দৌলতখান", "লালমোহন", "মনপুরা", "তজুমদ্দিন", "চরফ্যাশন"],
  পটুয়াখালী: ["বাউফল", "দশমিনা", "দুমকী", "কলাপাড়া", "মির্জাগঞ্জ", "পটুয়াখালী সদর", "রাঙ্গাবালী", "গলাচিপা"],
  পিরোজপুর: ["ভান্ডারিয়া", "কাউখালী", "মঠবাড়ীয়া", "নাজিরপুর", "পিরোজপুর সদর", "নেছারাবাদ", "জিয়ানগর"],
  বরগুনা: ["আমতলী", "বামনা", "বরগুনা সদর", "বেতাগী", "পাথরঘাটা", "তালতলী"],
  ঝালকাঠি: ["ঝালকাঠি সদর", "নলছিটি", "কাঠালিয়া", "রাজাপুর"],
  সিলেট: ["বালাগঞ্জ", "বিয়ানীবাজার", "বিশ্বনাথ", "কোম্পানীগঞ্জ", "দক্ষিণ সুরমা", "ফেঞ্চুগঞ্জ", "গোলাপগঞ্জ", "গোয়াইনঘাট", "জৈন্তাপুর", "কানাইঘাট", "সিলেট সদর", "জকিগঞ্জ", "ওসমানী নগর"],
  মৌলভীবাজার: ["বড়লেখা", "জুড়ী", "কমলগঞ্জ", "কুলাউড়া", "মৌলভীবাজার সদর", "রাজনগর", "শ্রীমঙ্গল"],
  হবিগঞ্জ: ["আজমিরীগঞ্জ", "বাহুবল", "বানিয়াচং", "চুনারুঘাট", "হবিগঞ্জ সদর", "লাখাই", "মাধবপুর", "নবীগঞ্জ", "শায়েস্তাগঞ্জ"],
  সুনামগঞ্জ: ["বিশ্বম্ভরপুর", "ছাতক", "দিরাই", "ধর্মপাশা", "দোয়ারাবাজার", "জগন্নাথপুর", "জামালগঞ্জ", "শাল্লা", "সুনামগঞ্জ সদর", "তাহিরপুর", "শান্তিগঞ্জ", "মধ্যনগর"],
  জামালপুর: ["বকশীগঞ্জ", "দেওয়ানগঞ্জ", "ইসলামপুর", "জামালপুর সদর", "মাদারগঞ্জ", "মেলান্দহ", "সরিষাবাড়ী"],
  ময়মনসিংহ: ["ভালুকা", "ধোয়াবাউড়া", "ফুলবাড়ীয়া", "গফরগাঁও", "গৌরীপুর", "হালুয়াঘাট", "ঈশ্বরগঞ্জ", "ময়মনসিংহ সদর", "মুক্তাগাছা", "নান্দাইল", "ফুলপুর", "তারাকান্দা", "ত্রিশাল"],
  শেরপুর: ["ঝিনাইগাতী", "নকলা", "নালিতাবাড়ী", "শেরপুর সদর", "শ্রীবরদী"],
  নেত্রকোনা: ["আটপাড়া", "বারহাট্টা", "দুর্গাপুর", "খালিয়াজুরী", "কলমাকান্দা", "কেন্দুয়া", "মদন", "মোহনগঞ্জ", "নেত্রকোণা সদর", "পূর্বধলা"],
};

export default function CheckoutPage() {
  const {
    items,
    totalItems,
    subtotal,
    removeFromCart,
    updateQuantity,
  } = useCart();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("");
  const [upazila, setUpazila] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [deliveryType, setDeliveryType] = useState<"insideDhaka" | "outsideDhaka">("outsideDhaka");
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [fraudError, setFraudError] = useState<string | null>(null);

  const upazilas = useMemo(() => {
    return upazilasByDistrict[district] ?? [];
  }, [district]);

  const hasFreeDelivery = items.some(
    (item) => (item.product as any).isFreeDelivery === true,
  );

  const deliveryCharge = hasFreeDelivery
    ? 0
    : deliveryType === "insideDhaka"
      ? 110
      : 130;

  const grandTotal = subtotal + deliveryCharge;

  function handleDistrictChange(value: string) {
    setDistrict(value);
    setUpazila("");

    if (value === "ঢাকা") {
      setDeliveryType("insideDhaka");
    } else if (value) {
      setDeliveryType("outsideDhaka");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || submitted) return;

    setPhoneError(null);
    setFraudError(null);

    const cleanPhone = phone.replace(/[\s-]/g, "");
    const isValidBDPhone = /^01[3-9]\d{8}$/.test(cleanPhone);

    if (!isValidBDPhone) {
      setPhoneError("আপনার নাম্বার টি সঠিক নয়, দয়া করে নাম্বার টি ঠিক করুন।");
      return;
    }

    const finalDeliveryType: "insideDhaka" | "outsideDhaka" =
      district === "ঢাকা" ? "insideDhaka" : "outsideDhaka";

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: name,
          phone,
          district,
          upazila,
          address,
          note,
          delivery_type: finalDeliveryType,
          items: items.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity,
            blouseOption: item.blouseOption,
          })),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        if (result.is_fraud) {
          setFraudError(result.message);
          setIsSubmitting(false);
          return;
        }
        if (result.message && result.message.includes("নাম্বার")) {
          setPhoneError(result.message);
          setIsSubmitting(false);
          return;
        }
        throw new Error(result.message || "Order save করা যায়নি।");
      }

      setIsSubmitting(false);
      setSubmitted(true);
    } catch (error) {
      console.error("Order submit error:", error);
      setIsSubmitting(false);
      alert(
        error instanceof Error
          ? error.message
          : "Order save করা যায়নি। আবার চেষ্টা করুন।",
      );
    }
  }

  /* ============================================
     LOADING OVERLAY
  ============================================ */
  if (isSubmitting) {
    return (
      <main className="overlay-page">
        <div className="overlay-box">
          <div className="order-spinner">
            <span className="spinner-ring" />
            <span className="spinner-icon">🛍️</span>
          </div>
          <h2>Order Saving...</h2>
          <p>আপনার অর্ডারটি প্রসেস করা হচ্ছে,<br />দয়া করে অপেক্ষা করুন...</p>
          <div className="progress-bar">
            <div className="progress-fill" />
          </div>
        </div>

        <style jsx>{`
          .overlay-page {
            position: fixed; inset: 0; z-index: 9999; display: grid; place-items: center; padding: 20px;
            background: radial-gradient(circle at 30% 30%, rgba(84, 17, 38, 0.15), transparent 40%),
                        radial-gradient(circle at 70% 70%, rgba(255, 255, 255, 0.4), transparent 45%),
                        rgba(255, 255, 255, 0.98);
            backdrop-filter: blur(8px); animation: overlayIn 0.3s ease-out;
          }
          @keyframes overlayIn { from { opacity: 0; } to { opacity: 1; } }
          .overlay-box {
            width: min(400px, 100%); padding: 40px 28px; text-align: center; border-radius: 24px;
            background: #ffffff; border: 1px solid #f1edef;
            box-shadow: 0 20px 40px rgba(84, 17, 38, 0.08), 0 8px 16px rgba(84, 17, 38, 0.04);
            animation: boxPop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
          }
          @keyframes boxPop { from { opacity: 0; transform: scale(0.9); } to { opacity: 1; transform: scale(1); } }
          .order-spinner { position: relative; width: 80px; height: 80px; margin: 0 auto 20px; display: grid; place-items: center; }
          .spinner-ring { position: absolute; inset: 0; border-radius: 50%; border: 3px solid #f8f7f7; border-top-color: #64172f; border-right-color: #64172f; animation: orderSpin 0.9s linear infinite; }
          @keyframes orderSpin { to { transform: rotate(360deg); } }
          .spinner-icon { font-size: 32px; animation: iconBounce 1.2s ease-in-out infinite; }
          @keyframes iconBounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
          .overlay-box h2 { margin: 0 0 8px; color: #1f1a1d; font-size: 20px; font-weight: 800; letter-spacing: -0.3px; }
          .overlay-box p { margin: 0 0 24px; color: #8a7a81; font-size: 13px; line-height: 1.6; }
          .progress-bar { width: 100%; height: 5px; border-radius: 20px; background: #f8f7f7; overflow: hidden; }
          .progress-fill { height: 100%; width: 40%; border-radius: 20px; background: linear-gradient(90deg, #64172f, #a43458); animation: progressSlide 1.4s ease-in-out infinite; }
          @keyframes progressSlide { 0% { transform: translateX(-100%); } 100% { transform: translateX(350%); } }
        `}</style>
      </main>
    );
  }

  /* ============================================
     SUCCESS SCREEN (Mobile First & Professional)
  ============================================ */
  if (submitted) {
    return (
      <main className="success-page">
        <div className="success-box">
          <div className="success-icon">✓</div>
          <p className="success-eyebrow">SAREE CRAFTLINE</p>
          <h1>অর্ডার সফল হয়েছে!</h1>
          <p className="success-subtitle">আপনার অর্ডারটি আমরা পেয়েছি। শীঘ্রই আমাদের প্রতিনিধি আপনার সাথে যোগাযোগ করবেন।</p>

          <div className="receipt-card">
            <div className="receipt-header">
              <span>Order Summary</span>
            </div>
            <div className="receipt-body">
              <div className="receipt-row"><span>Customer</span><strong>{name}</strong></div>
              <div className="receipt-row"><span>Phone</span><strong>{phone}</strong></div>
              <div className="receipt-row"><span>Address</span><strong>{address}, {upazila}, {district}</strong></div>
              <div className="receipt-row"><span>Delivery</span><strong>{deliveryType === "insideDhaka" ? "ঢাকার ভিতরে" : "ঢাকার বাইরে"}</strong></div>
              <div className="receipt-divider"></div>
              <div className="receipt-row total"><span>Total Payable</span><strong>৳ {grandTotal.toLocaleString("bn-BD")}</strong></div>
            </div>
          </div>

          <div className="tracking-cta">
            <p>আপনার পার্সেলের সর্বশেষ অবস্থা জানতে ট্র্যাক করুন</p>
            <Link href="/order-tracking" className="track-button">
              📦 অর্ডার ট্র্যাক করুন
            </Link>
          </div>

          <Link href="/" className="home-button">Homepage-এ ফিরে যান</Link>
        </div>

        <style jsx>{`
          .success-page { 
            min-height: 100dvh; display: flex; align-items: center; justify-content: center; 
            padding: 20px 16px; background: #faf9f9; font-family: "Inter", sans-serif;
          }
          .success-box { 
            width: min(520px, 100%); padding: 32px 24px; text-align: center; 
            border-radius: 24px; background: #ffffff; border: 1px solid #f1edef;
            box-shadow: 0 12px 32px rgba(84, 17, 38, 0.05); animation: successIn 0.5s ease-out;
          }
          @keyframes successIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
          
          .success-icon { 
            width: 72px; height: 72px; margin: 0 auto 16px; display: grid; place-items: center; 
            border-radius: 50%; background: #e8f7ee; color: #1a7c4d; font-size: 32px; font-weight: 900; 
            box-shadow: 0 8px 24px rgba(31, 106, 66, 0.12); 
          }
          .success-eyebrow { margin: 0 0 8px; color: #64172f; font-size: 11px; font-weight: 800; letter-spacing: 1.5px; }
          .success-box h1 { margin: 0 0 8px; font-size: 24px; color: #1f1a1d; font-weight: 800; }
          .success-subtitle { color: #78676e; font-size: 13px; line-height: 1.6; margin: 0 0 24px; }

          .receipt-card { background: #faf9f9; border: 1px dashed #d9c4cd; border-radius: 16px; overflow: hidden; margin-bottom: 24px; text-align: left; }
          .receipt-header { padding: 12px 16px; background: #f4ecef; color: #64172f; font-size: 12px; font-weight: 800; letter-spacing: 0.5px; }
          .receipt-body { padding: 16px; display: flex; flex-direction: column; gap: 12px; }
          .receipt-row { display: flex; justify-content: space-between; gap: 16px; font-size: 13px; }
          .receipt-row span { color: #8a7a81; flex-shrink: 0; }
          .receipt-row strong { color: #1f1a1d; text-align: right; line-height: 1.4; }
          .receipt-divider { height: 1px; border-top: 1px dashed #d9c4cd; margin: 4px 0; }
          .receipt-row.total { font-size: 15px; align-items: center; }
          .receipt-row.total span { font-weight: 800; color: #1f1a1d; }
          .receipt-row.total strong { color: #64172f; font-size: 18px; font-weight: 900; }

          .tracking-cta { margin-bottom: 24px; padding: 20px; border-radius: 16px; background: #f0fdf4; border: 1px solid #bbf7d0; }
          .tracking-cta p { margin: 0 0 12px; color: #166534; font-size: 13px; font-weight: 700; }
          .track-button { 
            display: inline-flex; align-items: center; justify-content: center; gap: 8px; 
            width: 100%; padding: 14px 24px; border-radius: 12px; background: #22c55e; 
            color: white; text-decoration: none; font-weight: 800; font-size: 14px; 
            transition: all 0.2s ease; box-shadow: 0 4px 12px rgba(34, 197, 94, 0.3); 
          }
          .track-button:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(34, 197, 94, 0.4); }
          
          .home-button { 
            display: inline-flex; align-items: center; justify-content: center; width: 100%; 
            padding: 14px 24px; border-radius: 12px; background: #f4ecef; color: #64172f; 
            text-decoration: none; font-weight: 800; font-size: 14px; transition: background 0.2s; 
          }
          .home-button:hover { background: #e8dce1; }
        `}</style>
      </main>
    );
  }

  /* ============================================
     FRAUD ERROR SCREEN
  ============================================ */
  if (fraudError) {
    return (
      <main className="error-page">
        <div className="error-box">
          <div className="error-icon">🚫</div>
          <h1>অর্ডার গ্রহণ করা সম্ভব হয়নি</h1>
          <p>{fraudError}</p>
          
          <div className="error-actions">
            <a 
              href={`https://wa.me/8801700000000?text=আসসালামু%20আলাইকুম,%20আমার%20অর্ডারটি%20গ্রহণ%20করা%20হয়নি।%20সাহায্য%20করুন।`} 
              target="_blank" rel="noreferrer" className="wa-btn"
            >
              <span>💬</span> WhatsApp-এ যোগাযোগ করুন
            </a>
            <button onClick={() => setFraudError(null)} className="retry-btn">আবার চেষ্টা করুন</button>
          </div>
        </div>

        <style jsx>{`
          .error-page { min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 20px 16px; background: #faf9f9; }
          .error-box { width: min(480px, 100%); padding: 32px 24px; text-align: center; border-radius: 24px; background: #fff; border: 1px solid #f1edef; box-shadow: 0 12px 32px rgba(84, 17, 38, 0.05); }
          .error-icon { font-size: 48px; margin-bottom: 16px; }
          .error-box h1 { margin: 0 0 12px; color: #64172f; font-size: 22px; font-weight: 800; }
          .error-box p { margin: 0 0 24px; color: #78676e; font-size: 13px; line-height: 1.6; }
          .error-actions { display: flex; flex-direction: column; gap: 10px; }
          .wa-btn, .retry-btn { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; padding: 14px; border-radius: 12px; font-weight: 800; font-size: 13px; text-decoration: none; cursor: pointer; transition: all 0.2s; border: none; }
          .wa-btn { background: #25D366; color: white; box-shadow: 0 4px 12px rgba(37, 211, 102, 0.2); }
          .wa-btn:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(37, 211, 102, 0.3); }
          .retry-btn { background: #f4ecef; color: #64172f; }
          .retry-btn:hover { background: #e8dce1; }
        `}</style>
      </main>
    );
  }

  if (!items.length) {
    return (
      <main className="empty-page">
        <div className="empty-box">
          <div className="empty-icon">🛍️</div>
          <h1>Checkout করার জন্য Cart-এ product নেই</h1>
          <p>আগে পছন্দের শাড়ি Cart-এ যোগ করুন।</p>
          <Link href="/" className="shop-link">Shopping করুন →</Link>
        </div>
        <style jsx>{`
          .empty-page { min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 20px 16px; background: #faf9f9; }
          .empty-box { width: min(400px, 100%); padding: 40px 24px; text-align: center; border-radius: 24px; background: #fff; border: 1px solid #f1edef; box-shadow: 0 12px 32px rgba(84, 17, 38, 0.05); }
          .empty-icon { font-size: 56px; margin-bottom: 16px; }
          .empty-box h1 { margin: 0 0 10px; font-size: 20px; font-weight: 800; color: #1f1a1d; }
          .empty-box p { margin: 0 0 24px; color: #78676e; font-size: 14px; }
          .shop-link { display: inline-flex; align-items: center; justify-content: center; width: 100%; padding: 14px; border-radius: 12px; background: #64172f; color: white; text-decoration: none; font-weight: 800; font-size: 14px; transition: all 0.2s; }
          .shop-link:hover { background: #4a1122; transform: translateY(-2px); box-shadow: 0 6px 16px rgba(100, 23, 47, 0.2); }
        `}</style>
      </main>
    );
  }

  return (
    <main className="page">
      <div className="container">
        <div className="heading">
          <p className="eyebrow">SAREE CRAFTLINE</p>
          <h1>Checkout</h1>
          <p>সঠিক নাম, সচল মোবাইল নম্বর ও পূর্ণ ঠিকানা দিন—যাতে আপনার শাড়ি নির্ভুলভাবে পৌঁছে দিতে পারি।</p>
          <div className="guidance">
            <span className="guidance-icon">✓</span>
            <span><strong>নিশ্চিন্তে অর্ডার করুন</strong> — অর্ডার নিশ্চিত করতে প্রয়োজনে আপনার দেওয়া নম্বরে যোগাযোগ করা হবে। ঠিকানায় বাড়ি/রোড, এলাকা বা গ্রাম, বাজার এবং কাছের পরিচিত স্থান লিখুন।</span>
          </div>
        </div>

        <div className="layout">
          {/* Form Section */}
          <form className="form-card" onSubmit={handleSubmit}>
            <h2>Customer Information</h2>

            <div className="field">
              <label htmlFor="name">আপনার নাম *</label>
              <input id="name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="আপনার পূর্ণ নাম" required disabled={isSubmitting} />
            </div>

            <div className="field">
              <label htmlFor="phone">মোবাইল নম্বর *</label>
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  if (phoneError) setPhoneError(null); 
                }}
                placeholder="01XXXXXXXXX"
                required
                disabled={isSubmitting}
                style={{ borderColor: phoneError ? "#dc2626" : undefined }} 
              />
              {phoneError && <span className="error-text">{phoneError}</span>}
            </div>

            <div className="address-grid">
              <div className="field">
                <label htmlFor="district">জেলা *</label>
                <select id="district" value={district} onChange={(e) => handleDistrictChange(e.target.value)} required disabled={isSubmitting}>
                  <option value="">জেলা নির্বাচন করুন</option>
                  {districts.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </div>

              <div className="field">
                <label htmlFor="upazila">উপজেলা *</label>
                <select id="upazila" value={upazila} onChange={(e) => setUpazila(e.target.value)} disabled={!district || isSubmitting} required>
                  <option value="">{district ? "উপজেলা নির্বাচন করুন" : "আগে জেলা নির্বাচন করুন"}</option>
                  {upazilas.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="address">সম্পূর্ণ ঠিকানা *</label>
              <textarea id="address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="বাড়ি/ফ্ল্যাট, রোড বা গ্রাম, এলাকা/বাজার, কাছের পরিচিত স্থান" rows={4} required disabled={isSubmitting} />
              <small className="hint">উদাহরণ: বাড়ি ১২, কলেজ রোড, দক্ষিণ বাজার, পোস্ট অফিসের পাশে।</small>
            </div>

            <div className="delivery-section">
              <div className="delivery-header">
                <h2>Delivery Charge</h2>
                {hasFreeDelivery ? (
                  <span className="badge free">🚚 Free Delivery</span>
                ) : (
                  <span className="badge">🔒 জেলা অনুযায়ী auto</span>
                )}
              </div>

              {hasFreeDelivery ? (
                <div className="delivery-card free">
                  <div className="delivery-info">
                    <span className="icon">🎉</span>
                    <div>
                      <strong>ফ্রি ডেলিভারি!</strong>
                      <p>আপনার অর্ডারে Free Delivery প্রোডাক্ট আছে।</p>
                    </div>
                  </div>
                  <strong className="amount free">FREE</strong>
                </div>
              ) : district ? (
                <div className="delivery-card">
                  <div className="delivery-info">
                    <span className="icon">{deliveryType === "insideDhaka" ? "🏙️" : "🚚"}</span>
                    <div>
                      <strong>{deliveryType === "insideDhaka" ? "ঢাকার ভিতরে" : "ঢাকার বাইরে"}</strong>
                      <p>{district} জেলার জন্য নির্ধারিত চার্জ</p>
                    </div>
                  </div>
                  <strong className="amount">৳ {deliveryCharge.toLocaleString("bn-BD")}</strong>
                </div>
              ) : (
                <div className="delivery-card empty">
                  <span className="icon">📍</span>
                  <span className="empty-text">জেলা সিলেক্ট করলে ডেলিভারি চার্জ দেখানো হবে</span>
                </div>
              )}
            </div>

            <div className="field">
              <label htmlFor="note">অতিরিক্ত নির্দেশনা (অপশনাল)</label>
              <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="কোনো বিশেষ কথা থাকলে লিখুন" rows={2} disabled={isSubmitting} />
            </div>

            <div className="payment">
              <h2>Payment Method</h2>
              <div className="payment-option">
                <div>
                  <strong>Cash on Delivery</strong>
                  <p>প্রোডাক্ট হাতে পেয়ে পেমেন্ট করবেন</p>
                </div>
                <span className="checked">✓</span>
              </div>
            </div>

            <button type="submit" className="place-order" disabled={isSubmitting || submitted}>
              {isSubmitting ? (
                <><span className="btn-spinner" />Order Saving...</>
              ) : (
                <>অর্ডার কনফার্ম করুন →</>
              )}
            </button>
          </form>

          {/* Cart Summary Section */}
          <aside className="summary">
            <div className="summary-title">
              <h2>আপনার অর্ডার</h2>
              <span>{totalItems}টি আইটেম</span>
            </div>

            <div className="items">
              {items.map((item) => {
                const price = getItemPrice(item);
                const thumbnail = getOptimizedCloudinaryUrl(item.product.images.find((image: any) => image.isThumbnail)?.url ?? item.product.images[0]?.url ?? "", 520);
                const itemIsFree = (item.product as any).isFreeDelivery === true;

                return (
                  <div className="item" key={`${item.product.id}-${item.blouseOption}`}>
                    <div className="item-top">
                      <div className="item-image">
                        {thumbnail ? <img src={thumbnail} alt={item.product.name} /> : <span>👗</span>}
                      </div>
                      <div className="item-info">
                        <h3>{item.product.name}</h3>
                        <p>{item.blouseOption === "withBlouse" ? "Blouse সহ" : "Blouse ছাড়া"}</p>
                        {itemIsFree && <span className="item-free-tag">🚚 Free Delivery</span>}
                        <span className="item-unit-price">৳ {price.toLocaleString("bn-BD")}</span>
                      </div>
                      <button type="button" className="item-remove" onClick={() => removeFromCart(item.product.id, item.blouseOption)} aria-label="Remove item" disabled={isSubmitting}>×</button>
                    </div>
                    <div className="item-bottom">
                      <div className="qty-control">
                        <button type="button" className="qty-btn" onClick={() => updateQuantity(item.product.id, item.blouseOption, Math.max(1, item.quantity - 1))} disabled={item.quantity <= 1 || isSubmitting}>−</button>
                        <span className="qty-value">{item.quantity}</span>
                        <button type="button" className="qty-btn" onClick={() => updateQuantity(item.product.id, item.blouseOption, Math.min(item.product.stock, item.quantity + 1))} disabled={item.quantity >= item.product.stock || isSubmitting}>+</button>
                      </div>
                      <strong className="item-total">৳ {(price * item.quantity).toLocaleString("bn-BD")}</strong>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="divider" />

            <div className="summary-row">
              <span>Subtotal</span>
              <strong>৳ {subtotal.toLocaleString("bn-BD")}</strong>
            </div>

            <div className="summary-row">
              <span>Delivery Charge</span>
              <strong className={hasFreeDelivery ? "free-value" : ""}>
                {hasFreeDelivery ? "FREE 🎉" : `৳ ${deliveryCharge.toLocaleString("bn-BD")}`}
              </strong>
            </div>

            <div className="divider" />

            <div className="total-row">
              <span>Total</span>
              <strong>৳ {grandTotal.toLocaleString("bn-BD")}</strong>
            </div>

            <div className="secure">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
              Secure Checkout
            </div>
          </aside>
        </div>
      </div>

      <style jsx>{`
        * { box-sizing: border-box; }
        
        .page { 
          min-height: 100dvh; padding: 30px 16px 60px; 
          background: #faf9f9; 
          font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; 
          -webkit-font-smoothing: antialiased; 
        }
        .container { width: min(1100px, 100%); margin: 0 auto; }
        
        /* Header */
        .heading { max-width: 780px; margin: 0 auto 30px; text-align: center; }
        .eyebrow { margin: 0 0 8px; color: #64172f; font-size: 11px; font-weight: 800; letter-spacing: 1.5px; }
        .heading h1 { margin: 0; font-size: 32px; color: #1f1a1d; font-weight: 800; letter-spacing: -0.5px; }
        .heading > p:not(.eyebrow) { margin: 10px 0 0; color: #78676e; font-size: 14px; line-height: 1.6; }
        
        .guidance { 
          display: flex; align-items: flex-start; gap: 10px; margin-top: 20px; padding: 14px 16px; 
          border: 1px solid #e8dfe2; border-radius: 12px; background: #fff; 
          color: #66565c; font-size: 12.5px; line-height: 1.6; text-align: left;
        }
        .guidance strong { color: #64172f; }
        .guidance-icon { 
          flex: 0 0 22px; width: 22px; height: 22px; display: grid; place-items: center; 
          border-radius: 50%; background: #64172f; color: #fff; font-weight: 900; font-size: 11px; margin-top: 1px;
        }

        /* Layout */
        .layout { display: grid; grid-template-columns: 1fr; gap: 20px; align-items: start; }
        @media (min-width: 900px) {
          .layout { grid-template-columns: minmax(0, 1fr) 400px; gap: 30px; }
        }
        
        /* Cards */
        .form-card, .summary { 
          background: #fff; border: 1px solid #f1edef; border-radius: 20px; 
          box-shadow: 0 8px 24px rgba(84, 17, 38, 0.04); 
        }
        .form-card { padding: 24px; }
        @media (max-width: 600px) { .form-card { padding: 18px; } }
        
        .form-card h2, .payment h2, .delivery-section h2 { 
          margin: 0 0 16px; font-size: 17px; color: #1f1a1d; font-weight: 800; letter-spacing: -0.2px;
        }

        /* Fields */
        .field { margin-bottom: 20px; }
        .field label { display: block; margin-bottom: 8px; font-size: 13px; font-weight: 700; color: #4a3b42; }
        .field input, .field textarea, .field select { 
          width: 100%; border: 1px solid #e5dce0; border-radius: 12px; outline: none; 
          padding: 14px; background: #faf9f9; color: #1f1a1d; font-size: 16px; 
          transition: all 0.2s ease; 
        }
        @media (min-width: 768px) {
          .field input, .field textarea, .field select { font-size: 14px; padding: 12px 14px; }
        }
        .field input:focus, .field textarea:focus, .field select:focus { 
          border-color: #64172f; background: #fff; box-shadow: 0 0 0 4px rgba(100, 23, 47, 0.08); 
        }
        .field input:disabled, .field textarea:disabled, .field select:disabled { 
          background: #f4f1f2; color: #9a8b92; cursor: not-allowed; opacity: 0.7; 
        }
        .field select { cursor: pointer; appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%238a7a81' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 6l4 4 4-4'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 14px center; padding-right: 40px; }
        
        .error-text { display: block; margin-top: 6px; color: #dc2626; font-size: 12px; font-weight: 600; animation: slideDown 0.2s ease-out; }
        @keyframes slideDown { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }
        .hint { display: block; margin-top: 6px; color: #8a7a81; font-size: 11.5px; }

        .address-grid { display: grid; grid-template-columns: 1fr; gap: 16px; }
        @media (min-width: 600px) { .address-grid { grid-template-columns: 1fr 1fr; gap: 14px; } }

        /* Delivery */
        .delivery-section { margin: 28px 0; padding: 20px; background: #faf9f9; border-radius: 16px; border: 1px solid #f1edef; }
        .delivery-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 16px; }
        .delivery-header h2 { margin: 0; font-size: 16px; }
        .badge { display: inline-flex; align-items: center; gap: 4px; padding: 6px 10px; border-radius: 20px; background: #fff; border: 1px solid #e5dce0; color: #64172f; font-size: 10.5px; font-weight: 800; }
        .badge.free { background: #f0fdf4; border-color: #bbf7d0; color: #166534; }
        
        .delivery-card { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px; border-radius: 14px; background: #fff; border: 1px solid #e5dce0; }
        .delivery-card.free { background: #f0fdf4; border-color: #bbf7d0; }
        .delivery-card.empty { justify-content: center; border-style: dashed; background: transparent; }
        .delivery-info { display: flex; align-items: center; gap: 14px; }
        .delivery-info .icon { font-size: 24px; }
        .delivery-info strong { display: block; color: #1f1a1d; font-size: 14px; font-weight: 800; margin-bottom: 2px; }
        .delivery-info p { margin: 0; color: #8a7a81; font-size: 12px; }
        .amount { font-size: 18px; font-weight: 900; color: #64172f; white-space: nowrap; }
        .amount.free { color: #166534; font-size: 16px; }
        .empty-text { color: #8a7a81; font-size: 13px; font-weight: 600; }

        /* Payment */
        .payment { margin-top: 28px; }
        .payment-option { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px; border: 2px solid #64172f; border-radius: 14px; background: #fdfafb; }
        .payment-option strong { display: block; font-size: 14px; color: #1f1a1d; font-weight: 800; margin-bottom: 4px; }
        .payment-option p { margin: 0; color: #8a7a81; font-size: 12px; }
        .checked { width: 24px; height: 24px; display: grid; place-items: center; border-radius: 50%; background: #64172f; color: #fff; font-size: 12px; font-weight: 900; }

        /* Place Order Button */
        .place-order { 
          width: 100%; margin-top: 24px; padding: 16px; border: 0; border-radius: 14px; 
          background: #64172f; color: #fff; font-size: 15px; font-weight: 800; cursor: pointer; 
          display: flex; align-items: center; justify-content: center; gap: 8px;
          transition: all 0.2s ease; box-shadow: 0 4px 12px rgba(100, 23, 47, 0.2);
        }
        .place-order:hover:not(:disabled) { background: #4a1122; transform: translateY(-2px); box-shadow: 0 6px 16px rgba(100, 23, 47, 0.3); }
        .place-order:disabled { opacity: 0.7; cursor: not-allowed; transform: none; }
        .btn-spinner { width: 16px; height: 16px; border: 2px solid rgba(255, 255, 255, 0.3); border-top-color: #fff; border-radius: 50%; animation: btnSpin 0.8s linear infinite; }
        @keyframes btnSpin { to { transform: rotate(360deg); } }

        /* Summary */
        .summary { padding: 24px; }
        @media (min-width: 900px) { .summary { position: sticky; top: 30px; } }
        @media (max-width: 600px) { .summary { padding: 20px; } }
        
        .summary-title { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 20px; padding-bottom: 16px; border-bottom: 1px solid #f1edef; }
        .summary-title h2 { margin: 0; font-size: 18px; font-weight: 800; color: #1f1a1d; }
        .summary-title span { color: #8a7a81; font-size: 12px; font-weight: 600; }

        .items { display: flex; flex-direction: column; gap: 16px; }
        .item { display: flex; flex-direction: column; gap: 12px; padding-bottom: 16px; border-bottom: 1px dashed #f1edef; }
        .item:last-child { border-bottom: none; padding-bottom: 0; }
        
        .item-top { display: grid; grid-template-columns: 60px 1fr auto; gap: 12px; align-items: start; }
        .item-image { width: 60px; height: 60px; border-radius: 12px; overflow: hidden; background: #f4f1f2; display: grid; place-items: center; font-size: 24px; }
        .item-image img { width: 100%; height: 100%; object-fit: cover; }
        
        .item-info h3 { margin: 0 0 4px; font-size: 13px; line-height: 1.4; color: #1f1a1d; font-weight: 700; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .item-info p { margin: 0 0 4px; color: #64172f; font-size: 11px; font-weight: 600; }
        .item-free-tag { display: inline-block; padding: 2px 6px; border-radius: 6px; background: #f0fdf4; color: #166534; font-size: 9px; font-weight: 800; margin-bottom: 4px; }
        .item-unit-price { display: block; color: #8a7a81; font-size: 11px; font-weight: 600; }
        
        .item-remove { width: 26px; height: 26px; display: grid; place-items: center; border: none; background: #f4f1f2; color: #64172f; border-radius: 50%; font-size: 16px; cursor: pointer; transition: all 0.2s; }
        .item-remove:hover { background: #e8dce1; }
        
        .item-bottom { display: flex; align-items: center; justify-content: space-between; }
        .qty-control { display: flex; align-items: center; border: 1px solid #e5dce0; border-radius: 8px; background: #fff; overflow: hidden; }
        .qty-btn { width: 32px; height: 32px; border: none; background: transparent; font-size: 16px; color: #64172f; cursor: pointer; transition: background 0.2s; }
        .qty-btn:hover { background: #fdfafb; }
        .qty-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .qty-value { width: 32px; text-align: center; font-size: 13px; font-weight: 800; color: #1f1a1d; }
        .item-total { font-size: 14px; font-weight: 900; color: #1f1a1d; }

        .divider { height: 1px; background: #f1edef; margin: 20px 0; }
        
        .summary-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; font-size: 13.5px; color: #4a3b42; }
        .summary-row strong { color: #1f1a1d; font-weight: 700; }
        .summary-row strong.free-value { color: #166534; font-weight: 800; }
        
        .total-row { display: flex; justify-content: space-between; align-items: center; margin-top: 16px; padding-top: 16px; border-top: 1px solid #f1edef; font-size: 16px; font-weight: 800; color: #1f1a1d; }
        .total-row strong { font-size: 20px; color: #64172f; font-weight: 900; }
        
        .secure { display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 20px; padding: 12px; border-radius: 10px; background: #faf9f9; color: #8a7a81; font-size: 12px; font-weight: 600; }
      `}</style>
    </main>
  );
}