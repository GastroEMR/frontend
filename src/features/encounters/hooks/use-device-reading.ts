import type { AgentMode } from '../../settings/data/ai-agents';
import { modeOf } from '../../settings/hooks/use-ai-agents';
import { sampleDeviceReadings, type DeviceReading, type DeviceSource } from '../data/device-readings-data';

/** Compared inline so a build on the real API drops the sample: no device is connected there. */
export const HAS_DEVICE_READINGS = import.meta.env.VITE_USE_DUMMY_DATA === 'true';

/** The reading that arrived from the device, or none: on the real API, and while the agent is off. */
export const deviceReadingFor = (source: DeviceSource, on = HAS_DEVICE_READINGS, mode: AgentMode = modeOf('vitals')): DeviceReading | undefined =>
  (on && mode !== 'off' ? sampleDeviceReadings()[source] : undefined);

/** Fully autonomous saves alone only when the agent is sure which patient the reading belongs to. Otherwise a nurse or MA confirm. */
export const savedAlone = (reading: Pick<DeviceReading, 'sure'>, mode: AgentMode = modeOf('vitals')) => mode === 'autonomous' && reading.sure;

/** The reading as the vitals form takes it: value by field key. */
export const readingValues = ({ values }: Pick<DeviceReading, 'values'>): Record<string, string> => Object.fromEntries(values.map(({ key, value }) => [key, value]));
