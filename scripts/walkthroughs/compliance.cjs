'use strict';
const workspaceTour = require('./workspace.cjs');

module.exports = workspaceTour("Discovery Compliance Explorer", [
  [
    "Check the scope and snapshot for these CIs.",
    "The chart shows compliant CIs, coverage gaps and CIs with no required tools in this network.",
    async({app,point,requireRows})=>{await requireRows();await point(app.locator('.endpoint-total'));},
    ({show})=>show('region','Discovery compliance summary chart')
  ],
  [
    "Choose Coverage gaps to filter the CI records.",
    "Review the missing required tools for those CIs.",
    ({choose})=>choose('button',/^Discovery compliance: Coverage gaps,/),
    async({show,requireRows})=>{await requireRows();await show('region','Missing discovery tools summary chart');}
  ],
  [
    "Select a linked CI name in the filtered table.",
    "Read its identity and discovery details at this snapshot.",
    ({app,openDeviceCmdb})=>openDeviceCmdb(app.locator('.device-drill-trigger').first()),
    async({app,show,requireRows})=>{await requireRows(app.getByRole('dialog').locator('table'));await show('row',/^Asset ID /);}
  ],
  [
    "Close the record and return to the matching rows.",
    "Export the matching CIs to an Excel workbook.",
    ({choose})=>choose('button','Close CMDB Drill Through'),
    ({download,role})=>download(role('button','Export Excel'))
  ]
]);
