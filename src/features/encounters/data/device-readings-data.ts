/**
 * Vitals and weight capture as a design (later phase): a reading that arrived from the ASC vitals machine or the clinic
 * scale, waiting for a nurse or MA. No device is connected, so it shows only on the dummy data. One sample reading each.
 */
import dayjs from '../../../lib/dayjs';
import { TIME_FORMAT } from '../../../lib/formatters';

/** `asc`: pre-op vital signs from the vitals machine in the ASC. `scale`: the weight from the clinic scale. */
export type DeviceSource = 'asc' | 'scale';

export interface DeviceReading {
  source: DeviceSource;
  device: string;
  /** When the device sent it, as shown. */
  at: string;
  /** Each value as it arrived. `key` is the vitals field it fills where there is one. */
  values: { key: string; label: string; value: string; unit: string }[];
  /** The agent is sure which patient the reading belongs to. Only then may it save alone. */
  sure: boolean;
}

const shown = (minutesAgo: number) => dayjs().subtract(minutesAgo, 'minute').format(TIME_FORMAT);

export const sampleDeviceReadings = (): Record<DeviceSource, DeviceReading> => ({
  asc: {
    source: 'asc', device: 'Vitals machine, ASC pre-op bay 2', at: shown(4), sure: true,
    values: [
      { key: 'bp', label: 'Blood Pressure', value: '128/78', unit: 'mmHg' },
      { key: 'heartRate', label: 'Heart Rate', value: '72', unit: 'bpm' },
      { key: 'spo2', label: 'SpO2', value: '98', unit: '%' },
      { key: 'temperature', label: 'Temperature', value: '98.4', unit: '°F' },
    ],
  },
  scale: {
    source: 'scale', device: 'Scale, clinic hallway', at: shown(2), sure: true,
    values: [{ key: 'weight', label: 'Weight', value: '182.4', unit: 'lb' }],
  },
});
