
"use client";

import ReactMarkdown from "react-markdown";
import { useEffect, useRef, useState } from "react";

type UserProfile = {
  name: string;
  city: string;
  address: string;
  diet: string;
  allergens: string[];
  defaultBudget: number;
};

type Restaurant = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  rating: number;
  isOpen: boolean;
  priceBand: number;
  openHours: string;
  dishCount: number;
  matchingDishCount: number;
  estimatedETA: number | null;
};

type Dish = {
  id: string;
  name: string;
  description: string;
  price: number;
  rating: number;
  category: string;
  vegType: string;
};

type Message = {
  role: "user" | "assistant";
  content: string;
};

type CartItem = {
  dishId: string;
  dishName: string;
  quantity: number;
  unitPrice: number;
  itemTotal: number;
};

type OrderPreview = {
  confirmationId: string;
  restaurant: {
    id: string;
    name: string;
  };
  items: {
    dishId: string;
    dishName: string;
    quantity: number;
    unitPrice: number;
    itemTotal: number;
  }[];
  totalItems: number;
  totalAmount: number;
  requiresConfirmation: boolean;
  additionalConfirmationRequired: boolean;
};

type OrderInfo = {
  id: string;
  status: string;
  totalAmount: number;
  restaurant?: {
    id: string;
    name: string;
    city?: string;
    cuisine?: string;
  };
  items?: {
    dishId: string;
    dishName: string;
    quantity: number;
    unitPrice: number;
    itemTotal: number;
  }[];
  deliveryAddress?: string;
  deliveryEtaMinutes?: number | null;
  remainingEtaMinutes?: number;
  estimatedDeliveryAt?: string;
  elapsedMinutes?: number;
  createdAt?: string;
  updatedAt?: string;
};

type Page =
  | "genie"
  | "restaurants"
  | "orders"
  | "profile"
  | "settings";

const ORDER_STAGES = [
  { status: "PLACED", label: "Order Placed", icon: "📝" },
  { status: "ACCEPTED", label: "Order Accepted", icon: "✓" },
  { status: "PREPARING", label: "Preparing Food", icon: "👨‍🍳" },
  { status: "OUT_FOR_DELIVERY", label: "Out for Delivery", icon: "🛵" },
  { status: "DELIVERED", label: "Delivered", icon: "🎉" },
];

function isFinalOrderStatus(status: string) {
  return ["DELIVERED", "CANCELLED"].includes(
    status.toUpperCase()
  );
}

function getOrderStageIndex(status: string) {
  return ORDER_STAGES.findIndex(
    (stage) => stage.status === status.toUpperCase()
  );
}

function formatOrderStatus(status: string) {
  return status.replaceAll("_", " ");
}

function getStatusColor(status: string) {
  if (status === "CANCELLED") {
    return "bg-red-100 text-red-700";
  }

  if (status === "DELIVERED") {
    return "bg-green-100 text-green-700";
  }

  return "bg-purple-100 text-purple-700";
}

export default function Home() {
  // AUTHENTICATION
  
// AUTHENTICATION
const [token, setToken] = useState("");
const [email, setEmail] = useState("");
const [password, setPassword] = useState("");
const [loggedIn, setLoggedIn] = useState(false);

const [authMode, setAuthMode] = useState<"login" | "signup">("login");

const [signupName, setSignupName] = useState("");
const [signupEmail, setSignupEmail] = useState("");
const [signupPassword, setSignupPassword] = useState("");
const [signupCity, setSignupCity] = useState("");
const [signupAddress, setSignupAddress] = useState("");
const [signupDiet, setSignupDiet] = useState("VEG");
const [signupAllergens, setSignupAllergens] = useState("");
const [signupBudget, setSignupBudget] = useState(500);


  // NAVIGATION
  const [activePage, setActivePage] = useState<Page>("genie");

  // GENIE
  const [messages, setMessages] = useState<Message[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // VOICE INPUT
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  // CART
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartTotal, setCartTotal] = useState(0);
  const [cartError, setCartError] = useState("");
  const [cartMessage, setCartMessage] = useState("");

  // RESTAURANTS
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedRestaurant, setSelectedRestaurant] =
    useState<Restaurant | null>(null);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [restaurantLoading, setRestaurantLoading] = useState(false);
  const [restaurantError, setRestaurantError] = useState("");
  const [restaurantSearch, setRestaurantSearch] = useState("");

  // PROFILE
  const [profile, setProfile] = useState<UserProfile>({
    name: "",
    city: "",
    address: "",
    diet: "VEG",
    allergens: [],
    defaultBudget: 500,
  });

  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");

  // ORDER MANAGEMENT
  const [orderPreview, setOrderPreview] =
    useState<OrderPreview | null>(null);

  const [orderInfo, setOrderInfo] =
    useState<OrderInfo | null>(null);

  const [isTracking, setIsTracking] = useState(false);

  const [orders, setOrders] = useState<OrderInfo[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");

  const [orderLoading, setOrderLoading] = useState(false);
  const [orderMessage, setOrderMessage] = useState("");

  // LOAD RESTAURANTS
  async function loadRestaurants() {
    setRestaurantLoading(true);
    setRestaurantError("");

    try {
      const response = await fetch("/api/restaurants");
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Unable to load restaurants."
        );
      }

      setRestaurants(data.restaurants || []);
    } catch (err) {
      setRestaurantError(
        err instanceof Error
          ? err.message
          : "Failed to load restaurants."
      );
    } finally {
      setRestaurantLoading(false);
    }
  }

  // LOAD RESTAURANT MENU
  async function loadMenu(restaurant: Restaurant) {
    setSelectedRestaurant(restaurant);
    setRestaurantLoading(true);
    setRestaurantError("");
    setDishes([]);

    try {
      const response = await fetch(
        `/api/restaurants/${restaurant.id}/menu`
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Unable to load menu."
        );
      }

      setDishes(data.dishes || []);
    } catch (err) {
      setRestaurantError(
        err instanceof Error
          ? err.message
          : "Unable to load menu."
      );
    } finally {
      setRestaurantLoading(false);
    }
  }

  // REFRESH CART
  async function refreshCart(authToken = token) {
    if (!authToken) return;

    setCartError("");

    try {
      const response = await fetch("/api/cart", {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Unable to refresh cart."
        );
      }

      setCart(data.items || []);
      setCartTotal(data.totalAmount || 0);
    } catch (err) {
      setCartError(
        err instanceof Error
          ? err.message
          : "Cart refresh failed."
      );
    }
  }

  // LOAD PROFILE
  async function loadProfile(authToken = token) {
    if (!authToken) return;

    setProfileLoading(true);
    setProfileMessage("");

    try {
      const response = await fetch("/api/profile", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Unable to load profile."
        );
      }

      const savedProfile = data.profile;

      if (!savedProfile) {
        throw new Error(
          "Profile information was not returned by the server."
        );
      }

      setProfile({
        name: savedProfile.name || "",
        city: savedProfile.city || "",
        address: savedProfile.address || "",
        diet: savedProfile.diet || "VEG",
        allergens: savedProfile.allergens || [],
        defaultBudget: savedProfile.defaultBudget ?? 500,
      });
    } catch (err) {
      setProfileMessage(
        err instanceof Error
          ? err.message
          : "Unable to load profile."
      );
    } finally {
      setProfileLoading(false);
    }
  }

  // LOAD ORDERS
  async function loadOrders(authToken = token) {
    if (!authToken) return;

    setOrdersLoading(true);
    setOrdersError("");

    try {
      const response = await fetch("/api/orders", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Unable to load order history."
        );
      }

      setOrders(
        (data.orders || []).sort(
          (a: OrderInfo, b: OrderInfo) =>
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime()
        )
      );
    } catch (err) {
      setOrdersError(
        err instanceof Error
          ? err.message
          : "Unable to load order history."
      );
    } finally {
      setOrdersLoading(false);
    }
  }

  // UPDATE ONE ORDER FROM TRACKING API
  async function trackHistoryOrder(orderId: string) {
    if (!token) return;

    try {
      const response = await fetch(
        `/api/orders/${orderId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok || !data.order) {
        throw new Error(
          data.error || "Unable to track order."
        );
      }

      const updatedOrder: OrderInfo = data.order;

      setOrders((previous) =>
        previous.map((order) =>
          order.id === orderId
            ? {
                ...order,
                ...updatedOrder,
              }
            : order
        )
      );
    } catch (err) {
      setOrdersError(
        err instanceof Error
          ? err.message
          : "Unable to update order status."
      );
    }
  }

  // DELETE ORDER FROM HISTORY
  async function deleteOrderHistory(orderId: string) {
    if (!token) return;

    const approved = window.confirm(
      "Remove this order from your order history? The actual order record will be preserved."
    );

    if (!approved) return;

    try {
      const response = await fetch(
        `/api/orders/${orderId}/history`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Unable to delete order history."
        );
      }

      setOrders((previous) =>
        previous.filter((order) => order.id !== orderId)
      );

      setOrderMessage(
        "Order removed from history successfully."
      );
    } catch (err) {
      setOrdersError(
        err instanceof Error
          ? err.message
          : "Unable to delete order history."
      );
    }
  }

  // LOGIN
  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Login failed.");
      }

      localStorage.setItem("twiggy_token", data.token);

      setToken(data.token);
      setLoggedIn(true);
      setActivePage("genie");

      await loadRestaurants();
      await refreshCart(data.token);
      await loadProfile(data.token);
      await loadOrders(data.token);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Login failed."
      );
    } finally {
      setLoading(false);
    }
  }



// SIGN UP
async function signup(e: React.FormEvent) {
  e.preventDefault();

  setError("");
  setLoading(true);

  try {
    if (signupName.trim().length < 2) {
      throw new Error("Name must contain at least 2 characters.");
    }

    if (signupCity.trim().length < 2) {
      throw new Error("City must contain at least 2 characters.");
    }

    if (signupPassword.length < 8) {
      throw new Error("Password must contain at least 8 characters.");
    }

    if (!Number.isInteger(signupBudget) || signupBudget <= 0) {
      throw new Error("Please enter a valid food budget.");
    }

    const allergens = signupAllergens
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);

    const response = await fetch("/api/auth/signup", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: signupName.trim(),
        email: signupEmail.trim().toLowerCase(),
        password: signupPassword,
        city: signupCity.trim(),
        address: signupAddress.trim(),
        diet: signupDiet,
        allergens,
        defaultBudget: signupBudget,
      }),
    });

    const data = await response.json();

    if (!response.ok || !data.success || !data.token) {
      throw new Error(data.error || "Account creation failed.");
    }

    // SAVE AUTHENTICATION TOKEN
    localStorage.setItem("twiggy_token", data.token);

    setToken(data.token);
    setEmail(data.user.email);
    setLoggedIn(true);
    setActivePage("genie");

    // CLEAR AUTHENTICATION FORM
    setPassword("");
    setSignupPassword("");

    // LOAD USER APPLICATION DATA
    await loadRestaurants();
    await refreshCart(data.token);
    await loadProfile(data.token);
    await loadOrders(data.token);

  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Unable to create your account."
    );
  } finally {
    setLoading(false);
  }
}

  // LOGOUT
  function logout() {
    localStorage.removeItem("twiggy_token");

    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }

    setToken("");
    setLoggedIn(false);
    setActivePage("genie");

    setMessages([]);
    setMessage("");

    setCart([]);
    setCartTotal(0);
    setCartError("");
    setCartMessage("");

    setRestaurants([]);
    setDishes([]);
    setSelectedRestaurant(null);

    setProfile({
      name: "",
      city: "",
      address: "",
      diet: "VEG",
      allergens: [],
      defaultBudget: 500,
    });

    setOrders([]);
    setOrdersError("");
    setOrdersLoading(false);

    setOrderPreview(null);
    setOrderInfo(null);
    setIsTracking(false);
    setOrderMessage("");

    setEmail("");
    setPassword("");
  }

  // SAVE PROFILE
  async function saveProfile() {
    if (!token) return;

    setProfileSaving(true);
    setProfileMessage("");

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(profile),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Unable to save profile."
        );
      }

      setProfileMessage("Profile updated successfully!");
      await loadProfile(token);
    } catch (err) {
      setProfileMessage(
        err instanceof Error
          ? err.message
          : "Profile update failed."
      );
    } finally {
      setProfileSaving(false);
    }
  }

  // ADD DISH TO CART
  async function addToCart(dishId: string) {
    setCartMessage("");
    setRestaurantError("");

    if (!loggedIn || !token) {
      setRestaurantError("Please log in to add items.");
      return;
    }

    try {
      const response = await fetch("/api/cart/add", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          dishId,
          quantity: 1,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Unable to add item to cart."
        );
      }

      await refreshCart(token);
      setCartMessage("Dish added to your cart successfully!");
    } catch (err) {
      setRestaurantError(
        err instanceof Error
          ? err.message
          : "Unable to add item."
      );
    }
  }

  // SEND MESSAGE TO GENIE
  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();

    const userMessage = message.trim();

    if (!userMessage || loading || !token) return;

    const updatedMessages: Message[] = [
      ...messages,
      {
        role: "user",
        content: userMessage,
      },
    ];

    setMessages(updatedMessages);
    setMessage("");
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: userMessage,
          history: messages,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to contact Genie."
        );
      }

      setMessages([
        ...updatedMessages,
        {
          role: "assistant",
          content: data.reply,
        },
      ]);

      await refreshCart(token);
      await loadOrders(token);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  // VOICE INPUT
  function startVoiceInput() {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError(
        "Voice input is not supported in this browser. Please use Google Chrome or Microsoft Edge."
      );
      return;
    }

    setError("");

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;

      setMessage((previous) =>
        previous.trim()
          ? `${previous.trim()} ${transcript}`
          : transcript
      );
    };

    recognition.onerror = (event: any) => {
      setError(`Voice input error: ${event.error}`);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setError(
        "Unable to start voice recognition. Please try again."
      );
    }
  }

  // ORDER PREVIEW
  async function previewOrder() {
    if (!token) return;

    setOrderLoading(true);
    setOrderMessage("");
    setIsTracking(false);
    setOrderPreview(null);
    setOrderInfo(null);

    try {
      const response = await fetch("/api/orders/preview", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to preview order."
        );
      }

      setOrderPreview(data);
      setOrderMessage(
        "Review your order before confirming."
      );
    } catch (err) {
      setOrderMessage(
        err instanceof Error
          ? err.message
          : "Order preview failed."
      );
    } finally {
      setOrderLoading(false);
    }
  }


  // REMOVE DISH FROM ORDER PREVIEW
  async function removePreviewItem(dishId: string) {
    if (!token || orderLoading) return;

    const approved = window.confirm(
      "Are you sure you want to remove this dish from your cart?"
    );

    if (!approved) return;

    setOrderLoading(true);
    setOrderMessage("");

    try {
      const response = await fetch("/api/cart/remove", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dishId }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Unable to remove dish from cart."
        );
      }

      // Refresh the actual cart
      await refreshCart(token);

      // Check whether any preview items remain
      const remainingItems = (orderPreview?.items || []).filter(
        (item) => item.dishId !== dishId
      );

      if (remainingItems.length === 0) {
        setOrderPreview(null);
        setOrderMessage("Dish removed. Your cart is now empty.");
      } else {
        // Generate a fresh preview and confirmation ID
        await previewOrder();
        setOrderMessage("Dish removed. Your order preview has been updated.");
      }
    } catch (err) {
      setOrderMessage(
        err instanceof Error
          ? err.message
          : "Unable to remove dish."
      );
    } finally {
      setOrderLoading(false);
    }
  }

  // CONFIRM ORDER
  async function confirmOrder() {
    if (!orderPreview || !token) return;

    const approved = window.confirm(
      `Confirm your order from ${orderPreview.restaurant.name} for ₹${orderPreview.totalAmount}?`
    );

    if (!approved) return;

    let highValueConfirmed = false;

    if (orderPreview.additionalConfirmationRequired) {
      highValueConfirmed = window.confirm(
        `Your order total is ₹${orderPreview.totalAmount}, which exceeds ₹2,000. Do you want to proceed?`
      );

      if (!highValueConfirmed) return;
    }

    setOrderLoading(true);
    setOrderMessage("");

    try {
      const response = await fetch("/api/orders/place", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          confirmationId: orderPreview.confirmationId,
          highValueConfirmed,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to place order."
        );
      }

      setOrderInfo({
        ...data.order,
      });

      setIsTracking(
        !isFinalOrderStatus(data.order.status)
      );

      setOrderPreview(null);
      setOrderMessage(
        "Your order has been placed successfully!"
      );

      await refreshCart(token);
      await loadOrders(token);
    } catch (err) {
      setOrderMessage(
        err instanceof Error
          ? err.message
          : "Order placement failed."
      );
    } finally {
      setOrderLoading(false);
    }
  }

  // TRACK CURRENT ORDER
  async function trackOrder(silent = false) {
    if (!orderInfo || !token) return;

    if (!silent) {
      setOrderLoading(true);
      setOrderMessage("");
    }

    try {
      const response = await fetch(
        `/api/orders/${orderInfo.id}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok || !data.order) {
        throw new Error(
          data.error || "Unable to track order."
        );
      }

      setOrderInfo({
        ...data.order,
      });

      setIsTracking(
        !isFinalOrderStatus(data.order.status)
      );

      if (!silent) {
        setOrderMessage(
          "Order status and delivery ETA updated successfully."
        );
      }
    } catch (err) {
      if (!silent) {
        setOrderMessage(
          err instanceof Error
            ? err.message
            : "Order tracking failed."
        );
      }
    } finally {
      if (!silent) {
        setOrderLoading(false);
      }
    }
  }

  // AUTOMATIC ORDER TRACKING FOR THE CURRENT ORDER
  useEffect(() => {
    if (!isTracking || !orderInfo?.id || !token) return;

    const orderId = orderInfo.id;
    let isActive = true;

    async function refreshOrderStatus() {
      try {
        const response = await fetch(
          `/api/orders/${orderId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!response.ok || !data.order) {
          throw new Error(
            data.error || "Unable to refresh order status."
          );
        }

        if (!isActive) return;

        const updatedOrder: OrderInfo = data.order;

        setOrderInfo(updatedOrder);

        if (isFinalOrderStatus(updatedOrder.status)) {
          setIsTracking(false);

          setOrderMessage(
            `Order tracking completed: ${updatedOrder.status}.`
          );

          await loadOrders(token);
        }
      } catch {
        if (isActive) {
          setOrderMessage(
            "Automatic tracking is temporarily unavailable. Retrying in 15 seconds."
          );
        }
      }
    }

    refreshOrderStatus();

    const intervalId = window.setInterval(
      refreshOrderStatus,
      15000
    );

    return () => {
      isActive = false;
      window.clearInterval(intervalId);
    };
  }, [isTracking, orderInfo?.id, token]);

  // AUTOMATIC ORDER HISTORY REFRESH
  const hasActiveOrders = orders.some(
    (order) => !isFinalOrderStatus(order.status)
  );

  useEffect(() => {
    if (
      !loggedIn ||
      !token ||
      activePage !== "orders" ||
      !hasActiveOrders
    ) {
      return;
    }

    let isActive = true;

    const refreshActiveOrders = async () => {
      const activeOrders = orders.filter(
        (order) => !isFinalOrderStatus(order.status)
      );

      await Promise.all(
        activeOrders.map(async (order) => {
          if (!isActive) return;
          await trackHistoryOrder(order.id);
        })
      );
    };

    const intervalId = window.setInterval(
      refreshActiveOrders,
      15000
    );

    return () => {
      isActive = false;
      window.clearInterval(intervalId);
    };
  }, [loggedIn, token, activePage, hasActiveOrders, orders]);

  // CANCEL ORDER
  async function cancelOrder() {
    if (!orderInfo || !token) return;

    const approved = window.confirm(
      "Are you sure you want to cancel this order?"
    );

    if (!approved) return;

    setOrderLoading(true);
    setOrderMessage("");

    try {
      const response = await fetch(
        `/api/orders/${orderInfo.id}/cancel`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to cancel order."
        );
      }

      setOrderInfo({
        ...orderInfo,
        status: "CANCELLED",
        remainingEtaMinutes: 0,
      });

      setIsTracking(false);

      setOrderMessage("Order cancelled successfully.");

      await loadOrders(token);
    } catch (err) {
      setOrderMessage(
        err instanceof Error
          ? err.message
          : "Order cancellation failed."
      );
    } finally {
      setOrderLoading(false);
    }
  }


    // CANCEL ORDER FROM RECENT ORDERS
async function cancelHistoryOrder(orderId: string) {
  if (!token) return;

  const approved = window.confirm(
    "Are you sure you want to cancel this order?"
  );

  if (!approved) return;

  setOrderLoading(true);
  setOrdersError("");

  try {
    const response = await fetch(
      `/api/orders/${orderId}/cancel`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(
        data.error || "Unable to cancel order."
      );
    }

    setOrderMessage("Order cancelled successfully.");

    // Refresh order history with the latest status
    await loadOrders(token);

  } catch (err) {
    setOrdersError(
      err instanceof Error
        ? err.message
        : "Order cancellation failed."
    );
  } finally {
    setOrderLoading(false);
  }
}


  // NAVIGATION HANDLER
  function navigateTo(page: Page) {
    setActivePage(page);

    if (page === "genie" || page === "orders") {
      refreshCart();
    }

    if (page === "orders") {
      loadOrders();
    }

    if (page === "profile") {
      loadProfile();
    }

    if (
      page === "restaurants" &&
      restaurants.length === 0
    ) {
      loadRestaurants();
    }
  }

  // INITIAL AUTHENTICATION CHECK
  useEffect(() => {
    const savedToken = localStorage.getItem("twiggy_token");

    if (savedToken) {
      setToken(savedToken);
      setLoggedIn(true);

      loadRestaurants();
      loadProfile(savedToken);
      refreshCart(savedToken);
      loadOrders(savedToken);
    }
  }, []);

  // RESTAURANT SEARCH
  const filteredRestaurants = restaurants.filter(
    (restaurant) => {
      const search = restaurantSearch.toLowerCase();

      return (
        restaurant.name.toLowerCase().includes(search) ||
        restaurant.city.toLowerCase().includes(search) ||
        restaurant.cuisine.toLowerCase().includes(search)
      );
    }
  );


// LOGIN AND SIGNUP SCREEN
if (!loggedIn) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f7ff] p-6">
      <div className="w-full max-w-lg rounded-2xl border border-purple-100 bg-white p-8 shadow-xl">

        {/* BRANDING */}
        <div className="mb-7 text-center">
          <div className="mb-3 text-5xl">🍽️</div>

          <h1 className="text-3xl font-bold text-purple-700">
            Twiggy Genie
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Your intelligent food ordering assistant
          </p>
        </div>

        {/* AUTHENTICATION TABS */}
        <div className="mb-6 grid grid-cols-2 rounded-lg bg-purple-50 p-1">
          <button
            type="button"
            onClick={() => {
              setAuthMode("login");
              setError("");
            }}
            className={`rounded-md py-2 text-sm font-semibold transition ${
              authMode === "login"
                ? "bg-purple-600 text-white shadow"
                : "text-purple-700 hover:bg-purple-100"
            }`}
          >
            Login
          </button>

          <button
            type="button"
            onClick={() => {
              setAuthMode("signup");
              setError("");
            }}
            className={`rounded-md py-2 text-sm font-semibold transition ${
              authMode === "signup"
                ? "bg-purple-600 text-white shadow"
                : "text-purple-700 hover:bg-purple-100"
            }`}
          >
            Create Account
          </button>
        </div>

        {/* LOGIN FORM */}
        {authMode === "login" && (
          <form onSubmit={login} className="space-y-4">

            <h2 className="text-xl font-bold text-gray-800">
              Welcome Back!
            </h2>

            <p className="text-sm text-gray-500">
              Sign in to continue using Twiggy Genie.
            </p>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Email
              </label>

              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full rounded-lg border p-3 text-gray-900 outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Password
              </label>

              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border p-3 text-gray-900 outline-none focus:border-purple-500"
              />
            </div>

            {error && (
              <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-purple-600 p-3 font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Login"}
            </button>
          </form>
        )}

        {/* SIGNUP FORM */}
        {authMode === "signup" && (
          <form onSubmit={signup} className="space-y-4">

            <div>
              <h2 className="text-xl font-bold text-gray-800">
                Create Your Account ✨
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Tell us a little about yourself so Genie can personalize your food experience.
              </p>
            </div>

            {/* NAME */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Full Name *
              </label>

              <input
                type="text"
                required
                minLength={2}
                value={signupName}
                onChange={(e) => setSignupName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full rounded-lg border p-3 text-gray-900 outline-none focus:border-purple-500"
              />
            </div>

            {/* EMAIL */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Email Address *
              </label>

              <input
                type="email"
                required
                value={signupEmail}
                onChange={(e) => setSignupEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full rounded-lg border p-3 text-gray-900 outline-none focus:border-purple-500"
              />
            </div>

            {/* PASSWORD */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Password *
              </label>

              <input
                type="password"
                required
                minLength={8}
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-lg border p-3 text-gray-900 outline-none focus:border-purple-500"
              />

              <p className="mt-1 text-xs text-gray-400">
                Password must contain at least 8 characters.
              </p>
            </div>

            {/* CITY */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                City *
              </label>

              <input
                type="text"
                required
                minLength={2}
                value={signupCity}
                onChange={(e) => setSignupCity(e.target.value)}
                placeholder="Enter your city"
                className="w-full rounded-lg border p-3 text-gray-900 outline-none focus:border-purple-500"
              />
            </div>

            {/* ADDRESS */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Delivery Address
              </label>

              <textarea
                value={signupAddress}
                onChange={(e) => setSignupAddress(e.target.value)}
                placeholder="Enter your delivery address (optional)"
                rows={2}
                className="w-full rounded-lg border p-3 text-gray-900 outline-none focus:border-purple-500"
              />
            </div>

            {/* DIETARY PREFERENCE */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Dietary Preference *
              </label>

              <select
                required
                value={signupDiet}
                onChange={(e) => setSignupDiet(e.target.value)}
                className="w-full rounded-lg border p-3 text-gray-900 outline-none focus:border-purple-500"
              >
                <option value="VEG">Vegetarian</option>
                <option value="JAIN">Jain</option>
                <option value="EGGETARIAN">Eggetarian</option>
                <option value="NONVEG">Non-Vegetarian</option>
              </select>
            </div>

            {/* ALLERGENS */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Allergens
              </label>

              <input
                type="text"
                value={signupAllergens}
                onChange={(e) => setSignupAllergens(e.target.value)}
                placeholder="e.g. peanut, dairy, gluten"
                className="w-full rounded-lg border p-3 text-gray-900 outline-none focus:border-purple-500"
              />

              <p className="mt-1 text-xs text-gray-400">
                Separate multiple allergens with commas.
              </p>
            </div>

            {/* DEFAULT BUDGET */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Default Food Budget (₹) *
              </label>

              <input
                type="number"
                required
                min={1}
                step={1}
                value={signupBudget}
                onChange={(e) =>
                  setSignupBudget(
                    e.target.value === ""
                      ? 0
                      : Number(e.target.value)
                  )
                }
                className="w-full rounded-lg border p-3 text-gray-900 outline-none focus:border-purple-500"
              />

              <p className="mt-1 text-xs text-gray-400">
                Your default food-ordering budget.
              </p>
            </div>

            {/* ERROR MESSAGE */}
            {error && (
              <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                {error}
              </p>
            )}

            {/* SUBMIT */}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-purple-600 p-3 font-semibold text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Creating Account..." : "Create My Account"}
            </button>

            <p className="text-center text-xs text-gray-400">
              By creating an account, you can access your personalized food assistant.
            </p>
          </form>
        )}
      </div>
    </main>
  );
}


  // AUTHENTICATED APPLICATION
  return (
    <main className="min-h-screen bg-[#f8f7ff]">
      {/* HEADER */}
      <header className="sticky top-0 z-20 border-b bg-white shadow-sm">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div>
            <h1 className="text-2xl font-bold text-purple-700">
              🍽️ Twiggy Genie
            </h1>

            <p className="text-xs text-gray-500">
              AI-powered food ordering
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["genie", "🧞 Genie"],
                ["restaurants", "🍴 Restaurants"],
                ["orders", "📦 Orders"],
                ["settings", "⚙️ Settings"],
              ] as [Page, string][]
            ).map(([page, label]) => (
              <button
                key={page}
                onClick={() => navigateTo(page)}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                  activePage === page
                    ? "bg-purple-600 text-white"
                    : "text-gray-600 hover:bg-purple-50 hover:text-purple-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] p-4 md:p-6">
        {/* GENIE PAGE */}
        {activePage === "genie" && (
          <div className="grid gap-6 lg:grid-cols-3">
            {/* GENIE CHAT */}
            <section className="flex h-[calc(100vh-8rem)] min-h-[600px] flex-col overflow-hidden rounded-2xl border bg-white shadow-sm lg:col-span-2">
              <div className="bg-purple-700 p-5 text-white">
                <h2 className="text-lg font-semibold">
                  Chat with Genie ✨
                </h2>

                <p className="text-sm text-purple-100">
                  Tell Genie what you would like to eat.
                </p>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                {messages.length === 0 && (
                  <div className="py-12 text-center">
                    <div className="mb-4 text-5xl">🧞</div>

                    <h3 className="text-xl font-semibold text-gray-800">
                      Hello! I'm Genie.
                    </h3>

                    <p className="mt-2 text-sm text-gray-500">
                      What would you like to eat today?
                    </p>

                    <div className="mt-6 flex flex-wrap justify-center gap-2">
                      {[
                        "Find vegetarian restaurants in Bengaluru",
                        "Show me popular South Indian dishes",
                        "Help me order dinner under ₹500",
                      ].map((suggestion) => (
                        <button
                          key={suggestion}
                          onClick={() => setMessage(suggestion)}
                          className="rounded-full border border-purple-200 px-3 py-2 text-xs text-purple-700 hover:bg-purple-50"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((item, index) => (
                  <div
                    key={index}
                    className={`flex ${
                      item.role === "user"
                        ? "justify-end"
                        : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm ${
                        item.role === "user"
                          ? "bg-purple-600 text-white"
                          : "bg-gray-100 text-gray-800"
                      }`}
                    >
                      <ReactMarkdown
                        components={{
                          p: ({ children }) => (
                            <p className="mb-2 last:mb-0">
                              {children}
                            </p>
                          ),
                          strong: ({ children }) => (
                            <strong className="font-bold">
                              {children}
                            </strong>
                          ),
                          ul: ({ children }) => (
                            <ul className="mb-2 list-disc pl-5">
                              {children}
                            </ul>
                          ),
                          ol: ({ children }) => (
                            <ol className="mb-2 list-decimal pl-5">
                              {children}
                            </ol>
                          ),
                          li: ({ children }) => (
                            <li className="mb-1">{children}</li>
                          ),
                        }}
                      >
                        {item.content}
                      </ReactMarkdown>
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="text-sm text-gray-500">
                    🧞 Genie is thinking...
                  </div>
                )}

                {error && (
                  <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                    {error}
                  </p>
                )}
              </div>

              <form
                onSubmit={sendMessage}
                className="flex items-center gap-2 border-t p-4"
              >
                <input
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Ask Genie to find food..."
                  disabled={loading}
                  className="min-w-0 flex-1 rounded-lg border px-4 py-3 text-sm text-gray-900 outline-none focus:border-purple-500"
                />

                <button
                  type="button"
                  onClick={startVoiceInput}
                  disabled={loading}
                  title={
                    isListening
                      ? "Stop listening"
                      : "Speak to Genie"
                  }
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg text-xl text-white transition ${
                    isListening
                      ? "animate-pulse bg-red-600"
                      : "bg-purple-600 hover:bg-purple-700"
                  } disabled:opacity-50`}
                >
                  {isListening ? "⏹" : "🎤"}
                </button>

                <button
                  type="submit"
                  disabled={loading || !message.trim()}
                  className="rounded-lg bg-orange-500 px-5 py-3 font-semibold text-white hover:bg-orange-600 disabled:opacity-50"
                >
                  Send
                </button>
              </form>

              {isListening && (
                <p className="px-4 pb-3 text-sm text-red-600">
                  🎤 Listening... Speak now.
                </p>
              )}
            </section>

            {/* LIVE CART */}
            <aside className="sticky top-24 h-fit max-h-[calc(100vh-8rem)] overflow-y-auto self-start rounded-2xl border bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-gray-800">
                    🛒 Your Cart
                  </h2>

                  {cartMessage && (
                    <p className="mb-3 rounded-lg bg-green-50 p-3 text-sm text-green-700">
                      {cartMessage}
                    </p>
                  )}

                  <p className="text-xs text-gray-500">
                    Your current order
                  </p>
                </div>

                <button
                  onClick={() => refreshCart()}
                  className="rounded-lg border px-3 py-2 text-xs text-purple-700 hover:bg-purple-50"
                >
                  ↻ Refresh
                </button>
              </div>

              {cartError && (
                <p className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-600">
                  {cartError}
                </p>
              )}

              {cart.length === 0 ? (
                <div className="py-12 text-center">
                  <div className="mb-3 text-4xl">🛒</div>

                  <p className="font-medium text-gray-600">
                    Your cart is empty.
                  </p>

                  <p className="mt-1 text-xs text-gray-400">
                    Ask Genie to help you find something delicious.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {cart.map((item) => (
                    <div
                      key={item.dishId}
                      className="flex justify-between gap-3 border-b pb-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-gray-800">
                          {item.dishName}
                        </p>

                        <p className="text-xs text-gray-500">
                          ₹{item.unitPrice} × {item.quantity}
                        </p>
                      </div>

                      <span className="text-sm font-semibold text-gray-800">
                        ₹{item.itemTotal}
                      </span>
                    </div>
                  ))}

                  <div className="flex justify-between border-t pt-4 text-lg font-bold text-purple-800">
                    <span>Total</span>
                    <span>₹{cartTotal}</span>
                  </div>

                  <button
                    onClick={() => navigateTo("orders")}
                    className="w-full rounded-lg bg-orange-500 py-3 font-semibold text-white hover:bg-orange-600"
                  >
                    Proceed to Order
                  </button>
                </div>
              )}

              <p className="mt-4 text-center text-xs text-gray-400">
                Cart updates after successful ordering actions.
              </p>
            </aside>
          </div>
        )}

        {/* RESTAURANTS PAGE */}
        {activePage === "restaurants" && (
          <section className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-purple-800">
                Explore Restaurants 🍴
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Find restaurants and explore their menus.
              </p>
            </div>

            <input
              value={restaurantSearch}
              onChange={(e) => setRestaurantSearch(e.target.value)}
              placeholder="Search by restaurant, city or cuisine..."
              className="w-full rounded-xl border bg-white p-4 text-gray-900 outline-none focus:border-purple-500"
            />

            {cartMessage && (
              <p className="mb-3 rounded-lg bg-green-50 p-3 text-sm text-green-700">
                {cartMessage}
              </p>
            )}

            {restaurantError && (
              <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                {restaurantError}
              </p>
            )}

            {restaurantLoading && (
              <p className="text-sm text-gray-500">
                Loading restaurants or menu...
              </p>
            )}

            {selectedRestaurant && (
              <div className="rounded-2xl border bg-white p-5 shadow-sm">
                <button
                  onClick={() => {
                    setSelectedRestaurant(null);
                    setDishes([]);
                    setRestaurantError("");
                  }}
                  className="mb-4 text-sm font-medium text-purple-700 hover:underline"
                >
                  ← Back to restaurants
                </button>

                <h3 className="text-xl font-bold text-gray-800">
                  {selectedRestaurant.name}
                </h3>

                <p className="mt-1 text-sm text-gray-500">
                  {selectedRestaurant.cuisine} ·{" "}
                  {selectedRestaurant.city}
                </p>

                <p className="mt-2 text-sm text-gray-600">
                  ⭐ {selectedRestaurant.rating} ·{" "}
                  {selectedRestaurant.isOpen ? "Open" : "Closed"}
                </p>

                <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {dishes.map((dish) => (
                    <div
                      key={dish.id}
                      className="rounded-xl border p-4 transition hover:border-purple-300 hover:shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-semibold text-gray-800">
                          {dish.name}
                        </h4>

                        <span className="text-xs text-gray-500">
                          ⭐ {dish.rating}
                        </span>
                      </div>

                      <p className="mt-2 text-xs text-gray-500">
                        {dish.description}
                      </p>

                      <p className="mt-3 text-sm text-gray-500">
                        {dish.category} · {dish.vegType}
                      </p>

                      <div className="mt-4 flex items-center justify-between">
                        <span className="font-bold text-purple-700">
                          ₹{dish.price}
                        </span>

                        <button
                          onClick={() => addToCart(dish.id)}
                          disabled={
                            !selectedRestaurant.isOpen ||
                            restaurantLoading
                          }
                          className="rounded-lg bg-orange-500 px-3 py-2 text-xs font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Add to Cart
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {dishes.length === 0 && !restaurantLoading && (
                  <p className="py-8 text-center text-sm text-gray-500">
                    No dishes available.
                  </p>
                )}
              </div>
            )}

            {!selectedRestaurant && !restaurantLoading && (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredRestaurants.map((restaurant) => (
                  <div
                    key={restaurant.id}
                    className="rounded-2xl border bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-lg font-bold text-gray-800">
                        {restaurant.name}
                      </h3>

                      <span className="text-sm font-semibold text-orange-600">
                        ⭐ {restaurant.rating}
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-purple-700">
                      {restaurant.cuisine}
                    </p>

                    <p className="mt-2 text-sm text-gray-500">
                      {restaurant.city}
                    </p>

                    <p className="mt-3 line-clamp-2 text-sm text-gray-600">
                      {restaurant.description}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full bg-purple-50 px-3 py-1 text-purple-700">
                        {restaurant.dishCount} dishes
                      </span>

                      <span
                        className={`rounded-full px-3 py-1 ${
                          restaurant.isOpen
                            ? "bg-green-50 text-green-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {restaurant.isOpen ? "Open" : "Closed"}
                      </span>

                      <span className="rounded-full bg-blue-50 px-3 py-1 text-blue-700">
                        {restaurant.estimatedETA !== null
                          ? `${restaurant.estimatedETA} min`
                          : "ETA unavailable"}
                      </span>
                    </div>

                    <button
                      onClick={() => loadMenu(restaurant)}
                      className="mt-5 w-full rounded-lg bg-purple-600 py-3 text-sm font-semibold text-white hover:bg-purple-700"
                    >
                      View Menu
                    </button>
                  </div>
                ))}
              </div>
            )}

            {!restaurantLoading &&
              !selectedRestaurant &&
              filteredRestaurants.length === 0 && (
                <p className="py-10 text-center text-gray-500">
                  No restaurants match your search.
                </p>
              )}
          </section>
        )}

        {/* ORDERS PAGE */}
        {activePage === "orders" && (
          <section className="mx-auto max-w-4xl space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-purple-800">
                Order Management 📦
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Preview your cart and manage your recent orders.
              </p>
            </div>

            {/* CURRENT CART AND ORDER PREVIEW */}
            <div className="rounded-2xl border bg-white p-6 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <h3 className="text-lg font-bold text-gray-800">
                  Current Cart
                </h3>

                <button
                  onClick={() => refreshCart()}
                  className="text-sm text-purple-700 hover:underline"
                >
                  ↻ Refresh
                </button>
              </div>

              {cart.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-500">
                  Your cart is empty. Add some dishes first.
                </p>
              ) : (
                <>
                  {cart.map((item) => (
                    <div
                      key={item.dishId}
                      className="flex justify-between border-b py-3 text-sm"
                    >
                      <span>
                        {item.dishName} × {item.quantity}
                      </span>

                      <span className="font-semibold">
                        ₹{item.itemTotal}
                      </span>
                    </div>
                  ))}

                  <div className="mt-4 flex justify-between text-lg font-bold">
                    <span>Total Amount</span>

                    <span className="text-purple-700">
                      ₹{cartTotal}
                    </span>
                  </div>
                </>
              )}

              <button
                onClick={previewOrder}
                disabled={orderLoading || cart.length === 0}
                className="mt-5 rounded-lg bg-purple-600 px-6 py-3 font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
              >
                {orderLoading ? "Please wait..." : "Preview Order"}
              </button>

              {orderMessage && (
                <p className="mt-4 text-sm text-gray-700">
                  {orderMessage}
                </p>
              )}

              {orderPreview && (
                <div className="mt-5 rounded-xl border border-purple-200 bg-purple-50 p-5">
                  <h3 className="font-bold text-purple-800">
                    Order Preview
                  </h3>

                  <p className="mt-2 text-sm text-gray-700">
                    Restaurant: {orderPreview.restaurant.name}
                  </p>

                  <div className="mt-3 space-y-2">
                    {orderPreview.items.map((item) => (
  <div
    key={item.dishId}
    className="flex items-center justify-between gap-3 border-b border-purple-100 py-2 text-sm"
  >
    <div>
      <p className="font-medium text-gray-800">
        {item.dishName} × {item.quantity}
      </p>

      <p className="text-xs text-gray-500">
        ₹{item.unitPrice} each
      </p>
    </div>

    <div className="flex items-center gap-3">
      <span className="font-semibold text-gray-800">
        ₹{item.itemTotal}
      </span>

      <button
        type="button"
        onClick={() => removePreviewItem(item.dishId)}
        disabled={orderLoading}
        className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Remove
      </button>
    </div>
  </div>
))}
                  </div>

                  <div className="mt-4 border-t pt-3 font-bold">
                    <p>Total Items: {orderPreview.totalItems}</p>
                    <p>Total Amount: ₹{orderPreview.totalAmount}</p>
                  </div>

                  <button
                    onClick={confirmOrder}
                    disabled={orderLoading}
                    className="mt-4 rounded-lg bg-green-600 px-5 py-3 font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                  >
                    Confirm and Place Order
                  </button>
                </div>
              )}
            </div>

            {/* RECENT ORDERS */}
            <div className="rounded-xl border bg-white p-6 shadow-sm">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-gray-800">
                    Recent Orders
                  </h2>

                  <p className="mt-1 text-xs text-gray-500">
                    Newest orders appear first.
                  </p>
                </div>

                <button
                  onClick={() => loadOrders()}
                  disabled={ordersLoading}
                  className="rounded-lg border px-4 py-2 text-sm text-purple-700 hover:bg-purple-50 disabled:opacity-50"
                >
                  {ordersLoading
                    ? "Refreshing..."
                    : "↻ Refresh Orders"}
                </button>
              </div>

              {ordersError && (
                <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
                  {ordersError}
                </p>
              )}

              {ordersLoading && orders.length === 0 && (
                <p className="py-6 text-center text-gray-500">
                  Loading your orders...
                </p>
              )}

              {!ordersLoading &&
                orders.length === 0 &&
                !ordersError && (
                  <p className="py-8 text-center text-gray-500">
                    You haven't placed any orders yet.
                  </p>
                )}

              <div className="space-y-4">
                {orders.map((order) => {
                  const currentStage = getOrderStageIndex(
                    order.status
                  );

                  return (
                    <div
                      key={order.id}
                      className="rounded-xl border p-5"
                    >
                      {/* ORDER HEADER */}
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-gray-800">
                            {order.restaurant?.name || "Restaurant"}
                          </h3>

                          <p className="mt-1 text-xs text-gray-500">
                            Order ID: {order.id}
                          </p>

                          {order.createdAt && (
                            <p className="mt-1 text-xs text-gray-500">
                              Date:{" "}
                              {new Date(
                                order.createdAt
                              ).toLocaleString("en-IN")}
                            </p>
                          )}
                        </div>

                        <span
                          className={`rounded-full px-3 py-1 text-sm font-semibold ${getStatusColor(order.status)}`}
                        >
                          {formatOrderStatus(order.status)}
                        </span>
                      </div>

                      {/* LIVE ORDER TRACKING */}
                      {!isFinalOrderStatus(order.status) && (
                        <div className="mt-5 rounded-xl border border-purple-100 bg-purple-50 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="font-semibold text-purple-800">
                              🚀 Live Order Tracking
                            </h4>

                            <span className="text-xs font-medium text-green-700">
                              ● Live updates
                            </span>
                          </div>

                          <div className="mt-5 space-y-4">
                            {ORDER_STAGES.map((stage, index) => {
                              const completed =
                                currentStage >= 0 &&
                                index <= currentStage;

                              const current =
                                index === currentStage;

                              return (
                                <div
                                  key={stage.status}
                                  className="flex items-center gap-3"
                                >
                                  <div
                                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                                      completed
                                        ? "bg-purple-600 text-white"
                                        : "bg-gray-200 text-gray-500"
                                    }`}
                                  >
                                    {stage.icon}
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <p
                                      className={`text-sm font-semibold ${
                                        completed
                                          ? "text-purple-800"
                                          : "text-gray-400"
                                      }`}
                                    >
                                      {stage.label}
                                    </p>

                                    {current && (
                                      <p className="text-xs text-purple-600">
                                        Current order stage
                                      </p>
                                    )}
                                  </div>

                                  {completed && (
                                    <span className="text-xs font-semibold text-green-600">
                                      ✓
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-purple-200 pt-4">
                            <div>
                              <p className="text-xs text-gray-500">
                                Estimated time remaining
                              </p>

                              <p className="mt-1 text-xl font-bold text-purple-800">
                                {order.remainingEtaMinutes !== undefined
                                  ? `${order.remainingEtaMinutes} min`
                                  : "Calculating..."}
                              </p>
                            </div>

                            <div>
                              <p className="text-xs text-gray-500">
                                Expected delivery
                              </p>

                              <p className="mt-1 text-sm font-bold text-purple-800">
                                {order.estimatedDeliveryAt
                                  ? new Date(
                                      order.estimatedDeliveryAt
                                    ).toLocaleTimeString("en-IN", {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })
                                  : "Calculating..."}
                              </p>
                            </div>
                          </div>

                          <p className="mt-3 text-xs text-gray-500">
                            Last updated:{" "}
                            {order.updatedAt
                              ? new Date(
                                  order.updatedAt
                                ).toLocaleTimeString("en-IN")
                              : "Waiting for update"}
                          </p>
                        </div>
                      )}

                      {order.status === "DELIVERED" && (
                        <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm font-semibold text-green-700">
                          🎉 Your order has been delivered!
                        </p>
                      )}

                      {order.status === "CANCELLED" && (
                        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">
                          This order has been cancelled.
                        </p>
                      )}

                      {/* ORDER ITEMS */}
                      <div className="mt-4 space-y-2">
                        {order.items?.map((item) => (
                          <div
                            key={item.dishId}
                            className="flex justify-between gap-3 text-sm"
                          >
                            <span>
                              {item.dishName} × {item.quantity}
                            </span>

                            <span>₹{item.itemTotal}</span>
                          </div>
                        ))}
                      </div>

                      {/* ORDER TOTAL AND ADDRESS */}
                      <div className="mt-4 border-t pt-3">
                        <p className="font-bold text-gray-800">
                          Total: ₹{order.totalAmount}
                        </p>

                        {order.deliveryAddress && (
                          <p className="mt-1 text-sm text-gray-500">
                            Delivery Address: {order.deliveryAddress}
                          </p>
                        )}
                      </div>

                     
{/* ORDER ACTIONS */}
<div className="mt-4 flex flex-wrap gap-3">
  {/* UPDATE TRACKING FOR ACTIVE ORDERS */}
  {!isFinalOrderStatus(order.status) && (
    <button
      onClick={() => trackHistoryOrder(order.id)}
      disabled={orderLoading}
      className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
      ↻ Update Tracking
    </button>
  )}

  {/* CANCEL ONLY PLACED OR ACCEPTED ORDERS */}
  {["PLACED", "ACCEPTED"].includes(
    order.status.toUpperCase()
  ) && (
    <button
      onClick={() => cancelHistoryOrder(order.id)}
      disabled={orderLoading}
      className="rounded-lg border border-orange-300 px-4 py-2 text-sm font-semibold text-orange-600 hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-50"
    >
      ✕ Cancel Order
    </button>
  )}

  {/* DELETE HISTORY ONLY FOR FINAL ORDERS */}
  {isFinalOrderStatus(order.status) && (
    <button
      onClick={() => deleteOrderHistory(order.id)}
      disabled={orderLoading}
      className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
    >
      Delete History
    </button>
  )}
</div>

                    </div>
                  );
                })}
              </div>

              {hasActiveOrders && (
                <p className="mt-5 text-center text-xs text-green-700">
                  ● Active order statuses refresh automatically
                  every 15 seconds while this page is open.
                </p>
              )}
            </div>
          </section>
        )}

        {/* PROFILE PAGE */}
        {activePage === "profile" && (
          <section className="mx-auto max-w-4xl rounded-2xl border bg-white p-6 shadow-sm">
            <button
              onClick={() => navigateTo("settings")}
              className="mb-4 text-sm font-medium text-purple-700 hover:underline"
            >
              ← Back to Settings
            </button>

            <h2 className="mb-2 text-2xl font-bold text-purple-800">
              👤 My Profile
            </h2>

            <p className="mb-6 text-sm text-gray-500">
              Manage your personal and dietary preferences.
            </p>

            {profileLoading ? (
              <p className="text-sm text-gray-500">
                Loading profile...
              </p>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Name
                  </label>

                  <input
                    value={profile.name}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        name: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border p-3 text-gray-900"
                    placeholder="Your name"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    City
                  </label>

                  <input
                    value={profile.city}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        city: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border p-3 text-gray-900"
                    placeholder="Your city"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Delivery Address
                  </label>

                  <textarea
                    value={profile.address}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        address: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border p-3 text-gray-900"
                    rows={3}
                    placeholder="Enter delivery address"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Dietary Preference
                  </label>

                  <select
                    value={profile.diet}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        diet: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border p-3 text-gray-900"
                  >
                    <option value="VEG">Vegetarian</option>
                    <option value="JAIN">Jain</option>
                    <option value="EGGETARIAN">Eggetarian</option>
                    <option value="NONVEG">Non-Vegetarian</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Default Budget (₹)
                  </label>

                  <input
                    type="number"
                    min="1"
                    value={profile.defaultBudget}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        defaultBudget: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border p-3 text-gray-900"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Allergens (comma-separated)
                  </label>

                  <input
                    value={profile.allergens.join(", ")}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        allergens: e.target.value
                          .split(",")
                          .map((item) =>
                            item.trim().toLowerCase()
                          )
                          .filter(Boolean),
                      })
                    }
                    className="w-full rounded-lg border p-3 text-gray-900"
                    placeholder="e.g. peanut, dairy, gluten"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 md:col-span-2">
                  <button
                    onClick={saveProfile}
                    disabled={profileSaving || profileLoading}
                    className="rounded-lg bg-purple-600 px-6 py-3 font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
                  >
                    {profileSaving
                      ? "Saving..."
                      : "Save Profile"}
                  </button>

                  {profileMessage && (
                    <p className="text-sm text-gray-600">
                      {profileMessage}
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* SETTINGS PAGE */}
        {activePage === "settings" && (
          <section className="mx-auto max-w-3xl rounded-2xl border bg-white p-6 shadow-sm">
            <h2 className="text-2xl font-bold text-purple-800">
              ⚙️ Settings
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              Manage your Twiggy Genie account.
            </p>

            <div className="mt-6 rounded-xl border p-5">
              <h3 className="font-semibold text-gray-800">
                Account
              </h3>

              <p className="mt-2 text-sm text-gray-500">
                Signed in as {email || "Authenticated user"}
              </p>

              <button
                onClick={() => navigateTo("profile")}
                className="mt-4 rounded-lg border border-purple-300 px-4 py-2 text-sm font-medium text-purple-700 hover:bg-purple-50"
              >
                Edit Profile
              </button>
            </div>

            <div className="mt-5 rounded-xl border border-red-100 p-5">
              <h3 className="font-semibold text-gray-800">
                Sign Out
              </h3>

              <p className="mt-2 text-sm text-gray-500">
                Sign out of your Twiggy Genie account.
              </p>

              <button
                onClick={logout}
                className="mt-4 rounded-lg bg-red-600 px-5 py-3 font-semibold text-white hover:bg-red-700"
              >
                Logout
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
