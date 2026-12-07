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
    "Open Discovery Tool Coverage from the briefing.",
    "Read Coverage comparison for the same scope and snapshot.",
    async({app,click,ready})=>{await click(app.locator('#workspace').getByRole('link',{name:/Open Discovery Tool Coverage/}));await ready('Discovery Tool Coverage');},
    async({show,requireRows})=>{await requireRows();await show('heading','Coverage comparison');}
  ]
]);
