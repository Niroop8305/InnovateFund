import axios from "axios";

// Use environment variable or fallback to relative '/api' for dev proxy
const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";

console.log("API Base URL:", API_BASE_URL, "Mode:", import.meta.env.MODE);

// Create axios instance
export const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor
axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("authToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Auto-remove Content-Type for FormData so browser can set boundary
    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
      delete config.headers["content-type"];
    }

    // Log for debugging in production
    if (import.meta.env.MODE === "production") {
      console.log("API Request:", {
        url: config.url,
        method: config.method,
        hasToken: !!token,
      });
    }
    return config;
  },
  (error) => {
    if (
      import.meta.env.MODE === "production" &&
      error.response?.status === 401
    ) {
      console.error("401 Error Details:", {
        url: error.config?.url,
        message: error.response?.data?.message,
        hasAuthHeader: !!error.config?.headers?.Authorization,
      });
    }
    return Promise.reject(error);
  }
);

// Response interceptor
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const isAuthEndpoint = error.config?.url?.includes("/auth/");
      const isAuthError =
        error.response?.data?.message?.toLowerCase().includes("token") ||
        error.response?.data?.message?.toLowerCase().includes("unauthorized");

      if (isAuthEndpoint || isAuthError) {
        localStorage.removeItem("authToken");
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

// API service object
export const api = {
  // Set auth token
  setAuthToken: (token) => {
    if (token) {
      axiosInstance.defaults.headers.Authorization = `Bearer ${token}`;
    }
  },

  // Remove auth token
  removeAuthToken: () => {
    delete axiosInstance.defaults.headers.Authorization;
  },

  // Auth endpoints
  auth: {
    login: (data) => axiosInstance.post("/auth/login", data),
    register: (data) => axiosInstance.post("/auth/register", data),
    googleLogin: (data) => axiosInstance.post("/auth/google", data),
    getCurrentUser: () => axiosInstance.get("/auth/me"),
  },

  // User endpoints
  users: {
    getProfile: (userId) => axiosInstance.get(`/users/profile/${userId || ""}`),
    updateProfile: (data) => axiosInstance.put("/users/profile", data),
    uploadProfilePicture: (file) => {
      const formData = new FormData();
      formData.append("profilePicture", file);
      return axiosInstance.post("/users/profile-picture", formData);
    },
    deleteProfilePicture: () => axiosInstance.delete("/users/profile-picture"),
    changePassword: (data) => axiosInstance.post("/users/change-password", data),
    updateNotifications: (enabled) =>
      axiosInstance.put("/users/notifications", { enabled }),
    deleteAccount: () => axiosInstance.delete("/users/delete"),
    searchUsers: (params) => axiosInstance.get("/users/search", { params }),
    getStats: () => axiosInstance.get("/users/stats"),
    onboardRazorpay: () => axiosInstance.post("/users/onboard-razorpay"),
  },

  // Ideas endpoints
  ideas: {
    getIdeas: (params) => axiosInstance.get("/ideas", { params }),
    getIdea: (id) => axiosInstance.get(`/ideas/${id}`),
    createIdea: (data) => axiosInstance.post("/ideas", data),
    uploadFiles: (id, files) => {
      const formData = new FormData();
      files.forEach((file) => formData.append("files", file));
      return axiosInstance.post(`/ideas/${id}/upload`, formData);
    },
    editIdea: (id, data) => axiosInstance.put(`/ideas/${id}`, data),
    deleteIdea: (id) => axiosInstance.delete(`/ideas/${id}`),
    deleteAttachment: (id, attachmentId) =>
      axiosInstance.delete(`/ideas/${id}/attachments/${attachmentId}`),
    likeIdea: (id) => axiosInstance.post(`/ideas/${id}/like`),
    addComment: (id, data) => axiosInstance.post(`/ideas/${id}/comments`, data),
    requestCollaboration: (id) =>
      axiosInstance.post(`/ideas/${id}/collaborate`),
    requestAccess: (id) => axiosInstance.post(`/ideas/${id}/request-access`),
    getAccessRequests: (id) =>
      axiosInstance.get(`/ideas/${id}/access-requests`),
    approveAccess: (id, userId) =>
      axiosInstance.post(`/ideas/${id}/access-requests/${userId}/approve`),
    denyAccess: (id, userId) =>
      axiosInstance.post(`/ideas/${id}/access-requests/${userId}/deny`),
  },

  // Investor endpoints
  investors: {
    getLeaderboard: (params) =>
      axiosInstance.get("/investors/leaderboard", { params }),
    getSectorRoom: (sector, params) =>
      axiosInstance.get(`/investors/rooms/${sector}`, { params }),
    createInvestmentOrder: (ideaId, data) =>
      axiosInstance.post(`/investors/invest/${ideaId}/order`, data),
    verifyInvestment: (ideaId, data) =>
      axiosInstance.post(`/investors/invest/${ideaId}/verify`, data),
    getMyInvestments: () => axiosInstance.get("/investors/my-investments"),
  },

  // Chat endpoints
  chat: {
    getChats: () => axiosInstance.get("/chat"),
    createChat: (data) => axiosInstance.post("/chat/create", data),
    getMessages: (chatId, params) =>
      axiosInstance.get(`/chat/${chatId}/messages`, { params }),
    sendMessage: (chatId, data) => {
      if (data.files && data.files.length > 0) {
        const formData = new FormData();
        formData.append("content", data.content || "");
        formData.append("messageType", data.messageType || "text");
        data.files.forEach((file) => formData.append("files", file));
        return axiosInstance.post(`/chat/${chatId}/messages`, formData);
      }
      return axiosInstance.post(`/chat/${chatId}/messages`, data);
    },
    markAsRead: (chatId) => axiosInstance.post(`/chat/${chatId}/read`),
    deleteChat: (chatId) => axiosInstance.delete(`/chat/${chatId}`),
    deleteMessage: (chatId, messageId, type = "me") =>
      axiosInstance.delete(
        `/chat/${chatId}/messages/${messageId}?type=${type}`
      ),
  },

  // Notification endpoints
  notifications: {
    getNotifications: (params) =>
      axiosInstance.get("/notifications", { params }),
    markAsRead: (id) => axiosInstance.patch(`/notifications/${id}/read`),
    markAllAsRead: () => axiosInstance.patch("/notifications/read-all"),
    deleteNotification: (id) => axiosInstance.delete(`/notifications/${id}`),
    updateFCMToken: (token) =>
      axiosInstance.post("/notifications/fcm-token", { token }),
  },

  // AI endpoints (with extended timeout)
  ai: {
    chat: (data) => axiosInstance.post("/ai/chat", data, { timeout: 300000 }),
    chatSync: (data) =>
      axiosInstance.post("/ai/chat-sync", data, { timeout: 300000 }),
    getImpactScore: (data) =>
      axiosInstance.post("/ai/impact-score", data, { timeout: 300000 }),
  },

  // Admin endpoints
  admin: {
    getStats: () => axiosInstance.get("/admin/stats"),
    getUsers: () => axiosInstance.get("/admin/users"),
    deleteUser: (id) => axiosInstance.delete(`/admin/users/${id}`),
    getIdeas: () => axiosInstance.get("/admin/ideas"),
    deleteIdea: (id) => axiosInstance.delete(`/admin/ideas/${id}`),
  },

  // Support Ticket endpoints
  tickets: {
    create: (data) => axiosInstance.post("/tickets", data),
    getMyTickets: () => axiosInstance.get("/tickets/my"),
    getTicket: (id) => axiosInstance.get(`/tickets/${id}`),
    // Admin
    getAllTickets: (params) => axiosInstance.get("/tickets", { params }),
    updateStatus: (id, data) => axiosInstance.patch(`/tickets/${id}/status`, data),
  },
};

// Utility functions for handling API responses
export const handleApiError = (error) => {
  if (error.response) {
    return error.response.data.message || "An error occurred";
  } else if (error.request) {
    return "Network error. Please check your connection.";
  } else {
    return "An unexpected error occurred";
  }
};

export const createFormData = (data) => {
  const formData = new FormData();

  Object.keys(data).forEach((key) => {
    if (data[key] !== null && data[key] !== undefined) {
      if (Array.isArray(data[key])) {
        data[key].forEach((item) => formData.append(key, item));
      } else {
        formData.append(key, data[key]);
      }
    }
  });

  return formData;
};

export default api;
