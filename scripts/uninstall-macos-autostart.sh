#!/bin/sh
set -eu

LABEL="uno.wuwa.rover.presence"
PLIST_PATH="$HOME/Library/LaunchAgents/$LABEL.plist"
UID_NUM="$(id -u)"

launchctl bootout "gui/$UID_NUM" "$PLIST_PATH" 2>/dev/null || true
rm -f "$PLIST_PATH"

echo "Stopped and removed macOS LaunchAgent: $LABEL"
