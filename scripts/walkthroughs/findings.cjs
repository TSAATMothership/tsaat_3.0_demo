'use strict';
const workspaceTour = require('./workspace.cjs');

module.exports = workspaceTour("Findings Register", [
  [
    "Switch to Closed to see findings closed by this date.",
    "Return to Open to investigate outstanding findings.",
    async({choose,requireRows})=>{await choose('tab',/^Closed/);await requireRows();},
    async({choose,requireRows})=>{await choose('tab',/^Open/);await requireRows();}
  ],
  [
    "Read the distributions by severity, priority and days open.",
    "Choose a populated severity bar to filter the table.",
    ({app,point})=>point(app.getByRole('group',{name:'Findings summary'})),
    ({app,click})=>click(app.locator('.findings-summary button:not(:disabled)').first())
  ],
  [
    "Select an SPI code to open Affected CIs.",
    "Check the names, addresses and discovery evidence for those devices.",
    ({choose})=>choose('button',/^View affected CIs for /),
    async({app,point,requireRows})=>{const row=await requireRows(app.getByRole('dialog').locator('table').first());await point(row);}
  ],
  [
    "Close the list and select SPI Name to read the measure.",
    "Return to the filtered register and export the matching evidence.",
    async({choose})=>{await choose('button','Close');await choose('button',/^View measure details for /);},
    async({app,download,role})=>{await app.keyboard.press('Escape');await download(role('button','Export Excel'));}
  ]
]);
