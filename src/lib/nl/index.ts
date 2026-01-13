/**
 * Natural Language (NL) Module for Browser Automation
 *
 * This module provides both rule-based and LLM-powered natural language processing
 * for browser automation commands. It converts plain English instructions into
 * structured commands and Playwright code.
 *
 * Usage Strategy:
 * 1. First, try parsing with the rule-based parser (parseCommand)
 * 2. If confidence < 0.7 or action is 'unknown', fall back to LLM (OpenRouterClient)
 * 3. Use the code generator to convert parsed commands to Playwright code
 *
 * @module nl
 *
 * @example
 * import { parseCommand, generateCode, shouldUseLLM, OpenRouterClient } from '@/lib/nl';
 *
 * const command = parseCommand("go to google.com");
 * // => { action: 'navigate', target: 'https://google.com', confidence: 0.95, rawInput: '...' }
 *
 * if (shouldUseLLM(command)) {
 *   // Fall back to LLM for complex commands
 *   const client = new OpenRouterClient({ apiKey: '...' });
 *   const result = await client.generateCode({ naturalLanguage: command.rawInput, codeDetailLevel: 'documented' });
 * } else {
 *   // Use rule-based code generation
 *   const code = generateCode(command, { detailLevel: 'documented', includeErrorHandling: true });
 * }
 */

// ============================================================================
// Rule-Based Parser Exports
// ============================================================================

export {
  parseCommand,
  parseMultipleCommands,
  shouldUseLLM,
  describeCommand,
} from './parser';

export type {
  ParsedCommand,
  ActionType,
} from './parser';

// ============================================================================
// Code Generator Exports
// ============================================================================

export {
  generateCode,
  generateCodeFromMultiple,
  generateTestFunction,
  generateAsyncFunction,
} from './code-generator';

export type {
  CodeGeneratorOptions,
} from './code-generator';

// ============================================================================
// LLM-Powered (OpenRouter) Exports
// ============================================================================

export {
  OpenRouterClient,
  OpenRouterError,
  createOpenRouterClient,
  createOpenRouterClientFromEnv,
} from './openrouter';

export type {
  OpenRouterConfig,
  PageSnapshot,
  GenerateCodeRequest,
  GenerateCodeResponse,
} from './openrouter';

// ============================================================================
// Prompt Templates Exports
// ============================================================================

export {
  CODE_GENERATION_PROMPT,
  CODE_GENERATION_MINIMAL,
  CODE_GENERATION_DOCUMENTED,
  CODE_GENERATION_VERBOSE,
  CODE_EXPLANATION_PROMPT,
  CODE_EXPLANATION_BRIEF,
  ERROR_TRANSLATION_PROMPT,
  ERROR_SPECIFIC_PROMPT,
  SUGGESTION_PROMPT,
  CONTEXTUAL_SUGGESTION_PROMPT,
  COMMON_ERROR_PATTERNS,
  formatPrompt,
  formatPageContext,
  formatSessionHistory,
  formatCodeGenerationPrompt,
  formatErrorTranslationPrompt,
  formatSuggestionPrompt,
} from './prompt-templates';

// ============================================================================
// Auto-Suggestion Engine Exports
// ============================================================================

export {
  getSuggestions,
  getQuickSuggestions,
  COMMON_SUGGESTIONS,
  SUGGESTIONS_BY_CATEGORY,
  NAVIGATION_SUGGESTIONS,
  CLICK_SUGGESTIONS,
  INPUT_SUGGESTIONS,
  WAIT_SUGGESTIONS,
  SCREENSHOT_SUGGESTIONS,
  FORM_SUGGESTIONS,
} from './suggestions';

export type {
  SuggestionContext,
  Suggestion,
  SuggestionCategory,
} from './suggestions';

// ============================================================================
// Code Explainer Exports
// ============================================================================

export {
  explainCode,
  explainCodeBasic,
  explainCodeBrief,
} from './explainer';

export type {
  ExplanationResult,
  ExplanationStep,
  ActionType as ExplainerActionType,
} from './explainer';

// ============================================================================
// Error Translator Exports
// ============================================================================

export {
  translateError,
  translateErrorBasic,
  translateErrorDetailed,
  translateErrorQuick,
  getErrorSuggestions,
  getErrorSeverity,
  categorizeError,
  formatErrorForUI,
  formatErrorForConsole,
  isRecoverableError,
  isTimeoutError,
  isElementError,
  extractSelectorFromError,
} from './error-translator';

export type {
  TranslatedError,
  ErrorCategory,
  ErrorSeverity,
} from './error-translator';

// ============================================================================
// Code-to-Commands Converter Exports
// ============================================================================

export {
  playwrightToAgentCommands,
  commandToCliString,
  estimateTotalTime,
  groupCommandsByType,
  validateCommands,
  formatCommandsForDisplay,
} from './code-to-commands';

export type {
  AgentCommand,
  AgentCommandType,
  CommandResult,
  SnapshotResult,
  SnapshotElement,
} from './code-to-commands';
