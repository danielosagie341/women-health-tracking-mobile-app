import { router } from "expo-router";
import React from "react";

import BiochemicalEntryTemplate from "../../../components/BiochemicalEntryTemplate";
import { useBiochemicalData } from "../../../context/BiochemicalDataContext";

const TotalTestosteronePage = () => {
  const { biochemicalData, setBiochemicalData } = useBiochemicalData();
  const [totalTestosterone, setTotalTestosterone] = React.useState<string>(
    biochemicalData.total_testosterone?.toString() || ""
  );

  const handleNext = () => {
    setBiochemicalData({
      ...biochemicalData,
      total_testosterone:
        totalTestosterone.trim() === "" ? null : parseFloat(totalTestosterone),
    });
    router.push("/(app)/(biochemical_data)/free_testosterone" as any);
  };

  const handleSkip = () => {
    setBiochemicalData({
      ...biochemicalData,
      total_testosterone: null,
    });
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
      value={totalTestosterone}
      setValue={setTotalTestosterone}
    />
  );
};

export default TotalTestosteronePage;
