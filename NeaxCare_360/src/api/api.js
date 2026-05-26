import axios from "axios";

const BASE_URL = "http://13.51.235.51:8000/api/v1";

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// LOGIN
export const loginApi = async (payload) => {
  try {
    const response = await api.post("/auth/login", payload);
    return response.data;
  } catch (error) {
    throw error.response?.data ?? { message: error.message };
  }
};

// SEND OTP
export const sendOtpApi = async (payload) => {
  try {
    const response = await api.post("/auth/send-otp", payload);
    return response.data;
  } catch (error) {
    throw error.response?.data ?? { message: error.message };
  }
};

// VERIFY OTP
export const verifyOtpApi = async (payload) => {
  try {
    const response = await api.post("/auth/verify-otp", payload);
    return response.data;
  } catch (error) {
    throw error.response?.data ?? { message: error.message };
  }
};

// ACTIVATE ACCOUNT (required before first login)
export const activateAccountApi = async (payload) => {
  try {
    const response = await api.post("/auth/activate", payload);
    return response.data;
  } catch (error) {
    throw error.response?.data ?? { message: error.message };
  }
};

// CURRENT USER PROFILE
export const getMeApi = async (token) => {
  try {
    const response = await api.get("/auth/me", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    return response.data;
  } catch (error) {
    throw error.response?.data ?? { message: error.message };
  }
};

// FORGOT PASSWORD
export const forgotPasswordApi = async (payload) => {
  try {
    const response = await api.post(
      "/auth/forgot-password",
      payload
    );
    return response.data;
  } catch (error) {
    throw error.response?.data ?? { message: error.message };
  }
};

// RESET PASSWORD
export const resetPasswordApi = async (payload) => {
  try {
    const response = await api.post(
      "/auth/reset-password",
      payload
    );
    return response.data;
  } catch (error) {
    throw error.response?.data ?? { message: error.message };
  }
};

// CHANGE PASSWORD
export const changePasswordApi = async (payload, token) => {
  try {
    const response = await api.post(
      "/auth/change-password",
      payload,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  } catch (error) {
    throw error.response?.data ?? { message: error.message };
  }
};

// REFRESH TOKEN
export const refreshTokenApi = async (payload) => {
  try {
    const response = await api.post(
      "/auth/refresh-token",
      payload
    );

    return response.data;
  } catch (error) {
    throw error.response?.data ?? { message: error.message };
  }
};

export default api;
