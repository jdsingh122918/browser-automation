/**
 * Custom React Hooks
 *
 * Centralized exports for all custom hooks in the application.
 * Includes hooks for voice input, NL suggestions, NL parsing, and browser automation.
 */

// Voice input hook
export {
  useVoiceInput,
  type UseVoiceInputOptions,
  type UseVoiceInputReturn,
} from './useVoiceInput';

// Suggestions hook - provides command autocomplete suggestions
export {
  useSuggestions,
  type UseSuggestionsOptions,
  type UseSuggestionsReturn,
} from './useSuggestions';

// NL Parser hook - converts natural language to Playwright code
export {
  useNLParser,
  type GenerateOptions,
  type GenerateResult,
  type UseNLParserReturn,
} from './useNLParser';

// Agent Browser hook - real browser automation via agent-browser
export {
  useAgentBrowser,
  type UseAgentBrowserOptions,
  type UseAgentBrowserReturn,
  type BrowserSession,
} from './useAgentBrowser';
