
interface CalendarData {
  periodDates?: string[];
}

interface GenerateCalendarDaysParams {
  calendarData: CalendarData | null;
  currentDate: Date;
  getDaysInMonth: (year: number, month: number) => number;
  getStartingDayOfWeek: (year: number, month: number) => number;
  getLastDayOfPrevMonth: (year: number, month: number) => number;
  formatDateToLocalYMD: (date: Date) => string;
  todayStr: string;
  isPredictionsEnabled: boolean;
  historicalPeriodDates: string[];
  predictivePeriodDates: string[];
  hybridPeriodDates: string[];
  fertileDates: string[];
  ovulationDates: string[];
}

export const generateCalendarDays = ({
  calendarData,
  currentDate,
  getDaysInMonth,
  getStartingDayOfWeek,
  getLastDayOfPrevMonth,
  formatDateToLocalYMD,
  todayStr,
  isPredictionsEnabled,
  historicalPeriodDates,
  predictivePeriodDates,
  hybridPeriodDates,
  fertileDates,
  ovulationDates
}: GenerateCalendarDaysParams) => {
  
  // 🚨 DEBUG: Log what we received
  console.log(`🔍 GENERATECALENDARDAYS DEBUG: Received parameters:`, {
    calendarData,
    currentDate,
    todayStr,
    isPredictionsEnabled,
    historicalPeriodDates,
    predictivePeriodDates,
    hybridPeriodDates,
    fertileDates,
    ovulationDates
  });
  
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = getDaysInMonth(year, month);
  const startingDayOfWeek = getStartingDayOfWeek(year, month);
  const prevMonthLastDay = getLastDayOfPrevMonth(year, month);
  
  const days = [];  // Fill in days from previous month
  for (let i = startingDayOfWeek - 1; i >= 0; i--) {
    const day = prevMonthLastDay - i;
    const date = new Date(year, month - 1, day);
    const dateStr = formatDateToLocalYMD(date);
    days.push({
      day,
      isCurrentMonth: false,
      date: dateStr,
      isPeriod: historicalPeriodDates.includes(dateStr) || 
                (isPredictionsEnabled && (predictivePeriodDates.includes(dateStr) || hybridPeriodDates.includes(dateStr))),
      isHistoricalPeriod: historicalPeriodDates.includes(dateStr),
      isPredictivePeriod: isPredictionsEnabled && 
        (predictivePeriodDates.includes(dateStr) || hybridPeriodDates.includes(dateStr)),
      isToday: dateStr === todayStr,
      isHighFertility: fertileDates.includes(dateStr),
      isOvulation: ovulationDates.includes(dateStr),
    });
  }
    // Current month days
  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month, day);
    const dateStr = formatDateToLocalYMD(date);
      const dayObj = {
      day,
      isCurrentMonth: true,
      date: dateStr,
      isPeriod: historicalPeriodDates.includes(dateStr) || 
                (isPredictionsEnabled && (predictivePeriodDates.includes(dateStr) || hybridPeriodDates.includes(dateStr))),
      isHistoricalPeriod: historicalPeriodDates.includes(dateStr),
      isPredictivePeriod: isPredictionsEnabled && 
        (predictivePeriodDates.includes(dateStr) || hybridPeriodDates.includes(dateStr)),
      isToday: dateStr === todayStr,
      isHighFertility: fertileDates.includes(dateStr),
      isOvulation: ovulationDates.includes(dateStr),
    };
    
    // 🚨 DEBUG: Log if this day has any special properties
    if (dayObj.isPeriod || dayObj.isHistoricalPeriod || dayObj.isPredictivePeriod || dayObj.isOvulation || dayObj.isHighFertility) {
      console.log(`🎯 DAY DEBUG: Day ${day} (${dateStr}) has properties:`, dayObj);
    }
    
    days.push(dayObj);
  }
  
    // Fill remaining slots with days from next month
  const totalSlots = days.length > 35 ? 42 : 35; // Use 5 or 6 rows
  const remainingSlots = totalSlots - days.length;
  for (let day = 1; day <= remainingSlots; day++) {
    const date = new Date(year, month + 1, day);
    const dateStr = formatDateToLocalYMD(date);
    days.push({
      day,
      isCurrentMonth: false,
      date: dateStr,
      isPeriod: historicalPeriodDates.includes(dateStr) || 
                (isPredictionsEnabled && (predictivePeriodDates.includes(dateStr) || hybridPeriodDates.includes(dateStr))),
      isHistoricalPeriod: historicalPeriodDates.includes(dateStr),
      isPredictivePeriod: isPredictionsEnabled && 
        (predictivePeriodDates.includes(dateStr) || hybridPeriodDates.includes(dateStr)),
      isToday: dateStr === todayStr,
      isHighFertility: fertileDates.includes(dateStr),
      isOvulation: ovulationDates.includes(dateStr),
    });  }

  // 🚨 DEBUG: Log final result summary
  const periodsFound = days.filter(d => d.isPeriod || d.isHistoricalPeriod || d.isPredictivePeriod);
  const fertilityFound = days.filter(d => d.isHighFertility);
  const ovulationFound = days.filter(d => d.isOvulation);
  
  console.log(`🔍 GENERATECALENDARDAYS RESULT: Generated ${days.length} days for ${year}-${month + 1}:`, {
    totalDays: days.length,
    periodsFound: periodsFound.map(d => ({ day: d.day, date: d.date, isPeriod: d.isPeriod, isHistoricalPeriod: d.isHistoricalPeriod, isPredictivePeriod: d.isPredictivePeriod })),
    fertilityFound: fertilityFound.map(d => ({ day: d.day, date: d.date })),
    ovulationFound: ovulationFound.map(d => ({ day: d.day, date: d.date }))
  });

  return days;
};
