import { useUserProfile } from '@/context/profile_context';
import { useState, useEffect } from 'react';
import { getMonthlyPeriodRecord } from '@/sevices/monthly-period.service';

export function useCurrentCycleDetails() {
  const { userProfile } = useUserProfile();
  const [details, setDetails] = useState({
    cycleLength: null as number | null,
    periodLength: null as number | null,
    lastPeriodStart: null as string | null,
    nextPeriodDate: null as string | null,
    currentRecord: null as any,
  });

  useEffect(() => {
    const fetchDetails = async () => {
      const today = new Date();
      const year = today.getFullYear();
      const month = today.getMonth() + 1;
      const currentRecord = await getMonthlyPeriodRecord(userProfile._id, year, month);

      let prevMonth = month - 1;
      let prevYear = year;
      if (prevMonth === 0) {
        prevMonth = 12;
        prevYear = year - 1;
      }
      const prevRecord = await getMonthlyPeriodRecord(userProfile._id, prevYear, prevMonth);

      const lastPeriodStart = currentRecord?.periodStartDate || currentRecord?.actualPeriodStartDate || null;
      const prevPeriodStart = prevRecord?.periodStartDate || prevRecord?.actualPeriodStartDate || null;

      let cycleLength = null;
      if (lastPeriodStart && prevPeriodStart) {
        const lastDate = new Date(lastPeriodStart);
        const prevDate = new Date(prevPeriodStart);
        cycleLength = Math.abs(Math.round((lastDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24)));
      }

      let periodLength = null;
      if (currentRecord?.periodStartDate && currentRecord?.periodEndDate) {
        const start = new Date(currentRecord.periodStartDate);
        const end = new Date(currentRecord.periodEndDate);
        periodLength = Math.abs(Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))) + 1;
      } else if (currentRecord?.periodLength) {
        periodLength = currentRecord.periodLength;
      }

      let nextPeriodDate = null;
      if (lastPeriodStart && cycleLength) {
        const nextDate = new Date(lastPeriodStart);
        nextDate.setDate(nextDate.getDate() + cycleLength);
        nextPeriodDate = nextDate.toISOString().split('T')[0];
      }

      setDetails({
        cycleLength,
        periodLength,
        lastPeriodStart,
        nextPeriodDate,
        currentRecord,
      });
    };
    fetchDetails();
  }, [userProfile._id]);

  return details;
}