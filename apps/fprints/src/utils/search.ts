/** Whether a name has every word of the search, in any order. */
export const matchesSearch = (name: string, search: string) => {
  const target = name.toLowerCase();
  return search
    .toLowerCase()
    .split(/[\s-]+/u)
    .every((word) => target.includes(word));
};
