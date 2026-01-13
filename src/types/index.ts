import { Session, Script, Execution, Schedule, Recording } from "@prisma/client";

// Re-export Prisma types
export type { Session, Script, Execution, Schedule, Recording };

// Re-export OpenRouter types
export * from "./openrouter";

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// Session types
export interface CreateSessionInput {
  name: string;
  description?: string;
  browserType?: "chromium" | "firefox" | "webkit";
  headless?: boolean;
}

export interface UpdateSessionInput {
  name?: string;
  description?: string;
  browserType?: "chromium" | "firefox" | "webkit";
  headless?: boolean;
}

// Script types
export interface CreateScriptInput {
  name: string;
  description?: string;
  code: string;
  sessionId: string;
}

export interface UpdateScriptInput {
  name?: string;
  description?: string;
  code?: string;
}

// Execution types
export type ExecutionStatus = "pending" | "running" | "completed" | "failed";

export interface ExecuteScriptInput {
  scriptId: string;
  sessionId: string;
}

export interface LogEntry {
  timestamp: string;
  level: "info" | "warn" | "error" | "success";
  message: string;
}

// Schedule types
export interface CreateScheduleInput {
  cronExpr: string;
  sessionId: string;
  scriptId: string;
  enabled?: boolean;
}

// Recording types
export interface RecordedAction {
  type: "click" | "fill" | "select" | "navigate" | "hover" | "scroll";
  selector?: string;
  value?: string;
  url?: string;
  timestamp: number;
}

export interface CreateRecordingInput {
  name: string;
  actions: RecordedAction[];
}

// SSE Event types
export interface SSELogEvent {
  type: "log";
  level: "info" | "warn" | "error" | "success";
  message: string;
  timestamp: string;
}

export interface SSEScreenshotEvent {
  type: "screenshot";
  data: string; // base64
}

export interface SSECompleteEvent {
  type: "complete";
  status: "success" | "failed";
  error?: string;
}

export type SSEEvent = SSELogEvent | SSEScreenshotEvent | SSECompleteEvent;

// Browser automation types
export interface BrowserSessionOptions {
  browserType: "chromium" | "firefox" | "webkit";
  headless: boolean;
}

export interface PageSnapshot {
  url: string;
  title: string;
  elements: SnapshotElement[];
}

export interface SnapshotElement {
  ref: string;
  tag: string;
  text?: string;
  attributes: Record<string, string>;
}
