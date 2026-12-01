"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../lib/supabase/supabase-client";
import DailyPackingPlan from "../../../components/admin/daily-packing-plan";

// Bangladesh time helpers and resilient order-item parsing.
function getDhakaDateKey(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function formatOrderDate(value: string | Date, withTime = true) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "তারিখ পাওয়া যায়নি";
  return new Intl.DateTimeFormat("en-BD", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
    ...(withTime ? { hour: "numeric", minute: "2-digit", hour12: true } : {}),
  }).format(date);
}

function normalizeOrderPhone(value: unknown) {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (digits.startsWith("880") && digits.length >= 13) digits = `0${digits.slice(3)}`;
  return digits;
}

function getOrderItems(order: any): any[] {
  if (Array.isArray(order?.items)) return order.items;
  if (typeof order?.items === "string") {
    try {
      const parsed = JSON.parse(order.items);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function getItemImage(item: any): string {
  const images = Array.isArray(item?.images) ? item.images : [];
  return String(
    item?.imageUrl ?? item?.image_url ?? item?.thumbnailUrl ??
    item?.thumbnail_url ?? item?.image ?? images[0] ?? ""
  ).trim();
}

function getItemName(item: any) {
  return item?.name || item?.productName || item?.product_name || "Saree";
}

function getOrderPieceCount(order: any) {
  return getOrderItems(order).reduce((sum, item) => {
    const quantity = Number(item?.quantity ?? 1);
    return sum + (Number.isFinite(quantity) && quantity > 0 ? quantity : 1);
  }, 0);
}

function getOrderStatus(order: any) {
  return String(order?.steadfast_delivery_status ?? "processing").toLowerCase();
}

function isPackingExcludedOrder(order: any) {
  const status = String(order?.steadfast_delivery_status ?? "").toLowerCase();
  return (
    order?.fraud_check_status === "blocked" ||
    status === "cancelled" ||
    status === "canceled" ||
    status === "cancelled_approval_pending"
  );
}

function isOrderPackingDone(order: any) {
  const items = getOrderItems(order);
  return items.length > 0 && items.every((item: any) => item?.packingDone === true);
}

// ✨ নতুন: Call Done এবং Call Cancel চেক করার হেল্পার ফাংশন
function isOrderCallDone(order: any) {
  const items = getOrderItems(order);
  return items.length > 0 && items.every((item: any) => item?.callConfirmed === true);
}

function isOrderCallCancelled(order: any) {
  const items = getOrderItems(order);
  return items.length > 0 && items.every((item: any) => item?.callCancelled === true);
}

// ✨ জেলা লিস্ট
const districts = ["ঢাকা", "চট্টগ্রাম", "রাজশাহী", "খুলনা", "বরিশাল", "সিলেট", "রংপুর", "ময়মনসিংহ", "কুমিল্লা", "নারায়ণগঞ্জ", "গাজীপুর", "টাঙ্গাইল", "নরসিংদী", "মুন্সিগঞ্জ", "মানিকগঞ্জ", "কিশোরগঞ্জ", "ফরিদপুর", "গোপালগঞ্জ", "মাদারীপুর", "রাজবাড়ী", "শরীয়তপুর", "কক্সবাজার", "ব্রাহ্মণবাড়িয়া", "চাঁদপুর", "ফেনী", "নোয়াখালী", "লক্ষ্মীপুর", "খাগড়াছড়ি", "রাঙামাটি", "বান্দরবান", "নাটোর", "নওগাঁ", "চাঁপাইনবাবগঞ্জ", "পাবনা", "সিরাজগঞ্জ", "বগুড়া", "জয়পুরহাট", "দিনাজপুর", "ঠাকুরগাঁও", "পঞ্চগড়", "কুড়িগ্রাম", "লালমনিরহাট", "নীলফামারী", "গাইবান্ধা", "যশোর", "সাতক্ষীরা", "বাগেরহাট", "ঝিনাইদহ", "মাগুরা", "নড়াইল", "কুষ্টিয়া", "চুয়াডাঙ্গা", "মেহেরপুর", "ভোলা", "পটুয়াখালী", "পিরোজপুর", "বরগুনা", "ঝালকাঠি", "মৌলভীবাজার", "হবিগঞ্জ", "সুনামগঞ্জ", "জামালপুর", "শেরপুর", "নেত্রকোনা"];

export default function OrdersPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [ordersLoadError, setOrdersLoadError] = useState("");
  const [courierBalance, setCourierBalance] = useState<number | null>(null);
  const [courierBalanceError, setCourierBalanceError] = useState("");
  const [isLoadingBalance, setIsLoadingBalance] = useState(false);
  const [courierBusyAction, setCourierBusyAction] = useState<string | null>(null);
  const [trackingEvents, setTrackingEvents] = useState<any[]>([]);
  const [trackingError, setTrackingError] = useState("");
  const [returnReason, setReturnReason] = useState("Customer requested return");
  const [returnRequestResult, setReturnRequestResult] = useState<any | null>(null);
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [callFilter, setCallFilter] = useState("all"); // ✨ নতুন Call Filter State
  const [dateFilter, setDateFilter] = useState("all");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [deletingOrderId, setDeletingOrderId] = useState<string | null>(null);
  const [packingBusyOrderId, setPackingBusyOrderId] = useState<string | null>(null);
  const [packingFilter, setPackingFilter] = useState("all");

  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ name: "", phone: "", address: "", upazila: "", district: "" });
  const [isUpdating, setIsUpdating] = useState(false);
  const [isRefreshingFraud, setIsRefreshingFraud] = useState(false);

  // ✨ Manual Order Modal State
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualForm, setManualForm] = useState({ name: "", phone: "", district: "", upazila: "", address: "", note: "" });
  const [searchCode, setSearchCode] = useState("");
  const [searchedProduct, setSearchedProduct] = useState<any | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [manualCart, setManualCart] = useState<any[]>([]);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);

  // ✨ Product slider state
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [productSliderSearch, setProductSliderSearch] = useState("");

  // ✨ Mobile sidebar state
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const getAdminToken = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error("Admin session পাওয়া যায়নি। আবার লগইন করো।");
    return session.access_token;
  };

  const loadCourierBalance = async () => {
    setIsLoadingBalance(true);
    setCourierBalanceError("");
    try {
      const token = await getAdminToken();
      const response = await fetch("/api/admin/steadfast?action=balance", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Balance পাওয়া যায়নি।");
      setCourierBalance(Number(result.current_balance));
    } catch (error: any) {
      setCourierBalanceError(error?.message || "Balance পাওয়া যায়নি।");
    } finally {
      setIsLoadingBalance(false);
    }
  };

  const handleCourierAction = async (action: "status" | "tracking" | "return") => {
    if (!selectedOrder || courierBusyAction) return;
    if (action === "return" && !window.confirm("এই parcel-এর জন্য Steadfast-এ Return Request পাঠাবে? এটি সরাসরি parcel cancel করে না; Steadfast-এর approval প্রয়োজন হতে পারে।")) return;

    setCourierBusyAction(action);
    setTrackingError("");
    if (action === "return") setReturnRequestResult(null);
    try {
      const token = await getAdminToken();
      const response = await fetch("/api/admin/steadfast", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action,
          orderId: selectedOrder.id,
          ...(action === "return" ? { reason: returnReason } : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Steadfast request failed.");

      if (action === "status") {
        const refreshed = { ...selectedOrder, steadfast_delivery_status: result.delivery_status };
        setSelectedOrder(refreshed);
        setOrders((previous) => previous.map((item) => item.id === refreshed.id ? refreshed : item));
        alert(`Steadfast status আপডেট হয়েছে: ${result.delivery_status}`);
      } else if (action === "tracking") {
        setTrackingEvents(Array.isArray(result.trackings) ? result.trackings : []);
        if (!Array.isArray(result.trackings) || result.trackings.length === 0) {
          setTrackingError("এই Invoice-এর জন্য এখনো Tracking History পাওয়া যায়নি।");
        }
      } else {
        setReturnRequestResult(result.return_request ?? result);
        alert("Return Request Steadfast-এ পাঠানো হয়েছে। এটি এখনো approval pending থাকতে পারে।");
      }
    } catch (error: any) {
      const message = error?.message || "Steadfast request failed.";
      if (action === "tracking") setTrackingError(message);
      else alert(message);
    } finally {
      setCourierBusyAction(null);
    }
  };

  const handleBookParcel = async () => {
    if (!selectedOrder || courierBusyAction) return;
    if (!window.confirm(`Order ${selectedOrder.order_number || selectedOrder.id} Steadfast-এ বুক করবে? এটি একটি বাস্তব courier booking তৈরি করবে।`)) return;
    setCourierBusyAction("book");
    try {
      const token = await getAdminToken();
      const response = await fetch(`/api/orders/${selectedOrder.id}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Courier booking করা যায়নি।");
      const { data: updatedOrder, error } = await supabase.from("orders").select("*").eq("id", selectedOrder.id).single();
      if (error) throw error;
      if (updatedOrder) {
        setSelectedOrder(updatedOrder);
        setOrders((previous) => previous.map((item) => item.id === updatedOrder.id ? updatedOrder : item));
      }
      alert(`Steadfast booking সফল হয়েছে।\nConsignment ID: ${result.consignment_id}\nTracking Code: ${result.tracking_code}`);
    } catch (error: any) {
      alert(error?.message || "Courier booking করা যায়নি।");
    } finally {
      setCourierBusyAction(null);
    }
  };

  const copyText = async (value: string, label: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      alert(`${label} copy হয়েছে।`);
    } catch {
      alert("Copy করা যায়নি। হাতে select করে copy করো।");
    }
  };

  const handleToggleOrderPacking = async (order: any) => {
    if (!order?.id || packingBusyOrderId) return;
    if (isPackingExcludedOrder(order)) {
      alert("Cancelled বা Fraud Blocked Order প্যাকিং তালিকায় Entry করা যাবে না।");
      return;
    }

    const currentItems = getOrderItems(order);
    if (currentItems.length === 0) {
      alert("এই Order-এ কোনো Product পাওয়া যায়নি।");
      return;
    }

    const nextDone = !isOrderPackingDone(order);
    const packedAt = nextDone ? new Date().toISOString() : null;
    const updatedItems = currentItems.map((item: any) => ({
      ...item,
      packingDone: nextDone,
      packingDoneAt: packedAt,
    }));

    setPackingBusyOrderId(order.id);
    try {
      const { error: updateError } = await supabase
        .from("orders")
        .update({ items: updatedItems })
        .eq("id", order.id);

      if (updateError) throw updateError;

      const { data, error: verifyError } = await supabase
        .from("orders")
        .select("items")
        .eq("id", order.id)
        .maybeSingle();

      if (verifyError) throw verifyError;
      if (!data) {
        throw new Error("Order পাওয়া যায়নি বা database policy update/read আটকেছে।");
      }

      const updatedOrder = { ...order, items: getOrderItems({ items: data.items }) };
      setOrders((previous) => previous.map((item) => item.id === order.id ? updatedOrder : item));
      setSelectedOrder((previous: any) => previous?.id === order.id ? updatedOrder : previous);
    } catch (error: any) {
      alert("Packing Entry Save হয়নি: " + (error?.message || "Unknown error"));
    } finally {
      setPackingBusyOrderId(null);
    }
  };

  // ✨ নতুন: Call Status Update (Done/Cancel/Pending)
  const handleUpdateCallStatus = async (order: any, newStatus: 'done' | 'cancelled' | 'pending') => {
    if (!order?.id || packingBusyOrderId) return;
    const items = getOrderItems(order);
    if (!items.length) return;

    const updatedItems = items.map((item: any) => ({
      ...item,
      callConfirmed: newStatus === 'done',
      callConfirmedAt: newStatus === 'done' ? new Date().toISOString() : null,
      callCancelled: newStatus === 'cancelled',
      callCancelledAt: newStatus === 'cancelled' ? new Date().toISOString() : null,
    }));

    setPackingBusyOrderId(order.id);
    try {
      const { error } = await supabase.from("orders").update({ items: updatedItems }).eq("id", order.id);
      if (error) throw error;
      const { data, error: readError } = await supabase.from("orders").select("items").eq("id", order.id).maybeSingle();
      if (readError) throw readError;
      if (!data) throw new Error("Order পাওয়া যায়নি বা database policy update/read আটকেছে।");
      const updatedOrder = { ...order, items: getOrderItems({ items: data.items }) };
      setOrders((previous) => previous.map((item) => item.id === order.id ? updatedOrder : item));
      setSelectedOrder((previous: any) => previous?.id === order.id ? updatedOrder : previous);
    } catch (error: any) {
      alert("Call status save হয়নি: " + (error?.message || "Unknown error"));
    } finally {
      setPackingBusyOrderId(null);
    }
  };

  useEffect(() => {
    void loadCourierBalance();
  }, []);

  useEffect(() => {
    setTrackingEvents([]);
    setTrackingError("");
    setReturnRequestResult(null);
    setReturnReason("Customer requested return");
  }, [selectedOrder?.id]);

  useEffect(() => {
    const loadOrders = async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Orders load error:", error);
        setOrdersLoadError(error.message || "Supabase থেকে Orders load করা যায়নি।");
        setIsLoading(false);
        return;
      }

      setOrdersLoadError("");
      setOrders(data ?? []);

      setSelectedOrder((prevSelected: any) => {
        if (!prevSelected) return null;
        const updated = (data ?? []).find(o => o.id === prevSelected.id);
        return updated || null;
      });

      setIsLoading(false);
    };

    loadOrders();
    const interval = setInterval(loadOrders, 30000);
    return () => clearInterval(interval);
  }, []);

  // ✨ Load all products when manual modal opens (for slider)
  useEffect(() => {
    if (!isManualModalOpen) return;
    let active = true;
    const load = async () => {
      setIsLoadingProducts(true);
      try {
        const { data, error } = await supabase
          .from("products")
          .select("*")
          .order("created_at", { ascending: false });
        if (!error && active) setAllProducts(data ?? []);
      } catch {
        // silent
      } finally {
        if (active) setIsLoadingProducts(false);
      }
    };
    load();
    return () => { active = false; };
  }, [isManualModalOpen]);

  const filteredSliderProducts = useMemo(() => {
    const term = productSliderSearch.trim().toLowerCase();
    if (!term) return allProducts;
    return allProducts.filter((p) => {
      return (
        String(p?.name ?? "").toLowerCase().includes(term) ||
        String(p?.product_code ?? "").toLowerCase().includes(term)
      );
    });
  }, [allProducts, productSliderSearch]);

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();
    const todayKey = getDhakaDateKey(new Date());
    const monthKey = todayKey.slice(0, 7);
    const oneYearAgo = new Date();
    oneYearAgo.setDate(oneYearAgo.getDate() - 365);
    const oneYearAgoKey = getDhakaDateKey(oneYearAgo);

    return orders.filter((order) => {
      const matchesSearch = !term ||
        String(order.order_number ?? "").toLowerCase().includes(term) ||
        String(order.id ?? "").toLowerCase().includes(term) ||
        String(order.customer_name ?? "").toLowerCase().includes(term) ||
        String(order.phone ?? "").toLowerCase().includes(term);
      if (!matchesSearch) return false;

      const status = getOrderStatus(order);
      let matchesStatus = true;
      if (statusFilter === "cancelled") matchesStatus = status === "cancelled" || status === "canceled" || status === "cancelled_approval_pending";
      else if (statusFilter === "in_review") matchesStatus = status === "in_review";
      else if (statusFilter === "pending") matchesStatus = status === "pending";
      else if (statusFilter === "partial") matchesStatus = status.includes("partial");
      else if (statusFilter === "delivered") matchesStatus = status === "delivered" || status === "delivered_approval_pending";
      else if (statusFilter === "hold") matchesStatus = status === "hold";
      else if (statusFilter === "processing") matchesStatus = status === "processing" || status === "unknown" || !status;

      if (!matchesStatus) return false;

      // ✨ নতুন: Call Filter লজিক
      if (callFilter !== "all") {
        const isDone = isOrderCallDone(order);
        const isCancelled = isOrderCallCancelled(order);
        if (callFilter === "done" && !isDone) return false;
        if (callFilter === "cancelled" && !isCancelled) return false;
        if (callFilter === "pending" && (isDone || isCancelled)) return false;
      }

      if (packingFilter !== "all") {
        if (isPackingExcludedOrder(order)) return false;
        const packed = isOrderPackingDone(order);
        if (packingFilter === "done" && !packed) return false;
        if (packingFilter === "not_entered" && packed) return false;
      }

      const orderDate = getDhakaDateKey(order.created_at);
      if (!orderDate) return false;
      if (dateFilter === "today" && orderDate !== todayKey) return false;
      if (dateFilter === "month" && orderDate.slice(0, 7) !== monthKey) return false;
      if (dateFilter === "year" && orderDate < oneYearAgoKey) return false;
      if (dateFilter === "custom") {
        if (customStartDate && orderDate < customStartDate) return false;
        if (customEndDate && orderDate > customEndDate) return false;
      }
      return true;
    });
  }, [orders, search, statusFilter, dateFilter, customStartDate, customEndDate, packingFilter, callFilter]);

  const pendingCount = orders.filter((o) => o.steadfast_delivery_status === "pending").length;
  const processingCount = orders.filter((o) => o.steadfast_delivery_status === "in_review" || o.steadfast_delivery_status === "processing").length;
  const deliveredCount = orders.filter((o) => o.steadfast_delivery_status === "delivered").length;

  const getStatusBadge = (order: any) => {
    const status = String(order.steadfast_delivery_status ?? "processing").toLowerCase();
    if (order.fraud_check_status === "blocked") return <span className="status-badge blocked">🚫 Fraud Blocked</span>;
    if (status === "in_review") return <span className="status-badge review">⏳ In Review</span>;
    if (status === "pending") return <span className="status-badge pending">📦 Pending</span>;
    if (status.includes("partial")) return <span className="status-badge partial">🟠 Partial</span>;
    if (status === "delivered_approval_pending") return <span className="status-badge review">✅ Delivered · Pending</span>;
    if (status === "delivered") return <span className="status-badge delivered">✅ Delivered</span>;
    if (status === "cancelled_approval_pending") return <span className="status-badge review">↩️ Cancel · Pending</span>;
    if (status === "cancelled" || status === "canceled") return <span className="status-badge cancelled">❌ Cancelled</span>;
    if (status === "hold") return <span className="status-badge pending">⏸ On Hold</span>;
    if (status === "unknown" || status === "unknown_approval_pending") return <span className="status-badge default">? Unknown</span>;
    return <span className="status-badge default">⏳ Processing</span>;
  };

  const handleRefreshFraud = async () => {
    if (!selectedOrder) return;
    setIsRefreshingFraud(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Session not found");
      const response = await fetch(`/api/orders/${selectedOrder.id}/fraud-check`, { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` } });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message);
      const { data: updatedOrder } = await supabase.from("orders").select("*").eq("id", selectedOrder.id).single();
      if (updatedOrder) {
        setSelectedOrder(updatedOrder);
        setOrders(prev => prev.map(o => o.id === updatedOrder.id ? updatedOrder : o));
      }
      alert("ফ্রড রিপোর্ট সফলভাবে আপডেট হয়েছে!");
    } catch (error: any) {
      alert("আপডেট করতে সমস্যা হয়েছে: " + error.message);
    } finally {
      setIsRefreshingFraud(false);
    }
  };

  const handleEditClick = () => {
    if (!selectedOrder) return;
    if (selectedOrder.steadfast_tracking_code) {
      alert("এই অর্ডারটি ইতিমধ্যে Steadfast-এ বুক করা হয়েছে।");
      return;
    }
    setEditForm({ name: selectedOrder.customer_name || "", phone: selectedOrder.phone || "", address: selectedOrder.address || "", upazila: selectedOrder.upazila || "", district: selectedOrder.district || "" });
    setIsEditing(true);
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setIsUpdating(true);
    try {
      const { error } = await supabase.from("orders").update({ customer_name: editForm.name, phone: editForm.phone, address: editForm.address, upazila: editForm.upazila, district: editForm.district }).eq("id", selectedOrder.id);
      if (error) throw error;
      const updatedOrder = { ...selectedOrder, customer_name: editForm.name, phone: editForm.phone, address: editForm.address, upazila: editForm.upazila, district: editForm.district };
      setOrders((prev) => prev.map(o => o.id === updatedOrder.id ? updatedOrder : o));
      setSelectedOrder(updatedOrder);
      setIsEditing(false);
      alert("অর্ডার সফলভাবে আপডেট হয়েছে!");
    } catch (err: any) {
      alert("আপডেট করতে সমস্যা হয়েছে: " + err.message);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteOrder = async (order: any) => {
    if (!order?.id || deletingOrderId) return;

    const hasCourierBooking = Boolean(
      order.steadfast_tracking_code ||
      order.steadfast_consignment_id ||
      order.steadfast_booking_status === "booked"
    );
    const warning = hasCourierBooking
      ? "\n\nসতর্কতা: এই অর্ডার Steadfast-এ বুক করা হয়েছে। এখানে ডিলিট করলে শুধু ওয়েবসাইটের অর্ডার রেকর্ড মুছবে; Steadfast courier booking বাতিল হবে না। আগে Steadfast থেকে parcel cancel করে নাও।"
      : "";

    const confirmed = window.confirm(
      `তুমি কি নিশ্চিতভাবে এই অর্ডারটি ডিলিট করতে চাও?\nOrder: ${order.order_number || order.id}${warning}\n\nডিলিট করলে এটি Orders list ও database থেকে মুছে যাবে।`
    );
    if (!confirmed) return;

    setDeletingOrderId(order.id);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Admin login পাওয়া যায়নি। আবার লগইন করো।");

      const response = await fetch(`/api/orders/${order.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "অর্ডার ডিলিট করা যায়নি।");
      }

      setOrders((previous) => previous.filter((item) => item.id !== order.id));
      setSelectedOrder((previous: any) => previous?.id === order.id ? null : previous);
      alert("অর্ডারটি database থেকে সফলভাবে ডিলিট হয়েছে।");
    } catch (error: any) {
      alert("অর্ডার ডিলিট করতে সমস্যা হয়েছে: " + (error?.message || "Unknown error"));
    } finally {
      setDeletingOrderId(null);
    }
  };

  // ==========================================
  // ✨ MANUAL ORDER LOGIC
  // ==========================================

  const handleProductSearch = async () => {
    if (!searchCode.trim()) return;
    setIsSearching(true);
    setSearchedProduct(null);

    const term = searchCode.trim();

    try {
      let { data, error } = await supabase
        .from("products")
        .select("*")
        .or(`product_code.ilike.%${term}%,name.ilike.%${term}%`)
        .limit(1)
        .maybeSingle();

      if (!data && !error) {
        const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(term);
        if (isUUID) {
          const { data: idData, error: idError } = await supabase
            .from("products")
            .select("*")
            .eq("id", term)
            .maybeSingle();
          data = idData;
          error = idError;
        }
      }

      if (error) {
        console.error("Search error:", error);
        alert(`সার্চ করতে সমস্যা হয়েছে: ${error.message}`);
      } else if (!data) {
        alert(`"${term}" দিয়ে কোনো প্রোডাক্ট পাওয়া যায়নি!`);
      } else {
        setSearchedProduct(data);
      }
    } catch (err: any) {
      console.error(err);
      alert("সার্চে একটি অপ্রত্যাশিত সমস্যা হয়েছে।");
    } finally {
      setIsSearching(false);
    }
  };

  const addToManualCart = (product: any, qty: number, blouseOption: string) => {
    if (qty > product.stock_quantity) {
      alert(`স্টকে মাত্র ${product.stock_quantity}টি আছে!`);
      return;
    }

    let unitPrice = 0;
    if (product.price_type === "single") {
      unitPrice = product.single_discount_price ?? product.single_price;
    } else {
      if (blouseOption === "withBlouse") {
        unitPrice = product.discount_with_blouse_price ?? product.with_blouse_price;
      } else {
        unitPrice = product.discount_without_blouse_price ?? product.without_blouse_price;
      }
    }

    const newItem = {
      productId: product.id,
      name: product.name,
      code: product.product_code,
      price: Number(unitPrice),
      quantity: Number(qty),
      blouseOption: product.price_type === "single" ? "withoutBlouse" : blouseOption,
      isFreeDelivery: Boolean(product.is_free_delivery),
      totalPrice: Number(unitPrice) * Number(qty)
    };

    setManualCart([...manualCart, newItem]);
    setSearchedProduct(null);
    setSearchCode("");
  };

  const removeFromManualCart = (index: number) => {
    setManualCart(manualCart.filter((_, i) => i !== index));
  };

  const handleManualSubmit = async () => {
    if (!manualForm.name || !manualForm.phone || !manualForm.district || !manualForm.address) {
      alert("কাস্টমারের নাম, ফোন, জেলা এবং ঠিকানা অবশ্যই দিতে হবে!");
      return;
    }
    if (manualCart.length === 0) {
      alert("কমপক্ষে ১টি প্রোডাক্ট যোগ করুন!");
      return;
    }

    setIsPlacingOrder(true);

    try {
      const finalDeliveryType = manualForm.district === "ঢাকা" ? "insideDhaka" : "outsideDhaka";

      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: manualForm.name,
          phone: manualForm.phone,
          district: manualForm.district,
          upazila: manualForm.upazila || "N/A",
          address: manualForm.address,
          note: manualForm.note || "Manual Order from Admin",
          delivery_type: finalDeliveryType,
          items: manualCart.map(item => ({
            productId: item.productId,
            quantity: item.quantity,
            blouseOption: item.blouseOption
          }))
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "অর্ডার প্লেস করা যায়নি।");
      }

      alert(`সফলভাবে অর্ডার প্লেস হয়েছে! অর্ডার নাম্বার: ${result.order_number}`);
      setIsManualModalOpen(false);
      setManualForm({ name: "", phone: "", district: "", upazila: "", address: "", note: "" });
      setManualCart([]);
      setSearchedProduct(null);
      setSearchCode("");
      setProductSliderSearch("");

      const { data } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
      setOrders(data ?? []);

    } catch (error: any) {
      alert("অর্ডার প্লেস করতে সমস্যা হয়েছে: " + error.message);
    } finally {
      setIsPlacingOrder(false);
    }
  };

  const manualSubtotal = manualCart.reduce((sum, item) => sum + item.totalPrice, 0);
  const hasFreeDelivery = manualCart.some(item => item.isFreeDelivery);
  const manualDeliveryCharge = hasFreeDelivery ? 0 : (manualForm.district === "ঢাকা" ? 110 : 130);
  const manualGrandTotal = manualSubtotal + manualDeliveryCharge;

  return (
    <div className="admin-page">
      <div className={`sidebar-overlay ${isSidebarOpen ? "open" : ""}`} onClick={() => setIsSidebarOpen(false)} />

      <aside className={`sidebar ${isSidebarOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="logo">SC</div>
          <div>
            <div className="brand-name">Saree Craftline</div>
            <div className="brand-subtitle">Admin Panel</div>
          </div>
        </div>
        <div className="menu-title">MAIN MENU</div>
        <nav className="menu">
          <Link href="/admin" className="menu-item"><span className="menu-icon">📊</span><span>Dashboard</span></Link>
          <Link href="/admin/products" className="menu-item"><span className="menu-icon">🛍️</span><span>Products</span></Link>
          <Link href="/admin/categories" className="menu-item"><span className="menu-icon">📁</span><span>Categories</span></Link>
          <Link href="/admin/orders" className="menu-item active"><span className="menu-icon">📦</span><span>Orders</span></Link>
          <Link href="/admin/settings" className="menu-item"><span className="menu-icon">⚙️</span><span>Settings</span></Link>
        </nav>
        <div className="sidebar-bottom">
          <Link href="/" className="view-store"><span>🛒</span> View Store</Link>
        </div>
      </aside>

      <main className="main-content">
        <div className="top-header">
          <div className="header-left">
            <button className="mobile-menu-btn" onClick={() => setIsSidebarOpen(true)} aria-label="Open menu">
              ☰
            </button>
            <div>
              <div className="eyebrow">SAREE CRAFTLINE</div>
              <h1>Orders</h1>
            </div>
          </div>
          <button className="manual-order-btn" onClick={() => setIsManualModalOpen(true)}>
            <span className="manual-order-plus">＋</span>
            <span>Manual Order</span>
          </button>
        </div>

        {ordersLoadError && (
          <div className="orders-load-error">
            <strong>Orders load করা যায়নি</strong>
            <span>{ordersLoadError}</span>
            <small>Supabase Environment Variables ও orders table-এর SELECT permission / RLS পরীক্ষা করো।</small>
          </div>
        )}

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon">🛒</div>
            <div><div className="stat-label">TOTAL</div><div className="stat-value">{orders.length}</div></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon pending">⏳</div>
            <div><div className="stat-label">PENDING</div><div className="stat-value">{pendingCount}</div></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon processing">📦</div>
            <div><div className="stat-label">PROCESSING</div><div className="stat-value">{processingCount}</div></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon delivered">✓</div>
            <div><div className="stat-label">DELIVERED</div><div className="stat-value">{deliveredCount}</div></div>
          </div>
        </div>

        <DailyPackingPlan
          orders={orders}
          onOrderUpdated={(updatedOrder) => {
            setOrders((previous) =>
              previous.map((item) =>
                item.id === updatedOrder.id ? updatedOrder : item
              )
            );
            setSelectedOrder((previous: any) =>
              previous?.id === updatedOrder.id ? updatedOrder : previous
            );
          }}
        />

        <section className="courier-summary-card">
          <div className="courier-summary-copy">
            <span className="courier-summary-label">STEADFAST MERCHANT</span>
            <strong>Courier Account Balance</strong>
            <small>{courierBalanceError ? courierBalanceError : "API থেকে সর্বশেষ Balance"}</small>
          </div>
          <div className="courier-summary-value">
            <strong>{isLoadingBalance ? "লোড হচ্ছে…" : courierBalance === null ? "—" : `৳ ${courierBalance.toLocaleString("en-BD")}`}</strong>
            <button type="button" className="refresh-fraud-btn" onClick={loadCourierBalance} disabled={isLoadingBalance}>
              {isLoadingBalance ? "Wait…" : "↻ Refresh"}
            </button>
          </div>
        </section>

        <div className="search-card">
          <div className="filter-toolbar">
            <div className="search-box">
              <span>⌕</span>
              <input type="text" placeholder="Order / Customer / Phone..." value={search} onChange={(event) => setSearch(event.target.value)} />
              {search && <button type="button" className="clear-search" onClick={() => setSearch("")}>×</button>}
            </div>
            <select className="filter-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by order status">
              <option value="all">All Status</option>
              <option value="cancelled">Cancelled</option>
              <option value="in_review">In Review</option>
              <option value="pending">Pending</option>
              <option value="partial">Partial Delivered</option>
              <option value="delivered">Delivered</option>
              <option value="hold">On Hold</option>
              <option value="processing">Processing / Unknown</option>
            </select>
            {/* ✨ নতুন: Call Filter */}
            <select className="filter-select call-filter-select" value={callFilter} onChange={(event) => setCallFilter(event.target.value)} aria-label="Filter by call status">
              <option value="all">All Calls</option>
              <option value="pending">Call Pending</option>
              <option value="done">Call Done</option>
              <option value="cancelled">Call Cancelled</option>
            </select>
            <select className="filter-select packing-filter-select" value={packingFilter} onChange={(event) => setPackingFilter(event.target.value)} aria-label="Filter orders by packing entry">
              <option value="all">All Packing</option>
              <option value="not_entered">Not Entry</option>
              <option value="done">Done</option>
            </select>
            <select className="filter-select date-preset" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} aria-label="Filter orders by date">
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="month">This Month</option>
              <option value="year">Last 1 Year</option>
              <option value="custom">Custom Date</option>
            </select>
          </div>
          {dateFilter === "custom" && (
            <div className="custom-date-row">
              <label>From <input type="date" value={customStartDate} onChange={(event) => setCustomStartDate(event.target.value)} /></label>
              <label>To <input type="date" value={customEndDate} min={customStartDate || undefined} onChange={(event) => setCustomEndDate(event.target.value)} /></label>
              <button type="button" className="reset-filter-btn" onClick={() => { setCustomStartDate(""); setCustomEndDate(""); }}>Reset</button>
            </div>
          )}
          <div className="filter-result-line">Showing <strong>{filteredOrders.length}</strong> of <strong>{orders.length}</strong> orders</div>
        </div>

        <div className={`split-layout ${selectedOrder ? "has-selected-order" : ""}`}>
          <section className="management-card order-list-pane">
            <div className="card-header">
              <div><div className="section-label">ORDER MANAGEMENT</div><h2>All Orders</h2></div>
              <div className="order-count">{filteredOrders.length} / {orders.length}</div>
            </div>

            {isLoading ? (
              <div className="order-loading"><div className="loading-spinner"></div><h3>Loading Orders...</h3></div>
            ) : filteredOrders.length === 0 ? (
              <div className="empty-state"><div className="empty-icon">📦</div><h3>No Orders Found</h3><p>সার্চ অথবা filter পরিবর্তন করে দেখো।</p></div>
            ) : (
              <div className="orders-list">
                {filteredOrders.map((order) => {
                  const items = getOrderItems(order);
                  const pieces = getOrderPieceCount(order);
                  const packed = isOrderPackingDone(order);
                  const packingExcluded = isPackingExcludedOrder(order);
                  const callDone = isOrderCallDone(order);
                  const callCancelled = isOrderCallCancelled(order);

                  return (
                    <div className={`order-card ${selectedOrder?.id === order.id ? "active" : ""}`} key={order.id} onClick={() => { setSelectedOrder(order); setIsEditing(false); }}>
                      <div className="order-summary-row">
                        <div className="order-summary-info">
                          <span className="order-number">{order.order_number || order.id}</span>
                          <strong>{order.customer_name}</strong>
                          <span className="order-card-date">🗓 {formatOrderDate(order.created_at, true)}</span>
                          {order.steadfast_consignment_id ? (
                            <div className="order-card-consignment">
                              <span>CONSIGNMENT ID</span>
                              <strong>{order.steadfast_consignment_id}</strong>
                              <button type="button" onClick={(event) => { event.stopPropagation(); void copyText(String(order.steadfast_consignment_id), "Consignment ID"); }}>Copy</button>
                            </div>
                          ) : (
                            <span className="order-card-not-booked">Steadfast: Not booked</span>
                          )}
                          <div className="order-contact-actions" onClick={(event) => event.stopPropagation()}>
                            <span className="order-contact-number">☎ {order.phone || "নম্বর নেই"}</span>
                            {order.phone && <a className="order-call-btn" href={`tel:${normalizeOrderPhone(order.phone)}`}>☎ Call</a>}
                            {order.phone && <button type="button" className="order-copy-phone" onClick={() => void copyText(String(order.phone), "Phone")}>Copy</button>}
                            
                            {/* ✨ নতুন: Mark Call Done এবং Mark Call Cancel বাটন */}
                            {order.phone && (
                              <>
                                <button 
                                  type="button" 
                                  className={`order-call-done-btn ${callDone ? "is-done" : ""}`} 
                                  disabled={packingBusyOrderId === order.id} 
                                  onClick={() => void handleUpdateCallStatus(order, callDone ? 'pending' : 'done')}
                                >
                                  {callDone ? "✓ Call Done" : "Mark Call Done"}
                                </button>
                                <button 
                                  type="button" 
                                  className={`order-call-cancel-btn ${callCancelled ? "is-cancelled" : ""}`} 
                                  disabled={packingBusyOrderId === order.id} 
                                  onClick={() => void handleUpdateCallStatus(order, callCancelled ? 'pending' : 'cancelled')}
                                >
                                  {callCancelled ? "✕ Call Cancelled" : "Mark Call Cancel"}
                                </button>
                              </>
                            )}
                          </div>
                          <div className="order-mini-products">
                            {items.slice(0, 4).map((item: any, index: number) => {
                              const imageUrl = getItemImage(item);
                              return (
                                <button
                                  type="button"
                                  className="mini-product"
                                  key={`${order.id}-${index}`}
                                  title={`${getItemName(item)} × ${item.quantity ?? 1}`}
                                  disabled={!imageUrl}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    if (imageUrl) setPreviewImage({ url: imageUrl, title: getItemName(item) });
                                  }}
                                  aria-label={`${getItemName(item)} preview`}
                                >
                                  {imageUrl ? <img src={imageUrl} alt={getItemName(item)} loading="lazy" /> : <span className="mini-product-placeholder">🧵</span>}
                                  <span className="mini-product-qty">×{item.quantity ?? 1}</span>
                                </button>
                              );
                            })}
                            {items.length > 4 && <span className="more-products">+{items.length - 4}</span>}
                            <span className="piece-count">{pieces} পিস · {items.length} ডিজাইন</span>
                          </div>
                          {order.fraud_check_status && (
                            <span className="fraud-mini-text">
                              {order.fraud_check_status === "passed" ? "✅ Safe" : order.fraud_check_status === "blocked" ? "🚫 Blocked" : "⚠ Review"}
                              {order.fraud_score ? ` (${order.fraud_score})` : ""}
                            </span>
                          )}
                        </div>
                        <div className="order-summary-right">
                          <div className="order-card-status">{getStatusBadge(order)}</div>
                          <strong className="order-summary-total">৳ {Number(order.total ?? 0).toLocaleString("en-BD")}</strong>
                          {packingExcluded ? (
                            <span className="packing-excluded-label">Not for packing</span>
                          ) : (
                            <button
                              type="button"
                              className={`order-packing-entry-btn ${packed ? "is-done" : ""}`}
                              title={packed ? "Undo packing" : "Mark all packed"}
                              disabled={packingBusyOrderId === order.id || getOrderItems(order).length === 0}
                              onClick={(event) => {
                                event.stopPropagation();
                                void handleToggleOrderPacking(order);
                              }}
                            >
                              {packingBusyOrderId === order.id ? "…" : packed ? "✓ Done" : "＋ Entry"}
                            </button>
                          )}
                          <button
                            type="button"
                            className="delete-order-btn"
                            title="Delete order"
                            disabled={deletingOrderId === order.id}
                            onClick={(event) => { event.stopPropagation(); void handleDeleteOrder(order); }}
                          >{deletingOrderId === order.id ? "…" : "🗑"}</button>
                          <span className="order-expand-icon">{selectedOrder?.id === order.id ? "−" : "+"}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <aside className={`order-details-pane ${selectedOrder ? "is-open-mobile" : ""}`}>
            {selectedOrder ? (
              <div className="details-card">
                <div className="details-header">
                  <div><span className="details-order-num">{selectedOrder.order_number || selectedOrder.id}</span><h2>{selectedOrder.customer_name}</h2></div>
                  <div className="details-header-actions">
                    <button className="edit-details" onClick={handleEditClick} title="Edit Order">✏️</button>
                    <button className="delete-details" onClick={() => void handleDeleteOrder(selectedOrder)} disabled={deletingOrderId === selectedOrder.id} title="Delete Order">{deletingOrderId === selectedOrder.id ? "…" : "🗑"}</button>
                    <button
                      className="close-details"
                      onClick={() => setSelectedOrder(null)}
                      type="button"
                      aria-label="Back to order list"
                    >
                      <span className="details-close-icon">×</span>
                      <span className="details-back-label">← Back</span>
                    </button>
                  </div>
                </div>
                <div className="details-content">
                  {getStatusBadge(selectedOrder)}
                  {isEditing ? (
                    <form onSubmit={handleUpdateOrder} className="edit-form">
                      <div className="edit-field"><label>Customer Name</label><input type="text" value={editForm.name} onChange={(e) => setEditForm({...editForm, name: e.target.value})} required /></div>
                      <div className="edit-field"><label>Phone</label><input type="text" value={editForm.phone} onChange={(e) => setEditForm({...editForm, phone: e.target.value})} required /></div>
                      <div className="edit-field"><label>District</label><input type="text" value={editForm.district} onChange={(e) => setEditForm({...editForm, district: e.target.value})} required /></div>
                      <div className="edit-field"><label>Upazila</label><input type="text" value={editForm.upazila} onChange={(e) => setEditForm({...editForm, upazila: e.target.value})} required /></div>
                      <div className="edit-field"><label>Address</label><textarea value={editForm.address} onChange={(e) => setEditForm({...editForm, address: e.target.value})} rows={3} required /></div>
                      <div className="edit-actions"><button type="button" onClick={() => setIsEditing(false)} className="btn-cancel">Cancel</button><button type="submit" className="btn-save" disabled={isUpdating}>{isUpdating ? "Saving..." : "Save"}</button></div>
                    </form>
                  ) : (
                    <div className="order-grid">
                      <div className="order-date-banner">
                        <span>🗓 ORDER PLACED ON</span>
                        <strong>{formatOrderDate(selectedOrder.created_at, true)}</strong>
                        <small>Order ID: {selectedOrder.order_number || selectedOrder.id}</small>
                      </div>
                      <section className="courier-order-panel">
                        <div className="courier-order-heading">
                          <div><span>COURIER</span><strong>Steadfast Parcel</strong></div>
                          {getStatusBadge(selectedOrder)}
                        </div>
                        <div className="courier-id-grid">
                          <div><small>Website Order Number</small><strong>{selectedOrder.order_number || "—"}</strong><button type="button" onClick={() => void copyText(String(selectedOrder.order_number || ""), "Order Number")}>Copy</button></div>
                          <div><small>Database Order ID</small><strong>{selectedOrder.id || "—"}</strong><button type="button" onClick={() => void copyText(String(selectedOrder.id || ""), "Order ID")}>Copy</button></div>
                          <div><small>Consignment ID</small><strong>{selectedOrder.steadfast_consignment_id || "Not booked"}</strong>{selectedOrder.steadfast_consignment_id && <button type="button" onClick={() => void copyText(String(selectedOrder.steadfast_consignment_id), "Consignment ID")}>Copy</button>}</div>
                          <div><small>Tracking Code</small><strong>{selectedOrder.steadfast_tracking_code || "Not available"}</strong>{selectedOrder.steadfast_tracking_code && <button type="button" onClick={() => void copyText(String(selectedOrder.steadfast_tracking_code), "Tracking Code")}>Copy</button>}</div>
                        </div>
                        <div className="courier-actions">
                          {selectedOrder.steadfast_tracking_code && (
                            <>
                              <a className="courier-primary-link" href={`https://steadfast.com.bd/t/${encodeURIComponent(String(selectedOrder.steadfast_tracking_code))}`} target="_blank" rel="noreferrer">↗ Track</a>
                              <button type="button" className="courier-action-btn" onClick={() => void copyText(`https://steadfast.com.bd/t/${encodeURIComponent(String(selectedOrder.steadfast_tracking_code))}`, "Tracking Link")}>Copy Link</button>
                            </>
                          )}
                          {selectedOrder.steadfast_booking_status === "not_booked" && (
                            <button type="button" className="courier-book-btn" onClick={handleBookParcel} disabled={!!courierBusyAction}>{courierBusyAction === "book" ? "Booking…" : "＋ Book Parcel"}</button>
                          )}
                          {(selectedOrder.steadfast_consignment_id || selectedOrder.steadfast_tracking_code || selectedOrder.order_number) && (
                            <button type="button" className="courier-action-btn" onClick={() => void handleCourierAction("status")} disabled={!!courierBusyAction}>{courierBusyAction === "status" ? "Checking…" : "↻ Refresh"}</button>
                          )}
                          {selectedOrder.order_number && (
                            <button type="button" className="courier-action-btn" onClick={() => void handleCourierAction("tracking")} disabled={!!courierBusyAction}>{courierBusyAction === "tracking" ? "Loading…" : "☷ Timeline"}</button>
                          )}
                        </div>
                        {trackingError && <p className="courier-inline-error">{trackingError}</p>}
                        {trackingEvents.length > 0 && (
                          <div className="tracking-timeline">
                            <strong>Parcel Tracking</strong>
                            {trackingEvents.map((event: any, index: number) => {
                              const eventDate = event.created_at || event.updated_at || event.date || event.timestamp;
                              const eventText = event.text || event.status || event.description || event.message || event.details || event.note || "Tracking update";
                              return <div className="tracking-event" key={event.id || `${index}-${String(eventText)}`}><span className="tracking-event-dot"/><div><strong>{String(eventText)}</strong>{eventDate && <small>{formatOrderDate(eventDate, true)}</small>}</div></div>;
                            })}
                          </div>
                        )}
                        {(selectedOrder.steadfast_tracking_code || selectedOrder.steadfast_consignment_id) && (
                          <div className="return-request-box">
                            <label htmlFor="returnReason">Return Request</label>
                            <textarea id="returnReason" value={returnReason} onChange={(event) => setReturnReason(event.target.value)} rows={2} maxLength={500} />
                            <button type="button" className="return-request-btn" onClick={() => void handleCourierAction("return")} disabled={!!courierBusyAction || !returnReason.trim()}>{courierBusyAction === "return" ? "Sending…" : "Request Return"}</button>
                            <small>Return Request পাঠালে parcel সঙ্গে সঙ্গে cancel হয় না।</small>
                            {returnRequestResult && <div className="return-result"><strong>Response</strong><span>ID: {String(returnRequestResult.id || returnRequestResult.return_request_id || returnRequestResult.consignment_id || "Created")}</span><span>Status: {String(returnRequestResult.status || "Pending")}</span></div>}
                          </div>
                        )}
                      </section>
                      <div className="order-history-panel">
                        <div className="order-history-heading">
                          <div><span>📚 CUSTOMER HISTORY</span><strong>এই নম্বরের শেষ ৫টি অর্ডার</strong></div>
                          <b>{orders.filter((item) => normalizeOrderPhone(item.phone) === normalizeOrderPhone(selectedOrder.phone)).length} টি</b>
                        </div>
                        <div className="order-history-list">
                          {orders
                            .filter((item) => normalizeOrderPhone(item.phone) === normalizeOrderPhone(selectedOrder.phone))
                            .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
                            .slice(0, 5)
                            .map((historyOrder: any) => (
                              <button type="button" className={`history-order-row ${historyOrder.id === selectedOrder.id ? "current" : ""}`} key={historyOrder.id} onClick={() => { setSelectedOrder(historyOrder); setIsEditing(false); }}>
                                <span className="history-order-main"><strong>{historyOrder.order_number || historyOrder.id}</strong><small>{formatOrderDate(historyOrder.created_at, true)}</small></span>
                                <span className="history-order-side">{getStatusBadge(historyOrder)}<strong>৳ {Number(historyOrder.total ?? 0).toLocaleString("en-BD")}</strong></span>
                              </button>
                            ))}
                          {orders.filter((item) => normalizeOrderPhone(item.phone) === normalizeOrderPhone(selectedOrder.phone)).length === 0 && <p className="history-empty">এই নম্বরে আর কোনো অর্ডার পাওয়া যায়নি।</p>}
                        </div>
                      </div>
                      <div className="fraud-panel">
                        <div className="fraud-header"><span>Steadfast Fraud Report</span><button className="refresh-fraud-btn" onClick={handleRefreshFraud} disabled={isRefreshingFraud}>{isRefreshingFraud ? "Wait..." : "🔄 Refresh"}</button></div>
                        <div className="fraud-main-content">
                          <div className="donut-container"><div className="donut-chart" style={{ "--delivered": `${selectedOrder.fraud_delivery_ratio ?? 0}%` } as React.CSSProperties}><div className="donut-inner"></div></div></div>
                          <div className="fraud-legend-container">
                            <div className="fraud-legend">
                              <div className="legend-item"><span className="dot delivered-dot"></span>Delivered: <strong>{selectedOrder.fraud_delivery_ratio == null ? "—" : `${selectedOrder.fraud_delivery_ratio}%`}</strong></div>
                              <div className="legend-item"><span className="dot cancelled-dot"></span>Cancelled: <strong>{selectedOrder.fraud_cancellation_ratio == null ? "—" : `${selectedOrder.fraud_cancellation_ratio}%`}</strong></div>
                            </div>
                            <div className="success-rate">Success: <strong>{selectedOrder.fraud_delivery_ratio == null ? "—" : `${selectedOrder.fraud_delivery_ratio}%`}</strong></div>
                          </div>
                        </div>
                        <div className="fraud-bottom-boxes">
                          <div className="info-box"><span className="box-icon">📦</span><div className="box-text"><span className="box-label">TOTAL</span><strong className="box-value" style={{ color: "#2eaa8f" }}>{selectedOrder.fraud_total_parcels == null || selectedOrder.fraud_total_parcels === "" ? "—" : Number(selectedOrder.fraud_total_parcels).toLocaleString("en-BD")}</strong></div></div>
                          <div className="info-box"><span className="box-icon">✅</span><div className="box-text"><span className="box-label">DELIVERED</span><strong className="box-value">{selectedOrder.fraud_total_delivered == null || selectedOrder.fraud_total_delivered === "" ? "—" : Number(selectedOrder.fraud_total_delivered).toLocaleString("en-BD")}</strong></div></div>
                          <div className="info-box"><span className="box-icon">↩️</span><div className="box-text"><span className="box-label">CANCELLED</span><strong className="box-value">{selectedOrder.fraud_total_cancelled == null || selectedOrder.fraud_total_cancelled === "" ? "—" : Number(selectedOrder.fraud_total_cancelled).toLocaleString("en-BD")}</strong></div></div>
                          <div className="info-box"><span className="box-icon">🛡️</span><div className="box-text"><span className="box-label">REPORTS</span><strong className="box-value">{selectedOrder.fraud_total_reports ?? 0}</strong></div></div>
                        </div>
                      </div>
                      <div className="order-info-block"><span>📞 Phone</span><strong>{selectedOrder.phone}</strong></div>
                      <div className="order-info-block"><span>📍 Address</span><strong>{selectedOrder.address}, {selectedOrder.upazila}, {selectedOrder.district}</strong></div>
                      <div className="order-info-block"><span>🚚 Delivery</span><strong>{selectedOrder.delivery_type === "insideDhaka" ? "Inside Dhaka" : "Outside Dhaka"}</strong></div>
                      {selectedOrder.steadfast_tracking_code && (<div className="order-info-block tracking-highlight"><span>📦 Steadfast Tracking</span><strong>{selectedOrder.steadfast_tracking_code}</strong></div>)}
                      <div className="order-items">
                        <div className="order-section-title">🛍️ Products ({getOrderPieceCount(selectedOrder)} পিস)</div>
                        {getOrderItems(selectedOrder).map((item: any, index: number) => {
                          const imageUrl = getItemImage(item);
                          const quantity = Number(item.quantity ?? 1);
                          const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
                          const lineTotal = Number(item.totalPrice ?? item.total_price ?? (unitPrice * quantity));
                          return (
                            <div className="order-product-card" key={`${selectedOrder.id}-${index}`}>
                              <button
                                type="button"
                                className="order-product-image"
                                disabled={!imageUrl}
                                onClick={() => imageUrl && setPreviewImage({ url: imageUrl, title: getItemName(item) })}
                                aria-label={`${getItemName(item)} preview`}
                              >
                                {imageUrl ? <img src={imageUrl} alt={getItemName(item)} loading="lazy" /> : <span>🧵</span>}
                              </button>
                              <div className="order-product-info">
                                <strong>{getItemName(item)}</strong>
                                <span>Code: {item.productCode || item.code || item.product_code || "—"}</span>
                                <span>Qty: {quantity} {item.blouseOption === "withBlouse" ? "· Blouse ✓" : item.blouseOption === "withoutBlouse" ? "· No Blouse" : ""}</span>
                              </div>
                              <div className="order-product-price">
                                {lineTotal > 0 && <strong>৳ {lineTotal.toLocaleString("en-BD")}</strong>}
                                {unitPrice > 0 && <small>৳ {unitPrice.toLocaleString("en-BD")}</small>}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="order-price-summary">
                        <div><span>Subtotal</span><strong>৳ {Number(selectedOrder.subtotal ?? 0).toLocaleString("en-BD")}</strong></div>
                        <div><span>Delivery</span><strong>৳ {Number(selectedOrder.delivery_charge ?? 0).toLocaleString("en-BD")}</strong></div>
                        <div className="order-grand-total"><span>Total</span><strong>৳ {Number(selectedOrder.total ?? 0).toLocaleString("en-BD")}</strong></div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="details-empty"><div className="details-empty-icon">👈</div><h3>Select an Order</h3><p>বাম দিকের লিস্ট থেকে যেকোনো অর্ডারে ক্লিক করুন।</p></div>
            )}
          </aside>
        </div>
      </main>

      {previewImage && (
        <div
          className="image-preview-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Product image preview"
          onClick={() => setPreviewImage(null)}
        >
          <div className="image-preview-dialog" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="image-preview-close" onClick={() => setPreviewImage(null)} aria-label="Close">×</button>
            <img src={previewImage.url} alt={previewImage.title} />
            <div className="image-preview-caption">{previewImage.title}</div>
          </div>
        </div>
      )}

      {/* ============================================
          ✨ MANUAL ORDER MODAL
      ============================================ */}
      {isManualModalOpen && (
        <div className="modal-overlay" onClick={() => setIsManualModalOpen(false)}>
          <div className="manual-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-header-title">
                <span className="modal-grip" />
                <h2>🛒 Create Manual Order</h2>
              </div>
              <button className="close-modal" onClick={() => setIsManualModalOpen(false)} aria-label="Close">×</button>
            </div>

            <div className="modal-body">
              {/* কাস্টমার ইনফো */}
              <div className="form-section">
                <h3><span>👤</span> Customer Info</h3>
                <div className="input-grid">
                  <input type="text" placeholder="Customer Name *" value={manualForm.name} onChange={e => setManualForm({...manualForm, name: e.target.value})} />
                  <input type="tel" placeholder="Phone Number *" value={manualForm.phone} onChange={e => setManualForm({...manualForm, phone: e.target.value})} />
                  <select value={manualForm.district} onChange={e => setManualForm({...manualForm, district: e.target.value})}>
                    <option value="">Select District *</option>
                    {districts.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                  <input type="text" placeholder="Upazila" value={manualForm.upazila} onChange={e => setManualForm({...manualForm, upazila: e.target.value})} />
                  <textarea placeholder="Full Address *" value={manualForm.address} onChange={e => setManualForm({...manualForm, address: e.target.value})} rows={2} className="full-width" />
                  <textarea placeholder="Note (Optional)" value={manualForm.note} onChange={e => setManualForm({...manualForm, note: e.target.value})} rows={1} className="full-width" />
                </div>
              </div>

              {/* প্রোডাক্ট সার্চ + স্লাইডার */}
              <div className="form-section">
                <h3><span>🛍️</span> Add Products</h3>

                <div className="product-search-box">
                  <input type="text" placeholder="Enter Product Code (e.g. SC-A1B2C3)" value={searchCode} onChange={e => setSearchCode(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleProductSearch()} />
                  <button onClick={handleProductSearch} disabled={isSearching}>{isSearching ? "…" : "Search"}</button>
                </div>

                {/* সার্চ রেজাল্ট / সিলেক্টেড */}
                {searchedProduct && (
                  <div className="searched-product-card">
                    <div className="product-info">
                      <img src={searchedProduct.images?.[searchedProduct.thumbnail_index ?? 0] || searchedProduct.images?.[0]} alt={searchedProduct.name} className="search-thumb" />
                      <div>
                        <h4>{searchedProduct.name}</h4>
                        <p>Code: {searchedProduct.product_code}</p>
                        <p>Stock: {searchedProduct.stock_quantity} · {searchedProduct.price_type}</p>
                        {searchedProduct.is_free_delivery && <span className="free-delivery-tag">🚚 Free Delivery</span>}
                      </div>
                    </div>
                    <div className="add-controls">
                      <div className="input-row">
                        <label>Qty:</label>
                        <input type="number" id="manualQty" defaultValue={1} min={1} max={searchedProduct.stock_quantity} />
                      </div>
                      {searchedProduct.price_type === "blouse" && (
                        <div className="input-row">
                          <label>Type:</label>
                          <select id="manualBlouse">
                            <option value="withoutBlouse">Without Blouse</option>
                            <option value="withBlouse">With Blouse</option>
                          </select>
                        </div>
                      )}
                      <button className="add-btn" onClick={() => {
                        const qty = Number((document.getElementById("manualQty") as HTMLInputElement).value);
                        const blouse = (document.getElementById("manualBlouse") as HTMLSelectElement)?.value || "withoutBlouse";
                        addToManualCart(searchedProduct, qty, blouse);
                      }}>＋ Add to Cart</button>
                    </div>
                  </div>
                )}

                {/* ✨ Product Slider — সব প্রোডাক্ট দেখে সিলেক্ট */}
                <div className="product-slider-section">
                  <div className="product-slider-head">
                    <div>
                      <span className="slider-label">BROWSE ALL PRODUCTS</span>
                      <strong>স্লাইড করে প্রোডাক্ট দেখুন</strong>
                    </div>
                    <input
                      type="text"
                      className="slider-search"
                      placeholder="🔍 Filter products…"
                      value={productSliderSearch}
                      onChange={(e) => setProductSliderSearch(e.target.value)}
                    />
                  </div>

                  {isLoadingProducts ? (
                    <div className="product-slider-loading">
                      <div className="loading-spinner-sm" />
                      Loading products…
                    </div>
                  ) : filteredSliderProducts.length === 0 ? (
                    <div className="product-slider-empty">
                      {productSliderSearch ? "No matching products" : "No products available"}
                    </div>
                  ) : (
                    <div className="product-slider">
                      {filteredSliderProducts.map((p) => {
                        const pImg = Array.isArray(p.images) ? (p.images[p.thumbnail_index ?? 0] || p.images[0]) : "";
                        const pPrice = p.price_type === "single"
                          ? (p.single_discount_price ?? p.single_price ?? 0)
                          : (p.discount_without_blouse_price ?? p.without_blouse_price ?? 0);
                        const isSelected = searchedProduct?.id === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            className={`product-slide-card ${isSelected ? "selected" : ""}`}
                            onClick={() => setSearchedProduct(p)}
                          >
                            <div className="slide-img-wrap">
                              {pImg ? <img src={pImg} alt={p.name} loading="lazy" /> : <span>🧵</span>}
                              {p.is_free_delivery && <span className="slide-badge">FREE 🚚</span>}
                            </div>
                            <div className="slide-info">
                              <strong>{p.name}</strong>
                              <small>{p.product_code}</small>
                              <span className="slide-price">৳ {Number(pPrice).toLocaleString("en-BD")}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* সিলেক্ট করা লিস্ট */}
              <div className="selected-items-list">
                <h3>Selected Items ({manualCart.length})</h3>
                {manualCart.length === 0 ? (
                  <p className="empty-text">কোনো প্রোডাক্ট সিলেক্ট করা হয়নি।</p>
                ) : (
                  manualCart.map((item, idx) => (
                    <div className="selected-item" key={idx}>
                      <div className="selected-item-info">
                        <strong>{item.name}</strong>
                        <span>x{item.quantity} · {item.blouseOption === "withBlouse" ? "Blouse ✓" : "No Blouse"} {item.isFreeDelivery && "🚚"}</span>
                      </div>
                      <div className="selected-item-side">
                        <strong>৳ {item.totalPrice}</strong>
                        <button onClick={() => removeFromManualCart(idx)} aria-label="Remove">×</button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* হিসাব */}
              <div className="order-summary-box">
                <div><span>Subtotal</span><strong>৳ {manualSubtotal}</strong></div>
                <div><span>Delivery Charge</span><strong>{hasFreeDelivery ? "FREE 🎉" : `৳ ${manualDeliveryCharge}`}</strong></div>
                <div className="grand-total"><span>Total</span><strong>৳ {manualGrandTotal}</strong></div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="cancel-btn" onClick={() => setIsManualModalOpen(false)}>Cancel</button>
              <button className="proceed-btn" onClick={handleManualSubmit} disabled={isPlacingOrder || manualCart.length === 0}>
                {isPlacingOrder ? "Placing…" : "Place Order →"}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        *, *::before, *::after { box-sizing: border-box; }

        :root {
          --brand: #64172f;
          --brand-light: #8b2145;
          --brand-soft: #f7eef2;
          --brand-glow: rgba(100, 23, 47, 0.12);
          --ink: #241820;
          --ink-soft: #4a3540;
          --muted: #8b7b85;
          --line: #efe6ec;
          --line-soft: #f6f1f4;
          --bg: #faf7fa;
          --card: #ffffff;
          --green: #17a673;
          --green-soft: #e6f7ef;
          --amber: #e8a13a;
          --amber-soft: #fdf3e0;
          --red: #d64550;
          --red-soft: #fce9eb;
          --blue: #4a76c9;
          --blue-soft: #eaf0fb;
          --radius-sm: 10px;
          --radius: 14px;
          --radius-lg: 20px;
          --shadow-sm: 0 1px 2px rgba(35, 15, 28, 0.04);
          --shadow: 0 4px 14px rgba(35, 15, 28, 0.06);
          --shadow-lg: 0 14px 40px rgba(35, 15, 28, 0.12);
          --shadow-brand: 0 6px 20px rgba(100, 23, 47, 0.22);
        }

        html { -webkit-text-size-adjust: 100%; }
        body {
          margin: 0;
          font-family: "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
          background: var(--bg);
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
        }

        .admin-page {
          min-height: 100vh;
          display: flex;
          background:
            radial-gradient(1200px 600px at -10% -10%, #fbeef4 0%, transparent 60%),
            radial-gradient(900px 500px at 110% 10%, #f2ecf9 0%, transparent 55%),
            var(--bg);
          color: var(--ink);
          overflow-x: clip;
        }

        .admin-page button, .admin-page input, .admin-page select, .admin-page textarea {
          -webkit-tap-highlight-color: transparent;
          font-family: inherit;
        }

        /* ===========================================
           SIDEBAR
        =========================================== */
        .sidebar {
          width: 240px;
          min-height: 100vh;
          background: linear-gradient(180deg, #2a1a22 0%, #1c1119 55%, #150c12 100%);
          color: #fff;
          padding: 22px 15px;
          position: fixed;
          inset: 0 auto 0 0;
          display: flex;
          flex-direction: column;
          z-index: 40;
          transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .sidebar-overlay {
          display: none;
          position: fixed;
          inset: 0;
          background: rgba(20, 8, 15, 0.55);
          backdrop-filter: blur(3px);
          z-index: 39;
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.3s;
        }
        .sidebar-overlay.open { opacity: 1; pointer-events: auto; }

        .brand { display: flex; align-items: center; gap: 11px; padding: 0 6px 22px; border-bottom: 1px solid rgba(255, 255, 255, 0.08); }
        .logo {
          width: 42px; height: 42px; border-radius: 13px;
          background: linear-gradient(135deg, #8b2145, #64172f);
          display: flex; align-items: center; justify-content: center;
          font-size: 15px; font-weight: 800;
          box-shadow: 0 4px 14px rgba(139, 33, 69, 0.4);
        }
        .brand-name { font-size: 13px; font-weight: 800; margin-bottom: 3px; }
        .brand-subtitle { font-size: 10px; color: #b7aab3; }
        .menu-title { font-size: 9px; letter-spacing: 1.6px; color: #887983; font-weight: 800; margin: 24px 8px 12px; }
        .menu { display: flex; flex-direction: column; gap: 5px; }
        .menu-item {
          height: 44px; padding: 0 13px; border-radius: 11px;
          display: flex; align-items: center; gap: 12px;
          color: #c7bcc4; text-decoration: none;
          font-size: 12.5px; font-weight: 700;
          transition: background 0.2s, color 0.2s, transform 0.2s;
        }
        .menu-item:hover { background: rgba(255, 255, 255, 0.06); color: #fff; }
        .menu-item.active {
          color: #fff;
          background: linear-gradient(90deg, rgba(139, 33, 69, 0.42), rgba(139, 33, 69, 0.15));
          box-shadow: inset 3px 0 0 #8b2145;
        }
        .menu-icon { width: 18px; text-align: center; font-size: 15px; }
        .sidebar-bottom { margin-top: auto; padding-top: 20px; }
        .view-store {
          height: 44px; border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 11px;
          display: flex; align-items: center; justify-content: center; gap: 9px;
          color: #d7cdd4; text-decoration: none; font-size: 11.5px; font-weight: 700;
          transition: background 0.2s;
        }
        .view-store:hover { background: rgba(255,255,255,0.06); }

        /* ===========================================
           MAIN
        =========================================== */
        .main-content {
          margin-left: 240px;
          width: calc(100% - 240px);
          padding: 28px 26px 60px;
          min-height: 100vh;
          animation: pageFadeIn 0.5s ease;
        }
        @keyframes pageFadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }

        .top-header {
          display: flex; align-items: center; justify-content: space-between;
          margin-bottom: 22px; gap: 12px; flex-wrap: wrap;
        }
        .header-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
        .mobile-menu-btn {
          display: none; width: 42px; height: 42px; border-radius: 12px;
          border: 1px solid var(--line); background: #fff; color: var(--brand);
          font-size: 20px; align-items: center; justify-content: center;
          cursor: pointer; flex-shrink: 0;
          box-shadow: var(--shadow-sm);
          transition: transform 0.15s, background 0.15s;
        }
        .mobile-menu-btn:active { transform: scale(0.94); background: var(--brand-soft); }

        .eyebrow { color: var(--brand); font-size: 9px; letter-spacing: 1.7px; font-weight: 900; margin-bottom: 5px; }
        h1 { margin: 0; font-size: 28px; font-weight: 900; letter-spacing: -0.02em; }

        .manual-order-btn {
          background: linear-gradient(135deg, #8b2145, #64172f);
          color: #fff; border: none;
          padding: 12px 20px; border-radius: 12px;
          font-weight: 800; font-size: 13px;
          cursor: pointer;
          display: inline-flex; align-items: center; gap: 7px;
          box-shadow: var(--shadow-brand);
          transition: transform 0.18s, box-shadow 0.18s;
        }
        .manual-order-btn:hover { transform: translateY(-2px); box-shadow: 0 10px 26px rgba(100, 23, 47, 0.32); }
        .manual-order-btn:active { transform: translateY(0) scale(0.98); }
        .manual-order-plus { font-size: 16px; }

        /* ===========================================
           STATS
        =========================================== */
        .stats-grid {
          display: grid; grid-template-columns: repeat(4, 1fr);
          gap: 12px; margin-bottom: 16px;
        }
        .stat-card {
          background: var(--card);
          border: 1px solid var(--line);
          border-radius: var(--radius);
          padding: 15px;
          display: flex; align-items: center; gap: 12px;
          box-shadow: var(--shadow-sm);
          transition: transform 0.2s, box-shadow 0.2s;
          animation: cardPop 0.4s ease backwards;
        }
        .stat-card:nth-child(1) { animation-delay: 0.02s; }
        .stat-card:nth-child(2) { animation-delay: 0.06s; }
        .stat-card:nth-child(3) { animation-delay: 0.1s; }
        .stat-card:nth-child(4) { animation-delay: 0.14s; }
        @keyframes cardPop { from { opacity: 0; transform: translateY(8px) scale(0.98); } to { opacity: 1; transform: none; } }
        .stat-card:hover { transform: translateY(-2px); box-shadow: var(--shadow); }
        .stat-icon {
          width: 42px; height: 42px; border-radius: 12px;
          background: var(--brand-soft);
          display: flex; align-items: center; justify-content: center;
          font-size: 18px; flex-shrink: 0;
        }
        .stat-icon.pending { background: var(--amber-soft); }
        .stat-icon.processing { background: var(--blue-soft); }
        .stat-icon.delivered { background: var(--green-soft); }
        .stat-label { font-size: 8px; letter-spacing: 1.1px; color: var(--muted); font-weight: 900; margin-bottom: 4px; }
        .stat-value { font-size: 20px; font-weight: 900; letter-spacing: -0.02em; }

        /* ===========================================
           SEARCH / FILTER
        =========================================== */
        .search-card {
          background: var(--card);
          border: 1px solid var(--line);
          border-radius: var(--radius);
          padding: 13px;
          margin-bottom: 16px;
          box-shadow: var(--shadow-sm);
        }
        .filter-toolbar {
          display: grid;
          grid-template-columns: minmax(180px, 1fr) 130px 130px 130px 130px;
          gap: 8px; align-items: center;
        }
        .search-box {
          height: 44px; border: 1px solid var(--line); border-radius: 11px;
          display: flex; align-items: center; gap: 8px;
          padding: 0 13px; color: var(--muted);
          background: #fff;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .search-box:focus-within { border-color: var(--brand); box-shadow: 0 0 0 3px var(--brand-glow); }
        .search-box span { font-size: 18px; }
        .search-box input { border: 0; outline: 0; width: 100%; font-size: 12.5px; background: transparent; color: var(--ink); }
        .clear-search { width: 24px; height: 24px; border: 0; border-radius: 50%; background: var(--line-soft); color: var(--brand); font-size: 16px; cursor: pointer; }

        .filter-select, .custom-date-row input {
          height: 44px; min-width: 0;
          border: 1px solid var(--line); border-radius: 11px;
          background: #fff; color: var(--ink-soft);
          padding: 0 12px; outline: none;
          font-size: 12px; font-weight: 700; cursor: pointer;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .filter-select:focus, .custom-date-row input:focus { border-color: var(--brand); box-shadow: 0 0 0 3px var(--brand-glow); }

        .custom-date-row { display: flex; flex-wrap: wrap; align-items: end; gap: 10px; margin-top: 12px; padding-top: 12px; border-top: 1px dashed var(--line); }
        .custom-date-row label { display: grid; gap: 5px; color: var(--muted); font-size: 10px; font-weight: 800; }
        .custom-date-row input { height: 38px; }
        .reset-filter-btn { height: 38px; padding: 0 13px; border: 1px solid var(--line); border-radius: 9px; background: #fff; color: var(--brand); font-size: 11px; font-weight: 800; cursor: pointer; }

        .filter-result-line { margin-top: 10px; color: var(--muted); font-size: 10.5px; }
        .filter-result-line strong { color: var(--brand); }

        /* ===========================================
           SPLIT LAYOUT
        =========================================== */
        .split-layout {
          display: grid;
          grid-template-columns: 1fr 460px;
          gap: 18px; align-items: flex-start;
        }

        .management-card {
          background: var(--card);
          border: 1px solid var(--line);
          border-radius: var(--radius-lg);
          overflow: hidden;
          box-shadow: var(--shadow-sm);
        }
        .card-header {
          padding: 16px 20px; border-bottom: 1px solid var(--line-soft);
          display: flex; justify-content: space-between; align-items: center;
          background: linear-gradient(135deg, #fff, #fdfafc);
        }
        .section-label { font-size: 8px; letter-spacing: 1.5px; color: var(--brand); font-weight: 900; margin-bottom: 4px; }
        .card-header h2 { margin: 0; font-size: 17px; letter-spacing: -0.01em; }
        .order-count { font-size: 11px; color: var(--brand); font-weight: 800; padding: 6px 12px; border-radius: 20px; background: var(--brand-soft); }

        /* ===========================================
           ORDER LIST
        =========================================== */
        .orders-list { display: grid; gap: 9px; padding: 14px; }

        .order-card {
          border: 1px solid var(--line);
          border-radius: 13px;
          background: #fff;
          cursor: pointer;
          transition: border-color 0.2s, box-shadow 0.2s, transform 0.2s;
          animation: orderIn 0.3s ease backwards;
        }
        @keyframes orderIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
        .order-card:hover { border-color: #dcb9c8; box-shadow: var(--shadow); transform: translateY(-1px); }
        .order-card.active {
          border-color: var(--brand);
          box-shadow: 0 0 0 2px var(--brand-glow), var(--shadow);
          transform: translateX(2px);
        }

        .order-summary-row { display: flex; align-items: flex-start; justify-content: space-between; padding: 11px 12px; gap: 12px; }
        .order-summary-info { display: grid; gap: 4px; flex: 1; min-width: 0; }

        .order-number {
          display: inline-block; font-size: 10.5px; color: var(--brand);
          font-weight: 900; letter-spacing: 0.02em;
          padding: 2px 7px; border-radius: 6px; background: var(--brand-soft);
          width: fit-content;
        }
        .order-summary-info > strong { display: block; color: var(--ink); font-size: 13.5px; font-weight: 800; }
        .order-card-date { display: block; margin-top: 3px; color: var(--muted); font-size: 10px; font-weight: 600; }
        .order-card-not-booked { display: inline-block; margin-top: 6px; color: #b0a2ab; font-size: 9px; font-weight: 700; }

        .order-card-consignment {
          display: flex; align-items: center; flex-wrap: wrap; gap: 5px 9px;
          margin-top: 7px; padding: 7px 10px; width: fit-content; max-width: 100%;
          border: 1px solid #cce8dc; border-radius: 9px; background: #f1faf5;
        }
        .order-card-consignment span { width: 100%; color: #668879; font-size: 8px; letter-spacing: 0.8px; font-weight: 900; }
        .order-card-consignment strong { color: #137451; font-size: 15px; line-height: 1.2; font-weight: 900; overflow-wrap: anywhere; }
        .order-card-consignment button { border: 1px solid #c5e4d5; border-radius: 6px; background: #fff; color: #19744f; padding: 4px 8px; font-size: 9px; font-weight: 800; cursor: pointer; }

        .order-contact-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
        .order-contact-number { color: #55434d; font-size: 10.5px; font-weight: 800; }
        .order-call-btn, .order-copy-phone, .order-call-done-btn, .order-call-cancel-btn {
          display: inline-flex; align-items: center; justify-content: center;
          min-height: 28px; padding: 4px 10px;
          border: 1px solid var(--line); border-radius: 7px;
          background: #fff; color: #65515c;
          font-size: 9.5px; font-weight: 800;
          text-decoration: none; cursor: pointer;
          transition: transform 0.15s, background 0.15s;
        }
        .order-call-btn { border-color: #c8e6d8; background: #f0faf5; color: #167650; }
        .order-call-done-btn.is-done { border-color: #bfe5d4; background: var(--green-soft); color: #16865f; }
        
        /* ✨ নতুন: Call Cancel বাটনের স্টাইল */
        .order-call-cancel-btn.is-cancelled { border-color: #f8d6d9; background: var(--red-soft); color: var(--red); }
        
        .order-call-btn:hover, .order-copy-phone:hover, .order-call-done-btn:hover, .order-call-cancel-btn:hover { transform: translateY(-1px); }
        .order-call-done-btn:disabled, .order-call-cancel-btn:disabled { opacity: 0.55; cursor: wait; }

        .order-mini-products { display: flex; align-items: center; gap: 5px; margin-top: 7px; flex-wrap: wrap; }
        .mini-product {
          width: 38px; height: 38px; position: relative; display: block; padding: 0;
          border: 1px solid var(--line); border-radius: 8px;
          background: var(--line-soft); overflow: hidden; cursor: zoom-in;
          transition: transform 0.15s;
        }
        .mini-product:hover:not(:disabled) { transform: scale(1.06); }
        .mini-product:disabled { cursor: default; }
        .mini-product img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .mini-product-placeholder { display: flex; width: 100%; height: 100%; align-items: center; justify-content: center; font-size: 17px; }
        .mini-product-qty {
          position: absolute; right: 2px; bottom: 2px;
          background: var(--brand); color: #fff;
          border-radius: 5px; padding: 1px 4px;
          font-size: 8px; font-weight: 900;
        }
        .more-products { color: var(--brand); background: var(--brand-soft); border-radius: 7px; padding: 5px 8px; font-size: 10px; font-weight: 900; }
        .piece-count { color: #786a72; font-size: 10px; font-weight: 800; margin-left: 3px; }
        .fraud-mini-text { display: block; font-size: 10px; color: var(--muted); margin-top: 4px; font-weight: 700; }

        .order-summary-right {
          display: flex; align-items: center; gap: 8px;
          flex-shrink: 0; flex-wrap: wrap; justify-content: flex-end;
        }
        .order-card-status { display: flex; }
        .order-summary-total { color: var(--brand); font-size: 14px; font-weight: 900; }
        .order-packing-entry-btn {
          min-width: 66px; border: 1px solid var(--line);
          background: var(--line-soft); color: var(--brand);
          border-radius: 8px; padding: 7px 10px;
          font-size: 10px; font-weight: 900; cursor: pointer; white-space: nowrap;
          transition: background 0.15s;
        }
        .order-packing-entry-btn:hover { background: var(--brand-soft); }
        .order-packing-entry-btn.is-done { border-color: #bfe5d4; background: var(--green-soft); color: #16865f; }
        .order-packing-entry-btn:disabled { opacity: 0.55; cursor: wait; }
        .packing-excluded-label { color: #a09299; font-size: 8.5px; font-weight: 800; white-space: nowrap; }
        .order-expand-icon {
          width: 26px; height: 26px; display: flex; align-items: center; justify-content: center;
          border-radius: 7px; background: var(--brand-soft); color: var(--brand);
          font-size: 14px; font-weight: 900;
        }
        .delete-order-btn, .delete-details {
          width: 28px; height: 28px; border: 1px solid var(--line);
          border-radius: 8px; background: #fff; color: var(--red);
          font-size: 13px; cursor: pointer;
          transition: background 0.15s;
        }
        .delete-order-btn:hover, .delete-details:hover { background: var(--red-soft); }
        .delete-order-btn:disabled, .delete-details:disabled { opacity: 0.5; cursor: wait; }

        /* ===========================================
           ORDER DETAILS PANE
        =========================================== */
        .order-details-pane {
          position: sticky; top: 20px;
          min-height: 500px; max-height: calc(100vh - 40px);
          display: flex; flex-direction: column;
        }
        .details-empty {
          background: #fff; border: 1px dashed #d5bcc8;
          border-radius: var(--radius-lg); height: 100%; min-height: 400px;
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          text-align: center; color: var(--muted); padding: 24px;
        }
        .details-empty-icon { font-size: 40px; margin-bottom: 14px; opacity: 0.6; }
        .details-empty h3 { margin: 0 0 6px; color: var(--ink); font-size: 16px; }
        .details-empty p { margin: 0; font-size: 12px; }

        .details-card {
          background: #fff; border: 1px solid var(--line);
          border-radius: var(--radius-lg); height: 100%;
          display: flex; flex-direction: column; overflow: hidden;
          box-shadow: var(--shadow-sm);
          animation: detailIn 0.35s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes detailIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }

        .details-header {
          padding: 18px 20px; border-bottom: 1px solid var(--line-soft);
          background: linear-gradient(180deg, #fff, #fdfafc);
          display: flex; align-items: center; justify-content: space-between;
          position: sticky; top: 0; z-index: 5;
        }
        .details-order-num { font-size: 11px; color: var(--brand); font-weight: 800; display: block; margin-bottom: 3px; }
        .details-header h2 { margin: 0; font-size: 17px; color: var(--ink); }
        .details-header-actions { display: flex; gap: 6px; flex-shrink: 0; }
        .edit-details, .close-details {
          width: 32px; height: 32px; border: 0; border-radius: 9px;
          background: var(--brand-soft); color: var(--brand);
          font-size: 14px; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
        }
        .details-back-label { display: none; }
        .details-content { padding: 18px; overflow-y: auto; flex: 1; }

        /* ===========================================
           STATUS BADGE
        =========================================== */
        .status-badge {
          display: inline-flex; align-items: center;
          padding: 4px 10px; border-radius: 7px;
          font-size: 9px; font-weight: 900; letter-spacing: 0.01em;
          margin-bottom: 12px; white-space: nowrap;
        }
        .status-badge.blocked { background: #2d2d2d; color: #fafafa; }
        .status-badge.review { background: #fff3cd; color: #856404; }
        .status-badge.pending { background: var(--amber-soft); color: #a05a00; }
        .status-badge.delivered { background: var(--green-soft); color: #155724; }
        .status-badge.cancelled { background: var(--red-soft); color: #721c24; }
        .status-badge.partial { background: #fff0dc; color: #9c5b00; }
        .status-badge.default { background: var(--line-soft); color: #756570; }

        /* ===========================================
           DETAIL SECTIONS
        =========================================== */
        .order-grid { display: grid; gap: 12px; }
        .order-info-block { padding: 12px 14px; border-radius: 11px; background: #fff; border: 1px solid var(--line-soft); }
        .order-info-block span { display: block; color: var(--muted); font-size: 10px; font-weight: 700; margin-bottom: 3px; }
        .order-info-block strong { color: var(--ink-soft); font-size: 13px; font-weight: 800; }
        .tracking-highlight { background: #eef8f3; border-color: #c1e8d1; }
        .tracking-highlight span { color: #1f6a42; }
        .tracking-highlight strong { color: #1f6a42; }

        .order-items { padding: 12px; border-radius: 11px; background: #fff; border: 1px solid var(--line-soft); }
        .order-section-title { font-size: 11px; font-weight: 900; color: var(--brand); margin-bottom: 10px; letter-spacing: 0.02em; }
        .order-product-card { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px dashed var(--line-soft); }
        .order-product-card:last-child { border-bottom: 0; padding-bottom: 0; }
        .order-product-image {
          width: 58px; height: 68px; flex: 0 0 58px; padding: 0;
          border: 1px solid var(--line); border-radius: 9px;
          overflow: hidden; background: var(--line-soft);
          display: flex; align-items: center; justify-content: center;
          font-size: 21px; cursor: zoom-in;
          transition: transform 0.15s;
        }
        .order-product-image:hover:not(:disabled) { transform: scale(1.04); }
        .order-product-image:disabled { cursor: default; }
        .order-product-image img { width: 100%; height: 100%; object-fit: cover; }
        .order-product-info { flex: 1; min-width: 0; display: grid; gap: 4px; }
        .order-product-info strong { color: var(--ink); font-size: 11.5px; line-height: 1.4; }
        .order-product-info span { color: var(--muted); font-size: 9.5px; overflow-wrap: anywhere; }
        .order-product-price { flex: 0 0 auto; display: grid; gap: 4px; text-align: right; }
        .order-product-price strong { color: var(--brand); font-size: 11.5px; }
        .order-product-price small { color: var(--muted); font-size: 8.5px; }

        .order-price-summary { padding: 14px; border-radius: 11px; background: linear-gradient(180deg, #fff, #fdfafc); border: 1px solid var(--line-soft); display: grid; gap: 8px; }
        .order-price-summary div { display: flex; justify-content: space-between; font-size: 12px; color: #555; }
        .order-grand-total { margin-top: 5px; padding-top: 11px; border-top: 1px dashed var(--line); font-size: 17px !important; font-weight: 900; color: var(--brand) !important; }

        .order-date-banner {
          display: grid; gap: 6px; padding: 15px;
          border: 1px solid var(--line); border-radius: 12px;
          background: linear-gradient(135deg, #fdf5f9, #fff);
        }
        .order-date-banner span { color: var(--brand); font-size: 9px; letter-spacing: 1.1px; font-weight: 900; }
        .order-date-banner strong { color: var(--ink); font-size: 16px; line-height: 1.35; }
        .order-date-banner small { color: var(--muted); font-size: 10px; font-weight: 700; overflow-wrap: anywhere; }

        /* ===========================================
           COURIER PANEL
        =========================================== */
        .courier-order-panel { display: grid; gap: 11px; padding: 13px; border: 1px solid var(--line); border-radius: 12px; background: #fff; }
        .courier-order-heading { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
        .courier-order-heading > div { display: grid; gap: 3px; }
        .courier-order-heading span { color: var(--brand); font-size: 8px; font-weight: 900; letter-spacing: 1px; }
        .courier-order-heading strong { color: var(--ink); font-size: 12px; }
        .courier-order-heading .status-badge { margin: 0; }

        .courier-id-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .courier-id-grid > div {
          min-width: 0; display: grid; gap: 5px; padding: 9px;
          border: 1px solid var(--line-soft); border-radius: 9px; background: #fdfafc;
        }
        .courier-id-grid small { color: var(--muted); font-size: 9px; font-weight: 700; }
        .courier-id-grid strong { overflow-wrap: anywhere; color: var(--ink-soft); font-size: 10px; }
        .courier-id-grid button { justify-self: start; padding: 3px 8px; border: 1px solid var(--line); border-radius: 6px; background: #fff; color: var(--brand); font-size: 9px; font-weight: 800; cursor: pointer; }

        .courier-actions { display: flex; flex-wrap: wrap; gap: 6px; }
        .courier-primary-link, .courier-action-btn, .courier-book-btn, .return-request-btn {
          display: inline-flex; align-items: center; justify-content: center;
          min-height: 34px; padding: 7px 11px;
          border-radius: 8px; font-size: 10.5px; font-weight: 800;
          text-decoration: none; cursor: pointer;
          transition: transform 0.15s, background 0.15s;
        }
        .courier-primary-link, .courier-book-btn { border: 1px solid var(--brand); background: var(--brand); color: #fff; }
        .courier-primary-link:hover, .courier-book-btn:hover { background: var(--brand-light); }
        .courier-action-btn { border: 1px solid var(--line); background: #fff; color: var(--brand); }
        .courier-action-btn:hover { background: var(--brand-soft); }
        .courier-action-btn:disabled, .courier-book-btn:disabled, .return-request-btn:disabled { opacity: 0.55; cursor: wait; }
        .courier-inline-error { margin: 0; color: var(--red); font-size: 10px; }

        .tracking-timeline { display: grid; gap: 9px; padding: 11px; border-radius: 9px; background: var(--line-soft); }
        .tracking-timeline > strong { color: var(--ink-soft); font-size: 10px; }
        .tracking-event { position: relative; display: flex; align-items: flex-start; gap: 9px; min-height: 33px; }
        .tracking-event-dot { width: 8px; height: 8px; flex: 0 0 8px; margin-top: 4px; border-radius: 50%; background: var(--brand); box-shadow: 0 0 0 3px var(--line-soft); }
        .tracking-event > div { display: grid; gap: 3px; }
        .tracking-event strong { color: var(--ink-soft); font-size: 10px; }
        .tracking-event small { color: var(--muted); font-size: 9px; }

        .return-request-box { display: grid; gap: 7px; padding-top: 10px; border-top: 1px dashed var(--line); }
        .return-request-box label { color: #70435a; font-size: 10px; font-weight: 900; }
        .return-request-box textarea { width: 100%; padding: 9px; border: 1px solid var(--line); border-radius: 8px; resize: vertical; font: inherit; font-size: 10.5px; outline: none; }
        .return-request-btn { justify-self: start; border: 1px solid #d5bcc8; background: var(--brand-soft); color: var(--brand); }
        .return-request-box > small { color: var(--muted); font-size: 9px; line-height: 1.45; }
        .return-result { display: grid; gap: 4px; padding: 9px; border: 1px solid #b9e5d1; border-radius: 8px; background: #f1fbf5; color: #286c4b; font-size: 10px; }

        /* ===========================================
           CUSTOMER HISTORY
        =========================================== */
        .order-history-panel { border: 1px solid var(--line); border-radius: 12px; padding: 12px; background: #fff; }
        .order-history-heading { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 9px; }
        .order-history-heading > div { display: grid; gap: 3px; }
        .order-history-heading span { color: var(--brand); font-size: 8px; letter-spacing: 1px; font-weight: 900; }
        .order-history-heading strong { color: var(--ink); font-size: 12px; }
        .order-history-heading > b { flex-shrink: 0; padding: 5px 8px; border-radius: 20px; background: var(--brand-soft); color: var(--brand); font-size: 9px; }
        .order-history-list { display: grid; gap: 6px; }
        .history-order-row {
          width: 100%; display: flex; justify-content: space-between; align-items: center;
          gap: 10px; text-align: left; border: 1px solid var(--line-soft);
          border-radius: 9px; background: #fdfafc; padding: 9px; cursor: pointer;
          transition: border-color 0.15s, background 0.15s;
        }
        .history-order-row:hover { background: var(--brand-soft); }
        .history-order-row.current { border-color: var(--brand); background: var(--brand-soft); }
        .history-order-main, .history-order-side { display: grid; gap: 3px; }
        .history-order-main strong { color: var(--brand); font-size: 10px; overflow-wrap: anywhere; }
        .history-order-main small { color: var(--muted); font-size: 9px; }
        .history-order-side { justify-items: end; }
        .history-order-side .status-badge { margin: 0; padding: 3px 6px; font-size: 8px; }
        .history-order-side > strong { color: var(--ink-soft); font-size: 10px; }
        .history-empty { color: var(--muted); font-size: 11px; margin: 8px 0 2px; }

        /* ===========================================
           FRAUD PANEL
        =========================================== */
        .fraud-panel { background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 14px; }
        .fraud-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; gap: 10px; }
        .fraud-header span { font-size: 10.5px; font-weight: 900; color: var(--ink-soft); text-transform: uppercase; letter-spacing: 0.03em; }
        .refresh-fraud-btn {
          padding: 5px 11px; border-radius: 7px; border: 1px solid var(--line);
          background: #fff; color: var(--brand); font-size: 10px; font-weight: 800; cursor: pointer;
          transition: background 0.15s;
        }
        .refresh-fraud-btn:hover { background: var(--brand-soft); }
        .refresh-fraud-btn:disabled { opacity: 0.55; cursor: wait; }
        .fraud-main-content { display: flex; align-items: center; gap: 24px; margin-bottom: 18px; flex-wrap: wrap; }
        .donut-container { width: 110px; height: 110px; flex-shrink: 0; }
        .donut-chart {
          width: 100%; height: 100%; border-radius: 50%;
          background: conic-gradient(var(--green) 0% var(--delivered), var(--brand) var(--delivered) 100%);
          display: flex; align-items: center; justify-content: center;
        }
        .donut-inner { width: 74px; height: 74px; background: #fff; border-radius: 50%; }
        .fraud-legend-container { display: flex; flex-direction: column; gap: 8px; flex: 1; min-width: 160px; }
        .fraud-legend { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; }
        .legend-item { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--muted); }
        .dot { width: 11px; height: 11px; border-radius: 50%; }
        .delivered-dot { background: var(--green); }
        .cancelled-dot { background: var(--brand); }
        .success-rate { font-size: 12px; color: var(--muted); font-weight: 600; border-top: 1px dashed var(--line); padding-top: 8px; }
        .success-rate strong { color: var(--green); }
        .fraud-bottom-boxes { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .info-box { display: flex; align-items: center; gap: 9px; padding: 10px; border: 1px solid var(--line-soft); border-radius: 9px; background: #fdfafc; }
        .box-icon { font-size: 17px; }
        .box-label { font-size: 8.5px; font-weight: 800; color: var(--muted); }
        .box-value { font-size: 16px; font-weight: 900; color: var(--ink); }

        /* ===========================================
           EDIT FORM
        =========================================== */
        .edit-form { display: flex; flex-direction: column; gap: 12px; margin-top: 10px; }
        .edit-field label { display: block; font-size: 11px; font-weight: 800; color: var(--muted); margin-bottom: 4px; }
        .edit-field input, .edit-field textarea { width: 100%; border: 1px solid var(--line); border-radius: 9px; padding: 10px; font-size: 13px; outline: none; transition: border-color 0.15s, box-shadow 0.15s; }
        .edit-field input:focus, .edit-field textarea:focus { border-color: var(--brand); box-shadow: 0 0 0 3px var(--brand-glow); }
        .edit-actions { display: flex; gap: 10px; margin-top: 8px; }
        .btn-cancel { flex: 1; padding: 11px; border-radius: 9px; border: 1px solid var(--line); background: #fff; cursor: pointer; font-weight: 800; font-size: 12px; }
        .btn-save { flex: 1; padding: 11px; border-radius: 9px; border: 0; background: var(--brand); color: #fff; cursor: pointer; font-weight: 800; font-size: 12px; }
        .btn-save:disabled { opacity: 0.6; cursor: wait; }

        /* ===========================================
           EMPTY / LOADING
        =========================================== */
        .order-loading { padding: 60px 20px; text-align: center; }
        .loading-spinner {
          width: 34px; height: 34px; border: 3px solid var(--line);
          border-top-color: var(--brand); border-radius: 50%;
          margin: 0 auto 14px;
          animation: spin 0.9s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        .order-loading h3 { margin: 0; color: var(--ink); font-size: 14px; }
        .empty-state { padding: 60px 20px; text-align: center; }
        .empty-icon { font-size: 46px; margin-bottom: 12px; opacity: 0.5; }
        .empty-state h3 { margin: 0 0 6px; color: var(--ink); font-size: 15px; }
        .empty-state p { margin: 0; color: var(--muted); font-size: 12px; }

        /* ===========================================
           COURIER SUMMARY CARD
        =========================================== */
        .courier-summary-card {
          display: flex; align-items: center; justify-content: space-between;
          gap: 16px; margin-bottom: 16px; padding: 14px 18px;
          border: 1px solid var(--line); border-radius: var(--radius);
          background: linear-gradient(120deg, #fff, #fdf5f9);
          box-shadow: var(--shadow-sm);
        }
        .courier-summary-copy { display: grid; gap: 4px; min-width: 0; }
        .courier-summary-label { color: var(--brand); font-size: 8px; font-weight: 900; letter-spacing: 1.4px; }
        .courier-summary-copy strong { color: var(--ink); font-size: 13px; }
        .courier-summary-copy small { color: var(--muted); font-size: 10px; }
        .courier-summary-value { display: flex; align-items: center; gap: 12px; flex-shrink: 0; }
        .courier-summary-value > strong { color: var(--green); font-size: 19px; font-weight: 900; white-space: nowrap; }

        /* ===========================================
           ORDERS LOAD ERROR
        =========================================== */
        .orders-load-error {
          display: grid; gap: 5px; margin-bottom: 14px; padding: 13px 16px;
          border: 1px solid #f3c8cf; border-radius: 12px;
          background: var(--red-soft); color: #8e2935; font-size: 12px;
        }
        .orders-load-error small { color: #96666c; font-size: 10px; }

        /* ===========================================
           IMAGE PREVIEW
        =========================================== */
        .image-preview-backdrop {
          position: fixed; inset: 0; z-index: 1000;
          display: flex; align-items: center; justify-content: center; padding: 24px;
          background: rgba(22, 13, 19, 0.82);
          backdrop-filter: blur(6px);
          animation: fadeIn 0.25s ease;
        }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .image-preview-dialog {
          position: relative; display: grid; justify-items: center; gap: 10px;
          max-width: min(92vw, 760px); max-height: 92vh; padding: 14px;
          border-radius: 16px; background: #fff;
          box-shadow: 0 24px 80px rgba(0, 0, 0, 0.35);
          animation: previewIn 0.35s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes previewIn { from { opacity: 0; transform: scale(0.94); } to { opacity: 1; transform: scale(1); } }
        .image-preview-dialog img { display: block; max-width: min(86vw, 720px); max-height: 78vh; width: auto; height: auto; object-fit: contain; border-radius: 9px; }
        .image-preview-caption { max-width: 100%; color: var(--ink-soft); font-size: 12px; font-weight: 800; text-align: center; overflow-wrap: anywhere; }
        .image-preview-close {
          position: absolute; top: 8px; right: 8px; z-index: 1;
          width: 34px; height: 34px; border: 0; border-radius: 50%;
          background: #251c22; color: #fff; font-size: 22px; line-height: 1;
          cursor: pointer; display: flex; align-items: center; justify-content: center;
        }

        /* ===========================================
           MANUAL ORDER MODAL
        =========================================== */
        .modal-overlay {
          position: fixed; inset: 0; z-index: 900;
          background: rgba(20, 8, 15, 0.55);
          backdrop-filter: blur(5px);
          display: flex; align-items: flex-start; justify-content: center;
          padding: 20px;
          animation: fadeIn 0.25s ease;
          overflow-y: auto;
        }
        .manual-modal {
          background: #fff; width: 100%; max-width: 640px;
          border-radius: 20px;
          box-shadow: 0 30px 80px rgba(20, 8, 15, 0.35);
          display: flex; flex-direction: column; overflow: hidden;
          max-height: calc(100vh - 40px);
          margin-top: 12px;
          animation: modalSlideDown 0.45s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes modalSlideDown {
          from { opacity: 0; transform: translateY(-60px) scale(0.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        .modal-header {
          padding: 16px 20px; border-bottom: 1px solid var(--line-soft);
          display: flex; justify-content: space-between; align-items: center;
          background: linear-gradient(135deg, #fff, #fdf5f9);
          position: sticky; top: 0; z-index: 10;
        }
        .modal-header-title { display: flex; align-items: center; gap: 10px; }
        .modal-grip { display: none; }
        .modal-header h2 { margin: 0; font-size: 17px; color: var(--ink); }
        .close-modal {
          background: var(--brand-soft); border: none;
          width: 32px; height: 32px; border-radius: 9px;
          font-size: 20px; cursor: pointer; color: var(--brand);
          display: flex; align-items: center; justify-content: center;
        }

        .modal-body { padding: 18px 20px; overflow-y: auto; flex: 1; }

        .form-section {
          margin-bottom: 16px; background: #fff;
          padding: 14px; border-radius: 13px;
          border: 1px solid var(--line-soft);
        }
        .form-section h3 {
          margin: 0 0 12px; font-size: 13.5px; color: var(--ink-soft);
          display: flex; align-items: center; gap: 8px;
          padding-bottom: 9px; border-bottom: 1px solid var(--line-soft);
        }
        .form-section h3 span { font-size: 15px; }
        .input-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
        .input-grid input, .input-grid select, .input-grid textarea {
          width: 100%; padding: 11px;
          border: 1px solid var(--line); border-radius: 9px;
          font-size: 13px; outline: none;
          transition: border-color 0.15s, box-shadow 0.15s;
          background: #fff;
        }
        .input-grid input:focus, .input-grid select:focus, .input-grid textarea:focus {
          border-color: var(--brand); box-shadow: 0 0 0 3px var(--brand-glow);
        }
        .full-width { grid-column: 1 / -1; }

        .product-search-box { display: flex; gap: 9px; margin-bottom: 12px; }
        .product-search-box input {
          flex: 1; padding: 12px;
          border: 1px solid var(--line); border-radius: 9px;
          outline: none; font-size: 13px;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .product-search-box input:focus { border-color: var(--brand); box-shadow: 0 0 0 3px var(--brand-glow); }
        .product-search-box button {
          padding: 0 20px;
          background: var(--brand); color: #fff;
          border: none; border-radius: 9px;
          font-weight: 800; cursor: pointer;
          transition: background 0.15s;
        }
        .product-search-box button:hover { background: var(--brand-light); }
        .product-search-box button:disabled { opacity: 0.6; cursor: wait; }

        .searched-product-card {
          background: #fff; border: 1.5px solid #c1e8d1;
          border-radius: 12px; padding: 12px;
          display: flex; flex-direction: column; gap: 12px;
          margin-bottom: 12px;
          animation: expandIn 0.3s ease;
        }
        @keyframes expandIn { from { opacity: 0; transform: scale(0.97); } to { opacity: 1; transform: scale(1); } }
        .product-info { display: flex; gap: 12px; align-items: center; }
        .search-thumb { width: 54px; height: 54px; border-radius: 8px; object-fit: cover; flex-shrink: 0; background: var(--line-soft); }
        .product-info h4 { margin: 0 0 4px; font-size: 13.5px; }
        .product-info p { margin: 0; font-size: 11px; color: var(--muted); }
        .free-delivery-tag { display: inline-block; margin-top: 4px; color: var(--green); font-size: 10.5px; font-weight: 800; }

        .add-controls { display: flex; align-items: center; gap: 12px; border-top: 1px dashed var(--line); padding-top: 12px; flex-wrap: wrap; }
        .input-row { display: flex; align-items: center; gap: 6px; }
        .input-row label { font-size: 12px; font-weight: 800; color: var(--ink-soft); }
        .input-row input, .input-row select { padding: 8px 10px; border: 1px solid var(--line); border-radius: 7px; font-size: 12px; outline: none; }
        .add-btn {
          margin-left: auto; background: var(--green); color: #fff;
          border: none; padding: 9px 16px; border-radius: 8px;
          cursor: pointer; font-weight: 800; font-size: 12px;
          transition: background 0.15s, transform 0.15s;
        }
        .add-btn:hover { background: #138e62; transform: translateY(-1px); }

        /* ===========================================
           PRODUCT SLIDER
        =========================================== */
        .product-slider-section {
          margin-top: 16px; padding-top: 14px;
          border-top: 1px dashed var(--line);
        }
        .product-slider-head {
          display: flex; justify-content: space-between; align-items: center;
          gap: 10px; margin-bottom: 10px; flex-wrap: wrap;
        }
        .product-slider-head > div { display: grid; gap: 2px; min-width: 0; }
        .slider-label { color: var(--brand); font-size: 8.5px; font-weight: 900; letter-spacing: 1px; }
        .product-slider-head strong { color: var(--ink); font-size: 12px; }
        .slider-search {
          padding: 8px 11px;
          border: 1px solid var(--line); border-radius: 9px;
          font-size: 11.5px; outline: none; min-width: 160px;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .slider-search:focus { border-color: var(--brand); box-shadow: 0 0 0 3px var(--brand-glow); }

        .product-slider-loading, .product-slider-empty {
          padding: 24px; text-align: center; color: var(--muted);
          font-size: 12px; background: var(--line-soft); border-radius: 10px;
          display: flex; align-items: center; justify-content: center; gap: 8px;
        }
        .loading-spinner-sm {
          width: 16px; height: 16px; border: 2px solid var(--line);
          border-top-color: var(--brand); border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }

        .product-slider {
          display: flex; gap: 10px; overflow-x: auto;
          padding: 4px 2px 10px;
          scroll-snap-type: x mandatory;
          scrollbar-width: thin;
          scrollbar-color: var(--line) transparent;
          -webkit-overflow-scrolling: touch;
        }
        .product-slider::-webkit-scrollbar { height: 5px; }
        .product-slider::-webkit-scrollbar-thumb { background: var(--line); border-radius: 10px; }
        .product-slider::-webkit-scrollbar-track { background: transparent; }

        .product-slide-card {
          flex: 0 0 140px;
          scroll-snap-align: start;
          padding: 0; border: 1.5px solid var(--line);
          border-radius: 11px; background: #fff;
          cursor: pointer; overflow: hidden;
          transition: transform 0.18s, border-color 0.18s, box-shadow 0.18s;
          text-align: left;
          display: flex; flex-direction: column;
        }
        .product-slide-card:hover { transform: translateY(-2px); border-color: #dcb9c8; box-shadow: var(--shadow); }
        .product-slide-card.selected {
          border-color: var(--brand);
          box-shadow: 0 0 0 2px var(--brand-glow), var(--shadow);
        }
        .slide-img-wrap {
          position: relative;
          width: 100%; aspect-ratio: 1 / 1.05;
          background: var(--line-soft);
          display: flex; align-items: center; justify-content: center;
          font-size: 26px; overflow: hidden;
        }
        .slide-img-wrap img { width: 100%; height: 100%; object-fit: cover; }
        .slide-badge {
          position: absolute; top: 6px; left: 6px;
          padding: 2px 6px;
          background: var(--green); color: #fff;
          border-radius: 5px; font-size: 8px; font-weight: 900;
        }
        .slide-info {
          padding: 8px 9px; display: grid; gap: 2px;
        }
        .slide-info strong {
          color: var(--ink); font-size: 10.5px;
          overflow: hidden; text-overflow: ellipsis;
          display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
          line-height: 1.35; min-height: 28px;
        }
        .slide-info small { color: var(--muted); font-size: 8.5px; }
        .slide-price { color: var(--brand); font-size: 11.5px; font-weight: 900; margin-top: 2px; }

        /* ===========================================
           SELECTED ITEMS
        =========================================== */
        .selected-items-list h3 {
          font-size: 13px; margin: 0 0 10px;
          color: var(--ink-soft);
          padding-bottom: 8px; border-bottom: 1px solid var(--line-soft);
        }
        .empty-text { font-size: 12px; color: var(--muted); text-align: center; margin: 16px 0; }
        .selected-item {
          display: flex; justify-content: space-between; align-items: center;
          background: #fff; border: 1px solid var(--line);
          padding: 10px 12px; border-radius: 9px; margin-bottom: 8px;
          font-size: 12.5px;
          animation: itemIn 0.25s ease;
        }
        @keyframes itemIn { from { opacity: 0; transform: translateX(-4px); } to { opacity: 1; transform: none; } }
        .selected-item-info { display: grid; gap: 3px; min-width: 0; }
        .selected-item-info strong { color: var(--ink); font-size: 12px; overflow-wrap: anywhere; }
        .selected-item-info span { color: var(--muted); font-size: 10.5px; }
        .selected-item-side { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
        .selected-item-side strong { color: var(--brand); font-size: 12px; }
        .selected-item button {
          background: var(--red-soft); border: none; color: var(--red);
          width: 26px; height: 26px; border-radius: 50%;
          font-size: 16px; cursor: pointer; line-height: 1;
          display: flex; align-items: center; justify-content: center;
          transition: background 0.15s;
        }
        .selected-item button:hover { background: #f8d6d9; }

        /* ===========================================
           ORDER SUMMARY BOX
        =========================================== */
        .order-summary-box {
          background: linear-gradient(180deg, #fff, #fdf5f9);
          padding: 14px; border-radius: 13px;
          border: 1px solid var(--line);
        }
        .order-summary-box div { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 13px; color: var(--ink-soft); }
        .order-summary-box .grand-total {
          margin-top: 10px; padding-top: 10px;
          border-top: 1px dashed var(--line);
          font-size: 17px; font-weight: 900; color: var(--brand) !important;
          margin-bottom: 0;
        }

        .modal-footer {
          padding: 14px 20px; border-top: 1px solid var(--line-soft);
          display: flex; justify-content: flex-end; gap: 10px;
          background: #fff; position: sticky; bottom: 0; z-index: 10;
        }
        .cancel-btn {
          padding: 11px 18px; border-radius: 9px;
          border: 1px solid var(--line); background: #fff;
          cursor: pointer; font-weight: 800; font-size: 12.5px;
          transition: background 0.15s;
        }
        .cancel-btn:hover { background: var(--line-soft); }
        .proceed-btn {
          padding: 11px 22px; border-radius: 9px; border: none;
          background: linear-gradient(135deg, #8b2145, #64172f);
          color: #fff; cursor: pointer; font-weight: 800; font-size: 12.5px;
          box-shadow: var(--shadow-brand);
          transition: transform 0.15s;
        }
        .proceed-btn:hover { transform: translateY(-1px); }
        .proceed-btn:disabled { opacity: 0.5; cursor: not-allowed; box-shadow: none; transform: none; }

        /* ===========================================
           MOBILE RESPONSIVE
        =========================================== */
        @media (max-width: 1200px) {
          .split-layout { grid-template-columns: 1fr 400px; }
        }

        @media (max-width: 1000px) {
          .stats-grid { grid-template-columns: repeat(2, 1fr); }
          .split-layout { grid-template-columns: 1fr; }
        }

        @media (max-width: 900px) {
          .sidebar { transform: translateX(-100%); width: 260px; z-index: 1001; }
          .sidebar.open { transform: translateX(0); }
          .sidebar-overlay { display: block; }

          .main-content {
            margin-left: 0; width: 100%;
            padding: 16px 14px calc(40px + env(safe-area-inset-bottom));
          }

          .mobile-menu-btn { display: flex; }
          .top-header {
            display: flex; flex-direction: row; align-items: center;
            justify-content: space-between; gap: 10px; margin-bottom: 16px;
            flex-wrap: nowrap;
          }
          .header-left { min-width: 0; gap: 10px; }
          .eyebrow { margin-bottom: 3px; font-size: 8px; }
          h1 { font-size: 24px; }
          .manual-order-btn {
            padding: 11px 14px; font-size: 12px;
            border-radius: 11px; white-space: nowrap;
          }

          /* Order details pane - full screen slide from right */
          .order-details-pane {
            display: none;
          }
          .order-details-pane.is-open-mobile {
            display: flex;
            flex-direction: column;
            position: fixed;
            inset: 0;
            z-index: 1000;
            background: var(--bg);
            padding: 12px;
            padding-top: max(12px, env(safe-area-inset-top));
            padding-bottom: max(12px, env(safe-area-inset-bottom));
            overflow-y: auto;
            max-height: none; min-height: 100dvh;
            animation: slideInFromRight 0.4s cubic-bezier(0.16, 1, 0.3, 1);
          }
          @keyframes slideInFromRight {
            from { opacity: 0; transform: translateX(60px); }
            to { opacity: 1; transform: translateX(0); }
          }
          .details-card {
            border-radius: 18px;
            height: auto; min-height: 100%;
            border: 1px solid var(--line);
            box-shadow: 0 12px 40px rgba(20, 8, 15, 0.15);
          }
          .details-header {
            position: sticky; top: 0; z-index: 10;
            background: #fff;
            border-radius: 18px 18px 0 0;
            border-bottom: 1px solid var(--line-soft);
            padding: 14px 16px;
          }
          .details-header h2 { font-size: 16px; }
          .details-header-actions { gap: 5px; }
          .edit-details, .close-details { width: 34px; height: 34px; }
          .details-back-label {
            display: none;
          }
          .details-content { padding: 16px; }

          /* Order list mobile */
          .orders-list { padding: 10px; gap: 8px; }
          .order-summary-row {
            flex-direction: column; align-items: stretch;
            gap: 10px; padding: 12px;
          }
          .order-summary-right {
            width: 100%;
            justify-content: space-between;
            padding-top: 10px;
            border-top: 1px dashed var(--line-soft);
          }
          .order-summary-right .delete-order-btn { display: none; }
          .order-summary-right .order-expand-icon { display: none; }

          .card-header { padding: 14px 16px; }
          .card-header h2 { font-size: 15px; }

          .filter-toolbar { grid-template-columns: 1fr 1fr; gap: 8px; }
          .filter-select { height: 42px; }
          .search-box { grid-column: 1 / -1; }

          .search-card { padding: 12px; }

          .fraud-main-content { flex-direction: column; align-items: flex-start; gap: 14px; }
          .fraud-bottom-boxes { grid-template-columns: 1fr 1fr; }

          .courier-id-grid { grid-template-columns: 1fr 1fr; }

          .order-history-heading { flex-wrap: wrap; }
          .order-history-heading > b { align-self: flex-start; }

          .courier-summary-card { flex-wrap: wrap; }
          .courier-summary-value { width: 100%; justify-content: space-between; }
        }

        @media (max-width: 600px) {
          /* Manual modal - full screen slide from top */
          .modal-overlay {
            padding: 0;
            align-items: flex-start;
            background: rgba(20, 8, 15, 0.6);
          }
          .manual-modal {
            width: 100vw; height: 100dvh;
            max-width: 100vw; max-height: 100dvh;
            border-radius: 0;
            margin-top: 0;
            animation: modalSlideDownMobile 0.45s cubic-bezier(0.16, 1, 0.3, 1);
          }
          @keyframes modalSlideDownMobile {
            from { opacity: 0; transform: translateY(-100%); }
            to { opacity: 1; transform: translateY(0); }
          }
          .modal-header {
            padding: 14px 16px;
            padding-top: max(14px, env(safe-area-inset-top));
            position: sticky; top: 0; z-index: 10;
            background: #fff; border-bottom: 1px solid var(--line-soft);
            border-radius: 0;
          }
          .modal-header h2 { font-size: 16px; }
          .modal-body {
            padding: 14px 16px;
            padding-bottom: calc(70px + env(safe-area-inset-bottom));
          }
          .input-grid { grid-template-columns: 1fr; }
          .modal-footer {
            padding: 12px 16px;
            padding-bottom: max(12px, env(safe-area-inset-bottom));
            position: fixed; bottom: 0; left: 0; right: 0;
            background: #fff; z-index: 20;
            box-shadow: 0 -6px 20px rgba(20, 8, 15, 0.08);
            border-top: 1px solid var(--line-soft);
          }
          .cancel-btn, .proceed-btn { flex: 1; padding: 13px; font-size: 13px; }

          .add-controls { flex-direction: column; align-items: stretch; gap: 10px; }
          .input-row { justify-content: space-between; }
          .add-btn { margin-left: 0; width: 100%; margin-top: 6px; padding: 12px; }

          .custom-date-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
          .reset-filter-btn { grid-column: 1 / -1; }

          /* Image preview full screen */
          .image-preview-backdrop { padding: 0; }
          .image-preview-dialog {
            width: 100vw; height: 100dvh;
            max-width: 100vw; max-height: 100dvh;
            padding: 0; border-radius: 0;
            background: #000;
            display: flex; align-items: center; justify-content: center;
            animation: none;
          }
          .image-preview-dialog img {
            max-width: 100vw; max-height: 100dvh;
            border-radius: 0; object-fit: contain;
          }
          .image-preview-caption {
            position: absolute; bottom: 20px;
            color: #fff; background: rgba(0, 0, 0, 0.6);
            padding: 8px 16px; border-radius: 20px;
            max-width: 90vw;
          }
          .image-preview-close {
            top: max(16px, env(safe-area-inset-top)); right: 16px;
            background: rgba(255, 255, 255, 0.22);
            color: #fff; width: 40px; height: 40px;
            backdrop-filter: blur(6px);
          }

          .courier-summary-card { padding: 12px 14px; }
          .courier-summary-value { flex-wrap: wrap; gap: 8px; }

          .stats-grid { grid-template-columns: repeat(2, 1fr); gap: 8px; }
          .stat-card { padding: 12px; gap: 10px; }
          .stat-icon { width: 38px; height: 38px; font-size: 16px; }
          .stat-label { font-size: 7.5px; }
          .stat-value { font-size: 18px; }

          .product-slide-card { flex: 0 0 130px; }

          .order-product-image { width: 52px; height: 60px; flex: 0 0 52px; }
          .order-product-info strong { font-size: 11px; }
          .order-product-info span { font-size: 9px; }
        }

        @media (max-width: 380px) {
          h1 { font-size: 22px; }
          .manual-order-btn span:not(.manual-order-plus) { display: none; }
          .manual-order-btn { padding: 11px 13px; }
          .stats-grid { gap: 6px; }
          .stat-card { padding: 10px; }
          .stat-icon { width: 34px; height: 34px; font-size: 14px; }
          .stat-value { font-size: 16px; }
        }
      `}</style>
    </div>
  );
}