---
name: ticket-creation
description: >-
  Create a ticket (issue, story or task) on any board — Linear, Jira,
  GitHub Issues, Trello, etc. — using the team's spec-first structure. Use
  when asked to create, file, write or open a ticket, or to turn a bug,
  idea or discussion into one.
---

# ticket-creation

Turn what is already decided or given into a clear, spec-first ticket and
create it on the team's board. The work is a **summary** of known facts in
the structure below: no interviews, brainstorming or planning.

## Workflow

1. Collect the facts, in this order of priority:
   - Context the user gives: notes, docs, links, screenshots, Figma,
     bug reports or other tickets.
   - The conversation so far.
   - The code, only for **How to build it?**
2. Write the ticket with the template below.
3. Create it on the board:
   - Use the board the user names, through its connected tool.
   - No board named: use the only connected board tool. If there are
     several, ask which one. If there are none, return the ticket as
     Markdown, ready to paste.
4. Share the ticket's link (or the Markdown).

## Rules

- **Summarize, don't invent:** use only what is known. Put anything
  undecided in **Open questions** instead of asking or guessing.
- **Specs first:** most of the ticket is Goal, User specifications,
  Acceptance criteria and Edge cases.
- **User language:** describe behavior the user sees, not code.
- **Plain language:** short sentences, simple words.
- **Drop empty sections:** leave out any heading that has nothing to say
  (e.g. no Edge cases or Open questions). Goal is always required.
- **About the template:**
  - **Title:** short and plain, says the outcome (e.g. "Show recent chats
    in command palette").
  - **User specifications:** one rule per line.
  - **Acceptance criteria:** each one is a yes/no check.
  - **How to build it?:** stays light, a few lines on the current state
    and a suggested approach. No step-by-step plan, no code. It is
    detailed later, during planning.

## Template

```md
## Goal (Who/What/Why)

As a <WHO:user>, I want <WHAT:action> so that <WHY:benefit>.

### Problem (optional)

## User specifications

- <How it works from the user's side, one rule per line>

## Acceptance criteria

- [ ] <Testable check>

## Edge cases

- <Error, empty, loading, permissions, mobile…>

## Out of scope

- <What not to build>

## How to build it?

### Current state

<How the code works today: files, flow, data>

### Approach

<Suggested way to do it: files to touch, what to reuse>

### Design

<Screenshots, Figma or layout notes>

## Open questions

- <Anything not decided yet>
```
