import React, { ReactNode, useState } from 'react';
import { View, Text, StyleSheet, Image, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import Button from './Button';
import BackButton from './BackButton';
import { COLORS, SIZES } from '../constant/theme';
import InfoBubble from './InfoBubble';
import CustomNumberInput from './CustomNumberInput';

interface BiochemicalEntryTemplateProps {
  pageTitle: string;
  shortName: string;
  units: string;
  infoText: string;
  imageSource: any;
  onSave: (value: number | null) => void;
  onSkip?: () => void;
  children?: ReactNode;
  isLastPage?: boolean;
  isFirstPage?: boolean;
  value: number | null;
}

const BiochemicalEntryTemplate: React.FC<BiochemicalEntryTemplateProps> = ({
  pageTitle,
  shortName,
  units,
  infoText,
  imageSource,
  onSave,
  onSkip,
  children,
  isLastPage = false,
  isFirstPage = false,
  value: initialValue,
}) => {
  const router = useRouter();
  const [value, setValue] = useState<number | null>(initialValue);

  const handleValueChange = (newValue: string | { left: string; right: string }) => {
    if (typeof newValue === 'string') {
      if (newValue === '') {
        setValue(null);
      } else {
        const parsed = parseFloat(newValue);
        if (!isNaN(parsed)) {
          setValue(parsed);
        }
      }
    }
  };

  const handleNext = () => {
    onSave(value);
  };

  const handleSkip = () => {
    if (onSkip) {
      onSkip();
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.white }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
      >
        <View style={styles.header}>
          <BackButton />
          <Text style={styles.headerTitle}>PCOS Diagnosis</Text>
        </View>

        <View style={styles.content}>
          <Text style={styles.pageTitle}>{pageTitle}</Text>
          <Text style={styles.pageSubTitle}>
            {shortName} <Text style={styles.units}>({units})</Text>
          </Text>

          <InfoBubble infoText={infoText} />

          <Image source={imageSource} style={styles.image} resizeMode="contain" />

          {children ? (
            children
          ) : (
            <CustomNumberInput
              type="number"
              value={value ?? 0} // Pass 0 for null, component expects a number
              onValueChange={handleValueChange}
              placeholder={units}
            />
          )}
        </View>

        <View style={styles.footer}>
          <Button
            title={isLastPage ? 'Finish' : 'Next'}
            onPress={handleNext}
            style={{ button: 'w-full mb-4' }}
          />
          {onSkip && (
            <Button
              title="I don't have this result"
              onPress={handleSkip}
              type="secondary"
              style={{ button: 'w-full mb-4' }}
            />
          )}
          {isFirstPage && (
            <Button
              title="I don't have any of these results"
              onPress={() => router.push('/(app)/(pcos)/bodyAnalysis' as any)}
              type="secondary"
              style={{ button: 'w-full' }}
            />
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.white,
  },
  contentContainer: {
    flexGrow: 1,
    justifyContent: 'space-between',
    padding: SIZES.padding,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SIZES.padding,
  },
  headerTitle: {
    fontSize: SIZES.h3,
    fontWeight: 'bold',
    marginLeft: SIZES.padding,
  },
  content: {
    flex: 1,
  },
  pageTitle: {
    fontSize: SIZES.h2,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: SIZES.base,
  },
  pageSubTitle: {
    fontSize: SIZES.h4,
    textAlign: 'center',
    marginBottom: SIZES.padding,
    color: COLORS.gray,
  },
  units: {
    fontStyle: 'italic',
  },
  image: {
    width: '100%',
    height: 200,
    marginBottom: SIZES.padding,
  },
  footer: {
    paddingTop: SIZES.padding,
  },
});

export default BiochemicalEntryTemplate;
