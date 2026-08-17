/**
 * Next query string for a search box that writes straight into the URL.
 *
 * Kept pure and separate from the component so the awkward parts — an empty
 * search dropping the param instead of writing `q=`, and pagination being
 * discarded — are checkable without standing up a router.
 */
export function nextSearchQuery(
  currentQueryString: string,
  paramName: string,
  value: string,
): string {
  const params = new URLSearchParams(currentQueryString);

  // An empty box means "no search", not "search for the empty string" —
  // writing `?q=` would leave a param that every other link then carries
  // around for no reason.
  if (value) params.set(paramName, value);
  else params.delete(paramName);

  // A new search is a new result set: page 3 of the previous one addresses
  // nothing, and would strand the user on an empty page.
  params.delete("page");

  return params.toString();
}
