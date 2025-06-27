import { Dimensions, Platform, PixelRatio, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Get actual screen dimensions (not window dimensions)
const screenDimensions = Dimensions.get('screen');
export const SCREEN_WIDTH = screenDimensions.width;
export const SCREEN_HEIGHT = screenDimensions.height;

// Window dimensions (visible app area)
const windowDimensions = Dimensions.get('window');
export const WINDOW_WIDTH = windowDimensions.width;
export const WINDOW_HEIGHT = windowDimensions.height;

// Default scaling metrics based on standard design
const baseWidth = 375; // Standard iPhone width for design reference
const baseHeight = 812; // Standard iPhone height for design reference

// Scale factors
export const widthScale = WINDOW_WIDTH / baseWidth;
export const heightScale = WINDOW_HEIGHT / baseHeight;
export const moderateScale = (size: number, factor = 0.5) => 
  size + (widthScale - 1) * factor * size;

// Responsive dimension helpers
export const wp = (widthPercent: number): number => {
  return PixelRatio.roundToNearestPixel((WINDOW_WIDTH * widthPercent) / 100);
};

export const hp = (heightPercent: number): number => {
  return PixelRatio.roundToNearestPixel((WINDOW_HEIGHT * heightPercent) / 100);
};

// Responsive font scaling
export const fontSize = (size: number): number => {
  const newSize = size * widthScale;
  return Math.round(PixelRatio.roundToNearestPixel(newSize));
};

// Get device type
export const isTablet = () => {
  const { width, height } = Dimensions.get('screen');
  const aspectRatio = height / width;
  return (width >= 550 || height >= 850) && aspectRatio <= 1.6;
};

// Helper to get status bar height
export const getStatusBarHeight = () => {
  return Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0;
};

// Hook to get full screen dimensions accounting for safe area
export const useScreenDimensions = () => {
  const insets = useSafeAreaInsets();
  
  return {
    screenWidth: WINDOW_WIDTH,
    screenHeight: WINDOW_HEIGHT,
    safeAreaTop: insets.top,
    safeAreaBottom: insets.bottom,
    safeAreaLeft: insets.left,
    safeAreaRight: insets.right,
  };
};