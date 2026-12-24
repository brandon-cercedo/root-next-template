# Chatbot

Lets users ask coding and app questions in a streaming chat, on its own page or
in a sidebar on any dashboard page.

## What is it?

Streaming chat on `/dashboard/chats` (and `/dashboard/chats/[id]`) for
**JavaScript, TypeScript, Node.js, and Next.js**, plus **App/DB**
answers, **UI keyboard commands**, and an in-chat **pet** via tools:

- OpenAI via `@ai-sdk/openai` and the Vercel AI SDK (no AI Gateway).
- Sessions persist in `ChatSession` (save the user message before each
  send; update on stream end).
- The same chat also opens in a right-side **chat sidebar**
  (`ChatOffcanvas`) on any dashboard page, without blocking the page.
- Messages have **edit, retry, fork and copy** actions (see
  [Message actions](#message-actions)).

### Defaults

| Constant             | Value                                                              |
| -------------------- | ------------------------------------------------------------------ |
| `CHAT_MODEL`         | `gpt-4o-mini`                                                      |
| `CHAT_SYSTEM_PROMPT` | JS/TS/Node/Next + App/DB + UI commands + pet; concise; refuse else |

### Tools

| Tool                 | Where  | Behavior                                              |
| -------------------- | ------ | ----------------------------------------------------- |
| `getCurrentUser`     | Server | Prisma profile for closed-over session `userId`       |
| `runKeyboardCommand` | Client | Schema only on server; `onToolCall` runs via keyboard |
| `showPet`            | Client | Schema only on server; renders `<Pet />` above reply  |

## Why this way?

| Choice                           | Reason                                                      |
| -------------------------------- | ----------------------------------------------------------- |
| Direct `@ai-sdk/openai`          | Single `OPENAI_API_KEY`; no Gateway routing                 |
| Session-scoped tools             | Never trust client-supplied user ids                        |
| Client keyboard tool             | UI commands must run in the browser via `useKeyboard`       |
| `commandsByIdRef`                | Long-lived keyboard Map for off-screen streaming chats      |
| `ChatInstancesProvider`          | Keep `Chat` instances across route changes (keep streams)   |
| `beforeunload` guard             | Tab close/reload aborts streams; warn while a chat works    |
| Client-sent `keyboardCommandIds` | Tool enum = registry ids with `run`; server allowlists them |
| Server message metadata          | Assistant `timestamp` / `durationMs` stamped in the API     |
| Client user timestamp            | User `timestamp` stamped on send for immediate UI           |
| `ChatSessionProvider` `key`      | Remount the sidebar chat on switch; keep it on first create |
| `ChatSession.actions` JSON       | Last fork, edit and retry in one nullable field             |

## How it works?

Chat mounts from:

1. routes `/dashboard/chats` and `/dashboard/chats/[id]` → `ChatView` →
   `ChatSection` → `useAgent` → `/api/chat`.
2. `ChatOffcanvas` → `ChatSection variant="sidebar"` from the dashboard layout.

- ChatSession persistence

```mermaid
flowchart TD
  NewChat["/dashboard/chats"] --> FirstSend["First send"]
  Existing["/dashboard/chats/id"] --> Load["getChatSession"]
  Load --> Seed["useAgent seeds initialMessages if no live Chat"]
  OpenChat["openChat({ id?, variant, mode?, text? })"] -->|sidebar| ChatSidebar["ChatOffcanvas"]
  OpenChat -->|page + id| Existing
  OpenChat -->|page, no id| NewChat
  OpenChat -.->|text| Draft["setDraft → ChatSection isTargetDraft → ChatInput prefills or sends"]
  ChatSidebar -.->|same chat on page| Redirect["router.push /dashboard/chats"]
  ChatSidebar -->|id| SidebarExisting["useChatSessions → getChat(id)"]
  ChatSidebar -->|no id| SidebarNew["New chat"]
  SidebarNew --> FirstSend
  SidebarExisting --> Seed
  Seed --> LaterSend["Later send"]
  FirstSend --> Compose["composeUserMessage id + timestamp"]
  LaterSend --> Compose
  Compose -->|first send| Create["handleCreateChatSession status submitted"]
  Compose -->|later send| Update["handleUpdateChatMessage status submitted + all messages"]
  Create --> Send["await sendMessage(message) POST /api/chat"]
  Update --> Send
  Send --> OnStart["streamText onStart → status streaming"]
  OnStart --> OnEnd["toUIMessageStream onEnd"]
  OnEnd --> Persist["updateChatSession messages + status"]
  Persist --> Refresh["useAgent onFinish → router.refresh"]
  Create -->|page| Push["router.push /dashboard/chats/id"]
  Create -->|sidebar| OnCreate["onCreate → setChatId (same key)"]
  Push --> Reuse["ChatInstancesProvider reuses live Chat"]
  OnCreate --> Reuse
  Reuse --> LaterSend
```

- Chat lifecycle (`ChatSection`)

```mermaid
flowchart TD
  Section["ChatSection"] --> Hook["useAgent"]
  Hook --> Provider["ChatInstancesProvider Map"]
  Provider --> UseChat["useChat chat instance"]
  UseChat --> Transport["DefaultChatTransport /api/chat"]
  Transport --> Route["POST /api/chat"]
  Route --> Auth["getUserId"]
  Auth -->|401| Unauthorized
  Auth --> Parse["ChatRequestSchema"]
  Parse -->|400| Invalid
  Parse --> Owner["getChatSession"]
  Owner -->|404| NotFound
  Owner -->|403| Archived
  Owner --> Stream["streamText + createChatTools"]
  Stream -->|server execute| GetUser["getCurrentUser Prisma"]
  Stream -->|no execute| KbSchema["runKeyboardCommand schema"]
  Stream -->|no execute| PetSchema["showPet schema"]
  Stream --> UI["createUIMessageStreamResponse"]
  UI --> UseChat
  UseChat -->|onToolCall| KbRun["commandsByIdRef.run"]
  KbRun -->|addToolOutput| UseChat
  UseChat -->|onToolCall| PetAck["showPet props"]
  PetAck -->|addToolOutput| UseChat
  UseChat -->|sendAutomaticallyWhen| Transport
  UseChat --> Messages["ChatMessages + ChatInput"]
```

Some relevant details:

- **Auth:** Dashboard is gated; the route still returns `401` without a
  session.
- **Errors:** Request parse failures and stream errors are logged;
  soft danger `Alert` shows the client error message. Tool failures use
  `addToolOutput({ state: "output-error", errorText })`. `ChatSession.status`
  is updated to `error` or `aborted` in `toUIMessageStream.onEnd`.
- **`useAgent`:** creates `Chat` instance; sends the pre-composed user message
  (metadata `timestamp`); skips dynamic tools; sends `keyboardCommandIds` and
  `chatId`; runs `runKeyboardCommand` via `commandsByIdRef`; answers
  `showPet` with `{ success: true, pet: { kind, style, size } }`.
- **Streams across pages:** `ChatInstancesProvider` keeps each `Chat` by id; so
  moving between `/dashboard` pages doesn't stop a response; reopening the chat
  reuses the live instance.
- **Reading instances:** `ChatInstancesProvider` keeps the instances in an
  external store and reads a read-only snapshot (`instances`) with
  `useSyncExternalStore`. Components should read `instances`, so they
  re-render.
- **Leave-site prompt:** shown while any chat is `submitted` or `streaming` by
  the `beforeunload` listener in `ChatInstancesProvider`.
- **Agent loop:** `stopWhen: stepCountIs(5)`, `maxRetries: 2`,
  `temperature: 0.2`, `repairToolCall` (re-ask; no `Output.object`).
- **Input:** Enter sends; Shift+Enter inserts a newline.
- **Draft (`ChatDraft`):** `openChat({ id, variant, mode, text })` routes
  by `variant` (`"sidebar"` by default, or `"page"`) and, with `text`,
  stores a draft in `ChatSessionProvider`.
  - `ChatSection` passes it to `ChatInput` only when `isTargetDraft`
    matches; `ChatInput` prefills the input and, when `mode` (`DraftMode`)
    is `"send"`, sends it.
  - `useRun(draft, handleDraft)` handles each draft object once. Strict
    Mode, Fast Refresh and `<Activity>` re-run effects with the same object,
    and those runs are skipped.
  - The command palette uses it: Tab sends search text to a new sidebar chat.
  - Fork uses it: forking from a user message prefills its text.
- **`client-debug`:** Logs section state, shows non-text **Steps**
  under assistant bubbles, and logs `showPet` parts with invalid input.
- **`server-debug`:** Logs chat input and `streamText` `onEnd` output in
  the API route.
- **`user-message-markdown`:** When on, user bubbles render via
  `MessageMarkdown`; when off, user text is plain `whitespace-pre-wrap`.
- **Env:** `OPENAI_API_KEY` in `envs.ts` / `.env.example`;
  required at runtime to chat (SDK reads it by default).
- **`lastMessageAt`:** Timestamp of the last persisted message: user
  message on send, then reply in `onEnd`.
- **`statusUpdatedAt`:** Timestamp of the last `status` write; defaults to
  the creation time. `updateChatSession` stamps it whenever `data.status`
  is set, so every status write must go through that service.
- **Archive:**
  - Archived chats (`isArchived` + `archivedAt`) are read-only: the input
    is disabled and `POST /api/chat` returns `403`.
  - Page shows `ChatArchivedBanner`.
  - Sidebar only shows the Archived dropdown.
  - Chat sidebar shows `ChatArchivedBanner variant="sidebar"`.
- **Delete:** Deleting one chat or all archived chats asks for confirmation via
  `useConfirmationModal` (shared `ConfirmationModal`). On delete,
  `closeChat(id)` resets the chat sidebar.

### Server tool (`getCurrentUser`)

Runs on the server via `execute` inside one `streamText` loop — no
client `onToolCall` or auto-POST. `UserProfileInputSchema` only accepts
empty args (`{}`); `userId` is closed over from the session, not tool
input. `execute` calls `getCurrentUserProfile(userId)` (Prisma; dates as
ISO strings).

```mermaid
flowchart TD
  user["User asks about their profile"]
  post["POST /api/chat"]
  auth["Auth + request parse"]
  tools["createChatTools({ userId })"]
  stream["streamText + tools"]
  validate["Validate tool-call input"]
  execute["execute runs on the server"]
  result["Tool result returns to the model"]
  answer["Assistant text streams back"]

  user --> post --> auth --> tools --> stream --> validate
  validate --> execute --> result --> answer
```

**Step-by-step:**

1. **User asks about their profile** (Client) — ChatSection /
   `useAgent.sendMessage`
2. **POST /api/chat** (Client) — `DefaultChatTransport` sends UI
   messages
3. **Auth + request parse** (Server) — `getUserId()`, then
   `ChatRequestSchema`, then `getChatSession`; 401 / 400 / 404 on
   failure, 403 when the chat is archived
4. **createChatTools({ userId })** (Server) — Session `userId`
   closed over — never taken from tool args
5. **streamText + tools** (Model) — Model may emit a
   `getCurrentUser` tool call (input `{}`)
6. **Validate tool-call input** (Server) —
   `UserProfileInputSchema = z.object({})` — empty args only
7. **execute runs on the server** (Server) —
   `getCurrentUserProfile(userId)` via Prisma; dates → ISO
8. **Tool result returns to the model** (Model) — Same
   `streamText` loop; `stopWhen: stepCountIs(5)`
9. **Assistant text streams back** (Client) —
   `createUIMessageStreamResponse` → `ChatMessages`

### Client tool (`runKeyboardCommand`, `showPet`)

No server `execute` — only `inputSchema`. The model call is streamed to
the client; `useAgent` handles it in `onToolCall`, then `addToolOutput` +
auto-POST continues the loop.

- **Input:** `runKeyboardCommand` takes `{ commandId }` from the
  request-scoped enum; `ShowPetInputSchema` checks
  `{ kind?, style?, size? }`.
- **Output:** `{ success: true, commandId }` or `output-error` +
  `errorText`; `showPet` sends `{ success: true, pet: { kind, style, size } }`
  with the defaults filled in (`MessagePets` renders the pet from the part).
- **Auto-continue:** `lastAssistantMessageIsCompleteWithToolCalls` makes
  `sendAutomaticallyWhen` send a new POST.

```mermaid
flowchart TD
  user["User asks for a UI action or the pet"]
  post["POST /api/chat"]
  auth["Auth + request parse"]
  tools["createChatTools registers schema only"]
  stream["Model produces tool call"]
  validate["Validate tool-call input"]
  streamOut["Stream tool call to client (no execute)"]
  render["Renders MessagePets"]
  onToolCall["useAgent onToolCall"]
  handle1["runKeyboardCommand: commandsById.get(commandId).run()"]
  handle2["showPet: nothing to run"]
  output["addToolOutput"]
  auto["sendAutomaticallyWhen fires"]
  continue["Model continues with tool result"]

  user --> post --> auth --> tools --> stream --> validate
  validate --> streamOut --> onToolCall
  streamOut --> render
  onToolCall --> handle1 --> output
  onToolCall --> handle2 --> output
  output --> auto --> continue
  auto -.->|auto-continue| post
```

**Step-by-step:**

1. **User asks for a UI action or the pet** (Client) — e.g. “switch to
   dark mode” or “hi” via `useAgent`
2. **POST /api/chat** (Client) — `DefaultChatTransport` sends UI
   messages
3. **Auth + request parse** (Server) — `getUserId()`, then
   `ChatRequestSchema`, then `getChatSession`
4. **createChatTools registers schema only** (Server) —
   `runKeyboardCommand` and `showPet` have `inputSchema`, no `execute`
5. **Model produces tool call** (Model) — Args: `{ commandId }` from
   the request-scoped enum, or `{ kind?, style?, size? }`
6. **Validate tool-call input** (Server) — dynamic `inputSchema` checks
   `commandId`; `ShowPetInputSchema` checks the pet options
7. **Stream tool call to client (no execute)** (Server) —
   `createUIMessageStreamResponse` carries the pending tool call
8. **useAgent onToolCall** (Client) — Skip dynamic tools; dispatch by
   `toolName`
9. **Handle the tool call** (Client) — `runKeyboardCommand` runs
   `commandsById.get(commandId).run()` via `useKeyboard`; `showPet` only
   fills in the pet defaults, since `MessagePets` renders the pet from the
   part.
10. **addToolOutput** (Client) — `{ success: true, commandId }` or
    `output-error` + `errorText`; `showPet` sends
    `{ success: true, pet: { kind, style, size } }`
11. **sendAutomaticallyWhen fires** (Client) —
    `lastAssistantMessageIsCompleteWithToolCalls` → new POST
12. **Model continues with tool result** (Model) — May answer in
    text; `stopWhen: stepCountIs(5)`

### Message actions

Actions are shown under each message on hover:

| Action | On message | What it does                                                         |
| ------ | ---------- | -------------------------------------------------------------------- |
| Fork   | Both       | New chat with the messages up to it; the source chat stays as is     |
| Retry  | Assistant  | Drops the reply and everything after it, then asks again             |
| Edit   | User       | Enable inline `MessageEditor`; drops everything after it and resends |
| Copy   | Both       | Copies the message text                                              |

- **Visibility:**
  - Fork, Retry and Edit are hidden on archived chats.
  - The reply in progress hides all its actions until it's ready (`isReplying`).
  - The other messages show them disabled while the chat works, a message is
    being edited, or an action is saving.
- **Notes:** `MessageActionAt` shows "Edited here" under the last edited user
  message and "Retried here" under the last retried reply, above the actions
  row.
- **Aborted message:** `ChatIconMessage` shows "You stopped this reply" under
  the thread when `getChatIconStatus` returns `aborted`, the same rule as the
  yellow chat icon. It shows once `router.refresh` brings the saved status.
- **Confirmation:**
  - The first edit and the first retry in a chat each ask for confirmation
    (`useConfirmationModal`).
  - `isMessageResent` skips it once `ChatSession.actions` has that same type
    (`edit` or `retry`). A fork only has `actions.fork`, so it asks again.
  - Dismissing the dialog returns to the editor with the rewritten text.
- **Edit:**
  - Opens the inline `MessageEditor` in place of the user bubble.
  - Enter or the send button saves; Esc or a click outside cancels.
    Unchanged text just closes the editor; empty text keeps it open.
  - Trim and saves the messages before it plus the edited message (same id,
    new text and timestamp) with `handleUpdateChatMessage`, and merges
    `actions.edit` (`{ lastMessageId, timestamp }`) into `ChatSession.actions`.
  - Then `setMessages` and `sendMessage()` stream a new reply.
  - If the save fails, the editor stays open with the rewritten text.
- **Retry:**
  - `getRetryMessages` finds the reply and the user message before it.
  - Trim and saves the messages before the reply with `handleUpdateChatMessage`
    and merges `actions.retry` (`lastMessageId` = that user message) into
    `ChatSession.actions`.
  - Then `setMessages` and `sendMessage()` stream a new reply.
  - `getValidRetryAction` keeps a retry only while it's on that user message
    and not older than its latest edit. Also, while valid, the route measures
    "Worked for" from the retry timestamp instead of the user message.
- **Fork:**
  - The client builds the id (`uuidv7`), the title (`getForkTitle`) and the
    messages the user sees.
  - `handleForkChatSession` validates them (`ForkChatSessionSchema`), checks
    the parent and creates the chat with `actions.fork`.
  - The fork opens in the same surface (page or side panel) once
    `getChat(id)` finds the revalidated chat.
  - `ChatCreatedAt` shows a "Forked from" link to the parent while it
    exists.
  - From an assistant message: the messages up to and including it.
  - From a user message: the messages before it, with its text as a draft.
  - From the first user message: no chat is created; a new chat opens with
    the draft.

## Guidelines

- **Extending:**
  - Keep request shape in `ChatRequestSchema` and metadata on
    `ChatUIMessage`.
  - Add more tools under `schema/tools.ts` + `createChatTools`.
  - Add a pet by adding its sprites for every style in
    `public/mascots/<kind>-<style>-{directions,reactions}.webp`, then
    its name to `PET_KINDS` in `src/components/pet/config.ts`. The schema
    and tool description pick it up.
  - Debug fixtures live under `scripts/seed/data/` (for example
    `chat-session.ts`, `chat-request.json`).
