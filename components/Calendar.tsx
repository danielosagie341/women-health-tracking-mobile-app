import React, { useState } from "react";
import { Calendar } from "react-native-calendars";

interface CalendarPickerProps {
  selectedDates?: string[]; // Array of selected dates
  startDate?: string; // Start date (border-only)
  endDate?: string; // End date (fully colored)
  highlightDate?: string; // Date with red dot (for preview mode)
  themeColors?: {
    primary?: string;
    secondary?: string;
    highlight?: string;
  };
  onSelectDate?: (startDate: string, endDate?: string) => void; // Now passes both start and end date
}

const CalendarPicker: React.FC<CalendarPickerProps> = ({
  selectedDates = [],
  startDate: propStartDate,
  endDate: propEndDate,
  highlightDate,
  themeColors = {
    primary: "#9976A7",
    secondary: "#9976A7",
    highlight: "#E37DB4",
  },
  onSelectDate,
}) => {
  // Renamed state variables for clarity: they manage the current selection GESTURE
  const [gestureStartDate, setGestureStartDate] = useState<string | null>(propStartDate || null);
  const [gestureEndDate, setGestureEndDate] = useState<string | null>(propEndDate || null);

  const handleDateSelect = (date: string) => {
    let newStart = gestureStartDate;
    let newEnd = gestureEndDate;

    if (!gestureStartDate) { // No start date yet, this is the start
      newStart = date;
      newEnd = null;
    } else if (!gestureEndDate && date >= gestureStartDate) { // Start date exists, no end date, this is the end
      newEnd = date;
    } else { // Either end date exists, or selected date is before start date: reset selection to this date
      newStart = date;
      newEnd = null;
    }
    setGestureStartDate(newStart);
    setGestureEndDate(newEnd);
    // Notify parent about the *current gesture*. Parent decides how to update its master list of period days.
    // Ensure newEnd is passed as string | undefined
    onSelectDate?.(newStart!, newEnd === null ? undefined : newEnd);
  };

  const markedDates: any = {};

  // 1. Mark all confirmed period days from selectedDates prop with a primary fill
  selectedDates.forEach(dateString => {
    markedDates[dateString] = {
      customStyles: {
        container: {
          backgroundColor: themeColors.primary,
          borderRadius: '100%',
        },
        text: { color: "white", fontWeight: "bold" },
      },
    };
  });

  // 2. Apply/override styling for the current selection gesture (gestureStartDate, gestureEndDate)
  if (gestureStartDate) {
    const isGestureStartDateAlsoEndDate = gestureStartDate === gestureEndDate;
    const isGestureStartDateConfirmed = selectedDates.includes(gestureStartDate);

    markedDates[gestureStartDate] = {
      ...(markedDates[gestureStartDate] || {}), // Preserve base styling if already in selectedDates
      customStyles: {
        container: {
          ...(markedDates[gestureStartDate]?.customStyles?.container || { borderRadius: '100%' }),
          backgroundColor: (isGestureStartDateConfirmed || isGestureStartDateAlsoEndDate)
                            ? themeColors.primary // Filled if confirmed or single-day gesture
                            : "transparent",    // Transparent if start of new, unconfirmed range
          borderWidth: (isGestureStartDateConfirmed || isGestureStartDateAlsoEndDate) ? 0 : 2, // Border only if not filled
          borderColor: themeColors.primary,
        },
        text: {
          ...(markedDates[gestureStartDate]?.customStyles?.text || { fontWeight: "bold" }),
          color: (isGestureStartDateConfirmed || isGestureStartDateAlsoEndDate)
                  ? "white" // White text if filled
                  : "black",  // Black text if transparent background
        },
      },
    };
  }

  if (gestureEndDate && gestureEndDate !== gestureStartDate) {
    // End of a gesture range is always styled as filled
    markedDates[gestureEndDate] = {
      ...(markedDates[gestureEndDate] || {}), // Preserve base styling if already in selectedDates
      customStyles: {
        container: {
          ...(markedDates[gestureEndDate]?.customStyles?.container || { borderRadius: '100%' }),
          backgroundColor: themeColors.primary,
        },
        text: {
          ...(markedDates[gestureEndDate]?.customStyles?.text || { fontWeight: "bold" }),
          color: "white",
        },
      },
    };
  }

  // Mark dates in the range of the current gesture (if it's a multi-day gesture)
  if (gestureStartDate && gestureEndDate && gestureStartDate !== gestureEndDate) {
    const start = new Date(gestureStartDate);
    const end = new Date(gestureEndDate);
    const current = new Date(start);
    current.setDate(current.getDate() + 1); // Start from day AFTER gestureStartDate

    while (current < end) { // Iterate up to, but NOT including, gestureEndDate
      const dateString = current.toISOString().split('T')[0];
      markedDates[dateString] = {
        // ...(markedDates[dateString] || {}), // Preserve base if already in selectedDates (optional)
        customStyles: {
          container: {
            // ...(markedDates[dateString]?.customStyles?.container || {}),
            backgroundColor: themeColors.primary, // Range days are filled
            borderRadius: '100%',
          },
          text: {
            // ...(markedDates[dateString]?.customStyles?.text || {}),
            color: "white",
            fontWeight: "bold",
          },
        },
      };
      current.setDate(current.getDate() + 1);
    }
  }

  // Apply highlightDate styling (e.g., for preview mode)
  // This should primarily affect text color and take precedence for it.
  if (highlightDate) {
    if (!markedDates[highlightDate]) markedDates[highlightDate] = {};
    if (!markedDates[highlightDate].customStyles) markedDates[highlightDate].customStyles = {};
    if (!markedDates[highlightDate].customStyles.text) markedDates[highlightDate].customStyles.text = {};
    
    markedDates[highlightDate].customStyles.text.color = themeColors.highlight;
    markedDates[highlightDate].customStyles.text.fontWeight = "bold";

    // If the highlightDate is not otherwise styled (not in selectedDates, not part of current gesture),
    // ensure its container is transparent.
    const isHighlightedDateOtherwiseStyled = selectedDates.includes(highlightDate) ||
                                          highlightDate === gestureStartDate ||
                                          highlightDate === gestureEndDate ||
                                          (gestureStartDate && gestureEndDate && highlightDate > gestureStartDate && highlightDate < gestureEndDate);
    
    if (!isHighlightedDateOtherwiseStyled) {
        if (!markedDates[highlightDate].customStyles.container) markedDates[highlightDate].customStyles.container = {};
        markedDates[highlightDate].customStyles.container.backgroundColor = "transparent";
         // Ensure borderRadius if we are adding a container style
        if (markedDates[highlightDate].customStyles.container.borderRadius === undefined) {
            markedDates[highlightDate].customStyles.container.borderRadius = '100%';
        }
    }
  }

  return (
    <Calendar
      markingType="custom"
      markedDates={markedDates}
      onDayPress={(day: { dateString: string }) => handleDateSelect(day.dateString)}
      theme={{
        calendarBackground: "white",
        textSectionTitleColor: "black",
        todayTextColor: themeColors.highlight,
        dayTextColor: "black",
      }}
    />
  );
};

export default CalendarPicker;
