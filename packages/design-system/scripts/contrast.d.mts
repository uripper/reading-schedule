/** sRGB channels from 0 to 1. */
export type Channels = readonly number[];

export function hexChannels(hex: string): number[];
export function mixChannels(
    first: Channels,
    second: Channels,
    share: number,
): number[];
export function contrastRatio(first: Channels, second: Channels): number;
