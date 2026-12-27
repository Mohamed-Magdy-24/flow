export const fieldMapText = (map: {[key: string]: string}): string => Object.entries(map).map(([from, to]) => `${from}=${to}`).join('\n');
