import './setupMocks';
import {
  MOOD_ALERT_COOLDOWN_MS,
  evaluateDateAwareMoodAlert,
  MoodAlertHistory,
} from '../utils/moodAlerts';

const emptyHistory: MoodAlertHistory = {
  lastTriggeredAt: null,
  lastTriggerDayKey: null,
  triggerCount: 0,
};

describe('evaluateDateAwareMoodAlert', () => {
  const now = new Date('2026-12-13T18:00:00');

  test('does not trigger for 3 low entries all on the same calendar day', () => {
    const records = [
      { id: '1', type: 'mood', mood: 1, date: '2026-12-13T09:00:00' },
      { id: '2', type: 'mood', mood: 2, date: '2026-12-13T12:00:00' },
      { id: '3', type: 'mood', mood: 1, date: '2026-12-13T15:00:00' },
    ];
    const res = evaluateDateAwareMoodAlert(records, emptyHistory, now);
    expect(res.shouldAlert).toBe(false);
    expect(res.reason).toBe('insufficient_low_days');
    expect(res.lowDaysCount).toBe(1);
  });

  test('aggregates multiple entries on the same day by mean', () => {
    // Day 13 has 1 and 5 -> mean 3.0 (not low), plus days 11 and 12 low -> only 2 low days
    const records = [
      { id: '1', type: 'mood', mood: 1, date: '2026-12-11T10:00:00' },
      { id: '2', type: 'mood', mood: 2, date: '2026-12-12T10:00:00' },
      { id: '3', type: 'mood', mood: 1, date: '2026-12-13T09:00:00' },
      { id: '4', type: 'mood', mood: 5, date: '2026-12-13T17:00:00' },
    ];
    const res = evaluateDateAwareMoodAlert(records, emptyHistory, now);
    expect(res.shouldAlert).toBe(false);
    expect(res.lowDaysCount).toBe(2);
  });

  test('ignores photo-only records and missing/invalid moods', () => {
    const records = [
      { id: 'p1', type: 'photo', imageUri: 'file:///x.jpg', date: '2026-12-10T10:00:00' },
      { id: 'm_bad', type: 'mood', date: '2026-12-11T10:00:00' },
      { id: 'm1', type: 'mood', mood: 2, date: '2026-12-12T10:00:00' },
      { id: 'm2', type: 'mood', mood: 1, date: '2026-12-13T10:00:00' },
    ];
    const res = evaluateDateAwareMoodAlert(records, emptyHistory, now);
    expect(res.shouldAlert).toBe(false);
    expect(res.lowDaysCount).toBe(2);
  });

  test('triggers when >= 3 distinct days in 7-day window have low daily mean and latest day is low', () => {
    const records = [
      { id: '1', type: 'mood', mood: 2, date: '2026-12-09T10:00:00' },
      { id: '2', type: 'mood', mood: 1, date: '2026-12-11T10:00:00' },
      { id: '3', type: 'mood', mood: 2, date: '2026-12-13T10:00:00' },
    ];
    const res = evaluateDateAwareMoodAlert(records, emptyHistory, now);
    expect(res.shouldAlert).toBe(true);
    expect(res.reason).toBe('triggered');
    expect(res.lowDaysCount).toBe(3);
  });

  test('respects 72-hour cooldown and same-day duplicate prevention', () => {
    const records = [
      { id: '1', type: 'mood', mood: 2, date: '2026-12-09T10:00:00' },
      { id: '2', type: 'mood', mood: 1, date: '2026-12-11T10:00:00' },
      { id: '3', type: 'mood', mood: 2, date: '2026-12-13T10:00:00' },
    ];

    const sameDay = evaluateDateAwareMoodAlert(
      records,
      { lastTriggeredAt: now.getTime() - 1000, lastTriggerDayKey: '2026-12-13', triggerCount: 1 },
      now
    );
    expect(sameDay.shouldAlert).toBe(false);
    expect(sameDay.reason).toBe('already_triggered_today');

    const withinCooldown = evaluateDateAwareMoodAlert(
      records,
      {
        lastTriggeredAt: now.getTime() - (MOOD_ALERT_COOLDOWN_MS - 60000),
        lastTriggerDayKey: '2026-12-11',
        triggerCount: 1,
      },
      now
    );
    expect(withinCooldown.shouldAlert).toBe(false);
    expect(withinCooldown.reason).toBe('cooldown_active');
  });
});
