import React, { createContext, useState, useContext, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/context/auth_context";

interface ClinicalData {
  diabetes: string;
  hmb: string;
  folicleCount: {
    left: string;
    right: string;
  };
  miscarriage: string;
  pregnant: string;
  pcosDiagnosis: string;
}

interface ClinicalContextProps {
  clinicalData: ClinicalData;
  updateClinicalData: (updates: Partial<ClinicalData>) => void;
}

const ClinicalContext = createContext<ClinicalContextProps | null>(null);

export const ClinicalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [clinicalData, setClinicalData] = useState<ClinicalData>({
    diabetes: "",
    hmb: "",
    folicleCount: {
      left: "",
      right: ""
    },
    miscarriage: "",
    pregnant: "",
    pcosDiagnosis: "no"
  });

  useEffect(() => {
    const fetchClinicalData = async () => {
      try {
        if (!user) return;

        const storedData = await AsyncStorage.getItem(`clinicalData_${user.email}`);
        if (storedData) {
          const parsedData = JSON.parse(storedData);
          
          // Handle migration from old format to new format if needed
          if (typeof parsedData.folicleCount === 'string') {
            parsedData.folicleCount = {
              left: "",
              right: parsedData.folicleCount || ""
            };
          }
          
          setClinicalData(parsedData);
          return;
        }
      } catch (error) {
        console.error("Failed to fetch clinical data:", error);
      }
    };

    fetchClinicalData();
  }, [user]);

  console.log(clinicalData);

  const updateClinicalData = async (updates: Partial<ClinicalData>) => {
    try {
      if (!user) return;

      // Handle nested updates for follicle count
      let updatedData: ClinicalData;
      
      if (updates.folicleCount) {
        updatedData = {
          ...clinicalData,
          ...updates,
          folicleCount: {
            ...clinicalData.folicleCount,
            ...updates.folicleCount
          }
        };
      } else {
        updatedData = { ...clinicalData, ...updates };
      }

      await AsyncStorage.setItem(`clinicalData_${user.email}`, JSON.stringify(updatedData));
      setClinicalData(updatedData);
    } catch (error) {
      console.error("Error saving clinical data:", error);
    }
  };

  return (
    <ClinicalContext.Provider value={{ clinicalData, updateClinicalData }}>
      {children}
    </ClinicalContext.Provider>
  );
};

export const useClinicalData = () => {
  const context = useContext(ClinicalContext);
  if (!context) {
    throw new Error("useClinicalData must be used within a ClinicalProvider");
  }
  return context;
};