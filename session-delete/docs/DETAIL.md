# Session delete

DeepSeek Harness can archive a conversation but never delete it: the sidebar offers
**Archive**, and archive keeps the stored log recoverable. This bundle adds the missing
**Delete** action.

## What it does

The Session row menu gains a red **Delete** entry after **Archive**. Choosing it opens a
confirmation dialog naming the conversation, because the operation is not reversible.

On confirmation the Host:

1. removes the Session's stored log directory, including every retained format generation;
2. removes its projection-cache row;
3. detaches the id from Workspace accounting and from the archived and pinned sets.

The sidebar row disappears immediately; the counts and the archived list follow on the
next refresh or restart.

## Limits

- **Permanent.** There is no trash and no undo. Archive is the reversible option.
- **The running conversation can be deleted.** Deleting the Session you are currently
  viewing removes its log while that page stays open; reloading or reopening it fails,
  because the stored conversation is gone.
- **Files the agent wrote are untouched.** Only the conversation log, its cache row, and
  Workspace bookkeeping are removed. Workspace files, attachments, and exported
  documents stay on disk.
- **Subagent descendants are not swept.** Deleting a parent removes that Session's own
  log; child Sessions stored separately keep their own logs.

## Uninstalling

Removing the bundle removes the menu row and the Host route. Conversations already
deleted stay deleted.
