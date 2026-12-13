/** Each catalogue image has a smaller WebP with the same stem under thumbs/. */
export function artThumbnail(image: string): string {
  return image.replace(/\/([^/]+)\.[^.]+$/, '/thumbs/$1.webp');
}
