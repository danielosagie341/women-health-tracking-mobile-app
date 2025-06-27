import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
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
  // Format the date for display (e.g., "Jun 15, 2025")
  const formatDate = (dateString: string) => {
    if (!dateString) return "Unknown date";
    
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return "Invalid date";
      
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined 
      });
    } catch (error) {
      console.error("Error formatting date:", error);
      return "Invalid date";
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.title}>Period Confirmation</Text>
          
          <Text style={styles.message}>
            Did you have your period on {formatDate(predictedDate)}?
          </Text>
          
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, styles.yesButton]}
              onPress={() => onConfirm(true)}
            >
              <Text style={styles.buttonText}>Yes</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.button, styles.noButton]}
              onPress={() => onConfirm(false)}
            >
              <Text style={styles.buttonText}>No</Text>
            </TouchableOpacity>
          </View>
          
          <TouchableOpacity
            style={styles.remindLaterButton}
            onPress={onClose}
          >
            <Text style={styles.remindLaterText}>Ask Me Later</Text>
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