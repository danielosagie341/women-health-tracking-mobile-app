import React, { useRef, useState } from 'react';
import { 
  View, 
  Text, 
  FlatList, 
  Dimensions, 
  Animated, 
  TouchableOpacity, 
  ScrollView,
  TouchableWithoutFeedback,
  StyleSheet
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { FontAwesome5 } from '@expo/vector-icons';

const { width, height } = Dimensions.get('window');

const pcosData = [
  {
    id: '1',
    title: 'PCOS',
    content: `If you experience symptoms of Polycystic Ovary Syndrome (PCOS), they will usually become apparent in your late teens or early 20s`,
    isFirst: true,
    isLast: false
  },
  {
    id: '2',
    title: 'PCOS',
    content: `Not all women with PCOS will have all of the symptoms, and each can vary from mild to severe. Some women only experience mental problems or are unable to conceive, or both`,
    isFirst: false,
    isLast: false
  },
  {
    id: '3',
    title: 'Symptoms',
    content: `Common symptoms are

Irregular or no period
Difficulty getting pregnant. This may be due to irregular or no ovulation
Excessive hair growth
Weight gain
Thinning hair or hair loss
Oily skin or acne`,
    isFirst: false,
    isLast: false
  },
  {
    id: '4',
    title: 'Fertility Problem',
    content: `PCOS is one of the most common causes of female infertility. Many women discover they have PCOS when they're having difficulty getting pregnant.`,
    isFirst: false,
    isLast: false
  },
  {
    id: '5',
    title: 'Fertility Problem',
    content: `During each menstrual cycle, the ovaries release an egg (ovum) into the uterus (womb). This process is called ovulation and usually occurs once a month.`,
    isFirst: false,
    isLast: false
  },
  {
    id: '6',
    title: 'Fertility Problem',
    content: `But women with PCOS do not ovulate or ovulate infrequently, which means they have irregular or absent periods and find it difficult to get pregnant.`,
    isFirst: false,
    isLast: false
  },
  {
    id: '7',
    title: 'Risks Later in life',
    content: `Having PCOS can increase your chances of developing other health problems in later life. Women with PCOS are at increased risk of developing the following`,
    isFirst: false,
    isLast: false
  },
  {
    id: '8',
    title: 'Risks Later in life',
    content: `• Type 2 diabetics- A lifelong condition that causes a person's blood sugar level to become too high

• Depression and Mood swings - Because the symptoms of PCOS can affect your confidence and self-esteem`,
    isFirst: false,
    isLast: false
  },
  {
    id: '9',
    title: 'Risks Later in life',
    content: `• High blood pressure and High cholesterol - Which can lead to heart disease and stroke
• Sleep apnoea - Overweight women may also develop sleep apnoea, a condition that causes interrupted breathing during sleep`,
    isFirst: false,
    isLast: false
  },
  {
    id: '10',
    title: 'Risks Later in life',
    content: `Women who have had absent or very irregular periods (fewer than 3 or 4 periods a year) for many years have a higher than average risk of developing cancer of womb lining (endometrial cancer)`,
    isFirst: false,
    isLast: false
  },
  {
    id: '11',
    title: 'Risks Later in life',
    content: `But the chance of getting endometrial cancer is still small and can be minimised using treatments to regulate periods, such as the contraceptive pill or an intrauterine system`,
    isFirst: false,
    isLast: true
  }
];

export default function PCOSInfoCarousel() {
  const scrollX = useRef(new Animated.Value(0)).current;
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);

  const handleScreenTap = (event: any) => {
    const { locationX } = event.nativeEvent;
    const screenWidth = width;
    const tapThreshold = screenWidth * 0.3; // 30% of screen width for tap zones

    if (locationX < tapThreshold && activeIndex > 0) {
      // Tap on left side - go to previous
      const newIndex = activeIndex - 1;
      flatListRef.current?.scrollToIndex({ index: newIndex, animated: true });
      setActiveIndex(newIndex);
    } else if (locationX > screenWidth - tapThreshold && activeIndex < pcosData.length - 1) {
      // Tap on right side - go to next
      const newIndex = activeIndex + 1;
      flatListRef.current?.scrollToIndex({ index: newIndex, animated: true });
      setActiveIndex(newIndex);
    }
  };

  const renderProgressBar = () => {
    const segmentWidth = (width - 40) / pcosData.length; // 40 for padding
    return (
      <View style={styles.progressContainer}>
        {pcosData.map((_, index) => (
          <View
            key={index}
            style={[
              styles.progressSegment,
              {
                width: segmentWidth,
                backgroundColor: activeIndex >= index ? '#fff' : '#ffffff40',
              }
            ]}
          />
        ))}
      </View>
    );
  };

  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.slideContainer}>
      {/* Progress Bar - moved to top */}
      {renderProgressBar()}

      {/* Close button - only show on first slide */}
      {item.isFirst && (
        <TouchableOpacity 
          style={styles.closeButton}
          onPress={() => router.back()}
        >
          <FontAwesome5 name="times" size={20} color="#fff" />
        </TouchableOpacity>
      )}

      {/* Invisible tap zones for navigation */}
      {activeIndex > 0 && (
        <TouchableWithoutFeedback onPress={() => {
          const newIndex = activeIndex - 1;
          flatListRef.current?.scrollToIndex({ index: newIndex, animated: true });
          setActiveIndex(newIndex);
        }}>
          <View style={styles.leftTapZone} />
        </TouchableWithoutFeedback>
      )}

      {activeIndex < pcosData.length - 1 && (
        <TouchableWithoutFeedback onPress={() => {
          const newIndex = activeIndex + 1;
          flatListRef.current?.scrollToIndex({ index: newIndex, animated: true });
          setActiveIndex(newIndex);
        }}>
          <View style={styles.rightTapZone} />
        </TouchableWithoutFeedback>
      )}

      {/* Content */}
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.contentContainer}>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.content}>{item.content}</Text>
        </View>

        {/* Navigation hint for last slide */}
        {item.isLast && (
          <TouchableOpacity 
            style={styles.doneButton}
            onPress={() => router.back()}
          >
            <Text style={styles.doneButtonText}>Done</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );

  return (
    <>
      <StatusBar translucent={true} backgroundColor='transparent' style='light' />
      <LinearGradient 
        start={{ x: 0.0, y: 0.3 }} 
        colors={["#6000A0", "#E1699D"]}
        style={styles.container}
      >
        <FlatList
          ref={flatListRef}
          data={pcosData}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { x: scrollX } } }],
            { useNativeDriver: false }
          )}
          onMomentumScrollEnd={(event) => {
            const index = Math.round(event.nativeEvent.contentOffset.x / width);
            setActiveIndex(index);
          }}
          scrollEventThrottle={16}
        />
      </LinearGradient>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  slideContainer: {
    width: width,
    flex: 1,
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  closeButton: {
    position: 'absolute',
    top: 70, // Moved down to be below progress bar
    left: 20,
    zIndex: 10,
    padding: 10,
    marginVertical: 15
  },
  progressContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 20, // Reduced margin since close button is now below
    paddingHorizontal: 0,
    gap: 2,
  },
  progressSegment: {
    height: 3,
    borderRadius: 1.5,
  },
  leftTapZone: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: width * 0.3,
    height: '100%',
    zIndex: 5,
  },
  rightTapZone: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: width * 0.3,
    height: '100%',
    zIndex: 5,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  contentContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 40,
  },
  content: {
    fontSize: 16,
    color: '#fff',
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: 10,
  },
  doneButton: {
    backgroundColor: '#fff',
    paddingVertical: 15,
    paddingHorizontal: 40,
    borderRadius: 25,
    alignSelf: 'center',
    marginTop: 40,
  },
  doneButtonText: {
    color: '#6000A0',
    fontSize: 16,
    fontWeight: 'bold',
  },
});