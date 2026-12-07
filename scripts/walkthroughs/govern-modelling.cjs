'use strict';
const workspaceTour = require('./workspace.cjs');

module.exports = workspaceTour("Modelling Insights", [
  [
    "Open CI membership gaps in the briefing.",
    "Compare the categories for network and ICT system membership.",
    ({choose})=>choose('link','CI membership gaps'),
    ({show})=>show('heading',/^Recorded membership across /)
  ],
  [
    "Find the CIs missing a network or ICT system membership.",
    "Follow a CI link into its Dependencies graph.",
    async({app,point,requireRows})=>{const row=await requireRows(app.locator('#modelling-ci-membership table').first());await point(row);},
    async({app,click,ready})=>{await click(app.locator('#modelling-ci-membership tbody a').first());await ready('Topology Explorer');await app.locator('.topology-canvas').getByRole('button').nth(1).waitFor();}
  ],
  [
    "Return to the briefing and open Networks and ICT systems.",
    "Compare saved modelling status with the recorded links.",
    async({open,choose})=>{await open('Modelling Insights');await choose('link','Networks and ICT systems');},
    ({show})=>show('heading','Recorded modelling status')
  ],
  [
    "Inspect relationships from the model table.",
    "Open the linked entity in Topology Explorer to check its context.",
    ({app,click})=>click(app.locator('#modelling-networks-systems summary').first()),
    async({app,click,ready})=>{await click(app.locator('#modelling-networks-systems tbody a').first());await ready('Topology Explorer');await app.locator('.topology-canvas').getByRole('button').nth(1).waitFor();}
  ]
]);
