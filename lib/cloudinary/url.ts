/**
 * Returns an optimized Cloudinary delivery URL.
 * Existing JPG/PNG assets are delivered as WebP without re-uploading them.
 * Non-Cloudinary URLs are returned unchanged.
 */
export function getOptimizedCloudinaryUrl(
  value: string | null | undefined,
  requestedWidth = 1200,
): string {
  const url = String(value ?? "").trim();
  if (!url) return "";

  const marker = "/image/upload/";
  const markerIndex = url.indexOf(marker);
  if (markerIndex === -1 || !url.startsWith("https://res.cloudinary.com/")) {
    return url;
  }

  const prefix = url.slice(0, markerIndex + marker.length);
  const tail = url.slice(markerIndex + marker.length);
  const segments = tail.split("/");
  const versionIndex = segments.findIndex((segment) => /^v\d+$/.test(segment));

  // Cloudinary secure_url responses include a version segment. If a URL is
  // unusual/unversioned, keep it unchanged rather than risk corrupting it.
  if (versionIndex === -1) return url;

  const transformations = segments.slice(0, versionIndex);
  const assetPath = segments.slice(versionIndex);
  const safeRequestedWidth = Number.isFinite(requestedWidth) ? requestedWidth : 1200;
  const width = Math.min(2400, Math.max(240, Math.round(safeRequestedWidth)));

  const hasWidthTransform = transformations.some((part) => /(?:^|,)w_\d+/.test(part));
  if (!hasWidthTransform) {
    transformations.unshift(`c_limit,w_${width}`);
  }

  const formatIndex = transformations.findIndex((part) => /^f_(?:auto|webp|avif|jpg|png)$/.test(part));
  if (formatIndex >= 0) {
    transformations[formatIndex] = "f_webp";
  } else {
    transformations.push("f_webp");
  }

  if (!transformations.some((part) => /^q_auto(?::|$)/.test(part))) {
    transformations.push("q_auto");
  }

  return `${prefix}${[...transformations, ...assetPath].join("/")}`;
}
