/**
 * Code generator for converting parsed natural language commands to Playwright code
 *
 * Generates executable Playwright/TypeScript code from ParsedCommand objects
 */

import type { ParsedCommand, ActionType } from './parser';

/**
 * Options for code generation
 */
export interface CodeGeneratorOptions {
  /** Level of detail in generated code */
  detailLevel: 'minimal' | 'documented' | 'verbose';
  /** Whether to include try-catch error handling */
  includeErrorHandling: boolean;
  /** Variable name for the page object */
  pageVariable?: string;
  /** Indentation string (default: 2 spaces) */
  indent?: string;
  /** Whether to include import statements */
  includeImports?: boolean;
  /** Timeout in milliseconds for operations */
  timeout?: number;
}

/**
 * Default code generation options
 */
const DEFAULT_OPTIONS: Required<CodeGeneratorOptions> = {
  detailLevel: 'documented',
  includeErrorHandling: true,
  pageVariable: 'page',
  indent: '  ',
  includeImports: false,
  timeout: 30000,
};

/**
 * Escapes special characters in a string for use in code
 */
function escapeString(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
}

/**
 * Generates a selector string from a target description
 * Falls back to text-based selector for natural language descriptions
 */
function generateSelector(target: string): string {
  // If target already looks like a CSS selector, use it directly
  if (
    target.startsWith('#') ||
    target.startsWith('.') ||
    target.startsWith('[') ||
    target.includes('>>') ||
    /^[a-z]+\[/i.test(target)
  ) {
    return `'${escapeString(target)}'`;
  }

  // If target looks like XPath
  if (target.startsWith('//') || target.startsWith('xpath=')) {
    return `'${escapeString(target)}'`;
  }

  // Use Playwright's text selector for natural language descriptions
  // Escape the target for use in the selector
  const escapedTarget = escapeString(target);

  // Use getByRole, getByText, or getByLabel based on context
  if (/button$/i.test(target)) {
    const buttonName = target.replace(/\s*button$/i, '').trim();
    return `getByRole('button', { name: '${escapeString(buttonName)}' })`;
  }

  if (/link$/i.test(target)) {
    const linkName = target.replace(/\s*link$/i, '').trim();
    return `getByRole('link', { name: '${escapeString(linkName)}' })`;
  }

  if (/(?:input|field|textbox|text box)$/i.test(target)) {
    const labelName = target.replace(/\s*(?:input|field|textbox|text box)$/i, '').trim();
    return `getByLabel('${escapeString(labelName)}')`;
  }

  if (/checkbox$/i.test(target)) {
    const checkboxName = target.replace(/\s*checkbox$/i, '').trim();
    return `getByRole('checkbox', { name: '${escapeString(checkboxName)}' })`;
  }

  if (/(?:dropdown|select|combobox)$/i.test(target)) {
    const selectName = target.replace(/\s*(?:dropdown|select|combobox)$/i, '').trim();
    return `getByRole('combobox', { name: '${escapeString(selectName)}' })`;
  }

  // Default to getByText for general descriptions
  return `getByText('${escapedTarget}')`;
}

/**
 * Generates a comment for the given command
 */
function generateComment(command: ParsedCommand, options: Required<CodeGeneratorOptions>): string {
  if (options.detailLevel === 'minimal') {
    return '';
  }

  const { indent } = options;
  let comment = '';

  switch (command.action) {
    case 'navigate':
      comment = `Navigate to ${command.target}`;
      break;
    case 'click':
      comment = `Click on the "${command.target}" element`;
      break;
    case 'fill':
      comment = command.target
        ? `Fill the "${command.target}" field with the specified value`
        : `Type the specified text`;
      break;
    case 'wait':
      comment = command.value
        ? `Wait for ${command.value}ms`
        : `Wait for ${command.target}`;
      break;
    case 'screenshot':
      comment = command.target
        ? `Take a screenshot of the "${command.target}" element`
        : `Take a screenshot of the page`;
      break;
    case 'scroll':
      comment = `Scroll ${command.target}`;
      break;
    case 'hover':
      comment = `Hover over the "${command.target}" element`;
      break;
    case 'select':
      comment = `Select "${command.value}" from the "${command.target}" dropdown`;
      break;
    case 'press':
      comment = `Press the ${command.target} key`;
      break;
    case 'assert':
      comment = command.value
        ? `Verify that "${command.target}" contains "${command.value}"`
        : `Verify ${command.target}`;
      break;
    default:
      comment = `Unknown command: ${command.rawInput}`;
  }

  if (options.detailLevel === 'verbose') {
    comment += `\n${indent}// Original input: "${escapeString(command.rawInput)}"`;
    comment += `\n${indent}// Confidence: ${(command.confidence * 100).toFixed(0)}%`;
  }

  return `${indent}// ${comment}\n`;
}

/**
 * Generates code for a navigate action
 */
function generateNavigateCode(
  command: ParsedCommand,
  options: Required<CodeGeneratorOptions>
): string {
  const { pageVariable, indent, timeout } = options;
  const url = command.target || '';

  return `${indent}await ${pageVariable}.goto('${escapeString(url)}', { timeout: ${timeout} });`;
}

/**
 * Generates code for a click action
 */
function generateClickCode(
  command: ParsedCommand,
  options: Required<CodeGeneratorOptions>
): string {
  const { pageVariable, indent, timeout } = options;
  const selector = generateSelector(command.target || '');

  // Use locator API for better reliability
  if (selector.startsWith('getBy')) {
    return `${indent}await ${pageVariable}.${selector}.click({ timeout: ${timeout} });`;
  }

  return `${indent}await ${pageVariable}.locator(${selector}).click({ timeout: ${timeout} });`;
}

/**
 * Generates code for a fill action
 */
function generateFillCode(
  command: ParsedCommand,
  options: Required<CodeGeneratorOptions>
): string {
  const { pageVariable, indent, timeout } = options;
  const value = escapeString(command.value || '');

  if (command.target) {
    const selector = generateSelector(command.target);

    if (selector.startsWith('getBy')) {
      return `${indent}await ${pageVariable}.${selector}.fill('${value}', { timeout: ${timeout} });`;
    }

    return `${indent}await ${pageVariable}.locator(${selector}).fill('${value}', { timeout: ${timeout} });`;
  }

  // No target - use keyboard.type for active element
  return `${indent}await ${pageVariable}.keyboard.type('${value}');`;
}

/**
 * Generates code for a wait action
 */
function generateWaitCode(
  command: ParsedCommand,
  options: Required<CodeGeneratorOptions>
): string {
  const { pageVariable, indent, timeout } = options;

  // Wait for specific duration
  if (command.value) {
    const duration = parseInt(command.value, 10) || 1000;
    return `${indent}await ${pageVariable}.waitForTimeout(${duration});`;
  }

  // Wait for specific condition
  const target = command.target || '';

  // Common wait conditions
  if (/page\s+(?:to\s+)?load/i.test(target)) {
    return `${indent}await ${pageVariable}.waitForLoadState('load', { timeout: ${timeout} });`;
  }

  if (/network\s+(?:to\s+)?(?:be\s+)?idle/i.test(target)) {
    return `${indent}await ${pageVariable}.waitForLoadState('networkidle', { timeout: ${timeout} });`;
  }

  if (/dom\s+(?:content\s+)?(?:to\s+)?(?:be\s+)?(?:loaded|ready)/i.test(target)) {
    return `${indent}await ${pageVariable}.waitForLoadState('domcontentloaded', { timeout: ${timeout} });`;
  }

  // Wait for element to be visible
  const selector = generateSelector(target);
  if (selector.startsWith('getBy')) {
    return `${indent}await ${pageVariable}.${selector}.waitFor({ state: 'visible', timeout: ${timeout} });`;
  }

  return `${indent}await ${pageVariable}.locator(${selector}).waitFor({ state: 'visible', timeout: ${timeout} });`;
}

/**
 * Generates code for a screenshot action
 */
function generateScreenshotCode(
  command: ParsedCommand,
  options: Required<CodeGeneratorOptions>
): string {
  const { pageVariable, indent } = options;

  if (command.target) {
    const selector = generateSelector(command.target);

    if (selector.startsWith('getBy')) {
      return `${indent}await ${pageVariable}.${selector}.screenshot({ path: 'screenshot.png' });`;
    }

    return `${indent}await ${pageVariable}.locator(${selector}).screenshot({ path: 'screenshot.png' });`;
  }

  return `${indent}await ${pageVariable}.screenshot({ path: 'screenshot.png', fullPage: true });`;
}

/**
 * Generates code for a scroll action
 */
function generateScrollCode(
  command: ParsedCommand,
  options: Required<CodeGeneratorOptions>
): string {
  const { pageVariable, indent, timeout } = options;
  const target = command.target || 'down';

  // Handle directional scrolling
  const scrollDirections: Record<string, string> = {
    up: `${indent}await ${pageVariable}.evaluate(() => window.scrollBy(0, -window.innerHeight));`,
    down: `${indent}await ${pageVariable}.evaluate(() => window.scrollBy(0, window.innerHeight));`,
    left: `${indent}await ${pageVariable}.evaluate(() => window.scrollBy(-window.innerWidth, 0));`,
    right: `${indent}await ${pageVariable}.evaluate(() => window.scrollBy(window.innerWidth, 0));`,
    to_top: `${indent}await ${pageVariable}.evaluate(() => window.scrollTo(0, 0));`,
    to_bottom: `${indent}await ${pageVariable}.evaluate(() => window.scrollTo(0, document.body.scrollHeight));`,
  };

  const normalizedTarget = target.toLowerCase().replace(/\s+/g, '_');
  if (scrollDirections[normalizedTarget]) {
    return scrollDirections[normalizedTarget];
  }

  // Scroll to element
  const selector = generateSelector(target);
  if (selector.startsWith('getBy')) {
    return `${indent}await ${pageVariable}.${selector}.scrollIntoViewIfNeeded({ timeout: ${timeout} });`;
  }

  return `${indent}await ${pageVariable}.locator(${selector}).scrollIntoViewIfNeeded({ timeout: ${timeout} });`;
}

/**
 * Generates code for a hover action
 */
function generateHoverCode(
  command: ParsedCommand,
  options: Required<CodeGeneratorOptions>
): string {
  const { pageVariable, indent, timeout } = options;
  const selector = generateSelector(command.target || '');

  if (selector.startsWith('getBy')) {
    return `${indent}await ${pageVariable}.${selector}.hover({ timeout: ${timeout} });`;
  }

  return `${indent}await ${pageVariable}.locator(${selector}).hover({ timeout: ${timeout} });`;
}

/**
 * Generates code for a select action
 */
function generateSelectCode(
  command: ParsedCommand,
  options: Required<CodeGeneratorOptions>
): string {
  const { pageVariable, indent, timeout } = options;
  const selector = generateSelector(command.target || '');
  const value = escapeString(command.value || '');

  if (selector.startsWith('getBy')) {
    return `${indent}await ${pageVariable}.${selector}.selectOption('${value}', { timeout: ${timeout} });`;
  }

  return `${indent}await ${pageVariable}.locator(${selector}).selectOption('${value}', { timeout: ${timeout} });`;
}

/**
 * Generates code for a keyboard press action
 */
function generatePressCode(
  command: ParsedCommand,
  options: Required<CodeGeneratorOptions>
): string {
  const { pageVariable, indent } = options;
  const key = command.target || 'Enter';

  return `${indent}await ${pageVariable}.keyboard.press('${escapeString(key)}');`;
}

/**
 * Generates code for an assertion action
 */
function generateAssertCode(
  command: ParsedCommand,
  options: Required<CodeGeneratorOptions>
): string {
  const { pageVariable, indent, timeout } = options;
  const target = command.target || '';
  const value = command.value;

  // Generate expect assertion
  const selector = generateSelector(target);

  if (value) {
    // Assert element contains text
    if (selector.startsWith('getBy')) {
      return `${indent}await expect(${pageVariable}.${selector}).toContainText('${escapeString(value)}', { timeout: ${timeout} });`;
    }
    return `${indent}await expect(${pageVariable}.locator(${selector})).toContainText('${escapeString(value)}', { timeout: ${timeout} });`;
  }

  // Assert element is visible
  if (selector.startsWith('getBy')) {
    return `${indent}await expect(${pageVariable}.${selector}).toBeVisible({ timeout: ${timeout} });`;
  }
  return `${indent}await expect(${pageVariable}.locator(${selector})).toBeVisible({ timeout: ${timeout} });`;
}

/**
 * Generates code for an unknown action
 */
function generateUnknownCode(
  command: ParsedCommand,
  options: Required<CodeGeneratorOptions>
): string {
  const { indent } = options;

  return `${indent}// TODO: Could not parse command - manual implementation required\n${indent}// Original input: "${escapeString(command.rawInput)}"`;
}

/**
 * Wraps code in error handling
 */
function wrapInErrorHandling(
  code: string,
  command: ParsedCommand,
  options: Required<CodeGeneratorOptions>
): string {
  const { indent } = options;

  return `${indent}try {\n${code.split('\n').map(line => `${indent}${line}`).join('\n')}\n${indent}} catch (error) {\n${indent}${indent}console.error('Failed to execute: ${escapeString(command.rawInput)}');\n${indent}${indent}throw error;\n${indent}}`;
}

/**
 * Code generator function mapping
 */
const CODE_GENERATORS: Record<
  ActionType,
  (command: ParsedCommand, options: Required<CodeGeneratorOptions>) => string
> = {
  navigate: generateNavigateCode,
  click: generateClickCode,
  fill: generateFillCode,
  wait: generateWaitCode,
  screenshot: generateScreenshotCode,
  scroll: generateScrollCode,
  hover: generateHoverCode,
  select: generateSelectCode,
  press: generatePressCode,
  assert: generateAssertCode,
  unknown: generateUnknownCode,
};

/**
 * Generates Playwright code from a parsed command
 *
 * @param command - Parsed command to generate code for
 * @param options - Code generation options
 * @returns Generated Playwright code string
 *
 * @example
 * const code = generateCode(
 *   { action: 'navigate', target: 'https://google.com', confidence: 0.95, rawInput: 'go to google.com' },
 *   { detailLevel: 'documented', includeErrorHandling: true }
 * );
 * // => "// Navigate to https://google.com\nawait page.goto('https://google.com', { timeout: 30000 });"
 */
export function generateCode(
  command: ParsedCommand,
  options: Partial<CodeGeneratorOptions> = {}
): string {
  const fullOptions: Required<CodeGeneratorOptions> = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  const generator = CODE_GENERATORS[command.action];
  let code = generator(command, fullOptions);

  // Add comment if not minimal
  const comment = generateComment(command, fullOptions);
  if (comment) {
    code = comment + code;
  }

  // Wrap in error handling if requested
  if (fullOptions.includeErrorHandling && command.action !== 'unknown') {
    code = wrapInErrorHandling(code, command, fullOptions);
  }

  return code;
}

/**
 * Generates Playwright code from multiple parsed commands
 *
 * @param commands - Array of parsed commands
 * @param options - Code generation options
 * @returns Generated Playwright code string with all commands
 *
 * @example
 * const code = generateCodeFromMultiple(
 *   [
 *     { action: 'navigate', target: 'https://google.com', confidence: 0.95, rawInput: 'go to google.com' },
 *     { action: 'click', target: 'search button', confidence: 0.9, rawInput: 'click search button' }
 *   ],
 *   { detailLevel: 'documented', includeErrorHandling: false }
 * );
 */
export function generateCodeFromMultiple(
  commands: ParsedCommand[],
  options: Partial<CodeGeneratorOptions> = {}
): string {
  const fullOptions: Required<CodeGeneratorOptions> = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  const codeBlocks: string[] = [];

  // Add imports if requested
  if (fullOptions.includeImports) {
    codeBlocks.push("import { expect } from '@playwright/test';");
    codeBlocks.push('');
  }

  // Generate code for each command
  for (const command of commands) {
    const code = generateCode(command, { ...fullOptions, includeErrorHandling: false });
    codeBlocks.push(code);
  }

  let combinedCode = codeBlocks.join('\n\n');

  // Wrap entire block in error handling if requested
  if (fullOptions.includeErrorHandling) {
    const { indent } = fullOptions;
    combinedCode = `${indent}try {\n${combinedCode.split('\n').map(line => `${indent}${line}`).join('\n')}\n${indent}} catch (error) {\n${indent}${indent}console.error('Automation failed:', error);\n${indent}${indent}throw error;\n${indent}}`;
  }

  return combinedCode;
}

/**
 * Generates a complete Playwright test function
 *
 * @param commands - Array of parsed commands
 * @param testName - Name of the test
 * @param options - Code generation options
 * @returns Complete test function code
 */
export function generateTestFunction(
  commands: ParsedCommand[],
  testName: string,
  options: Partial<CodeGeneratorOptions> = {}
): string {
  const fullOptions: Required<CodeGeneratorOptions> = {
    ...DEFAULT_OPTIONS,
    ...options,
    includeImports: true,
  };

  const { indent, pageVariable } = fullOptions;

  const imports = "import { test, expect } from '@playwright/test';";

  const testBody = commands
    .map(cmd => generateCode(cmd, { ...fullOptions, includeErrorHandling: false }))
    .join('\n\n');

  const escapedTestName = escapeString(testName);

  return `${imports}

test('${escapedTestName}', async ({ ${pageVariable} }) => {
${testBody}
});`;
}

/**
 * Generates an async function that can be executed
 *
 * @param commands - Array of parsed commands
 * @param functionName - Name of the function
 * @param options - Code generation options
 * @returns Async function code
 */
export function generateAsyncFunction(
  commands: ParsedCommand[],
  functionName: string,
  options: Partial<CodeGeneratorOptions> = {}
): string {
  const fullOptions: Required<CodeGeneratorOptions> = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  const { indent, pageVariable } = fullOptions;

  const body = commands
    .map(cmd => generateCode(cmd, { ...fullOptions, includeErrorHandling: false }))
    .join('\n\n');

  const escapedName = functionName.replace(/[^a-zA-Z0-9_]/g, '_');

  let functionCode = `async function ${escapedName}(${pageVariable}: Page): Promise<void> {\n${body}\n}`;

  if (fullOptions.includeErrorHandling) {
    functionCode = `async function ${escapedName}(${pageVariable}: Page): Promise<void> {\n${indent}try {\n${body.split('\n').map(line => `${indent}${line}`).join('\n')}\n${indent}} catch (error) {\n${indent}${indent}console.error('${escapedName} failed:', error);\n${indent}${indent}throw error;\n${indent}}\n}`;
  }

  return functionCode;
}
