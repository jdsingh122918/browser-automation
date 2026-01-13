/**
 * Cron job scheduler for automated script execution
 */

import cron, { ScheduledTask } from "node-cron";

import { generateId, parseCronExpression, isValidCronExpression } from "./utils";

/**
 * Cron schedule options
 */
interface CronScheduleOptions {
  scheduled?: boolean;
  timezone?: string;
  recoverMissedExecutions?: boolean;
  name?: string;
  runOnInit?: boolean;
}

/**
 * Job execution callback type
 */
export type JobCallback = (jobId: string) => Promise<void> | void;

/**
 * Job status
 */
export type JobStatus = "active" | "paused" | "completed" | "failed";

/**
 * Job information
 */
export interface ScheduledJob {
  id: string;
  name: string;
  cronExpr: string;
  description: string;
  callback: JobCallback;
  task: ScheduledTask;
  status: JobStatus;
  lastRun: Date | null;
  nextRun: Date | null;
  runCount: number;
  errorCount: number;
  lastError: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Job configuration options
 */
export interface JobConfig {
  name: string;
  cronExpr: string;
  callback: JobCallback;
  description?: string;
  metadata?: Record<string, unknown>;
  timezone?: string;
  runOnInit?: boolean;
  enabled?: boolean;
}

/**
 * Job list filter options
 */
export interface JobListOptions {
  status?: JobStatus;
  sortBy?: "name" | "createdAt" | "lastRun" | "nextRun";
  sortOrder?: "asc" | "desc";
}

/**
 * Scheduler logger interface
 */
export interface SchedulerLogger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
  success(message: string): void;
}

/**
 * Default console logger
 */
const defaultLogger: SchedulerLogger = {
  info: (msg) => console.log(`[SCHEDULER] ${msg}`),
  warn: (msg) => console.warn(`[SCHEDULER] ${msg}`),
  error: (msg) => console.error(`[SCHEDULER] ${msg}`),
  success: (msg) => console.log(`[SCHEDULER] ${msg}`),
};

/**
 * Cron job scheduler class
 */
export class Scheduler {
  private jobs: Map<string, ScheduledJob> = new Map();
  private logger: SchedulerLogger;
  private defaultTimezone: string;

  constructor(
    logger: SchedulerLogger = defaultLogger,
    defaultTimezone: string = "UTC"
  ) {
    this.logger = logger;
    this.defaultTimezone = defaultTimezone;
  }

  /**
   * Calculates the next run time for a cron expression
   * @param cronExpr - Cron expression
   * @returns Next run date or null
   */
  private calculateNextRun(cronExpr: string): Date | null {
    try {
      // Parse cron expression to find next execution time
      const parts = cronExpr.trim().split(/\s+/);
      if (parts.length < 5) return null;

      const now = new Date();
      const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;

      // Simple calculation for common patterns
      const nextRun = new Date(now);

      // Handle simple minute-only patterns
      if (minute !== "*" && hour === "*") {
        const targetMinute = parseInt(minute, 10);
        if (nextRun.getMinutes() >= targetMinute) {
          nextRun.setHours(nextRun.getHours() + 1);
        }
        nextRun.setMinutes(targetMinute);
        nextRun.setSeconds(0);
        nextRun.setMilliseconds(0);
        return nextRun;
      }

      // Handle daily patterns
      if (minute !== "*" && hour !== "*" && dayOfMonth === "*" && dayOfWeek === "*") {
        const targetMinute = parseInt(minute, 10);
        const targetHour = parseInt(hour, 10);

        nextRun.setHours(targetHour, targetMinute, 0, 0);

        if (nextRun <= now) {
          nextRun.setDate(nextRun.getDate() + 1);
        }

        return nextRun;
      }

      // Handle step patterns for minutes
      if (minute.startsWith("*/")) {
        const step = parseInt(minute.substring(2), 10);
        const currentMinute = now.getMinutes();
        const nextMinute = Math.ceil((currentMinute + 1) / step) * step;

        if (nextMinute >= 60) {
          nextRun.setHours(nextRun.getHours() + 1);
          nextRun.setMinutes(0);
        } else {
          nextRun.setMinutes(nextMinute);
        }
        nextRun.setSeconds(0);
        nextRun.setMilliseconds(0);
        return nextRun;
      }

      // For complex patterns, return approximate next minute
      nextRun.setMinutes(nextRun.getMinutes() + 1);
      nextRun.setSeconds(0);
      nextRun.setMilliseconds(0);
      return nextRun;
    } catch {
      return null;
    }
  }

  /**
   * Schedules a new job
   * @param config - Job configuration
   * @returns Job ID
   */
  scheduleJob(config: JobConfig): string {
    // Validate cron expression
    if (!isValidCronExpression(config.cronExpr)) {
      throw new Error(`Invalid cron expression: ${config.cronExpr}`);
    }

    const jobId = generateId("job");
    const now = new Date();

    this.logger.info(
      `Scheduling job "${config.name}" with expression: ${config.cronExpr}`
    );

    // Wrap callback with error handling and tracking
    const wrappedCallback = async () => {
      const job = this.jobs.get(jobId);
      if (!job) return;

      job.lastRun = new Date();
      job.runCount++;
      job.updatedAt = new Date();
      job.nextRun = this.calculateNextRun(job.cronExpr);

      this.logger.info(`Executing job "${job.name}" (${jobId})`);

      try {
        await config.callback(jobId);
        this.logger.success(`Job "${job.name}" completed successfully`);
      } catch (error) {
        job.errorCount++;
        job.lastError =
          error instanceof Error ? error.message : String(error);
        this.logger.error(
          `Job "${job.name}" failed: ${job.lastError}`
        );
      }
    };

    // Create the cron task
    const scheduleOptions: CronScheduleOptions = {
      scheduled: config.enabled !== false,
      timezone: config.timezone || this.defaultTimezone,
    };
    const task = cron.schedule(config.cronExpr, wrappedCallback, scheduleOptions);

    const job: ScheduledJob = {
      id: jobId,
      name: config.name,
      cronExpr: config.cronExpr,
      description: config.description || parseCronExpression(config.cronExpr),
      callback: config.callback,
      task,
      status: config.enabled !== false ? "active" : "paused",
      lastRun: null,
      nextRun: this.calculateNextRun(config.cronExpr),
      runCount: 0,
      errorCount: 0,
      lastError: null,
      metadata: config.metadata || {},
      createdAt: now,
      updatedAt: now,
    };

    this.jobs.set(jobId, job);
    this.logger.success(
      `Job scheduled: ${jobId} (${parseCronExpression(config.cronExpr)})`
    );

    // Run immediately if requested
    if (config.runOnInit) {
      this.logger.info(`Running job "${config.name}" immediately (runOnInit)`);
      wrappedCallback().catch((error) => {
        this.logger.error(`Initial run failed: ${error}`);
      });
    }

    return jobId;
  }

  /**
   * Cancels a scheduled job
   * @param jobId - Job ID to cancel
   * @returns Whether the job was found and cancelled
   */
  cancelJob(jobId: string): boolean {
    const job = this.jobs.get(jobId);

    if (!job) {
      this.logger.warn(`Job not found: ${jobId}`);
      return false;
    }

    this.logger.info(`Cancelling job: ${job.name} (${jobId})`);

    job.task.stop();
    this.jobs.delete(jobId);

    this.logger.success(`Job cancelled: ${jobId}`);
    return true;
  }

  /**
   * Pauses a scheduled job
   * @param jobId - Job ID to pause
   * @returns Whether the job was found and paused
   */
  pauseJob(jobId: string): boolean {
    const job = this.jobs.get(jobId);

    if (!job) {
      this.logger.warn(`Job not found: ${jobId}`);
      return false;
    }

    if (job.status === "paused") {
      this.logger.info(`Job already paused: ${jobId}`);
      return true;
    }

    job.task.stop();
    job.status = "paused";
    job.updatedAt = new Date();

    this.logger.success(`Job paused: ${job.name} (${jobId})`);
    return true;
  }

  /**
   * Resumes a paused job
   * @param jobId - Job ID to resume
   * @returns Whether the job was found and resumed
   */
  resumeJob(jobId: string): boolean {
    const job = this.jobs.get(jobId);

    if (!job) {
      this.logger.warn(`Job not found: ${jobId}`);
      return false;
    }

    if (job.status === "active") {
      this.logger.info(`Job already active: ${jobId}`);
      return true;
    }

    job.task.start();
    job.status = "active";
    job.nextRun = this.calculateNextRun(job.cronExpr);
    job.updatedAt = new Date();

    this.logger.success(`Job resumed: ${job.name} (${jobId})`);
    return true;
  }

  /**
   * Gets the next run time for a job
   * @param jobId - Job ID
   * @returns Next run date or null
   */
  getNextRun(jobId: string): Date | null {
    const job = this.jobs.get(jobId);

    if (!job) {
      return null;
    }

    // Recalculate next run
    job.nextRun = this.calculateNextRun(job.cronExpr);
    return job.nextRun;
  }

  /**
   * Gets the next run time for a cron expression
   * @param cronExpr - Cron expression
   * @returns Next run date or null
   */
  getNextRunForExpression(cronExpr: string): Date | null {
    if (!isValidCronExpression(cronExpr)) {
      return null;
    }
    return this.calculateNextRun(cronExpr);
  }

  /**
   * Lists all scheduled jobs
   * @param options - Filter and sort options
   * @returns Array of job information
   */
  listJobs(options?: JobListOptions): Array<Omit<ScheduledJob, "task" | "callback">> {
    let jobs = Array.from(this.jobs.values()).map((job) => ({
      id: job.id,
      name: job.name,
      cronExpr: job.cronExpr,
      description: job.description,
      status: job.status,
      lastRun: job.lastRun,
      nextRun: job.nextRun,
      runCount: job.runCount,
      errorCount: job.errorCount,
      lastError: job.lastError,
      metadata: job.metadata,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    }));

    // Filter by status
    if (options?.status) {
      jobs = jobs.filter((job) => job.status === options.status);
    }

    // Sort
    const sortBy = options?.sortBy || "createdAt";
    const sortOrder = options?.sortOrder || "desc";

    jobs.sort((a, b) => {
      let comparison = 0;

      switch (sortBy) {
        case "name":
          comparison = a.name.localeCompare(b.name);
          break;
        case "lastRun":
          const aLastRun = a.lastRun?.getTime() || 0;
          const bLastRun = b.lastRun?.getTime() || 0;
          comparison = aLastRun - bLastRun;
          break;
        case "nextRun":
          const aNextRun = a.nextRun?.getTime() || Infinity;
          const bNextRun = b.nextRun?.getTime() || Infinity;
          comparison = aNextRun - bNextRun;
          break;
        case "createdAt":
        default:
          comparison = a.createdAt.getTime() - b.createdAt.getTime();
          break;
      }

      return sortOrder === "desc" ? -comparison : comparison;
    });

    return jobs;
  }

  /**
   * Gets a specific job by ID
   * @param jobId - Job ID
   * @returns Job information or null
   */
  getJob(jobId: string): Omit<ScheduledJob, "task" | "callback"> | null {
    const job = this.jobs.get(jobId);

    if (!job) {
      return null;
    }

    return {
      id: job.id,
      name: job.name,
      cronExpr: job.cronExpr,
      description: job.description,
      status: job.status,
      lastRun: job.lastRun,
      nextRun: job.nextRun,
      runCount: job.runCount,
      errorCount: job.errorCount,
      lastError: job.lastError,
      metadata: job.metadata,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    };
  }

  /**
   * Triggers a job to run immediately
   * @param jobId - Job ID
   * @returns Whether the job was triggered
   */
  async triggerJob(jobId: string): Promise<boolean> {
    const job = this.jobs.get(jobId);

    if (!job) {
      this.logger.warn(`Job not found: ${jobId}`);
      return false;
    }

    this.logger.info(`Manually triggering job: ${job.name} (${jobId})`);

    job.lastRun = new Date();
    job.runCount++;
    job.updatedAt = new Date();

    try {
      await job.callback(jobId);
      this.logger.success(`Manual trigger completed: ${job.name}`);
      return true;
    } catch (error) {
      job.errorCount++;
      job.lastError = error instanceof Error ? error.message : String(error);
      this.logger.error(`Manual trigger failed: ${job.lastError}`);
      return false;
    }
  }

  /**
   * Updates a job's cron expression
   * @param jobId - Job ID
   * @param cronExpr - New cron expression
   * @returns Whether the job was updated
   */
  updateJobSchedule(jobId: string, cronExpr: string): boolean {
    if (!isValidCronExpression(cronExpr)) {
      throw new Error(`Invalid cron expression: ${cronExpr}`);
    }

    const job = this.jobs.get(jobId);

    if (!job) {
      this.logger.warn(`Job not found: ${jobId}`);
      return false;
    }

    this.logger.info(
      `Updating job schedule: ${job.name} (${job.cronExpr} -> ${cronExpr})`
    );

    // Stop the old task
    job.task.stop();

    // Create new task with updated schedule
    const wrappedCallback = async () => {
      job.lastRun = new Date();
      job.runCount++;
      job.updatedAt = new Date();
      job.nextRun = this.calculateNextRun(job.cronExpr);

      try {
        await job.callback(jobId);
      } catch (error) {
        job.errorCount++;
        job.lastError = error instanceof Error ? error.message : String(error);
        this.logger.error(`Job "${job.name}" failed: ${job.lastError}`);
      }
    };

    const updateOptions: CronScheduleOptions = {
      scheduled: job.status === "active",
      timezone: this.defaultTimezone,
    };
    job.task = cron.schedule(cronExpr, wrappedCallback, updateOptions);

    job.cronExpr = cronExpr;
    job.description = parseCronExpression(cronExpr);
    job.nextRun = this.calculateNextRun(cronExpr);
    job.updatedAt = new Date();

    this.logger.success(`Job schedule updated: ${job.name}`);
    return true;
  }

  /**
   * Updates a job's metadata
   * @param jobId - Job ID
   * @param metadata - Metadata to merge
   * @returns Whether the job was updated
   */
  updateJobMetadata(jobId: string, metadata: Record<string, unknown>): boolean {
    const job = this.jobs.get(jobId);

    if (!job) {
      this.logger.warn(`Job not found: ${jobId}`);
      return false;
    }

    job.metadata = { ...job.metadata, ...metadata };
    job.updatedAt = new Date();

    return true;
  }

  /**
   * Cancels all scheduled jobs
   */
  cancelAllJobs(): void {
    this.logger.info(`Cancelling all jobs (${this.jobs.size} total)`);

    for (const [jobId, job] of this.jobs) {
      job.task.stop();
      this.logger.info(`Cancelled: ${job.name} (${jobId})`);
    }

    this.jobs.clear();
    this.logger.success("All jobs cancelled");
  }

  /**
   * Gets the total number of jobs
   * @returns Number of jobs
   */
  getJobCount(): number {
    return this.jobs.size;
  }

  /**
   * Gets job statistics
   * @returns Statistics object
   */
  getStats(): {
    total: number;
    active: number;
    paused: number;
    totalRuns: number;
    totalErrors: number;
  } {
    let active = 0;
    let paused = 0;
    let totalRuns = 0;
    let totalErrors = 0;

    for (const job of this.jobs.values()) {
      if (job.status === "active") active++;
      if (job.status === "paused") paused++;
      totalRuns += job.runCount;
      totalErrors += job.errorCount;
    }

    return {
      total: this.jobs.size,
      active,
      paused,
      totalRuns,
      totalErrors,
    };
  }

  /**
   * Sets a custom logger
   * @param logger - Logger implementation
   */
  setLogger(logger: SchedulerLogger): void {
    this.logger = logger;
  }

  /**
   * Validates a cron expression
   * @param cronExpr - Cron expression to validate
   * @returns Whether the expression is valid
   */
  validateCronExpression(cronExpr: string): boolean {
    return isValidCronExpression(cronExpr);
  }

  /**
   * Parses a cron expression to human-readable format
   * @param cronExpr - Cron expression
   * @returns Human-readable description
   */
  describeCronExpression(cronExpr: string): string {
    return parseCronExpression(cronExpr);
  }
}

// Export a singleton instance
export const scheduler = new Scheduler();

// Export default class for custom instances
export default Scheduler;
