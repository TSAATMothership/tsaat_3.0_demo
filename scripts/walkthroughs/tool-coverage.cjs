'use strict';
const workspaceTour = require('./workspace.cjs');

module.exports = workspaceTour("Discovery Tool Coverage", [
  [
    "Read detected and missing required checks.",
    "Look at the applicable CIs by type alongside the totals.",
    async({show,requireRows})=>{await requireRows();await show('heading','Coverage summary');},
    ({app,point})=>point(app.locator('#tool-coverage-summary-title').locator('..'))
  ],
  [
    "Compare tool coverage in the radar.",
    "Find the corresponding tool or missing count in the table.",
    ({show})=>show('heading','Coverage comparison'),
    ({show})=>show('button',/[1-9][\d,]* missing for /)
  ],
  [
    "Open a missing count to see the affected CIs.",
    "Inspect a CI record or search the missing detection list.",
    ({choose})=>choose('button',/[1-9][\d,]* missing for /),
    async({app,point,requireRows})=>{const row=await requireRows(app.getByRole('dialog').locator('table').first());await point(row);}
  ],
  [
    "Export the matching missing CIs from this panel.",
    "Close the panel to return to the tools and their CSV export.",
    ({app,download})=>download(app.getByRole('dialog').getByRole('button',{name:'Export CSV'})),
    async({choose,show})=>{await choose('button','Close discovery tool details');await show('button','Export CSV');}
  ]
]);
