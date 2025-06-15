import Onboard from '@/assets/images/bind';
import Onboard2 from '@/assets/images/onboard-two';
import Onboard3 from '@/assets/images/onboard-three';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { View, Text, Image, FlatList, Dimensions, Animated, Button, TouchableOpacity, ScrollView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';

const { width, height } = Dimensions.get('window');

const data = [
  {
    id: '1',
    image: <Onboard />,
    text: 'Helps detect signs of PCOS',
    button: false
  },
  {
    id: '2',
    image: <Onboard2 />,
    text: 'Recommends Regulatory methods to control PCOS',
    button: false
  },
  {
    id: '3',
    image: <Onboard3 />,
    text: 'Improves lifestyle during menstural cycle',
    button: true
  },
];

export default function OnboardingCarousel() {
  const scrollX = useRef(new Animated.Value(0)).current;
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);

  const renderItem = ({ item }: { item: any }) => (
    <ScrollView contentContainerStyle={{ flexGrow: 1, backgroundColor: "transparent"}}>
      <View style={{ width, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', }}>
        <View style={{height: 350, display: 'flex',  alignItems: 'center', justifyContent: 'flex-end'}}>
          {item.image}
        </View>

        {/* Pagination */}
        <View style={{ flexDirection: 'row', paddingBottom: 50, paddingTop: 50 }}>
          {data.map((_, index) => (
            <View
              key={index}
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: activeIndex === index ? '#fff' : '#F5F5F563',
                marginHorizontal: 4,
              }}
            />
          ))}
        </View>
        <Text style={{ textAlign: 'center', marginTop: 16, fontSize: 18, color: '#fff', paddingHorizontal: 40 }}>
          {item.text}
        </Text>

        {
          item.button &&
          <TouchableOpacity onPress={() => router.push("/(auth)/sign_up")} className='bg-white py-6 px-12 rounded-[30px] mt-20 '>
          <Text className='text-pink-500'>Get Started</Text>
        </TouchableOpacity>
        }
      </View>
    </ScrollView>
  );

  return (
    <>
      <StatusBar translucent={true} backgroundColor='transparent' style='light' />
    <LinearGradient start={ {x: 0.0, y: 0.3} } colors={["#6000A0", "red"]}style={{ flex: 1, backgroundColor: 'transparent', alignItems: 'center', paddingTop: 100, paddingBottom: 10, position: 'relative' }}>
      
      <Text className='font-interRegular text-2xl text-white'>What we do</Text>
      <FlatList
        ref={flatListRef}
        data={data}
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
      />
      
    </LinearGradient>
    </>
  );
}
