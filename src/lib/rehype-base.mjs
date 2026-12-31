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
    if (node.type === 'raw' && prefix && typeof node.value === 'string') {
      node.value = node.value.replace(/\b(src|href)="\/(?!\/)([^"]*)"/g, (/** @type {string} */ m, /** @type {string} */ attr, /** @type {string} */ rest) =>
        ('/' + rest).startsWith(prefix + '/') ? m : `${attr}="${prefix}/${rest}"`);
    }
    if (node.children) node.children.forEach(walk);
  };
  return (/** @type {any} */ tree) => walk(tree);
}
