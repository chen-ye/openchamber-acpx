# ACP Delegation

Delegates coding turns from a host conversation to external Agent Client Protocol (ACP) coding harnesses, mediating human-in-the-loop approvals and exposing both live turn activity and durable session transcripts.

## Targets & Scope

**Harness**:
An external coding agent implementation that accepts work over the Agent Client Protocol.
_Avoid_: Agent, backend, runner

**Target**:
A named, configured destination pointing to a **Harness** over a chosen **Transport**, with its own availability, credential requirements, and capability defaults.
_Avoid_: Agent, endpoint, provider

**Transport**:
The communication channel used to reach a **Target**: local standard I/O or a remote network protocol.
_Avoid_: Bridge, protocol, connection mode

**Workspace**:
The directory scope that partitions **Delegated Sessions** and **Target** discovery.
_Avoid_: Project, cwd, directory, repo

## Sessions & Ownership

**Host Session**:
The parent conversation in which delegation is initiated and where **Wake Notifications**, **Permission Prompts**, and **Elicitation Forms** are presented.
_Avoid_: Session, parent session, chat

**Delegated Session**:
A conversation with a **Target** scoped to a **Workspace** and identified by a **Session Key**, governed by a **Session Persistence** policy.
_Avoid_: Session, ACP session, thread

**Session Key**:
A human-readable label that distinguishes parallel **Delegated Sessions** for the same **Target** and **Workspace**.
_Avoid_: Session name, session ID, key

**Session Persistence**:
Whether a **Delegated Session** is **Persistent** (kept open for follow-up **Turns**) or **Oneshot** (created for a single **Turn** and closed automatically afterward).
_Avoid_: Mode, ensure mode, lifecycle mode

**Session Record**:
The durable saved history and configuration metadata of a **Delegated Session**, surviving after no **Runtime Owner** holds it.
_Avoid_: Saved session, session file, record, disk session

**Protocol Session**:
The upstream ACP conversation identity managed by the **Harness** itself, which a **Session Record** references for resumption or remote disposal.
_Avoid_: ACP session, remote session

**Runtime Owner**:
A live delegation host serving a **Workspace** that holds **Live Attachments** for active or recently used **Delegated Sessions**.
_Avoid_: OpenCode process, plugin process, plugin instance, registration

**Live Attachment**:
In-memory runtime ownership of a **Delegated Session** by a **Runtime Owner**, enabling active **Turns**, **Live Events**, and live lifecycle control.
_Avoid_: Managed session, live session, active session, entry

**Session Lifecycle State**:
The current operational state of a **Delegated Session**: `running` (executing a **Turn**), `waiting` (blocked on a **Waiting Item**), `idle` (open with no active **Turn**), `error` (last **Turn** failed), or `closed` (terminated).
_Avoid_: Status, live state

## Turns, Events & Transcripts

**Turn**:
A single delegated prompt execution within a **Delegated Session**, from prompt submission to completion, cancellation, or failure.
_Avoid_: Request, run, message turn, task

**Delivery Mode**:
Whether a **Turn** executes in the **Background** (returning once started and delivering a **Wake Notification** on finish) or in the **Foreground** (blocking the caller until finished).
_Avoid_: Background mode, sync/async mode

**Harness Mode**:
An operational behavior setting defined and enforced by the **Harness** itself (such as plan or auto-approve edits).
_Avoid_: Mode, agent mode, session mode

**Live Event**:
An ephemeral, in-memory signal emitted during a **Turn** (streaming text, reasoning, tool-call transitions, status, or termination), observable only while a **Live Attachment** exists.
_Avoid_: Event, delta, stream message

**Transcript**:
The durable, ordered sequence of **Transcript Messages** persisted in a **Session Record**.
_Avoid_: History, messages, log

**Transcript Message**:
A single durable user or assistant utterance within a **Transcript**, composed of text, reasoning, and tool-use parts.
_Avoid_: Message turn, event, turn

**Wake Notification**:
An asynchronous summary delivered back to the originating **Host Session** when a background **Turn** concludes.
_Avoid_: Synthetic message, callback, result event

## Human-in-the-Loop & Controls

**Waiting Item**:
A pending human decision blocking an active **Turn** — either a **Permission Prompt** or an **Elicitation Form**.
_Avoid_: Confirmation, blocker, pending input

**Permission Prompt**:
A **Waiting Item** asking the user to approve or reject a tool invocation requested by a **Harness**.
_Avoid_: Permission action, tool approval

**Elicitation Form**:
A **Waiting Item** asking the user to supply structured answers requested by a **Harness**.
_Avoid_: Form, prompt, dialog

**Session Tool Action**:
An inspection or control operation invoked from a **Host Session** against **Delegated Sessions** (list, status, events, messages, cancel, set mode, set model, close).
_Avoid_: Action, command

**Lifecycle Control Action**:
A user-triggered intervention (`cancel` an active **Turn**, or `close` a **Delegated Session**) issued from an observation surface.
_Avoid_: Action, status action, panel action
