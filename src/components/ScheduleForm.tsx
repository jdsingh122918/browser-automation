'use client';

import React, { useState, useCallback, useMemo } from 'react';
import { Calendar, Clock, Info, ChevronDown } from 'lucide-react';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Card, CardHeader, CardBody, CardFooter } from './ui/Card';

type SchedulePreset = 'custom' | 'hourly' | 'daily' | 'weekly' | 'monthly';

interface ScheduleConfig {
  enabled: boolean;
  cron: string;
  timezone: string;
  preset: SchedulePreset;
}

interface ScheduleFormProps {
  initialConfig?: Partial<ScheduleConfig>;
  onSave: (config: ScheduleConfig) => void;
  onCancel?: () => void;
  className?: string;
}

const presets: Record<
  Exclude<SchedulePreset, 'custom'>,
  { label: string; description: string; cron: string }
> = {
  hourly: {
    label: 'Every Hour',
    description: 'Run at the start of every hour',
    cron: '0 * * * *',
  },
  daily: {
    label: 'Daily',
    description: 'Run once a day at midnight',
    cron: '0 0 * * *',
  },
  weekly: {
    label: 'Weekly',
    description: 'Run every Monday at midnight',
    cron: '0 0 * * 1',
  },
  monthly: {
    label: 'Monthly',
    description: 'Run on the first day of each month',
    cron: '0 0 1 * *',
  },
};

const timezones = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Asia/Singapore',
  'Australia/Sydney',
];

const daysOfWeek = [
  { value: '0', label: 'Sun' },
  { value: '1', label: 'Mon' },
  { value: '2', label: 'Tue' },
  { value: '3', label: 'Wed' },
  { value: '4', label: 'Thu' },
  { value: '5', label: 'Fri' },
  { value: '6', label: 'Sat' },
];

function parseCron(cron: string) {
  const [minute, hour, dayOfMonth, month, dayOfWeek] = cron.split(' ');
  return { minute, hour, dayOfMonth, month, dayOfWeek };
}

function buildCron(parts: { minute: string; hour: string; dayOfMonth: string; month: string; dayOfWeek: string }) {
  return `${parts.minute} ${parts.hour} ${parts.dayOfMonth} ${parts.month} ${parts.dayOfWeek}`;
}

function describeCron(cron: string): string {
  try {
    const parts = parseCron(cron);
    const minute = parts.minute === '*' ? 'every minute' : `at minute ${parts.minute}`;
    const hour = parts.hour === '*' ? 'every hour' : `at ${parts.hour}:00`;

    if (parts.dayOfMonth === '*' && parts.month === '*' && parts.dayOfWeek === '*') {
      if (parts.hour === '*' && parts.minute === '*') return 'Every minute';
      if (parts.hour === '*') return `${minute}, every hour`;
      if (parts.minute === '0') return `${hour} every day`;
      return `At ${parts.hour}:${parts.minute.padStart(2, '0')} every day`;
    }

    if (parts.dayOfWeek !== '*') {
      const day = daysOfWeek.find(d => d.value === parts.dayOfWeek)?.label || parts.dayOfWeek;
      return `At ${parts.hour}:${parts.minute.padStart(2, '0')} every ${day}`;
    }

    if (parts.dayOfMonth !== '*') {
      return `At ${parts.hour}:${parts.minute.padStart(2, '0')} on day ${parts.dayOfMonth} of every month`;
    }

    return cron;
  } catch {
    return cron;
  }
}

function ScheduleForm({
  initialConfig,
  onSave,
  onCancel,
  className = '',
}: ScheduleFormProps) {
  const [config, setConfig] = useState<ScheduleConfig>({
    enabled: true,
    cron: '0 0 * * *',
    timezone: 'UTC',
    preset: 'daily',
    ...initialConfig,
  });

  const [customParts, setCustomParts] = useState(() => parseCron(config.cron));
  const [showAdvanced, setShowAdvanced] = useState(config.preset === 'custom');

  const handlePresetChange = useCallback((preset: SchedulePreset) => {
    if (preset === 'custom') {
      setShowAdvanced(true);
      setConfig((prev) => ({ ...prev, preset }));
    } else {
      const presetConfig = presets[preset];
      setConfig((prev) => ({
        ...prev,
        preset,
        cron: presetConfig.cron,
      }));
      setCustomParts(parseCron(presetConfig.cron));
      setShowAdvanced(false);
    }
  }, []);

  const handleCustomPartChange = useCallback(
    (part: keyof typeof customParts, value: string) => {
      setCustomParts((prev) => {
        const newParts = { ...prev, [part]: value };
        setConfig((prevConfig) => ({
          ...prevConfig,
          cron: buildCron(newParts),
          preset: 'custom',
        }));
        return newParts;
      });
    },
    []
  );

  const handleTimeChange = useCallback((hour: string, minute: string) => {
    setCustomParts((prev) => {
      const newParts = { ...prev, hour, minute };
      setConfig((prevConfig) => ({
        ...prevConfig,
        cron: buildCron(newParts),
      }));
      return newParts;
    });
  }, []);

  const handleDayOfWeekChange = useCallback((day: string) => {
    setCustomParts((prev) => {
      const newParts = { ...prev, dayOfWeek: day, dayOfMonth: '*' };
      setConfig((prevConfig) => ({
        ...prevConfig,
        cron: buildCron(newParts),
        preset: 'weekly',
      }));
      return newParts;
    });
  }, []);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      onSave(config);
    },
    [config, onSave]
  );

  const cronDescription = useMemo(() => describeCron(config.cron), [config.cron]);

  return (
    <Card className={className}>
      <form onSubmit={handleSubmit}>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-blue-600" />
            Schedule Configuration
          </div>
        </CardHeader>

        <CardBody className="space-y-6">
          {/* Enable toggle */}
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-zinc-900 dark:text-zinc-100">
                Enable Schedule
              </p>
              <p className="text-sm text-zinc-500">
                Automatically run this script on a schedule
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={config.enabled}
              onClick={() => setConfig((prev) => ({ ...prev, enabled: !prev.enabled }))}
              className={`
                relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full
                transition-colors duration-200 ease-in-out
                focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2
                ${config.enabled ? 'bg-blue-600' : 'bg-zinc-200 dark:bg-zinc-700'}
              `}
            >
              <span
                className={`
                  pointer-events-none inline-block h-5 w-5 transform rounded-full
                  bg-white shadow ring-0 transition duration-200 ease-in-out
                  ${config.enabled ? 'translate-x-5' : 'translate-x-0.5'}
                  mt-0.5
                `}
              />
            </button>
          </div>

          {config.enabled && (
            <>
              {/* Presets */}
              <div>
                <label className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Schedule Preset
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(Object.keys(presets) as Exclude<SchedulePreset, 'custom'>[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handlePresetChange(key)}
                      className={`
                        rounded-lg border px-3 py-2 text-left text-sm transition-colors
                        ${
                          config.preset === key
                            ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-400'
                            : 'border-zinc-200 text-zinc-700 hover:border-zinc-300 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-zinc-600'
                        }
                      `}
                    >
                      <p className="font-medium">{presets[key].label}</p>
                      <p className="mt-0.5 text-xs opacity-70">
                        {presets[key].description}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Time picker for daily/weekly */}
              {(config.preset === 'daily' || config.preset === 'weekly') && (
                <div className="flex flex-wrap items-end gap-4">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                      Time
                    </label>
                    <div className="flex items-center gap-2">
                      <select
                        value={customParts.hour}
                        onChange={(e) => handleTimeChange(e.target.value, customParts.minute)}
                        className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                      >
                        {Array.from({ length: 24 }, (_, i) => (
                          <option key={i} value={String(i)}>
                            {String(i).padStart(2, '0')}
                          </option>
                        ))}
                      </select>
                      <span className="text-zinc-500">:</span>
                      <select
                        value={customParts.minute}
                        onChange={(e) => handleTimeChange(customParts.hour, e.target.value)}
                        className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                      >
                        {Array.from({ length: 60 }, (_, i) => (
                          <option key={i} value={String(i)}>
                            {String(i).padStart(2, '0')}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {config.preset === 'weekly' && (
                    <div>
                      <label className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                        Day of Week
                      </label>
                      <div className="flex gap-1">
                        {daysOfWeek.map((day) => (
                          <button
                            key={day.value}
                            type="button"
                            onClick={() => handleDayOfWeekChange(day.value)}
                            className={`
                              h-9 w-9 rounded-lg text-xs font-medium transition-colors
                              ${
                                customParts.dayOfWeek === day.value
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
                              }
                            `}
                          >
                            {day.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Advanced / Custom cron */}
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setShowAdvanced(!showAdvanced);
                    if (!showAdvanced) {
                      setConfig((prev) => ({ ...prev, preset: 'custom' }));
                    }
                  }}
                  className="flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700"
                >
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${showAdvanced ? 'rotate-180' : ''}`}
                  />
                  {showAdvanced ? 'Hide' : 'Show'} Advanced (Custom Cron)
                </button>

                {showAdvanced && (
                  <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
                    <Input
                      label="Cron Expression"
                      value={config.cron}
                      onChange={(e) => {
                        setConfig((prev) => ({ ...prev, cron: e.target.value, preset: 'custom' }));
                        try {
                          setCustomParts(parseCron(e.target.value));
                        } catch {
                          // Invalid cron, ignore
                        }
                      }}
                      placeholder="0 0 * * *"
                      helperText="Format: minute hour day-of-month month day-of-week"
                      fullWidth
                    />
                    <div className="mt-2 flex items-start gap-2 text-xs text-zinc-500">
                      <Info className="mt-0.5 h-3 w-3 shrink-0" />
                      <span>
                        Examples: &quot;0 * * * *&quot; (every hour), &quot;0 9 * * 1-5&quot; (weekdays at 9am),
                        &quot;0 0 1 * *&quot; (first of month)
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Timezone */}
              <div>
                <label className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Timezone
                </label>
                <select
                  value={config.timezone}
                  onChange={(e) => setConfig((prev) => ({ ...prev, timezone: e.target.value }))}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  {timezones.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>

              {/* Preview */}
              <div className="rounded-lg bg-blue-50 p-4 dark:bg-blue-950">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-medium text-blue-900 dark:text-blue-100">
                    Schedule Preview
                  </span>
                </div>
                <p className="mt-1 text-sm text-blue-700 dark:text-blue-300">
                  {cronDescription}
                </p>
                <p className="mt-0.5 text-xs text-blue-600 dark:text-blue-400">
                  Timezone: {config.timezone}
                </p>
              </div>
            </>
          )}
        </CardBody>

        <CardFooter>
          {onCancel && (
            <Button type="button" variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button type="submit" variant="primary">
            Save Schedule
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

export { ScheduleForm };
export type { ScheduleFormProps, ScheduleConfig, SchedulePreset };
