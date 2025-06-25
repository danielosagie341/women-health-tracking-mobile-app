import { router } from "expo-router";
import React from "react";

import BiochemicalEntryTemplate from "../../../components/BiochemicalEntryTemplate";
import { useBiochemicalData } from "../../../context/BiochemicalDataContext";

const FollicleStimulatingHormonePage = () => {
  const { biochemicalData, setBiochemicalData } = useBiochemicalData();

  const handleNext = (value: number | null) => {
    setBiochemicalData({ ...biochemicalData, follicle_stimulating_hormone: value });
    router.push("/(app)/(biochemical_data)/prolactin" as any);
  };

  const handleSkip = () => {
    setBiochemicalData({ ...biochemicalData, follicle_stimulating_hormone: null });
    router.push("/(app)/(biochemical_data)/prolactin" as any);
  };

  return (
    <BiochemicalEntryTemplate
      pageTitle="Follicle-Stimulating Hormone"
      shortName="FSH"
      onSave={handleNext}
      onSkip={handleSkip}
      units="mIU/mL"
      infoText="FSH helps stimulate the growth of eggs in the ovaries. The LH/FSH ratio is often used in PCOS diagnosis."
      imageSource={require("../../../assets/images/Camera")}
      value={biochemicalData.follicle_stimulating_hormone}
    />
  );
};

export default FollicleStimulatingHormonePage;
