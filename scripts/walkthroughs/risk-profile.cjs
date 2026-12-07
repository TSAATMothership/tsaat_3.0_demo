'use strict';
const workspaceTour = require('./workspace.cjs');

module.exports = workspaceTour("Risk Profile", [
  [
    "Read Quick Drill Throughs at the selected snapshot.",
    "Use a tile to identify the findings, discovery gaps or Shadow IT evidence behind a count.",
    ({show})=>show('heading','Quick Drill Throughs'),
    async({role,point,assert})=>{const link=role('link',/Critical & high findings/i);assert.match(await link.innerText(),/[1-9][\d,]*\s+Critical & high findings/i);await point(link);}
  ],
  [
    "Compare SPI compliance with discovery coverage.",
    "The trend shows daily open critical and high findings from recorded opening and closure dates.",
    ({show})=>show('heading','Posture & coverage'),
    ({show})=>show('heading','Open findings by severity')
  ],
  [
    "Open Remediation Priorities.",
    "Expand View exact counts to examine a priority’s severity and age breakdown.",
    ({choose})=>choose('tab','Remediation Priorities'),
    async({app,click,requireRows})=>{await click(app.locator('summary').filter({hasText:'View exact counts'}));await requireRows();}
  ],
  [
    "Open Scope for the selected networks and systems.",
    "Inspect a network or ICT system details panel.",
    ({choose})=>choose('tab','Scope'),
    async({app,click,requireRows})=>{await requireRows();await click(app.locator('#workspace tbody button').first());await requireRows(app.getByRole('dialog').locator('table').first());}
  ]
]);
