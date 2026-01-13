/**
 * Natural Language UI Components
 *
 * This module exports UI components for natural language browser automation.
 * These components provide an intuitive interface for users to interact with
 * browser automation using plain English commands.
 *
 * @module components/nl
 */

// NLInput - Text input field for natural language commands
export { NLInput } from './NLInput';
export type { NLInputProps, NLInputRef } from './NLInput';

// SuggestionPopover - Inline autocomplete suggestions dropdown
export { SuggestionPopover } from './SuggestionPopover';
export type { SuggestionPopoverProps } from './SuggestionPopover';

// NLCommandBar - Floating command bar for global NL access (Cmd+K)
export { NLCommandBar } from './NLCommandBar';
export type { NLCommandBarProps } from './NLCommandBar';

// ExecutionChoice - Dialog for choosing execution mode
export { ExecutionChoice } from './ExecutionChoice';
export type { ExecutionChoiceProps } from './ExecutionChoice';

// VoiceInput - Voice input component
export { VoiceInput } from './VoiceInput';
export type { VoiceInputProps } from './VoiceInput';

// NLCodeEditor - Code editor with NL capabilities
export { NLCodeEditor } from './NLCodeEditor';
export type { NLCodeEditorProps } from './NLCodeEditor';

// CodeExplainer - Code explanation panel
export { CodeExplainer } from './CodeExplainer';
export type { CodeExplainerProps } from './CodeExplainer';

// InsertCodeDialog - Dialog for inserting generated code
export { InsertCodeDialog } from './InsertCodeDialog';
export type { InsertCodeDialogProps } from './InsertCodeDialog';

// VoiceStepBadge - Badge indicating step origin
export { VoiceStepBadge } from './VoiceStepBadge';
export type { VoiceStepBadgeProps, StepOrigin } from './VoiceStepBadge';

// NLStepEditor - Editor for NL-generated steps
export { NLStepEditor } from './NLStepEditor';
export type { NLStepEditorProps } from './NLStepEditor';

// NLRecorderControls - Enhanced recorder with NL capabilities
export { NLRecorderControls } from './NLRecorderControls';
export type { NLRecorderControlsProps, NLRecordedAction } from './NLRecorderControls';

// NLTextarea - Multi-line textarea for complex NL commands
export { NLTextarea } from './NLTextarea';
export type { NLTextareaProps, NLTextareaRef } from './NLTextarea';

// CommandHistory - Searchable list of past NL commands
export { CommandHistory } from './CommandHistory';
export type { CommandHistoryProps, NLCommand } from './CommandHistory';
