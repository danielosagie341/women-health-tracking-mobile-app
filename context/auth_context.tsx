import React, { createContext, useState, useEffect, useContext } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import * as Google from "expo-auth-session/providers/google";
import { eventBus, EVENTS } from "@/utils/event-bus";

interface User {
  id: any;
  image: string;
  location: any;
  ethnicity: string;
  address: string;
  weight: number;
  height: number;
  DOB: string;
  phoneNumber: string;
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  token: string;
  otp: number;
  verify: boolean;
}

interface AuthContextProps {
  user: User | null;
  loading: boolean;
  signUp: (firstName: string, lastName: string, email: string, password: string) => Promise<string | null>;
  signIn: (email: string, password: string) => Promise<boolean>;
  signInWithGoogle: () => Promise<void>;
  verify: (email: string, otp: string) => Promise<void>;
  verifyOtp: (email: string, otp: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  checkAuthStatus: () => Promise<boolean>;
  sendVerificationEmail: () => Promise<void>;
  forgotPassword: (email: string) => Promise<boolean>;
  resetPassword: (email: string, password: string) => Promise<boolean>;
  fetchUserProfile: () => Promise<User | null>;
  updateUserProfileOnServer: (updates: Partial<User>) => Promise<boolean>;
  deleteUserAccount: () => Promise<boolean>;
}

// Define your Google client ID here - you'll need to get this from the Google Cloud Console
const GOOGLE_CLIENT_ID = "YOUR_GOOGLE_CLIENT_ID";

const AuthContext = createContext<AuthContextProps | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Google Auth Session setup
  const [request, response, promptAsync] = Google.useAuthRequest({
    clientId: GOOGLE_CLIENT_ID,
    iosClientId: GOOGLE_CLIENT_ID,
    androidClientId: GOOGLE_CLIENT_ID,
    webClientId: GOOGLE_CLIENT_ID,
  });

  // API Request Helper Function
  const apiRequest = async (endpoint: string, method: string, body?: object) => {
    try {
      const response = await fetch(`https://woost-backend-server.onrender.com/api/v1/auth/${endpoint}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });

      const text = await response.text();
      console.log(`[API Response] ${endpoint}:`, text);

      try {
        const data = JSON.parse(text);
        if (!response.ok) throw new Error(data.message || "Something went wrong");
        return data;
      } catch (error) {
        // Extract error message from HTML response
        const errorMatch = text.match(/<pre>(.*?)<\/pre>/s);
        if (errorMatch) return errorMatch[1].split("<br>")[0]; // Take only text before <br>
        return "Unexpected response format from server.";
      }
    } catch (error: any) {
      console.error("[Auth API Error]:", error.message);
      return error.message;
    }
  };

  // Save user session
  const saveUserSession = async (data: User) => {
    await AsyncStorage.setItem("user", JSON.stringify(data));
    await AsyncStorage.setItem("userToken", data.token);
    setUser(data);
  };

  // Sign Up function
const signUp = async (
  firstName: string,
  lastName: string,
  email: string,
  password: string
): Promise<string | null> => {
  setLoading(true);
  try {
    const response = await fetch("https://woost-backend-server.onrender.com/api/v1/auth/sign-up", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ firstName, lastName, email, password }),
    });

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      // If response is not JSON, throw an error with a snippet of the HTML response.
      throw new Error("Unexpected response format from server: " + text.slice(0, 200));
    }

    if (!response.ok) {
      throw new Error(data.message || "Something went wrong");
    }

    const userData: User = { ...data.user, lastName, token: data.token, otp: data.user.otp };
    await saveUserSession(userData);
    return null; // Success
  } catch (error: any) {
    throw error; // Rethrow the error so that the component can catch it
  } finally {
    setLoading(false);
  }
};


  // Updated Google Sign-In function
  const signInWithGoogle = async () => {
    try {
      // Prompt the user to authenticate with Google
      const result = await promptAsync();
      
      if (result.type === 'success') {
        const { authentication } = result;
        
        // Now we have the Google authentication token, we can:
        // 1. Either exchange it with our backend for a session token:
        const response = await fetch("https://woost-backend-server.onrender.com/api/v1/auth/google-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ 
            token: authentication?.accessToken 
          }),
        });
        
        const data = await response.json();
        
        if (!response.ok) {
          throw new Error(data.message || "Failed to authenticate with Google");
        }
        
        // Store user data and token
        const userData: User = { ...data.user, token: data.token };
        await saveUserSession(userData);
        
        // Navigate to home screen
        router.push("/(app)/(home)");
      }
    } catch (error: any) {
      console.error("[Google Auth Error]:", error.message);
    }
  };

  // Verify function (Used for OTP verification)
  const verify = async (email: string, otp: string) => {
    setLoading(true);
    try {
        if (!email || !otp) throw new Error("Email and OTP are required for verification.");

        const data = await apiRequest("verify", "POST", { email, otp });
        if (typeof data === "string") return; // Handle error messages

        // ✅ Update user session after verification
        const storedUser = await AsyncStorage.getItem("user");
        if (storedUser) {
            const userData = JSON.parse(storedUser);
            const updatedUser = { ...userData, verify: true };
            await saveUserSession(updatedUser);
        }

        router.push("/(app)/(home)"); // ✅ Redirect to home after successful verification
    } finally {
        setLoading(false);
    }
  };

  // Sign In function
  const signIn = async (email: string, password: string) => {
    setLoading(true);
    try {
      const data = await apiRequest("sign-in", "POST", { email, password });
      
      // Handle error responses properly
      if (typeof data === "string") {
        throw new Error(data); // Convert error message to an Error object
      }

      await saveUserSession({ ...data.user, token: data.token });
      return true; // Successfully signed in
    } catch (error: any) {
      throw error; // Rethrow the error to be caught by the component
    } finally {
      setLoading(false);
    }
  };

  // Sign Out function
  const signOut = async () => {
    setLoading(true);
    try {
      // 🔐 CRITICAL FIX: Clear ALL user-specific data from AsyncStorage
      const userId = user?._id;
      const userEmail = user?.email;

       // Aggressively clear all user-related AsyncStorage keys
        if (userId) {
          const allKeys = await AsyncStorage.getAllKeys();
          const userRelatedKeys = allKeys.filter(
            k =>
              k.includes(userId) ||
              k.startsWith("userProfile_") ||
              k.startsWith("confirmed_periods_") ||
              k.startsWith("notifications_") ||
              k.startsWith("monthlyDataCache") ||
              k.startsWith("user_notifications_list_") ||
              k.startsWith("predictionTimestamp_") ||
              k.startsWith("nonClinicalData_") ||
              k.startsWith("clinicalData_") ||
              k.startsWith("biochemicalData_") ||
              k.startsWith("period_")
          );
          await AsyncStorage.multiRemove(userRelatedKeys);
        }

      
      // Remove basic auth data
      await AsyncStorage.removeItem("user");
      await AsyncStorage.removeItem("user_profile");
      await AsyncStorage.removeItem("userToken");
      
      // Remove user-specific profile data
      if (userId) {
        await AsyncStorage.removeItem(`userProfile_${userId}`);
        await AsyncStorage.removeItem(`confirmed_periods_${userId}`);
        await AsyncStorage.removeItem(`notifications_${userId}`);
      }
      
      // Remove clinical data (using email as identifier)
      if (userEmail) {
        await AsyncStorage.removeItem(`nonClinicalData_${userEmail}`);
        await AsyncStorage.removeItem(`clinicalData_${userEmail}`);
        await AsyncStorage.removeItem(`biochemicalData_${userEmail}`);
      }
      
      // Remove additional user-specific cached data
      await AsyncStorage.removeItem('user_profile_image');
      
      console.log("✅ SIGN OUT: All user-specific data cleared from AsyncStorage");
      
      // Emit event to notify other contexts to clear their data
      eventBus.emit(EVENTS.ACCOUNT_DELETED);
      
      // Clear user context state
      setUser(null);
      router.push("/(auth)");
    } catch (error) {
      console.error("❌ Error during sign out:", error);
      // Even if cleanup fails, still sign out the user
      router.push("/(auth)");
    } finally {
      setLoading(false);
    }
  };

  const fetchUserProfile = async (): Promise<User | null> => {
    if (!user?.token || !user?._id) {
      console.warn("[fetchUserProfile] Missing user or token.");
      return null;
    }

    try {
      const res = await fetch(`https://woost-backend-server.onrender.com/api/v1/users/${user._id}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
      });

      const text = await res.text();

      try {
        const data = JSON.parse(text);
        if (!res.ok) throw new Error(data.message || "Failed to fetch user profile");

        // Save to local storage for fallback
        await AsyncStorage.setItem("user_profile", JSON.stringify(data.data));

        return data.data;
      } catch (parseError) {
        console.error("[fetchUserProfile Error]: Invalid JSON:", text);
      }
    } catch (err: any) {
      console.error("[fetchUserProfile Network Error]:", err.message);
    }

    // Fallback to local storage if network fails
    try {
      const cached = await AsyncStorage.getItem("user_profile");
      if (cached) {
        console.warn("[fetchUserProfile] Using cached profile from AsyncStorage.");
        return JSON.parse(cached);
      }
    } catch (storageErr) {
      console.error("[fetchUserProfile Storage Error]:", storageErr);
    }

    return null;
  };

  const updateUserProfileOnServer = async (data: Partial<User>) => {
      try {
          const token = await user?.token; // however you store it
          const userId = await user?._id; // from auth context or localStorage

          const res = await fetch(`https://woost-backend-server.onrender.com/api/v1/users/${userId}`, {
              method: "PATCH", // or "PUT" if your backend only supports PUT
              headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify(data),
          });

          if (!res.ok) {
              const errorText = await res.text();
              console.error("[updateUserProfile Error Response]:", errorText);
              return null;
          }

          const responseData = await res.json();
          return responseData;
      } catch (error) {
          console.error("[updateUserProfile Network Error]:", error);
          return null;
      }
  };

  // Check authentication status
  const checkAuthStatus = async () => {
    setLoading(true);
    try {
      const storedUser = await AsyncStorage.getItem("user");
      if (!storedUser) {
        console.log("[Auth Check] No user found.");
        setUser(null);
        return false;
      }

      const userData: User = JSON.parse(storedUser);
      setUser(userData);
      return true;
    } catch (error) {
      console.error("[Auth Check] Error:", error);
      setUser(null);
      return false;
    } finally {
      setLoading(false);
    }
  };

  // useEffect hook in AuthProvider
  useEffect(() => {
    const loadInitialAuth = async () => {
      setLoading(true);
      try {
        const storedUser = await AsyncStorage.getItem("user");
        if (storedUser) {
          setUser(JSON.parse(storedUser));
        }
      } catch (error) {
        console.error("[Initial Auth Load] Error:", error);
        // Don't redirect here, let the component handle it
      } finally {
        setLoading(false);
      }
    };
    
    loadInitialAuth();
  }, []);

  // Effect for handling Google auth response
  useEffect(() => {
    if (response?.type === 'success' && response.authentication) {
      const fetchGoogleUserInfo = async () => {
        try {
          // Fetch user info from Google
          const userInfoResponse = await fetch(
            'https://www.googleapis.com/userinfo/v2/me',
            {
              headers: { Authorization: `Bearer ${response.authentication?.accessToken}` },
            }
          );
          
          const userInfo = await userInfoResponse.json();
          
          // Now we can register or sign in the user with our backend
          const authResponse = await fetch(
            'https://woost-backend-server.onrender.com/api/v1/auth/google-sign-in',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                firstName: userInfo.given_name,
                lastName: userInfo.family_name,
                email: userInfo.email,
                googleId: userInfo.id,
                picture: userInfo.picture
              }),
            }
          );
          
          const authData = await authResponse.json();
          
          if (!authResponse.ok) {
            throw new Error(authData.message || 'Failed to authenticate with server');
          }
          
          // Save the user session
          await saveUserSession({ ...authData.user, token: authData.token });
          
          // Navigate to home
          router.push('/(app)/(home)');
        } catch (error) {
          console.error('[Google User Info Error]:', error);
        }
      };
      
      fetchGoogleUserInfo();
    }
  }, [response]);

  // Send verification email
  const sendVerificationEmail = async () => {
    if (!user) return;
    await apiRequest("send-verification", "POST", { email: user.email });
  };

  const verifyOtp = async (email: string, otp: string): Promise<boolean> => {
    try {
        const response = await apiRequest("verify-otp", "POST", { email, otp });

        if (!response.success) throw new Error(response.message || "OTP verification failed.");

        console.log("[Verify OTP for Reset] Success:", response.message);
        return true; // ✅ OTP is valid
    } catch (error: any) {
        console.error("[Verify OTP for Reset Error]:", error.message);
        return false; // ❌ OTP is invalid
    }
  };

  // Forgot Password
  const forgotPassword = async (email: string): Promise<boolean> => {
      try {
          const response = await apiRequest("forgot-password", "POST", { email });

          if (!response.success) throw new Error(response.message || "Something went wrong");

          console.log("[Forgot Password] Email sent successfully.");
          return true; // ✅ Request successful
      } catch (error: any) {
          console.error("[Forgot Password Error]:", error.message);
          return false; // ❌ Request failed
      }
  };

  const resetPassword = async (email: string, password: string): Promise<boolean> => {
      try {
          const response = await apiRequest("reset-password", "POST", { email, password });

          if (!response.success) throw new Error(response.message || "Something went wrong");

          console.log("[Reset Password] Success:", response.message);
          return true; // ✅ Password reset successful
      } catch (error: any) {
          console.error("[Reset Password Error]:", error.message);
          return false; // ❌ Reset failed
      }
  };

  
  const deleteUserAccount = async () => {
    setLoading(true);
    try {
      if (!user?._id || !user?.token) {
        throw new Error("User not authenticated");
      }

      const response = await fetch(`https://woost-backend-server.onrender.com/api/v1/users/${user._id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || "Failed to delete account");
      }

      // Clear ALL user-specific data from AsyncStorage
      const userId = user._id;
      const userEmail = user.email;
      
      // Remove basic auth data
      await AsyncStorage.removeItem("user");
      await AsyncStorage.removeItem("user_profile");
      await AsyncStorage.removeItem("userToken");
      
      // Remove user-specific profile data
      await AsyncStorage.removeItem(`userProfile_${userId}`);
      
      // Remove cycle data and period confirmations
      await AsyncStorage.removeItem(`confirmed_periods_${userId}`);
      
      // Remove notifications data
      await AsyncStorage.removeItem(`notifications_${userId}`);
      
      // Remove clinical data (using email as identifier)
      if (userEmail) {
        await AsyncStorage.removeItem(`nonClinicalData_${userEmail}`);
        await AsyncStorage.removeItem(`clinicalData_${userEmail}`);
        await AsyncStorage.removeItem(`biochemicalData_${userEmail}`);
      }
      
      console.log("✅ All user-specific AsyncStorage data cleared successfully");
      
      // Emit event to notify other contexts to clear their data
      eventBus.emit(EVENTS.ACCOUNT_DELETED);
      
      // Clear user context state
      setUser(null);
      
      // Redirect to auth screen
      router.push("/(auth)");
      return true;
    } catch (error: any) {
      console.error("[Delete User Error]:", error.message);
      return false;
    } finally {
      setLoading(false);
    }
  };


  return (
    <AuthContext.Provider value={{
    user,
    loading,
    signUp,
    signIn,
    signOut,
    checkAuthStatus,
    sendVerificationEmail,
    forgotPassword,
    verify,
    resetPassword,
    verifyOtp,
    signInWithGoogle,
    fetchUserProfile,
    updateUserProfileOnServer,
    deleteUserAccount,
  }}>
    {children}
  </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};