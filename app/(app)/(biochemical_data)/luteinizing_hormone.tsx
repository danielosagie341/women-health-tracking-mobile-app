import { router } from "expo-router";
import React from "react";

import BiochemicalEntryTemplate from "../../../components/BiochemicalEntryTemplate";
import { useBiochemicalData } from "../../../context/BiochemicalDataContext";

const LuteinizingHormonePage = () => {
  const { biochemicalData, setBiochemicalData } = useBiochemicalData();

  const handleNext = (value: number | null) => {
    setBiochemicalData({ ...biochemicalData, luteinizing_hormone: value });
    router.push("/(app)/(biochemical_data)/follicle_stimulating_hormone" as any);
  };

  const handleSkip = () => {
    setBiochemicalData({ ...biochemicalData, luteinizing_hormone: null });
    router.push("/(app)/(biochemical_data)/follicle_stimulating_hormone" as any);
  };

  return (
    <BiochemicalEntryTemplate
      pageTitle="Luteinizing Hormone"
      shortName="LH"
      onSave={handleNext}
      onSkip={handleSkip}
      units="mIU/mL"
      infoText="LH is a hormone that triggers ovulation. In PCOS, LH levels can be elevated."
      imageSource={require("../../../assets/images/Camera")}
      isFirstPage={true}
      value={biochemicalData.luteinizing_hormone}
    />
  );
};

export default LuteinizingHormonePage;
