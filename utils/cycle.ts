export function getPeriodStartDateFromRecords(dailyRecords: { date: string, isPeriodDay: boolean }[]): string | null {
  const periodDay = dailyRecords.find(record => record.isPeriodDay);
  return periodDay ? periodDay.date : null;
}

export function calculatePhases(periodStartDate: string, cycleLength: number, periodLength: number) {
  const start = new Date(periodStartDate);
  const follicularEnd = new Date(start);
  follicularEnd.setDate(start.getDate() + periodLength - 1);

  const ovulationStart = new Date(start);
  ovulationStart.setDate(start.getDate() + cycleLength - 14);

  const ovulationEnd = new Date(ovulationStart);
  ovulationEnd.setDate(ovulationStart.getDate() + 2);

  const lutealStart = new Date(ovulationEnd);
  lutealStart.setDate(ovulationEnd.getDate() + 1);

  const cycleEnd = new Date(start);
  cycleEnd.setDate(start.getDate() + cycleLength - 1);

  return {
    follicularPhase: {
      startDate: start.toISOString(),
      endDate: follicularEnd.toISOString(),
    },
    ovulatoryPhase: {
      startDate: ovulationStart.toISOString(),
      endDate: ovulationEnd.toISOString(),
    },
    lutealPhase: {
      startDate: lutealStart.toISOString(),
      endDate: cycleEnd.toISOString(),
    },
  };
}