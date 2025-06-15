import React, { createContext, useState, useContext, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/context/auth_context";

const BASE_URL = "https://woost-backend-server.onrender.com"; 

// Updated interface to match backend model and include missing fields
interface NonClinicalData {
  degreeOfHairGrowth: boolean;
  frequentlyRemovesHair: boolean;
  degreeOfHairLoss: number;
  persistingAcne: number;
  skinType: boolean;
  numberOfTampons: number;
  numberOfPadsPerCycle: number;
  menstrualCup: number;
  weightGain: boolean;
  skinDarkening: boolean;
  BMI: number;
  exerciseRegularly: boolean;
  // Added missing fields
  fastFood: boolean;
  irregularPeriod: boolean;
  waistHipRatio: {
    left: number;
    right: number;
    ratio: number;
  };
}

interface NonClinicalContextProps {
  nonClinicalData: NonClinicalData;
  updateNonClinicalData: (updates: Partial<NonClinicalData>) => void;
  fetchNonClinicalData: () => Promise<void>;
  isLoading: boolean;
}

const NonClinicalContext = createContext<NonClinicalContextProps | null>(null);

export const NonClinicalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [nonClinicalData, setNonClinicalData] = useState<NonClinicalData>({
    degreeOfHairGrowth: false,
    frequentlyRemovesHair: false,
    degreeOfHairLoss: 0,
    persistingAcne: 0,
    skinType: false,
    numberOfTampons: 0,
    numberOfPadsPerCycle: 0,
    menstrualCup: 0,
    weightGain: false,
    skinDarkening: false,
    BMI: 0,
    exerciseRegularly: false,
    // Default values for new fields
    fastFood: false,
    irregularPeriod: false,
    waistHipRatio: {
      left: 0,
      right: 0,
      ratio: 0
    }
  });

  useEffect(() => {
    const fetchStoredData = async () => {
      try {
        if (!user?.email) return;

        const storedData = await AsyncStorage.getItem(`nonClinicalData_${user.email}`);
        if (storedData) {
          setNonClinicalData(JSON.parse(storedData));
        }
      } catch (error) {
        console.error("Failed to fetch non-clinical data from storage:", error);
      }
    };

    fetchStoredData();
  }, [user]);

  const fetchNonClinicalData = async () => {
    if (!user) {
      console.error("❌ Cannot fetch data: user is not authenticated yet.");
      return;
    }

    if (!user._id) {
      console.error("❌ Cannot fetch data: user._id is undefined. User object:", JSON.stringify(user));
      return;
    }

    setIsLoading(true);

    try {
      // Updated: Checking the actual endpoint being called
      const endpoint = `${BASE_URL}/api/v1/non-clinical-data/${user._id}`;
      console.log("Fetching non-clinical data from:", endpoint);
      
      const res = await fetch(endpoint);
      const contentType = res.headers.get("Content-Type");
      const rawBody = await res.text();

      if (res.status === 404) {
        try {
          const errorData = JSON.parse(rawBody);
          if (errorData.message === "No non-clinical data found for this user") {
            console.log("🔄 No existing data found. Creating new non-clinical data record...");
            await createInitialNonClinicalData();
            return;
          }
        } catch (parseError) {
          console.error("❌ Error parsing error response:", parseError);
          console.error("Raw response:", rawBody);
          return;
        }
        
        console.error(`❌ Server error ${res.status}:`, rawBody);
        return;
      }

      if (!res.ok) {
        console.error(`❌ Server error ${res.status}:`, rawBody);
        return;
      }

      if (contentType && contentType.includes("application/json")) {
        const data = JSON.parse(rawBody);

        if (data.success) {
          setNonClinicalData(data.data);
          await AsyncStorage.setItem(`nonClinicalData_${user.email}`, JSON.stringify(data.data));
        } else {
          console.error("❌ API returned unsuccessful:", data.message);
        }
      } else {
        console.error("❌ Unexpected response type:", contentType, "\nRaw response:", rawBody);
      }
    } catch (error) {
      console.error("❌ Network or parsing error while fetching non-clinical data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const createInitialNonClinicalData = async (): Promise<void> => {
    if (!user || !user._id) return;

    try {
      // Create a new record with default values matching the backend model
      const initialData = {
        degreeOfHairGrowth: false,
        frequentlyRemovesHair: false,
        degreeOfHairLoss: 0,
        persistingAcne: 0,
        skinType: false,
        numberOfTampons: 0,
        numberOfPadsPerCycle: 0,
        menstrualCup: 0,
        weightGain: false,
        skinDarkening: false,
        BMI: 0,
        exerciseRegularly: false,
        // Default values for new fields
        fastFood: false,
        irregularPeriod: false,
        waistHipRatio: {
          left: 0,
          right: 0,
          ratio: 0
        }
      };
      
      // Updated: Use the specific endpoint that matches your backend controller
      const endpoint = `${BASE_URL}/api/v1/non-clinical-data/${user._id}`;
      console.log("Creating initial data with POST to:", endpoint);
      
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(initialData) // Don't include userId in body since it's in the URL
      });

      const responseText = await res.text();
      console.log("Response status:", res.status);
      console.log("Response text preview:", responseText.substring(0, 100)); // Show first 100 chars
      
      try {
        const data = JSON.parse(responseText);
        
        if (data.success) {
          setNonClinicalData(initialData);
          await AsyncStorage.setItem(`nonClinicalData_${user.email}`, JSON.stringify(initialData));
          console.log("✅ Successfully created new non-clinical data record");
        } else {
          console.error("❌ Failed to create initial non-clinical data:", data.message);
        }
      } catch (parseError) {
        console.error("❌ Error parsing response:", parseError);
        console.error("Raw response:", responseText);
      }
    } catch (error) {
      console.error("❌ Error creating initial non-clinical data:", error);
    }
  };

  const updateNonClinicalData = async (updates: Partial<NonClinicalData>) => {
    if (!user) {
      console.error("❌ Cannot update data: user is not authenticated yet.");
      return;
    }

    if (!user._id) {
      console.error("❌ Cannot update data: user._id is undefined. User object:", JSON.stringify(user));
      return;
    }

    setIsLoading(true);

    try {
      // Updated: Use userId in the URL path according to your backend controller
      const endpoint = `${BASE_URL}/api/v1/non-clinical-data/${user._id}`;
      console.log("Updating data with PATCH to:", endpoint);
      
      const res = await fetch(endpoint, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updates),
      });

      const contentType = res.headers.get("Content-Type");
      const rawBody = await res.text();

      if (!res.ok) {
        console.error(`❌ Server error ${res.status}:`, rawBody);
        return;
      }

      try {
        if (contentType && contentType.includes("application/json")) {
          const data = JSON.parse(rawBody);

          if (data.success) {
            setNonClinicalData((prev) => ({ ...prev, ...updates }));
            await AsyncStorage.setItem(`nonClinicalData_${user.email}`, JSON.stringify({ ...nonClinicalData, ...updates }));
          } else {
            console.error("❌ API update unsuccessful:", data.message);
          }
        } else {
          console.error("❌ Unexpected response type:", contentType, "\nRaw response:", rawBody);
        }
      } catch (parseError) {
        console.error("❌ Error parsing response:", parseError);
        console.error("Raw response:", rawBody);
      }
    } catch (error) {
      console.error("❌ Error updating non-clinical data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <NonClinicalContext.Provider value={{ nonClinicalData, updateNonClinicalData, fetchNonClinicalData, isLoading }}>
      {children}
    </NonClinicalContext.Provider>
  );
};

export const useNonClinicalData = () => {
  const context = useContext(NonClinicalContext);
  if (!context) {
    throw new Error("useNonClinicalData must be used within a NonClinicalProvider");
  }
  return context;
};