# Natural Language Support - Implementation Plan

## Overview

Add natural language capabilities to the browser automation webapp, allowing users to write automation scripts using plain English, voice commands, and receive AI-powered assistance.

## Requirements Summary

| Category | Decision |
|----------|----------|
| NL Input Types | All formats (plain English, step-by-step, conversational) |
| Conversion Method | Hybrid (rules for simple, LLM for complex) |
| Availability | All locations (editor, recorder, dedicated page) |
| LLM Provider | OpenRouter as API gateway |
| Voice Input | Push-to-talk + Toggle modes |
| Code Detail | Verbose with error handling |
| Execution Mode | User choice per command |
| LLM Context | Full (page snapshot + history + preferences) |
| Suggestions UI | Inline autocomplete |
| Command History | Yes, with search |
| Languages | English only |

---

## Phase 1: Core Infrastructure

### 1.1 Database Schema Updates

Add to `prisma/schema.prisma`:

```prisma
model NLCommand {
  id            String   @id @default(cuid())
  input         String   // Original natural language input
  generatedCode String?  // Generated script code
  executedAt    DateTime?
  successful    Boolean?
  sessionId     String?
  session       Session? @relation(fields: [sessionId], references: [id])
  createdAt     DateTime @default(now())
}

model UserPreferences {
  id                    String  @id @default(cuid())
  openRouterApiKey      String?
  preferredModel        String  @default("anthropic/claude-3-haiku")
  codeDetailLevel       String  @default("verbose") // minimal, documented, verbose
  executeImmediately    Boolean @default(false)
  voiceInputEnabled     Boolean @default(true)
  suggestionsEnabled    Boolean @default(true)
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt
}
```

### 1.2 New Files Structure

```
src/
├── lib/
│   ├── nl/
│   │   ├── index.ts              # Main NL module exports
│   │   ├── parser.ts             # Rule-based command parser
│   │   ├── openrouter.ts         # OpenRouter API client
│   │   ├── prompt-templates.ts   # LLM prompt templates
│   │   ├── code-generator.ts     # Script generation logic
│   │   ├── explainer.ts          # Code explanation service
│   │   ├── error-translator.ts   # Error message translation
│   │   └── suggestions.ts        # Auto-suggestion engine
│   └── voice/
│       └── speech.ts             # Browser Speech API wrapper
├── components/
│   ├── nl/
│   │   ├── NLCommandBar.tsx      # Global command input bar
│   │   ├── NLInput.tsx           # Natural language input field
│   │   ├── VoiceInput.tsx        # Voice recording component
│   │   ├── SuggestionPopover.tsx # Inline autocomplete UI
│   │   ├── CommandHistory.tsx    # Searchable history panel
│   │   ├── CodeExplainer.tsx     # AI explanation display
│   │   └── ExecutionChoice.tsx   # Run vs generate choice dialog
│   └── ...
├── app/
│   ├── api/
│   │   ├── nl/
│   │   │   ├── generate/route.ts    # Generate code from NL
│   │   │   ├── explain/route.ts     # Explain existing code
│   │   │   ├── suggest/route.ts     # Get suggestions
│   │   │   └── history/route.ts     # NL command history
│   │   └── preferences/route.ts     # User preferences CRUD
│   └── nl/
│       └── page.tsx              # Dedicated NL automation page
└── hooks/
    ├── useNLParser.ts            # NL parsing hook
    ├── useVoiceInput.ts          # Voice input hook
    └── useSuggestions.ts         # Suggestions hook
```

---

## Phase 2: Rule-Based Parser

### 2.1 Command Patterns (`src/lib/nl/parser.ts`)

Implement rule-based parsing for common patterns:

```typescript
// Pattern categories:
// Navigation: "go to", "navigate to", "open", "visit"
// Clicking: "click", "press", "tap", "select"
// Typing: "type", "enter", "fill", "input", "write"
// Waiting: "wait for", "wait until", "pause"
// Assertions: "check", "verify", "confirm", "assert"
// Screenshots: "take screenshot", "capture", "snapshot"

interface ParsedCommand {
  action: 'navigate' | 'click' | 'fill' | 'wait' | 'screenshot' | 'unknown';
  target?: string;
  value?: string;
  confidence: number; // 0-1, if < 0.7 use LLM
}

function parseCommand(input: string): ParsedCommand;
```

### 2.2 Pattern Examples

| Input | Parsed Action |
|-------|---------------|
| "go to google.com" | `{ action: 'navigate', target: 'https://google.com' }` |
| "click the login button" | `{ action: 'click', target: 'login button' }` |
| "type hello@email.com in the email field" | `{ action: 'fill', target: 'email field', value: 'hello@email.com' }` |
| "wait for the page to load" | `{ action: 'wait', target: 'page load' }` |
| "take a screenshot" | `{ action: 'screenshot' }` |

---

## Phase 3: OpenRouter Integration

### 3.1 API Client (`src/lib/nl/openrouter.ts`)

```typescript
interface OpenRouterConfig {
  apiKey: string;
  model: string; // e.g., "anthropic/claude-3-haiku"
  maxTokens?: number;
}

interface GenerateCodeRequest {
  naturalLanguage: string;
  pageContext?: PageSnapshot;
  sessionHistory?: string[];
  codeDetailLevel: 'minimal' | 'documented' | 'verbose';
}

interface GenerateCodeResponse {
  code: string;
  explanation: string;
  confidence: number;
}

class OpenRouterClient {
  constructor(config: OpenRouterConfig);
  generateCode(request: GenerateCodeRequest): Promise<GenerateCodeResponse>;
  explainCode(code: string): Promise<string>;
  translateError(error: string, context?: string): Promise<string>;
  getSuggestions(context: string, partialInput: string): Promise<string[]>;
}
```

### 3.2 Prompt Templates (`src/lib/nl/prompt-templates.ts`)

```typescript
const CODE_GENERATION_PROMPT = `
You are a browser automation expert. Convert the user's natural language request into Playwright automation code.

Page Context:
{pageContext}

Session History:
{sessionHistory}

User Request: {userRequest}

Generate {detailLevel} TypeScript code using Playwright. Include:
- Proper error handling with try-catch
- Descriptive comments
- Wait statements where appropriate
- Screenshot on errors if verbose mode

Output only valid TypeScript code, no explanations.
`;

const CODE_EXPLANATION_PROMPT = `...`;
const ERROR_TRANSLATION_PROMPT = `...`;
const SUGGESTION_PROMPT = `...`;
```

---

## Phase 4: Voice Input

### 4.1 Speech API Wrapper (`src/lib/voice/speech.ts`)

```typescript
interface VoiceInputConfig {
  language: string;
  continuous: boolean;
  interimResults: boolean;
}

interface VoiceInputCallbacks {
  onResult: (transcript: string, isFinal: boolean) => void;
  onError: (error: string) => void;
  onStart: () => void;
  onEnd: () => void;
}

class VoiceInput {
  constructor(config: VoiceInputConfig);
  start(): void;
  stop(): void;
  toggle(): void;
  isListening(): boolean;
}
```

### 4.2 Voice Input Component (`src/components/nl/VoiceInput.tsx`)

- Microphone button with visual feedback
- Push-to-talk: Hold to record
- Toggle mode: Click to start/stop
- Waveform visualization while recording
- Real-time transcript display

---

## Phase 5: UI Components

### 5.1 Global Command Bar (`src/components/nl/NLCommandBar.tsx`)

- Floating command bar accessible via keyboard shortcut (Cmd/Ctrl + K)
- Text input with inline autocomplete
- Voice input button
- Execute vs Generate toggle
- Recent commands dropdown

### 5.2 Inline Suggestions (`src/components/nl/SuggestionPopover.tsx`)

- Ghost text preview of suggestions
- Tab to accept suggestion
- Arrow keys to cycle through alternatives
- Escape to dismiss

### 5.3 Command History (`src/components/nl/CommandHistory.tsx`)

- Searchable list of past NL commands
- Filter by date, success status
- Re-run previous commands
- Copy generated code

### 5.4 Code Explainer (`src/components/nl/CodeExplainer.tsx`)

- "Explain" button on code editor
- Side panel with AI-generated explanation
- Step-by-step breakdown
- Collapsible sections

---

## Phase 6: API Routes

### 6.1 Generate Code (`/api/nl/generate`)

```typescript
// POST /api/nl/generate
// Request:
{
  input: string;           // Natural language command
  sessionId?: string;      // For context
  pageSnapshot?: object;   // Current page state
  detailLevel?: string;    // minimal, documented, verbose
}

// Response:
{
  success: boolean;
  code?: string;
  explanation?: string;
  usedLLM: boolean;        // Whether LLM was needed
  commandId: string;       // Saved to history
}
```

### 6.2 Explain Code (`/api/nl/explain`)

```typescript
// POST /api/nl/explain
// Request:
{ code: string; }

// Response:
{
  success: boolean;
  explanation?: string;
  steps?: { line: number; description: string; }[];
}
```

### 6.3 Get Suggestions (`/api/nl/suggest`)

```typescript
// POST /api/nl/suggest
// Request:
{
  partialInput: string;
  pageContext?: object;
}

// Response:
{
  suggestions: string[];
}
```

### 6.4 Command History (`/api/nl/history`)

```typescript
// GET /api/nl/history?search=...&limit=50
// Response:
{
  commands: NLCommand[];
  total: number;
}
```

---

## Phase 7: Integration Points

### 7.1 Script Editor Integration

- Add NL input field above code editor
- "Generate from description" button
- "Explain this code" button
- Insert generated code at cursor

### 7.2 Recorder Integration

- Voice command button during recording
- "Add step" via natural language
- Real-time transcription display

### 7.3 Dedicated NL Page (`/nl`)

- Full-page NL automation interface
- Large input area for multi-step instructions
- Live preview of generated code
- Direct execution with logs

---

## Phase 8: Settings & Preferences

### 8.1 Settings Page Updates

Add NL settings section:
- OpenRouter API key input (encrypted storage)
- Model selection dropdown
- Code detail level preference
- Execute immediately toggle
- Voice input enable/disable
- Suggestions enable/disable

---

## Implementation Order

### Sprint 1: Foundation (Parallel Agents)
| Agent | Tasks |
|-------|-------|
| Agent 1 | Database schema, Prisma migration, preferences API |
| Agent 2 | Rule-based parser with common patterns |
| Agent 3 | OpenRouter client and prompt templates |

### Sprint 2: Core Features (Parallel Agents)
| Agent | Tasks |
|-------|-------|
| Agent 1 | NL generate/explain/suggest API routes |
| Agent 2 | Voice input service and component |
| Agent 3 | NLCommandBar, NLInput, SuggestionPopover components |

### Sprint 3: Integration (Parallel Agents)
| Agent | Tasks |
|-------|-------|
| Agent 1 | Script editor NL integration |
| Agent 2 | Recorder NL integration |
| Agent 3 | Dedicated /nl page, Command history |

### Sprint 4: Polish
- Settings page updates
- Error handling improvements
- Performance optimization
- Testing

---

## Dependencies to Install

```bash
npm install openai  # OpenRouter uses OpenAI-compatible API
```

---

## Environment Variables

```env
OPENROUTER_API_KEY=sk-or-...  # Default key (optional, users can provide their own)
OPENROUTER_DEFAULT_MODEL=anthropic/claude-3-haiku
```

---

## Verification Steps

1. **Rule-based parsing**: Test common commands parse correctly without LLM
2. **LLM generation**: Test complex commands generate valid Playwright code
3. **Voice input**: Test speech recognition in Chrome/Edge
4. **Suggestions**: Test inline autocomplete appears and works
5. **History**: Test commands are saved and searchable
6. **Integration**: Test NL works in editor, recorder, and /nl page
7. **Settings**: Test API key and preferences persist

---

## File Deliverables Summary

| File | Purpose |
|------|---------|
| `prisma/schema.prisma` | Updated with NLCommand, UserPreferences |
| `src/lib/nl/parser.ts` | Rule-based command parser |
| `src/lib/nl/openrouter.ts` | OpenRouter API client |
| `src/lib/nl/prompt-templates.ts` | LLM prompts |
| `src/lib/nl/code-generator.ts` | Hybrid generation logic |
| `src/lib/nl/explainer.ts` | Code explanation service |
| `src/lib/nl/suggestions.ts` | Auto-suggestion engine |
| `src/lib/voice/speech.ts` | Browser Speech API wrapper |
| `src/components/nl/NLCommandBar.tsx` | Global command bar |
| `src/components/nl/VoiceInput.tsx` | Voice recording UI |
| `src/components/nl/SuggestionPopover.tsx` | Inline autocomplete |
| `src/components/nl/CommandHistory.tsx` | History panel |
| `src/components/nl/CodeExplainer.tsx` | Explanation UI |
| `src/app/api/nl/generate/route.ts` | Generate API |
| `src/app/api/nl/explain/route.ts` | Explain API |
| `src/app/api/nl/suggest/route.ts` | Suggestions API |
| `src/app/api/nl/history/route.ts` | History API |
| `src/app/nl/page.tsx` | Dedicated NL page |

---

Ready for implementation upon approval.
