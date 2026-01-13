/**
 * Browser automation wrapper using Playwright
 */

import {
  chromium,
  firefox,
  webkit,
  Browser,
  BrowserContext,
  Page,
  BrowserType,
  ElementHandle,
} from "playwright";
import type {
  BrowserSessionOptions,
  PageSnapshot,
  SnapshotElement,
} from "@/types";
import { generateId } from "./utils";

/**
 * Logger interface for browser automation
 */
export interface BrowserLogger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
  success(message: string): void;
}

/**
 * Default console logger
 */
const defaultLogger: BrowserLogger = {
  info: (msg) => console.log(`[INFO] ${msg}`),
  warn: (msg) => console.warn(`[WARN] ${msg}`),
  error: (msg) => console.error(`[ERROR] ${msg}`),
  success: (msg) => console.log(`[SUCCESS] ${msg}`),
};

/**
 * Browser session state
 */
interface BrowserSession {
  id: string;
  browser: Browser;
  context: BrowserContext;
  page: Page;
  options: BrowserSessionOptions;
  createdAt: Date;
}

/**
 * Click options
 */
export interface ClickOptions {
  button?: "left" | "right" | "middle";
  clickCount?: number;
  delay?: number;
  force?: boolean;
  modifiers?: Array<"Alt" | "Control" | "Meta" | "Shift">;
  position?: { x: number; y: number };
  timeout?: number;
}

/**
 * Fill options
 */
export interface FillOptions {
  force?: boolean;
  timeout?: number;
  noWaitAfter?: boolean;
}

/**
 * Select options
 */
export interface SelectOptions {
  timeout?: number;
  force?: boolean;
}

/**
 * Screenshot options
 */
export interface ScreenshotOptions {
  fullPage?: boolean;
  type?: "png" | "jpeg";
  quality?: number;
  path?: string;
  clip?: { x: number; y: number; width: number; height: number };
}

/**
 * Wait for selector options
 */
export interface WaitForSelectorOptions {
  state?: "attached" | "detached" | "visible" | "hidden";
  timeout?: number;
  strict?: boolean;
}

/**
 * Browser automation wrapper class
 */
export class BrowserAutomation {
  private sessions: Map<string, BrowserSession> = new Map();
  private logger: BrowserLogger;

  constructor(logger: BrowserLogger = defaultLogger) {
    this.logger = logger;
  }

  /**
   * Gets the browser type instance
   */
  private getBrowserType(
    browserType: BrowserSessionOptions["browserType"]
  ): BrowserType {
    switch (browserType) {
      case "firefox":
        return firefox;
      case "webkit":
        return webkit;
      case "chromium":
      default:
        return chromium;
    }
  }

  /**
   * Creates a new browser session
   * @param options - Browser session options
   * @returns Session ID
   */
  async createSession(
    options: BrowserSessionOptions = { browserType: "chromium", headless: true }
  ): Promise<string> {
    const sessionId = generateId("session");
    this.logger.info(
      `Creating ${options.browserType} session (headless: ${options.headless})`
    );

    try {
      const browserType = this.getBrowserType(options.browserType);

      const browser = await browserType.launch({
        headless: options.headless,
      });

      const context = await browser.newContext({
        viewport: { width: 1280, height: 720 },
        userAgent:
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      });

      const page = await context.newPage();

      // Set up error handling
      page.on("pageerror", (error) => {
        this.logger.warn(`Page error: ${error.message}`);
      });

      page.on("console", (msg) => {
        if (msg.type() === "error") {
          this.logger.warn(`Console error: ${msg.text()}`);
        }
      });

      const session: BrowserSession = {
        id: sessionId,
        browser,
        context,
        page,
        options,
        createdAt: new Date(),
      };

      this.sessions.set(sessionId, session);
      this.logger.success(`Session created: ${sessionId}`);

      return sessionId;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to create session: ${message}`);
      throw new Error(`Failed to create browser session: ${message}`);
    }
  }

  /**
   * Closes a browser session
   * @param sessionId - Session ID to close
   */
  async closeSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);

    if (!session) {
      this.logger.warn(`Session not found: ${sessionId}`);
      return;
    }

    try {
      this.logger.info(`Closing session: ${sessionId}`);
      await session.context.close();
      await session.browser.close();
      this.sessions.delete(sessionId);
      this.logger.success(`Session closed: ${sessionId}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to close session: ${message}`);
      throw new Error(`Failed to close session: ${message}`);
    }
  }

  /**
   * Closes all active sessions
   */
  async closeAllSessions(): Promise<void> {
    this.logger.info(`Closing all sessions (${this.sessions.size} active)`);

    const closePromises = Array.from(this.sessions.keys()).map((sessionId) =>
      this.closeSession(sessionId).catch((error) => {
        this.logger.error(`Error closing session ${sessionId}: ${error}`);
      })
    );

    await Promise.all(closePromises);
    this.logger.success("All sessions closed");
  }

  /**
   * Gets a session by ID
   */
  private getSession(sessionId: string): BrowserSession {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }
    return session;
  }

  /**
   * Gets the page from a session
   */
  getPage(sessionId: string): Page {
    return this.getSession(sessionId).page;
  }

  /**
   * Navigates to a URL
   * @param sessionId - Session ID
   * @param url - URL to navigate to
   * @param options - Navigation options
   */
  async navigate(
    sessionId: string,
    url: string,
    options?: {
      timeout?: number;
      waitUntil?: "load" | "domcontentloaded" | "networkidle" | "commit";
    }
  ): Promise<void> {
    const session = this.getSession(sessionId);
    this.logger.info(`Navigating to: ${url}`);

    try {
      await session.page.goto(url, {
        timeout: options?.timeout ?? 30000,
        waitUntil: options?.waitUntil ?? "load",
      });
      this.logger.success(`Navigation complete: ${url}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Navigation failed: ${message}`);
      throw new Error(`Navigation failed: ${message}`);
    }
  }

  /**
   * Clicks on an element
   * @param sessionId - Session ID
   * @param selector - CSS selector
   * @param options - Click options
   */
  async click(
    sessionId: string,
    selector: string,
    options?: ClickOptions
  ): Promise<void> {
    const session = this.getSession(sessionId);
    this.logger.info(`Clicking: ${selector}`);

    try {
      await session.page.click(selector, {
        button: options?.button ?? "left",
        clickCount: options?.clickCount ?? 1,
        delay: options?.delay,
        force: options?.force ?? false,
        modifiers: options?.modifiers,
        position: options?.position,
        timeout: options?.timeout ?? 30000,
      });
      this.logger.success(`Click complete: ${selector}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Click failed: ${message}`);
      throw new Error(`Click failed on "${selector}": ${message}`);
    }
  }

  /**
   * Fills a form field
   * @param sessionId - Session ID
   * @param selector - CSS selector
   * @param value - Value to fill
   * @param options - Fill options
   */
  async fill(
    sessionId: string,
    selector: string,
    value: string,
    options?: FillOptions
  ): Promise<void> {
    const session = this.getSession(sessionId);
    this.logger.info(`Filling ${selector} with value`);

    try {
      await session.page.fill(selector, value, {
        force: options?.force ?? false,
        timeout: options?.timeout ?? 30000,
        noWaitAfter: options?.noWaitAfter ?? false,
      });
      this.logger.success(`Fill complete: ${selector}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Fill failed: ${message}`);
      throw new Error(`Fill failed on "${selector}": ${message}`);
    }
  }

  /**
   * Selects an option from a dropdown
   * @param sessionId - Session ID
   * @param selector - CSS selector
   * @param values - Value(s) to select
   * @param options - Select options
   */
  async select(
    sessionId: string,
    selector: string,
    values: string | string[],
    options?: SelectOptions
  ): Promise<string[]> {
    const session = this.getSession(sessionId);
    const valueArray = Array.isArray(values) ? values : [values];
    this.logger.info(`Selecting "${valueArray.join(", ")}" in ${selector}`);

    try {
      const selected = await session.page.selectOption(selector, values, {
        timeout: options?.timeout ?? 30000,
        force: options?.force ?? false,
      });
      this.logger.success(`Select complete: ${selector}`);
      return selected;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Select failed: ${message}`);
      throw new Error(`Select failed on "${selector}": ${message}`);
    }
  }

  /**
   * Hovers over an element
   * @param sessionId - Session ID
   * @param selector - CSS selector
   * @param options - Hover options
   */
  async hover(
    sessionId: string,
    selector: string,
    options?: {
      position?: { x: number; y: number };
      timeout?: number;
      force?: boolean;
    }
  ): Promise<void> {
    const session = this.getSession(sessionId);
    this.logger.info(`Hovering: ${selector}`);

    try {
      await session.page.hover(selector, {
        position: options?.position,
        timeout: options?.timeout ?? 30000,
        force: options?.force ?? false,
      });
      this.logger.success(`Hover complete: ${selector}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Hover failed: ${message}`);
      throw new Error(`Hover failed on "${selector}": ${message}`);
    }
  }

  /**
   * Takes a snapshot of the page accessibility tree
   * @param sessionId - Session ID
   * @returns Page snapshot
   */
  async snapshot(sessionId: string): Promise<PageSnapshot> {
    const session = this.getSession(sessionId);
    this.logger.info("Taking page snapshot");

    try {
      const [url, title] = await Promise.all([
        session.page.url(),
        session.page.title(),
      ]);

      // Get interactive elements
      const elements = await session.page.evaluate(() => {
        const interactiveSelectors = [
          "a",
          "button",
          "input",
          "select",
          "textarea",
          '[role="button"]',
          '[role="link"]',
          '[role="textbox"]',
          '[role="checkbox"]',
          '[role="radio"]',
          '[role="combobox"]',
          '[onclick]',
          '[tabindex]',
        ];

        const allElements = document.querySelectorAll(
          interactiveSelectors.join(", ")
        );
        const result: Array<{
          ref: string;
          tag: string;
          text?: string;
          attributes: Record<string, string>;
        }> = [];

        let refCounter = 0;
        allElements.forEach((el) => {
          const htmlEl = el as HTMLElement;
          if (htmlEl.offsetParent === null && htmlEl.style.display !== "none") {
            return; // Skip hidden elements
          }

          const attributes: Record<string, string> = {};
          for (const attr of Array.from(el.attributes)) {
            if (
              ["id", "class", "name", "type", "href", "value", "role", "aria-label"].includes(
                attr.name
              )
            ) {
              attributes[attr.name] = attr.value;
            }
          }

          result.push({
            ref: `ref_${refCounter++}`,
            tag: el.tagName.toLowerCase(),
            text: htmlEl.innerText?.slice(0, 100)?.trim() || undefined,
            attributes,
          });
        });

        return result;
      });

      const snapshot: PageSnapshot = {
        url,
        title,
        elements: elements as SnapshotElement[],
      };

      this.logger.success(
        `Snapshot complete: ${elements.length} elements found`
      );
      return snapshot;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Snapshot failed: ${message}`);
      throw new Error(`Snapshot failed: ${message}`);
    }
  }

  /**
   * Takes a screenshot of the page
   * @param sessionId - Session ID
   * @param options - Screenshot options
   * @returns Base64 encoded screenshot
   */
  async screenshot(
    sessionId: string,
    options?: ScreenshotOptions
  ): Promise<string> {
    const session = this.getSession(sessionId);
    this.logger.info("Taking screenshot");

    try {
      const buffer = await session.page.screenshot({
        fullPage: options?.fullPage ?? false,
        type: options?.type ?? "png",
        quality: options?.type === "jpeg" ? options?.quality ?? 80 : undefined,
        path: options?.path,
        clip: options?.clip,
      });

      const base64 = buffer.toString("base64");
      this.logger.success("Screenshot captured");

      return base64;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Screenshot failed: ${message}`);
      throw new Error(`Screenshot failed: ${message}`);
    }
  }

  /**
   * Waits for a selector to appear
   * @param sessionId - Session ID
   * @param selector - CSS selector
   * @param options - Wait options
   */
  async waitForSelector(
    sessionId: string,
    selector: string,
    options?: WaitForSelectorOptions
  ): Promise<ElementHandle | null> {
    const session = this.getSession(sessionId);
    this.logger.info(`Waiting for: ${selector}`);

    try {
      const element = await session.page.waitForSelector(selector, {
        state: options?.state ?? "visible",
        timeout: options?.timeout ?? 30000,
        strict: options?.strict ?? false,
      });
      this.logger.success(`Element found: ${selector}`);
      return element;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Wait failed: ${message}`);
      throw new Error(`Wait for selector failed "${selector}": ${message}`);
    }
  }

  /**
   * Waits for navigation to complete
   * @param sessionId - Session ID
   * @param options - Wait options
   */
  async waitForNavigation(
    sessionId: string,
    options?: {
      timeout?: number;
      waitUntil?: "load" | "domcontentloaded" | "networkidle";
    }
  ): Promise<void> {
    const session = this.getSession(sessionId);
    this.logger.info("Waiting for navigation");

    try {
      await session.page.waitForLoadState(options?.waitUntil ?? "load", {
        timeout: options?.timeout ?? 30000,
      });
      this.logger.success("Navigation complete");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Wait for navigation failed: ${message}`);
      throw new Error(`Wait for navigation failed: ${message}`);
    }
  }

  /**
   * Waits for a specified amount of time
   * @param sessionId - Session ID
   * @param ms - Milliseconds to wait
   */
  async wait(sessionId: string, ms: number): Promise<void> {
    const session = this.getSession(sessionId);
    this.logger.info(`Waiting ${ms}ms`);

    await session.page.waitForTimeout(ms);
    this.logger.success(`Wait complete`);
  }

  /**
   * Evaluates JavaScript in the page context
   * @param sessionId - Session ID
   * @param script - JavaScript code to evaluate
   * @param args - Arguments to pass to the script
   * @returns Result of the evaluation
   */
  async evaluate<T>(
    sessionId: string,
    script: string | ((...args: unknown[]) => T),
    ...args: unknown[]
  ): Promise<T> {
    const session = this.getSession(sessionId);
    this.logger.info("Evaluating script");

    try {
      const result = await session.page.evaluate(script as never, ...args);
      this.logger.success("Script evaluation complete");
      return result as T;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Evaluation failed: ${message}`);
      throw new Error(`Script evaluation failed: ${message}`);
    }
  }

  /**
   * Types text into an element (with keyboard simulation)
   * @param sessionId - Session ID
   * @param selector - CSS selector
   * @param text - Text to type
   * @param options - Type options
   */
  async type(
    sessionId: string,
    selector: string,
    text: string,
    options?: { delay?: number; timeout?: number }
  ): Promise<void> {
    const session = this.getSession(sessionId);
    this.logger.info(`Typing into: ${selector}`);

    try {
      await session.page.type(selector, text, {
        delay: options?.delay ?? 0,
        timeout: options?.timeout ?? 30000,
      });
      this.logger.success(`Type complete: ${selector}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Type failed: ${message}`);
      throw new Error(`Type failed on "${selector}": ${message}`);
    }
  }

  /**
   * Presses a keyboard key
   * @param sessionId - Session ID
   * @param key - Key to press
   */
  async pressKey(sessionId: string, key: string): Promise<void> {
    const session = this.getSession(sessionId);
    this.logger.info(`Pressing key: ${key}`);

    try {
      await session.page.keyboard.press(key);
      this.logger.success(`Key pressed: ${key}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Key press failed: ${message}`);
      throw new Error(`Key press failed: ${message}`);
    }
  }

  /**
   * Scrolls the page
   * @param sessionId - Session ID
   * @param options - Scroll options
   */
  async scroll(
    sessionId: string,
    options: { x?: number; y?: number; selector?: string }
  ): Promise<void> {
    const session = this.getSession(sessionId);
    this.logger.info(
      `Scrolling: ${options.selector || `x:${options.x}, y:${options.y}`}`
    );

    try {
      if (options.selector) {
        await session.page.locator(options.selector).scrollIntoViewIfNeeded();
      } else {
        await session.page.evaluate(
          ({ x, y }) => {
            window.scrollBy(x || 0, y || 0);
          },
          { x: options.x, y: options.y }
        );
      }
      this.logger.success("Scroll complete");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Scroll failed: ${message}`);
      throw new Error(`Scroll failed: ${message}`);
    }
  }

  /**
   * Gets the current URL
   * @param sessionId - Session ID
   * @returns Current URL
   */
  async getCurrentUrl(sessionId: string): Promise<string> {
    const session = this.getSession(sessionId);
    return session.page.url();
  }

  /**
   * Gets the page title
   * @param sessionId - Session ID
   * @returns Page title
   */
  async getTitle(sessionId: string): Promise<string> {
    const session = this.getSession(sessionId);
    return session.page.title();
  }

  /**
   * Gets text content of an element
   * @param sessionId - Session ID
   * @param selector - CSS selector
   * @returns Text content
   */
  async getTextContent(sessionId: string, selector: string): Promise<string | null> {
    const session = this.getSession(sessionId);
    return session.page.textContent(selector);
  }

  /**
   * Gets an attribute value
   * @param sessionId - Session ID
   * @param selector - CSS selector
   * @param attribute - Attribute name
   * @returns Attribute value
   */
  async getAttribute(
    sessionId: string,
    selector: string,
    attribute: string
  ): Promise<string | null> {
    const session = this.getSession(sessionId);
    return session.page.getAttribute(selector, attribute);
  }

  /**
   * Checks if an element is visible
   * @param sessionId - Session ID
   * @param selector - CSS selector
   * @returns Whether the element is visible
   */
  async isVisible(sessionId: string, selector: string): Promise<boolean> {
    const session = this.getSession(sessionId);
    return session.page.isVisible(selector);
  }

  /**
   * Checks if an element is enabled
   * @param sessionId - Session ID
   * @param selector - CSS selector
   * @returns Whether the element is enabled
   */
  async isEnabled(sessionId: string, selector: string): Promise<boolean> {
    const session = this.getSession(sessionId);
    return session.page.isEnabled(selector);
  }

  /**
   * Gets the number of active sessions
   * @returns Number of active sessions
   */
  getSessionCount(): number {
    return this.sessions.size;
  }

  /**
   * Gets all session IDs
   * @returns Array of session IDs
   */
  getSessionIds(): string[] {
    return Array.from(this.sessions.keys());
  }

  /**
   * Checks if a session exists
   * @param sessionId - Session ID
   * @returns Whether the session exists
   */
  hasSession(sessionId: string): boolean {
    return this.sessions.has(sessionId);
  }

  /**
   * Gets session info
   * @param sessionId - Session ID
   * @returns Session info
   */
  getSessionInfo(
    sessionId: string
  ): { id: string; options: BrowserSessionOptions; createdAt: Date } | null {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return null;
    }

    return {
      id: session.id,
      options: session.options,
      createdAt: session.createdAt,
    };
  }

  /**
   * Sets a custom logger
   * @param logger - Logger implementation
   */
  setLogger(logger: BrowserLogger): void {
    this.logger = logger;
  }
}

// Export a singleton instance
export const browserAutomation = new BrowserAutomation();

// Export default class for custom instances
export default BrowserAutomation;
