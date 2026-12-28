/**
 * A message template names its fields in square brackets or double braces: `[First name]`, `{{visit_time}}`. One that
 * is still in the text when the message is about to go out was never filled in. Returns each such field once.
 */
export const emptyFields = (text: string): string[] => [...new Set(text.match(/\[[A-Za-z][^\]\n]{0,40}\]|\{\{[^}\n]{1,40}\}\}/g) ?? [])];
