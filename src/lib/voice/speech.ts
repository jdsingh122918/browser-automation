/**
 * Voice Input Service - Browser Web Speech API Wrapper
 *
 * Provides a type-safe interface for speech recognition in the browser.
 * Handles browser compatibility, error states, and speech recognition lifecycle.
 */

/**
 * Configuration options for voice input
 */
export interface VoiceInputConfig {
  /** Language for speech recognition (default: 'en-US') */
  language?: string;
  /** Continue listening after results (default: false) */
  continuous?: boolean;
  /** Show partial results while speaking (default: true) */
  interimResults?: boolean;
  /** Maximum number of alternative transcriptions (default: 1) */
  maxAlternatives?: number;
}

/**
 * Callbacks for voice input events
 */
export interface VoiceInputCallbacks {
  /** Called when speech is recognized */
  onResult: (transcript: string, isFinal: boolean) => void;
  /** Called when an error occurs */
  onError: (error: string) => void;
  /** Called when recognition starts */
  onStart?: () => void;
  /** Called when recognition ends */
  onEnd?: () => void;
  /** Called when sound is first detected */
  onSoundStart?: () => void;
  /** Called when sound stops being detected */
  onSoundEnd?: () => void;
}

/**
 * Error messages for common speech recognition errors
 */
const ERROR_MESSAGES: Record<string, string> = {
  'not-allowed': 'Microphone access denied. Please allow microphone permissions.',
  'no-speech': 'No speech detected. Please try speaking again.',
  'audio-capture': 'No microphone found. Please connect a microphone.',
  'network': 'Network error. Please check your internet connection.',
  'aborted': 'Speech recognition was aborted.',
  'service-not-allowed': 'Speech recognition service is not allowed.',
  'language-not-supported': 'The selected language is not supported.',
};

/**
 * Extended window interface for speech recognition
 */
interface SpeechRecognitionWindow extends Window {
  SpeechRecognition?: typeof SpeechRecognition;
  webkitSpeechRecognition?: typeof SpeechRecognition;
}

/**
 * Type declaration for SpeechRecognition API
 */
declare class SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onaudiostart: ((this: SpeechRecognition, ev: Event) => void) | null;
  onaudioend: ((this: SpeechRecognition, ev: Event) => void) | null;
  onend: ((this: SpeechRecognition, ev: Event) => void) | null;
  onerror: ((this: SpeechRecognition, ev: SpeechRecognitionErrorEvent) => void) | null;
  onnomatch: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => void) | null;
  onresult: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => void) | null;
  onsoundstart: ((this: SpeechRecognition, ev: Event) => void) | null;
  onsoundend: ((this: SpeechRecognition, ev: Event) => void) | null;
  onspeechstart: ((this: SpeechRecognition, ev: Event) => void) | null;
  onspeechend: ((this: SpeechRecognition, ev: Event) => void) | null;
  onstart: ((this: SpeechRecognition, ev: Event) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message: string;
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
  length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

/**
 * Check if speech recognition is supported in the current browser
 */
export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  const win = window as SpeechRecognitionWindow;
  return !!(win.SpeechRecognition || win.webkitSpeechRecognition);
}

/**
 * Get the SpeechRecognition constructor for the current browser
 */
function getSpeechRecognitionConstructor(): typeof SpeechRecognition | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const win = window as SpeechRecognitionWindow;
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

/**
 * Default configuration values
 */
const DEFAULT_CONFIG: Required<VoiceInputConfig> = {
  language: 'en-US',
  continuous: false,
  interimResults: true,
  maxAlternatives: 1,
};

/**
 * VoiceInput class - Wrapper for Browser Web Speech API
 *
 * @example
 * ```typescript
 * const voice = new VoiceInput({ language: 'en-US' });
 * voice.setCallbacks({
 *   onResult: (text, isFinal) => console.log(text, isFinal),
 *   onError: (error) => console.error(error),
 * });
 * voice.start();
 * ```
 */
export class VoiceInput {
  private recognition: SpeechRecognition | null = null;
  private config: Required<VoiceInputConfig>;
  private callbacks: VoiceInputCallbacks | null = null;
  private listening: boolean = false;
  private supported: boolean;

  constructor(config?: VoiceInputConfig) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.supported = isSpeechRecognitionSupported();

    if (this.supported) {
      this.initializeRecognition();
    }
  }

  /**
   * Initialize the speech recognition instance
   */
  private initializeRecognition(): void {
    const SpeechRecognitionConstructor = getSpeechRecognitionConstructor();

    if (!SpeechRecognitionConstructor) {
      this.supported = false;
      return;
    }

    this.recognition = new SpeechRecognitionConstructor();
    this.recognition.continuous = this.config.continuous;
    this.recognition.interimResults = this.config.interimResults;
    this.recognition.lang = this.config.language;
    this.recognition.maxAlternatives = this.config.maxAlternatives;

    this.setupEventListeners();
  }

  /**
   * Set up event listeners for speech recognition
   */
  private setupEventListeners(): void {
    if (!this.recognition) return;

    this.recognition.onstart = () => {
      this.listening = true;
      this.callbacks?.onStart?.();
    };

    this.recognition.onend = () => {
      this.listening = false;
      this.callbacks?.onEnd?.();
    };

    this.recognition.onsoundstart = () => {
      this.callbacks?.onSoundStart?.();
    };

    this.recognition.onsoundend = () => {
      this.callbacks?.onSoundEnd?.();
    };

    this.recognition.onresult = (event: SpeechRecognitionEvent) => {
      if (!this.callbacks) return;

      let finalTranscript = '';
      let interimTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0].transcript;

        if (result.isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      // Report final results
      if (finalTranscript) {
        this.callbacks.onResult(finalTranscript, true);
      }

      // Report interim results
      if (interimTranscript) {
        this.callbacks.onResult(interimTranscript, false);
      }
    };

    this.recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (!this.callbacks) return;

      const errorMessage = ERROR_MESSAGES[event.error] ||
        `Speech recognition error: ${event.error}`;

      this.callbacks.onError(errorMessage);

      // Reset listening state on error
      this.listening = false;
    };

    this.recognition.onnomatch = () => {
      this.callbacks?.onError('No speech match found. Please try again.');
    };
  }

  /**
   * Start speech recognition
   * @throws Error if speech recognition is not supported
   */
  start(): void {
    if (!this.supported) {
      this.callbacks?.onError('Speech recognition is not supported in this browser.');
      return;
    }

    if (!this.recognition) {
      this.initializeRecognition();
    }

    if (this.listening) {
      return; // Already listening
    }

    try {
      this.recognition?.start();
    } catch (error) {
      // Handle DOMException when recognition is already started
      if (error instanceof DOMException && error.name === 'InvalidStateError') {
        // Recognition already started, ignore
        return;
      }

      const errorMessage = error instanceof Error ? error.message : 'Failed to start speech recognition';
      this.callbacks?.onError(errorMessage);
    }
  }

  /**
   * Stop speech recognition gracefully
   */
  stop(): void {
    if (!this.recognition || !this.listening) {
      return;
    }

    try {
      this.recognition.stop();
    } catch (error) {
      // Ignore errors when stopping
      this.listening = false;
    }
  }

  /**
   * Abort speech recognition immediately
   */
  abort(): void {
    if (!this.recognition) {
      return;
    }

    try {
      this.recognition.abort();
    } catch (error) {
      // Ignore errors when aborting
    } finally {
      this.listening = false;
    }
  }

  /**
   * Toggle speech recognition on/off
   */
  toggle(): void {
    if (this.listening) {
      this.stop();
    } else {
      this.start();
    }
  }

  /**
   * Check if speech recognition is currently active
   */
  isListening(): boolean {
    return this.listening;
  }

  /**
   * Check if speech recognition is supported
   */
  isSupported(): boolean {
    return this.supported;
  }

  /**
   * Set callbacks for speech recognition events
   */
  setCallbacks(callbacks: VoiceInputCallbacks): void {
    this.callbacks = callbacks;
  }

  /**
   * Update configuration
   * Note: Changes take effect on the next start() call
   */
  updateConfig(config: Partial<VoiceInputConfig>): void {
    this.config = { ...this.config, ...config };

    if (this.recognition) {
      this.recognition.continuous = this.config.continuous;
      this.recognition.interimResults = this.config.interimResults;
      this.recognition.lang = this.config.language;
      this.recognition.maxAlternatives = this.config.maxAlternatives;
    }
  }

  /**
   * Get the current configuration
   */
  getConfig(): Required<VoiceInputConfig> {
    return { ...this.config };
  }

  /**
   * Clean up resources
   */
  destroy(): void {
    this.abort();
    this.recognition = null;
    this.callbacks = null;
  }
}

export default VoiceInput;
