import './setupMocks';
import {
  buildAnalyticsCacheKey,
  computeMoodDistribution,
  computeMoodOverTime,
  computeMoodOverview,
  filterAndSearchRecords,
  filterByAnalyticsPeriod,
  generateWorkingAiSummary,
  normalizeRecords,
} from '../utils/insightsAnalytics';

describe('insightsAnalytics', () => {
  test('normalizeRecords preserves missing mood as undefined and distinguishes photo records', () => {
    const raw = [
      { id: 'm1', type: 'mood', mood: 4, date: '2026-12-10T10:00:00.000Z', note: 'Steady' },
      { id: 'm_missing', type: 'mood', date: '2026-12-10T11:00:00.000Z', note: 'No mood selected' },
      { id: 'p1', type: 'photo', imageUri: 'file:///photo.jpg', date: '2026-12-10T12:00:00.000Z' },
      { id: 'p_inferred', photoUri: 'file:///legacy.jpg', date: '2026-12-10T13:00:00.000Z' },
      { id: 'bad_date', type: 'mood', mood: 2, date: 'not-a-date' },
    ];

    const normalized = normalizeRecords(raw);
    expect(normalized).toHaveLength(5);
    expect(normalized[0].mood).toBe(4);
    expect(normalized[1].type).toBe('mood');
    expect(normalized[1].mood).toBeUndefined();
    expect(normalized[2].type).toBe('photo');
    expect(normalized[2].mood).toBeUndefined();
    expect(normalized[3].type).toBe('photo');
    expect(normalized[3].imageUri).toBe('file:///legacy.jpg');
    expect(normalized[4].isValidDate).toBe(false);
  });

  test('charts and distribution exclude photo-only and missing-mood records', () => {
    const records = normalizeRecords([
      { id: '1', type: 'mood', mood: 5, date: '2026-12-12T09:00:00.000Z' },
      { id: '2', type: 'mood', date: '2026-12-12T10:00:00.000Z' },
      { id: '3', type: 'photo', imageUri: 'file:///a.jpg', date: '2026-12-12T11:00:00.000Z' },
      { id: '4', type: 'mood', mood: 2, date: '2026-12-12T18:00:00.000Z' },
    ]);

    const overview = computeMoodOverview(records, new Date('2026-12-12T20:00:00.000Z'));
    expect(overview.totalMoodEntries).toBe(2);
    expect(overview.totalAllRecords).toBe(4);

    const dist = computeMoodDistribution(records);
    expect(dist.total).toBe(2);

    const series = computeMoodOverTime(records);
    expect(series).toHaveLength(2);
    expect(series[0].label).not.toBe('Dec 12');
  });

  test('filterByAnalyticsPeriod filters 7d, 30d, 90d, and all accurately', () => {
    const now = new Date('2026-12-13T12:00:00.000Z');
    const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();
    const records = normalizeRecords([
      { id: 'd1', type: 'mood', mood: 4, date: daysAgo(2) },
      { id: 'd2', type: 'mood', mood: 3, date: daysAgo(15) },
      { id: 'd3', type: 'mood', mood: 2, date: daysAgo(60) },
      { id: 'd4', type: 'mood', mood: 5, date: daysAgo(120) },
    ]);

    expect(filterByAnalyticsPeriod(records, '7d', now)).toHaveLength(1);
    expect(filterByAnalyticsPeriod(records, '30d', now)).toHaveLength(2);
    expect(filterByAnalyticsPeriod(records, '90d', now)).toHaveLength(3);
    expect(filterByAnalyticsPeriod(records, 'all', now)).toHaveLength(4);
  });

  test('filterAndSearchRecords supports dateFilter and searchQuery', () => {
    const now = new Date('2026-12-13T12:00:00.000Z');
    const records = normalizeRecords([
      { id: 't1', type: 'mood', mood: 4, title: 'Morning walk', date: '2026-12-13T08:00:00.000Z' },
      { id: 'o1', type: 'mood', mood: 2, title: 'Exam stress', date: '2026-11-01T08:00:00.000Z' },
    ]);

    const todayOnly = filterAndSearchRecords(
      records,
      { moodFilter: 'all', dateFilter: 'today', searchQuery: '' },
      now
    );
    expect(todayOnly.map((r) => r.id)).toEqual(['t1']);
  });

  test('buildAnalyticsCacheKey changes when record mood or content changes', () => {
    const r1 = normalizeRecords([{ id: '1', type: 'mood', mood: 3, date: '2026-12-12T10:00:00.000Z', note: 'ok' }]);
    const r2 = normalizeRecords([{ id: '1', type: 'mood', mood: 4, date: '2026-12-12T10:00:00.000Z', note: 'ok' }]);
    expect(buildAnalyticsCacheKey('30d', r1)).not.toEqual(buildAnalyticsCacheKey('30d', r2));
  });

  test('generateWorkingAiSummary defaults to local when AI consent is denied', async () => {
    const records = normalizeRecords([
      { id: '1', type: 'mood', mood: 4, date: '2026-12-11T10:00:00.000Z' },
      { id: '2', type: 'mood', mood: 4, date: '2026-12-12T10:00:00.000Z' },
      { id: '3', type: 'mood', mood: 5, date: '2026-12-13T10:00:00.000Z' },
    ]);
    const res = await generateWorkingAiSummary('30d', records, records, {
      aiConsentGranted: false,
    });
    expect(res.source).toBe('local');
    expect(res.bullets.length).toBeGreaterThan(0);
  });
});
