/** Instead of the page until the archive's data is there, or when it could not be had. */
export const Unloaded = ({ failed }: { failed: boolean }) => (
  <div
    className="grid min-h-dvh place-items-center text-neutral-500"
    role="status"
  >
    {failed
      ? "The archive could not be loaded. Try reloading the page."
      : "Loading…"}
  </div>
);
