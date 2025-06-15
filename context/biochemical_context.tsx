import React, { createContext, useState, useContext, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/context/auth_context"; // ✅ Get current user info

interface BiochemicalData {
  testosterone: number;
  fai: { left: number; right: number, ratio: number; };
  hormoneBind: number;
  androstendion: number;
  hydroxyprogesterone: number;
  osterdiol: number;
  dehydroepiandrosterone: number;
}

interface BiochemicalContextProps {
  biochemicalData: BiochemicalData;
  updateBiochemicalData: (updates: Partial<BiochemicalData>) => void;
}

const BiochemicalContext = createContext<BiochemicalContextProps | null>(null);

export const BiochemicalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth(); // ✅ Get logged-in user
  const [biochemicalData, setBiochemicalData] = useState<BiochemicalData>({
    testosterone: 0,
    fai: { left: 0, right: 0, ratio: 0 },
    hormoneBind: 0,
    androstendion: 0,
    hydroxyprogesterone: 0,
    osterdiol: 0,
    dehydroepiandrosterone: 0,
  });

  useEffect(() => {
    const fetchBiochemicalData = async () => {
      try {
        if (!user) return; // No user logged in

        const storedData = await AsyncStorage.getItem(`biochemicalData_${user.email}`);
        if (storedData) {
          setBiochemicalData(JSON.parse(storedData));
          return;
        }
      } catch (error) {
        console.error("Failed to fetch biochemical data:", error);
      }
    };

    fetchBiochemicalData();
  }, [user]); // ✅ Refetch when user changes

  const updateBiochemicalData = async (updates: Partial<BiochemicalData>) => {
    try {
      if (!user) return; // No user logged in

      const updatedData = { ...biochemicalData, ...updates };
      await AsyncStorage.setItem(`biochemicalData_${user.email}`, JSON.stringify(updatedData));
      setBiochemicalData(updatedData);
    } catch (error) {
      console.error("Error saving biochemical data:", error);
    }
  };

  return (
    <BiochemicalContext.Provider value={{ biochemicalData, updateBiochemicalData }}>
      {children}
    </BiochemicalContext.Provider>
  );
};

export const useBiochemicalData = () => {
  const context = useContext(BiochemicalContext);
  if (!context) {
    throw new Error("useBiochemicalData must be used within a BiochemicalProvider");
  }
  return context;
};
