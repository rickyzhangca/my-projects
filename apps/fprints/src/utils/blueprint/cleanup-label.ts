export const cleanUpLabel = (
  label: string
): {
  label: string;
  signal?: string;
} => {
  if (!label) {
    return { label: "Untitled", signal: undefined };
  }

  const signal = /\[.*?=(.*?)\]/.exec(label)?.[1];

  return {
    label: label.replaceAll(/\[.*?\]/g, ""),
    signal,
  };
};
