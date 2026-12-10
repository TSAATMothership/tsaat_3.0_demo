'use strict';
const workspaceTour = require('./workspace.cjs');

module.exports = workspaceTour("Discovery Compliance Insights", [
  [
    "Open Data quality to find incomplete inventory fields.",
    "A linked count identifies the CIs missing that field.",
    ({choose})=>choose('link','Data quality'),
    ({show})=>show('link',/^View [1-9][\d,]* matching CIs for /)
  ],
  [
    "Open Assessment status to compare the four categories.",
    "Inspect the link for CIs with coverage gaps.",
    ({choose})=>choose('link','Assessment status'),
    ({show})=>show('link','View CIs with coverage gaps')
  ],
  [
    "Open Discovery tool gaps for the required checks.",
    "Compare missing checks with each tool’s confirmed gaps.",
    ({choose})=>choose('link','Discovery tool gaps'),
    ({show})=>show('link',/^View [1-9][\d,]* confirmed gaps/)
  ],
  [
    "Choose a tool’s confirmed gaps to see which CIs need checking.",
    "Export these matching records to share the list with the discovery team.",
    async ({app, click, ready, requireRows}) => {
      const tool = app.locator('#discovery-compliance-tools li').filter({has: app.getByRole('heading', {name:'Tenable', exact:true})});
      await click(tool.getByRole('link', {name:/confirmed gaps/}));
      await ready('Discovery Compliance Explorer');
      await requireRows();
    },
    ({download, role}) => download(role('button', 'Export Excel'))
  ]
]);
