import { NextRequest, NextResponse } from 'next/server';
import { browserAutomation } from '@/lib/agent-browser';
import type { AgentCommandType } from '@/lib/nl/code-to-commands';

/**
 * POST /api/agent-browser/execute
 * Execute an agent-browser command
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sessionId, command, args = [] } = body;

    if (!sessionId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Session ID is required',
        },
        { status: 400 }
      );
    }

    if (!command) {
      return NextResponse.json(
        {
          success: false,
          error: 'Command is required',
        },
        { status: 400 }
      );
    }

    if (!browserAutomation.hasSession(sessionId)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Session not found',
        },
        { status: 404 }
      );
    }

    let output: string | undefined;
    let screenshot: string | undefined;
    let snapshot: unknown | undefined;

    // Execute command based on type
    switch (command as AgentCommandType) {
      case 'open': {
        let url = args[0] as string;
        if (!url) {
          return NextResponse.json(
            { success: false, error: 'URL is required for open command' },
            { status: 400 }
          );
        }
        // Add protocol if missing
        if (!url.match(/^https?:\/\//)) {
          url = 'https://' + url;
        }
        await browserAutomation.navigate(sessionId, url);
        output = `Navigated to ${url}`;
        break;
      }

      case 'click': {
        const selector = args[0] as string;
        if (!selector) {
          return NextResponse.json(
            { success: false, error: 'Selector is required for click command' },
            { status: 400 }
          );
        }
        // Handle special selector formats
        const cssSelector = convertSelector(selector);
        await browserAutomation.click(sessionId, cssSelector);
        output = `Clicked on "${selector}"`;
        break;
      }

      case 'fill': {
        const selector = args[0] as string;
        const text = args[1] as string ?? '';
        if (!selector) {
          return NextResponse.json(
            { success: false, error: 'Selector is required for fill command' },
            { status: 400 }
          );
        }
        const cssSelector = convertSelector(selector);
        await browserAutomation.fill(sessionId, cssSelector, text);
        output = `Filled "${selector}" with "${text}"`;
        break;
      }

      case 'type': {
        const textOrSelector = args[0] as string;
        const text = args[1] as string;

        if (text !== undefined) {
          // type selector "text"
          const cssSelector = convertSelector(textOrSelector);
          await browserAutomation.type(sessionId, cssSelector, text);
          output = `Typed "${text}" into "${textOrSelector}"`;
        } else {
          // type "text" - types into current focus
          const page = browserAutomation.getPage(sessionId);
          await page.keyboard.type(textOrSelector);
          output = `Typed "${textOrSelector}"`;
        }
        break;
      }

      case 'press': {
        const key = args[0] as string;
        if (!key) {
          return NextResponse.json(
            { success: false, error: 'Key is required for press command' },
            { status: 400 }
          );
        }
        await browserAutomation.pressKey(sessionId, key);
        output = `Pressed ${key}`;
        break;
      }

      case 'hover': {
        const selector = args[0] as string;
        if (!selector) {
          return NextResponse.json(
            { success: false, error: 'Selector is required for hover command' },
            { status: 400 }
          );
        }
        const cssSelector = convertSelector(selector);
        await browserAutomation.hover(sessionId, cssSelector);
        output = `Hovered over "${selector}"`;
        break;
      }

      case 'select': {
        const selector = args[0] as string;
        const value = args[1] as string;
        if (!selector || !value) {
          return NextResponse.json(
            { success: false, error: 'Selector and value are required for select command' },
            { status: 400 }
          );
        }
        const cssSelector = convertSelector(selector);
        await browserAutomation.select(sessionId, cssSelector, value);
        output = `Selected "${value}" from "${selector}"`;
        break;
      }

      case 'wait': {
        const arg = args[0] as string;
        if (!arg) {
          // Wait for page load
          await browserAutomation.waitForNavigation(sessionId);
          output = 'Waited for page load';
        } else if (/^\d+$/.test(arg)) {
          // Wait for duration
          const ms = parseInt(arg, 10);
          await browserAutomation.wait(sessionId, ms);
          output = `Waited ${ms}ms`;
        } else if (arg === 'load') {
          await browserAutomation.waitForNavigation(sessionId, { waitUntil: 'load' });
          output = 'Waited for page load';
        } else {
          // Wait for selector
          const cssSelector = convertSelector(arg);
          await browserAutomation.waitForSelector(sessionId, cssSelector);
          output = `Waited for "${arg}"`;
        }
        break;
      }

      case 'screenshot': {
        const selector = args[0] as string;
        if (selector) {
          // Element screenshot - not directly supported, take page screenshot
          screenshot = await browserAutomation.screenshot(sessionId);
        } else {
          screenshot = await browserAutomation.screenshot(sessionId, { fullPage: true });
        }
        output = 'Screenshot taken';
        break;
      }

      case 'snapshot': {
        snapshot = await browserAutomation.snapshot(sessionId);
        output = 'Snapshot taken';
        break;
      }

      case 'scroll': {
        const direction = args[0] as string;
        const x = parseInt(args[1] as string, 10) || 0;
        const y = parseInt(args[2] as string, 10) || 0;

        if (direction === 'to') {
          await browserAutomation.scroll(sessionId, { x, y });
        } else if (direction === 'into-view') {
          const selector = args[1] as string;
          const cssSelector = convertSelector(selector);
          await browserAutomation.scroll(sessionId, { selector: cssSelector });
        } else {
          // Default scroll by direction
          const scrollAmounts: Record<string, { x: number; y: number }> = {
            up: { x: 0, y: -300 },
            down: { x: 0, y: 300 },
            left: { x: -300, y: 0 },
            right: { x: 300, y: 0 },
          };
          const amounts = scrollAmounts[direction] || { x: 0, y: 300 };
          await browserAutomation.scroll(sessionId, amounts);
        }
        output = `Scrolled ${direction || 'down'}`;
        break;
      }

      case 'eval': {
        const script = args[0] as string;
        if (!script) {
          return NextResponse.json(
            { success: false, error: 'Script is required for eval command' },
            { status: 400 }
          );
        }
        // Skip unsupported comments
        if (script.startsWith('// Unsupported:')) {
          output = 'Skipped unsupported command';
          break;
        }
        const result = await browserAutomation.evaluate(sessionId, script);
        output = `Evaluated script: ${JSON.stringify(result)}`;
        break;
      }

      default:
        return NextResponse.json(
          {
            success: false,
            error: `Unknown command: ${command}`,
          },
          { status: 400 }
        );
    }

    return NextResponse.json({
      success: true,
      output,
      screenshot,
      snapshot,
    });
  } catch (error) {
    console.error('Command execution failed:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Command execution failed',
      },
      { status: 500 }
    );
  }
}

/**
 * Convert special selector formats to CSS selectors
 */
function convertSelector(selector: string): string {
  // Already a CSS selector
  if (selector.startsWith('#') ||
      selector.startsWith('.') ||
      selector.startsWith('[') ||
      selector.includes('>>')) {
    return selector;
  }

  // text:content -> text="content"
  if (selector.startsWith('text:')) {
    return `text="${selector.slice(5)}"`;
  }

  // label:content -> Playwright label selector
  if (selector.startsWith('label:')) {
    return `label="${selector.slice(6)}"`;
  }

  // placeholder:content
  if (selector.startsWith('placeholder:')) {
    return `[placeholder="${selector.slice(12)}"]`;
  }

  // role:name -> role selector
  const roleMatch = selector.match(/^(\w+):(.+)$/);
  if (roleMatch) {
    const [, role, name] = roleMatch;
    return `role=${role}[name="${name}"]`;
  }

  // Default: treat as text selector
  if (!selector.includes('[') && !selector.includes('.') && !selector.includes('#')) {
    return `text="${selector}"`;
  }

  return selector;
}
