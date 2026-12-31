# Pin the fork and isolate the stock comparison

## Context

The wrapper needs the fork's control fixes. The showcase also needs a clean upstream reference under comparable rendering conditions.

## Decision

Build from the exact fork commit and tree in the manifest. Serve stock and configured CSS in separate preview documents with the same fixture, viewport and backdrop. A floating branch would allow dependency drift, and a shared document would mix the two stylesheets' root tokens.

## Consequences

A pin update requires rebuilding and rerunning the comparison. Both preview documents must stay synchronized as the showcase evolves. The distribution contains only the configured stylesheet and its supporting package files.
