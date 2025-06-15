export interface CalendarDates {
  allPeriodDates: string[];
  historicalDates: string[];
  predictiveDates: string[];
  hybridDates: string[];
  fertileDates: string[];
  ovulationDates: string[];
}

export const getDefaultDates = (): CalendarDates => ({
  allPeriodDates: [],
  historicalDates: [],
  predictiveDates: [],
  hybridDates: [],
  fertileDates: [],
  ovulationDates: []
});

export const formatDateToLocalYMD = (date: Date): string => {
  // Create date in local timezone, removing time component
  const localDate = new Date(date);
  localDate.setHours(0, 0, 0, 0);
  
  // Extract components in local timezone
  const year = localDate.getFullYear();
  const month = (localDate.getMonth() + 1).toString().padStart(2, '0');
  const day = localDate.getDate().toString().padStart(2, '0');
  
  return `${year}-${month}-${day}`;
};

// Utility function to get all dates between two dates (inclusive)
export const getDatesBetween = (startDate: string, endDate: string): string[] => {
  const dates: string[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  // Reset time to avoid timezone issues
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  
  const current = new Date(start);
  while (current <= end) {
    dates.push(formatDateToLocalYMD(current));
    current.setDate(current.getDate() + 1);
  }
  
  return dates;
};

// Utility function to add days to a date
export const addDays = (date: Date, days: number): Date => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

// Utility function to parse a YYYY-MM-DD string into a Date object (local timezone)
// or an ISO string into a Date object (local timezone)
export const parseDateString = (dateString: string | undefined | null): Date => {
  if (!dateString) return new Date(NaN); // Return an invalid date if input is null or undefined

  // Attempt to parse as YYYY-MM-DD first
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    const parts = dateString.split('-').map(Number);
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      // Month is 0-indexed for Date constructor
      // Creates a local date at midnight
      return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
    }
  }

  // Fallback to parsing as a full ISO string (or other formats Date constructor handles)
  const d = new Date(dateString);
  if (isNaN(d.getTime())) {
    // If parsing fails, return an invalid date
    return new Date(NaN);
  }
  // If it's a valid date (e.g., ISO string), normalize to local midnight
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
};

// Utility function to parse a YYYY-MM-DD string into a UTC Date object at midnight
export const parseDateStringToUTCDate = (dateString: string): Date => {
  if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    console.error('Invalid dateString for parseDateStringToUTCDate:', dateString);
    // Consider throwing an error or returning a specific marker for invalid input
    // For now, returning an invalid Date object, which can be checked with isNaN(date.getTime())
    return new Date(NaN); 
  }
  const [year, month, day] = dateString.split('-').map(Number);
  // Create date as UTC midnight
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
};
