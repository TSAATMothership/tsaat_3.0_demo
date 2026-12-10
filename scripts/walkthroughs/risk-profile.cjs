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
    "Expand the trend to see how many critical and high findings were open each day.",
    ({show})=>show('heading','Posture & coverage'),
    ({choose})=>choose('button',/^Expand chart/)
  ],
  [
    "Open Remediation Priorities.",
    "Expand View exact counts to examine a priority’s severity and age breakdown.",
    async({choose})=>{await choose('button','Close chart');await choose('tab','Remediation Priorities');},
    async({app,click,point,requireRows})=>{
      await click(app.locator('summary').filter({hasText:'View exact counts'}));
      const table=app.getByRole('table',{name:'Open findings by priority, severity and days open'});
      const firstPriority=await requireRows(table);
      await point(firstPriority);
    }
  ],
  [
    "Open Scope for the selected networks and systems.",
    "Inspect a network or ICT system details panel.",
    ({choose})=>choose('tab','Scope'),
    async({app,click,requireRows})=>{await requireRows();await click(app.locator('#workspace tbody button').first());await requireRows(app.getByRole('dialog').locator('table').first());}
  ]
]);
