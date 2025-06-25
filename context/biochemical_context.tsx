import React, { createContext, useState, useContext, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/context/auth_context";

interface BiochemicalData {
  totalTestosterone: number | null;
  shbg: number | null;
  fai: number | null;
  androstenedione: number | null;
  progesterone: number | null;
  dheas: number | null;
  estradiol: number | null;
  lh: number | null;
  fsh: number | null;
  prolactin: number | null;
  tsh: number | null;
  fastingInsulin: number | null;
  fastingGlucose: number | null;
  hba1c: number | null;
  triglycerides: number | null;
  hdlCholesterol: number | null;
  totalCholesterol: number | null;
  freeTestosterone: number | null;
  amh: number | null;
  lhFshRatio: number | null;
  ohp17: number | null;
}

interface BiochemicalContextProps {
  biochemicalData: BiochemicalData;
  updateBiochemicalData: (updates: Partial<BiochemicalData>) => void;
}

const BiochemicalContext = createContext<BiochemicalContextProps | null>(null);

export const BiochemicalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [biochemicalData, setBiochemicalData] = useState<BiochemicalData>({
    totalTestosterone: null,
    shbg: null,
    fai: null,
    androstenedione: null,
    progesterone: null,
    dheas: null,
    estradiol: null,
    lh: null,
    fsh: null,
    prolactin: null,
    tsh: null,
    fastingInsulin: null,
    fastingGlucose: null,
    hba1c: null,
    triglycerides: null,
    hdlCholesterol: null,
    totalCholesterol: null,
    freeTestosterone: null,
    amh: null,
    lhFshRatio: null,
    ohp17: null,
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
  }, [user]);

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