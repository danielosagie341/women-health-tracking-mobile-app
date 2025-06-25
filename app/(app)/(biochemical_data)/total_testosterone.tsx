import { router } from "expo-router";
import React from "react";

import BiochemicalEntryTemplate from "../../../components/BiochemicalEntryTemplate";
import { useBiochemicalData } from "../../../context/BiochemicalDataContext";

const TotalTestosteronePage = () => {
  const { biochemicalData, setBiochemicalData } = useBiochemicalData();

  const handleNext = (value: number | null) => {
    setBiochemicalData({ ...biochemicalData, total_testosterone: value });
    router.push("/(app)/(biochemical_data)/free_testosterone" as any);
  };

  const handleSkip = () => {
    setBiochemicalData({ ...biochemicalData, total_testosterone: null });
    router.push("/(app)/(biochemical_data)/free_testosterone" as any);
  };

  return (
    <BiochemicalEntryTemplate
      pageTitle="Total Testosterone"
      shortName="Total T"
      onSave={handleNext}
      onSkip={handleSkip}
      units="ng/dL"
      infoText="This measures all testosterone in the blood. High levels are a key sign of hyperandrogenism in PCOS."
      imageSource={require("../../../assets/images/Camera")}
      value={biochemicalData.total_testosterone}
    />
  );
};

export default TotalTestosteronePage;
