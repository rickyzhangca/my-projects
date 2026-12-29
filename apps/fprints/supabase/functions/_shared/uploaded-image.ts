const UPLOADED_NAME =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpeg|png|webp)$/;

/**
 * The file name of an image that fprints-bunny uploaded. Null for any other
 * address: a blueprint's image_url is the user's to set.
 */
export function uploadedImageName(
  imageUrl: string,
  zone: string,
  folder: string
): string | null {
  const prefix = `https://${zone}.b-cdn.net/${folder}/`;
  if (!imageUrl.startsWith(prefix)) return null;
  const name = imageUrl.slice(prefix.length);
  return UPLOADED_NAME.test(name) ? name : null;
}
