/**
 * The server-owned document spec (`backend/encounters/procedure/specs.py`) as the form renders it — the generated
 * SDK types, re-exported under the names the feature uses. A new spec key is typed in `procedure/schema.py`.
 */
export type {
  DocSpec, SpecField, SpecFieldTypeEnum as SpecFieldType, SpecOption, SpecSection, SpecShowWhen as ShowWhen,
} from '../../sdk/schemas';

export type DocValues = Record<string, unknown>;

export type StepStatus = 'todo' | 'in-progress' | 'complete';
