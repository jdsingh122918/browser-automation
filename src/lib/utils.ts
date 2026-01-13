/**
 * Utility functions for the browser automation application
 */

/**
 * Formats a date to a human-readable string
 * @param date - Date to format
 * @param includeTime - Whether to include time in the output
 * @returns Formatted date string
 */
export function formatDate(date: Date | string, includeTime = true): string {
  const d = typeof date === "string" ? new Date(date) : date;

  if (isNaN(d.getTime())) {
    return "Invalid date";
  }

  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "numeric",
  };

  if (includeTime) {
    options.hour = "2-digit";
    options.minute = "2-digit";
    options.second = "2-digit";
  }

  return d.toLocaleString("en-US", options);
}

/**
 * Formats a date to ISO string without milliseconds
 * @param date - Date to format
 * @returns ISO formatted string
 */
export function formatISODate(date: Date = new Date()): string {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

/**
 * Formats duration in milliseconds to human-readable string
 * @param ms - Duration in milliseconds
 * @returns Human-readable duration string
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${ms}ms`;
  }

  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  }

  if (minutes > 0) {
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  }

  return `${seconds}s`;
}

/**
 * Generates a unique ID using crypto
 * @param prefix - Optional prefix for the ID
 * @returns Unique ID string
 */
export function generateId(prefix = ""): string {
  const timestamp = Date.now().toString(36);
  const randomPart = Math.random().toString(36).substring(2, 10);
  const id = `${timestamp}-${randomPart}`;
  return prefix ? `${prefix}_${id}` : id;
}

/**
 * Generates a UUID v4
 * @returns UUID string
 */
export function generateUUID(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Cron field descriptions for parsing
 */
const CRON_FIELDS = ["minute", "hour", "day", "month", "weekday"] as const;

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * Parses a cron expression and returns a human-readable description
 * @param cronExpr - Cron expression (5 fields: minute hour day month weekday)
 * @returns Human-readable description
 */
export function parseCronExpression(cronExpr: string): string {
  const parts = cronExpr.trim().split(/\s+/);

  if (parts.length < 5) {
    return "Invalid cron expression";
  }

  const [minute, hour, day, month, weekday] = parts;

  // Handle common patterns
  if (cronExpr === "* * * * *") {
    return "Every minute";
  }

  if (minute !== "*" && hour === "*" && day === "*" && month === "*" && weekday === "*") {
    return `Every hour at minute ${minute}`;
  }

  if (minute !== "*" && hour !== "*" && day === "*" && month === "*" && weekday === "*") {
    return `Daily at ${formatCronTime(hour, minute)}`;
  }

  if (minute !== "*" && hour !== "*" && day === "*" && month === "*" && weekday !== "*") {
    const weekdayName = parseWeekday(weekday);
    return `Every ${weekdayName} at ${formatCronTime(hour, minute)}`;
  }

  if (minute !== "*" && hour !== "*" && day !== "*" && month === "*" && weekday === "*") {
    return `Monthly on day ${day} at ${formatCronTime(hour, minute)}`;
  }

  if (minute !== "*" && hour !== "*" && day !== "*" && month !== "*" && weekday === "*") {
    const monthName = parseMonth(month);
    return `Annually on ${monthName} ${day} at ${formatCronTime(hour, minute)}`;
  }

  // Handle step expressions
  if (minute.startsWith("*/")) {
    const step = minute.substring(2);
    return `Every ${step} minutes`;
  }

  if (hour.startsWith("*/")) {
    const step = hour.substring(2);
    return `Every ${step} hours`;
  }

  // Default to showing the cron parts
  return buildCronDescription(minute, hour, day, month, weekday);
}

/**
 * Formats cron time fields to readable time
 */
function formatCronTime(hour: string, minute: string): string {
  const h = parseInt(hour, 10);
  const m = parseInt(minute, 10);

  if (isNaN(h) || isNaN(m)) {
    return `${hour}:${minute}`;
  }

  const period = h >= 12 ? "PM" : "AM";
  const displayHour = h === 0 ? 12 : h > 12 ? h - 12 : h;
  const displayMinute = m.toString().padStart(2, "0");

  return `${displayHour}:${displayMinute} ${period}`;
}

/**
 * Parses weekday field to readable name
 */
function parseWeekday(weekday: string): string {
  if (weekday === "*") return "day";

  const num = parseInt(weekday, 10);
  if (!isNaN(num) && num >= 0 && num <= 6) {
    return WEEKDAYS[num];
  }

  // Handle ranges and lists
  if (weekday.includes(",")) {
    const days = weekday.split(",").map((d) => WEEKDAYS[parseInt(d, 10)] || d);
    return days.join(", ");
  }

  if (weekday.includes("-")) {
    const [start, end] = weekday.split("-").map((d) => parseInt(d, 10));
    return `${WEEKDAYS[start]} to ${WEEKDAYS[end]}`;
  }

  return weekday;
}

/**
 * Parses month field to readable name
 */
function parseMonth(month: string): string {
  if (month === "*") return "every month";

  const num = parseInt(month, 10);
  if (!isNaN(num) && num >= 1 && num <= 12) {
    return MONTHS[num - 1];
  }

  return month;
}

/**
 * Builds a description from cron fields
 */
function buildCronDescription(
  minute: string,
  hour: string,
  day: string,
  month: string,
  weekday: string
): string {
  const parts: string[] = [];

  if (minute !== "*") {
    parts.push(`at minute ${minute}`);
  }

  if (hour !== "*") {
    parts.push(`at hour ${hour}`);
  }

  if (day !== "*") {
    parts.push(`on day ${day}`);
  }

  if (month !== "*") {
    parts.push(`in ${parseMonth(month)}`);
  }

  if (weekday !== "*") {
    parts.push(`on ${parseWeekday(weekday)}`);
  }

  return parts.length > 0 ? parts.join(", ") : "Custom schedule";
}

/**
 * Validates a cron expression
 * @param cronExpr - Cron expression to validate
 * @returns Whether the expression is valid
 */
export function isValidCronExpression(cronExpr: string): boolean {
  const parts = cronExpr.trim().split(/\s+/);

  if (parts.length < 5 || parts.length > 6) {
    return false;
  }

  const patterns = [
    /^(\*|([0-5]?\d)([-,/]([0-5]?\d))*)$/, // minute (0-59)
    /^(\*|([01]?\d|2[0-3])([-,/]([01]?\d|2[0-3]))*)$/, // hour (0-23)
    /^(\*|([1-9]|[12]\d|3[01])([-,/]([1-9]|[12]\d|3[01]))*)$/, // day (1-31)
    /^(\*|([1-9]|1[0-2])([-,/]([1-9]|1[0-2]))*)$/, // month (1-12)
    /^(\*|[0-6]([-,/][0-6])*)$/, // weekday (0-6)
  ];

  // Support step values
  const stepPattern = /^\*\/\d+$/;

  for (let i = 0; i < 5; i++) {
    const part = parts[i];
    if (!patterns[i].test(part) && !stepPattern.test(part)) {
      return false;
    }
  }

  return true;
}

/**
 * Sanitizes user input to prevent XSS and injection attacks
 * @param input - User input string
 * @returns Sanitized string
 */
export function sanitizeInput(input: string): string {
  if (typeof input !== "string") {
    return "";
  }

  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .replace(/\//g, "&#x2F;")
    .trim();
}

/**
 * Sanitizes a string for use in HTML attributes
 * @param input - Input string
 * @returns Sanitized string safe for HTML attributes
 */
export function sanitizeAttribute(input: string): string {
  if (typeof input !== "string") {
    return "";
  }

  return input
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
}

/**
 * Sanitizes a CSS selector
 * @param selector - CSS selector string
 * @returns Sanitized selector
 */
export function sanitizeSelector(selector: string): string {
  if (typeof selector !== "string") {
    return "";
  }

  // Remove potentially dangerous patterns
  return selector
    .replace(/javascript:/gi, "")
    .replace(/expression\s*\(/gi, "")
    .replace(/url\s*\(/gi, "")
    .trim();
}

/**
 * Sanitizes a URL
 * @param url - URL string
 * @returns Sanitized URL or empty string if invalid
 */
export function sanitizeUrl(url: string): string {
  if (typeof url !== "string") {
    return "";
  }

  const trimmed = url.trim();

  // Block javascript: and data: URLs
  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    return "";
  }

  try {
    const parsed = new URL(trimmed);
    // Only allow http and https protocols
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return "";
    }
    return parsed.href;
  } catch {
    // If it's a relative URL, allow it
    if (trimmed.startsWith("/") || trimmed.startsWith("./")) {
      return trimmed;
    }
    return "";
  }
}

/**
 * Truncates a string to a maximum length
 * @param str - String to truncate
 * @param maxLength - Maximum length
 * @param suffix - Suffix to add when truncated
 * @returns Truncated string
 */
export function truncate(str: string, maxLength: number, suffix = "..."): string {
  if (typeof str !== "string") {
    return "";
  }

  if (str.length <= maxLength) {
    return str;
  }

  return str.substring(0, maxLength - suffix.length) + suffix;
}

/**
 * Delays execution for a specified number of milliseconds
 * @param ms - Milliseconds to delay
 * @returns Promise that resolves after the delay
 */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retries a function with exponential backoff
 * @param fn - Function to retry
 * @param maxRetries - Maximum number of retries
 * @param baseDelay - Base delay in milliseconds
 * @returns Result of the function
 */
export async function retry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  baseDelay = 1000
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt < maxRetries) {
        const delayMs = baseDelay * Math.pow(2, attempt);
        await delay(delayMs);
      }
    }
  }

  throw lastError;
}

/**
 * Safely parses JSON
 * @param json - JSON string to parse
 * @param fallback - Fallback value if parsing fails
 * @returns Parsed object or fallback
 */
export function safeJsonParse<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
}

/**
 * Creates a debounced function
 * @param fn - Function to debounce
 * @param wait - Wait time in milliseconds
 * @returns Debounced function
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  return (...args: Parameters<T>) => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    timeoutId = setTimeout(() => {
      fn(...args);
      timeoutId = null;
    }, wait);
  };
}

/**
 * Deep clones an object
 * @param obj - Object to clone
 * @returns Cloned object
 */
export function deepClone<T>(obj: T): T {
  if (obj === null || typeof obj !== "object") {
    return obj;
  }

  if (obj instanceof Date) {
    return new Date(obj.getTime()) as unknown as T;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => deepClone(item)) as unknown as T;
  }

  const cloned: Record<string, unknown> = {};
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      cloned[key] = deepClone((obj as Record<string, unknown>)[key]);
    }
  }

  return cloned as T;
}
