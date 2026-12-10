'use strict';
const workspaceTour = require('./workspace.cjs');

module.exports = function measureTour(kind, title) {
  const kpi = kind === 'KPI';
  const indicator = kpi ? 'KPI-2' : 'SPI-1';
  const details = new RegExp('^Details for '+indicator+':');
  const outcome = new RegExp('^'+indicator+' Non-compliant: [1-9][\\d,]* (?:system|CI) checks\\.');
  return workspaceTour(title, [
    [kpi ? 'Read the ATO number and DIIS registration checks for the scoped ICT systems.' : 'Compare the observed result and compliance percentage for the scoped CIs.',
      'Check the selected scope and resolved snapshot before comparing totals.',
      async({show,requireRows}) => {await requireRows();await show('heading',title);},
      ({app,point}) => point(app.locator('.endpoint-total'))],
    ['Close the details for the selected indicator.', 'Reopen it to review the definition, remediation and contacts.',
      ({choose}) => choose('button',details),
      ({choose}) => choose('button',details)],
    ['Select a network or system count to inspect its scope.', kpi ? 'Close the system list and locate the network count for this indicator.' : 'In the CI type breakdown, open the Non-compliant count in the Total row to see the endpoints needing review.',
      async({app,choose,requireRows}) => {await choose('button','View ICT systems in scope for '+indicator);await requireRows(app.getByRole('dialog').locator('table').first());},
      async({app,show,showOutcomeTab}) => {
        await app.keyboard.press('Escape');
        if (kpi) await show('button','View networks in scope for '+indicator);
        else await showOutcomeTab(app.locator('#measure-detail-'+indicator+' tfoot').getByRole('link',{name:outcome}),2);
      }],
    ['Use Generate report for the current assessment.', 'Choose Non-Compliance Only for the records needing remediation.',
      ({show}) => show('button','Generate '+indicator+' report'),
      ({download,role}) => download(role('button','Generate '+indicator+' non-compliance only report'))]
  ]);
};
