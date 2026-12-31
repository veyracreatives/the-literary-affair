/**
 * Rehype plugin: prefixes root-relative links and images in post bodies
 * (e.g. "/images/..." or "/2021/04/08/post/") with the site base path.
 * @param {{ base?: string }} options
 */
export function rehypeBase({ base = '/' } = {}) {
  const prefix = base.replace(/\/$/, '');
  /** @param {any} node */
  const walk = (node) => {
    if (node.type === 'element' && node.properties) {
      for (const key of ['src', 'href']) {
        const value = node.properties[key];
        if (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && prefix && !value.startsWith(prefix + '/')) {
          node.properties[key] = prefix + value;
        }
      }
    }
    if (node.children) node.children.forEach(walk);
  };
  return (/** @type {any} */ tree) => walk(tree);
}
