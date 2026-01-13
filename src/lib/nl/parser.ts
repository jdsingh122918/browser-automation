/**
 * Rule-based natural language parser for browser automation commands
 *
 * Parses common browser automation patterns and extracts structured commands
 * with confidence scores. Low-confidence commands should be processed by LLM.
 */

/**
 * Supported action types for browser automation
 */
export type ActionType =
  | 'navigate'
  | 'click'
  | 'fill'
  | 'wait'
  | 'screenshot'
  | 'scroll'
  | 'hover'
  | 'select'
  | 'press'
  | 'assert'
  | 'unknown';

/**
 * Parsed command structure
 */
export interface ParsedCommand {
  action: ActionType;
  target?: string;      // Element selector, URL, or direction
  value?: string;       // Text to type, option to select, etc.
  confidence: number;   // 0-1, if < 0.7 should use LLM instead
  rawInput: string;     // Original input
}

/**
 * Pattern definition for command matching
 */
interface PatternRule {
  patterns: RegExp[];
  action: ActionType;
  extractTarget?: (match: RegExpMatchArray, input: string) => string | undefined;
  extractValue?: (match: RegExpMatchArray, input: string) => string | undefined;
  baseConfidence: number;
}

/**
 * URL pattern for detecting URLs in input
 */
const URL_PATTERN = /(?:https?:\/\/)?(?:www\.)?([a-zA-Z0-9][-a-zA-Z0-9]*(?:\.[a-zA-Z0-9][-a-zA-Z0-9]*)+(?:\/[^\s]*)?)/i;

/**
 * Pattern to extract quoted strings
 */
const QUOTED_STRING_PATTERN = /["']([^"']+)["']/;

/**
 * Pattern to extract text after "in", "into", "on", "at" prepositions
 */
const PREPOSITION_TARGET_PATTERN = /(?:in(?:to)?|on|at|the)\s+(?:the\s+)?(.+?)(?:\s+(?:field|input|box|button|element|area|textbox))?$/i;

/**
 * Pattern to extract element descriptions
 */
const ELEMENT_DESCRIPTION_PATTERN = /(?:the\s+)?(?:["']([^"']+)["']|([a-zA-Z][a-zA-Z0-9\s_-]*?))\s*(?:button|link|input|field|element|checkbox|radio|dropdown|menu|tab|icon)?/i;

/**
 * Navigation patterns
 */
const NAVIGATION_PATTERNS: RegExp[] = [
  /^(?:go\s+to|navigate\s+to|open|visit|browse\s+to|browse|load)\s+(.+)$/i,
  /^(?:go|navigate|open|visit)\s+(.+)$/i,
];

/**
 * Click patterns
 */
const CLICK_PATTERNS: RegExp[] = [
  /^(?:click|press|tap|hit|select)\s+(?:on\s+)?(?:the\s+)?(.+)$/i,
  /^(?:click|press|tap|hit)\s+(.+)$/i,
];

/**
 * Fill/Type patterns
 */
const FILL_PATTERNS: RegExp[] = [
  /^(?:type|enter|fill|input|write)\s+["']([^"']+)["']\s+(?:in(?:to)?|on|at)\s+(?:the\s+)?(.+)$/i,
  /^(?:type|enter|fill|input|write)\s+(.+?)\s+(?:in(?:to)?|on|at)\s+(?:the\s+)?(.+)$/i,
  /^(?:fill|enter|type|input|write)\s+(?:the\s+)?(.+?)\s+(?:with|as)\s+["']?([^"']+)["']?$/i,
  /^(?:fill|enter|type|input)\s+["']([^"']+)["']$/i,
  /^(?:type|enter|write)\s+(.+)$/i,
];

/**
 * Wait patterns
 */
const WAIT_PATTERNS: RegExp[] = [
  /^(?:wait\s+for|wait\s+until|pause\s+(?:for|until))\s+(.+)$/i,
  /^(?:wait|pause)\s+(\d+)\s*(?:s(?:ec(?:ond)?s?)?|ms|milliseconds?)?$/i,
  /^(?:wait|pause)$/i,
];

/**
 * Screenshot patterns
 */
const SCREENSHOT_PATTERNS: RegExp[] = [
  /^(?:take\s+(?:a\s+)?screenshot|capture|snapshot|screen\s*grab)(?:\s+(?:of\s+)?(?:the\s+)?(.+))?$/i,
  /^(?:screenshot|capture|snapshot)$/i,
];

/**
 * Scroll patterns
 */
const SCROLL_PATTERNS: RegExp[] = [
  /^scroll\s+(up|down|left|right|to\s+top|to\s+bottom)$/i,
  /^scroll\s+(?:to\s+)?(?:the\s+)?(.+)$/i,
  /^scroll$/i,
];

/**
 * Hover patterns
 */
const HOVER_PATTERNS: RegExp[] = [
  /^(?:hover\s+(?:over\s+)?|mouse\s+over)\s*(?:the\s+)?(.+)$/i,
  /^(?:move\s+(?:mouse\s+)?(?:to|over))\s+(?:the\s+)?(.+)$/i,
];

/**
 * Select/Dropdown patterns
 */
const SELECT_PATTERNS: RegExp[] = [
  /^(?:select|choose|pick)\s+["']([^"']+)["']\s+(?:from|in)\s+(?:the\s+)?(.+)$/i,
  /^(?:select|choose|pick)\s+(.+?)\s+(?:from|in)\s+(?:the\s+)?(.+)$/i,
  /^(?:select|choose|pick)\s+(?:the\s+)?(.+)$/i,
];

/**
 * Keyboard press patterns
 */
const PRESS_PATTERNS: RegExp[] = [
  /^press\s+(?:the\s+)?(?:key\s+)?(.+)$/i,
  /^hit\s+(?:the\s+)?(?:key\s+)?(.+)$/i,
];

/**
 * Assert/Check patterns
 */
const ASSERT_PATTERNS: RegExp[] = [
  /^(?:check|verify|confirm|assert|ensure)\s+(?:that\s+)?(?:the\s+)?(.+?)\s+(?:is|has|contains?|shows?|displays?)\s+(.+)$/i,
  /^(?:check|verify|confirm|assert|ensure)\s+(?:that\s+)?(.+)$/i,
  /^(?:should\s+(?:see|have|contain|show|display))\s+(.+)$/i,
];

/**
 * Normalizes URL by adding protocol if missing
 */
function normalizeUrl(url: string): string {
  const trimmed = url.trim();

  // Check if it looks like a URL (has a dot and no spaces)
  if (trimmed.includes('.') && !trimmed.includes(' ')) {
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      return `https://${trimmed}`;
    }
    return trimmed;
  }

  return trimmed;
}

/**
 * Extracts URL from input string
 */
function extractUrl(input: string): string | undefined {
  const urlMatch = input.match(URL_PATTERN);
  if (urlMatch) {
    return normalizeUrl(urlMatch[0]);
  }

  // If no URL pattern found, check if it's just a domain-like string
  const trimmed = input.trim();
  if (trimmed.includes('.') && !trimmed.includes(' ')) {
    return normalizeUrl(trimmed);
  }

  return undefined;
}

/**
 * Extracts quoted string from input
 */
function extractQuotedString(input: string): string | undefined {
  const match = input.match(QUOTED_STRING_PATTERN);
  return match ? match[1] : undefined;
}

/**
 * Cleans target string by removing common noise words
 */
function cleanTarget(target: string): string {
  return target
    .replace(/^(?:the|a|an)\s+/i, '')
    .replace(/\s+(?:button|link|input|field|element|box|area)$/i, '')
    .trim();
}

/**
 * Calculates confidence adjustment based on input characteristics
 */
function calculateConfidenceAdjustment(input: string, hasQuotes: boolean): number {
  let adjustment = 0;

  // Quoted strings increase confidence
  if (hasQuotes) {
    adjustment += 0.05;
  }

  // Very short inputs decrease confidence
  if (input.length < 10) {
    adjustment -= 0.1;
  }

  // Multiple sentences decrease confidence (might be complex instruction)
  if (input.includes('.') && !input.match(URL_PATTERN)) {
    adjustment -= 0.15;
  }

  // Question marks indicate uncertainty
  if (input.includes('?')) {
    adjustment -= 0.2;
  }

  // "and" or "then" might indicate multiple commands
  if (/\b(?:and|then|after|before)\b/i.test(input)) {
    adjustment -= 0.1;
  }

  return adjustment;
}

/**
 * Parses a navigation command
 */
function parseNavigation(input: string): ParsedCommand | null {
  for (const pattern of NAVIGATION_PATTERNS) {
    const match = input.match(pattern);
    if (match) {
      const targetInput = match[1];
      const url = extractUrl(targetInput);

      return {
        action: 'navigate',
        target: url || targetInput.trim(),
        confidence: url ? 0.95 : 0.75,
        rawInput: input,
      };
    }
  }
  return null;
}

/**
 * Parses a click command
 */
function parseClick(input: string): ParsedCommand | null {
  for (const pattern of CLICK_PATTERNS) {
    const match = input.match(pattern);
    if (match) {
      const target = cleanTarget(match[1]);
      const hasQuotes = QUOTED_STRING_PATTERN.test(input);

      return {
        action: 'click',
        target,
        confidence: 0.9 + calculateConfidenceAdjustment(input, hasQuotes),
        rawInput: input,
      };
    }
  }
  return null;
}

/**
 * Parses a fill/type command
 */
function parseFill(input: string): ParsedCommand | null {
  // Pattern: type "value" in/into target
  const pattern1 = FILL_PATTERNS[0];
  let match = input.match(pattern1);
  if (match) {
    return {
      action: 'fill',
      target: cleanTarget(match[2]),
      value: match[1],
      confidence: 0.9,
      rawInput: input,
    };
  }

  // Pattern: type value in/into target (without quotes)
  const pattern2 = FILL_PATTERNS[1];
  match = input.match(pattern2);
  if (match) {
    return {
      action: 'fill',
      target: cleanTarget(match[2]),
      value: match[1],
      confidence: 0.8,
      rawInput: input,
    };
  }

  // Pattern: fill target with value
  const pattern3 = FILL_PATTERNS[2];
  match = input.match(pattern3);
  if (match) {
    return {
      action: 'fill',
      target: cleanTarget(match[1]),
      value: match[2],
      confidence: 0.85,
      rawInput: input,
    };
  }

  // Pattern: type "value" (no target specified)
  const pattern4 = FILL_PATTERNS[3];
  match = input.match(pattern4);
  if (match) {
    return {
      action: 'fill',
      value: match[1],
      confidence: 0.75,
      rawInput: input,
    };
  }

  // Pattern: type value (no quotes, no target)
  const pattern5 = FILL_PATTERNS[4];
  match = input.match(pattern5);
  if (match) {
    return {
      action: 'fill',
      value: match[1],
      confidence: 0.65,
      rawInput: input,
    };
  }

  return null;
}

/**
 * Parses a wait command
 */
function parseWait(input: string): ParsedCommand | null {
  // Pattern: wait for specific element/condition
  const pattern1 = WAIT_PATTERNS[0];
  let match = input.match(pattern1);
  if (match) {
    const target = match[1].trim();

    // Check for common wait conditions
    const isPageLoad = /page\s+(?:to\s+)?load/i.test(target);
    const isNetworkIdle = /network\s+(?:to\s+)?(?:be\s+)?idle/i.test(target);
    const isElementVisible = /(?:be\s+)?visible/i.test(target);

    return {
      action: 'wait',
      target,
      confidence: isPageLoad || isNetworkIdle || isElementVisible ? 0.9 : 0.8,
      rawInput: input,
    };
  }

  // Pattern: wait N seconds/ms
  const pattern2 = WAIT_PATTERNS[1];
  match = input.match(pattern2);
  if (match) {
    const duration = match[1];
    const unit = match[2] || 's';
    const isMs = /^ms|milliseconds?$/i.test(unit);

    return {
      action: 'wait',
      value: isMs ? duration : String(parseInt(duration) * 1000),
      confidence: 0.95,
      rawInput: input,
    };
  }

  // Pattern: just "wait" or "pause"
  const pattern3 = WAIT_PATTERNS[2];
  if (pattern3.test(input)) {
    return {
      action: 'wait',
      value: '1000', // Default 1 second
      confidence: 0.7,
      rawInput: input,
    };
  }

  return null;
}

/**
 * Parses a screenshot command
 */
function parseScreenshot(input: string): ParsedCommand | null {
  for (const pattern of SCREENSHOT_PATTERNS) {
    const match = input.match(pattern);
    if (match) {
      const target = match[1] ? cleanTarget(match[1]) : undefined;

      return {
        action: 'screenshot',
        target,
        confidence: target ? 0.85 : 1.0,
        rawInput: input,
      };
    }
  }
  return null;
}

/**
 * Parses a scroll command
 */
function parseScroll(input: string): ParsedCommand | null {
  // Pattern: scroll direction
  const pattern1 = SCROLL_PATTERNS[0];
  let match = input.match(pattern1);
  if (match) {
    return {
      action: 'scroll',
      target: match[1].toLowerCase().replace(/\s+/g, '_'),
      confidence: 0.95,
      rawInput: input,
    };
  }

  // Pattern: scroll to element
  const pattern2 = SCROLL_PATTERNS[1];
  match = input.match(pattern2);
  if (match) {
    return {
      action: 'scroll',
      target: cleanTarget(match[1]),
      confidence: 0.85,
      rawInput: input,
    };
  }

  // Pattern: just "scroll"
  const pattern3 = SCROLL_PATTERNS[2];
  if (pattern3.test(input)) {
    return {
      action: 'scroll',
      target: 'down',
      confidence: 0.7,
      rawInput: input,
    };
  }

  return null;
}

/**
 * Parses a hover command
 */
function parseHover(input: string): ParsedCommand | null {
  for (const pattern of HOVER_PATTERNS) {
    const match = input.match(pattern);
    if (match) {
      return {
        action: 'hover',
        target: cleanTarget(match[1]),
        confidence: 0.9,
        rawInput: input,
      };
    }
  }
  return null;
}

/**
 * Parses a select command
 */
function parseSelect(input: string): ParsedCommand | null {
  // Pattern: select "value" from target
  const pattern1 = SELECT_PATTERNS[0];
  let match = input.match(pattern1);
  if (match) {
    return {
      action: 'select',
      target: cleanTarget(match[2]),
      value: match[1],
      confidence: 0.9,
      rawInput: input,
    };
  }

  // Pattern: select value from target (no quotes)
  const pattern2 = SELECT_PATTERNS[1];
  match = input.match(pattern2);
  if (match) {
    return {
      action: 'select',
      target: cleanTarget(match[2]),
      value: match[1],
      confidence: 0.8,
      rawInput: input,
    };
  }

  // Pattern: select element (might be confused with click)
  const pattern3 = SELECT_PATTERNS[2];
  match = input.match(pattern3);
  if (match) {
    return {
      action: 'select',
      target: cleanTarget(match[1]),
      confidence: 0.7, // Lower confidence as it might be a click
      rawInput: input,
    };
  }

  return null;
}

/**
 * Parses a keyboard press command
 */
function parsePress(input: string): ParsedCommand | null {
  for (const pattern of PRESS_PATTERNS) {
    const match = input.match(pattern);
    if (match) {
      const key = match[1].trim();

      // Normalize common key names
      const normalizedKey = key
        .replace(/enter|return/i, 'Enter')
        .replace(/escape|esc/i, 'Escape')
        .replace(/tab/i, 'Tab')
        .replace(/space(?:bar)?/i, 'Space')
        .replace(/backspace/i, 'Backspace')
        .replace(/delete|del/i, 'Delete')
        .replace(/arrow\s*(up|down|left|right)/i, (_, dir) => `Arrow${dir.charAt(0).toUpperCase()}${dir.slice(1).toLowerCase()}`);

      return {
        action: 'press',
        target: normalizedKey,
        confidence: 0.9,
        rawInput: input,
      };
    }
  }
  return null;
}

/**
 * Parses an assertion command
 */
function parseAssert(input: string): ParsedCommand | null {
  // Pattern: check that element has/contains/shows value
  const pattern1 = ASSERT_PATTERNS[0];
  let match = input.match(pattern1);
  if (match) {
    return {
      action: 'assert',
      target: cleanTarget(match[1]),
      value: match[2].trim(),
      confidence: 0.85,
      rawInput: input,
    };
  }

  // Pattern: check/verify condition
  const pattern2 = ASSERT_PATTERNS[1];
  match = input.match(pattern2);
  if (match) {
    return {
      action: 'assert',
      target: match[1].trim(),
      confidence: 0.75,
      rawInput: input,
    };
  }

  // Pattern: should see/have/contain
  const pattern3 = ASSERT_PATTERNS[2];
  match = input.match(pattern3);
  if (match) {
    return {
      action: 'assert',
      target: match[1].trim(),
      confidence: 0.8,
      rawInput: input,
    };
  }

  return null;
}

/**
 * Parses a single natural language command into a structured command
 *
 * @param input - Natural language command string
 * @returns Parsed command with action, target, value, and confidence
 *
 * @example
 * parseCommand("go to google.com")
 * // => { action: 'navigate', target: 'https://google.com', confidence: 0.95, rawInput: '...' }
 *
 * @example
 * parseCommand("click the login button")
 * // => { action: 'click', target: 'login button', confidence: 0.9, rawInput: '...' }
 */
export function parseCommand(input: string): ParsedCommand {
  const trimmedInput = input.trim();

  if (!trimmedInput) {
    return {
      action: 'unknown',
      confidence: 0,
      rawInput: input,
    };
  }

  // Try each parser in order of specificity
  const parsers = [
    parseNavigation,
    parseFill,  // Fill before click to catch "type X in Y" patterns
    parseClick,
    parseWait,
    parseScreenshot,
    parseScroll,
    parseHover,
    parseSelect,
    parsePress,
    parseAssert,
  ];

  for (const parser of parsers) {
    const result = parser(trimmedInput);
    if (result) {
      // Clamp confidence to [0, 1]
      result.confidence = Math.max(0, Math.min(1, result.confidence));
      return result;
    }
  }

  // No pattern matched - return unknown
  return {
    action: 'unknown',
    confidence: 0,
    rawInput: input,
  };
}

/**
 * Checks if input appears to be a numbered list
 */
export function isNumberedList(input: string): boolean {
  // Check for patterns like "1." or "1)" at start of lines
  return /(?:^|\n)\s*\d+[.)]\s+/m.test(input);
}

/**
 * Checks if input contains multiple commands
 */
export function containsMultipleCommands(input: string): boolean {
  if (isNumberedList(input)) {
    return true;
  }

  // Check for "then" separators
  if (/\s+then\s+/i.test(input)) {
    return true;
  }

  // Check for multiple lines that look like commands
  const lines = input.split('\n').filter(line => line.trim().length > 0);
  if (lines.length > 1) {
    return true;
  }

  // Check for semicolon separators
  if (/;\s*/.test(input)) {
    return true;
  }

  return false;
}

/**
 * Splits a numbered list into individual commands
 */
function splitNumberedList(input: string): string[] {
  const commands: string[] = [];

  // Match numbered items: "1.", "2.", etc. or "1)", "2)", etc.
  // This regex captures the content after each number
  const numberedPattern = /(?:^|\n)\s*(\d+)[.)]\s+([^\n]+(?:\n(?!\s*\d+[.)])[^\n]*)*)/gm;

  let match;
  while ((match = numberedPattern.exec(input)) !== null) {
    const content = match[2].trim();
    if (content) {
      commands.push(content);
    }
  }

  // If the regex didn't match anything, try a simpler split approach
  if (commands.length === 0) {
    // Split on number patterns and filter empty strings
    const parts = input.split(/\n?\s*\d+[.)]\s+/).filter(s => s.trim());
    return parts.map(p => p.trim()).filter(p => p.length > 0);
  }

  return commands;
}

/**
 * Splits input into multiple commands based on common separators
 */
function splitCommands(input: string): string[] {
  // First, check if input is a numbered list
  if (isNumberedList(input)) {
    const numberedCommands = splitNumberedList(input);
    if (numberedCommands.length > 0) {
      // Further process each numbered command for "then" and "and" separators
      return numberedCommands.flatMap(cmd => splitNonNumberedCommands(cmd));
    }
  }

  return splitNonNumberedCommands(input);
}

/**
 * Splits non-numbered commands by "then", "and", semicolons, and newlines
 */
function splitNonNumberedCommands(input: string): string[] {
  // Split on common command separators
  const separators = [
    /\s+and\s+then\s+/i,
    /\s*,\s+then\s+/i,
    /\s+then\s+/i,
    /\s*;\s*/,
    /\s*\n+\s*/,
  ];

  let commands = [input];

  for (const separator of separators) {
    commands = commands.flatMap(cmd => cmd.split(separator));
  }

  // Handle "and" as separator only when it's between two verb phrases
  commands = commands.flatMap(cmd => {
    const andPattern = /\s+and\s+(?=(?:go|navigate|click|press|type|enter|fill|wait|take|capture|scroll|hover|select|check|verify|browse|open|visit|input|write))/i;
    return cmd.split(andPattern);
  });

  return commands
    .map(cmd => cmd.trim())
    .filter(cmd => cmd.length > 0);
}

/**
 * Parses multiple natural language commands from a single input string
 *
 * Handles compound commands separated by:
 * - "then" / "and then"
 * - Semicolons
 * - Newlines
 * - Numbered lists
 * - "and" between verb phrases
 *
 * @param input - Input string potentially containing multiple commands
 * @returns Array of parsed commands
 *
 * @example
 * parseMultipleCommands("go to google.com then click search")
 * // => [
 * //   { action: 'navigate', target: 'https://google.com', ... },
 * //   { action: 'click', target: 'search', ... }
 * // ]
 */
export function parseMultipleCommands(input: string): ParsedCommand[] {
  const commandStrings = splitCommands(input);
  return commandStrings.map(cmd => parseCommand(cmd));
}

/**
 * Checks if a parsed command should be handled by LLM instead
 *
 * @param command - Parsed command to check
 * @returns true if command should be sent to LLM for processing
 */
export function shouldUseLLM(command: ParsedCommand): boolean {
  return command.confidence < 0.7 || command.action === 'unknown';
}

/**
 * Gets a human-readable description of a parsed command
 *
 * @param command - Parsed command
 * @returns Human-readable description
 */
export function describeCommand(command: ParsedCommand): string {
  switch (command.action) {
    case 'navigate':
      return `Navigate to ${command.target}`;
    case 'click':
      return `Click on "${command.target}"`;
    case 'fill':
      return command.target
        ? `Fill "${command.target}" with "${command.value}"`
        : `Type "${command.value}"`;
    case 'wait':
      return command.value
        ? `Wait ${command.value}ms`
        : `Wait for ${command.target}`;
    case 'screenshot':
      return command.target
        ? `Take screenshot of "${command.target}"`
        : 'Take screenshot';
    case 'scroll':
      return `Scroll ${command.target}`;
    case 'hover':
      return `Hover over "${command.target}"`;
    case 'select':
      return `Select "${command.value}" from "${command.target}"`;
    case 'press':
      return `Press ${command.target} key`;
    case 'assert':
      return command.value
        ? `Verify "${command.target}" contains "${command.value}"`
        : `Verify ${command.target}`;
    case 'unknown':
    default:
      return `Unknown command: "${command.rawInput}"`;
  }
}
