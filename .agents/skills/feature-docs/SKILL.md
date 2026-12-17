---
name: feature-docs
description: >-
  Create or update a feature doc in `docs/features/`: a short entry point
  that explains what a feature is, why it is built this way, how it works
  and how to change it safely. Use when asked to write, add, update, fix
  or refresh a feature doc, or to document a feature.
---

# feature-docs

Write short feature docs for devs first, agents second. A doc is a map into
the code, not a copy of it: keep what is costly to learn from the code
(reasons, business rules, traps) and leave out what reading the code
already shows.

## Workflow

1. Find the doc: `docs/features/<feature-name>.md` (kebab-case). If it
   exists, this is an update; otherwise create it.
2. Read the code the doc covers: entry points, main components, hooks,
   services and config. Use the conversation and any notes the user gives.
3. Write or update the doc with the template below.
   - **Update:** change only the parts that are now wrong or missing. Keep
     the author's wording elsewhere. Remove facts that are no longer true.
4. Check every file path, symbol and key in the doc against the code.

## Template

````markdown
# <Feature name>

<One sentence: what the feature does for the user and where it is used.>
<Optional: For <related topic>, see [<doc>.md](<doc>.md).>

## What is it?

<What the feature is and its scope, no reasons. One line, then bullets:
what the user sees, main pieces, and where they live.>

## Why this way?

<Real decisions with a reason: a library picked, an approach over another,
a trade-off.>

| Choice     | Reason                          |
| ---------- | ------------------------------- |
| <decision> | <why, or what it avoids/allows> |

## How it works?

<One short paragraph on the main flow. Name the files and symbols a dev
opens first; don't walk through every function.>

```mermaid
flowchart TD
  A["Entry point"] --> B["Main piece"]
```

Some relevant details:

- **<Part>:** <what is not obvious about it>.

## Guidelines

<Optional. Answers "How do I change this without breaking it?". Start each
bullet with one of these labels:>

- **Extend:** <steps to add to it, e.g. a new flag or command>.
- **Trap:** <what breaks if you don't know it>.
- **Setup:** <env vars, secrets or local steps it needs>.
- **Tests:** <how it is tested or mocked>.
````

## Rules

- **Short:** aim for under 100 lines. Never pass 300.
- **Explain, don't copy:**
  - No code dumps, prop lists or type definitions.
  - A short snippet only when nothing else makes it clear.
  - Include entry points, file paths, routes and key names if they help a
    reader find their way.
- **Facts only:** don't invent reasons. If the reason for a choice isn't
  in the code, the conversation or notes, ask the user; never guess.
- **Plain language:** short sentences, simple words.
- **Format:** lines up to 79 characters, backticks for code names,
  relative links to other feature docs (e.g.
  `[keyboard-shortcuts.md](keyboard-shortcuts.md)`).
- **Headings:** use the template's H2s (`##`) and order exactly. Only
  **Guidelines** is optional. Add H3s (`###`) inside a section when it
  makes it clearer or splits a long one.
