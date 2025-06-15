import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert
} from 'react-native';

interface PeriodConfirmationModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (occurred: boolean) => void;
  predictedDate: string;
}

const PeriodConfirmationModal: React.FC<PeriodConfirmationModalProps> = ({
  visible,
  onClose,
  onConfirm,
  predictedDate
}) => {
  const handleConfirm = (occurred: boolean) => {
    onConfirm(occurred);
    // Don't auto-close here - let parent handle modal state
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.title}>Period Confirmation</Text>
          <Text style={styles.message}>
            Did your period start on {new Date(predictedDate).toLocaleDateString()}?
          </Text>
          
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, styles.yesButton]}
              onPress={() => handleConfirm(true)}
            >
              <Text style={styles.buttonText}>Yes</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.button, styles.noButton]}
              onPress={() => handleConfirm(false)}
            >
              <Text style={styles.buttonText}>No</Text>
            </TouchableOpacity>
          </View>
          
          <TouchableOpacity
            style={styles.remindLaterButton}
            onPress={onClose}
          >
            <Text style={styles.remindLaterText}>Remind me later</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modal: {
    backgroundColor: 'white',
    padding: 24,
    margin: 20,
    borderRadius: 16,
    minWidth: 300,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
    color: '#E1699D',
  },
  message: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  button: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    marginHorizontal: 8,
  },
  yesButton: {
    backgroundColor: '#E1699D',
  },
  noButton: {
    backgroundColor: '#666',
  },
  buttonText: {
    color: 'white',
    textAlign: 'center',
    fontWeight: '600',
  },
  remindLaterButton: {
    padding: 8,
  },
  remindLaterText: {
    textAlign: 'center',
    color: '#666',
    textDecorationLine: 'underline',
  },
});

export default PeriodConfirmationModal;
