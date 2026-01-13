/**
 * Server-Sent Events (SSE) utilities for real-time communication
 */

import type {
  SSEEvent,
  SSELogEvent,
  SSEScreenshotEvent,
  SSECompleteEvent,
  LogEntry,
} from "@/types";

/**
 * SSE message encoder for sending events to clients
 */
export class SSEEncoder {
  private encoder: TextEncoder;

  constructor() {
    this.encoder = new TextEncoder();
  }

  /**
   * Encodes an SSE event to a Uint8Array
   * @param event - SSE event to encode
   * @returns Encoded bytes
   */
  encode(event: SSEEvent): Uint8Array {
    const data = JSON.stringify(event);
    const message = `data: ${data}\n\n`;
    return this.encoder.encode(message);
  }

  /**
   * Encodes a named event
   * @param eventName - Event name
   * @param data - Event data
   * @returns Encoded bytes
   */
  encodeNamed(eventName: string, data: unknown): Uint8Array {
    const message = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
    return this.encoder.encode(message);
  }

  /**
   * Encodes a comment (for keep-alive)
   * @param comment - Comment text
   * @returns Encoded bytes
   */
  encodeComment(comment: string): Uint8Array {
    return this.encoder.encode(`: ${comment}\n\n`);
  }

  /**
   * Encodes a retry instruction
   * @param ms - Retry interval in milliseconds
   * @returns Encoded bytes
   */
  encodeRetry(ms: number): Uint8Array {
    return this.encoder.encode(`retry: ${ms}\n\n`);
  }

  /**
   * Encodes an event ID
   * @param id - Event ID
   * @param event - SSE event
   * @returns Encoded bytes
   */
  encodeWithId(id: string, event: SSEEvent): Uint8Array {
    const data = JSON.stringify(event);
    const message = `id: ${id}\ndata: ${data}\n\n`;
    return this.encoder.encode(message);
  }
}

/**
 * SSE message decoder for parsing incoming events
 */
export class SSEDecoder {
  private buffer: string = "";

  /**
   * Decodes SSE data and returns parsed events
   * @param chunk - Raw SSE data chunk
   * @returns Array of parsed SSE events
   */
  decode(chunk: string): SSEEvent[] {
    this.buffer += chunk;
    const events: SSEEvent[] = [];

    // Split on double newlines (event boundaries)
    const parts = this.buffer.split("\n\n");

    // Keep the last incomplete part in the buffer
    this.buffer = parts.pop() || "";

    for (const part of parts) {
      const event = this.parseEvent(part);
      if (event) {
        events.push(event);
      }
    }

    return events;
  }

  /**
   * Parses a single SSE event block
   * @param eventBlock - Raw event block
   * @returns Parsed SSE event or null
   */
  private parseEvent(eventBlock: string): SSEEvent | null {
    const lines = eventBlock.split("\n");
    let data = "";
    let eventType = "";

    for (const line of lines) {
      if (line.startsWith("data: ")) {
        data += line.slice(6);
      } else if (line.startsWith("event: ")) {
        eventType = line.slice(7);
      }
    }

    if (!data) {
      return null;
    }

    try {
      return JSON.parse(data) as SSEEvent;
    } catch {
      return null;
    }
  }

  /**
   * Resets the decoder buffer
   */
  reset(): void {
    this.buffer = "";
  }
}

/**
 * Creates an SSE log event
 * @param level - Log level
 * @param message - Log message
 * @param timestamp - Optional timestamp (defaults to now)
 * @returns SSE log event
 */
export function createLogEvent(
  level: SSELogEvent["level"],
  message: string,
  timestamp?: string
): SSELogEvent {
  return {
    type: "log",
    level,
    message,
    timestamp: timestamp || new Date().toISOString(),
  };
}

/**
 * Creates an info log event
 * @param message - Log message
 * @returns SSE log event
 */
export function createInfoLog(message: string): SSELogEvent {
  return createLogEvent("info", message);
}

/**
 * Creates a warning log event
 * @param message - Log message
 * @returns SSE log event
 */
export function createWarnLog(message: string): SSELogEvent {
  return createLogEvent("warn", message);
}

/**
 * Creates an error log event
 * @param message - Log message
 * @returns SSE log event
 */
export function createErrorLog(message: string): SSELogEvent {
  return createLogEvent("error", message);
}

/**
 * Creates a success log event
 * @param message - Log message
 * @returns SSE log event
 */
export function createSuccessLog(message: string): SSELogEvent {
  return createLogEvent("success", message);
}

/**
 * Creates an SSE screenshot event
 * @param base64Data - Base64 encoded screenshot data
 * @returns SSE screenshot event
 */
export function createScreenshotEvent(base64Data: string): SSEScreenshotEvent {
  return {
    type: "screenshot",
    data: base64Data,
  };
}

/**
 * Creates an SSE completion event for success
 * @returns SSE complete event
 */
export function createSuccessCompleteEvent(): SSECompleteEvent {
  return {
    type: "complete",
    status: "success",
  };
}

/**
 * Creates an SSE completion event for failure
 * @param error - Error message
 * @returns SSE complete event
 */
export function createFailedCompleteEvent(error: string): SSECompleteEvent {
  return {
    type: "complete",
    status: "failed",
    error,
  };
}

/**
 * Converts a LogEntry to an SSE log event
 * @param entry - Log entry
 * @returns SSE log event
 */
export function logEntryToSSE(entry: LogEntry): SSELogEvent {
  return {
    type: "log",
    level: entry.level,
    message: entry.message,
    timestamp: entry.timestamp,
  };
}

/**
 * SSE Stream Writer for writing events to a response stream
 */
export class SSEStreamWriter {
  private encoder: SSEEncoder;
  private controller: ReadableStreamDefaultController<Uint8Array> | null = null;
  private closed: boolean = false;

  constructor() {
    this.encoder = new SSEEncoder();
  }

  /**
   * Creates a ReadableStream for SSE responses
   * @returns ReadableStream
   */
  createStream(): ReadableStream<Uint8Array> {
    return new ReadableStream({
      start: (controller) => {
        this.controller = controller;
        // Send initial retry instruction
        this.sendRetry(3000);
      },
      cancel: () => {
        this.closed = true;
        this.controller = null;
      },
    });
  }

  /**
   * Checks if the stream is still open
   */
  get isOpen(): boolean {
    return !this.closed && this.controller !== null;
  }

  /**
   * Sends an SSE event
   * @param event - SSE event to send
   */
  send(event: SSEEvent): void {
    if (!this.isOpen) {
      return;
    }

    try {
      this.controller!.enqueue(this.encoder.encode(event));
    } catch (error) {
      console.error("Error sending SSE event:", error);
      this.closed = true;
    }
  }

  /**
   * Sends a log event
   * @param level - Log level
   * @param message - Log message
   */
  sendLog(level: SSELogEvent["level"], message: string): void {
    this.send(createLogEvent(level, message));
  }

  /**
   * Sends an info log
   * @param message - Log message
   */
  sendInfo(message: string): void {
    this.sendLog("info", message);
  }

  /**
   * Sends a warning log
   * @param message - Log message
   */
  sendWarn(message: string): void {
    this.sendLog("warn", message);
  }

  /**
   * Sends an error log
   * @param message - Log message
   */
  sendError(message: string): void {
    this.sendLog("error", message);
  }

  /**
   * Sends a success log
   * @param message - Log message
   */
  sendSuccess(message: string): void {
    this.sendLog("success", message);
  }

  /**
   * Sends a screenshot event
   * @param base64Data - Base64 encoded image data
   */
  sendScreenshot(base64Data: string): void {
    this.send(createScreenshotEvent(base64Data));
  }

  /**
   * Sends a completion event and closes the stream
   * @param status - Completion status
   * @param error - Optional error message
   */
  sendComplete(status: "success" | "failed", error?: string): void {
    if (status === "success") {
      this.send(createSuccessCompleteEvent());
    } else {
      this.send(createFailedCompleteEvent(error || "Unknown error"));
    }
    this.close();
  }

  /**
   * Sends a retry instruction
   * @param ms - Retry interval in milliseconds
   */
  sendRetry(ms: number): void {
    if (!this.isOpen) {
      return;
    }

    try {
      this.controller!.enqueue(this.encoder.encodeRetry(ms));
    } catch (error) {
      console.error("Error sending retry:", error);
    }
  }

  /**
   * Sends a keep-alive comment
   */
  sendKeepAlive(): void {
    if (!this.isOpen) {
      return;
    }

    try {
      this.controller!.enqueue(this.encoder.encodeComment("keep-alive"));
    } catch (error) {
      console.error("Error sending keep-alive:", error);
    }
  }

  /**
   * Closes the stream
   */
  close(): void {
    if (this.closed) {
      return;
    }

    this.closed = true;
    if (this.controller) {
      try {
        this.controller.close();
      } catch (error) {
        // Stream may already be closed
      }
      this.controller = null;
    }
  }
}

/**
 * Creates an SSE Response with proper headers
 * @param stream - ReadableStream to use as body
 * @returns Response object
 */
export function createSSEResponse(stream: ReadableStream<Uint8Array>): Response {
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

/**
 * Helper to create a complete SSE response setup
 * @returns Object with stream writer and response
 */
export function createSSEEndpoint(): {
  writer: SSEStreamWriter;
  response: Response;
} {
  const writer = new SSEStreamWriter();
  const stream = writer.createStream();
  const response = createSSEResponse(stream);

  return { writer, response };
}

/**
 * Async iterator for SSE events from a fetch response
 * @param response - Fetch response
 * @yields SSE events
 */
export async function* iterateSSEEvents(
  response: Response
): AsyncGenerator<SSEEvent, void, unknown> {
  if (!response.body) {
    return;
  }

  const reader = response.body.getReader();
  const decoder = new SSEDecoder();
  const textDecoder = new TextDecoder();

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      const chunk = textDecoder.decode(value, { stream: true });
      const events = decoder.decode(chunk);

      for (const event of events) {
        yield event;
      }
    }
  } finally {
    reader.releaseLock();
    decoder.reset();
  }
}

/**
 * Processes SSE events from a response with callbacks
 * @param response - Fetch response
 * @param callbacks - Event callbacks
 */
export async function processSSEEvents(
  response: Response,
  callbacks: {
    onLog?: (event: SSELogEvent) => void;
    onScreenshot?: (event: SSEScreenshotEvent) => void;
    onComplete?: (event: SSECompleteEvent) => void;
    onError?: (error: Error) => void;
  }
): Promise<void> {
  try {
    for await (const event of iterateSSEEvents(response)) {
      switch (event.type) {
        case "log":
          callbacks.onLog?.(event);
          break;
        case "screenshot":
          callbacks.onScreenshot?.(event);
          break;
        case "complete":
          callbacks.onComplete?.(event);
          break;
      }
    }
  } catch (error) {
    callbacks.onError?.(error instanceof Error ? error : new Error(String(error)));
  }
}
