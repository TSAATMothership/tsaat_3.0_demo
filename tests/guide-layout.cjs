const assert = require('node:assert/strict');
const {roles, topics} = require('../src/structure.json');

// The overview and the launched lab have their own navigation and layout.
const routes = [
  ['features', '.ov-workspace-reference'],
  ['roles', '.roles-grid'],
  ['practice', '.launch-panel'],
  ['reference', '.ref-list'],
  ['reference/fix/nopath', '.ref-list'],
  ['reference/keys', '.ref-list'],
  ['map', '.hero'],
  ['session', '.launch-panel'],
  ...Object.keys(roles).map(id => ['role/' + id, '.role-banner', '.reading-grid']),
  ...Object.keys(topics).map(id => ['topic/' + id, '.topic-banner', '.scope-video', '.reading-grid']),
];

function measure(page, route, selectors) {
  return page.evaluate(async ({route, selectors}) => {
    if (location.hash !== '#' + route) {
      await new Promise(resolve => {
        window.addEventListener('hashchange', resolve, {once: true});
        location.hash = route;
      });
    }
    const main = document.getElementById('main');
    const link = main.querySelector('.breadcrumb a').getBoundingClientRect();
    const panels = selectors.map(selector => {
      const {left, right} = main.querySelector(selector).getBoundingClientRect();
      return {selector, left, right};
    });
    // Reference deep links scroll to their definitions; measure document positions.
    return {width: main.getBoundingClientRect().width, crumbX: link.left, crumbY: link.top + scrollY, panels};
  }, {route, selectors});
}

module.exports = async function checkGuideLayout(page) {
  for (const [width, height] of [[2200, 1080], [1440, 940], [800, 900], [390, 844]]) {
    await page.setViewportSize({width, height});
    const reference = await measure(page, 'feature-guide', ['.hero']);
    if (width === 2200) assert.equal(reference.width, 1700, 'TSAAT User Guide maximum workspace width');
    for (const [route, ...selectors] of routes) {
      const current = await measure(page, route, selectors);
      function expectPosition(actual, expected, label) {
        assert.ok(Math.abs(actual - expected) <= 1,
          `#${route} at ${width}px: ${label} is ${actual}px, expected ${expected}px`);
      }
      expectPosition(current.width, reference.width, 'workspace width');
      expectPosition(current.crumbX, reference.crumbX, 'breadcrumb left edge');
      expectPosition(current.crumbY, reference.crumbY, 'breadcrumb top edge');
      for (const panel of current.panels) {
        expectPosition(panel.left, reference.panels[0].left, panel.selector + ' left edge');
        expectPosition(panel.right, reference.panels[0].right, panel.selector + ' right edge');
      }
    }
  }
};
