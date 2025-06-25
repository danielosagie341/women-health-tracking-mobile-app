import React, { createContext, useContext, useState, ReactNode } from 'react';

export interface BiochemicalData {
  luteinizing_hormone: number | null;
  follicle_stimulating_hormone: number | null;
  prolactin: number | null;
  total_testosterone: number | null;
  free_testosterone: number | null;
  shbg: number | null;
  dheas: number | null;
  androstenedione: number | null;
  fasting_glucose: number | null;
  fasting_insulin: number | null;
  hba1c: number | null;
  triglycerides: number | null;
  hdl_cholesterol: number | null;
  total_cholesterol: number | null;
}

export const initialBiochemicalData: BiochemicalData = {
  luteinizing_hormone: null,
  follicle_stimulating_hormone: null,
  prolactin: null,
  total_testosterone: null,
  free_testosterone: null,
  shbg: null,
  dheas: null,
  androstenedione: null,
  fasting_glucose: null,
  fasting_insulin: null,
  hba1c: null,
  triglycerides: null,
  hdl_cholesterol: null,
  total_cholesterol: null,
};

interface BiochemicalDataContextType {
  biochemicalData: BiochemicalData;
  setBiochemicalData: React.Dispatch<React.SetStateAction<BiochemicalData>>;
}

const BiochemicalDataContext = createContext<BiochemicalDataContextType | undefined>(undefined);

export const BiochemicalDataProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [biochemicalData, setBiochemicalData] = useState<BiochemicalData>(initialBiochemicalData);

  return (
    <BiochemicalDataContext.Provider value={{ biochemicalData, setBiochemicalData }}>
      {children}
    </BiochemicalDataContext.Provider>
  );
};

export const useBiochemicalData = () => {
  const context = useContext(BiochemicalDataContext);
  if (context === undefined) {
    throw new Error('useBiochemicalData must be used within a BiochemicalDataProvider');
  }
  return context;
};
