import React, { useState, useEffect } from "react";
import { View, Text, ScrollView, SafeAreaView, StyleSheet, Platform, KeyboardAvoidingView } from "react-native";
import BackButton from "@/components/BackButton";
import Button from "@/components/Button";
import UpdateInput from "@/components/UpdateInput";
import { router } from "expo-router";
import { useBiochemicalData } from "@/context/biochemical_context";

const BiochemicalData: React.FC = () => {
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();

  // State for all biochemical data fields
  const [totalTestosterone, setTotalTestosterone] = useState(biochemicalData.totalTestosterone?.toString() ?? "");
  const [shbg, setShbg] = useState(biochemicalData.shbg?.toString() ?? "");
  const [fai, setFai] = useState(biochemicalData.fai?.toString() ?? "");
  const [lh, setLh] = useState(biochemicalData.lh?.toString() ?? "");
  const [fsh, setFsh] = useState(biochemicalData.fsh?.toString() ?? "");
  const [lhFshRatio, setLhFshRatio] = useState(biochemicalData.lhFshRatio?.toString() ?? "");
  const [progesterone, setProgesterone] = useState(biochemicalData.progesterone?.toString() ?? "");
  const [estradiol, setEstradiol] = useState(biochemicalData.estradiol?.toString() ?? "");
  const [dheas, setDheas] = useState(biochemicalData.dheas?.toString() ?? "");
  const [androstenedione, setAndrostenedione] = useState(biochemicalData.androstenedione?.toString() ?? "");
  const [amh, setAmh] = useState(biochemicalData.amh?.toString() ?? "");
  const [ohp17, setOhp17] = useState(biochemicalData.ohp17?.toString() ?? "");
  const [prolactin, setProlactin] = useState(biochemicalData.prolactin?.toString() ?? "");
  const [tsh, setTsh] = useState(biochemicalData.tsh?.toString() ?? "");

  // Effect to sync state if context data changes from another source
  useEffect(() => {
    setTotalTestosterone(biochemicalData.totalTestosterone?.toString() ?? "");
    setShbg(biochemicalData.shbg?.toString() ?? "");
    setFai(biochemicalData.fai?.toString() ?? "");
    setLh(biochemicalData.lh?.toString() ?? "");
    setFsh(biochemicalData.fsh?.toString() ?? "");
    setLhFshRatio(biochemicalData.lhFshRatio?.toString() ?? "");
    setProgesterone(biochemicalData.progesterone?.toString() ?? "");
    setEstradiol(biochemicalData.estradiol?.toString() ?? "");
    setDheas(biochemicalData.dheas?.toString() ?? "");
    setAndrostenedione(biochemicalData.androstenedione?.toString() ?? "");
    setAmh(biochemicalData.amh?.toString() ?? "");
    setOhp17(biochemicalData.ohp17?.toString() ?? "");
    setProlactin(biochemicalData.prolactin?.toString() ?? "");
    setTsh(biochemicalData.tsh?.toString() ?? "");
  }, [biochemicalData]);

  const handleSave = () => {
    updateBiochemicalData({
      totalTestosterone: totalTestosterone ? parseFloat(totalTestosterone) : null,
      shbg: shbg ? parseFloat(shbg) : null,
      fai: fai ? parseFloat(fai) : null,
      lh: lh ? parseFloat(lh) : null,
      fsh: fsh ? parseFloat(fsh) : null,
      lhFshRatio: lhFshRatio ? parseFloat(lhFshRatio) : null,
      progesterone: progesterone ? parseFloat(progesterone) : null,
      estradiol: estradiol ? parseFloat(estradiol) : null,
      dheas: dheas ? parseFloat(dheas) : null,
      androstenedione: androstenedione ? parseFloat(androstenedione) : null,
      amh: amh ? parseFloat(amh) : null,
      ohp17: ohp17 ? parseFloat(ohp17) : null,
      prolactin: prolactin ? parseFloat(prolactin) : null,
      tsh: tsh ? parseFloat(tsh) : null,
    });
    router.back();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'white' }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <BackButton />
            <Text style={{ fontSize: 24, fontWeight: '600', color: '#E1699D' }}>Biochemical Data</Text>
            <View style={{ width: 24 }} />
          </View>

          <View style={{ marginTop: 20 }}>
            <UpdateInput type="number" label="Testosterone" placeholder="nmol/L" value={totalTestosterone} onChangeText={setTotalTestosterone} />
            <UpdateInput type="number" label="SHBG" placeholder="nmol/L" value={shbg} onChangeText={setShbg} />
            <UpdateInput type="number" label="FAI" placeholder="(Testosterone/Sex Hormone-Binding Globulin) * 100" value={fai} onChangeText={setFai} />
            <UpdateInput type="number" label="LH" placeholder="U/L" value={lh} onChangeText={setLh} />
            <UpdateInput type="number" label="FSH" placeholder="U/L" value={fsh} onChangeText={setFsh} />
            <UpdateInput type="number" label="LH:FSH Ratio" placeholder="Ratio" value={lhFshRatio} onChangeText={setLhFshRatio} />
            <UpdateInput type="number" label="Progesterone" placeholder="nmol/L" value={progesterone} onChangeText={setProgesterone} />
            <UpdateInput type="number" label="Oestradiol" placeholder="pmol/L" value={estradiol} onChangeText={setEstradiol} />
            <UpdateInput type="number" label="DHEAS" placeholder="umol/L" value={dheas} onChangeText={setDheas} />
            <UpdateInput type="number" label="Androstenedione" placeholder="nmol/L" value={androstenedione} onChangeText={setAndrostenedione} />
            <UpdateInput type="number" label="Anti-Mullerian Hormone" placeholder="pmol/L" value={amh} onChangeText={setAmh} />
            <UpdateInput type="number" label="17-Hydroxyprogesterone" placeholder="nmol/L" value={ohp17} onChangeText={setOhp17} />
            <UpdateInput type="number" label="Prolactin" placeholder="mU/L" value={prolactin} onChangeText={setProlactin} />
            <UpdateInput type="number" label="TSH" placeholder="mU/L" value={tsh} onChangeText={setTsh} />
          </View>

          <Button title="Save Changes" type="primary" onPress={handleSave} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: "white",
    flexGrow: 1,
  },
});

export default BiochemicalData;
