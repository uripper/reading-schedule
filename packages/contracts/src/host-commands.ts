import hostCommands from "./host-commands.json" with { type: "json" };

/**
 * Command names shared by every Bartleby host (desktop and web), keyed the way the
 * frontend adapters refer to them. The JSON file is also read by the Rust tests.
 */
export const HOST_COMMANDS = hostCommands.commands;

/** Commands only the desktop app can run; the web host answers them with an error. */
export const DESKTOP_ONLY_COMMANDS: readonly string[] = hostCommands.desktopOnly;

export type HostCommand = (typeof HOST_COMMANDS)[keyof typeof HOST_COMMANDS];
