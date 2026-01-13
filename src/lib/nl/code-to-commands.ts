/**
 * Playwright Code to Agent-Browser Commands Converter
 *
 * Converts generated Playwright code into agent-browser CLI commands for real execution.
 * The converter parses Playwright code patterns and maps them to equivalent agent-browser commands.
 *
 * @module nl/code-to-commands
 */

/**
 * Supported agent-browser command types
 */
export type AgentCommandType =
  | 'open'
  | 'click'
  | 'fill'
  | 'type'
  | 'press'
  | 'snapshot'
  | 'screenshot'
  | 'wait'
  | 'eval'
  | 'hover'
  | 'select'
  | 'scroll';

/**
 * Represents an agent-browser CLI command
 */
export interface AgentCommand {
  /** The command type */
  command: AgentCommandType;
  /** Command arguments */
  args: string[];
  /** Human-readable description of what the command does */
  description?: string;
  /** The original Playwright code line this came from */
  originalCode?: string;
  /** Estimated execution time in milliseconds */
  estimatedTime?: number;
}

/**
 * Result of command execution
 */
export interface CommandResult {
  /** Whether the command succeeded */
  success: boolean;
  /** The command that was executed */
  command: AgentCommand;
  /** Output from the command */
  output?: string;
  /** Error message if failed */
  error?: string;
  /** Actual execution time in milliseconds */
  executionTime?: number;
  /** Screenshot data if applicable (base64) */
  screenshot?: string;
  /** Snapshot data if applicable */
  snapshot?: SnapshotResult;
}

/**
 * Result of a snapshot command
 */
export interface SnapshotResult {
  /** Current page URL */
  url: string;
  /** Page title */
  title: string;
  /** Interactive elements with refs */
  elements: SnapshotElement[];
}

/**
 * Element from a page snapshot
 */
export interface SnapshotElement {
  /** Element reference (e.g., @e1, @e2) */
  ref: string;
  /** Element tag name */
  tag: string;
  /** Element text content */
  text?: string;
  /** Element role */
  role?: string;
  /** Additional attributes */
  attributes?: Record<string, string>;
}

/**
 * Pattern matcher for Playwright code
 */
interface PatternMatcher {
  /** Regex pattern to match */
  pattern: RegExp;
  /** Function to convert matched code to command(s) */
  convert: (match: RegExpMatchArray, line: string) => AgentCommand | AgentCommand[] | null;
}

/**
 * Escapes shell arguments
 */
function escapeShellArg(arg: string): string {
  // Remove surrounding quotes if present
  let cleaned = arg.trim();
  if ((cleaned.startsWith("'") && cleaned.endsWith("'")) ||
      (cleaned.startsWith('"') && cleaned.endsWith('"'))) {
    cleaned = cleaned.slice(1, -1);
  }
  return cleaned;
}

/**
 * Extracts a string argument from code
 */
function extractStringArg(code: string): string {
  // Match single or double quoted strings
  const match = code.match(/['"]([^'"]*)['"]/);
  return match ? match[1] : code;
}

/**
 * Extracts selector from various Playwright locator patterns
 */
function extractSelector(code: string): string {
  // page.locator('selector')
  let match = code.match(/locator\s*\(\s*['"]([^'"]+)['"]\s*\)/);
  if (match) return match[1];

  // page.click('selector'), page.fill('selector', ...)
  match = code.match(/\.(click|fill|type|hover|selectOption)\s*\(\s*['"]([^'"]+)['"]/);
  if (match) return match[2];

  // getByRole('button', { name: 'text' })
  match = code.match(/getByRole\s*\(\s*['"]([^'"]+)['"](?:\s*,\s*\{\s*name:\s*['"]([^'"]+)['"]\s*\})?/);
  if (match) {
    const role = match[1];
    const name = match[2];
    return name ? `${role}:${name}` : role;
  }

  // getByText('text')
  match = code.match(/getByText\s*\(\s*['"]([^'"]+)['"]\s*\)/);
  if (match) return `text:${match[1]}`;

  // getByLabel('label')
  match = code.match(/getByLabel\s*\(\s*['"]([^'"]+)['"]\s*\)/);
  if (match) return `label:${match[1]}`;

  // getByPlaceholder('placeholder')
  match = code.match(/getByPlaceholder\s*\(\s*['"]([^'"]+)['"]\s*\)/);
  if (match) return `placeholder:${match[1]}`;

  // getByTestId('testid')
  match = code.match(/getByTestId\s*\(\s*['"]([^'"]+)['"]\s*\)/);
  if (match) return `data-testid=${match[1]}`;

  return code;
}

/**
 * Pattern matchers for converting Playwright code to agent-browser commands
 */
const PATTERN_MATCHERS: PatternMatcher[] = [
  // page.goto('url') -> open url
  {
    pattern: /page\.goto\s*\(\s*['"]([^'"]+)['"]/,
    convert: (match, line) => ({
      command: 'open',
      args: [match[1]],
      description: `Navigate to ${match[1]}`,
      originalCode: line.trim(),
      estimatedTime: 5000,
    }),
  },

  // page.click('selector') -> click selector
  {
    pattern: /page\.click\s*\(\s*['"]([^'"]+)['"]/,
    convert: (match, line) => ({
      command: 'click',
      args: [match[1]],
      description: `Click on "${match[1]}"`,
      originalCode: line.trim(),
      estimatedTime: 1000,
    }),
  },

  // page.locator('selector').click() -> click selector
  {
    pattern: /page\.locator\s*\(\s*['"]([^'"]+)['"]\s*\)\.click\s*\(/,
    convert: (match, line) => ({
      command: 'click',
      args: [match[1]],
      description: `Click on "${match[1]}"`,
      originalCode: line.trim(),
      estimatedTime: 1000,
    }),
  },

  // page.getByRole(...).click() -> click role:name
  {
    pattern: /page\.getByRole\s*\(\s*['"]([^'"]+)['"](?:\s*,\s*\{\s*name:\s*['"]([^'"]+)['"]\s*\})?\s*\)\.click\s*\(/,
    convert: (match, line) => {
      const role = match[1];
      const name = match[2];
      const selector = name ? `${role}:${name}` : role;
      return {
        command: 'click',
        args: [selector],
        description: `Click on ${role}${name ? ` "${name}"` : ''}`,
        originalCode: line.trim(),
        estimatedTime: 1000,
      };
    },
  },

  // page.getByText('text').click() -> click text:text
  {
    pattern: /page\.getByText\s*\(\s*['"]([^'"]+)['"]\s*\)\.click\s*\(/,
    convert: (match, line) => ({
      command: 'click',
      args: [`text:${match[1]}`],
      description: `Click on text "${match[1]}"`,
      originalCode: line.trim(),
      estimatedTime: 1000,
    }),
  },

  // page.getByLabel('label').click() -> click label:label
  {
    pattern: /page\.getByLabel\s*\(\s*['"]([^'"]+)['"]\s*\)\.click\s*\(/,
    convert: (match, line) => ({
      command: 'click',
      args: [`label:${match[1]}`],
      description: `Click on element labeled "${match[1]}"`,
      originalCode: line.trim(),
      estimatedTime: 1000,
    }),
  },

  // page.fill('selector', 'text') -> fill selector "text"
  {
    pattern: /page\.fill\s*\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]/,
    convert: (match, line) => ({
      command: 'fill',
      args: [match[1], match[2]],
      description: `Fill "${match[1]}" with "${match[2]}"`,
      originalCode: line.trim(),
      estimatedTime: 500,
    }),
  },

  // page.locator('selector').fill('text') -> fill selector "text"
  {
    pattern: /page\.locator\s*\(\s*['"]([^'"]+)['"]\s*\)\.fill\s*\(\s*['"]([^'"]*)['"]/,
    convert: (match, line) => ({
      command: 'fill',
      args: [match[1], match[2]],
      description: `Fill "${match[1]}" with "${match[2]}"`,
      originalCode: line.trim(),
      estimatedTime: 500,
    }),
  },

  // page.getByRole(...).fill('text') -> fill role:name "text"
  {
    pattern: /page\.getByRole\s*\(\s*['"]([^'"]+)['"](?:\s*,\s*\{\s*name:\s*['"]([^'"]+)['"]\s*\})?\s*\)\.fill\s*\(\s*['"]([^'"]*)['"]/,
    convert: (match, line) => {
      const role = match[1];
      const name = match[2];
      const text = match[3];
      const selector = name ? `${role}:${name}` : role;
      return {
        command: 'fill',
        args: [selector, text],
        description: `Fill ${role}${name ? ` "${name}"` : ''} with "${text}"`,
        originalCode: line.trim(),
        estimatedTime: 500,
      };
    },
  },

  // page.getByLabel('label').fill('text') -> fill label:label "text"
  {
    pattern: /page\.getByLabel\s*\(\s*['"]([^'"]+)['"]\s*\)\.fill\s*\(\s*['"]([^'"]*)['"]/,
    convert: (match, line) => ({
      command: 'fill',
      args: [`label:${match[1]}`, match[2]],
      description: `Fill "${match[1]}" field with "${match[2]}"`,
      originalCode: line.trim(),
      estimatedTime: 500,
    }),
  },

  // page.getByPlaceholder('placeholder').fill('text')
  {
    pattern: /page\.getByPlaceholder\s*\(\s*['"]([^'"]+)['"]\s*\)\.fill\s*\(\s*['"]([^'"]*)['"]/,
    convert: (match, line) => ({
      command: 'fill',
      args: [`placeholder:${match[1]}`, match[2]],
      description: `Fill field with placeholder "${match[1]}" with "${match[2]}"`,
      originalCode: line.trim(),
      estimatedTime: 500,
    }),
  },

  // page.type('selector', 'text') -> type selector "text"
  {
    pattern: /page\.type\s*\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]/,
    convert: (match, line) => ({
      command: 'type',
      args: [match[1], match[2]],
      description: `Type "${match[2]}" into "${match[1]}"`,
      originalCode: line.trim(),
      estimatedTime: 1000,
    }),
  },

  // page.locator('selector').type('text') -> type selector "text"
  {
    pattern: /page\.locator\s*\(\s*['"]([^'"]+)['"]\s*\)\.type\s*\(\s*['"]([^'"]*)['"]/,
    convert: (match, line) => ({
      command: 'type',
      args: [match[1], match[2]],
      description: `Type "${match[2]}" into "${match[1]}"`,
      originalCode: line.trim(),
      estimatedTime: 1000,
    }),
  },

  // page.keyboard.type('text') -> type "text"
  {
    pattern: /page\.keyboard\.type\s*\(\s*['"]([^'"]*)['"]/,
    convert: (match, line) => ({
      command: 'type',
      args: [match[1]],
      description: `Type "${match[1]}"`,
      originalCode: line.trim(),
      estimatedTime: 1000,
    }),
  },

  // page.press('key') -> press key
  {
    pattern: /page\.press\s*\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]/,
    convert: (match, line) => ({
      command: 'press',
      args: [match[2]],
      description: `Press ${match[2]} key`,
      originalCode: line.trim(),
      estimatedTime: 200,
    }),
  },

  // page.keyboard.press('key') -> press key
  {
    pattern: /page\.keyboard\.press\s*\(\s*['"]([^'"]+)['"]/,
    convert: (match, line) => ({
      command: 'press',
      args: [match[1]],
      description: `Press ${match[1]} key`,
      originalCode: line.trim(),
      estimatedTime: 200,
    }),
  },

  // page.locator('selector').press('key') -> click selector then press key
  {
    pattern: /page\.locator\s*\(\s*['"]([^'"]+)['"]\s*\)\.press\s*\(\s*['"]([^'"]+)['"]/,
    convert: (match, line) => [
      {
        command: 'click',
        args: [match[1]],
        description: `Click on "${match[1]}"`,
        originalCode: line.trim(),
        estimatedTime: 500,
      },
      {
        command: 'press',
        args: [match[2]],
        description: `Press ${match[2]} key`,
        originalCode: line.trim(),
        estimatedTime: 200,
      },
    ],
  },

  // page.waitForSelector('selector') -> wait selector
  {
    pattern: /page\.waitForSelector\s*\(\s*['"]([^'"]+)['"]/,
    convert: (match, line) => ({
      command: 'wait',
      args: [match[1]],
      description: `Wait for "${match[1]}" to appear`,
      originalCode: line.trim(),
      estimatedTime: 5000,
    }),
  },

  // page.locator('selector').waitFor() -> wait selector
  {
    pattern: /page\.locator\s*\(\s*['"]([^'"]+)['"]\s*\)\.waitFor\s*\(/,
    convert: (match, line) => ({
      command: 'wait',
      args: [match[1]],
      description: `Wait for "${match[1]}" to appear`,
      originalCode: line.trim(),
      estimatedTime: 5000,
    }),
  },

  // page.waitForTimeout(ms) -> wait ms
  {
    pattern: /page\.waitForTimeout\s*\(\s*(\d+)\s*\)/,
    convert: (match, line) => ({
      command: 'wait',
      args: [match[1]],
      description: `Wait for ${match[1]}ms`,
      originalCode: line.trim(),
      estimatedTime: parseInt(match[1], 10),
    }),
  },

  // page.waitForLoadState('load') -> wait for page to load
  {
    pattern: /page\.waitForLoadState\s*\(\s*['"]([^'"]+)['"]/,
    convert: (match, line) => ({
      command: 'wait',
      args: ['load'],
      description: `Wait for page to ${match[1]}`,
      originalCode: line.trim(),
      estimatedTime: 3000,
    }),
  },

  // page.screenshot() -> screenshot
  {
    pattern: /page\.screenshot\s*\(/,
    convert: (match, line) => ({
      command: 'screenshot',
      args: [],
      description: 'Take a screenshot',
      originalCode: line.trim(),
      estimatedTime: 500,
    }),
  },

  // page.locator('selector').screenshot() -> screenshot of element
  {
    pattern: /page\.locator\s*\(\s*['"]([^'"]+)['"]\s*\)\.screenshot\s*\(/,
    convert: (match, line) => ({
      command: 'screenshot',
      args: [match[1]],
      description: `Take a screenshot of "${match[1]}"`,
      originalCode: line.trim(),
      estimatedTime: 500,
    }),
  },

  // page.hover('selector') -> hover selector
  {
    pattern: /page\.hover\s*\(\s*['"]([^'"]+)['"]/,
    convert: (match, line) => ({
      command: 'hover',
      args: [match[1]],
      description: `Hover over "${match[1]}"`,
      originalCode: line.trim(),
      estimatedTime: 500,
    }),
  },

  // page.locator('selector').hover() -> hover selector
  {
    pattern: /page\.locator\s*\(\s*['"]([^'"]+)['"]\s*\)\.hover\s*\(/,
    convert: (match, line) => ({
      command: 'hover',
      args: [match[1]],
      description: `Hover over "${match[1]}"`,
      originalCode: line.trim(),
      estimatedTime: 500,
    }),
  },

  // page.selectOption('selector', 'value') -> select selector value
  {
    pattern: /page\.selectOption\s*\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]/,
    convert: (match, line) => ({
      command: 'select',
      args: [match[1], match[2]],
      description: `Select "${match[2]}" from "${match[1]}"`,
      originalCode: line.trim(),
      estimatedTime: 500,
    }),
  },

  // page.locator('selector').selectOption('value') -> select selector value
  {
    pattern: /page\.locator\s*\(\s*['"]([^'"]+)['"]\s*\)\.selectOption\s*\(\s*['"]([^'"]+)['"]/,
    convert: (match, line) => ({
      command: 'select',
      args: [match[1], match[2]],
      description: `Select "${match[2]}" from "${match[1]}"`,
      originalCode: line.trim(),
      estimatedTime: 500,
    }),
  },

  // page.evaluate(...) -> eval "..."
  {
    pattern: /page\.evaluate\s*\(\s*(?:\(\)\s*=>\s*)?(?:\{\s*)?([^}]+)(?:\s*\})?\s*\)/,
    convert: (match, line) => {
      // Extract the function body
      const body = match[1].trim();
      return {
        command: 'eval',
        args: [body],
        description: 'Execute JavaScript',
        originalCode: line.trim(),
        estimatedTime: 500,
      };
    },
  },

  // Scroll patterns
  {
    pattern: /scrollBy\s*\(\s*(\d+)\s*,\s*(\d+)\s*\)/,
    convert: (match, line) => ({
      command: 'scroll',
      args: [match[1], match[2]],
      description: `Scroll by (${match[1]}, ${match[2]})`,
      originalCode: line.trim(),
      estimatedTime: 300,
    }),
  },

  {
    pattern: /scrollTo\s*\(\s*(\d+)\s*,\s*(\d+)\s*\)/,
    convert: (match, line) => ({
      command: 'scroll',
      args: ['to', match[1], match[2]],
      description: `Scroll to (${match[1]}, ${match[2]})`,
      originalCode: line.trim(),
      estimatedTime: 300,
    }),
  },

  // page.locator('selector').scrollIntoViewIfNeeded() -> scroll to selector
  {
    pattern: /page\.locator\s*\(\s*['"]([^'"]+)['"]\s*\)\.scrollIntoViewIfNeeded\s*\(/,
    convert: (match, line) => ({
      command: 'scroll',
      args: ['into-view', match[1]],
      description: `Scroll "${match[1]}" into view`,
      originalCode: line.trim(),
      estimatedTime: 500,
    }),
  },
];

/**
 * Converts Playwright code to agent-browser commands
 *
 * @param code - Playwright code to convert
 * @returns Array of agent-browser commands
 *
 * @example
 * ```typescript
 * const commands = playwrightToAgentCommands(`
 *   await page.goto('https://google.com');
 *   await page.fill('input[name="q"]', 'hello world');
 *   await page.keyboard.press('Enter');
 * `);
 * // Returns:
 * // [
 * //   { command: 'open', args: ['https://google.com'], description: 'Navigate to https://google.com' },
 * //   { command: 'fill', args: ['input[name="q"]', 'hello world'], description: 'Fill "input[name="q"]" with "hello world"' },
 * //   { command: 'press', args: ['Enter'], description: 'Press Enter key' }
 * // ]
 * ```
 */
export function playwrightToAgentCommands(code: string): AgentCommand[] {
  const commands: AgentCommand[] = [];
  const lines = code.split('\n');

  for (const line of lines) {
    const trimmedLine = line.trim();

    // Skip empty lines, comments, and non-action lines
    if (!trimmedLine ||
        trimmedLine.startsWith('//') ||
        trimmedLine.startsWith('/*') ||
        trimmedLine.startsWith('*') ||
        trimmedLine.startsWith('import ') ||
        trimmedLine.startsWith('const ') ||
        trimmedLine.startsWith('let ') ||
        trimmedLine.startsWith('var ') ||
        trimmedLine === '{' ||
        trimmedLine === '}' ||
        trimmedLine.startsWith('try {') ||
        trimmedLine.startsWith('} catch') ||
        trimmedLine.startsWith('throw ') ||
        trimmedLine.startsWith('console.')) {
      continue;
    }

    // Try each pattern matcher
    let matched = false;
    for (const matcher of PATTERN_MATCHERS) {
      const match = trimmedLine.match(matcher.pattern);
      if (match) {
        const result = matcher.convert(match, trimmedLine);
        if (result) {
          if (Array.isArray(result)) {
            commands.push(...result);
          } else {
            commands.push(result);
          }
          matched = true;
          break;
        }
      }
    }

    // If no pattern matched but line contains page., log a warning
    if (!matched && trimmedLine.includes('page.') && trimmedLine.includes('await')) {
      // Create a comment command for unsupported patterns
      commands.push({
        command: 'eval',
        args: ['// Unsupported: ' + trimmedLine],
        description: 'Unsupported Playwright code',
        originalCode: trimmedLine,
        estimatedTime: 0,
      });
    }
  }

  return commands;
}

/**
 * Converts an AgentCommand to a CLI command string
 *
 * @param command - The command to convert
 * @returns CLI command string
 *
 * @example
 * ```typescript
 * const cmdString = commandToCliString({
 *   command: 'fill',
 *   args: ['input[name="q"]', 'hello world']
 * });
 * // Returns: 'fill input[name="q"] "hello world"'
 * ```
 */
export function commandToCliString(command: AgentCommand): string {
  const parts: string[] = [command.command];

  for (const arg of command.args) {
    // Quote arguments that contain spaces or special characters
    if (arg.includes(' ') || arg.includes('"') || arg.includes("'")) {
      parts.push(`"${arg.replace(/"/g, '\\"')}"`);
    } else {
      parts.push(arg);
    }
  }

  return parts.join(' ');
}

/**
 * Estimates total execution time for a set of commands
 *
 * @param commands - Commands to estimate time for
 * @returns Estimated total time in milliseconds
 */
export function estimateTotalTime(commands: AgentCommand[]): number {
  return commands.reduce((total, cmd) => total + (cmd.estimatedTime || 1000), 0);
}

/**
 * Groups commands by type for analysis
 *
 * @param commands - Commands to group
 * @returns Map of command type to commands
 */
export function groupCommandsByType(commands: AgentCommand[]): Map<AgentCommandType, AgentCommand[]> {
  const groups = new Map<AgentCommandType, AgentCommand[]>();

  for (const command of commands) {
    const existing = groups.get(command.command) || [];
    existing.push(command);
    groups.set(command.command, existing);
  }

  return groups;
}

/**
 * Validates that all commands can be executed
 *
 * @param commands - Commands to validate
 * @returns Array of validation errors (empty if all valid)
 */
export function validateCommands(commands: AgentCommand[]): string[] {
  const errors: string[] = [];

  for (let i = 0; i < commands.length; i++) {
    const command = commands[i];

    switch (command.command) {
      case 'open':
        if (!command.args[0]) {
          errors.push(`Command ${i + 1}: 'open' requires a URL argument`);
        } else if (!command.args[0].match(/^https?:\/\//)) {
          // Allow relative URLs or add protocol
          if (!command.args[0].startsWith('/')) {
            errors.push(`Command ${i + 1}: 'open' URL should start with http:// or https://`);
          }
        }
        break;

      case 'click':
      case 'hover':
        if (!command.args[0]) {
          errors.push(`Command ${i + 1}: '${command.command}' requires a selector argument`);
        }
        break;

      case 'fill':
        if (!command.args[0]) {
          errors.push(`Command ${i + 1}: 'fill' requires a selector argument`);
        }
        if (command.args[1] === undefined) {
          errors.push(`Command ${i + 1}: 'fill' requires a text argument`);
        }
        break;

      case 'type':
        if (!command.args[0]) {
          errors.push(`Command ${i + 1}: 'type' requires text argument`);
        }
        break;

      case 'press':
        if (!command.args[0]) {
          errors.push(`Command ${i + 1}: 'press' requires a key argument`);
        }
        break;

      case 'select':
        if (!command.args[0] || !command.args[1]) {
          errors.push(`Command ${i + 1}: 'select' requires selector and value arguments`);
        }
        break;

      case 'wait':
        // Wait can have no args (wait for load) or one arg (selector or ms)
        break;

      case 'screenshot':
      case 'snapshot':
      case 'eval':
      case 'scroll':
        // These commands have flexible arguments
        break;

      default:
        errors.push(`Command ${i + 1}: Unknown command type '${command.command}'`);
    }
  }

  return errors;
}

/**
 * Pretty prints commands for display
 *
 * @param commands - Commands to format
 * @returns Formatted string representation
 */
export function formatCommandsForDisplay(commands: AgentCommand[]): string {
  return commands
    .map((cmd, i) => {
      const cliString = commandToCliString(cmd);
      const description = cmd.description ? ` # ${cmd.description}` : '';
      return `${i + 1}. ${cliString}${description}`;
    })
    .join('\n');
}
