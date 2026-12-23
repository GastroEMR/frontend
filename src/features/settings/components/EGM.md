# components

## Overview

Shared presentational primitives for the Settings feature, covering only the seven direct `settings-*.tsx` files and the AI Agents drawer: the landing-page group card, the read-only detail drawer and its row/section helpers, collapsible form section, repeater card for small editable lists, stacked label/value field, US state select and the tone chip. They hold no network logic. Sub-areas live in child directories documented separately: [./appointment-components/EGM.md](./appointment-components/EGM.md), [./audit-components/EGM.md](./audit-components/EGM.md), [./documents-components/EGM.md](./documents-components/EGM.md), [./master-components/EGM.md](./master-components/EGM.md), [./practice-components/EGM.md](./practice-components/EGM.md), [./provider-components/EGM.md](./provider-components/EGM.md).

## Interface

- `SettingsCard({title, icon, data: SettingsCardItem[]})` default export; icon is a component, each row links via react-router `Link` to `item.to`. [settings-card.tsx:SettingsCardProps] [settings-card.tsx:SettingsCard]
- `MasterDetailDrawer({open,title,onClose,secondaryAction?,width?,children})` default export. [settings-detail-drawer.tsx:MasterDetailDrawerProps]
- Named exports `DetailRow({label,children})`, `DetailHeader({title,subtitle,status})`, `DetailSection({title,defaultExpanded,children})`, `DetailLines({lines})`. [settings-detail-drawer.tsx:DetailRow] [settings-detail-drawer.tsx:DetailHeader] [settings-detail-drawer.tsx:DetailSection] [settings-detail-drawer.tsx:DetailLines]
- `SettingsFormSection({title,defaultExpanded,action,children})` default export. [settings-form-section.tsx:SettingsFormSectionProps]
- `SettingsRepeaterCard({title,columns,requiredColumns,rows,onAdd,onRemove,emptyMessage,fieldsPerRow})` default export; rows are `{id, fields: ReactNode[]}`. [settings-repeater-card.tsx:SettingsRepeaterCardProps]
- `SettingsStackedField({label,children})` default export. [settings-stacked-field.tsx:SettingsStackedFieldProps]
- `SettingsStateSelect<T>({name,control,isDisabled,required})` default export, an RHF select over `US_STATE_OPTIONS`. [settings-state-select.tsx:SettingsStateSelect]
- `AiAgentDrawer({agent,onSave,onClose})` default export; a mode, who does each step in it, what staff stop approving, who gets unfinished items and how soon an administrator is alerted, recent activity. Mount per agent with `key`. [ai-agent-drawer.tsx:AiAgentDrawer]
- `SettingsToneChip({label,tone,colors,outlined})` default export, plus types `ChipTone` and `ChipColors`. [settings-tone-chip.tsx:SettingsToneChip] [settings-tone-chip.tsx:ChipTone] [settings-tone-chip.tsx:ChipColors]

## Invariants

- `DetailRow` and `SettingsStackedField` render a muted em dash when children is undefined, null or ''. [settings-detail-drawer.tsx:DetailRow] [settings-stacked-field.tsx:SettingsStackedField]
- `DetailSection` and `SettingsFormSection` are open by default (`defaultExpanded = true`); the form-section header action sits outside the toggle button so adding a row does not collapse the card. [settings-detail-drawer.tsx:DetailSection] [settings-form-section.tsx:SettingsFormSection]
- `DetailLines` returns null for an empty array; `MasterDetailDrawer` is read-only with only a Close button and default width `{xs:'100vw', sm:'460px', md:'520px'}`; callers guard the body by record since `CustomDrawer` stays mounted. [settings-detail-drawer.tsx:DetailLines] [settings-detail-drawer.tsx:MasterDetailDrawer]
- Repeater: column headings appear only when rows exist and `fieldsPerRow` is unset; wrapped rows (`fieldsPerRow` set) give every field its own caption; default empty message "Nothing added yet."; columns in `requiredColumns` get a red asterisk. [settings-repeater-card.tsx:SettingsRepeaterCard]
- State select is always searchable with placeholder "Select"; deselect is disabled when `required`. [settings-state-select.tsx:SettingsStateSelect]
- Tone chip defaults to tone `neutral`; explicit `colors` override the named tone; `outlined` makes the fill transparent. [settings-tone-chip.tsx:SettingsToneChip] [settings-tone-chip.tsx:TONES]
- `SettingsCard` is capped at 400px tall from md up and only the row list scrolls; below md it sizes to content. [settings-card.tsx:SettingsCard]

## Side Effects

- Navigation: each `SettingsCard` row is a react-router `Link` to `item.to`. [settings-card.tsx:SettingsCard]
- Network, toasts, downloads: None. [settings-detail-drawer.tsx:MasterDetailDrawer]
- Local UI state only: expanded flags in the two collapsible sections. [settings-detail-drawer.tsx:DetailSection] [settings-form-section.tsx:SettingsFormSection]

## Files

| file | role |
|---|---|
| ai-agent-drawer.tsx | Manage one AI agent (design) |
| settings-card.tsx | Landing page group card with link rows |
| settings-detail-drawer.tsx | Read-only detail drawer plus DetailRow/Header/Section/Lines |
| settings-form-section.tsx | Collapsible form card |
| settings-repeater-card.tsx | Inline editable list card |
| settings-stacked-field.tsx | Label-over-value field |
| settings-state-select.tsx | Shared US state RHF select |
| settings-tone-chip.tsx | Status/classification pill |

## Verification

`npm test` from frontend/. [settings-tone-chip.tsx:SettingsToneChip]
