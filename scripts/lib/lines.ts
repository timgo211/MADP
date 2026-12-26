/** Une entrée par ligne : les différences entre deux exports restent lisibles. */
export const lines = (items: readonly unknown[]): string => `[\n${items.map((item) => JSON.stringify(item)).join(',\n')}\n]\n`;
