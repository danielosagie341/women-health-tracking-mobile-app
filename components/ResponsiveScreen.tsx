import React, { ReactNode } from 'react';
import { View, StyleSheet, ViewStyle, StatusBar, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { WINDOW_WIDTH, WINDOW_HEIGHT } from '@/utils/responsive';

type ResponsiveScreenProps = {
  children: ReactNode;
  style?: ViewStyle;
  safeArea?: boolean;
  backgroundColor?: string;
  statusBarColor?: string;
  statusBarStyle?: 'light' | 'dark';
};

export const ResponsiveScreen: React.FC<ResponsiveScreenProps> = ({
  children,
  style,
  safeArea = true,
  backgroundColor = '#fff',
  statusBarColor = 'transparent',
  statusBarStyle = 'dark',
}) => {
  const insets = useSafeAreaInsets();
  const Container = safeArea ? SafeAreaView : View;

  return (
    <View style={[styles.outerContainer, { backgroundColor }]}>
      <StatusBar 
        backgroundColor={statusBarColor} 
        barStyle={`${statusBarStyle}-content`}
        translucent={true}
      />
      <Container 
        style={[
          styles.container, 
          { 
            paddingTop: safeArea ? 0 : insets.top,
            backgroundColor 
          },
          style
        ]}
      >
        {children}
      </Container>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    margin: 0,
    padding: 0,
  },
  container: {
    flex: 1,
    width: '100%',
    margin: 0,
  },
});

export default ResponsiveScreen;