import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface InfoBubbleProps {
  infoText: string;
}

const InfoBubble: React.FC<InfoBubbleProps> = ({ infoText }) => {
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.wrapper}>
      <TouchableOpacity onPress={() => setVisible(!visible)}>
        <Ionicons name="information-circle-outline" size={24} color="black" />
      </TouchableOpacity>

      {visible && (
        <View style={styles.bubbleContainer}>
          <View style={styles.bubble}>
            <Text style={styles.bubbleText}>{infoText}</Text>
          </View>
          <View style={styles.triangle} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    alignItems: 'flex-start',
  },
  bubbleContainer: {
    position: 'absolute',
    top: 30,
    right: 0,
    zIndex: 10,
  },
  bubble: {
    backgroundColor: '#8000b3',
    borderRadius: 15,
    padding: 12,
    width: 250,
  },
  bubbleText: {
    color: '#ffffff',
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center"
  },
  triangle: {
    position: 'absolute',
    top: -7,
    right: 5,
    width: 10,
    height: 10,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#8000b3',
  },
});

export default InfoBubble;
