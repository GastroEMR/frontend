import { describe, expect, it } from 'vitest';
import { sampleDeviceReadings } from '../data/device-readings-data';
import { deviceReadingFor, HAS_DEVICE_READINGS, readingValues, savedAlone } from './use-device-reading';

describe('vitals and weight capture design', () => {
  it('is not there without the dummy data, or while the agent is off', () => {
    expect(HAS_DEVICE_READINGS).toBe(false);
    expect(deviceReadingFor('scale')).toBeUndefined();
    expect(deviceReadingFor('scale', true, 'off')).toBeUndefined();
    expect(deviceReadingFor('scale', true, 'staff')).toBeDefined();
  });

  it('has one sample reading each: pre-op vital signs from the ASC, and the weight from the scale', () => {
    const { asc, scale } = sampleDeviceReadings();
    expect(asc.values.map(({ key }) => key)).toEqual(['bp', 'heartRate', 'spo2', 'temperature']);
    expect(readingValues(scale)).toEqual({ weight: '182.4' });
  });

  it('saves alone only when fully autonomous and sure which patient the reading belongs to', () => {
    expect(savedAlone({ sure: true }, 'staff')).toBe(false);
    expect(savedAlone({ sure: true }, 'autonomous')).toBe(true);
    expect(savedAlone({ sure: false }, 'autonomous')).toBe(false);
  });
});
