import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { FontAwesome5 } from "@expo/vector-icons";
import GradientBg from "@/assets/images/pattern-background-three";
import { useUserProfile } from "@/context/profile_context";
import BackButton from "@/components/WhiteBackButton";
import { SafeAreaView } from "react-native-safe-area-context";
import { PeriodCalculationService } from "@/sevices/period-calculation.service";

const { width } = Dimensions.get("window");

const FollicularLutealPage = () => {
  const { userProfile } = useUserProfile();
  
  // State for real cycle data from PeriodCalculationService
  const [currentCycleStatus, setCurrentCycleStatus] = useState({
    isOnPeriod: false,
    cycleDay: 1,
    phase: 'Unknown' as string,
    daysUntilNextPeriod: 0,
    fertilityStatus: 'Low' as 'Low' | 'High' | 'Peak',
    confidence: 'low' as 'low' | 'medium' | 'high'
  });
  
  const [isLoading, setIsLoading] = useState(true);

  // Load real cycle status from PeriodCalculationService
  const loadCycleStatus = useCallback(async () => {
    if (!userProfile._id) return;
    
    try {
      setIsLoading(true);
      console.log("🔄 FollicularLutealPage: Loading cycle status from PeriodCalculationService...");
      
      const cycleStatus = await PeriodCalculationService.getCurrentCycleStatus(userProfile._id);
      setCurrentCycleStatus(cycleStatus);
      
      console.log("✅ FollicularLutealPage: Cycle status loaded:", {
        phase: cycleStatus.phase,
        cycleDay: cycleStatus.cycleDay,
        isOnPeriod: cycleStatus.isOnPeriod,
        confidence: cycleStatus.confidence
      });
      
    } catch (error) {
      console.error("❌ FollicularLutealPage: Error loading cycle status:", error);
      // Keep default values on error
    } finally {
      setIsLoading(false);
    }
  }, [userProfile._id]);

  // Load cycle status when component mounts or user profile changes
  useEffect(() => {
    loadCycleStatus();
  }, [loadCycleStatus]);

  // Real cycle data for display
  const cycleDay = currentCycleStatus.cycleDay;
  const currentPhase = currentCycleStatus.phase;
  
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar translucent backgroundColor="transparent" style="light" />
      
      {/* Background Pattern */}
      <View style={styles.backgroundContainer}>
        <GradientBg />
      </View>
      
      <View className="z-10 flex flex-row">
        <BackButton />
        <Text style={[styles.headerTitle]}>Go Back</Text>
      </View>  

        <View className="flex flex-row px-28 w-full z-20 items-center justify-center h-60">
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Follicular/Luteal Phase</Text>
          <View style={{ width: 20 }} />
        </View>
        
        {/* Phase Circle Visualization */}
        <View style={[styles.circleContainer]}>
          <View style={styles.circle}>
            <View style={styles.leftHalf}>
              <Text style={styles.phaseLabel}>Luteal{'\n'}Phase</Text>
            </View>
            <View style={styles.rightHalf}>
              <Text style={styles.phaseLabel2}>Follicular{'\n'}Phase</Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView style={styles.contentScroll} showsVerticalScrollIndicator={false}>
        {/* Follicular Phase Info */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>What is the Follicular Phase?</Text>
          <View style={styles.infoList}>
            <Text style={styles.infoPoint}>• A normal menstrual cycle can be divided into follicular and luteal phases, which are separated by ovulation</Text>
            <Text style={styles.infoPoint}>• The follicular phase starts on the first day of menstruation and ends when you start to ovulate</Text>
          </View>
        </View>

        <View className="w-screen h-fit flex flex-row justify-center">
        <Text className="h-[0.5px] my-6 w-[85%] bg-gray-500"></Text>
        </View>
        
        {/* Luteal Phase Info */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>What is the Luteal Phase?</Text>
          <View style={styles.infoList}>
            <Text style={styles.infoPoint}>• The luteal phase happens after ovulation (when your ovaries release an egg) and before your period starts</Text>
          </View>
        </View>

        <View className="w-screen h-fit flex flex-row justify-center">
        <Text className="h-[0.5px] my-6 w-[85%] bg-gray-500"></Text>
        </View>

        {/* fertile Phase Info */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>What is most fertile Phase?</Text>
          <View style={styles.infoList}>
            <Text style={styles.infoPoint}>• Your most fertile days are typically the 5 days before ovulation plus the day of the ovulation itself</Text>
          </View>
        </View>

        
        {/* Current Phase Info - Now showing real data */}
        <View style={[styles.currentPhaseCard, 
          currentPhase === 'Luteal' ? styles.lutealCard : styles.follicularCard
        ]}>
          <Text style={styles.currentPhaseTitle}>Your Current Phase</Text>
          <Text style={styles.currentPhaseText}>
            {isLoading 
              ? 'Loading phase information...'
              : `${currentPhase} Phase - Day ${cycleDay} of your cycle`
            }
          </Text>
          
          <Text style={styles.phaseDescription}>
            {isLoading 
              ? 'Please wait while we calculate your current cycle phase...'
              : currentPhase === 'Follicular' 
                ? 'The follicular phase starts on the first day of menstruation and ends when you start to ovulate. This is when your body prepares for a potential pregnancy.'
                : currentPhase === 'Luteal'
                ? 'The luteal phase happens after ovulation and before your period starts. During this phase, the uterine lining thickens in preparation for a fertilized egg.'
                : currentPhase === 'Menstrual'
                ? 'You are currently in your menstrual phase. This is when the lining of the uterus is shed through the vagina.'
                : currentPhase === 'Ovulatory' || currentPhase === 'Most Fertile'
                ? 'You are in your most fertile phase. This is the optimal time for conception as ovulation is occurring or about to occur.'
                : 'Your cycle phase information is being calculated based on your period tracking data.'
            }
            {currentCycleStatus.confidence && !isLoading && (
              <Text style={{ fontSize: 12, color: '#666', fontStyle: 'italic' }}>
                {'\n\n'}Confidence level: {currentCycleStatus.confidence}
              </Text>
            )}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  backgroundContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    zIndex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 20,
    zIndex: 2,
  },
  headerTitle: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "bold",
    marginLeft: 10
  },
  contentScroll: {
    flex: 1,
    paddingTop: 20,
    zIndex: 1,
  },
  circleContainer: {
    alignItems: "center",
    marginTop: 20,
    marginBottom: 20,
    zIndex: 1,
  },
  circle: {
    width: width * 0.35,
    height: width * 0.35,
    borderRadius: (width * 0.35) / 2,
    overflow: "hidden",
    flexDirection: "row",
  },
  leftHalf: {
    width: "50%",
    height: "100%",
    backgroundColor: "#F7DB8A", // Light gold/yellow color with transparency for Luteal
    justifyContent: "center",
    alignItems: "center",
  },
  rightHalf: {
    width: "50%",
    height: "100%",
    backgroundColor: "#407BFF", // Light blue color with transparency for Follicular
    justifyContent: "center",
    alignItems: "center",
  },
  phaseLabel: {
    color: "#9D7B1A",
    fontWeight: "600",
    fontSize: 11,
    textAlign: "center",
  },
  phaseLabel2: {
    color: "#153784",
    fontWeight: "600",
    fontSize: 11,
    textAlign: "center",
  },
  infoCard: {
    borderRadius: 0,
    padding: 20,
    marginBottom: 15,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 12,
  },
  infoList: {
    gap: 8,
  },
  infoPoint: {
    fontSize: 15,
    lineHeight: 18,
  },
  currentPhaseCard: {
    borderRadius: 0,
    padding: 20,
    marginBottom: 30,
    display: "flex", // Show the current phase card now
  },
  follicularCard: {
    backgroundColor: "rgba(176, 128, 227, 0.1)",
  },
  lutealCard: {
    backgroundColor: "rgba(79, 138, 237, 0.1)",
  },
  currentPhaseTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 10,
  },
  currentPhaseText: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 10,
  },
  phaseDescription: {
    fontSize: 16,
    lineHeight: 22,
  },
});

export default FollicularLutealPage;